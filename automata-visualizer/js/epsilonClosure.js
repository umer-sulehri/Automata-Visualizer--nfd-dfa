/* =========================================================================
 * epsilonClosure.js
 * Core automata set operations: ε-closure and move.
 * All algorithms here are implemented from scratch (no external libraries).
 * ========================================================================= */

(function (global) {
  "use strict";

  const EPSILON = "ε";

  /**
   * Build a fast lookup index of transitions:
   *   index[fromId][symbol] = [toId, toId, ...]
   * @param {Object} automaton
   * @returns {Object}
   */
  function buildTransitionIndex(automaton) {
    const index = {};
    automaton.states.forEach((s) => {
      index[s.id] = {};
    });
    automaton.transitions.forEach((t) => {
      if (!index[t.from]) index[t.from] = {};
      const sym = t.label;
      if (!index[t.from][sym]) index[t.from][sym] = [];
      if (index[t.from][sym].indexOf(t.to) === -1) {
        index[t.from][sym].push(t.to);
      }
    });
    return index;
  }

  /**
   * Compute the ε-closure of a single state id.
   * ε-closure(q): set of states reachable from q using ε-transitions only.
   *
   * Algorithm (worklist / DFS):
   *   1. Add q to closure.
   *   2. Follow all ε-transitions, adding newly reached states.
   *   3. Repeat until no new states are added.
   *
   * @param {string} stateId
   * @param {Object} index - transition index from buildTransitionIndex
   * @returns {Set<string>}
   */
  function epsilonClosureOfState(stateId, index) {
    return epsilonClosureOfSet([stateId], index);
  }

  /**
   * Compute the ε-closure of a set of state ids.
   * @param {Array<string>|Set<string>} stateIds
   * @param {Object} index
   * @returns {Set<string>}
   */
  function epsilonClosureOfSet(stateIds, index) {
    const closure = new Set();
    const stack = [];

    stateIds.forEach((id) => {
      if (!closure.has(id)) {
        closure.add(id);
        stack.push(id);
      }
    });

    while (stack.length > 0) {
      const current = stack.pop();
      const epsTargets = (index[current] && index[current][EPSILON]) || [];
      epsTargets.forEach((target) => {
        if (!closure.has(target)) {
          closure.add(target);
          stack.push(target);
        }
      });
    }
    return closure;
  }

  /**
   * move(T, a): the set of states reachable from any state in T
   * on input symbol a (a single non-ε step).
   *
   * @param {Array<string>|Set<string>} stateIds
   * @param {string} symbol
   * @param {Object} index
   * @returns {Set<string>}
   */
  function move(stateIds, symbol, index) {
    const result = new Set();
    stateIds.forEach((id) => {
      const targets = (index[id] && index[id][symbol]) || [];
      targets.forEach((t) => result.add(t));
    });
    return result;
  }

  /**
   * Convenience: ε-closure of the start state(s) of an automaton.
   * @param {Object} automaton
   * @param {Object} [index]
   * @returns {Set<string>}
   */
  function startClosure(automaton, index) {
    index = index || buildTransitionIndex(automaton);
    const starts = automaton.states.filter((s) => s.isStart).map((s) => s.id);
    return epsilonClosureOfSet(starts, index);
  }

  /** Sort a set of ids into a stable, comparable array (used for keys). */
  function sortedIds(set) {
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }

  /** Produce a canonical string key for a set of state ids. */
  function setKey(set) {
    return sortedIds(set).join(",");
  }

  global.EpsilonClosure = {
    EPSILON,
    buildTransitionIndex,
    epsilonClosureOfState,
    epsilonClosureOfSet,
    move,
    startClosure,
    sortedIds,
    setKey,
  };
})(window);
