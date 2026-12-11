# Improving the model

There are two kinds of changes, and Ontology Studio handles them differently:

| Kind                   | Examples                                                                                | How it works                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Small edits**        | Fix a name or definition, change the owner, add a tag, certify something, add a metric  | Takes effect immediately. A message with **Undo** appears.                                 |
| **Structural changes** | Add a new term, delete a term, rename a term, connect a term to a table, disconnect one | Collected in a list first, checked, then published together. You can roll back afterwards. |

---

## Small edits: click and type

Wherever you see a name or description — on a term's page, in the details panel, in Review, in the Catalog — you can click it to edit. A pencil appears when you hover.

1. Click the text.
2. Type your change.
3. Click **Save** (or **Cancel**). For one-line text **Enter** saves; for longer text **Ctrl + Enter** (**⌘ + Enter** on Mac) saves. **Esc** cancels.
4. A message appears at the bottom right with **Undo**, in case you change your mind.

The same goes for **Owner** (pick from the list) and **Tags** (click **+ Tag**, pick one or type a new one).

### Adding a metric

On a term's **Metrics** tab, or under **Metrics** in the details panel, click **Add**. Give it a name and description, and enter the calculation in SQL — or ask a colleague who knows SQL to do this part. Click **Validate** to check the calculation runs before saving.

---

## Structural changes: edit mode on the graph

Structural changes are made on the **Graph**, in **edit mode**. Click **Edit** at the top right (or press **M**). A hint bar appears at the bottom, and terms get small connection points on their edges.

### Add a term

1. Click **+ Term** (or press **N**).
2. Give it a **name** and a **definition**.
3. Under **Represented by**, pick the table or tables where its data lives. A term needs at least one, so the system knows where its facts come from.
4. Click **Stage term**.

![Adding a term](images/add-term.png)

The new term appears on the map with a **dashed green outline**, meaning it's waiting to be published.

### Connect a term to a table

Use the **Terms + tables** view. Hover over a term until you see its small round connection point, then **drag from it onto a table**. Or right-click the term → **Link to a table…** and choose from a list.

### Rename, disconnect or delete

Right-click a term → **Rename…** or **Delete term**. To remove a connection, right-click the dashed line between a term and a table → **Unlink table**. You can also select things and press **Delete**.

Nothing has changed yet: each of these is added to your list of pending changes.

### Review and publish

1. Click **Changes** at the top right. The number shows how many changes are waiting.
2. Check the list. Remove any you don't want with the **×**.
3. Click **Review & publish**. Studio prepares a summary of exactly what will happen.

![Publishing changes](images/publish.png)

4. Read the summary: terms added, renamed and removed; connections and attributes added or removed. **Anything removed is deleted**, including the metrics of deleted terms — the summary warns you.
5. Optionally give this set of changes a label, such as _"Q3 workshop fixes"_.
6. Click **Publish**.

Your pending changes are kept in your browser until you publish or discard them, so you can come back to them later.

### Changed your mind? Restore a snapshot

Every time you publish, Studio first saves a **snapshot**: a copy of how things were just before. To go back:

- Right after publishing, click **Undo** on the message that appears, or
- later, open **Changes** → **Snapshots** → **Restore** next to the snapshot you want.

Restoring puts the affected part of the model back exactly as it was before that publish. (Snapshots are kept in the browser you published from; the last 20 are kept.)

---

## Things you can't change here

- **Synonyms** are suggested by the AI during generation and can't be edited in Studio yet. If one is missing, tell an administrator: they can add guidance under **Semantic input** (an acronym, or an instruction such as _"Customers are also called clients"_) so the next generation picks it up.
- **Connections between two tables** (foreign keys) come from your database. Ask IT to change those.

---

## Who can change what

- **Admins** can change everything.
- **Viewers** can edit terms and tables owned by a team they belong to.
- Structural changes (edit mode) need admin rights. If you don't see the **Edit** button on the graph, ask an administrator.
