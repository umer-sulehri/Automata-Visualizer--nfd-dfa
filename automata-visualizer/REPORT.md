# Automata Visualizer Tool — Project Report

**Course:** Theory of Automata
**Project:** Interactive NFA/DFA Visualizer
**Deliverable:** Final Report

---

## Table of Contents
1. Introduction
2. System Architecture
3. Data Model
4. Diagram Editor Implementation
5. Simulation Algorithm
6. ε-Closure Algorithm
7. Subset Construction Implementation
8. DFA Minimization (Extension)
9. Regex-to-NFA (Extension)
10. The Five Example Automata
11. Save / Load and Persistence
12. Testing and Verification
13. User Guide
14. Limitations and Future Work
15. Conclusion

---

## 1. Introduction

### 1.1 Purpose
The Automata Visualizer Tool is an interactive, browser-based educational
application that makes the execution of finite automata **visible**. It lets a
user draw a Deterministic Finite Automaton (DFA) or Non-deterministic Finite
Automaton (NFA) on a canvas, type an input string, and watch the automaton
process that string one character at a time, with the active state(s)
highlighted at every step.

Beyond drawing, the tool implements the genuine theory from the course:
ε-closure computation, NFA simulation over sets of states, the NFA-to-DFA
subset construction algorithm, and DFA minimization. These are the features
that turn a drawing program into a real learning instrument.

### 1.2 Design goals
- **Zero install.** Runs from a single `index.html` opened in any modern
  browser — no server, no build step, no dependencies to download.
- **Original algorithms.** Every automata algorithm (ε-closure, simulation,
  subset construction, minimization, Thompson construction) is implemented by
  the team. No existing automata library (JFLAP, Automaton Simulator, etc.) is
  used.
- **Set-friendly data model.** The internal model is designed from day one to
  represent *sets of states*, so subset construction and minimization sit
  naturally on top of it rather than being grafted on later.

### 1.3 Scope
The tool covers all required core features and four extension features:
DFA minimization, batch string testing, a live transition table, and
regular-expression-to-NFA conversion.

---

## 2. System Architecture

### 2.1 Technology choice and rationale

| Concern | Choice | Why |
| --- | --- | --- |
| Rendering surface | HTML5 Canvas | Fine control over custom shapes — double-ring accepting states, curved parallel arrows, self-loops, start arrows — that would be heavier in DOM/SVG. |
| Application logic | Vanilla JavaScript (ES6) | Keeps the tool a set of static files runnable from `file://`; no framework or bundler. |
| Backend | None | All computation is client-side. Persistence is JSON download/upload plus `localStorage`. |
| Styling | Plain CSS3 | A small custom stylesheet; no UI framework needed. |

This stack means deployment is trivial: zip the folder, or just open the HTML
file. It also keeps the automata logic — the academically important part —
completely under the team's control.

### 2.2 Module decomposition
The codebase is split into single-responsibility modules. Each attaches a
namespace object to `window`, so they load with plain `<script>` tags in
dependency order and remain individually testable.

```
js/
├── epsilonClosure.js     ε-closure, move, transition index, set keys
├── simulator.js          step-by-step DFA & NFA simulation
├── subsetConstruction.js NFA → DFA + mapping table + trace
├── minimization.js       partition-refinement DFA minimization
├── regexToNfa.js         Thompson construction
├── storage.js            JSON serialize/deserialize, download, autosave
├── examples.js           the five embedded example automata
├── editor.js             canvas renderer + mouse interaction
└── app.js                UI controller wiring everything to the DOM
```

### 2.3 Layered design

```
┌──────────────────────────────────────────────┐
│  Presentation:  index.html · style.css         │
├──────────────────────────────────────────────┤
│  Controller:    app.js (DOM events, glue)       │
├──────────────────────────────────────────────┤
│  View/Edit:     editor.js (Canvas render+input) │
├──────────────────────────────────────────────┤
│  Algorithms:    epsilonClosure · simulator ·    │
│                 subsetConstruction · minimization│
│                 · regexToNfa                     │
├──────────────────────────────────────────────┤
│  Data/IO:       storage.js · examples.js         │
└──────────────────────────────────────────────┘
```

The algorithm layer has **no knowledge of the DOM or Canvas**. It operates only
on plain automaton objects. This separation is what allows the same algorithms
to be unit-tested in Node (see Section 12) and reused across the main editor and
the read-only conversion/minimization panels.

