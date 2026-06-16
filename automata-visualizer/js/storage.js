/* =========================================================================
 * storage.js
 * Save / load automata as JSON, plus localStorage autosave.
 * ========================================================================= */

(function (global) {
  "use strict";

  const AUTOSAVE_KEY = "automata-visualizer-autosave";

  /**
   * Serialize an automaton to a pretty JSON string.
   * @param {Object} automaton
   * @returns {string}
   */
  function serialize(automaton) {
    const clean = {
      type: automaton.type,
      alphabet: automaton.alphabet || [],
      states: automaton.states.map((s) => ({
        id: s.id,
        label: s.label || s.id,
        x: Math.round(s.x),
        y: Math.round(s.y),
        isStart: !!s.isStart,
        isAccepting: !!s.isAccepting,
      })),
      transitions: automaton.transitions.map((t) => ({
        from: t.from,
        to: t.to,
        label: t.label,
      })),
    };
    return JSON.stringify(clean, null, 2);
  }

  /**
   * Parse and validate a JSON string into an automaton object.
   * @param {string} json
   * @returns {{automaton: Object|null, error: string|null}}
   */
  function deserialize(json) {
    let data;
    try {
      data = JSON.parse(json);
    } catch (e) {
      return { automaton: null, error: "Invalid JSON: " + e.message };
    }

    if (!data || !Array.isArray(data.states) || !Array.isArray(data.transitions)) {
      return {
        automaton: null,
        error: "JSON must contain 'states' and 'transitions' arrays.",
      };
    }

    const automaton = {
      type: data.type === "DFA" ? "DFA" : "NFA",
      alphabet: Array.isArray(data.alphabet) ? data.alphabet : [],
      states: data.states.map((s) => ({
        id: String(s.id),
        label: s.label || String(s.id),
        x: Number(s.x) || 0,
        y: Number(s.y) || 0,
        isStart: !!s.isStart,
        isAccepting: !!s.isAccepting,
      })),
      transitions: data.transitions.map((t) => ({
        from: String(t.from),
        to: String(t.to),
        label: String(t.label),
      })),
    };

    return { automaton, error: null };
  }

  /**
   * Trigger a browser download of the automaton as a .json file.
   * @param {Object} automaton
   * @param {string} filename
   */
  function download(automaton, filename) {
    const blob = new Blob([serialize(automaton)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "automaton.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /** Save current automaton to localStorage. */
  function autosave(automaton) {
    try {
      localStorage.setItem(AUTOSAVE_KEY, serialize(automaton));
    } catch (e) {
      /* storage may be unavailable; ignore */
    }
  }

  /** Load autosaved automaton, or null. */
  function loadAutosave() {
    try {
      const json = localStorage.getItem(AUTOSAVE_KEY);
      if (!json) return null;
      const { automaton } = deserialize(json);
      return automaton;
    } catch (e) {
      return null;
    }
  }

  global.Storage = {
    serialize,
    deserialize,
    download,
    autosave,
    loadAutosave,
  };
})(window);
