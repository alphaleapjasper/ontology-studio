<div align="center">

<img src="public/favicon.svg" width="56" alt="" />

# Ontology Studio

**A modern, usability-first studio for building, reviewing and governing your enterprise ontology —
on top of [NVIDIA Auto Ontology](https://github.com/NVIDIA/auto-ontology).**

Explore the model as an interactive graph, certify definitions in a keyboard-driven review inbox, edit structure on the canvas with reviewable change sets, and ask questions in plain language — all in one fast, accessible app.

**New to ontologies? [Read the beginner's guide](https://github.com/alphaleapjasper/ontology-studio/wiki)** — no technical background needed.

[Quick start](#quick-start) · [Features](#features) · [Live mode](docs/live-mode.md) · [Architecture](docs/architecture.md) · [Contributing](CONTRIBUTING.md)

![Ontology Studio graph](docs/screenshots/graph.png)

</div>

> Ontology Studio is an independent open-source project. It is not affiliated with or endorsed by NVIDIA.

## Why

Auto Ontology drafts a semantic layer — business terms, attributes, metrics and relationships — from your database metadata and query history. People then have to **understand, correct and certify** it before agents can trust it. Ontology Studio is built for that human part of the loop:

- **Everything important is one click or one key away.** A ⌘K palette, `g`-prefixed navigation, visible actions instead of hidden gestures, and a single inspector that works the same everywhere.
- **Automatic and manual, side by side.** Run generation and watch it live, then refine the result by hand — inline, in bulk, or structurally on the graph.
- **Safe by design.** Every edit has Undo. Structural changes are staged, previewed as a diff and published together, with a restorable snapshot.
- **Enterprise-ready.** SSO, roles, ownership and groups, tags and rules, zones, API tokens for agents and MCP, usage analytics, WCAG 2.2 AA, strict CSP, one container image.

## Features

|                                                                                                                                                                                                                                                                                                                                         |                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Overview** — a getting-started checklist (connect → generate → review → ask → connect agents), model KPIs, certification progress and the review backlog.                                                                                                                                                                             | ![Overview](docs/screenshots/overview.png)                  |
| **Graph** — terms, tables or both; organic, layered, radial and grid layouts with animated transitions; focus with hop depth; visible “+N” expand chips; right-click menus; path finder; filters; search-to-fly; PNG/SVG export. **Edit mode** lets you add terms, drag a term onto a table to link it, rename and delete — all staged. | ![Graph with path finder](docs/screenshots/graph-light.png) |
| **Glossary & inspector** — a virtualised, filterable glossary with bulk certify/owner/tag, and an inspector to edit names, definitions, owners, tags, attributes and metrics inline with Undo.                                                                                                                                          | ![Glossary](docs/screenshots/glossary.png)                  |
| **Review inbox** — triage uncertified terms with `J`/`K`, certify with `A`, edit with `E`, skip with `S`.                                                                                                                                                                                                                               | ![Review](docs/screenshots/review.png)                      |
| **Ask** — streaming answers with the agent's steps, charts, result tables, SQL and CSV export, conversation history, stop and re-attach.                                                                                                                                                                                                | ![Ask](docs/screenshots/ask.png)                            |
| **Catalog** — database → schema → table → column, with inline descriptions, certification, owners, tags and the terms that represent each table.                                                                                                                                                                                        | ![Catalog](docs/screenshots/catalog.png)                    |
| **Govern & administer** — search with _Save as rule_, tags, rules, zones, owners and groups; generation with live status and feature flags; a connection wizard with live testing; users and invite links; OIDC SSO; model import/export with a conflict viewer; acronyms and instructions; usage analytics; API tokens; preferences.   | ![Generation](docs/screenshots/generation.png)              |

## Quick start

You need [Bun](https://bun.sh) 1.4 or later.

```bash
git clone https://github.com/alphaleapjasper/ontology-studio.git
cd ontology-studio
bun install
bun dev            # http://localhost:5173 — demo mode, no backend needed
```

**Demo mode** runs a complete mock of the Auto Ontology API inside your browser (a service worker with a realistic sample model). Everything works, including generation, chat and change sets, and data persists in your browser until you click _Reset data_. Use _View as_ in the banner to preview the viewer role.

### Connect to Auto Ontology (live mode)

```bash
UPSTREAM_URL=http://localhost:3000 bun dev
```

Studio proxies `/api`, `/.well-known`, `/oauth` and `/_next` to the Auto Ontology web app, so the browser only ever talks to one origin. Set the upstream's `APP_URL` to the address people use to open Studio. See [docs/live-mode.md](docs/live-mode.md) for production setups.

### Production

```bash
bun run build
STUDIO_MODE=live UPSTREAM_URL=http://auto-ontology-web:3000 bun run start   # :8080
```

Or with Docker:

```bash
docker build -t ontology-studio .
docker run -p 8080:8080 -e UPSTREAM_URL=http://auto-ontology-web:3000 ontology-studio
# or try it without a backend:
docker run -p 8080:8080 ontology-studio
```

| Variable                   | Default                                      |                                                         |
| -------------------------- | -------------------------------------------- | ------------------------------------------------------- |
| `STUDIO_MODE`              | `live` if `UPSTREAM_URL` is set, else `demo` | `demo` or `live`                                        |
| `UPSTREAM_URL`             | —                                            | Auto Ontology web app, reachable from the Studio server |
| `PORT`                     | `8080`                                       |                                                         |
| `STUDIO_ENVIRONMENT_LABEL` | —                                            | Optional label, e.g. `Production`                       |
| `STUDIO_MCP_URL`           | —                                            | MCP endpoint shown on the Overview                      |
| `STUDIO_HSTS`              | `false`                                      | Send HSTS when served over HTTPS                        |

## Keyboard

|                                      |                                                               |
| ------------------------------------ | ------------------------------------------------------------- |
| `⌘K` / `Ctrl K`, `/`                 | Command palette: search the model, run actions, jump anywhere |
| `g` then `o` `g` `l` `r` `c` `s` `a` | Go to Overview, Graph, Glossary, Review, Catalog, Search, Ask |
| `?`                                  | All shortcuts                                                 |
| Graph: `F` `L` `M` `P` `N`           | Fit, re-layout, edit mode, path finder, new term (edit mode)  |
| Review: `J` `K` `A` `E` `S` `⌘↵`     | Next, previous, certify, edit, skip, save and certify         |

## Tech

Bun · Vite 8 · React 19 with the React Compiler · TanStack Router & Query · Tailwind CSS 4 · Radix · Motion · React Flow with ELK and d3-force in a Web Worker · cmdk · CodeMirror · Recharts · MSW · Hono · Biome · Vitest · Playwright + axe.

```bash
bun run check       # lint & format (Biome)
bun run typecheck
bun run test        # unit + gateway tests (Vitest)
bun run e2e         # end-to-end + accessibility (Playwright, against the production build)
bun run api:sync    # refresh the vendored API contract from upstream
```

## Documentation

- [Beginner's guide](https://github.com/alphaleapjasper/ontology-studio/wiki) — for business users: what terms, the glossary and the graph mean, and how to use each screen (source in [docs/guide](docs/guide))
- [Architecture](docs/architecture.md) — how the SPA, gateway and upstream fit together
- [Live mode](docs/live-mode.md) — deploying next to Auto Ontology, auth and SSO
- [Change sets](docs/change-sets.md) — how structural edits are published safely

## License

[Apache-2.0](LICENSE). See [NOTICE](NOTICE) for attributions.
