# Viva Preparation — Algorithm Explanations

Every student must be able to explain the **ε-closure** algorithm and the
**subset construction** algorithm, and answer follow-up questions. This guide
gives a script-level explanation, a worked example, the matching code location,
and likely examiner questions with answers.

---

## 1. ε-Closure

### 1.1 One-sentence definition
The ε-closure of a state (or set of states) is that state plus **every state
reachable from it by following ε-transitions only**, taking no input symbols.

### 1.2 Why it matters
In an ε-NFA, before the machine reads any symbol it can silently slide along
ε-edges. So the *true* set of states the machine is in is always the ε-closure
of where it appears to be. Both NFA simulation and subset construction depend on
it.

### 1.3 Algorithm (explain it like this)
> "I keep a result set and a stack, both initialized with the starting
> state(s). While the stack isn't empty, I pop a state and look at its
> ε-transitions. For each target not already in the result, I add it and push it
> so its ε-edges get explored too. When the stack empties, the result set is the
> closure."

Pseudocode:
```text
ε-closure(S):
  closure ← copy of S
  stack   ← all states in S
  while stack not empty:
    q ← pop(stack)
    for each transition q --ε--> r:
      if r ∉ closure:
        add r to closure
        push r
  return closure
```

### 1.4 Worked example (Example 3: a* | b*)
Transitions: `q0--ε-->q1`, `q0--ε-->q2`.
- Start: closure = {q0}, stack = [q0].
- Pop q0 → ε-edges to q1 and q2, both new → closure = {q0,q1,q2}, stack=[q1,q2].
- Pop q2 → no ε-edges. Pop q1 → no ε-edges.
- Result: **ε-closure(q0) = {q0, q1, q2}**.

### 1.5 Where it is in the code
`js/epsilonClosure.js` → `epsilonClosureOfSet()` (and `epsilonClosureOfState()`
which calls it).

### 1.6 Likely viva questions
- **Q: Why a stack/worklist and not a single pass?**
  A: ε-edges chain — q0→q1→q2. A new state added may itself have ε-edges, so we
  must revisit. The worklist guarantees we explore every newly added state.
- **Q: Does it terminate? Why?**
  A: Yes. A state is added to the closure at most once and only added states are
  pushed, so the loop runs at most |states| times.
- **Q: Complexity?**
  A: Linear in the number of ε-transitions, O(V + E_ε).
- **Q: What is ε-closure of a state with no ε-edges?**
  A: Just the state itself, {q}.
- **Q: How is the empty string handled?**
  A: The start active set is ε-closure(start); if it contains an accepting
  state, ε is accepted.

---

## 2. Subset Construction (NFA → DFA)

### 2.1 One-sentence definition
Subset construction builds a DFA whose **states are sets of NFA states**; the
DFA simulates "all the places the NFA could be at once."

### 2.2 The core idea
A non-deterministic machine can be in several states simultaneously. If we treat
each *set* of NFA states as a single DFA state, the behavior becomes
deterministic — from a given set, a given symbol leads to exactly one next set.

### 2.3 Algorithm (explain it like this)
> "The DFA start state is the ε-closure of the NFA start state. I put it on a
> worklist. For each unprocessed DFA state T and each input symbol a, I compute
> move(T, a) — all NFA states reachable on a — then take the ε-closure of that.
> The result U is another set of NFA states; that's a DFA state. If I've never
> seen U before, I create it and add it to the worklist. I add a DFA transition
> T --a--> U. A DFA state is accepting if its set contains any NFA accepting
> state. I repeat until the worklist is empty."

Pseudocode:
```text
start  = ε-closure(NFA start)
DFA states = { start }, worklist = [ start ]
while worklist not empty:
  T = dequeue
  for each symbol a in alphabet (excluding ε):
    U = ε-closure( move(T, a) )
    if U not empty:
      if U is new: add to DFA states and worklist
      add DFA transition T --a--> U
mark a DFA state accepting iff its set ∩ NFA accepting ≠ ∅
```

