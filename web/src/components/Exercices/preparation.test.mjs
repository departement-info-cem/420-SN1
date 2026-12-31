/** Résultats de la préparation à la maison (colonnes bleues du suivi). Lancer : « npm run test:exercices ». */
import assert from "node:assert/strict";
import test from "node:test";
import { faitsPourcent, resultatQuestionnaire, resultatTrace } from "./preparation.ts";

const variantes = [{ code: "print(1)", reponse: "1", explication: "" }];
const q = { id: "r02", titre: "R2", questions: ["a", "b", "c"].map((id) => ({ id, notion: `Notion ${id}`, variantes })) };
const quest = (s) => JSON.stringify({ version: 1, tentative: null, historique: [], vues: {}, maitrise: {}, ...s });
const essai = (date, bonnes, total, partielle = false) => ({ date, bonnes, total, dureeMs: 1, partielle });
const ligne = (l) => ({ ligne: l, contexte: "", valeurs: {}, affichage: "" });
const trace = (s) => JSON.stringify({ version: 2, portees: [{ id: "g", nom: "globale", variables: [] }], lignes: [ligne("")], recopier: true, corrigee: false, indices: [], historique: [], debut: 5, ...s });
const note = (date, total, indices = 0) => ({ date, total, pointsLigne: 1, pointsReste: 1, indices });

test("questionnaire : jamais ouvert ou sauvegarde illisible", () => {
  for (const d of [null, "{"]) assert.equal(resultatQuestionnaire(q, d).etat, "pas-fait");
});

test("questionnaire : la dernière tentative complète compte, pas la meilleure ni les reprises", () => {
  const r = resultatQuestionnaire(q, quest({ historique: [essai(1, 18, 18), essai(2, 13, 18), essai(3, 5, 5, true)], maitrise: { a: false, b: true, retiree: false } }));
  assert.deepEqual([r.etat, r.pourcent, r.atteint, r.bonnes], ["fait", 72, false, 13]);
  assert.deepEqual(r.essais.map((e) => [e.date, e.resultat, !!e.partiel]), [[3, "5 / 5", true], [2, "13 / 18", false], [1, "18 / 18", false]]);
  assert.deepEqual(r.aRevoir, ["Notion a"], "une question retirée n'est plus listée");
});

test("questionnaire : seuil du questionnaire, jamais arrondi vers le haut", () => {
  const d = quest({ historique: [essai(1, 179, 200)] });
  assert.deepEqual([resultatQuestionnaire(q, d).pourcent, resultatQuestionnaire(q, d).atteint], [89, false]);
  assert.equal(resultatQuestionnaire({ ...q, seuilReussite: 80 }, d).atteint, true);
});

test("questionnaire : commencé, pas soumis", () => {
  const tentative = { items: ["a", "b", "c"].map((questionId) => ({ questionId, variante: 0 })), reponses: ["1", "", " "], aRevoir: [false, false, false], position: 1, debut: 9, partielle: false };
  const r = resultatQuestionnaire(q, quest({ tentative }));
  assert.deepEqual([r.etat, r.enCours], ["commence", { debut: 9, avancement: "1 réponse sur 3" }]);
  assert.equal(resultatQuestionnaire(q, quest({ tentative: { ...tentative, fin: 10 }, historique: [essai(10, 3, 3)] })).enCours, undefined);
});

test("trace : notée sur 2, affichée en pourcentage", () => {
  const r = resultatTrace(trace({ corrigee: true, lignes: [ligne("1")], historique: [note(1, 1.4, 3), note(2, 2, 1)] }));
  assert.deepEqual([r.etat, r.pourcent, r.atteint, r.indices, r.enCours], ["fait", 100, true, 1, undefined]);
  assert.deepEqual(r.essais.map((e) => e.resultat), ["100 %", "70 %"]);
});

test("trace : vide, commencée, puis reprise après une soumission", () => {
  assert.equal(resultatTrace(null).etat, "pas-fait");
  assert.equal(resultatTrace(trace({})).etat, "pas-fait", "effacée : comme jamais commencée");
  const lignes = [ligne("1"), ligne("2")];
  assert.deepEqual(resultatTrace(trace({ lignes })).enCours, { debut: 5, avancement: "2 lignes remplies" });
  const reprise = resultatTrace(trace({ lignes, historique: [note(1, 1.4)] }));
  assert.deepEqual([reprise.etat, reprise.pourcent, !!reprise.enCours], ["fait", 70, true]);
});

test("réponses à montrer : dernière tentative seulement", () => {
  const items = ["a", "b"].map((questionId) => ({ questionId, variante: 0 }));
  const tentative = (reponses, fin) => quest({ tentative: { items, reponses, aRevoir: [false, false], position: 0, debut: 9, partielle: false, ...(fin ? { fin } : {}) }, historique: [essai(1, 1, 2)] });
  assert.equal(resultatQuestionnaire(q, tentative(["", ""], 10)).consultable, true, "soumise vide : ses oublis se voient");
  assert.equal(resultatQuestionnaire(q, tentative(["1", ""])).consultable, true);
  assert.equal(resultatQuestionnaire(q, tentative(["", " "])).consultable, false, "recommencée, rien d'écrit");
  assert.equal(resultatQuestionnaire(q, quest({ historique: [essai(1, 1, 2)] })).consultable, false, "tentative abandonnée");
  assert.equal(resultatTrace(trace({ corrigee: true, lignes: [ligne("1")], historique: [note(1, 2)] })).consultable, true);
  assert.equal(resultatTrace(trace({ historique: [note(1, 2)] })).consultable, false);
});

test("part du groupe : attend toutes les lectures, ignore les échecs", () => {
  const fait = resultatTrace(trace({ corrigee: true, historique: [note(1, 2)] }));
  const pasFait = resultatTrace(null);
  assert.equal(faitsPourcent([fait, null]), null);
  assert.equal(faitsPourcent([fait, "echec", pasFait]), 50);
  assert.equal(faitsPourcent([]), null);
});
