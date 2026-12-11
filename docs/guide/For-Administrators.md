# For administrators

Administrators set Ontology Studio up and keep it running for everyone else. This page explains each setup screen in plain terms. You'll find them all under **Administer** in the menu.

> You'll probably want help from IT for **Connections** and **Single sign-on**. Everything else is point-and-click.

## A sensible order to set things up

1. **Connections** — connect your first database.
2. **Semantic input** — add your company's acronyms and any instructions for the AI.
3. **Generation** — run the first draft.
4. **Users & invites** and **Owners & groups** — invite your experts and organise them into teams.
5. Ask experts to work through **Review**.
6. **Usage analytics** — after a few weeks, see what people ask and where answers fall short.

---

## Connections

A **connection** tells Ontology Studio where a database is and how to sign in to it. Click **Add connection**:

1. **Source** — choose the database type (PostgreSQL, Snowflake, Databricks or BigQuery).
2. **Credentials** — the address and sign-in details IT gives you. Click **Test connection**; it must succeed before you can continue.
3. **Schemas** — tick the parts of the database to include. Leave out staging or scratch areas.

Click **Connect and pull metadata**. Studio reads descriptions of the data (names, types, notes and a few example values) — not your business records.

**"Run questions as the signed-in user"** (SSO federation) makes questions run with each person's own database permissions, so people only see data they're allowed to see. Ask IT whether your database supports this.

Removing a connection deletes its part of the model. You'll be asked to type the database name to confirm.

---

## Generation

This is where you run the AI that drafts the model.

- **Run now** starts a new draft. It updates what changed and **never overwrites anything an expert has certified**.
- **Recent runs** shows when it ran, how long it took, and whether it worked.
- **Feature flags** switch optional abilities on or off, with a short explanation of each. A few worth knowing:

| Flag                        | In plain English                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| **Query history ingestion** | Learn from the queries your company already runs. Gives better connections and suggested metrics. |
| **Foreign key inference**   | Guess links between tables that IT never formally declared.                                       |
| **PII detection**           | Spot personal information such as names and emails.                                               |
| **Metric suggestions**      | Suggest calculations based on how people already add things up.                                   |
| **Charts in answers**       | Let Ask draw charts.                                                                              |
| **Clarifying questions**    | Let Ask ask a follow-up when a question is ambiguous.                                             |

- **Reset & regenerate** throws away the AI's draft for a database and starts again. It's destructive, so you'll be asked to type a confirmation. Use it only if a draft has gone badly wrong.

---

## Semantic input

Teach the AI your company's vocabulary _before_ it drafts.

- **Acronyms** — e.g. `ARR` = _Annual recurring revenue_, `CUST` = _Customer_. Type the acronym and its meaning, then click **Add**.
- **Instructions** — plain-English rules the AI follows on every run, one rule each. For example: *"Treat tables starting with stg_ as staging; don't create terms for them."* or _"Our customers are called members."_

Changes apply from the next generation run.

---

## Users & invites

- **Invite people** — enter their email and choose a role. Studio creates a one-time **link** for you to send them; it expires after 7 days.
- **Roles:** a _Viewer_ can read everything, ask questions, and edit what their team owns. An _Admin_ can do everything.
- From the **⋯** menu next to a person you can create a **password reset link** or **remove** them.
- **Pending links** shows invitations and reset links that haven't been used yet; you can revoke them.

Use **Owners & groups** (under _Govern_) to put people into teams, which can then own parts of the model.

---

## Single sign-on

Let people sign in with your company login (Okta, Microsoft Entra ID, Google Workspace and similar) instead of a separate password. Click **Add provider** and enter the details from your IT team; Studio checks the issuer address for you. The page also shows the _redirect URI_ IT needs to register on their side.

---

## Import & export

- **Export** downloads the model as a file. Use it for backups, to keep a history in version control, or to move the model to another environment (say, from testing to production).
- **Import** loads a file. Turn on **Replace** only if the file should become the complete truth for those databases: anything not in the file is deleted. If the file clashes with what's already there, nothing is changed and Studio lists the conflicts.

---

## Usage analytics

Every question asked — in Studio, through the API, or by an AI assistant — with who asked, whether it was answered with real data, how long it took, the answer and the calculation. Click a row for details, or export to a spreadsheet.

Look for questions answered _without SQL_, or answers people complained about: they point to terms, connections or metrics worth adding or fixing.

---

## API tokens (everyone)

An **API token** is a password for programs. AI assistants and other tools use one to work with the model on someone's behalf, with that person's permissions. Create them under your account → **API tokens**. The token is shown **once** — copy it into a password manager straight away — and can be revoked at any time.
