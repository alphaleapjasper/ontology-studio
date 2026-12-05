import { setupWorker } from 'msw/browser';
import { resumeCompilationIfNeeded } from './compilation';
import { loadDb } from './db';
import { handlers } from './handlers';

export async function startDemoBackend() {
	await loadDb();
	resumeCompilationIfNeeded();
	const worker = setupWorker(...handlers);
	await worker.start({
		onUnhandledFrame: 'bypass',
		quiet: true,
		serviceWorker: { url: '/mockServiceWorker.js' },
	});
	return worker;
}
