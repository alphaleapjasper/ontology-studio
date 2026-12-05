# Contributing to Ontology Studio

Thanks for helping! Issues and pull requests are welcome.

## Setup

```bash
bun install
bun dev          # demo mode at http://localhost:5173
```

Demo mode needs no backend. To work against a real Auto Ontology deployment, set `UPSTREAM_URL` (see [docs/live-mode.md](docs/live-mode.md)).

## Before you open a pull request

```bash
bun run check        # Biome lint + format (bun run format fixes most issues)
bun run typecheck
bun run test         # unit and gateway tests
bun run e2e          # Playwright end-to-end + axe accessibility scans
```

`bun run e2e` builds the app and serves it with the real gateway. Install a browser once with `bunx playwright install chromium`, or point `PW_CHROMIUM_PATH` at an existing Chromium.

## Guidelines

- **Usability first.** Primary actions should be visible, reachable from the keyboard and from ⌘K. Prefer inline editing with Undo over confirmation dialogs; keep confirmations for destructive or hard-to-reverse actions.
- **One way to show an entity.** Open the shared inspector rather than building a new detail view.
- **Links, not state.** View state that someone might want to share (filters, selection, tabs, focus) belongs in validated search params.
- **Respect the contract.** Talk to the upstream gateway through the typed client in `src/api`. If the API changes, run `bun run api:sync` and update the mock handlers in `src/mocks/handlers` so demo mode stays faithful.
- **Accessible by default.** Use the primitives in `src/components/ui`, label icon-only buttons, keep contrast at WCAG AA in both themes. The axe suite must stay green.
- **Motion with purpose.** Use the presets in `src/lib/motion.ts`; animations must still make sense with reduced motion.
- **Words.** Write UI copy in plain, sentence-case English; say what happened and what to do next.

## The beginner's guide

The user guide lives in `docs/guide` and is published to the GitHub wiki with `scripts/publish-wiki.sh`. Write for business users with no technical background, and update it when you change what users see.

## Commit messages

Use the imperative mood ("Add path finder", not "Added"). Keep the first line under 72 characters.

## License

By contributing you agree that your contributions are licensed under the [Apache License 2.0](LICENSE).
