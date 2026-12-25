// Chaque notion des exercices, questionnaires et traces est dans UNE notion regroupée (npm run test:notions, voir README.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const { extraireExercices } = createRequire(import.meta.url)("../../../plugins/exercices/extraire.js");
const chemin = (relatif) => fileURLToPath(new URL(relatif, import.meta.url));
const importer = async (relatif) => (existsSync(chemin(relatif)) ? import(relatif) : {});
const noms = new Map();
const { NOTIONS } = await import("./index.ts");

/** Problèmes d'une source, en clair : noms à ajouter, à retirer ou placés deux fois. */
function comparer(source, attendus, places) {
  const [a, p] = [new Set(attendus), new Set(places)];
  return [
    ...[...a].filter((n) => !p.has(n)).map((n) => `  à AJOUTER dans « ${source} » : ${n}`),
    ...[...p].filter((n) => !a.has(n)).map((n) => `  à RETIRER de « ${source} » (n'existe plus) : ${n}`),
    ...[...p].filter((n) => places.indexOf(n) !== places.lastIndexOf(n)).map((n) => `  en DOUBLE dans « ${source} » : ${n}`),
  ];
}

for (const page of readdirSync(chemin("../../../docs/01-cours"))) {
  const m = /^(\d{2})-rencontre(\d+)\.mdx$/.exec(page);
  if (!m) continue;
  const r = `r${m[1]}`;
  const exercices = extraireExercices(readFileSync(chemin(`../../../docs/01-cours/${page}`), "utf8"), Number(m[2]));
  const attendusExercices = exercices.flatMap((e) => e.notions.map((n) => n.id));
  if (attendusExercices.length === 0) continue;

  test(`${r} : correspondance des notions à jour`, async () => {
    const notions = (await importer(`./${r}.ts`)).default;
    assert.ok(notions, `web/src/data/notions/${r}.ts est à créer`);
    assert.equal(NOTIONS[Number(m[2])], notions, `${r} est à ajouter dans web/src/data/notions/index.ts`);
    const questions = (await importer(`../validations/${r}.ts`)).default?.questions ?? [];
    const problemes = [
      ...comparer("exercices", attendusExercices, notions.flatMap((n) => n.exercices)),
      // Les défis combinent plusieurs notions : ils ne comptent pas.
      ...comparer("questions", questions.filter((q) => !q.defi).map((q) => q.id), notions.flatMap((n) => n.questions)),
      ...comparer("traces", Object.values(await importer(`../traces/${r}.ts`)).flatMap((t) => t?.notions ?? []), notions.flatMap((n) => n.traces)),
    ];
    for (const n of notions) {
      if (noms.has(n.id) && noms.get(n.id) !== n.nom) problemes.push(`  « ${n.id} » a deux noms : ${noms.get(n.id)} / ${n.nom}`);
      noms.set(n.id, n.nom);
    }
    if (new Set(notions.map((n) => n.id)).size !== notions.length) problemes.push("  deux notions ont le même id");
    if (problemes.length) assert.fail(`web/src/data/notions/${r}.ts\n${problemes.join("\n")}`);
  });
}
