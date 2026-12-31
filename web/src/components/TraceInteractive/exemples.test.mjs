import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { memeSolution, solutionDepuis } from "../Evaluations/traceAuto.ts";
import { nettoyerCode } from "./correction.ts";
import { EXEMPLES } from "./exemples.ts";

/** Lignes sans leur retrait : les blocs de code des pages sont souvent dans des onglets ou des colonnes. */
const sansRetrait = (texte, retrait) => texte.replace(new RegExp(`^ {${retrait}}`, "gm"), "");
const lire = (page, retrait = 0) => sansRetrait(readFileSync(new URL(`../../../docs/${page}`, import.meta.url), "utf8").replace(/\r\n/g, "\n"), retrait);
const pages = {
  simple: [lire("03-recettes/030-produire-une-trace.mdx")],
  variables: [lire("01-cours/01-rencontre1.mdx", 8)],
  fonctions: [lire("_components/TraceFonction.mdx")],
  portee: [lire("_components/TraceFonction.mdx")],
  condition: [lire("_components/TraceCondition.mdx", 4)],
  tantQue: [lire("_components/TraceBoucleWhile.mdx", 4), lire("_components/TraceBoucle.mdx", 4)],
  pour: [lire("_components/TraceBoucle.mdx", 4)],
};
const tracer = (code) => {
  const appel = "import json, sys; sys.path.insert(0, 'scripts'); from trace_python import tracer; print(json.dumps(tracer(sys.stdin.read())))";
  const r = spawnSync(process.platform === "win32" ? "python" : "python3", ["-c", appel], { input: code, encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } });
  return JSON.parse(r.stdout);
};

for (const [nom, trace] of Object.entries(EXEMPLES)) {
  test(`exemple « ${nom} » : code de la page et solution de Python`, () => {
    const code = nettoyerCode(trace.code);
    for (const page of pages[nom]) assert.ok(page.includes(`\n${code}\n`), "le code de la page est différent");
    assert.ok(memeSolution(solutionDepuis(tracer(code), code), trace));
  });
}
