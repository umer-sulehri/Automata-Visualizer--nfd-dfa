# Architecture Design Document — Automata Visualizer Tool

## 1. Technology choice & rationale
- **HTML5 Canvas** for the diagram surface — fine-grained control over custom
  rendering (double-ring accepting states, curved parallel arrows, self-loops,
  start arrows) that DOM/SVG would make heavier.
- **Vanilla JavaScript (ES6)**, no framework — keeps the tool a set of static
  files that run from `file://` with zero build/deploy steps.
- **No backend** — everything runs client-side; persistence is JSON
  download/upload plus localStorage autosave.
- No external automata library is used. All automata logic is original.

## 2. Data model
The model is set-friendly *by design* so subset construction and minimization
sit naturally on top of it (this is the failure mode the spec warns about).

```javascript
State      = { id, label, x, y, isStart, isAccepting }
Transition = { from, to, label }   // label === "ε" marks an epsilon move
Automaton  = { type: "NFA"|"DFA", states:[State], transitions:[Transition], alphabet:[symbol] }
```

Transitions are stored as flat `(from, to, label)` triples rather than embedded
in state objects. A `buildTransitionIndex()` helper turns them into
`index[stateId][symbol] = [targetIds...]` on demand. Because targets are always
arrays, computing **sets of states** (the heart of ε-closure and subset
construction) requires no model change.

## 3. Module responsibilities
| Module | Responsibility |
| --- | --- |
| `epsilonClosure.js` | `buildTransitionIndex`, `epsilonClosure`, `move`, set keys |
| `simulator.js` | step-by-step DFA & NFA simulation, `accepts()` verdict |
| `subsetConstruction.js` | NFA → DFA, mapping table, construction trace |
| `minimization.js` | partition-refinement DFA minimization |
| `regexToNfa.js` | Thompson construction (extension) |
| `storage.js` | JSON serialize/deserialize, download, autosave |
| `examples.js` | the five embedded example automata |
| `editor.js` | canvas rendering + mouse interaction (reusable read-only mode) |
| `app.js` | UI controller wiring everything to the DOM |

The same `Editor` class renders the main interactive canvas and the read-only
conversion/minimization panels (`interactive: false`).

## 4. UI layout
```
┌──────────────────────── top bar: title · NFA/DFA toggle · examples · save/load ─┐
├───────────┬───────────────────────────────┬──────────────────────────────────┤
│  Tools    │   State Diagram (canvas)      │  Analysis tabs:                  │
│  - select │                               │   NFA→DFA | Table | Minimize |   │
│  - state  │                               │   Batch | Regex                  │
│  - trans  ├───────────────────────────────┤  (DFA canvas + mapping + trace)  │
│  - start  │   String Simulation           │                                  │
│  - accept │   input · step/run · verdict  │                                  │
│  ε-closure│                               │                                  │
└───────────┴───────────────────────────────┴──────────────────────────────────┘
                          status bar
```

## 5. Algorithm notes
- **ε-closure** — worklist/DFS over ε-edges until no new states are added.
- **NFA simulation** — maintain a set of active states; each symbol does
  `move` then `ε-closure`; accept if any active state is accepting.
- **Subset construction** — DFA state = ε-closure of an NFA state set; new DFA
  states discovered via a worklist; canonical sorted-id keys deduplicate sets.
- **Minimization** — start from {accepting},{non-accepting}; refine groups by
  per-symbol target-group signature until stable.
