# Architecture

```
Browser ──────────────► Ontology Studio gateway (Bun + Hono) ─────► Auto Ontology web app (Next.js)
  SPA (React)              • static SPA, immutable assets              • Better Auth (sessions, API keys, SSO)
  • TanStack Router/Query  • /config.js runtime config                 • users, invites, conversations, flags…
  • demo: MSW in a         • reverse proxy for /api, /.well-known,     • proxies data routes to the private
    service worker           /oauth, /_next (streams SSE & uploads)      FastAPI backend
                           • CSP and security headers
```

**One origin.** The upstream gateway sends no CORS headers and its auth cookies are first-party, so the browser must reach the SPA and the API on the same origin. The Studio gateway serves the SPA and reverse-proxies the upstream paths. Bodies are streamed both ways, so chat answers (Server-Sent Events) and model imports (multipart) are never buffered. Redirects are passed back to the browser, which SSO and OAuth flows need.

**Never talk to FastAPI directly.** The Auto Ontology backend trusts an identity header and must stay private. Studio only talks to the authenticated Next.js gateway, exactly like the upstream UI does.

## Front end

| Concern      | Choice                                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routing      | TanStack Router, file-based (`src/routes`), with all view state (filters, focus, selection, tabs) in validated search params, so every view is linkable |
| Server state | TanStack Query; per-domain hooks in `src/api/hooks`, query keys in `src/api/keys.ts`                                                                    |
| API types    | Generated from the vendored OpenAPI document (`bun run api:sync`) and used through `openapi-fetch`                                                      |
| UI state     | Zustand: shell and inspector (`lib/ui-store`), preferences (persisted), graph view, change sets (persisted)                                             |
| Components   | Radix primitives styled with Tailwind tokens in `src/components/ui`; domain components in `src/components/semantic`                                     |
| Motion       | `motion`, with shared spring presets (`lib/motion.ts`); honours the OS setting and the in-app "Reduce motion" preference                                |
| Graph        | React Flow with custom nodes and floating edges; layouts (d3-force, ELK layered, radial, grid) run in a Web Worker and animate between positions        |
| Permissions  | `usePermission(resource, action)` reads the vendored `access.json` role matrix; UI the user can't use is hidden or explained                            |

### The inspector

One docked panel (`features/inspector`) shows any term, attribute, metric, table or column. Every surface — graph, glossary, catalog, search, review — opens the same panel, so editing works the same everywhere. Edits are optimistic and show a toast with **Undo**.

### Demo mode

`src/mocks` implements the upstream contract (envelopes, errors, permissions, pagination) on an in-memory store persisted to IndexedDB. Simulators cover generation (terms appear progressively) and chat (scripted SSE answers). The same handlers back the unit tests.

## Gateway

`server/` is a small Hono app:

- `config.ts` — environment parsing with actionable errors
- `proxy.ts` — streaming reverse proxy (hop-by-hop headers stripped, multiple `Set-Cookie` preserved, `X-Forwarded-*` set, manual redirects, 502 on upstream failure)
- `security.ts` — CSP with hashes of the inline scripts in `index.html`, plus standard hardening headers
- `app.ts` — routes: `/healthz`, `/config.js`, proxy, static files with SPA fallback

It is covered by `server/app.test.ts`, which runs against a stub upstream.
