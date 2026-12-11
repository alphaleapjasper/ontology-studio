# Words explained (A–Z)

Every word you'll meet in Ontology Studio, in plain English. Words in _italics_ have their own entry.

| Word                              | Means                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Acronym**                       | A short form your company uses, like _ARR_ for annual recurring revenue. Administrators list them under **Semantic input** so the AI understands them. |
| **Admin**                         | A _role_ that can do everything, including setup.                                                                                                      |
| **Agent**                         | An AI assistant or program that uses your model, for example to answer questions in a chat tool. It connects with an _API token_.                      |
| **Analysis**                      | A saved, approved query that agents can reuse. Optional; found under **Analyses**.                                                                     |
| **API token**                     | A password for programs. Lets an _agent_ use the model on your behalf. Shown only once when created.                                                   |
| **Attribute**                     | One fact about a _term_, taken from one _column_. _Credit limit_ is an attribute of _Customer_.                                                        |
| **Bridge table** (junction table) | A _table_ that only exists to link two others. The AI turns it into a direct connection between two terms.                                             |
| **Catalog**                       | The inventory of your raw data: every _database_, _schema_, _table_ and _column_.                                                                      |
| **Certified**                     | An expert has confirmed it's right. Shown with a green tick. Certified things are never overwritten by _generation_.                                   |
| **Change set**                    | Your list of pending _structural changes_, shown under **Changes** on the graph, waiting to be published.                                              |
| **Column**                        | One column of a _table_, holding one kind of fact, such as `creditlimit`.                                                                              |
| **Connection**                    | (1) The setup that lets Studio read a _database_. (2) Loosely, any line between two things on the graph — see _relationship_.                          |
| **Conversation**                  | A chat in **Ask**: your questions and the answers, kept so you can come back to them.                                                                  |
| **CSV**                           | A simple file of rows and columns that opens in Excel or Google Sheets.                                                                                |
| **Database**                      | A store of data, like a filing cabinet. Contains _schemas_.                                                                                            |
| **Definition**                    | One to three sentences saying what a _term_ means. The most important thing to get right.                                                              |
| **Demo mode**                     | A safe practice version of Studio with a made-up company. Nothing you do affects real data.                                                            |
| **Edit mode**                     | The graph mode for _structural changes_. Switch it on with **Edit** or the **M** key.                                                                  |
| **Focus**                         | Showing one concept on the graph with only its nearby connections.                                                                                     |
| **Foreign key**                   | An official link between two _tables_, set up by IT: "each order row points to a customer row".                                                        |
| **Generation**                    | The AI writing (or updating) the draft model from your data. Also called _compilation_.                                                                |
| **Glossary**                      | The list of all your _terms_: your company dictionary.                                                                                                 |
| **Graph**                         | The visual map of your model: boxes for terms and tables, lines for _relationships_.                                                                   |
| **Group**                         | A team, such as _Sales Analytics_. Groups can _own_ parts of the model.                                                                                |
| **Hop**                           | One step along a connection on the graph. "2 hops" means neighbours, and neighbours of neighbours.                                                     |
| **Joined in queries**             | Two _tables_ that people often combine in reports. A hint that they belong together.                                                                   |
| **Layout**                        | How boxes are arranged on the graph: _Organic_, _Layered_, _Radial_ or _Grid_.                                                                         |
| **Metadata**                      | Data about data: names, types and descriptions of tables and columns — not the business records themselves.                                            |
| **Metric**                        | An agreed calculation, like _Revenue_ = sum of invoice line amounts excluding refunds. Written in _SQL_.                                               |
| **Model**                         | Short for _semantic model_: all your terms, attributes, metrics and relationships. Same as _ontology_.                                                 |
| **Node**                          | A box on the graph: a _term_ or a _table_.                                                                                                             |
| **Ontology**                      | The full map of your business language and how it connects to your data. Same as _model_.                                                              |
| **Owner**                         | The person or _group_ responsible for something being right.                                                                                           |
| **Partly certified**              | Some parts of a _term_ are confirmed, but not all. Shown with an amber circle.                                                                         |
| **Path finder**                   | A graph tool that shows how two terms are connected, step by step.                                                                                     |
| **PII**                           | Personally identifiable information: names, emails, phone numbers and so on. A common _tag_.                                                           |
| **Publish**                       | Apply your _change set_ to the model. A _snapshot_ is saved first, so you can go back.                                                                 |
| **Relates to**                    | A connection between two _terms_: _Customer_ relates to _Order_.                                                                                       |
| **Relationship**                  | Any connection in the model: _relates to_, _represents_, _foreign key_ or _joined in queries_.                                                         |
| **Represents**                    | A connection from a _term_ to the _table_ that stores its data: _Customer_ represents `customers`.                                                     |
| **Review**                        | Checking the AI's draft and fixing it. The **Review** page is an inbox for this.                                                                       |
| **Role**                          | What someone is allowed to do: _Viewer_ or _Admin_.                                                                                                    |
| **Rule**                          | A saved search that applies _tags_ automatically, now and after every _generation_.                                                                    |
| **Schema**                        | A group of related _tables_ inside a _database_, like a drawer in a filing cabinet.                                                                    |
| **Semantic**                      | To do with meaning. A _semantic model_ is a model of what your business words mean.                                                                    |
| **Semantic input**                | Acronyms and instructions that guide _generation_.                                                                                                     |
| **Snapshot**                      | A saved copy of part of the model from just before a _publish_. You can restore it.                                                                    |
| **SQL**                           | The language databases understand. _Metrics_ and Ask's calculations are written in it. You don't need to read it to use Studio.                        |
| **SSO** (single sign-on)          | Signing in with your company login instead of a separate password.                                                                                     |
| **Staged**                        | A change made in _edit mode_ that's waiting to be _published_. Shown with a dashed outline.                                                            |
| **Structural change**             | Adding, deleting or renaming a _term_, or changing which _tables_ it _represents_. Goes through a _change set_.                                        |
| **Synonym**                       | Another word for the same _term_: _Client_ for _Customer_. Shown as "Also known as".                                                                   |
| **Table**                         | Where data is stored: rows of records, all with the same _columns_, like a spreadsheet tab.                                                            |
| **Tag**                           | A label you can put on anything, like _PII_ or _Finance_.                                                                                              |
| **Term**                          | One business concept, like _Customer_ or _Invoice_. The building block of the _glossary_.                                                              |
| **Viewer**                        | A _role_ that can read everything, ask questions, and edit what their _group_ owns.                                                                    |
| **View**                          | A ready-made _table_ built from other tables. Shown with its own icon on the graph.                                                                    |
| **Zone**                          | An area of the business, such as _Sales_, made up of databases, schemas or tables. Terms join the zones of the tables they represent.                  |
