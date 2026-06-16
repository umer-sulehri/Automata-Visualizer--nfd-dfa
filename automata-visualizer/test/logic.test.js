/* Node-based smoke test for the core automata algorithms.
 * Run: node test/logic.test.js  (from the automata-visualizer folder)
 * Shims `window` so the browser modules load in Node.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const sandbox = { window: {}, console };
sandbox.global = sandbox;
vm.createContext(sandbox);

["epsilonClosure", "simulator", "subsetConstruction", "minimization", "regexToNfa", "examples"].forEach(
  (name) => {
    const code = fs.readFileSync(path.join(__dirname, "..", "js", name + ".js"), "utf8");
    vm.runInContext(code, sandbox);
  }
);

const W = sandbox.window;
let pass = 0,
  fail = 0;

function check(label, actual, expected) {
  const ok = actual === expected;
  console.log((ok ? "PASS" : "FAIL") + " | " + label + " => " + actual);
  ok ? pass++ : fail++;
}

const ex = W.Examples;

// ---- Example 1: even number of a's (DFA) ----
const even = ex.evenAs.automaton;
check("evenAs 'aa'", W.Simulator.accepts(even, "aa").accepted, true);
check("evenAs 'a'", W.Simulator.accepts(even, "a").accepted, false);
check("evenAs 'bab'", W.Simulator.accepts(even, "bab").accepted, false);
check("evenAs 'abba'", W.Simulator.accepts(even, "abba").accepted, true);
check("evenAs '' (empty)", W.Simulator.accepts(even, "").accepted, true);

// ---- Example 2: ending in ab (NFA) ----
const ab = ex.endingAB.automaton;
check("endingAB 'ab'", W.Simulator.accepts(ab, "ab").accepted, true);
check("endingAB 'aab'", W.Simulator.accepts(ab, "aab").accepted, true);
check("endingAB 'abab'", W.Simulator.accepts(ab, "abab").accepted, true);
check("endingAB 'ba'", W.Simulator.accepts(ab, "ba").accepted, false);
check("endingAB 'a'", W.Simulator.accepts(ab, "a").accepted, false);

// ---- Example 3: a* | b* (epsilon NFA) ----
const epsN = ex.epsilonNFA.automaton;
check("eps 'aaa'", W.Simulator.accepts(epsN, "aaa").accepted, true);
check("eps 'bbb'", W.Simulator.accepts(epsN, "bbb").accepted, true);
check("eps '' empty", W.Simulator.accepts(epsN, "").accepted, true);
check("eps 'ab' reject", W.Simulator.accepts(epsN, "ab").accepted, false);

// epsilon-closure of start should include q1 and q2
const idx = W.EpsilonClosure.buildTransitionIndex(epsN);
const cl = W.EpsilonClosure.epsilonClosureOfState("q0", idx);
check("eps closure(q0) size", cl.size, 3);

// ---- Example 4: binary divisible by 3 (DFA) ----
const div3 = ex.divisibleBy3.automaton;
check("div3 '110' (6)", W.Simulator.accepts(div3, "110").accepted, true);
check("div3 '101' (5)", W.Simulator.accepts(div3, "101").accepted, false);
check("div3 '0'", W.Simulator.accepts(div3, "0").accepted, true);
check("div3 '1001' (9)", W.Simulator.accepts(div3, "1001").accepted, true);
check("div3 '111' (7)", W.Simulator.accepts(div3, "111").accepted, false);

// ---- Example 5: contains aba (NFA) ----
const aba = ex.containsABA.automaton;
check("aba 'aba'", W.Simulator.accepts(aba, "aba").accepted, true);
check("aba 'xabay'->'babab'", W.Simulator.accepts(aba, "babab").accepted, true);
check("aba 'bb'", W.Simulator.accepts(aba, "bb").accepted, false);
check("aba 'ab'", W.Simulator.accepts(aba, "ab").accepted, false);

// ---- Subset construction yields a DFA; its MINIMAL form has 4 states ----
const conv = W.SubsetConstruction.convert(aba);
const convMin = W.Minimization.minimize(conv.dfa);
check("aba minimal DFA state count", convMin.minimized.states.length, 4);

// Converted DFA must accept the same language (spot check)
check("aba DFA 'aba'", W.Simulator.accepts(conv.dfa, "aba").accepted, true);
check("aba DFA 'bb'", W.Simulator.accepts(conv.dfa, "bb").accepted, false);
check("aba DFA 'aabab'", W.Simulator.accepts(conv.dfa, "aabab").accepted, true);

// ---- Minimization preserves language ----
const minRes = W.Minimization.minimize(div3);
check("min div3 '110'", W.Simulator.accepts(minRes.minimized, "110").accepted, true);
check("min div3 '101'", W.Simulator.accepts(minRes.minimized, "101").accepted, false);

// ---- Regex to NFA: (a|b)*ab ----
const rx = W.RegexToNFA.convert("(a|b)*ab");
check("regex built ok", rx.error, null);
check("regex 'ab'", W.Simulator.accepts(rx.automaton, "ab").accepted, true);
check("regex 'aab'", W.Simulator.accepts(rx.automaton, "aab").accepted, true);
check("regex 'abab'", W.Simulator.accepts(rx.automaton, "abab").accepted, true);
check("regex 'ba' reject", W.Simulator.accepts(rx.automaton, "ba").accepted, false);

// ===== Extension feature coverage (for demo/viva confidence) =====

// Minimization actually reduces the aba-converted DFA from 6 to 4 states.
const abaConv = W.SubsetConstruction.convert(ex.containsABA.automaton);
check("ext: aba subset states = 6", abaConv.dfa.states.length, 6);
const abaMin = W.Minimization.minimize(abaConv.dfa);
check("ext: aba minimized states = 4", abaMin.minimized.states.length, 4);

// Minimized aba DFA preserves language.
check("ext: min aba 'aba'", W.Simulator.accepts(abaMin.minimized, "aba").accepted, true);
check("ext: min aba 'aabab'", W.Simulator.accepts(abaMin.minimized, "aabab").accepted, true);
check("ext: min aba 'bb'", W.Simulator.accepts(abaMin.minimized, "bb").accepted, false);

// Batch-style verdicts for the demo's divisible-by-3 inputs.
const d3 = ex.divisibleBy3.automaton;
check("ext: batch 110", W.Simulator.accepts(d3, "110").accepted, true);
check("ext: batch 101", W.Simulator.accepts(d3, "101").accepted, false);
check("ext: batch 1001", W.Simulator.accepts(d3, "1001").accepted, true);
check("ext: batch 111", W.Simulator.accepts(d3, "111").accepted, false);

// Regex extension handles union, star, plus, optional.
const r1 = W.RegexToNFA.convert("a+");
check("ext: a+ rejects empty", W.Simulator.accepts(r1.automaton, "").accepted, false);
check("ext: a+ accepts 'aaa'", W.Simulator.accepts(r1.automaton, "aaa").accepted, true);
const r2 = W.RegexToNFA.convert("ab?");
check("ext: ab? accepts 'a'", W.Simulator.accepts(r2.automaton, "a").accepted, true);
check("ext: ab? accepts 'ab'", W.Simulator.accepts(r2.automaton, "ab").accepted, true);
check("ext: ab? rejects 'abb'", W.Simulator.accepts(r2.automaton, "abb").accepted, false);

console.log("\n" + pass + " passed, " + fail + " failed.");
process.exit(fail === 0 ? 0 : 1);
