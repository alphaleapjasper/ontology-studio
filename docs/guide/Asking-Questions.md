# Asking questions

**Ask** lets you question your data in plain English and get an answer — with a chart, the numbers behind it, and the exact calculation used. No SQL, no waiting for an analyst.

Open it from **Ask** in the menu, or click **Ask about …** on any term.

## How it works

When you ask a question, Ask works in three visible steps:

![Ask working on an answer](images/ask-thinking.png)

1. **Finding the right concepts** — it matches the words in your question to terms in the model. _"Revenue"_ becomes the certified **Revenue** metric; _"products"_ becomes **Stock Item**.
2. **Writing and checking SQL** — it writes a query using the connections in the model, then checks that every table and column it mentions really exists.
3. **Running the query** — it runs the query on your data and writes up the answer.

This is why the model matters: Ask can only be as good as the definitions and connections it uses.

## Reading an answer

![An answer with a chart](images/ask-answer.png)

1. **The answer** in plain English. Words in **bold** are the key facts.
2. **A chart**, when the numbers suit one.
3. **SQL** — the exact calculation used. Even if you don't read SQL, you can forward it to someone who does.
4. **Rows** shows the numbers as a table, and **CSV** downloads them for a spreadsheet.

**Always sanity-check important numbers.** The note under the question box says it plainly: answers can be wrong. If a number looks off, check which terms it used (step 1), or ask a colleague to look at the SQL.

## Asking good questions

| Instead of…          | Try…                                                    | Why                                                              |
| -------------------- | ------------------------------------------------------- | ---------------------------------------------------------------- |
| _"Sales?"_           | _"What was total revenue last quarter?"_                | Say what to measure and over what period.                        |
| _"Top customers"_    | _"Which 10 customers had the highest revenue in 2015?"_ | Say how many, ranked by what.                                    |
| _"Customers in PA"_  | _"How many customers are in Pennsylvania?"_             | Spell out abbreviations, unless they're in the model's acronyms. |
| _"Stuff that's low"_ | _"Which stock items are below their reorder level?"_    | Use the words the model uses. Check the **Glossary** if unsure.  |

You can ask follow-up questions in the same conversation, such as _"Now split that by customer category"_.

## Conversations

- Every question starts or continues a **conversation**, listed on the left. Click one to see it again.
- Hover over a conversation and click **⋯** to rename or delete it.
- **New question** starts a fresh conversation.
- While an answer is being written, the send button becomes a **stop** button. If you leave the page, the answer keeps going; come back to the conversation to see it.

## When an answer is wrong or missing

A bad answer is useful: it shows you what to fix in the model.

| What you see                               | Likely cause                                | What to do                                                                                                                               |
| ------------------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| It used the wrong concept (step 1)         | A term's definition or synonyms are unclear | Improve the definition so it uses the words people say; ask an admin to teach the missing word through **Semantic input**                |
| It couldn't connect two things             | A missing connection                        | Check with the [path finder](Reading-the-Graph.md#how-are-two-concepts-connected-path-finder); ask an admin or the owner to add the link |
| The number is calculated the wrong way     | A metric is missing or wrong                | Add or fix the metric on the term's **Metrics** tab                                                                                      |
| "I couldn't map your question to any term" | The concept isn't in the model yet          | Add it as a term (see [Improving the model](Improving-the-Model.md))                                                                     |

Administrators can see every question asked, and how it was answered, under **Usage analytics** — a great source of ideas for what to improve next.

## In demo mode

The demo has a few scripted answers, which the suggested questions use. Other questions get an explanation of which terms they matched, but no real numbers. On a real system, connected to your data, you can ask anything your model covers.
