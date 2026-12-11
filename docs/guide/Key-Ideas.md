# Key ideas in plain English

This page explains the handful of ideas everything else is built on. Each one comes with an everyday comparison and an example from the demo company, _Wide World Importers_.

> **The big picture:** think of Ontology Studio as a **company dictionary that is wired into your data**. The dictionary says what your business words mean. The wiring says where the facts behind each word are kept.

---

## The ontology (or "semantic model", or just "the model")

**What it is:** the complete set of business words your company uses, what each one means, how they relate to each other, and where the data behind them lives.

**Everyday comparison:** a dictionary and a map in one. The dictionary part tells you what "Customer" means. The map part shows that customers _place_ orders, orders _contain_ order lines, and so on.

**Why it matters:** when a person or an AI assistant asks "how much revenue did we make from supermarkets last month?", the ontology is what turns _revenue_ and _supermarkets_ into the right data, calculated the right way.

You'll see the words _ontology_, _semantic model_ and _model_ used to mean the same thing.

---

## Term

**What it is:** one business concept — a _thing_ your business talks about. Usually a noun.

**Examples:** Customer, Supplier, Order, Invoice, Stock Item, Delivery Method, Campaign.

**What a term has:**

|                                | What it means                                | Example for **Customer**                                                                                              |
| ------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Name**                       | The word people use                          | Customer                                                                                                              |
| **Definition**                 | One or two sentences anyone would agree with | _An organization or individual that buys goods from Wide World Importers, with billing, credit and delivery details._ |
| **Synonyms** ("Also known as") | Other words people use for the same thing    | Client, Account, Buyer                                                                                                |
| **Attributes**                 | The facts you know about it                  | Customer name, Credit limit, Phone number…                                                                            |
| **Metrics**                    | Calculations about it                        | Active customers                                                                                                      |
| **Owner**                      | Who is responsible for getting it right      | Sales Analytics team                                                                                                  |
| **Status**                     | Has an expert confirmed it?                  | Needs review / Partly certified / Certified                                                                           |

Synonyms matter more than they look: when someone asks about "clients", the system knows they mean _Customer_.

