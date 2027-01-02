import test from "node:test";
import assert from "node:assert/strict";
import { cleQuestionnaire } from "./carte.ts";
import { lienExercice, lienMatiere, lienQuestionnaire, mesNotions } from "./mesNotions.ts";

const n = (id) => ({ id, label: id });
const catalogue = [
  { id: "r05_a", rencontre: 5, titre: "A", notions: [n("x1"), n("y1"), n("z1")] },
  { id: "r05_b", rencontre: 5, titre: "B", notions: [n("x1"), n("y1"), n("w1")] },
];
const notions = {
  5: [
    { id: "w", nom: "W", exercices: ["w1"], questions: [] },
    { id: "y", nom: "Y", exercices: ["y1"], questions: ["qy"] },
    { id: "z", nom: "Z", exercices: ["z1"], questions: [] },
    { id: "x", nom: "X", exercices: ["x1"], questions: ["qx"] },
  ],
};
const doc = (verdicts, plus = {}) => ({
  rencontre: 5, corrige: true, statut: "erreur", statutLe: 0, retroactionLe: 0, lignes: [], iagEnAttente: false, remarqueEtat: "aucune",
  notions: Object.entries(verdicts).map(([id, etat]) => (typeof etat === "string" ? { id, etat } : { id, ...etat })), ...plus,
});
const moi = (exercices, iag = true) => ({ identifiant: "e", uid: "u", iag, exercices: new Map(Object.entries(exercices)) });
const quiz = (m) => new Map([[cleQuestionnaire("u", 5), m]]);
const docs = {
  r05_a: doc({ x1: "a-revoir", y1: "acquise", z1: "acquise" }),
  r05_b: doc({ x1: { etat: "a-revoir", revisee: true, auto: "acquise" }, y1: "a-revoir" }, { iagEnAttente: true }),
};

test("à retravailler d'abord, puis à consolider; réussies et pas vues à part", () => {
  const r = mesNotions(moi(docs), notions, [5], catalogue, quiz({ qx: false, qy: true }), true);
  assert.deepEqual(r.aRevoir.map((x) => [x.id, x.cellule.etat]), [["x", "a-retravailler"], ["y", "fragile"]]);
  assert.deepEqual(r.reussies.map((x) => [x.id, x.cellule.reussis]), [["z", 1]]);
  assert.deepEqual(r.pasVues.map((x) => x.id), ["w"]);
  assert.deepEqual(r.sansResultatPossible, []);
});

test("source de chaque résultat, à revoir d'abord, nouvelle version signalée", () => {
  const [x, y] = mesNotions(moi(docs), notions, [5], catalogue, quiz({ qx: false, qy: true }), true).aRevoir;
  assert.deepEqual(x.resultats.map((r) => [r.cle, r.source, r.nouvelleVersion ?? false]), [["r05_a", "ia", false], ["r05_b", "enseignant", true], ["5/qx", "questionnaire", false]]);
  assert.deepEqual(y.resultats.map((r) => [r.cle, r.reussi]), [["r05_b", false], ["r05_a", true], ["5/qy", true]]);
});

test("exercice à revoir : seulement ses notions précises à revoir, sauf si elles répètent le nom de la notion", () => {
  const cours = [{ id: "r05_c", rencontre: 5, titre: "C", notions: [n("modulo"), n("round"), n("random"), n("Boucles")] }];
  const regroupees = {
    5: [
      { id: "calculs", nom: "Calculs", exercices: ["modulo", "round", "random"], questions: ["q1"] },
      { id: "boucles", nom: "Boucles", exercices: ["Boucles"], questions: [] },
    ],
  };
  const de = (verdicts) => Object.fromEntries(mesNotions(moi({ r05_c: doc(verdicts) }), regroupees, [5], cours, quiz({ q1: false }), true).aRevoir.map((x) => [x.id, x.resultats.map((r) => r.precisions)]));
  assert.deepEqual(de({ modulo: "a-revoir", round: "acquise", Boucles: "a-revoir" }), { calculs: [["modulo"], undefined], boucles: [undefined] });
  assert.deepEqual(de({ modulo: "a-revoir", round: "a-revoir", random: "non-demontree" }), { calculs: [["modulo", "round"], undefined] });
  assert.deepEqual(de({ modulo: "acquise" }), { calculs: [undefined, undefined] });
});

test("sans consentement : aucun verdict d'exercice, et les notions sans question sont nommées", () => {
  const r = mesNotions(moi(docs, false), notions, [5], catalogue, quiz({ qx: false }), false);
  assert.deepEqual(r.aRevoir.map((x) => [x.id, x.cellule.etat, x.resultats.length]), [["x", "fragile", 1]]);
  assert.deepEqual(r.reussies, []);
  assert.deepEqual(r.pasVues.map((x) => x.id), ["y"]);
  assert.deepEqual(r.sansResultatPossible.map((x) => x.id), ["w", "z"]);
});

test("liens", () => {
  assert.equal(lienExercice({ id: "sciences_nature", rencontre: 3 }), "/cours/rencontre3#exercice-sciences_nature");
  assert.equal(lienQuestionnaire(5), "/cours/rencontre5#questionnaire-r05");
  assert.equal(lienMatiere(5, "?onglet=dict"), "/cours/rencontre5?onglet=dict");
  assert.equal(lienMatiere(2, "/aidememoire/operateurs"), "/aidememoire/operateurs");
});
