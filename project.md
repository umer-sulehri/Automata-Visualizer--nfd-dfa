# Automata Visualizer Tool

## Project Overview

The **Automata Visualizer Tool** is an interactive web-based educational application designed to help students understand the concepts of Deterministic Finite Automata (DFA) and Non-Deterministic Finite Automata (NFA).

Users can create automata visually, simulate string execution step-by-step, compute ε-closures, and convert NFAs into equivalent DFAs using the subset construction algorithm.

The application aims to transform theoretical concepts from the Theory of Automata into an interactive learning experience.

---

## Features

### State Diagram Editor

* Add states by clicking on the canvas.
* Drag and reposition states.
* Mark states as:

  * Start State
  * Accepting State
* Delete states and transitions.
* Support for self-loops and multiple transitions.

### Transition Editor

* Create transitions between states.
* Assign transition labels.
* Support:

  * Single-character transitions
  * ε (epsilon) transitions
* Display curved arrows for parallel transitions.

### DFA and NFA Modes

* Toggle between DFA and NFA modes.
* DFA mode enforces deterministic rules.
* NFA mode supports:

  * Multiple transitions on the same symbol
  * ε-transitions

### String Simulation

* Enter an input string.
* Execute automata step-by-step.
* Highlight active state(s).
* Show current symbol being processed.
* Display final result:

  * Accepted
  * Rejected

### ε-Closure Visualization

* Compute ε-closure for any state.
* Display closure sets during simulation.
* Visual highlighting of reachable states.

### NFA to DFA Conversion

* Implement subset construction algorithm.
* Generate equivalent DFA automatically.
* Display:

  * Generated DFA diagram
  * State mapping
  * Transition relationships

### Save and Load

* Export automata as JSON.
* Import previously saved automata.
* Restore complete diagrams and configurations.

### Pre-built Examples

1. DFA – Even Number of a's
2. NFA – Strings Ending with "ab"
3. ε-NFA – a* | b*
4. DFA – Binary Strings Divisible by 3
5. NFA – Strings Containing "aba"

---

## Extension Features

### DFA Minimization

* Hopcroft's Algorithm
* Partition refinement visualization
* Minimized DFA generation

### Batch String Testing

* Test multiple strings simultaneously.
* Display accept/reject results in a table.

### Transition Table View

* Live transition table generation.
* Updates automatically as automata changes.

### Regex to NFA

* Thompson Construction Algorithm
* Convert regular expressions into NFAs.

---

## Technology Stack

### Frontend

* HTML5
* CSS3
* JavaScript (ES6)

### Visualization

* HTML5 Canvas / SVG

### Optional Libraries

* React.js
* D3.js (for layout assistance)
* Bootstrap / Tailwind CSS

---

## Project Structure

```text
automata-visualizer/
│
├── index.html
├── css/
│   └── style.css
│
├── js/
│   ├── app.js
│   ├── editor.js
│   ├── simulator.js
│   ├── epsilonClosure.js
│   ├── subsetConstruction.js
│   ├── minimization.js
│   └── storage.js
│
├── examples/
│   ├── evenAs.json
│   ├── endingAB.json
│   ├── epsilonNFA.json
│   ├── divisibleBy3.json
│   └── containsABA.json
│
├── assets/
│
└── README.md
```

---

## Data Model

### State Object

```javascript
{
  id: "q0",
  x: 150,
  y: 100,
  isStart: true,
  isAccepting: false
}
```

### Transition Object

```javascript
{
  from: "q0",
  to: "q1",
  label: "a"
}
```

### Automaton Object

```javascript
{
  type: "NFA",
  states: [],
  transitions: [],
  alphabet: ["a", "b"]
}
```

---

## Algorithms

### DFA Simulation

1. Start from initial state.
2. Read symbols sequentially.
3. Follow corresponding transitions.
4. Accept if final state is accepting.

### NFA Simulation

1. Compute ε-closure of start state.
2. Process input symbol.
3. Compute move operation.
4. Apply ε-closure again.
5. Continue until input ends.

### ε-Closure

```text
ε-closure(q)

1. Add q to closure.
2. Follow all ε-transitions.
3. Add reachable states.
4. Repeat until no new states exist.
```

### Subset Construction

```text
1. Compute ε-closure(start).
2. Create first DFA state.
3. For each symbol:
    - Move()
    - ε-closure()
4. Create new DFA states as needed.
5. Continue until all states processed.
```

---

## Installation

### Clone Repository

```bash
git clone https://github.com/your-repository/automata-visualizer.git
```

### Run Project

Simply open:

```text
index.html
```

in any modern browser.

No server installation required.

---

## Testing

### Example Test Cases

#### Even Number of a's

| Input | Result |
| ----- | ------ |
| aa    | Accept |
| a     | Reject |
| abba  | Accept |
| bab   | Reject |

#### Divisible by 3

| Binary | Decimal | Result |
| ------ | ------- | ------ |
| 110    | 6       | Accept |
| 101    | 5       | Reject |

---

## Future Improvements

* Pushdown Automata (PDA)
* Turing Machine Simulator
* Graph Auto Layout
* Collaborative Editing
* Cloud Storage
* Mobile-Friendly Interface

---

## Learning Outcomes

After completing this project, students will understand:

* DFA Design
* NFA Design
* ε-Closure Computation
* Subset Construction
* DFA Minimization
* Graph Visualization
* Interactive Educational Software Development

---

## Authors

Department of Computer Science

Theory of Automata Project

Automata Visualizer Tool

---

## License

This project is developed for educational purposes and academic learning.
