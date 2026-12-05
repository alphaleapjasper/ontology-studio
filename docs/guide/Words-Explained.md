# Words explained (A–Z)

Every word you'll meet in Ontology Studio, in plain English. Words in *italics* have their own entry.

| Word | Means |
|---|---|
| **Acronym** | A short form your company uses, like *ARR* for annual recurring revenue. Administrators list them under **Semantic input** so the AI understands them. |
| **Admin** | A *role* that can do everything, including setup. |
| **Agent** | An AI assistant or program that uses your model, for example to answer questions in a chat tool. It connects with an *API token*. |
| **Analysis** | A saved, approved query that agents can reuse. Optional; found under **Analyses**. |
| **API token** | A password for programs. Lets an *agent* use the model on your behalf. Shown only once when created. |
| **Attribute** | One fact about a *term*, taken from one *column*. *Credit limit* is an attribute of *Customer*. |
| **Bridge table** (junction table) | A *table* that only exists to link two others. The AI turns it into a direct connection between two terms. |
| **Catalog** | The inventory of your raw data: every *database*, *schema*, *table* and *column*. |
| **Certified** | An expert has confirmed it's right. Shown with a green tick. Certified things are never overwritten by *generation*. |
| **Change set** | Your list of pending *structural changes*, shown under **Changes** on the graph, waiting to be published. |
| **Column** | One column of a *table*, holding one kind of fact, such as `creditlimit`. |
| **Connection** | (1) The setup that lets Studio read a *database*. (2) Loosely, any line between two things on the graph — see *relationship*. |
| **Conversation** | A chat in **Ask**: your questions and the answers, kept so you can come back to them. |
| **CSV** | A simple file of rows and columns that opens in Excel or Google Sheets. |
| **Database** | A store of data, like a filing cabinet. Contains *schemas*. |
| **Definition** | One to three sentences saying what a *term* means. The most important thing to get right. |
| **Demo mode** | A safe practice version of Studio with a made-up company. Nothing you do affects real data. |
| **Edit mode** | The graph mode for *structural changes*. Switch it on with **Edit** or the **M** key. |
| **Focus** | Showing one concept on the graph with only its nearby connections. |
| **Foreign key** | An official link between two *tables*, set up by IT: "each order row points to a customer row". |
| **Generation** | The AI writing (or updating) the draft model from your data. Also called *compilation*. |
| **Glossary** | The list of all your *terms*: your company dictionary. |
| **Graph** | The visual map of your model: boxes for terms and tables, lines for *relationships*. |
| **Group** | A team, such as *Sales Analytics*. Groups can *own* parts of the model. |
| **Hop** | One step along a connection on the graph. "2 hops" means neighbours, and neighbours of neighbours. |
| **Joined in queries** | Two *tables* that people often combine in reports. A hint that they belong together. |
| **Layout** | How boxes are arranged on the graph: *Organic*, *Layered*, *Radial* or *Grid*. |
| **Metadata** | Data about data: names, types and descriptions of tables and columns — not the business records themselves. |
| **Metric** | An agreed calculation, like *Revenue* = sum of invoice line amounts excluding refunds. Written in *SQL*. |
| **Model** | Short for *semantic model*: all your terms, attributes, metrics and relationships. Same as *ontology*. |
| **Node** | A box on the graph: a *term* or a *table*. |
| **Ontology** | The full map of your business language and how it connects to your data. Same as *model*. |
| **Owner** | The person or *group* responsible for something being right. |
| **Partly certified** | Some parts of a *term* are confirmed, but not all. Shown with an amber circle. |
| **Path finder** | A graph tool that shows how two terms are connected, step by step. |
| **PII** | Personally identifiable information: names, emails, phone numbers and so on. A common *tag*. |
| **Publish** | Apply your *change set* to the model. A *snapshot* is saved first, so you can go back. |
| **Relates to** | A connection between two *terms*: *Customer* relates to *Order*. |
| **Relationship** | Any connection in the model: *relates to*, *represents*, *foreign key* or *joined in queries*. |
| **Represents** | A connection from a *term* to the *table* that stores its data: *Customer* represents `customers`. |
| **Review** | Checking the AI's draft and fixing it. The **Review** page is an inbox for this. |
| **Role** | What someone is allowed to do: *Viewer* or *Admin*. |
| **Rule** | A saved search that applies *tags* automatically, now and after every *generation*. |
| **Schema** | A group of related *tables* inside a *database*, like a drawer in a filing cabinet. |
| **Semantic** | To do with meaning. A *semantic model* is a model of what your business words mean. |
| **Semantic input** | Acronyms and instructions that guide *generation*. |
| **Snapshot** | A saved copy of part of the model from just before a *publish*. You can restore it. |
| **SQL** | The language databases understand. *Metrics* and Ask's calculations are written in it. You don't need to read it to use Studio. |
| **SSO** (single sign-on) | Signing in with your company login instead of a separate password. |
| **Staged** | A change made in *edit mode* that's waiting to be *published*. Shown with a dashed outline. |
| **Structural change** | Adding, deleting or renaming a *term*, or changing which *tables* it *represents*. Goes through a *change set*. |
| **Synonym** | Another word for the same *term*: *Client* for *Customer*. Shown as "Also known as". |
| **Table** | Where data is stored: rows of records, all with the same *columns*, like a spreadsheet tab. |
| **Tag** | A label you can put on anything, like *PII* or *Finance*. |
| **Term** | One business concept, like *Customer* or *Invoice*. The building block of the *glossary*. |
| **Viewer** | A *role* that can read everything, ask questions, and edit what their *group* owns. |
| **View** | A ready-made *table* built from other tables. Shown with its own icon on the graph. |
| **Zone** | An area of the business, such as *Sales*, made up of databases, schemas or tables. Terms join the zones of the tables they represent. |
