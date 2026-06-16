/* =========================================================================
 * editor.js
 * Interactive state-diagram editor + renderer on an HTML5 Canvas.
 *
 * Responsibilities:
 *   - Render states (circle, double-circle for accepting, start arrow)
 *   - Render transitions (straight, curved for parallel, self-loops)
 *   - Handle mouse interaction: add state, drag, mark start/accepting,
 *     draw transitions, delete.
 *   - Expose highlight hooks so the simulator can color active states.
 *
 * The editor renders ONE automaton onto ONE canvas. Read-only canvases
 * (conversion / minimization panels) reuse the render() function with
 * interactive=false.
 * ========================================================================= */

(function (global) {
  "use strict";

  const EC = global.EpsilonClosure;
  const STATE_RADIUS = 26;
  const ACCEPT_INNER = 20;

  /** Modes the editor can be in. */
  const MODE = {
    SELECT: "select",
    ADD_STATE: "addState",
    ADD_TRANSITION: "addTransition",
    MARK_START: "markStart",
    MARK_ACCEPT: "markAccept",
    DELETE: "delete",
  };

  function Editor(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.options = options || {};
    this.interactive = this.options.interactive !== false;

    this.automaton = emptyAutomaton(this.options.type || "NFA");
    this.mode = MODE.SELECT;

    // interaction state
    this.dragging = null; // state being dragged
    this.dragOffset = { x: 0, y: 0 };
    this.transitionSource = null; // state id when drawing a transition
    this.mouse = { x: 0, y: 0 };
    this.idCounter = 0;

    // simulation highlight
    this.activeStates = new Set();
    this.activeTransition = null; // {from, to, label}

    // labels for converted DFA states (subset display)
    this.showSubsets = !!this.options.showSubsets;

    this.onChange = this.options.onChange || function () {};
    this.onStatusMessage = this.options.onStatusMessage || function () {};

    if (this.interactive) this._bindEvents();
    this.resize();
  }

  Editor.MODE = MODE;

  function emptyAutomaton(type) {
    return { type: type, states: [], transitions: [], alphabet: [] };
  }

  /* ----------------------------- public API ----------------------------- */

  Editor.prototype.setMode = function (mode) {
    this.mode = mode;
    this.transitionSource = null;
    this.render();
  };

  Editor.prototype.setType = function (type) {
    this.automaton.type = type;
    this._recomputeAlphabet();
    this.onChange();
    this.render();
  };

  Editor.prototype.getAutomaton = function () {
    return this.automaton;
  };

  Editor.prototype.loadAutomaton = function (automaton) {
    this.automaton = automaton;
    // ensure each state has a label
    this.automaton.states.forEach((s) => {
      if (!s.label) s.label = s.id;
    });
    this._recomputeAlphabet();
    this._syncCounter();
    this.clearHighlight();
    this.onChange();
    this.render();
  };

  Editor.prototype.clear = function () {
    this.automaton = emptyAutomaton(this.automaton.type);
    this.idCounter = 0;
    this.clearHighlight();
    this.onChange();
    this.render();
  };

  Editor.prototype.setHighlight = function (activeStates, activeTransition) {
    this.activeStates = activeStates || new Set();
    this.activeTransition = activeTransition || null;
    this.render();
  };

  Editor.prototype.clearHighlight = function () {
    this.activeStates = new Set();
    this.activeTransition = null;
    this.render();
  };

  Editor.prototype.resize = function () {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cssWidth = rect.width;
    this.cssHeight = rect.height;
    this.render();
  };

  /* --------------------------- event handling ---------------------------- */

  Editor.prototype._bindEvents = function () {
    const self = this;
    this.canvas.addEventListener("mousedown", function (e) {
      self._onMouseDown(e);
    });
    this.canvas.addEventListener("mousemove", function (e) {
      self._onMouseMove(e);
    });
    window.addEventListener("mouseup", function (e) {
      self._onMouseUp(e);
    });
  };

  Editor.prototype._pos = function (e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  Editor.prototype._stateAt = function (x, y) {
    // search in reverse so topmost wins
    for (let i = this.automaton.states.length - 1; i >= 0; i--) {
      const s = this.automaton.states[i];
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy <= STATE_RADIUS * STATE_RADIUS) return s;
    }
    return null;
  };

  Editor.prototype._transitionAt = function (x, y) {
    // approximate: check distance to midpoint label of each transition group
    const groups = this._transitionGroups();
    for (const key in groups) {
      const group = groups[key];
      for (let i = 0; i < group.length; i++) {
        const geom = this._transitionGeometry(group[i], group, i);
        if (geom && dist(x, y, geom.labelX, geom.labelY) < 16) {
          return group[i];
        }
      }
    }
    return null;
  };

  Editor.prototype._onMouseDown = function (e) {
    const p = this._pos(e);
    const state = this._stateAt(p.x, p.y);

    switch (this.mode) {
      case MODE.ADD_STATE:
        if (!state) this._addState(p.x, p.y);
        break;

      case MODE.SELECT:
        if (state) {
          this.dragging = state;
          this.dragOffset = { x: p.x - state.x, y: p.y - state.y };
        }
        break;

      case MODE.MARK_START:
        if (state) this._toggleStart(state);
        break;

      case MODE.MARK_ACCEPT:
        if (state) {
          state.isAccepting = !state.isAccepting;
          this.onChange();
          this.render();
        }
        break;

      case MODE.ADD_TRANSITION:
        if (state) {
          if (!this.transitionSource) {
            this.transitionSource = state.id;
            this.onStatusMessage(
              "Transition: now click the destination state."
            );
          } else {
            this._promptTransition(this.transitionSource, state.id);
            this.transitionSource = null;
          }
          this.render();
        }
        break;

      case MODE.DELETE:
        if (state) {
          this._deleteState(state.id);
        } else {
          const t = this._transitionAt(p.x, p.y);
          if (t) this._deleteTransition(t);
        }
        break;
    }
  };

  Editor.prototype._onMouseMove = function (e) {
    const p = this._pos(e);
    this.mouse = p;
    if (this.dragging) {
      this.dragging.x = p.x - this.dragOffset.x;
      this.dragging.y = p.y - this.dragOffset.y;
      this.render();
    } else if (this.mode === MODE.ADD_TRANSITION && this.transitionSource) {
      this.render(); // draw rubber-band line
    }
  };

  Editor.prototype._onMouseUp = function () {
    if (this.dragging) {
      this.dragging = null;
      this.onChange();
    }
  };

  /* --------------------------- mutations --------------------------------- */

  Editor.prototype._addState = function (x, y) {
    const id = this._nextId();
    const isFirst = this.automaton.states.length === 0;
    this.automaton.states.push({
      id: id,
      label: id,
      x: x,
      y: y,
      isStart: isFirst, // first state added becomes start by default
      isAccepting: false,
    });
    this.onChange();
    this.render();
  };

  Editor.prototype._toggleStart = function (state) {
    if (this.automaton.type === "DFA") {
      // DFA: only one start state
      this.automaton.states.forEach((s) => (s.isStart = false));
      state.isStart = true;
    } else {
      state.isStart = !state.isStart;
    }
    this.onChange();
    this.render();
  };

  Editor.prototype._promptTransition = function (fromId, toId) {
    const label = window.prompt(
      "Transition label (single character, or 'ε' / 'eps' for epsilon):",
      ""
    );
    if (label === null) return;
    let sym = label.trim();
    if (sym === "") return;
    if (sym.toLowerCase() === "eps" || sym === "ε" || sym === "\\e") {
      sym = EC.EPSILON;
    }
    if (sym.length > 1 && sym !== EC.EPSILON) {
      this.onStatusMessage("Labels must be a single character or ε.");
      return;
    }

    // DFA constraint enforcement
    if (this.automaton.type === "DFA") {
      if (sym === EC.EPSILON) {
        this.onStatusMessage("DFA mode does not allow ε-transitions.");
        return;
      }
      const conflict = this.automaton.transitions.find(
        (t) => t.from === fromId && t.label === sym
      );
      if (conflict) {
        this.onStatusMessage(
          "DFA mode: state " +
            fromId +
            " already has a transition on '" +
            sym +
            "'."
        );
        return;
      }
    }

    // avoid exact duplicate
    const dup = this.automaton.transitions.find(
      (t) => t.from === fromId && t.to === toId && t.label === sym
    );
    if (dup) {
      this.onStatusMessage("That transition already exists.");
      return;
    }

    this.automaton.transitions.push({ from: fromId, to: toId, label: sym });
    this._recomputeAlphabet();
    this.onChange();
    this.render();
  };

  Editor.prototype._deleteState = function (id) {
    this.automaton.states = this.automaton.states.filter((s) => s.id !== id);
    this.automaton.transitions = this.automaton.transitions.filter(
      (t) => t.from !== id && t.to !== id
    );
    this._recomputeAlphabet();
    this.onChange();
    this.render();
  };

  Editor.prototype._deleteTransition = function (t) {
    this.automaton.transitions = this.automaton.transitions.filter(
      (x) => !(x.from === t.from && x.to === t.to && x.label === t.label)
    );
    this._recomputeAlphabet();
    this.onChange();
    this.render();
  };

  Editor.prototype._recomputeAlphabet = function () {
    const syms = new Set();
    this.automaton.transitions.forEach((t) => {
      if (t.label !== EC.EPSILON) syms.add(t.label);
    });
    this.automaton.alphabet = Array.from(syms).sort();
  };

  Editor.prototype._nextId = function () {
    let id;
    do {
      id = "q" + this.idCounter++;
    } while (this.automaton.states.some((s) => s.id === id));
    return id;
  };

  Editor.prototype._syncCounter = function () {
    let max = -1;
    this.automaton.states.forEach((s) => {
      const m = /^q(\d+)$/.exec(s.id);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    this.idCounter = max + 1;
  };

  /* ----------------------------- rendering ------------------------------- */

  /** Group transitions by unordered state pair to render parallels/curves. */
  Editor.prototype._transitionGroups = function () {
    const groups = {};
    this.automaton.transitions.forEach((t) => {
      const key =
        t.from === t.to ? "self:" + t.from : pairKey(t.from, t.to);
      (groups[key] = groups[key] || []).push(t);
    });
    return groups;
  };

  Editor.prototype.render = function () {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    // grid background
    this._drawGrid();

    // transitions first (under states)
    const groups = this._transitionGroups();
    for (const key in groups) {
      const group = groups[key];
      // merge same-direction same-pair labels onto one arrow where possible
      group.forEach((t, i) => this._drawTransition(t, group, i));
    }

    // rubber-band line while drawing a transition
    if (this.mode === MODE.ADD_TRANSITION && this.transitionSource) {
      const src = this._getState(this.transitionSource);
      if (src) {
        ctx.save();
        ctx.strokeStyle = "#9aa0b5";
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(src.x, src.y);
        ctx.lineTo(this.mouse.x, this.mouse.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // states on top
    this.automaton.states.forEach((s) => this._drawState(s));

    // empty-state hint
    if (this.automaton.states.length === 0 && this.interactive) {
      ctx.save();
      ctx.fillStyle = "#9aa0b5";
      ctx.font = "14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Select \"Add State\" and click here to begin.",
        this.cssWidth / 2,
        this.cssHeight / 2
      );
      ctx.restore();
    }
  };

  Editor.prototype._drawGrid = function () {
    const ctx = this.ctx;
    const step = 28;
    ctx.save();
    ctx.strokeStyle = "rgba(0,0,0,0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x < this.cssWidth; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.cssHeight);
      ctx.stroke();
    }
    for (let y = 0; y < this.cssHeight; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.cssWidth, y);
      ctx.stroke();
    }
    ctx.restore();
  };

  Editor.prototype._getState = function (id) {
    return this.automaton.states.find((s) => s.id === id);
  };

  Editor.prototype._drawState = function (s) {
    const ctx = this.ctx;
    const active = this.activeStates.has(s.id);

    // start arrow
    if (s.isStart) {
      ctx.save();
      ctx.strokeStyle = "#444";
      ctx.fillStyle = "#444";
      ctx.lineWidth = 2;
      const ax = s.x - STATE_RADIUS - 34;
      const ay = s.y;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(s.x - STATE_RADIUS - 4, ay);
      ctx.stroke();
      drawArrowHead(ctx, ax, ay, s.x - STATE_RADIUS - 4, ay);
      ctx.restore();
    }

    // main circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, STATE_RADIUS, 0, 2 * Math.PI);
    ctx.fillStyle = active ? "#d6f5e3" : "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? "#1d9e75" : "#3a4a63";
    if (this.transitionSource === s.id) ctx.strokeStyle = "#d85a30";
    ctx.stroke();

    // accepting double ring
    if (s.isAccepting) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, ACCEPT_INNER, 0, 2 * Math.PI);
      ctx.stroke();
    }

    // label
    ctx.fillStyle = "#1b2233";
    ctx.font = "14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(s.label || s.id, s.x, s.y);

    // subset annotation (for converted DFA states)
    if (this.showSubsets && s.subset) {
      ctx.fillStyle = "#5a6377";
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillText(
        "{" + s.subset.join(",") + "}",
        s.x,
        s.y + STATE_RADIUS + 12
      );
    }
    ctx.restore();
  };

  Editor.prototype._transitionGeometry = function (t, group, idx) {
    const from = this._getState(t.from);
    const to = this._getState(t.to);
    if (!from || !to) return null;

    if (t.from === t.to) {
      // self-loop geometry
      const loopIdx = group.indexOf(t);
      const spread = 18 * loopIdx;
      return {
        self: true,
        cx: from.x,
        cy: from.y - STATE_RADIUS - 18 - spread,
        labelX: from.x,
        labelY: from.y - STATE_RADIUS - 34 - spread,
      };
    }

    // curve offset to separate parallel edges (both directions counted)
    const sameDir = group.filter((g) => g.from === t.from && g.to === t.to);
    const order = sameDir.indexOf(t);
    const total = sameDir.length;
    // also offset if reverse edge exists so they don't overlap
    const hasReverse = group.some((g) => g.from === t.to && g.to === t.from);
    let curve = 0;
    if (total > 1) curve = (order - (total - 1) / 2) * 36;
    if (hasReverse) curve += 26;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const midX = (from.x + to.x) / 2 + nx * curve;
    const midY = (from.y + to.y) / 2 + ny * curve;

    // start/end points on circle edges
    const startAngle = Math.atan2(midY - from.y, midX - from.x);
    const endAngle = Math.atan2(midY - to.y, midX - to.x);
    const sx = from.x + STATE_RADIUS * Math.cos(startAngle);
    const sy = from.y + STATE_RADIUS * Math.sin(startAngle);
    const ex = to.x + STATE_RADIUS * Math.cos(endAngle);
    const ey = to.y + STATE_RADIUS * Math.sin(endAngle);

    return {
      self: false,
      sx,
      sy,
      ex,
      ey,
      cx: midX,
      cy: midY,
      labelX: midX,
      labelY: midY - 6,
    };
  };

  Editor.prototype._drawTransition = function (t, group, idx) {
    const ctx = this.ctx;
    const geom = this._transitionGeometry(t, group, idx);
    if (!geom) return;

    const isActive =
      this.activeTransition &&
      this.activeTransition.from === t.from &&
      this.activeTransition.to === t.to &&
      this.activeTransition.label === t.label;

    ctx.save();
    ctx.strokeStyle = isActive ? "#1d9e75" : "#5a6377";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = isActive ? 2.5 : 1.6;

    if (geom.self) {
      // self-loop as a small circle above the state
      const from = this._getState(t.from);
      ctx.beginPath();
      ctx.arc(geom.cx, geom.cy, 16, 0.2 * Math.PI, 2.8 * Math.PI);
      ctx.stroke();
      // arrowhead pointing back down into state
      drawArrowHead(ctx, geom.cx + 12, geom.cy + 10, from.x + 6, from.y - STATE_RADIUS);
    } else {
      ctx.beginPath();
      ctx.moveTo(geom.sx, geom.sy);
      ctx.quadraticCurveTo(geom.cx, geom.cy, geom.ex, geom.ey);
      ctx.stroke();
      // arrowhead at end
      drawArrowHead(ctx, geom.cx, geom.cy, geom.ex, geom.ey);
    }

    // label background + text
    const label = t.label;
    ctx.font = "13px system-ui, sans-serif";
    const w = ctx.measureText(label).width;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(geom.labelX - w / 2 - 3, geom.labelY - 9, w + 6, 16);
    ctx.fillStyle = isActive ? "#1d9e75" : "#1b2233";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, geom.labelX, geom.labelY);
    ctx.restore();
  };

  /* ------------------------------ helpers -------------------------------- */

  function drawArrowHead(ctx, fromX, fromY, toX, toY) {
    const angle = Math.atan2(toY - fromY, toX - fromX);
    const size = 9;
    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(
      toX - size * Math.cos(angle - Math.PI / 6),
      toY - size * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      toX - size * Math.cos(angle + Math.PI / 6),
      toY - size * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  }

  function pairKey(a, b) {
    return a < b ? a + "|" + b : b + "|" + a;
  }
  function dist(x1, y1, x2, y2) {
    return Math.hypot(x1 - x2, y1 - y2);
  }

  global.Editor = Editor;
})(window);
