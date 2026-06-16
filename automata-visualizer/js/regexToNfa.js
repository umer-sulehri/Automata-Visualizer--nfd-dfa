/* =========================================================================
 * regexToNfa.js  (extension feature)
 * Thompson's construction: regex -> ε-NFA.
 * Supports: concatenation, union '|', Kleene star '*', '+', '?', and
 * parentheses for grouping. Single-character symbols only.
 * ========================================================================= */

(function (global) {
  "use strict";

  const EPSILON = global.EpsilonClosure.EPSILON;

  /* ---- Tokenize + insert explicit concatenation operators ('.') -------- */

  function isLiteral(ch) {
    return /[A-Za-z0-9]/.test(ch);
  }

  function insertConcat(regex) {
    let out = "";
    for (let i = 0; i < regex.length; i++) {
      const c = regex[i];
      out += c;
      if (i + 1 < regex.length) {
        const n = regex[i + 1];
        const cCloses = isLiteral(c) || c === ")" || c === "*" || c === "+" || c === "?";
        const nOpens = isLiteral(n) || n === "(";
        if (cCloses && nOpens) out += ".";
      }
    }
    return out;
  }

  /* ---- Shunting-yard: infix -> postfix ---------------------------------- */

  const PRECEDENCE = { "|": 1, ".": 2, "*": 3, "+": 3, "?": 3 };

  function toPostfix(regex) {
    const output = [];
    const ops = [];
    for (const c of regex) {
      if (isLiteral(c)) {
        output.push(c);
      } else if (c === "(") {
        ops.push(c);
      } else if (c === ")") {
        while (ops.length && ops[ops.length - 1] !== "(") {
          output.push(ops.pop());
        }
        if (!ops.length) throw new Error("Mismatched parentheses.");
        ops.pop();
      } else if (PRECEDENCE[c] != null) {
        while (
          ops.length &&
          ops[ops.length - 1] !== "(" &&
          PRECEDENCE[ops[ops.length - 1]] >= PRECEDENCE[c]
        ) {
          output.push(ops.pop());
        }
        ops.push(c);
      } else {
        throw new Error("Unsupported character in regex: '" + c + "'");
      }
    }
    while (ops.length) {
      const op = ops.pop();
      if (op === "(") throw new Error("Mismatched parentheses.");
      output.push(op);
    }
    return output;
  }

  /* ---- Thompson construction over fragments ----------------------------- */

  /**
   * Convert a regex string to an NFA automaton object.
   * @param {string} regex
   * @returns {{automaton: Object|null, error: string|null}}
   */
  function convert(regex) {
    if (!regex || !regex.trim()) {
      return { automaton: null, error: "Empty regular expression." };
    }

    let counter = 0;
    const states = [];
    const transitions = [];

    function newState() {
      const id = "n" + counter++;
      states.push({ id, label: id, x: 0, y: 0, isStart: false, isAccepting: false });
      return id;
    }
    function addTransition(from, to, label) {
      transitions.push({ from, to, label });
    }

    let postfix;
    try {
      postfix = toPostfix(insertConcat(regex.replace(/\s+/g, "")));
    } catch (e) {
      return { automaton: null, error: e.message };
    }

    const stack = [];

    try {
      for (const token of postfix) {
        if (isLiteral(token)) {
          const s = newState();
          const f = newState();
          addTransition(s, f, token);
          stack.push({ start: s, end: f });
        } else if (token === ".") {
          const b = stack.pop();
          const a = stack.pop();
          if (!a || !b) throw new Error("Invalid expression.");
          addTransition(a.end, b.start, EPSILON);
          stack.push({ start: a.start, end: b.end });
        } else if (token === "|") {
          const b = stack.pop();
          const a = stack.pop();
          if (!a || !b) throw new Error("Invalid expression.");
          const s = newState();
          const f = newState();
          addTransition(s, a.start, EPSILON);
          addTransition(s, b.start, EPSILON);
          addTransition(a.end, f, EPSILON);
          addTransition(b.end, f, EPSILON);
          stack.push({ start: s, end: f });
        } else if (token === "*") {
          const a = stack.pop();
          if (!a) throw new Error("Invalid expression.");
          const s = newState();
          const f = newState();
          addTransition(s, a.start, EPSILON);
          addTransition(s, f, EPSILON);
          addTransition(a.end, a.start, EPSILON);
          addTransition(a.end, f, EPSILON);
          stack.push({ start: s, end: f });
        } else if (token === "+") {
          const a = stack.pop();
          if (!a) throw new Error("Invalid expression.");
          const s = newState();
          const f = newState();
          addTransition(s, a.start, EPSILON);
          addTransition(a.end, a.start, EPSILON);
          addTransition(a.end, f, EPSILON);
          stack.push({ start: s, end: f });
        } else if (token === "?") {
          const a = stack.pop();
          if (!a) throw new Error("Invalid expression.");
          const s = newState();
          const f = newState();
          addTransition(s, a.start, EPSILON);
          addTransition(s, f, EPSILON);
          addTransition(a.end, f, EPSILON);
          stack.push({ start: s, end: f });
        }
      }
    } catch (e) {
      return { automaton: null, error: e.message };
    }

    if (stack.length !== 1) {
      return { automaton: null, error: "Malformed regular expression." };
    }

    const frag = stack[0];
    states.forEach((st) => {
      if (st.id === frag.start) st.isStart = true;
      if (st.id === frag.end) st.isAccepting = true;
    });

    const alphabet = Array.from(
      new Set(transitions.filter((t) => t.label !== EPSILON).map((t) => t.label))
    ).sort();

    const automaton = { type: "NFA", states, transitions, alphabet };
    layout(automaton);

    return { automaton, error: null };
  }

  /** Simple left-to-right layered layout based on BFS distance from start. */
  function layout(automaton) {
    const index = {};
    automaton.states.forEach((s) => (index[s.id] = []));
    automaton.transitions.forEach((t) => index[t.from].push(t.to));

    const start = automaton.states.find((s) => s.isStart);
    const depth = {};
    const queue = [[start.id, 0]];
    depth[start.id] = 0;
    while (queue.length) {
      const [id, d] = queue.shift();
      (index[id] || []).forEach((to) => {
        if (depth[to] == null || depth[to] < d + 1) {
          if (depth[to] == null) {
            depth[to] = d + 1;
            queue.push([to, d + 1]);
          }
        }
      });
    }

    const byDepth = {};
    automaton.states.forEach((s) => {
      const d = depth[s.id] != null ? depth[s.id] : 0;
      (byDepth[d] = byDepth[d] || []).push(s);
    });

    Object.keys(byDepth).forEach((d) => {
      const col = byDepth[d];
      col.forEach((s, i) => {
        s.x = 90 + Number(d) * 110;
        s.y = 90 + i * 90;
      });
    });
  }

  global.RegexToNFA = { convert };
})(window);
