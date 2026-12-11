# Owners, tags, rules and zones

Once a model has hundreds of terms, you need ways to say **who is responsible** and **how things are grouped**. That's what this page covers. You'll find all four under **Govern** in the menu.

---

## Owners and groups: who is responsible

Every term, table and column can have an **owner**: the person or team accountable for its name, definition and correctness.

**Why it matters:** when someone has a question about _Supplier Transaction_, they know to ask _Finance Data Stewards_. And members of an owning team can edit and certify what their team owns, even if they're not administrators.

**How to set it:** open a term (or table) and click **Owner** in its details. Pick a person or a team. To set the owner of many terms at once, tick them in the **Glossary** and use **Owner** in the bar at the bottom.

**Groups** are teams, such as _Sales Analytics_ or _Supply Chain Ops_. Administrators create them under **Owners & groups** and choose who's in each, and whether members get viewer or admin rights.

> **Good practice:** give every term an owner. The Overview's _Waiting for review_ list shows "No owner" where nobody is responsible yet.

---

## Tags: labels you can put on anything

A **tag** is a label, like a coloured sticker. Put it on terms, attributes, metrics, tables or columns.

**Common tags:**

| Tag                        | Used for                                                                      |
| -------------------------- | ----------------------------------------------------------------------------- |
| **PII**                    | Personal information: names, emails, phone numbers. Helps with privacy rules. |
| **Confidential**           | Things only some people should see.                                           |
| **Finance**, **Marketing** | Which department cares about it.                                              |
| **Core entity**            | The handful of concepts the whole business revolves around.                   |
| **KPI**                    | Headline numbers reported to leadership.                                      |
| **Deprecated**             | Old things nobody should use any more.                                        |

**How to tag something:** in its details, click **+ Tag** and pick a tag — or type a new name and choose **Create**.

**How to see everything with a tag:** open **Tags** and click the tag. You'll see every item it's on, grouped by type. Search and the glossary can be filtered by tag, too.

---

## Rules: tags that apply themselves

Tagging hundreds of columns by hand is tedious, and new data keeps arriving. A **rule** does it for you: it's a saved search plus the tags to apply.

**Example:** _"Anything with **phone** in its name gets the **PII** tag."_ Every matching column and attribute is tagged now — and again each time the model is regenerated, so new phone columns are never missed.

**Two ways to create a rule:**

- **From a search:** search for _phone_ on the **Search** page, check the results look right, and click **Save as rule**.
- **From the Rules page:** click **New rule**, type the word to match, choose what kind of things it applies to, and pick the tags. It shows how many items match before you save.

Tags applied by a rule show the rule's name next to them on the **Tags** page. When you delete a rule, you choose whether to keep the tags it already applied.

---

## Zones: areas of the business

A **zone** groups part of your data into an area, such as _Sales_, _Supply chain_ or _Reference data_. You build a zone from whole databases, schemas or individual tables.

**Terms join zones automatically:** a term belongs to the zones of the tables it represents. So if the `customers` table is in the _Sales_ zone, the _Customer_ term is too.

**Why it's useful:** filter the glossary or the graph by zone to see just your area. Zones can also be switched off without deleting them.

**How to create one** (administrators): **Zones → New zone**, give it a name, description and colour, then tick the databases, schemas or tables it covers.
