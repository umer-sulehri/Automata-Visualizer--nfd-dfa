# Live Demo Script — Automata Visualizer Tool

**Duration:** ~15 minutes
**Goal:** Show the tool building an ε-NFA from scratch, running a string
step-by-step, displaying ε-closure, converting NFA→DFA, then loading a DFA and
running batch tests.

> Before you start: open `automata-visualizer/index.html` in a browser at full
> screen. Press **Clear** so you begin with an empty canvas. Have this script on
> a second screen or printed.

---

## Part 0 — Opening (1 min)

Say:
> "This is our Automata Visualizer. It runs entirely in the browser with no
> server. Every automata algorithm — ε-closure, simulation, subset
> construction, minimization — is written by us; we use no automata library.
> I'll build an ε-NFA live, simulate a string, show ε-closure, convert it to a
> DFA, then load a DFA example and batch-test it."

Point out the three areas: **tools** (left), **diagram + simulation** (center),
**analysis tabs** (right), and the **status bar** at the bottom that narrates
each action.

---

## Part 1 — Build Example 3 (ε-NFA for `a* | b*`) from scratch (4 min)

Target machine:
- `q0` = start
- `q0 --ε--> q1`, `q0 --ε--> q2`
- `q1 --a--> q1` (self-loop), `q1` accepting
- `q2 --b--> q2` (self-loop), `q2` accepting

Steps:
1. Confirm the top toggle is on **NFA**.
2. Click **Add State**. Click the left side of the canvas → this creates `q0`
   (note: the first state is automatically the start state, shown by the
   incoming arrow).
3. Click two more spots (upper-right, lower-right) → `q1` and `q2`.
4. Click **Mark Accepting**, then click `q1` and `q2`. Say:
   > "Accepting states get a double ring."
5. Click **Add Transition**. Click `q0`, then `q1`. In the prompt type `eps`
   (or `ε`). Say:
   > "Typing 'eps' creates an ε-transition. DFA mode would reject this — NFA
   > mode allows it."
6. **Add Transition** again: `q0` → `q2`, label `eps`.
7. **Add Transition**: `q1` → `q1`, label `a` (this draws a self-loop).
8. **Add Transition**: `q2` → `q2`, label `b`.
9. Switch to **Select / Drag** and nudge any state so the diagram looks clean.

Say:
> "This NFA accepts strings of all a's, or all b's, or the empty string. The two
> ε-edges let the start state reach both branches without consuming input."

---

## Part 2 — Display ε-closure (2 min)

1. On the left, open the **ε-Closure** dropdown and select `q0`.
2. Point to the printed line `ε-closure(q0) = {q0, q1, q2}` and the three
   highlighted states.

Say:
> "ε-closure of q0 is q0 plus everything reachable on ε-edges — so q1 and q2.
> This is exactly the set the NFA starts in before reading any character. Notice
> it already contains accepting states, which is why the empty string is
> accepted."

(Optional) Select `q1` to show `ε-closure(q1) = {q1}` — a state with no ε-edges
is its own closure.

---

## Part 3 — Step-by-step simulation (3 min)

1. In **Input string**, type `aaa`.
2. Press **Step** once. Say:
   > "Step 1 takes the ε-closure of the start state — q0, q1, q2 all
   > highlighted. The note explains it."
3. Press **Step** again. Say:
   > "We read the first 'a'. move({q0,q1,q2}, 'a') gives q1, then ε-closure
   > keeps us at q1. The character we just consumed turns green."
4. Continue pressing **Step** to the end. The verdict shows **ACCEPTED**.
5. Press **Reset**, type `ab`, and press **Run all**. Say:
   > "'ab' mixes symbols, so after reading 'b' from the a-branch the active set
   > becomes empty and it's REJECTED."

Say:
> "During NFA simulation we always track a *set* of active states, applying move
> then ε-closure at each step. All active states light up at once — that's the
> non-determinism made visible."

---

## Part 4 — Convert NFA → DFA (3 min)

1. Open the **NFA→DFA** tab on the right.
2. Press **Run Subset Construction**. A DFA diagram appears.
3. Point to the **state mapping**, e.g. `D0 = {q0, q1, q2}`. Say:
   > "Each DFA state is a *set* of NFA states. D0 is the ε-closure of the start
   > — the same set we saw earlier."
4. Point to the **construction trace**. Say:
   > "The trace logs every step: for each DFA state and each symbol we compute
   > move then ε-closure, and either reuse an existing set or create a new DFA
   > state."

Say:
> "This DFA accepts the same language as the NFA but is fully deterministic —
> exactly one transition per symbol, no ε-edges."

---

## Part 5 — Load Example 4 and batch test (2 min)

1. In the top **Examples** dropdown, choose **4. DFA — Binary divisible by 3**.
   The DFA loads.
2. Briefly explain: three states for remainders 0, 1, 2; `r0` is start and
   accepting.
3. Open the **Batch** tab. Paste:
   ```
   110
   101
   0
   1001
   111
   ```
4. Press **Test all**. Walk through the result table:
   > "110 is 6 — divisible by 3, accept. 101 is 5 — reject. 1001 is 9 — accept.
   > 111 is 7 — reject. The tool ran each string through the DFA and tabulated
   > the verdicts."

(Optional) Show the **Table** tab for the live transition table, or the
**Minimize** tab to show this DFA is already minimal.

---

## Part 6 — Close (30 sec)

Say:
> "To recap: we built an ε-NFA, watched ε-closure and step-by-step simulation,
> converted to a DFA via subset construction, and batch-tested a separate DFA.
> Everything ran client-side with our own algorithms. We also implemented
> minimization, a live transition table, and regex-to-NFA as extensions."

---

## Backup / contingency
- If you mis-click while drawing, switch to **Delete** mode and remove the bad
  state/transition, or press **Clear** and reload via the **Examples** dropdown
  (Example 3 is the ε-NFA) to recover instantly.
- If the live build runs long, load Example 3 from the dropdown instead of
  drawing it, and spend the saved time on ε-closure and conversion.
- The tool autosaves; refreshing the page restores your last diagram.

---

## Pre-demo checklist
- [ ] Browser open, full screen, zoom at 100%.
- [ ] Canvas cleared.
- [ ] This script visible on a second screen.
- [ ] Each member knows which part they present.
- [ ] Each member can explain ε-closure and subset construction (see VIVA.md).
