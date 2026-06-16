# Automata Visualizer Tool

An interactive, browser-based tool for building and understanding **DFA** and **NFA**
state machines. Draw automata by hand, simulate strings step-by-step with live
state highlighting, compute ε-closures, and convert NFAs to DFAs via subset
construction — all in the browser, no server required.

All automata algorithms (ε-closure, simulation, subset construction, minimization,
Thompson construction) are implemented from scratch, with no external automata
libraries.

## Quick start

Open `index.html` in any modern browser. That's it — no build step, no server.

```text
open index.html        # macOS
```

## Features

### Core
- **State editor** — click to add states, drag to reposition, mark start/accepting, delete.
- **Transition editor** — click source then destination to draw a labeled transition. Supports single characters, ε (epsilon), self-loops, and curved parallel arrows.
- **NFA / DFA mode toggle** — DFA mode enforces determinism (no ε, one transition per symbol per state).
- **Step-by-step simulation** — type a string and Step through it. Active states highlight green; the current input character is marked. Final verdict shows Accept (green) / Reject (red).
- **ε-closure display** — pick any state to see and highlight its ε-closure.
- **NFA → DFA conversion** — runs subset construction and renders the resulting DFA in a side panel, with each DFA state labeled by its NFA state set (e.g. `D2 = {q1, q3}`) plus a step-by-step trace.
- **Save / load** — export the current automaton to JSON, import it back. Five pre-built examples load from the dropdown. Work autosaves to localStorage.

### Extensions
- **DFA minimization** — partition-refinement (Hopcroft-style) with the partition table shown at each round.
- **Batch testing** — paste many strings, get an accept/reject table.
- **Transition table** — live formal transition table (states × alphabet).
- **Regex → NFA** — Thompson's construction for literals, concatenation, `|`, `*`, `+`, `?`, and parentheses.

## Pre-built examples
1. DFA — even number of a's
2. NFA — strings ending in `ab`
3. ε-NFA — `a* | b*`
4. DFA — binary strings divisible by 3
5. NFA — strings containing `aba`

## Project structure
```text
automata-visualizer/
├── index.html
├── css/style.css
├── js/
│   ├── epsilonClosure.js     # ε-closure + move
│   ├── simulator.js          # DFA/NFA step simulation
│   ├── subsetConstruction.js # NFA → DFA
│   ├── minimization.js       # DFA minimization
│   ├── regexToNfa.js         # Thompson construction
│   ├── storage.js            # JSON save/load + autosave
│   ├── examples.js           # embedded example automata
│   ├── editor.js             # canvas diagram editor + renderer
│   └── app.js                # UI controller
├── examples/                 # the five examples as standalone JSON
└── test/logic.test.js        # Node smoke tests for the algorithms
```

## Data model
```javascript
// State
{ id: "q0", label: "q0", x: 150, y: 100, isStart: true, isAccepting: false }

// Transition
{ from: "q0", to: "q1", label: "a" }   // label "ε" for epsilon

// Automaton
{ type: "NFA", states: [...], transitions: [...], alphabet: ["a", "b"] }
```
The data model stores transitions as `(from, to, label)` triples and computes
state *sets* on demand, so subset construction and minimization work naturally
on top of it.

## Running the tests
```bash
node test/logic.test.js
```
Verifies all five examples against their expected accept/reject results, checks
ε-closure, confirms the `aba` NFA minimizes to a 4-state DFA, and validates the
regex engine. 35 assertions.

## License
Developed for educational purposes (Theory of Automata course project).
