# Questions people often ask

### Do I need to know SQL or databases to use Ontology Studio?

No. You can look things up, explore the graph, review and certify definitions, organise with owners and tags, and ask questions without any technical knowledge. The only thing that benefits from SQL knowledge is checking the calculation behind a *metric* — and you can ask a colleague to do that part.

### Can I break anything?

Very little, and almost everything can be undone:

- Edits to names, definitions, owners and tags show an **Undo** message.
- Certifications can be switched off again by clicking the green **Certified** badge.
- Structural changes (adding or deleting terms, connecting tables) are only applied when you **publish**, and every publish saves a **snapshot** you can restore.
- Nothing you do in Ontology Studio changes your business data — only the descriptions of it.

In **demo mode**, nothing is real at all, and **Reset data** starts over.

### What's the difference between a term and a table?

A **term** is a business idea (*Customer*). A **table** is where facts are physically stored (`customers`). A term *represents* one or more tables. Business people mostly work with terms; tables are the plumbing underneath. See [Key ideas](Key-Ideas.md).

### What's the difference between an attribute and a metric?

An **attribute** is a fact you look up: *a customer's credit limit*. A **metric** is a number you calculate across many records: *total revenue*, *number of active customers*.

### Why is a term "Partly certified" when its definition is certified?

A term is only fully **Certified** when everything about it is: name, definition, every attribute and every metric. Usually one metric or attribute still needs checking. Open the term to see which parts have no green tick.

### Where did all these terms come from? Who wrote them?

The AI drafted them from the structure of your data during **generation**. See [How the model is built](How-the-Model-Is-Built.md). That's why they need review: the AI makes a good first guess, but only your experts know what's really right.

### If the model is regenerated, will I lose my work?

No. Anything certified is kept exactly as it is. Generation only rewrites the parts nobody has confirmed — one more reason to certify as you go.

### Why does the graph look like a tangled ball of string?

Large models have many connections. Try:

- **Focus** on one concept (double-click it) and use **1 hop**.
- Switch to the **Terms** view to hide tables.
- Use **Filters** to show only your zone or your team's terms.
- Try the **Layered** or **Grid** layout.

See [Reading the graph](Reading-the-Graph.md).

### Ask gave me a wrong answer. What should I do?

Check which concepts it used (shown in its first step) and click **SQL** to see the calculation. Most wrong answers come from an unclear definition, a missing connection or a missing metric. See [Asking questions](Asking-Questions.md#when-an-answer-is-wrong-or-missing) for what to fix.

### I can't edit something. Why?

You may not have permission. Viewers can edit what a team they belong to owns; admins can edit everything. Contact the owner shown in the details panel, or an administrator. (A greyed-out **Certify** button next to an empty definition just means there's nothing to certify yet: write the definition first.)

### I can't see the Edit button on the graph.

Structural changes need admin rights. Ask an administrator to make the change, or to give you the role.

### What does "Model up to date" mean?

That the AI isn't drafting anything right now. While it is, the same spot says **Generating…** and new terms appear as they're ready.

### Who can see what I ask in Ask?

Your conversations are yours. Administrators can see a log of all questions in **Usage analytics**, to improve the model.

### How do I get a colleague to look at exactly what I'm seeing?

Copy the web address. Filters, search words, the graph's focus and view, and the page you're on are all part of the address, so your colleague sees the same view. To share a term, open its full page first.

### Is there a quick way to do things?

Press **Ctrl K** (**⌘ K** on Mac) anywhere to search and jump. Press **?** to see every keyboard shortcut.
