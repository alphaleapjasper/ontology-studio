# How the model is built

You don't build the model from a blank page. An AI drafts it for you from your data, and your experts correct and confirm the draft. This page explains who does what, and where all those terms and connections come from.

## The five steps

The **Overview** page shows these as a checklist, with the next step highlighted.

```
 1. Connect        2. Generate        3. Review          4. Ask             5. Connect
    a data            the                and                a question         your agents
    source            ontology           certify
 ───────────►     ───────────►       ───────────►       ───────────►       ───────────►
  IT / admin       automatic           business experts   everyone           IT / admin
```

### 1. Connect a data source _(usually done by IT or an administrator)_

Ontology Studio is pointed at a database. It reads the **descriptions of the data** — table and column names, their types, any existing notes, and a few example values from each column, so it can tell a _country code_ from a _product code_. It does **not** copy your business data across.

### 2. Generate the ontology _(automatic)_

Generation is the AI's first draft. It looks at everything it learned in step 1 and writes:

| It drafts…                | By looking at…                                                 | Example                                                |
| ------------------------- | -------------------------------------------------------------- | ------------------------------------------------------ |
| **Terms**                 | Table names and what's in them                                 | the `customers` table becomes the term **Customer**    |
| **Names and definitions** | Column names, example values, existing notes                   | _"An organization or individual that buys goods…"_     |
| **Synonyms**              | Common business language                                       | Customer is also known as _Client_, _Account_, _Buyer_ |
| **Attributes**            | The columns of each table                                      | `creditlimit` becomes **Credit limit**                 |
| **Metrics**               | Calculations people already run, if query history is available | **Revenue** = sum of invoice line amounts              |
| **Connections**           | See below                                                      | _Customer_ relates to _Order_                          |

Generation can take a while on a large database. While it runs, the pill at the top right says **Generating…**; when it finishes it says **Model up to date**, and new terms appear in the glossary and on the graph.

### 3. Review and certify _(business experts — this is you)_

The draft is good, but it's a draft. The AI can't know that in your company "account" means something different in Finance than in Sales, or that a column called `status` holds three codes with a special meaning. Experts go through the **Review** inbox, fix what's wrong, and certify what's right. See [Reviewing and certifying](Reviewing-and-Certifying.md).

### 4. Ask a question _(everyone)_

Test the model by asking real questions in **Ask**. If an answer is wrong, it usually points to a term that needs a better definition, or a missing connection. See [Asking questions](Asking-Questions.md).

### 5. Connect your agents _(IT or an administrator)_

Other tools and AI assistants can use your model too, through an **API token** — a password for programs. They then speak your business language, with your certified definitions.

---

## Where do the connections come from?

This is the part people find most mysterious. The lines on the graph come from four places:

1. **What IT already declared.** Databases often record official links between tables, called **foreign keys**: "every order belongs to one customer". These are the most reliable connections.

2. **What the names suggest.** If the `orders` table has a column called `customerid`, and there's a `customers` table whose ID is `customerid`, they're almost certainly linked — even if nobody declared it. (Administrators can turn this on or off: _Foreign key inference_.)

3. **What people actually do.** If your company's existing reports keep combining `invoicelines` with `stockitems`, that's a strong hint they belong together. These appear as **joined in queries** on the graph. (_Query history ingestion_.)

4. **What the tables are for.** Some tables only exist to link two others — for example a table that records which stock items belong to which stock groups. The AI recognises these "bridge" tables and turns them into a direct connection between the two terms. (_Bridge table detection_.)

From those table-to-table links, the AI works out the **term-to-term** connections. Because _Customer_ represents the `customers` table, _Order_ represents the `orders` table, and those two tables are linked, the model concludes that **Customer relates to Order**.

```
   Customer ───── relates to ───── Order            ◄── business level (terms)
      ┆                              ┆
  represents                    represents
      ┆                              ┆
   customers ──── foreign key ──── orders           ◄── data level (tables)
```

---

## What happens when the model is regenerated?

Data changes: new tables appear, columns are renamed. Administrators can run generation again (**Generation → Run now**) to pick up the changes.

**Your work is safe.** Anything an expert has **certified** — names, definitions, attributes, metrics — is kept exactly as it is. The AI only redrafts the parts nobody has confirmed yet. That's one more reason to certify as you go.

---

## Teaching the AI your company's language

Before generating, an administrator can give the AI some guidance under **Semantic input**:

- **Acronyms** — what your abbreviations mean: `CUST` = Customer, `ARR` = Annual recurring revenue. The AI then uses proper words instead of codes.
- **Instructions** — rules in plain English, such as *"Treat tables starting with stg_ as staging data; don't create terms for them."*

Better input gives a better first draft and less work in review.

---

**Next:** [Reading the graph →](Reading-the-Graph.md)