### 2.4 Worked example (Example 2: NFA ending in "ab")
NFA: `q0--a,b-->q0`, `q0--a-->q1`, `q1--b-->q2`, q2 accepting, q0 start (no ε).
- D0 = ε-closure(q0) = {q0}.
- move({q0},a) = {q0,q1} → D1 = {q0,q1}. move({q0},b) = {q0} = D0.
- From D1={q0,q1}: on a → {q0,q1}=D1; on b → {q0,q2} → D2 (accepting, has q2).
- From D2={q0,q2}: on a → {q0,q1}=D1; on b → {q0}=D0.
- DFA states: D0, D1, D2 (D2 accepting). Done.

### 2.5 Where it is in the code
`js/subsetConstruction.js` → `convert()`. It uses `move()` and
`epsilonClosureOfSet()` from `epsilonClosure.js`, and a `Map` keyed by the
sorted, comma-joined member ids to detect already-seen sets.

### 2.6 Likely viva questions
- **Q: What is `move(T, a)`?**
  A: The union of all states reachable from any state in T by a single `a`-edge
  (before applying ε-closure).
- **Q: Why ε-closure after move?**
  A: After consuming a symbol the NFA can again slide along ε-edges, so the true
  resulting set is the ε-closure of the move result.
- **Q: How do you avoid creating the same DFA state twice?**
  A: Each set gets a canonical key (member ids sorted and joined). A Map from
  key to DFA state ensures identical sets map to one state — this also
  guarantees termination.
- **Q: How many DFA states can there be, worst case?**
  A: Up to 2^n for n NFA states (the powerset), though usually far fewer.
- **Q: Why does the DFA alphabet exclude ε?**
  A: ε is not an input symbol; it's consumed inside ε-closure. The DFA reads
  only real symbols.
- **Q: Is the resulting DFA minimal?**
  A: Not necessarily. Subset construction can produce redundant states; our
  Minimize tab runs partition refinement to reduce them (e.g. the `aba` NFA
  gives 6 states that minimize to 4).
- **Q: How do you decide DFA accepting states?**
  A: A DFA state is accepting iff its NFA-state set contains at least one NFA
  accepting state.

---

## 3. Quick connections between the two
- Subset construction **calls** ε-closure twice: once for the start state, and
  once after every `move`.
- Both operate on **sets of states**, which is exactly why our data model stores
  transition targets as arrays and computes sets on demand (see REPORT §3).

---

## 4. Other questions examiners may ask about the tool
- **Q: Where is the automata logic — is any library doing it?**
  A: All in `js/` (`epsilonClosure`, `simulator`, `subsetConstruction`,
  `minimization`, `regexToNfa`). No automata library is used; only the browser
  Canvas API for drawing.
- **Q: How does NFA simulation differ from DFA simulation?**
  A: DFA tracks one current state; NFA tracks a set and applies move + ε-closure
  each step, accepting if any active state is accepting.
- **Q: How does DFA mode enforce determinism?**
  A: The editor rejects ε-transitions and any second transition from a state on
  a symbol it already uses.
- **Q: How does minimization work?**
  A: Partition refinement — start with {accepting},{non-accepting}, repeatedly
  split a group when two members transition into different groups on some
  symbol, until stable.
- **Q: How is data saved?**
  A: JSON export/import plus localStorage autosave (`js/storage.js`).

---

## 5. Per-student division (fill in)
Each member should "own" and be ready to defend specific parts:

| Student | Owns | Must explain |
| --- | --- | --- |
| _____ | Diagram editor + rendering | interaction modes, curved arrows, DFA constraints |
| _____ | Simulation + ε-closure | NFA vs DFA stepping, ε-closure algorithm |
| _____ | Subset construction + minimization | both algorithms above |
| _____ | Examples, save/load, extensions | regex→NFA, batch, transition table |

> Regardless of ownership, **every** student must be able to explain ε-closure
> and subset construction (Sections 1 and 2).
