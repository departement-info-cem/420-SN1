import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chronologie, contenus, filtrer, ligneJournal, momentDe, nomPrediction, normaliserEvenement, solutionsParId } from "./journal.ts";
import { solutionsGuidees } from "../SolutionsGuidees/donnees.ts";

const web = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ts = (ms) => ({ toMillis: () => ms });
const solution = (id, date, rencontre = 5) => ({ type: "consultation-solution", date, details: { rencontre, solution: id } });
const prediction = (numero, date, resultat) => ({ type: "prediction", date, details: { rencontre: 9, activite: "r09-texte-predire", numero, resultat } });
const doc = (x = {}) => ({ rencontre: 5, corrige: true, statutLe: 0, retroactionLe: 100, lignes: [], iagEnAttente: false, notions: [], remarqueEtat: "aucune", statut: "parfait", ...x });
const etudiant = (exercices = {}, x = {}) => ({ identifiant: "e-1", iag: true, exercices: new Map(Object.entries(exercices)), ...x });
const SOLUTIONS = new Map(["a", "b", "c", "d"].map((id) => [`s-${id}`, { titre: id.toUpperCase(), exercice: `r05_${id}` }]));
SOLUTIONS.set("s-libre", { titre: "Libre" });

test("normaliserEvenement : les cinq types, le reste ignoré", () => {
  const date = ts(7);
  const reponse = { rencontre: 9, activite: "r09-texte-predire", numero: 2 };
  assert.deepEqual(normaliserEvenement({ type: "consultation-solution", date, details: { rencontre: 2, solution: "x" }, uid: "u" }), solution("x", 7, 2));
  assert.equal(normaliserEvenement({ type: "consultation-erreurs", date, details: { rencontre: 5, exercice: "r05_a" } }).type, "consultation-erreurs");
  assert.equal(normaliserEvenement({ type: "consultation-comparaison", date, details: { rencontre: 5, exercice: "r05_a" } }).details.exercice, "r05_a");
  assert.deepEqual(normaliserEvenement({ type: "consultation-reponse", date, details: reponse }).details, reponse);
  assert.equal(normaliserEvenement({ type: "prediction", date, details: { ...reponse, resultat: "ratee" } }).details.resultat, "ratee");
  for (const e of [null, {}, { type: "prediction", date, details: { ...reponse, resultat: "x" } }, { type: "connexion", date, details: reponse }, { type: "consultation-solution", date: null, details: { rencontre: 2, solution: "x" } }]) {
    assert.equal(normaliserEvenement(e), null);
  }
});

test("solutions du cours : chacune est liée à son exercice par son titre", () => {
  const { extraireExercices } = createRequire(import.meta.url)(path.join(web, "plugins/exercices/extraire.js"));
  const dossier = path.join(web, "docs/01-cours");
  const catalogue = fs.readdirSync(dossier).flatMap((nom) => {
    const m = /^\d+-rencontre(\d+)\.mdx?$/.exec(nom);
    return m ? extraireExercices(fs.readFileSync(path.join(dossier, nom), "utf8"), Number(m[1])) : [];
  });
  const infos = solutionsParId(solutionsGuidees, catalogue);
  // Exercice retiré du cours, solution gardée. Une autre ici : son titre ne correspond plus à celui de l'exercice.
  assert.deepEqual([...infos].filter(([, s]) => !s.exercice).map(([id]) => id), ["r09-graphique-courbe-simple"]);
  assert.equal(infos.get("r02-question-de-gravite").exercice, "r02_question_de_gravite");
});

test("momentDe : jamais « avant » sans preuve", () => {
  const ex = new Map([["r05_a", doc({ premierDepotLe: 50 })], ["r05_b", doc()]]);
  assert.equal(momentDe(49, "r05_a", ex), "avant");
  assert.equal(momentDe(50, "r05_a", ex), "apres");
  assert.equal(momentDe(10, "r05_b", ex), "inconnu", "date de première remise non notée");
  assert.equal(momentDe(10, "r05_c", ex), "avant", "jamais remis");
  assert.equal(momentDe(10, undefined, ex), "inconnu");
});

