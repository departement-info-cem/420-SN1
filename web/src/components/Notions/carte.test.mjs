import test from "node:test";
import assert from "node:assert/strict";
import { avecQuestions, calculerCarte, calculerCellule, cleQuestionnaire, colonnesDe, compterEtats, difficultesDe, etatDe, notionDe, raisonDe, rencontreParDefaut } from "./carte.ts";

const TOUT = { exercices: true, questionnaires: true };
const catalogue = [
  { id: "r05_a", rencontre: 5, titre: "A", notions: [{ id: "x1", label: "X1" }, { id: "x2", label: "X2" }] },
  { id: "r05_b", rencontre: 5, titre: "B", notions: [{ id: "x1", label: "X1" }, { id: "y", label: "Y" }] },
  { id: "r09_a", rencontre: 9, titre: "C", notions: [{ id: "x9", label: "X9" }] },
];
const notions = {
  5: [
    { id: "x", nom: "X", exercices: ["x1", "x2"], questions: ["qx"], traces: [] },
    { id: "y", nom: "Y", exercices: ["y"], questions: [], traces: [] },
    { id: "z", nom: "Z", exercices: [], questions: [], traces: ["Z"] },
  ],
  9: [{ id: "x", nom: "X", exercices: ["x9"], questions: [], traces: [] }],
};
const doc = (rencontre, verdicts) => ({ rencontre, corrige: true, statut: "erreur", statutLe: 0, retroactionLe: 0, lignes: [], iagEnAttente: false, remarqueEtat: "aucune", notions: Object.entries(verdicts).map(([id, etat]) => ({ id, etat })) });
const etudiant = (nom, exercices = {}, autres = {}) => ({ identifiant: nom, surnom: nom, uid: `u${nom}`, groupe: "1", iag: true, exercices: new Map(Object.entries(exercices)), ...autres });
const quest = (nom, m, r = 5) => new Map([[cleQuestionnaire(`u${nom}`, r), m]]);
const cols = (r = [5], s = TOUT) => colonnesDe(notions, r, catalogue, s);
const X = () => cols()[0];

test("règle des 4 statuts", () => {
  assert.equal(etatDe(0, 0), "pas-vue");
  assert.equal(etatDe(1, 0), "maitrisee");
  assert.equal(etatDe(0, 1), "fragile");
  assert.equal(etatDe(1, 1), "fragile");
  assert.equal(etatDe(1, 5), "fragile");
  assert.equal(etatDe(0, 2), "a-retravailler");
});

test("colonnes : pas de notion sans source, fusion sur toute la session", () => {
  assert.deepEqual(cols().map((c) => c.id), ["x", "y"]);
  assert.deepEqual(cols([5], { exercices: false, questionnaires: true }).map((c) => c.id), ["x"]);
  const [x] = cols([5, 9]);
  assert.deepEqual(x.exercices.map((e) => e.id), ["r05_a", "r05_b", "r09_a"]);
});

test("un exercice compte pour un seul résultat, à revoir l'emporte", () => {
  const c = calculerCellule(etudiant("A", { r05_a: doc(5, { x1: "a-revoir", x2: "a-revoir" }) }), X(), new Map(), TOUT);
  assert.deepEqual([c.etat, c.aRevoir, c.reussis], ["fragile", 1, 0]);
  const m = calculerCellule(etudiant("A", { r05_a: doc(5, { x1: "acquise", x2: "a-revoir" }) }), X(), new Map(), TOUT);
  assert.deepEqual([m.etat, m.aRevoir, m.reussis], ["fragile", 1, 0]);
});

test("exercice et questionnaire se combinent; source retirée non comptée", () => {
  const e = etudiant("A", { r05_a: doc(5, { x1: "a-revoir", x2: "acquise" }) });
  assert.equal(calculerCellule(e, X(), quest("A", { qx: false }), TOUT).etat, "a-retravailler");
  assert.equal(calculerCellule(e, X(), quest("A", { qx: true }), TOUT).etat, "fragile");
  assert.equal(calculerCellule(e, X(), quest("A", { qx: true }), { exercices: false, questionnaires: true }).etat, "maitrisee");
});

test("non démontrée ne compte pas", () => {
  const c = calculerCellule(etudiant("A", { r05_a: doc(5, { x1: "non-demontree", x2: "non-demontree" }) }), X(), new Map(), TOUT);
  assert.equal(c.etat, "pas-vue");
  assert.equal(c.exercices[0].verdict, "non-demontree");
});

