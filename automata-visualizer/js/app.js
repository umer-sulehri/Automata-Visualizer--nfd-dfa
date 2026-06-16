/* =========================================================================
 * app.js
 * Application controller: wires the editor, simulator, conversion,
 * minimization, batch testing, regex, and save/load to the DOM.
 * ========================================================================= */

(function (global) {
  "use strict";

  const EC = global.EpsilonClosure;
  const Sim = global.Simulator;
  const SC = global.SubsetConstruction;
  const Min = global.Minimization;
  const Rx = global.RegexToNFA;
  const Store = global.Storage;

  let editor; // main interactive editor
  let dfaView; // read-only converted DFA renderer
  let minView; // read-only minimized DFA renderer

  // simulation state
  let simSteps = [];
  let simIndex = -1;
  let simInput = "";

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    const mainCanvas = document.getElementById("mainCanvas");
    editor = new global.Editor(mainCanvas, {
      type: "NFA",
      onChange: onAutomatonChanged,
      onStatusMessage: setStatus,
    });

    dfaView = new global.Editor(document.getElementById("dfaCanvas"), {
      interactive: false,
      showSubsets: true,
    });
    minView = new global.Editor(document.getElementById("minCanvas"), {
      interactive: false,
      showSubsets: true,
    });

    populateExamples();
    bindTopbar();
    bindTools();
    bindSimulation();
    bindTabs();
    bindAnalysis();

    window.addEventListener("resize", function () {
      editor.resize();
      dfaView.resize();
      minView.resize();
    });

    // restore autosave or load first example
    const saved = Store.loadAutosave();
    if (saved && saved.states.length) {
      editor.loadAutomaton(saved);
      syncModeToggle(saved.type);
    } else {
      loadExample("evenAs");
    }

    setStatus("Ready. Pick a tool on the left to start building.");
  }

  /* --------------------------- topbar / modes ---------------------------- */

  function bindTopbar() {
    document.querySelectorAll("#modeToggle button").forEach((btn) => {
      btn.addEventListener("click", function () {
        const type = btn.getAttribute("data-type");
        syncModeToggle(type);
        editor.setType(type);
        setStatus("Switched to " + type + " mode.");
      });
    });

    document.getElementById("btnExport").addEventListener("click", function () {
      Store.download(editor.getAutomaton(), "automaton.json");
      setStatus("Exported automaton as JSON.");
    });

    document.getElementById("btnImport").addEventListener("click", function () {
      document.getElementById("fileInput").click();
    });
    document.getElementById("fileInput").addEventListener("change", function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        const { automaton, error } = Store.deserialize(reader.result);
        if (error) {
          setStatus("Import failed: " + error);
          return;
        }
        editor.loadAutomaton(automaton);
        syncModeToggle(automaton.type);
        setStatus("Imported automaton (" + automaton.states.length + " states).");
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    document.getElementById("btnClear").addEventListener("click", function () {
      if (confirm("Clear the entire diagram?")) {
        editor.clear();
        resetSimulation();
        setStatus("Canvas cleared.");
      }
    });
  }

  function syncModeToggle(type) {
    document.querySelectorAll("#modeToggle button").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-type") === type);
    });
  }

  /* ------------------------------ tools ---------------------------------- */

  function bindTools() {
    document.querySelectorAll("#toolList .tool-btn").forEach((btn) => {
      btn.addEventListener("click", function () {
        document
          .querySelectorAll("#toolList .tool-btn")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mode = btn.getAttribute("data-mode");
        editor.setMode(mode);
        editor.canvas.classList.toggle("select-mode", mode === "select");
        setStatus(toolHint(mode));
      });
    });

    document
      .getElementById("closureStateSelect")
      .addEventListener("change", function () {
        showClosure(this.value);
      });
  }

  function toolHint(mode) {
    switch (mode) {
      case "addState":
        return "Click anywhere on the canvas to add a state.";
      case "addTransition":
        return "Click the source state, then the destination state.";
      case "markStart":
        return "Click a state to set it as the start state.";
      case "markAccept":
        return "Click a state to toggle accepting (double ring).";
      case "delete":
        return "Click a state or transition label to delete it.";
      default:
        return "Drag states to reposition them.";
    }
  }

  /* --------------------- automaton change handler ------------------------ */

  function onAutomatonChanged() {
    Store.autosave(editor.getAutomaton());
    refreshClosureStateList();
    renderTransitionTable();
    resetSimulation();
  }

  /* --------------------------- ε-closure --------------------------------- */

  function refreshClosureStateList() {
    const sel = document.getElementById("closureStateSelect");
    const prev = sel.value;
    sel.innerHTML = '<option value="">select a state…</option>';
    editor.getAutomaton().states.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = s.label || s.id;
      sel.appendChild(opt);
    });
    if (editor.getAutomaton().states.some((s) => s.id === prev)) {
      sel.value = prev;
    }
  }

  function showClosure(stateId) {
    const out = document.getElementById("closureOutput");
    if (!stateId) {
      out.innerHTML = '<div class="row">Pick a state to see its ε-closure.</div>';
      editor.clearHighlight();
      return;
    }
    const automaton = editor.getAutomaton();
    const index = EC.buildTransitionIndex(automaton);
    const closure = EC.epsilonClosureOfState(stateId, index);
    const ids = EC.sortedIds(closure);
    out.innerHTML =
      '<div class="row">ε-closure(' +
      stateId +
      ") = {" +
      ids.join(", ") +
      "}</div>";
    editor.setHighlight(closure, null);
  }

  /* --------------------------- simulation -------------------------------- */

  function bindSimulation() {
    document.getElementById("btnRun").addEventListener("click", runAll);
    document.getElementById("btnStep").addEventListener("click", stepForward);
    document.getElementById("btnStepBack").addEventListener("click", stepBack);
    document.getElementById("btnReset").addEventListener("click", resetSimulation);
    document.getElementById("inputString").addEventListener("input", resetSimulation);
  }

  function buildSimulation() {
    const automaton = editor.getAutomaton();
    simInput = document.getElementById("inputString").value;
    const result =
      automaton.type === "DFA"
        ? Sim.simulateDFA(automaton, simInput)
        : Sim.simulateNFA(automaton, simInput);

    if (result.error) {
      setStatus("Simulation error: " + result.error);
      document.getElementById("simNote").textContent = result.error;
      simSteps = [];
      return false;
    }
    simSteps = result.steps;
    simIndex = -1;
    return true;
  }

  function stepForward() {
    if (simSteps.length === 0) {
      if (!buildSimulation()) return;
    }
    if (simIndex < simSteps.length - 1) simIndex++;
    renderSimStep();
  }

  function stepBack() {
    if (simSteps.length === 0) return;
    if (simIndex > 0) simIndex--;
    renderSimStep();
  }

  function runAll() {
    if (!buildSimulation()) return;
    simIndex = simSteps.length - 1;
    renderSimStep();
  }

  function resetSimulation() {
    simSteps = [];
    simIndex = -1;
    simInput = document.getElementById("inputString").value;
    editor.clearHighlight();
    renderStringDisplay(0);
    document.getElementById("verdict").innerHTML = "";
    document.getElementById("simNote").textContent =
      "Enter a string and press Step or Run.";
  }

  function renderSimStep() {
    if (simIndex < 0 || !simSteps[simIndex]) return;
    const step = simSteps[simIndex];

    editor.setHighlight(step.activeStates, null);
    renderStringDisplay(step.index);
    document.getElementById("simNote").textContent = step.closureNote;

    const verdict = document.getElementById("verdict");
    if (step.done) {
      verdict.className = "verdict " + (step.accepted ? "accept" : "reject");
      verdict.textContent = step.accepted ? "✓ ACCEPTED" : "✕ REJECTED";
    } else {
      verdict.className = "";
      verdict.textContent = "";
    }
    setStatus(
      "Step " + (simIndex + 1) + " of " + simSteps.length + "."
    );
  }

  function renderStringDisplay(consumedUpTo) {
    const container = document.getElementById("stringDisplay");
    container.innerHTML = "";
    if (simInput.length === 0) {
      const span = document.createElement("span");
      span.className = "ch";
      span.textContent = "ε (empty string)";
      container.appendChild(span);
      return;
    }
    for (let i = 0; i < simInput.length; i++) {
      const span = document.createElement("span");
      span.className = "ch";
      if (i < consumedUpTo) span.classList.add("done");
      else if (i === consumedUpTo) span.classList.add("current");
      span.textContent = simInput[i];
      container.appendChild(span);
    }
  }

  /* ------------------------------ tabs ----------------------------------- */

  function bindTabs() {
    document.querySelectorAll("#tabs .tab").forEach((tab) => {
      tab.addEventListener("click", function () {
        const name = tab.getAttribute("data-tab");
        document
          .querySelectorAll("#tabs .tab")
          .forEach((t) => t.classList.remove("active"));
        document
          .querySelectorAll(".tab-page")
          .forEach((p) => p.classList.remove("active"));
        tab.classList.add("active");
        document
          .querySelector('.tab-page[data-tab="' + name + '"]')
          .classList.add("active");
        // resize hidden canvases when they become visible
        if (name === "convert") dfaView.resize();
        if (name === "minimize") minView.resize();
        if (name === "table") renderTransitionTable();
      });
    });
  }

  /* --------------------------- analysis ---------------------------------- */

  function bindAnalysis() {
    document.getElementById("btnConvert").addEventListener("click", runConvert);
    document.getElementById("btnMinimize").addEventListener("click", runMinimize);
    document.getElementById("btnBatch").addEventListener("click", runBatch);
    document.getElementById("btnRegex").addEventListener("click", runRegex);
  }

  function runConvert() {
    const automaton = editor.getAutomaton();
    if (automaton.states.length === 0) {
      setStatus("Nothing to convert — draw an NFA first.");
      return;
    }
    const { dfa, mapping, trace } = SC.convert(automaton);
    dfaView.loadAutomaton(dfa);
    dfaView.resize();

    const list = document.getElementById("dfaMapping");
    list.innerHTML = "";
    mapping.forEach((m) => {
      const li = document.createElement("li");
      li.textContent = m.label;
      if (m.isStart) li.classList.add("start");
      if (m.isAccepting) li.classList.add("accepting");
      list.appendChild(li);
    });

    document.getElementById("convertTrace").textContent = trace.join("\n");
    setStatus(
      "Subset construction produced " + dfa.states.length + " DFA states."
    );
  }

  function runMinimize() {
    let automaton = editor.getAutomaton();
    // If NFA, convert to DFA first.
    if (automaton.type !== "DFA") {
      automaton = SC.convert(automaton).dfa;
      setStatus("NFA converted to DFA, then minimized.");
    }
    const { minimized, steps, mapping, error } = Min.minimize(automaton);
    if (error) {
      setStatus(error);
      return;
    }
    minView.loadAutomaton(minimized);
    minView.resize();

    const stepBox = document.getElementById("minSteps");
    stepBox.textContent = steps
      .map((part, i) => {
        const groups = part
          .map((g) => "{" + g.join(",") + "}")
          .join("  ");
        return "Round " + i + ":  " + groups;
      })
      .join("\n");

    const list = document.getElementById("minMapping");
    list.innerHTML = "";
    mapping.forEach((m) => {
      const li = document.createElement("li");
      li.textContent = m.label;
      if (m.isStart) li.classList.add("start");
      if (m.isAccepting) li.classList.add("accepting");
      list.appendChild(li);
    });
    setStatus("Minimized DFA has " + minimized.states.length + " states.");
  }

  function runBatch() {
    const automaton = editor.getAutomaton();
    const lines = document.getElementById("batchInput").value.split("\n");
    const rows = lines.map((line) => {
      const str = line; // keep as-is; empty line = ε
      const { accepted, error } = Sim.accepts(automaton, str);
      return { str, accepted, error };
    });

    let html = "<table><tr><th>#</th><th>String</th><th>Result</th></tr>";
    rows.forEach((r, i) => {
      const display = r.str === "" ? "ε" : escapeHtml(r.str);
      const cell = r.error
        ? '<td class="reject">error</td>'
        : r.accepted
        ? '<td class="accept">Accept</td>'
        : '<td class="reject">Reject</td>';
      html += "<tr><td>" + (i + 1) + "</td><td>" + display + "</td>" + cell + "</tr>";
    });
    html += "</table>";
    document.getElementById("batchResults").innerHTML = html;
    setStatus("Batch tested " + rows.length + " strings.");
  }

  function runRegex() {
    const pattern = document.getElementById("regexInput").value;
    const { automaton, error } = Rx.convert(pattern);
    if (error) {
      setStatus("Regex error: " + error);
      return;
    }
    editor.loadAutomaton(automaton);
    syncModeToggle("NFA");
    setStatus(
      'Built NFA for /' + pattern + '/ with ' + automaton.states.length + " states."
    );
  }

  /* ----------------------- transition table ------------------------------ */

  function renderTransitionTable() {
    const automaton = editor.getAutomaton();
    const container = document.getElementById("transitionTable");
    if (!container) return;
    if (automaton.states.length === 0) {
      container.innerHTML =
        '<div class="hint">No states yet. The transition table updates live as you edit.</div>';
      return;
    }

    const index = EC.buildTransitionIndex(automaton);
    const symbols = automaton.alphabet.slice();
    const hasEps = automaton.transitions.some((t) => t.label === EC.EPSILON);
    const cols = symbols.slice();
    if (hasEps) cols.push(EC.EPSILON);

    let html = "<table><tr><th>State</th>";
    cols.forEach((c) => (html += "<th>" + c + "</th>"));
    html += "</tr>";

    automaton.states.forEach((s) => {
      let marker = "";
      if (s.isStart) marker += "→";
      if (s.isAccepting) marker += "*";
      html += "<tr><td>" + marker + (s.label || s.id) + "</td>";
      cols.forEach((c) => {
        const targets = (index[s.id] && index[s.id][c]) || [];
        html += "<td>" + (targets.length ? targets.join(",") : "–") + "</td>";
      });
      html += "</tr>";
    });
    html += "</table>";
    html +=
      '<div class="hint">→ start &nbsp; * accepting. Multiple targets indicate non-determinism.</div>';
    container.innerHTML = html;
  }

  /* ----------------------------- examples -------------------------------- */

  function populateExamples() {
    const sel = document.getElementById("exampleSelect");
    Object.keys(global.Examples).forEach((key) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = global.Examples[key].name;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", function () {
      if (this.value) loadExample(this.value);
    });
  }

  function loadExample(key) {
    const ex = global.Examples[key];
    if (!ex) return;
    // deep clone so editing doesn't mutate the template
    const clone = JSON.parse(JSON.stringify(ex.automaton));
    editor.loadAutomaton(clone);
    syncModeToggle(clone.type);
    document.getElementById("exampleSelect").value = key;
    setStatus("Loaded example: " + ex.name);
  }

  /* ------------------------------ helpers -------------------------------- */

  function setStatus(msg) {
    document.getElementById("statusBar").textContent = msg;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
})(window);
