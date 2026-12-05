import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import { qk } from '@/api/keys';
import { type ChatEvent, readChatStream } from '@/api/sse';
import type { ConversationMessage } from '@/api/types';

export interface Step {
	node: string;
	thought?: string | null;
	done: boolean;
}

export interface ChartSpec {
	type?: 'bar' | 'hbar' | 'line' | 'area';
	title?: string;
	subtitle?: string;
	x?: { key: string; label?: string };
	y?: { label?: string; format?: 'currency' | 'number' | 'percent' };
	series?: { key: string; label?: string; color?: string }[];
	data?: Record<string, unknown>[];
	kpis?: { label: string; value: string; sub?: string; tone?: 'accent' | 'warn' | 'good' }[];
}

export interface Turn {
	id: string;
	question: string;
	steps: Step[];
	sql?: string | null;
	answer?: string | null;
	rows?: Record<string, unknown>[];
	chart?: ChartSpec | null;
	status: 'streaming' | 'done' | 'error' | 'cancelled';
	error?: string;
	at?: string;
}

const id = () => Math.random().toString(36).slice(2);

/** Pair stored user/assistant messages into turns. */
export function turnsFromMessages(messages: ConversationMessage[] = []): Turn[] {
	const out: Turn[] = [];
	for (const m of messages) {
		if (m.role === 'user')
			out.push({ id: m.id, question: m.content, steps: [], status: 'done', at: m.created_at });
		else {
			const last = out[out.length - 1];
			const t =
				last && !last.answer
					? last
					: (out.push({ id: m.id, question: '', steps: [], status: 'done' }), out[out.length - 1]!);
			t.answer = m.content;
			t.sql = m.sql_code;
			t.rows = Array.isArray(m.sql_response) ? (m.sql_response as Record<string, unknown>[]) : undefined;
		}
	}
	return out;
}

export function parseChart(content: string): ChartSpec | null {
	const m = content.match(/```chart\s*([\s\S]*?)```/);
	try {
		return JSON.parse(m ? m[1]! : content) as ChartSpec;
	} catch {
		return null;
	}
}

function apply(t: Turn, e: ChatEvent): Turn {
	switch (e.type) {
		case 'step': {
			if (e.phase === 'start')
				return { ...t, steps: [...t.steps, { node: e.node, thought: e.thought, done: false }] };
			const steps = [...t.steps];
			const i = steps.findLastIndex((s) => s.node === e.node && !s.done);
			if (i >= 0) steps[i] = { ...steps[i]!, done: true, thought: e.thought ?? steps[i]!.thought };
			return { ...t, steps };
		}
		case 'sql':
			return { ...t, sql: e.sql };
		case 'result':
			return {
				...t,
				answer: e.answer.response ?? t.answer,
				sql: e.answer.sql_code ?? t.sql,
				rows: Array.isArray(e.answer.sql_response_from_db)
					? (e.answer.sql_response_from_db as Record<string, unknown>[])
					: t.rows,
			};
		case 'charts':
			return { ...t, chart: parseChart(e.content) };
		case 'error':
			return { ...t, status: 'error', error: e.message };
	}
}

/** Charts are not persisted with messages; keep them for the session, keyed by answer text. */
export const chartCache = new Map<string, ChartSpec>();

/** The in-flight chat turn: send, stream, stop and re-attach. Keeps streaming across conversation switches. */
export function useChatStream() {
	const qc = useQueryClient();
	const [live, setLive] = useState<(Turn & { conversationId: string | null }) | null>(null);
	const abort = useRef<AbortController | null>(null);

	const consume = useCallback(
		async (res: Response, turn: Turn, convId: string | null) => {
			let current = { ...turn, conversationId: convId };
			setLive(current);
			const ctrl = new AbortController();
			abort.current = ctrl;
			try {
				await readChatStream(
					res,
					(e) => {
						current = { ...apply(current, e), conversationId: convId };
						setLive(current);
					},
					ctrl.signal,
				);
				if (current.status === 'streaming')
					current = { ...current, status: ctrl.signal.aborted ? 'cancelled' : 'done' };
			} catch (err) {
				current = { ...current, status: 'error', error: (err as Error).message };
			}
			abort.current = null;
			setLive(current);
			if (current.chart && current.answer) chartCache.set(current.answer, current.chart);
			if (convId) {
				await qc.invalidateQueries({ queryKey: qk.conversation(convId) });
				qc.invalidateQueries({ queryKey: qk.conversations });
				// The stored conversation now holds this turn; drop the live copy.
				if (current.status === 'done') setLive((l) => (l?.id === current.id ? null : l));
			}
			return current;
		},
		[qc],
	);

	const send = useCallback(
		async (question: string, convId: string | null) => {
			const turn: Turn = { id: id(), question, steps: [], status: 'streaming', at: new Date().toISOString() };
			setLive({ ...turn, conversationId: convId });
			let res: Response;
			try {
				res = await fetch('/api/chat/completions', {
					method: 'POST',
					credentials: 'include',
					headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
					body: JSON.stringify({ question, conversation_id: convId ?? undefined }),
				});
			} catch (e) {
				setLive({ ...turn, conversationId: convId, status: 'error', error: (e as Error).message });
				return;
			}
			if (!res.ok) {
				const body = (await res.json().catch(() => ({}))) as { detail?: unknown; error?: unknown };
				const msg =
					typeof body.detail === 'string'
						? body.detail
						: typeof body.error === 'string'
							? body.error
							: new ApiError(res.status, res.statusText, body).message;
				setLive({ ...turn, conversationId: convId, status: 'error', error: msg });
				return;
			}
			return consume(res, turn, convId);
		},
		[consume],
	);

	const attach = useCallback(
		async (convId: string, question: string) => {
			const res = await fetch(`/api/chat/watch?conversation_id=${encodeURIComponent(convId)}`, {
				credentials: 'include',
			});
			if (!res.ok) return;
			return consume(res, { id: id(), question, steps: [], status: 'streaming' }, convId);
		},
		[consume],
	);

	const stop = useCallback(async () => {
		const convId = live?.conversationId;
		abort.current?.abort();
		if (convId)
			await fetch(`/api/chat/cancel?conversation_id=${encodeURIComponent(convId)}`, {
				method: 'POST',
				credentials: 'include',
			}).catch(() => {});
		setLive((t) => (t ? { ...t, status: 'cancelled' } : t));
	}, [live?.conversationId]);

	useEffect(() => () => abort.current?.abort(), []);

	return { live, setLive, send, attach, stop, streaming: live?.status === 'streaming' };
}