test("sans consentement : seuls les questionnaires comptent, aucun verdict montré", () => {
  const e = etudiant("A", { r05_a: doc(5, { x1: "a-revoir", x2: "a-revoir" }) }, { iag: false });
  const c = calculerCellule(e, X(), quest("A", { qx: true }), TOUT);
  assert.equal(c.etat, "maitrisee");
  assert.equal(c.exercices[0].verdict, undefined);
  assert.deepEqual(c.exercices[0].details, []);
});

test("carte : tri des colonnes et des lignes, pourcentages parmi ceux qui ont un résultat", () => {
  const groupe = [
    etudiant("A", { r05_b: doc(5, { x1: "acquise", y: "a-revoir" }) }),
    etudiant("B", { r05_b: doc(5, { x1: "a-revoir", y: "a-revoir" }) }),
    etudiant("C"),
    etudiant("test-1", { r05_b: doc(5, { x1: "a-revoir", y: "acquise" }) }),
  ];
  const carte = calculerCarte(groupe, cols(), new Map(), TOUT, "difficulte", (e) => e.surnom, (e) => !e.identifiant.startsWith("test-"));
  assert.deepEqual(carte.colonnes.map((c) => [c.colonne.id, c.enDifficulte, c.avecResultat, c.pourcent]), [["y", 2, 2, 100], ["x", 1, 2, 50]]);
  assert.deepEqual(carte.lignes.map((l) => [l.etudiant.surnom, l.aRevoir]), [["B", 2], ["A", 1], ["test-1", 1], ["C", 0]]);
  assert.deepEqual(carte.lignes[1].cellules.map((c) => c.etat), ["fragile", "maitrisee"]);
  const vide = calculerCarte([etudiant("C")], cols(), new Map(), TOUT, "nom", (e) => e.surnom);
  assert.equal(vide.colonnes[0].pourcent, null);
});

test("barre d'un groupe : tous les statuts, y compris « pas encore vue »", () => {
  const groupe = [etudiant("A", { r05_b: doc(5, { x1: "acquise", y: "a-revoir" }) }), etudiant("B")];
  assert.deepEqual(compterEtats(groupe, cols(), new Map(), TOUT), { maitrisee: 1, fragile: 1, "a-retravailler": 0, "pas-vue": 2, total: 4 });
  assert.equal(compterEtats([], cols(), new Map(), TOUT).total, 0);
});

test("difficultés d'une notion : exercices et questions, les plus ratés d'abord", () => {
  const a = calculerCellule(etudiant("A", { r05_b: doc(5, { x1: "a-revoir" }) }), X(), quest("A", { qx: true }), TOUT);
  const b = calculerCellule(etudiant("B", { r05_b: doc(5, { x1: "a-revoir" }) }), X(), quest("B", { qx: false }), TOUT);
  assert.deepEqual(difficultesDe([a, b]).map((d) => [d.cle, d.aRevoir, d.total]), [["r05_b", 2, 2], ["5/qx", 1, 2], ["r05_a", 0, 0]]);
});

test("cause écrite", () => {
  assert.equal(raisonDe({ aRevoir: 1, reussis: 2 }), "1 résultat à revoir et 2 résultats réussis.");
  assert.equal(raisonDe({ aRevoir: 2, reussis: 0 }), "2 résultats à revoir, aucun réussi.");
  assert.equal(raisonDe({ aRevoir: 0, reussis: 1 }), "1 résultat réussi.");
});

test("rencontre par défaut : la dernière remise", () => {
  assert.equal(rencontreParDefaut([], [1, 5, 9]), 1);
  assert.equal(rencontreParDefaut([etudiant("A", { r05_a: doc(5, {}) })], [1, 5, 9]), 5);
});

test("questions rattachées dans l'éditeur : chacune dans sa notion, sans les défis", () => {
  const cours = notions[5].map(({ questions: _q, ...n }) => n);
  const maj = avecQuestions(cours, [{ id: "qx", notionCarte: "y" }, { id: "question-2", notionCarte: "x" }, { id: "perdue", notionCarte: "absente" }, { id: "sans" }, { id: "d", notionCarte: "x", defi: true }]);
  assert.deepEqual(maj.map((m) => m.questions), [["question-2"], ["qx"], []]);
  assert.equal(notionDe(cours, { notionCarte: "y" }), "y");
  assert.equal(notionDe(cours, { notionCarte: "absente" }), undefined);
  assert.equal(notionDe(cours, {}), undefined);
  // Un résultat obtenu avant le rattachement compte aussi.
  const [x] = colonnesDe({ 5: maj }, [5], catalogue, TOUT);
  assert.equal(calculerCellule(etudiant("A"), x, quest("A", { "question-2": false }), TOUT).etat, "fragile");
});
