/* =========================================================================
 * minimization.js
 * DFA minimization via partition refinement (Hopcroft-style).
 * Produces a minimized DFA plus the partition table at each refinement step.
 * ========================================================================= */

(function (global) {
  "use strict";

  const EC = global.EpsilonClosure;
  const SC = global.SubsetConstruction;

  /**
   * Minimize a DFA.
   * @param {Object} dfa
   * @returns {{
   *   minimized: Object,
   *   steps: Array<Array<Array<string>>>,  // partitions recorded per refinement
   *   mapping: Array,                       // [{ groupId, original: [ids] }]
   *   error: string|null
   * }}
   */
  function minimize(dfa) {
    if (dfa.type !== "DFA") {
      return {
        minimized: null,
        steps: [],
        mapping: [],
        error: "Minimization requires a DFA. Convert the NFA first.",
      };
    }

    const alphabet = SC.deriveAlphabet(dfa);
    const index = EC.buildTransitionIndex(dfa);
    const stateIds = dfa.states.map((s) => s.id);
    const acceptingIds = new Set(
      dfa.states.filter((s) => s.isAccepting).map((s) => s.id)
    );

    // transition function delta(state, symbol) -> state (or null)
    function delta(stateId, symbol) {
      const t = (index[stateId] && index[stateId][symbol]) || [];
      return t.length ? t[0] : null;
    }

    // Initial partition: accepting vs non-accepting (non-empty groups only).
    let partition = [];
    const accepting = stateIds.filter((id) => acceptingIds.has(id));
    const nonAccepting = stateIds.filter((id) => !acceptingIds.has(id));
    if (accepting.length) partition.push(accepting);
    if (nonAccepting.length) partition.push(nonAccepting);

    const steps = [snapshot(partition)];

    let changed = true;
    while (changed) {
      changed = false;
      const newPartition = [];

      partition.forEach((group) => {
        // Split group by behavior signature.
        const buckets = new Map();
        group.forEach((stateId) => {
          const signature = alphabet
            .map((sym) => {
              const target = delta(stateId, sym);
              return sym + ":" + (target === null ? "∅" : groupIndexOf(partition, target));
            })
            .join("|");
          if (!buckets.has(signature)) buckets.set(signature, []);
          buckets.get(signature).push(stateId);
        });

        if (buckets.size > 1) changed = true;
        buckets.forEach((b) => newPartition.push(b));
      });

      partition = newPartition;
      steps.push(snapshot(partition));
    }

    const result = buildMinimizedDfa(
      partition,
      dfa,
      alphabet,
      delta,
      acceptingIds
    );

    return {
      minimized: result.automaton,
      steps,
      mapping: result.mapping,
      error: null,
    };
  }

  function groupIndexOf(partition, stateId) {
    for (let i = 0; i < partition.length; i++) {
      if (partition[i].indexOf(stateId) !== -1) return i;
    }
    return -1;
  }

  function snapshot(partition) {
    return partition.map((g) => g.slice());
  }

  function buildMinimizedDfa(partition, dfa, alphabet, delta, acceptingIds) {
    const startId = (dfa.states.find((s) => s.isStart) || {}).id;

    const groupRecords = partition.map((group, i) => ({
      groupId: "M" + i,
      members: group.slice(),
      isStart: startId != null && group.indexOf(startId) !== -1,
      isAccepting: group.some((id) => acceptingIds.has(id)),
    }));

    function groupIdFor(stateId) {
      const rec = groupRecords.find((r) => r.members.indexOf(stateId) !== -1);
      return rec ? rec.groupId : null;
    }

    const states = [];
    const transitions = [];
    const n = groupRecords.length;
    const cx = 320;
    const cy = 230;
    const radius = Math.max(120, Math.min(220, n * 40));

    groupRecords.forEach((rec, i) => {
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
        id: rec.groupId,
        label: rec.groupId,
        subset: rec.members.slice(),
        x: Math.round(x),
        y: Math.round(y),
        isStart: rec.isStart,
        isAccepting: rec.isAccepting,
      });

      // Use the first member as representative for transitions.
      const rep = rec.members[0];
      alphabet.forEach((sym) => {
        const target = delta(rep, sym);
        if (target !== null) {
          transitions.push({
            from: rec.groupId,
            to: groupIdFor(target),
            label: sym,
          });
        }
      });
    });

    const mapping = groupRecords.map((r) => ({
      groupId: r.groupId,
      label: r.groupId + " = {" + r.members.join(", ") + "}",
      original: r.members.slice(),
      isStart: r.isStart,
      isAccepting: r.isAccepting,
    }));

    return {
      automaton: {
        type: "DFA",
        states,
        transitions,
        alphabet: alphabet.slice(),
      },
      mapping,
    };
  }

  global.Minimization = { minimize };
})(window);
