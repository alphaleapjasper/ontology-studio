/**
 * Refresh the vendored upstream API contract and regenerate `src/api/schema.d.ts`.
 *
 *   bun run api:sync                 # from upstream main
 *   bun run api:sync --ref v1.4.0    # from a tag or branch
 *
 * openapi-typescript needs the TypeScript JS API, which TypeScript 7 (native) no
 * longer ships, so it runs against an isolated TypeScript 6 install via bunx.
 */
import { $ } from 'bun';

const refArg = process.argv.indexOf('--ref');
const ref = refArg > -1 ? process.argv[refArg + 1] : 'main';
const base = `https://raw.githubusercontent.com/NVIDIA/auto-ontology/${ref}`;

for (const [remote, local] of [
	['docs/openapi/auto-ontology-api.json', 'openapi/auto-ontology-api.json'],
	['frontend/auth/access.json', 'openapi/access.json'],
] as const) {
	const res = await fetch(`${base}/${remote}`);
	if (!res.ok) throw new Error(`Failed to fetch ${remote}: ${res.status}`);
	await Bun.write(local, await res.text());
	console.log(`✓ ${local}`);
}

await $`bunx --package typescript@6 --package openapi-typescript@7 openapi-typescript openapi/auto-ontology-api.json -o src/api/schema.d.ts`;
console.log('✓ src/api/schema.d.ts');
