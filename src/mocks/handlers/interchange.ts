import { HttpResponse, http } from 'msw';
import { parse } from 'yaml';
import { exportYaml, ImportConflict, importModel } from '../interchange';
import { fail, guard, isResponse, wait } from './util';

let importing = false;

export const interchangeHandlers = [
	http.post('/api/model/export', async ({ request }) => {
		await wait();
		const g = guard('modelInterchange', 'export');
		if (isResponse(g)) return g;
		const b = (await request.json().catch(() => ({}))) as {
			databases?: string[];
			format?: string;
			include_ontology?: boolean;
		};
		const yaml = exportYaml(b.databases ?? []);
		const name = `${b.format === 'ossie' ? 'ossie' : 'auto_ontology'}-model.yaml`;
		return new HttpResponse(
			b.format === 'ossie' ? `# Apache Ossie export (demo: native layout)\n${yaml}` : yaml,
			{
				headers: {
					'content-type': 'application/x-yaml',
					'content-disposition': `attachment; filename="${name}"`,
				},
			},
		);
	}),
	http.post('/api/model/import', async ({ request }) => {
		await wait();
		const g = guard('modelInterchange', 'import');
		if (isResponse(g)) return g;
		if (importing)
			return HttpResponse.json(
				{ detail: 'Another import is running.' },
				{ status: 503, headers: { 'retry-after': '5' } },
			);
		const url = new URL(request.url);
		const replace = url.searchParams.get('replace') !== 'false';
		let text: string;
		const type = request.headers.get('content-type') ?? '';
		if (type.includes('multipart/form-data')) {
			const form = await request.formData();
			const file = form.get('file');
			text = typeof file === 'string' ? file : await (file as File).text();
		} else text = await request.text();
		let doc: unknown;
		try {
			doc = parse(text);
		} catch (e) {
			return fail(422, `The file is not valid YAML: ${(e as Error).message}`);
		}
		if (!doc || typeof doc !== 'object' || !('semantic_layer' in doc || 'data_layer' in doc))
			return fail(422, 'Unrecognised model format. Expected an Auto Ontology native document.');
		importing = true;
		try {
			await new Promise((r) => setTimeout(r, 600));
			return HttpResponse.json(importModel(doc, replace));
		} catch (e) {
			if (e instanceof ImportConflict)
				return HttpResponse.json(
					{
						detail: {
							code: 'model_import_conflict',
							conflicts: e.conflicts,
							resolution:
								'Export the target catalog and reuse its IDs for matching objects, or give genuinely new objects distinct IDs and names.',
						},
					},
					{ status: 409 },
				);
			throw e;
		} finally {
			importing = false;
		}
	}),
];
