# Reading the graph

The **Graph** page draws your model as a map: business concepts are boxes, and the connections between them are lines. It's the quickest way to understand how your business fits together — and to spot what's missing.

Open it from **Graph** in the left-hand menu.

![The graph, showing business terms](images/graph-terms.png)

1. **What to show:** _Terms_ (business concepts only), _Terms + tables_ (concepts plus where their data lives), or _Tables_ (the raw data only).
2. **A term.** Each box is one business concept.
3. **Layout:** how the boxes are arranged (see below).
4. **Edit:** switch on editing to add or change terms and connections.
5. **Legend:** what each line and outline means. Click the × to hide it, or **Legend** to bring it back.
6. **Mini-map:** where you are in the whole picture. Drag inside it to move around.

---

## The boxes (nodes)

### A term

```
┃ Customer                                (•)
┃ 15 attributes · 1 metrics
```

- **Purple bar on the left** — it's a business term.
- **Name** — the business word.
- **"15 attributes · 1 metrics"** — how many facts and calculations it has.
- **Icon on the right** — its status: dotted grey circle = _needs review_, amber circle = _partly certified_, green tick = _certified_.

### A table

```
 ▦  customers                             (✓)
    15 columns · wideworldimporters / sales
```

- **Grid icon and lowercase name** — it's a table of raw data, shown with its technical name.
- **"15 columns · wideworldimporters / sales"** — how many columns it has, and which database and schema (cabinet and drawer) it lives in.
- A table with a different icon is a **view** — a ready-made table built from other tables.
- **"Junction table"** means the table only exists to link two others (see [How the model is built](How-the-Model-Is-Built.md)).

When you zoom far out, boxes shrink to just their names so you can see the whole picture.

### The "+ 3" badge

A small **+ number** on the corner of a box means it has that many connections that aren't shown right now. Click it to bring them onto the map.

### Dashed outlines

- **Dashed green outline** — something you've added or changed in edit mode that hasn't been published yet.
- **Dashed red outline, faded** — something you've marked for deletion that hasn't been published yet.

See [Improving the model](Improving-the-Model.md) for how publishing works.

---

## The lines (connections)

| Looks like   | Name                  | Between       | Means                                                                 |
| ------------ | --------------------- | ------------- | --------------------------------------------------------------------- |
| solid purple | **Relates to**        | term – term   | These business concepts are connected (_Customer_ — _Order_)          |
| dashed teal  | **Represents**        | term – table  | This term's data is stored in that table (_Customer_ - - _customers_) |
| solid blue   | **Foreign key**       | table – table | IT has officially linked these tables                                 |
| dotted grey  | **Joined in queries** | table – table | People often combine these tables in reports                          |

The legend at the bottom of the graph always shows the lines for the view you're in.

---

## Zooming in on one concept (focus)

The full map can be busy. To understand one concept, **focus** on it: double-click a box, or right-click it and choose **Focus here**.

![Focused on Customer, with its table](images/graph-focus.png)

1. **Customer** — the term we're focused on.
2. **customers** — the table where Customer data is stored.
3. The dashed **Represents** line between them.
4. A **+ number** badge: more connections are hidden here. Click to show them.
5. **How far to look:** _1 hop_ shows only direct neighbours; _2 hops_ adds their neighbours too, and so on. Click **×** to see everything again.

Focusing changes the web address, so you can copy the link and send a colleague straight to the same view.

---

## Right-click for actions

Right-click any box to see what you can do with it.

![The right-click menu](images/graph-menu.png)

- **Show details** — open the details panel on the right (same as a single click).
- **Open term page** — the full page for this term.
- **Focus here** — zoom in on this concept and its neighbours.
- **Show N hidden connections** — bring hidden neighbours onto the map.
- **Hide from view** — take this box off the map for now. A _"N hidden · Show"_ button appears at the top to bring them all back.
- **Find path from here / to here** — see how two concepts are connected (below).
- **Ask about …** — open a question about this concept in **Ask**.

In edit mode the menu also offers **Rename…**, **Link to a table…** and **Delete term**.

---

## How are two concepts connected? (path finder)

Wondering how _City_ and _Supplier_ are related? Right-click _City_ → **Find path from here**, then right-click _Supplier_ → **Find path to here**. Or press **P** and pick both terms.

The path finder lists every step in between — for example: _City_ is represented by `cities`, which is referenced by `suppliers`, which represents _Supplier_ — and highlights that route on the map. If two terms aren't connected at all, it tells you; that's often a sign of a missing connection worth fixing.

---

## Getting around

| To…                             | Do this                                              |
| ------------------------------- | ---------------------------------------------------- |
| Move around                     | Drag an empty part of the map                        |
| Zoom                            | Scroll, or use **+** and **−** at the bottom left    |
| Fit everything on screen        | Press **F**, or the square icon at the bottom left   |
| Find a term or table on the map | **Find…** at the top, then type its name             |
| Show only some terms            | **Filters** — by status, owner, tag or zone          |
| Show one database               | The **All databases** menu next to the view switcher |
| Rearrange the boxes             | Drag a box; or choose a layout                       |
| Save a picture                  | **⋯** menu → **Export PNG** or **Export SVG**        |

### Layouts

| Layout      | Good for                                                                      |
| ----------- | ----------------------------------------------------------------------------- |
| **Organic** | The default. Related concepts cluster together naturally.                     |
| **Layered** | Seeing a hierarchy, flowing left to right.                                    |
| **Radial**  | Focus mode: the focused concept in the middle, neighbours in rings around it. |
| **Grid**    | A tidy overview when you just want to scan names.                             |

Press **L** to re-run the layout if things get messy after dragging boxes around.

---

**Next:** [Your first 15 minutes →](Your-First-15-Minutes.md)