### 2.4 Component layout
```
┌──────── top bar: title · NFA/DFA toggle · examples · export/import/clear ────┐
├───────────┬───────────────────────────────┬────────────────────────────────┤
│  Tools    │   State Diagram (main canvas)  │  Analysis tabs:                 │
│  select   │                               │   NFA→DFA | Table | Minimize |   │
│  add state│                               │   Batch  | Regex                 │
│  add trans├───────────────────────────────┤  (read-only DFA canvas,          │
│  mark strt│   String Simulation            │   mapping list, trace box)       │
│  mark acpt│   input · step/run · verdict   │                                  │
│  ε-closure│                               │                                  │
└───────────┴───────────────────────────────┴────────────────────────────────┘
                              status bar
```

---

## 3. Data Model

The model is intentionally minimal and set-friendly.

```javascript
// A state
{ id: "q0", label: "q0", x: 150, y: 100, isStart: true, isAccepting: false }

// A transition (label "ε" denotes an epsilon move)
{ from: "q0", to: "q1", label: "a" }

// The whole automaton
{
  type: "NFA" | "DFA",
  states: [ /* State */ ],
  transitions: [ /* Transition */ ],
  alphabet: ["a", "b"]
}
```

### 3.1 Key design decision
Transitions are stored as **flat `(from, to, label)` triples**, not embedded
inside state objects. A helper, `buildTransitionIndex()`, converts them into a
fast lookup:

```javascript
index[fromId][symbol] = [toId, toId, ...]   // always an array
```

Because every target is an array of ids, computing **sets of states** — the
core operation behind ε-closure, NFA simulation, and subset construction —
needs no change to the model. This directly avoids the most common failure mode
for this project: discovering late that the data model cannot represent the
state sets that subset construction requires.

---

## 4. Diagram Editor Implementation

The editor (`editor.js`) is a reusable `Editor` class bound to one canvas. The
main instance is interactive; the conversion and minimization panels create
read-only instances (`interactive: false`) that reuse the exact same renderer.

### 4.1 Interaction modes
A single `mode` field drives mouse behavior:

| Mode | Behavior |
| --- | --- |
| Select / Drag | Click-and-drag a state to reposition it. |
| Add State | Click empty canvas to create a state (first one becomes start). |
| Add Transition | Click source state, then destination; a prompt asks for the label. |
| Mark Start | Click a state to make it the start state. |
| Mark Accepting | Click a state to toggle its accepting status. |
| Delete | Click a state (and its transitions) or a transition label to remove it. |

### 4.2 Rendering details
- **Accepting states** are drawn with a second inner ring (double circle).
- **Start state** has an incoming arrow from the left.
- **Self-loops** render as a small circle above the state with an arrowhead.
- **Parallel transitions** (multiple edges between the same pair, or edges in
  both directions) are separated using a quadratic Bézier curve whose control
  point is offset perpendicular to the line, so arrows never overlap.
- **Labels** sit on a small white background rectangle so they stay readable
  over edges and the grid.
- **Active states** during simulation are filled green; the active transition
  is thickened and colored green.

### 4.3 DFA constraint enforcement
When the automaton is in DFA mode, the editor rejects:
- ε-transitions, and
- a second transition leaving the same state on a symbol it already uses.

A status message explains each rejection, teaching the determinism rules as the
user draws.

---

## 5. Simulation Algorithm

Simulation produces an array of **step snapshots**; the UI plays them forward or
backward. Each snapshot records the input position, the symbol consumed, the set
of active states *after* ε-closure, a human-readable note, and (when finished)
the accept/reject verdict.

### 5.1 DFA simulation
Straightforward single-state traversal:
1. Start at the unique start state.
2. For each input symbol, follow the single matching transition.
3. If no transition exists, reject immediately.
4. After the last symbol, accept iff the current state is accepting.

The simulator validates that a DFA has exactly one start state and reports an
error otherwise.

### 5.2 NFA simulation
Maintains a **set** of active states:
1. Active set = ε-closure(start states).
2. For each symbol `a`: `active = ε-closure(move(active, a))`.
3. If the active set becomes empty, reject.
4. After the last symbol, accept iff any active state is accepting.

All active states are highlighted simultaneously, making non-determinism
visible. The empty string (ε input) is handled correctly: the verdict depends
solely on whether the start ε-closure contains an accepting state.

