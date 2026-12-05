# Change sets

The Auto Ontology REST API edits _properties_ of existing objects (names, descriptions, owners, certification, tags), but it has no endpoints to create or delete terms or column attributes, or to change which tables a term represents. Those structural edits go through the model interchange API instead.

## How it works

1. **Stage.** In graph edit mode, adding a term, linking a term to a table (drag between handles), unlinking, renaming and deleting are recorded as typed operations (`features/changesets/ops.ts`). They persist in the browser, show as dashed outlines on the canvas, and collapse when they cancel out (linking then unlinking the same pair, deleting a term you added).
2. **Preview.** _Review & publish_ exports the native YAML of exactly the databases the operations touch (`POST /api/model/export`), applies the operations locally (`apply.ts`, pure and unit-tested) and shows a structured diff: terms added, renamed and removed, links and attributes changed, metrics that would be deleted with their term.
3. **Publish.** Studio first saves the exported original as a **snapshot** in IndexedDB, then imports the edited document with `POST /api/model/import?replace=true&embed=true`. Replace mode makes the import authoritative for those databases, which is what lets deletions happen.
4. **Restore.** Any snapshot can be re-imported from the _Snapshots_ tab, which puts those databases back exactly as they were. The success toast offers the same as **Undo**.

## Conflicts

If the import is rejected with `409 model_import_conflict`, nothing is changed. Studio lists each conflict (duplicate IDs, a name already used by another object, broken references) with the upstream's suggested resolution.

## Limits

- Snapshots live in the browser that published them (the last 20 are kept). For long-term history, export the model and keep it in version control.
- Synonyms and term families are not part of the native document, so they can't be edited here.
- Publishing replaces the semantics of the affected databases. If someone else changes the same databases between your preview and your publish, their changes are overwritten — Studio re-exports and re-applies your operations at the moment you publish, which keeps that window to a few seconds.
