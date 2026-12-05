import { createParser, type EventSourceMessage } from 'eventsource-parser';

export type ChatEvent =
	| { type: 'step'; phase: 'start' | 'end'; node: string; thought?: string | null }
	| { type: 'sql'; node?: string; sql: string }
	| {
			type: 'result';
			answer: {
				response?: string | null;
				sql_code?: string | null;
				sql_response_from_db?: unknown;
				thoughts?: unknown;
			};
	  }
	| { type: 'charts'; content: string; sql_response?: unknown }
	| { type: 'error'; message: string };

/**
 * Read an upstream chat SSE stream: `data: <json>` frames, `: ping` comments,
 * terminated by `data: [DONE]`.
 */
export async function readChatStream(
	res: Response,
	onEvent: (e: ChatEvent) => void,
	signal?: AbortSignal,
): Promise<void> {
	if (!res.body) return;
	const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
	let done = false;
	const parser = createParser({
		onEvent(msg: EventSourceMessage) {
			if (msg.data === '[DONE]') {
				done = true;
				return;
			}
			try {
				onEvent(JSON.parse(msg.data) as ChatEvent);
			} catch {
				// ignore malformed frames
			}
		},
	});
	try {
		while (!done) {
			if (signal?.aborted) break;
			const { value, done: end } = await reader.read();
			if (end) break;
			parser.feed(value);
		}
	} finally {
		reader.cancel().catch(() => {});
	}
}
