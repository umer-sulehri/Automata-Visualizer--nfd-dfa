/* =========================================================================
 * simulator.js
 * Step-by-step DFA and NFA string simulation.
 * Produces an array of "step" snapshots that the UI can play through.
 * ========================================================================= */

(function (global) {
  "use strict";

  const EC = global.EpsilonClosure;

  /**
   * A simulation produces a list of steps. Each step is:
   * {
   *   index:       position in input string (0-based) about to be read,
   *                or input.length when finished
   *   symbol:      the symbol being consumed at this step (null at start/end)
   *   activeStates: Set<string> of active state ids AFTER ε-closure
   *   closureNote: human-readable description of what happened
   *   done:        boolean - simulation finished
   *   accepted:    boolean|null - only meaningful when done is true
   * }
   */

  /**
   * Simulate a DFA on an input string.
   * @param {Object} automaton
   * @param {string} input
   * @returns {{steps: Array, accepted: boolean, error: string|null}}
   */
  function simulateDFA(automaton, input) {
    const index = EC.buildTransitionIndex(automaton);
    const acceptingIds = new Set(
      automaton.states.filter((s) => s.isAccepting).map((s) => s.id)
    );
    const startStates = automaton.states.filter((s) => s.isStart);

    if (startStates.length !== 1) {
      return {
        steps: [],
        accepted: false,
        error: "A DFA must have exactly one start state.",
      };
    }

    let current = startStates[0].id;
    const steps = [];

    steps.push({
      index: 0,
      symbol: null,
      activeStates: new Set([current]),
      closureNote: "Start at initial state " + current + ".",
      done: input.length === 0,
      accepted: input.length === 0 ? acceptingIds.has(current) : null,
    });

    for (let i = 0; i < input.length; i++) {
      const symbol = input[i];
      const targets = (index[current] && index[current][symbol]) || [];

      if (targets.length === 0) {
        steps.push({
          index: i,
          symbol: symbol,
          activeStates: new Set(),
          closureNote:
            "No transition from " + current + " on '" + symbol + "'. Rejected.",
          done: true,
          accepted: false,
        });
        return { steps, accepted: false, error: null };
      }

      current = targets[0]; // deterministic: exactly one target
      const finished = i === input.length - 1;
      steps.push({
        index: i + 1,
        symbol: symbol,
        activeStates: new Set([current]),
        closureNote: "Read '" + symbol + "' → moved to " + current + ".",
        done: finished,
        accepted: finished ? acceptingIds.has(current) : null,
      });
    }

    return { steps, accepted: acceptingIds.has(current), error: null };
  }

  /**
   * Simulate an NFA (with ε-transitions) on an input string.
   * Maintains a SET of active states; applies move + ε-closure each step.
   * @param {Object} automaton
   * @param {string} input
   * @returns {{steps: Array, accepted: boolean, error: string|null}}
   */
  function simulateNFA(automaton, input) {
    const index = EC.buildTransitionIndex(automaton);
    const acceptingIds = new Set(
      automaton.states.filter((s) => s.isAccepting).map((s) => s.id)
    );
    const startIds = automaton.states
      .filter((s) => s.isStart)
      .map((s) => s.id);

    if (startIds.length === 0) {
      return {
        steps: [],
        accepted: false,
        error: "No start state defined.",
      };
    }

    let active = EC.epsilonClosureOfSet(startIds, index);
    const steps = [];

    steps.push({
      index: 0,
      symbol: null,
      activeStates: new Set(active),
      closureNote:
        "ε-closure of start state(s) = {" + EC.sortedIds(active).join(", ") + "}.",
      done: input.length === 0,
      accepted:
        input.length === 0 ? hasAccepting(active, acceptingIds) : null,
    });

    for (let i = 0; i < input.length; i++) {
      const symbol = input[i];
      const moved = EC.move(active, symbol, index);
      const closed = EC.epsilonClosureOfSet(moved, index);

      if (closed.size === 0) {
        steps.push({
          index: i,
          symbol: symbol,
          activeStates: new Set(),
          closureNote:
            "move({...}, '" + symbol + "') = ∅. No states reachable. Rejected.",
          done: true,
          accepted: false,
        });
        return { steps, accepted: false, error: null };
      }

      active = closed;
      const finished = i === input.length - 1;
      steps.push({
        index: i + 1,
        symbol: symbol,
        activeStates: new Set(active),
        closureNote:
          "Read '" +
          symbol +
          "': move then ε-closure → {" +
          EC.sortedIds(active).join(", ") +
          "}.",
        done: finished,
        accepted: finished ? hasAccepting(active, acceptingIds) : null,
      });
    }

    return {
      steps,
      accepted: hasAccepting(active, acceptingIds),
      error: null,
    };
  }

  function hasAccepting(set, acceptingIds) {
    for (const id of set) {
      if (acceptingIds.has(id)) return true;
    }
    return false;
  }

  /**
   * Pick the right simulator based on automaton type, and just return the
   * accept/reject verdict (used by batch testing).
   * @param {Object} automaton
   * @param {string} input
   * @returns {{accepted: boolean, error: string|null}}
   */
  function accepts(automaton, input) {
    const result =
      automaton.type === "DFA"
        ? simulateDFA(automaton, input)
        : simulateNFA(automaton, input);
    return { accepted: result.accepted, error: result.error };
  }

  global.Simulator = {
    simulateDFA,
    simulateNFA,
    accepts,
  };
})(window);
