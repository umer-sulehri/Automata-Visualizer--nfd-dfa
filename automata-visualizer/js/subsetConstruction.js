/* =========================================================================
 * subsetConstruction.js
 * NFA -> DFA conversion via the subset construction algorithm.
 * Produces a brand-new DFA automaton object plus a state-mapping table
 * so the UI can show "D2 = {q1, q3, q5}".
 * ========================================================================= */

(function (global) {
  "use strict";

  const EC = global.EpsilonClosure;

  /**
   * Determine the input alphabet of an automaton (all transition labels
   * except ε). Falls back to automaton.alphabet if present.
   * @param {Object} automaton
   * @returns {Array<string>}
   */
  function deriveAlphabet(automaton) {
    const symbols = new Set();
    automaton.transitions.forEach((t) => {
      if (t.label !== EC.EPSILON) symbols.add(t.label);
    });
    (automaton.alphabet || []).forEach((s) => {
      if (s !== EC.EPSILON) symbols.add(s);
    });
    return Array.from(symbols).sort();
  }

  /**
   * Run subset construction on an NFA.
   *
   * @param {Object} nfa
   * @returns {{
   *   dfa: Object,                // new automaton (type DFA)
   *   mapping: Array,             // [{ dfaId, nfaStates: [ids], isStart, isAccepting }]
   *   alphabet: Array<string>,
   *   trace: Array                // ordered log of subset construction steps
   * }}
   */
  function convert(nfa) {
    const index = EC.buildTransitionIndex(nfa);
    const alphabet = deriveAlphabet(nfa);
    const acceptingIds = new Set(
      nfa.states.filter((s) => s.isAccepting).map((s) => s.id)
    );

    const startIds = nfa.states.filter((s) => s.isStart).map((s) => s.id);
    const startSet = EC.epsilonClosureOfSet(startIds, index);

    // Map from canonical set-key -> DFA state record.
    const byKey = new Map();
    const dfaStates = [];
    const trace = [];
    let counter = 0;

    function getOrCreate(set) {
      const key = EC.setKey(set);
      if (byKey.has(key)) return byKey.get(key);
      const record = {
        dfaId: "D" + counter++,
        key: key,
        nfaStates: EC.sortedIds(set),
        nfaSet: set,
        isStart: false,
        isAccepting: hasAccepting(set, acceptingIds),
        transitions: {}, // symbol -> dfaId
      };
      byKey.set(key, record);
      dfaStates.push(record);
      return record;
    }

    const startRecord = getOrCreate(startSet);
    startRecord.isStart = true;
    trace.push(
      "Start: ε-closure(start) = {" +
        startRecord.nfaStates.join(", ") +
        "} → " +
        startRecord.dfaId
    );

    // Worklist of unprocessed DFA states.
    const worklist = [startRecord];
    while (worklist.length > 0) {
      const stateRec = worklist.shift();
      alphabet.forEach((symbol) => {
        const moved = EC.move(stateRec.nfaSet, symbol, index);
        const closed = EC.epsilonClosureOfSet(moved, index);

        if (closed.size === 0) {
          // No transition (dead). We omit it; the DFA is partial.
          trace.push(
            stateRec.dfaId + " --" + symbol + "--> ∅ (no transition)"
          );
          return;
        }

        const key = EC.setKey(closed);
        const existed = byKey.has(key);
        const targetRec = getOrCreate(closed);
        stateRec.transitions[symbol] = targetRec.dfaId;

        trace.push(
          stateRec.dfaId +
            " --" +
            symbol +
            "--> {" +
            targetRec.nfaStates.join(", ") +
            "} = " +
            targetRec.dfaId +
            (existed ? " (existing)" : " (new)")
        );

        if (!existed) worklist.push(targetRec);
      });
    }

    // Build the DFA automaton object with laid-out positions.
    const dfa = buildDfaAutomaton(dfaStates, alphabet);

    const mapping = dfaStates.map((r) => ({
      dfaId: r.dfaId,
      label: r.dfaId + " = {" + r.nfaStates.join(", ") + "}",
      nfaStates: r.nfaStates,
      isStart: r.isStart,
      isAccepting: r.isAccepting,
    }));

    return { dfa, mapping, alphabet, trace };
  }

  function hasAccepting(set, acceptingIds) {
    for (const id of set) {
      if (acceptingIds.has(id)) return true;
    }
    return false;
  }

  /**
   * Convert DFA state records into a full automaton object with positions
   * arranged on a simple grid / circular layout.
   */
  function buildDfaAutomaton(dfaStates, alphabet) {
    const states = [];
    const transitions = [];

    const n = dfaStates.length;
    const cx = 320;
    const cy = 230;
    const radius = Math.max(120, Math.min(220, n * 35));

    dfaStates.forEach((r, i) => {
      let x, y;
      if (n === 1) {
        x = cx;
        y = cy;
      } else {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2;
        x = cx + radius * Math.cos(angle);
        y = cy + radius * Math.sin(angle);
      }
      states.push({
        id: r.dfaId,
        label: r.dfaId,
        subset: r.nfaStates.slice(),
        x: Math.round(x),
        y: Math.round(y),
        isStart: r.isStart,
        isAccepting: r.isAccepting,
      });

      Object.keys(r.transitions).forEach((symbol) => {
        transitions.push({
          from: r.dfaId,
          to: r.transitions[symbol],
          label: symbol,
        });
      });
    });

    return {
      type: "DFA",
      states: states,
      transitions: transitions,
      alphabet: alphabet.slice(),
    };
  }

  global.SubsetConstruction = {
    convert,
    deriveAlphabet,
  };
})(window);
