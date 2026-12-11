# Reviewing and certifying

The AI's first draft is a good start, but only the people who run the business know what words really mean there. **Reviewing** is reading the draft and fixing it. **Certifying** is putting your name to it: "this is right".

This is the most valuable thing a business expert does in Ontology Studio. Every certified term makes every answer that uses it more trustworthy.

## Why it's worth your time

- **Answers get better.** When someone asks about "revenue", the AI uses the definition and calculation you confirmed — not a guess.
- **Your work is protected.** When the model is regenerated, anything you certified stays exactly as you left it.
- **People know what to trust.** The green tick tells everyone an expert has checked this.

## What to check

For each term, ask yourself:

| Check                                                                                       | Good                                                                                                | Not good                                                   |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Name** — is this the word people actually use?                                            | _Customer_                                                                                          | _Cust Master Rec_                                          |
| **Definition** — would a new colleague understand it? Does it say what's in and what's out? | _An organization or individual that buys goods from us, with billing, credit and delivery details._ | _Customer table._                                          |
| **Synonyms** — are the other words people use listed?                                       | _Client, Account, Buyer_                                                                            | —                                                          |
| **Attributes** — are the facts named sensibly, and do they come from the right place?       | _Credit limit_ ← `customers.creditlimit`                                                            | _Credit limit_ ← `orders.comments`                         |
| **Metrics** — is the calculation the one your company agrees on?                            | Revenue _excludes_ refunds                                                                          | Revenue _includes_ refunds, but Finance doesn't count them |
| **Owner** — is the right team responsible?                                                  | _Sales Analytics_                                                                                   | _No owner_                                                 |

You don't have to read the SQL behind a metric yourself. If you're not sure a calculation is right, leave it uncertified and ask someone who knows SQL, or the term's owner.

### Writing a good definition

- Start with what kind of thing it is: _"A purchase order sent to a supplier…"_
- Say what makes it different from similar things: _"…as opposed to a customer order."_
- Mention anything people commonly get wrong: _"Includes cancelled orders; filter on status to exclude them."_
- Keep it to one to three sentences. Avoid technical names.

---

## The Review inbox

Open **Review** from the menu. It lists every term that isn't fully certified, and shows one term at a time on the right.

![The Review inbox](images/review.png)

1. The terms waiting for review. The coloured icon shows each one's status.
2. Where you are in the list.
3. Certify everything about this term in one go.
4. Your progress this session.

Use **Owner** and **Status** at the top to show only your team's terms, or only ones nobody has touched yet.

### Working through it with the keyboard

| Key                                     | Does                                                        |
| --------------------------------------- | ----------------------------------------------------------- |
| **J** or **↓**                          | Next term                                                   |
| **K** or **↑**                          | Previous term                                               |
| **E**                                   | Edit the definition                                         |
| **A**                                   | Certify this term's name, definition and all its attributes |
| **S**                                   | Skip it for now                                             |
| **Ctrl + Enter** (**⌘ + Enter** on Mac) | Save your edit and certify, in one go                       |

A typical rhythm: read → fix the definition if needed (**E**, type, **Ctrl + Enter**) → or just **A** if it's already right → next.

**Metrics are certified separately.** A metric is a calculation, so it's best checked by someone who can read it. **A** doesn't certify metrics; if a term has unchecked metrics, it stays _partly certified_ and the inbox tells you how many are left. Open the term and certify each metric on its **Metrics** tab once someone has checked the calculation.

**If a term has no definition yet**, certifying it only confirms the name and attributes, so it also stays _partly certified_. The inbox moves you on and reminds you to add a definition — press **E** to write one.

### Certifying just one part

On a term's page or in the details panel, each part has its own **Certify** button: the name, the definition, and every attribute and metric. Click it to certify just that part; click the green **Certified** badge to undo it.

---

## Certifying many terms at once

In the **Glossary**, tick the boxes next to several terms. A bar appears at the bottom where you can **certify** them all, **assign an owner**, or **add a tag** in one step. Use this when you're confident about a whole group — for example, after a workshop where your team agreed all the _Supply chain_ definitions.

---

## Who can certify?

Admins can certify anything. Viewers can certify things owned by a team they belong to. If the **Certify** button is greyed out, either you don't have permission (ask the owner or an administrator), or — for a definition — there's no definition to certify yet.