---

## 6. ε-Closure Algorithm

`ε-closure(S)` is the set of states reachable from any state in `S` using only
ε-transitions. It is implemented as an iterative worklist (depth-first) search:

```text
ε-closure(S):
  closure ← S
  stack   ← S
  while stack not empty:
    q ← pop(stack)
    for each ε-transition q → r:
      if r ∉ closure:
        add r to closure
        push r onto stack
  return closure
```

This runs in time linear in the number of ε-edges and terminates because each
state is added to the closure at most once. The same routine works for a single
state (`ε-closure({q})`) and for a set, which is why both NFA simulation and
subset construction reuse it.

In the UI, selecting a state in the **ε-Closure** dropdown computes its closure,
prints `ε-closure(q) = { … }`, and highlights every state in the closure on the
canvas.

---

## 7. Subset Construction Implementation

Subset construction (`subsetConstruction.js`) converts an NFA — possibly with
ε-transitions — into an equivalent DFA. Each DFA state corresponds to a *set* of
NFA states.

### 7.1 Algorithm
```text
1. start set  = ε-closure(NFA start states)            → first DFA state
2. worklist   = [ start set ]
3. while worklist not empty:
     T = dequeue()
     for each symbol a in alphabet:
       U = ε-closure( move(T, a) )
       if U is non-empty:
         if U is a new set: create a DFA state, enqueue it
         add DFA transition  T --a--> U
4. a DFA state is accepting iff its set contains any NFA accepting state
```

### 7.2 Set identity
Each state set is given a **canonical key** by sorting its member ids and
joining them. A `Map` from key to DFA-state record guarantees that identical
sets map to the same DFA state, so the construction terminates.

### 7.3 Outputs for teaching
The converter returns three things the UI displays side-by-side with the NFA:
- the **new DFA automaton**, laid out on a circle and rendered read-only;
- a **mapping list**, e.g. `D2 = {q1, q3}`, marking start and accepting states;
- a **construction trace**, e.g.
  `D0 --a--> {q0, q1} = D1 (new)`, recording every step.

The derived alphabet excludes ε, so ε only ever appears inside the NFA, never as
a DFA input symbol — exactly as the theory requires.

---

## 8. DFA Minimization (Extension)

Minimization (`minimization.js`) reduces a DFA to its smallest equivalent form
using partition refinement.

```text
1. partition = { accepting states } , { non-accepting states }
2. repeat:
     for each group G:
       split G so two states stay together only if, for every symbol,
       they transition into the same current group
   until no group splits
3. each final group becomes one minimized state
```

The tool records the partition at **each refinement round** and displays it
(`Round 0: {…} {…}`), so the student can watch groups split. If the user runs
minimization on an NFA, the tool first converts it to a DFA, then minimizes —
this is how the `aba` example reduces from 6 subset-construction states to a
4-state minimal DFA.

---

## 9. Regex-to-NFA (Extension)

`regexToNfa.js` builds an ε-NFA from a regular expression using **Thompson's
construction**. The pipeline is:
1. insert explicit concatenation operators,
2. convert infix to postfix with a shunting-yard parser (precedence:
   `* + ?` > concatenation > `|`),
3. build NFA fragments on a stack — one small ε-NFA per operator.

Supported syntax: single-character literals, concatenation, union `|`, Kleene
star `*`, plus `+`, optional `?`, and parentheses. The resulting NFA is laid out
left-to-right by BFS depth and loaded straight into the editor, connecting this
project to the Mini Regex Engine concepts.

---

## 10. The Five Example Automata

The tool ships with five loadable examples (embedded in `examples.js`, and also
provided as standalone JSON in `examples/`). They serve as teaching cases and as
the primary test fixtures.

| # | Type | Language | Sample results |
| --- | --- | --- | --- |
| 1 | DFA | Even number of `a`'s | `aa`→accept, `a`→reject, `abba`→accept, `bab`→reject |
| 2 | NFA | Strings ending in `ab` | `ab`→accept, `aab`→accept, `ba`→reject |
| 3 | ε-NFA | `a*` \| `b*` | `aaa`→accept, `bbb`→accept, `ab`→reject, ε→accept |
| 4 | DFA | Binary divisible by 3 | `110`(6)→accept, `101`(5)→reject |
| 5 | NFA | Contains `aba` | `aba`→accept, `babab`→accept, `bb`→reject |

