import { HttpResponse, http } from 'msw';
import { cancelRun, isRunning, startRun, streamRun } from '../chat';
import { commit, db } from '../db';
import { randomId } from '../ids';
import { body, fail, guard, isResponse, nextFail, ok, stamp, wait } from './util';

const sse = (stream: ReadableStream<Uint8Array>) =>
	new HttpResponse(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' } });

export const chatHandlers = [
	http.post('/api/chat/completions', async ({ request }) => {
		const g = guard('chat', 'use');
		if (isResponse(g)) return g;
		const b = await body<{ question: string; conversation_id?: string }>(request);
		if (!b.question?.trim()) return fail(422, 'Ask a question.');
		if (db().terms.length === 0) return fail(409, 'The semantic layer has not been compiled yet.');
		if (b.conversation_id) {
			if (isRunning(b.conversation_id))
				return fail(409, 'A question is already being answered in this conversation.');
			const conv = db().conversations.find((c) => c.id === b.conversation_id);
			if (conv) {
				conv.messages.push({
					id: randomId(),
					conversation_id: conv.id,
					role: 'user',
					content: b.question,
					sql_code: null,
					sql_response: null,
					created_at: stamp(),
				});
				conv.updated_at = stamp();
				commit();
			}
		}
		const key = startRun(b.question, b.conversation_id ?? null);
		return sse(streamRun(key));
	}),
	http.get('/api/chat/watch', async ({ request }) => {
		const id = new URL(request.url).searchParams.get('conversation_id') ?? '';
		return sse(streamRun(id));
	}),
	http.post('/api/chat/cancel', async ({ request }) => {
		const id = new URL(request.url).searchParams.get('conversation_id') ?? '';
		return ok({ cancelled: cancelRun(id) });
	}),

	http.get('/api/conversations', async () => {
		await wait();
		const g = guard('conversation', 'read');
		if (isResponse(g)) return g;
		return ok(
			db()
				.conversations.filter((c) => c.user_id === g.id)
				.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
				.map(({ messages: _m, ...c }) => c),
		);
	}),
	http.post('/api/conversations', async ({ request }) => {
		await wait();
		const g = guard('conversation', 'write');
		if (isResponse(g)) return g;
		const { title } = await body<{ title?: string }>(request);
		const c = {
			id: randomId(),
			user_id: g.id,
			title: (title ?? 'New conversation').slice(0, 80),
			created_at: stamp(),
			updated_at: stamp(),
			messages: [],
		};
		db().conversations.push(c);
		commit();
		const { messages: _m, ...pub } = c;
		return ok(pub, 201);
	}),
	http.get('/api/conversations/:id', async ({ params }) => {
		await wait();
		const g = guard('conversation', 'read');
		if (isResponse(g)) return g;
		const c = db().conversations.find((x) => x.id === params.id && x.user_id === g.id);
		return c ? ok({ ...c, running: isRunning(c.id) }) : nextFail(404, 'Conversation not found');
	}),
	http.patch('/api/conversations/:id', async ({ params, request }) => {
		await wait();
		const g = guard('conversation', 'write');
		if (isResponse(g)) return g;
		const c = db().conversations.find((x) => x.id === params.id && x.user_id === g.id);
		if (!c) return nextFail(404, 'Conversation not found');
		const { title } = await body<{ title: string }>(request);
		c.title = title;
		commit();
		const { messages: _m, ...pub } = c;
		return ok(pub);
	}),
	http.delete('/api/conversations/:id', async ({ params }) => {
		await wait();
		const g = guard('conversation', 'delete');
		if (isResponse(g)) return g;
		db().conversations = db().conversations.filter((x) => x.id !== params.id);
		commit();
		return ok({ success: true });
	}),
];