test("ligneJournal : chaque solution compte une fois, selon sa première ouverture", () => {
  const e = etudiant({ r05_a: doc({ premierDepotLe: 50 }) });
  const l = ligneJournal(e, [solution("s-a", 80), solution("s-a", 20), solution("s-libre", 5)], SOLUTIONS);
  assert.deepEqual([l.avant, l.apres, l.inconnu, l.aVoir], [1, 0, 1, false]);
  assert.equal(ligneJournal(e, ["b", "c", "d"].map((x) => solution(`s-${x}`, 5)), SOLUTIONS).aVoir, true);
});

test("ligneJournal : rétroactions ouvertes depuis la dernière correction, avec consentement seulement", () => {
  const exercices = { r05_a: doc(), r05_b: doc({ statut: "erreur" }), r05_c: doc({ statut: undefined }), r02_z: doc({ rencontre: 2 }) };
  const ouvrir = (type, exercice, date) => ({ type, date, details: { rencontre: 5, exercice } });
  const journal = [ouvrir("consultation-comparaison", "r05_a", 99), ouvrir("consultation-erreurs", "r05_b", 100)];
  const l = ligneJournal(etudiant(exercices), journal, SOLUTIONS, 5);
  assert.deepEqual([l.lues, l.retroactions], [1, 2]);
  assert.equal(ligneJournal(etudiant(exercices), journal, SOLUTIONS).retroactions, 3);
  assert.equal(ligneJournal(etudiant(exercices, { iag: false }), journal, SOLUTIONS).retroactions, 0);
});

test("prédictions : la dernière réponse l'emporte", () => {
  const journal = [prediction(1, 9, "reussie"), prediction(1, 3, "ratee"), prediction(2, 4, "ratee")];
  const l = ligneJournal(etudiant(), journal, SOLUTIONS);
  assert.deepEqual([l.reussies, l.predictions], [1, 2]);
  assert.deepEqual(contenus([{ etudiant: etudiant(), journal }], SOLUTIONS).predictions.map((p) => [p.numero, p.ratees, p.avis, p.personnes]), [[2, 1, 1, 1]]);
});

test("contenus : une personne compte une fois; les plus ouvertes d'abord", () => {
  const journaux = [
    { etudiant: etudiant({ r05_a: doc({ premierDepotLe: 1 }) }), journal: [solution("s-a", 5), solution("s-a", 6)] },
    { etudiant: etudiant(), journal: [solution("s-b", 5), solution("s-a", 6)] },
  ];
  assert.deepEqual(contenus(journaux, SOLUTIONS).solutions.map((s) => [s.titre, s.personnes, s.avant]), [["A", 2, 1], ["B", 1, 1]]);
});

test("chronologie : du plus récent au plus ancien, avec les premières remises, par rencontre", () => {
  const journal = [solution("s-a", 20), prediction(3, 90, "ratee")];
  const ex = new Map([["r05_a", doc({ premierDepotLe: 50 })]]);
  const etapes = chronologie(journal, ex, SOLUTIONS, [{ id: "r05_a", rencontre: 5, titre: "Exercice A" }]);
  assert.deepEqual(etapes.map((e) => e.genre), ["prediction", "depot", "consultation-solution"]);
  assert.equal(etapes[1].texte, "Première remise : Exercice A");
  assert.equal(etapes[2].moment, "avant");
  assert.equal(new Set(etapes.map((e) => e.cle)).size, 3);
  assert.equal(chronologie(journal, ex, SOLUTIONS, [], 5).length, 2);
  assert.equal(filtrer(journal, 9).length, 1);
  assert.equal(nomPrediction({ activite: "r09-texte-predire", numero: 3 }), "R9 · texte, question 3");
});