Example 3 directly demonstrates ε-closure: the closure of the start state spans
both the `a*` and `b*` branches. Example 5 demonstrates the minimization
benefit: raw subset construction yields six states, which minimize to four.

---

## 11. Save / Load and Persistence

`storage.js` handles all input/output:
- **Export** serializes the current automaton to pretty-printed JSON and triggers
  a browser download.
- **Import** reads a JSON file, validates that it has `states` and `transitions`
  arrays, normalizes the fields, and loads it into the editor.
- **Autosave** writes the current automaton to `localStorage` on every change,
  so reopening the tool restores the last diagram.

> Note: because browsers block `fetch()` of local files over the `file://`
> protocol, the example dropdown loads from the embedded copies in
> `examples.js`. The `.json` files in `examples/` are kept for save/load
> reference and screenshots.

---

## 12. Testing and Verification

A Node-based harness (`test/logic.test.js`) shims `window` and loads the
algorithm modules directly, then runs 35 assertions:
- all five examples against their expected accept/reject results;
- ε-closure size for the ε-NFA start state;
- subset construction language-equivalence spot checks;
- confirmation that the `aba` NFA minimizes to a 4-state DFA;
- regex engine results for `(a|b)*ab`.

```bash
node test/logic.test.js
# → 35 passed, 0 failed.
```

Because the algorithm layer is DOM-free, these tests run headlessly and give
fast, reliable regression coverage independent of the UI.

---

## 13. User Guide

### 13.1 Opening the tool
Open `automata-visualizer/index.html` in any modern browser. No installation.

### 13.2 Building an automaton by hand
1. Choose **NFA** or **DFA** in the top toggle.
2. Click **Add State** and click on the canvas to place states. The first state
   becomes the start state automatically.
3. Click **Mark Start** / **Mark Accepting** and click a state to set its role.
4. Click **Add Transition**, click the source state, then the destination, and
   type a label (a single character, or `ε` / `eps` for epsilon).
5. Use **Select / Drag** to reposition states, and **Delete** to remove a state
   or a transition label.

### 13.3 Simulating a string
1. Type a string into the **Input string** box.
2. Press **Step** to advance one symbol at a time, **Prev** to go back, or
   **Run all** to jump to the verdict.
3. Active states highlight green; the current input character is marked; the
   verdict shows **ACCEPTED** (green) or **REJECTED** (red).

### 13.4 Viewing ε-closures
Pick a state from the **ε-Closure** dropdown on the left. The closure set is
printed and its states are highlighted.

### 13.5 Converting NFA → DFA
Open the **NFA→DFA** tab and press **Run Subset Construction**. The resulting
DFA is drawn, with the state-set mapping and a step-by-step trace beneath it.

### 13.6 Extensions
- **Table** tab: live formal transition table.
- **Minimize** tab: minimized DFA plus the partition table per round.
- **Batch** tab: paste one string per line to get an accept/reject table (an
  empty line tests ε).
- **Regex** tab: enter a pattern such as `(a|b)*ab` to generate an NFA.

### 13.7 Saving and loading
Use **Export JSON** to download the automaton and **Import JSON** to load one
back. Work also autosaves to the browser automatically.

### 13.8 Suggested demo flow
1. Load **Example 3 (ε-NFA, `a*|b*`)**; show the ε-closure of the start state.
2. Run `aaa` step-by-step; show acceptance.
3. Convert NFA→DFA; explain the mapping.
4. Load **Example 4 (divisible by 3)**; run batch tests on `110`, `101`, `1001`.

---

## 14. Limitations and Future Work
- Transition labels are single characters; multi-character/range labels are not
  supported.
- Example files load from embedded data rather than `fetch()` due to `file://`
  CORS restrictions.
- Layout for converted/minimized DFAs is circular, not force-directed; very
  large automata may need manual repositioning.
- Future directions noted in the spec: pushdown automata, a Turing machine
  simulator, automatic graph layout (e.g. D3 force-directed), and collaborative
  editing.

---

## 15. Conclusion
The Automata Visualizer Tool meets all core requirements and adds four
extensions. Its defining strength is the set-friendly data model, which let the
ε-closure, NFA simulation, subset construction, and minimization algorithms be
implemented cleanly and verified independently of the interface. The result is a
tool that does not merely draw automata but actually executes the theory from
the course — and one that future students can use to learn the same concepts.