![A term's page](images/term-page.png)

1. The term's name and its overall status.
2. Synonyms — other words people use for it.
3. **Overview**: definition, owner, tags, and quick counts.
4. **Attributes**: the facts about it.
5. **Metrics**: the calculations about it.
6. **Relationships**: the other terms it's connected to, and the tables where its data lives.

---

## The glossary

**What it is:** the list of all your terms in one place — your company dictionary. Open it from **Glossary** in the left-hand menu.

You can search it (synonyms included), filter it by status, owner, tag or zone, sort it, and switch between a table and a card view. Click any term to see its details in a panel on the right, without leaving the list.

![The glossary with a term's details open](images/glossary-inspector.png)

1. Search terms — synonyms count too, so "client" finds _Customer_.
2. Filters: status, owner, tag and zone.
3. Each term's status at a glance.
4. The details panel for the term you clicked: name and certification…
5. …its synonyms…
6. …who owns it…
7. …which table its data lives in (**Represents**)…
8. …and its attributes.

---

## Attribute

**What it is:** a single fact about a term — one detail you can know about each customer, order or product.

**Everyday comparison:** if a term is a contact card, attributes are the fields on the card: name, phone number, address.

**Examples for Customer:** Customer ID, Customer name, Credit limit, Phone number, Account opened date.

Each attribute is connected to exactly one **column** in your data — for example, _Credit limit_ comes from the `creditlimit` column of the `customers` table. That's why you'll see a grey technical name such as `customers.creditlimit` under each attribute: it's the attribute's "address" in the data.

---

## Metric

**What it is:** a number you calculate, written down once so everyone calculates it the same way.

**Everyday comparison:** a formula in a spreadsheet that the whole company agrees to use.

**Examples:**

- **Revenue** — add up the amount of every invoice line, _leaving out credit notes_ (refunds).
- **Active customers** — count the customers who bought something in the last 12 months.
- **Items below reorder level** — count stock items where what's on the shelf is less than the reorder point.

Without metrics, two people asked for "revenue" might get two different numbers — one includes refunds, one doesn't. A metric settles it. Metrics are stored as a formula in **SQL**, the language databases understand. You don't need to read SQL to use metrics, but someone who does should check them before they're certified.

---

## Your data: databases, schemas, tables and columns

Terms describe the business. These describe where the facts are physically stored. You'll see them in the **Catalog** and on the graph.

| Word         | Everyday comparison                                           | Example                            |
| ------------ | ------------------------------------------------------------- | ---------------------------------- |
| **Database** | A filing cabinet                                              | `wideworldimporters`               |
| **Schema**   | A drawer in the cabinet, grouping related tables              | `sales`, `purchasing`, `warehouse` |
| **Table**    | A spreadsheet tab: rows of records, all with the same columns | `customers` — one row per customer |
| **Column**   | One column of that spreadsheet                                | `creditlimit`                      |
| **View**     | A saved, ready-made table built from other tables             | `v_stock_on_hand`                  |

Technical names are often lowercase and squashed together (`customercategoryid`). Part of what Ontology Studio does is give them human names and explanations.

---

## Relationships: how things connect

The "map" part of the model is made of connections. There are four kinds, and the graph draws each one differently (see [Reading the graph](Reading-the-Graph.md)).

| Connection            | Between       | In plain English                             | Example                                                |
| --------------------- | ------------- | -------------------------------------------- | ------------------------------------------------------ |
| **Relates to**        | term ↔ term   | These two business concepts are connected    | _Customer_ relates to _Order_ (customers place orders) |
| **Represents**        | term → table  | This term's data is stored in that table     | _Customer_ represents the `customers` table            |
| **Foreign key**       | table ↔ table | IT has officially linked these tables        | each row in `orders` points to a row in `customers`    |
| **Joined in queries** | table ↔ table | People often combine these tables in reports | `invoicelines` is often combined with `stockitems`     |

Why connections matter: to answer _"revenue by customer category"_, the system has to walk from **Revenue** (on invoice lines) to **Invoice**, to **Customer**, to **Customer Category**. If a link along that path is missing or wrong, the answer is missing or wrong. The connections are the roads; questions travel along them.

---

## Certification (status)

**What it is:** an expert's stamp that says "I've checked this and it's right".

| Status               | Looks like         | Means                                                                               |
| -------------------- | ------------------ | ----------------------------------------------------------------------------------- |
| **Needs review**     | dotted grey circle | Drafted automatically, nobody has checked it yet                                    |
| **Partly certified** | amber circle       | Some parts are confirmed, but not all                                               |
| **Certified**        | green tick         | Everything is confirmed: the name, the definition, every attribute and every metric |

A term is only **Certified** when _all_ of its parts are. In the demo, _Customer_ shows **Partly certified** even though its name, definition and all 15 attributes are confirmed — because its one metric, _Active customers_, hasn't been checked yet.

Certification does two things:

1. **It builds trust.** People and AI assistants can rely on certified definitions.
2. **It protects your work.** When the model is regenerated, certified names and definitions are kept as they are — the AI won't overwrite something an expert has confirmed.

---

## Owners, tags, rules and zones

These help large teams stay organised. They're covered in detail in [Owners, tags, rules and zones](Owners-Tags-Rules-and-Zones.md).

- **Owner** — the person or team accountable for a term or table being correct. Members of an owning team can edit what their team owns.
- **Tag** — a label you can stick on anything, like _PII_ (personal information), _Finance_ or _Deprecated_.
- **Rule** — a saved search that applies a tag automatically. For example, "tag anything with _phone_ or _email_ in its name as _PII_", which keeps working when new data arrives.
- **Zone** — an area of the business, such as _Sales_ or _Supply chain_, made up of databases, schemas or tables. Terms belong to the zones of the tables they represent.

---

**Next:** [How the model is built →](How-the-Model-Is-Built.md)
