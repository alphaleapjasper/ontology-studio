# Welcome to Ontology Studio

**Ontology Studio helps your business and your data speak the same language.**

Your company's data lives in databases, in tables with names like `sales.invoicelines` and columns like `extendedprice`. Your people — and the AI assistants you want to use — think in business words: _customer_, _revenue_, _late delivery_. Ontology Studio is where you build and look after the dictionary that connects the two.

Once that dictionary is in good shape, anyone can ask a question in plain English — _"Which products bring in the most revenue?"_ — and get an answer they can trust, because "revenue" means the same thing every time, for everyone.

You don't need to know SQL, databases or programming to use it. This guide assumes you don't.

![The Overview page](images/overview.png)

## Where to start

If you have 15 minutes, read these in order:

1. **[Key ideas in plain English](Key-Ideas.md)** — what a _term_, the _glossary_, an _attribute_ and a _metric_ are, with everyday examples. Start here.
2. **[How the model is built](How-the-Model-Is-Built.md)** — what the AI does for you, what it needs from you, and where the connections come from.
3. **[Reading the graph](Reading-the-Graph.md)** — what every box, line, colour and icon on the map means.
4. **[Your first 15 minutes](Your-First-15-Minutes.md)** — a guided tour you can follow with the demo data.

Then use these whenever you need them:

| I want to…                                           | Read                                                            |
| ---------------------------------------------------- | --------------------------------------------------------------- |
| Find my way around the screens                       | [Finding your way around](Finding-Your-Way-Around.md)           |
| Confirm that definitions are right                   | [Reviewing and certifying](Reviewing-and-Certifying.md)         |
| Get answers from my data                             | [Asking questions](Asking-Questions.md)                         |
| Fix a wrong name, definition or connection           | [Improving the model](Improving-the-Model.md)                   |
| Label and organise things, and say who's responsible | [Owners, tags, rules and zones](Owners-Tags-Rules-and-Zones.md) |
| Set things up for my team                            | [For administrators](For-Administrators.md)                     |
| Look up a word I don't understand                    | [Words explained (A–Z)](Words-Explained.md)                     |
| Get a quick answer                                   | [Questions people often ask](FAQ.md)                            |

## Try it without any risk

Ontology Studio has a **demo mode** with a made-up company, _Wide World Importers_, which sells novelty goods to shops. Everything in this guide uses that company as the example. In demo mode nothing you do touches real data: experiment freely, and click **Reset data** in the purple banner at the top to start again.

## The idea in one picture

```
   Business language                        Your data
   ─────────────────                        ─────────
   "Customer"  ───── is stored in ─────►   the customers table
      │  └─ Credit limit ── comes from ──►   the creditlimit column
      │
   places
      │
      ▼
   "Order"     ───── is stored in ─────►   the orders table
      └─ Revenue = add up the order line amounts, leaving out refunds
```

Everything else in Ontology Studio is about building that picture, checking it, and using it.
