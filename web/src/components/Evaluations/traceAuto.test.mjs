import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { lireEvaluation } from "./importation.ts";
import { memeSolution, solutionDepuis } from "./traceAuto.ts";

const python = process.platform === "win32" ? "python" : "python3";
const tracer = (code) => {
  // tracer() comme dans le navigateur : une erreur du programme est dans le résultat (la ligne de commande, elle, s'arrête).
  const appel = "import json, sys; sys.path.insert(0, 'scripts'); from trace_python import tracer; print(json.dumps(tracer(sys.stdin.read())))";
  const r = spawnSync(python, ["-c", appel], { input: code, encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  return JSON.parse(r.stdout);
};
const exemple = JSON.parse(readFileSync(new URL("./exemple-controle.json", import.meta.url), "utf8"));
const trace = exemple.elements.find((e) => e.type === "trace");

test("la solution calculée note la même chose que celle écrite à la main dans l'exemple", () => {
  assert.ok(memeSolution(solutionDepuis(tracer(trace.code), trace.code), trace));
});

test("fonction : portées, contextes et affichage; acceptée par la validation", () => {
  const code = "def double(n):\n    r = n * 2\n    return r\n\nx = double(4)\nprint(x)";
  const s = solutionDepuis(tracer(code), code);
  assert.deepEqual(s.portees.map((p) => p.nom).sort(), ["double", "globale"]);
  assert.equal(s.etapes.at(-1).affichage, "8");
  lireEvaluation(JSON.stringify({ ...exemple, elements: [{ ...trace, code, ...s }] }));
});

test("code sans variable : reste enregistrable", () => {
  const s = solutionDepuis(tracer("print(3)"), "print(3)");
  lireEvaluation(JSON.stringify({ ...exemple, elements: [{ ...trace, code: "print(3)", ...s }] }));
});

test("erreur du programme ou input() : pas de solution", () => {
  const vide = { portees: [], lignes: [], sortie: "", erreur: null, entreeManquante: null, limiteAtteinte: false };
  assert.throws(() => solutionDepuis(tracer("x = 1\nprint(y)"), ""), /NameError à la ligne 2/);
  assert.throws(() => solutionDepuis({ ...vide, entreeManquante: { invite: "" } }, ""), /input/);
});

test("nom que le tableau ne pourrait pas offrir : refusé", () => {
  const code = "globals()['z'] = 3\nprint(z)";
  assert.throws(() => solutionDepuis(tracer(code), code), /z \(globale\)/);
});
