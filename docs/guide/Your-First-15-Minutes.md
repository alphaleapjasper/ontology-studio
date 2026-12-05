# Your first 15 minutes

A guided tour using the demo company, *Wide World Importers*. Follow along in demo mode: nothing you do can break anything, and **Reset data** in the purple banner puts everything back.

You'll learn to: read the Overview, look up a term, see how it connects on the graph, certify something, and ask a question.

---

## 1. Look at the Overview (1 minute)

The **Overview** is your home page.

![The Overview page](images/overview.png)

1. **The menu.** *Model* is where the dictionary lives, *Use* is where you get answers, *Govern* is for organising, and *Administer* is for setup.
2. **The checklist.** Five steps from an empty system to a trusted model. The highlighted step is what to do next.
3. **Search or jump to…** — find anything, from any page. Shortcut: **Ctrl K** (Windows) or **⌘ K** (Mac).
4. **Model status.** *Model up to date* means the AI isn't currently generating anything.
5. **How big the model is:** business terms, attributes, metrics and relationships.
6. **Waiting for review** — the uncertified terms that would help most if someone checked them.

---

## 2. Look up a term (3 minutes)

1. Click **Glossary** in the menu.
2. Type **client** in the search box. *Customer* appears, because "Client" is one of its synonyms.
3. Click **Customer**. A details panel opens on the right. Read its definition, see who owns it (*Sales Analytics*), and scroll to see its attributes — *Customer name*, *Credit limit* and so on.
4. Click **Open full page** at the top of the panel (the square with an arrow) for the term's full page.

**Notice:** under each attribute there's a grey technical name like `customers.creditlimit`. That's where the fact actually lives: the `creditlimit` column of the `customers` table.

---

## 3. See how it connects (3 minutes)

1. On Customer's page, click **View in graph**. The graph opens, focused on Customer.
2. Choose **Terms + tables** at the top left to see where the data lives.
3. Find the dashed teal line from *Customer* to the `customers` table: that's **Represents**, meaning Customer data is stored there.
4. The purple lines go to related concepts: *Order*, *Invoice*, *Customer Category*, *Buying Group*…
5. Click **2 hops** at the top to see one step further out. Click **×** to see everything.

Want the full explanation of what's on screen? See [Reading the graph](Reading-the-Graph.md).

---

## 4. Certify something (3 minutes)

1. Click **Review** in the menu. You'll see a list of terms nobody has confirmed yet.
2. The first one is selected. Read its name and definition on the right.
3. If the definition looks wrong, click it, type a better one, and click **Save** (or press **E** to start editing straight away).
4. When you're happy, press **A** (or click **Certify all**). The term is confirmed, and the next one comes up.
5. Press **J** to skip down the list or **K** to go back up.

Made a mistake? Edits to names and definitions show a message at the bottom right with **Undo**. To take back a certification, open the term and click its green **Certified** badge to switch it off.

More on this: [Reviewing and certifying](Reviewing-and-Certifying.md).

---

## 5. Ask a question (3 minutes)

1. Click **Ask** in the menu.
2. Click the suggestion **Which products bring in the most revenue?**
3. Watch the steps: it finds the right concepts, writes and checks a query, then runs it.
4. Read the answer and the chart. Click **SQL** to see the exact calculation it used, or **CSV** to download the numbers for a spreadsheet.

Try your own question next, for example *"How many customers are on credit hold?"*. (In demo mode, only a few questions have real-looking answers; on a real system you can ask anything your model covers.)

More on this: [Asking questions](Asking-Questions.md).

---

## You're done 🎉

You've used the four things most people do every day: **look up**, **explore**, **confirm** and **ask**. From here:

- Learn the words properly: [Key ideas in plain English](Key-Ideas.md)
- Find any screen: [Finding your way around](Finding-Your-Way-Around.md)
- Fix something that's wrong: [Improving the model](Improving-the-Model.md)
