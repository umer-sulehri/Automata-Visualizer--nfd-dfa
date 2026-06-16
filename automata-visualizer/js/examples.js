/* =========================================================================
 * examples.js
 * The five required pre-built example automata, embedded so the tool works
 * from file:// without a server (fetch of local files is blocked by CORS).
 * These mirror the JSON files in /examples for save-load reference.
 * ========================================================================= */

(function (global) {
  "use strict";

  const EXAMPLES = {
    evenAs: {
      name: "1. DFA — Even number of a's",
      automaton: {
        type: "DFA",
        alphabet: ["a", "b"],
        states: [
          { id: "q0", label: "q0", x: 200, y: 230, isStart: true, isAccepting: true },
          { id: "q1", label: "q1", x: 460, y: 230, isStart: false, isAccepting: false },
        ],
        transitions: [
          { from: "q0", to: "q0", label: "b" },
          { from: "q1", to: "q1", label: "b" },
          { from: "q0", to: "q1", label: "a" },
          { from: "q1", to: "q0", label: "a" },
        ],
      },
    },

    endingAB: {
      name: "2. NFA — Strings ending in \"ab\"",
      automaton: {
        type: "NFA",
        alphabet: ["a", "b"],
        states: [
          { id: "q0", label: "q0", x: 160, y: 230, isStart: true, isAccepting: false },
          { id: "q1", label: "q1", x: 360, y: 230, isStart: false, isAccepting: false },
          { id: "q2", label: "q2", x: 560, y: 230, isStart: false, isAccepting: true },
        ],
        transitions: [
          { from: "q0", to: "q0", label: "a" },
          { from: "q0", to: "q0", label: "b" },
          { from: "q0", to: "q1", label: "a" },
          { from: "q1", to: "q2", label: "b" },
        ],
      },
    },

    epsilonNFA: {
      name: "3. ε-NFA — a* | b*",
      automaton: {
        type: "NFA",
        alphabet: ["a", "b"],
        states: [
          { id: "q0", label: "q0", x: 150, y: 230, isStart: true, isAccepting: false },
          { id: "q1", label: "q1", x: 380, y: 120, isStart: false, isAccepting: true },
          { id: "q2", label: "q2", x: 380, y: 340, isStart: false, isAccepting: true },
        ],
        transitions: [
          { from: "q0", to: "q1", label: "ε" },
          { from: "q0", to: "q2", label: "ε" },
          { from: "q1", to: "q1", label: "a" },
          { from: "q2", to: "q2", label: "b" },
        ],
      },
    },

    divisibleBy3: {
      name: "4. DFA — Binary divisible by 3",
      automaton: {
        type: "DFA",
        alphabet: ["0", "1"],
        states: [
          { id: "r0", label: "r0", x: 320, y: 110, isStart: true, isAccepting: true },
          { id: "r1", label: "r1", x: 180, y: 340, isStart: false, isAccepting: false },
          { id: "r2", label: "r2", x: 460, y: 340, isStart: false, isAccepting: false },
        ],
        transitions: [
          { from: "r0", to: "r0", label: "0" },
          { from: "r0", to: "r1", label: "1" },
          { from: "r1", to: "r2", label: "0" },
          { from: "r1", to: "r0", label: "1" },
          { from: "r2", to: "r1", label: "0" },
          { from: "r2", to: "r2", label: "1" },
        ],
      },
    },

    containsABA: {
      name: "5. NFA — Contains \"aba\"",
      automaton: {
        type: "NFA",
        alphabet: ["a", "b"],
        states: [
          { id: "q0", label: "q0", x: 130, y: 230, isStart: true, isAccepting: false },
          { id: "q1", label: "q1", x: 290, y: 230, isStart: false, isAccepting: false },
          { id: "q2", label: "q2", x: 450, y: 230, isStart: false, isAccepting: false },
          { id: "q3", label: "q3", x: 610, y: 230, isStart: false, isAccepting: true },
        ],
        transitions: [
          { from: "q0", to: "q0", label: "a" },
          { from: "q0", to: "q0", label: "b" },
          { from: "q0", to: "q1", label: "a" },
          { from: "q1", to: "q2", label: "b" },
          { from: "q2", to: "q3", label: "a" },
          { from: "q3", to: "q3", label: "a" },
          { from: "q3", to: "q3", label: "b" },
        ],
      },
    },
  };

  global.Examples = EXAMPLES;
})(window);
