import test from "node:test";
import assert from "node:assert/strict";
import {
  delai, derniereRetroaction, etapeQuestionnaire, etapesDevoirs, etapeTrace, etatsExercices, joursEntre, prochainesDates, prochainesSeances, rencontreChoisie, rencontresPassees,
  remisesAVenir, rencontresUtiles, seancesDe, titreAFaire,
} from "./accueil.ts";
import { formaterDateCourte, formaterDateLongue } from "../MonGroupe/monGroupe.ts";
import { premierDuMois } from "../../utils/premierDuMois.ts";

const entrees = [
  { id: "cours/rencontre1" }, { id: "autre" }, { id: "cours/rencontre2" }, { id: "cours/rencontre6", className: "remise-tp1" }, { id: "cours/rencontre8", className: "examen" },
];
const dates = { "cours/rencontre1": "2026-08-27", "cours/rencontre2": "2026-09-03", "cours/rencontre6": "2026-10-01", "cours/rencontre8": "2026-10-22" };
const seances = seancesDe(entrees, dates);
const doc = (plus = {}) => ({ rencontre: 2, corrige: true, statutLe: 0, retroactionLe: 0, lignes: [], iagEnAttente: false, notions: [], remarqueEtat: "aucune", ...plus });

test("séances : numéro, type et date; les autres pages sont ignorées", () => {
  assert.deepEqual(seances.map((s) => [s.rencontre, s.type, s.date]), [[1, "cours", "2026-08-27"], [2, "cours", "2026-09-03"], [6, "tp", "2026-10-01"], [8, "examen", "2026-10-22"]]);
  // Le TP1 se remet 6 jours après la rencontre 6 (énoncé du TP1).
  assert.deepEqual(seances[2].remise, { nom: "TP1", lien: "/tp/tp1", date: "2026-10-07" });
  assert.equal(seancesDe(entrees)[2].remise.date, undefined);
});

test("prochaines séances : aujourd'hui compte, le passé non", () => {
  assert.deepEqual(prochainesSeances(seances, "2026-09-03").map((s) => s.rencontre), [2, 6, 8]);
  assert.deepEqual(prochainesSeances(seances, "2026-12-25"), []);
});

test("prochaines dates : rencontres et remises mêlées; remises d'ici une date", () => {
  const p = prochainesDates(seances, "2026-09-03", (r) => r === 2);
  assert.deepEqual(p.map((e) => [e.titre, e.date, e.detail]), [
    ["Rencontre 2", "2026-09-03", "Contrôle noté au début"], ["Rencontre 6", "2026-10-01", "TP1"], ["Remise : TP1", "2026-10-07", "Avant minuit"], ["Examen intra", "2026-10-22", "Rencontre 8"],
  ]);
  assert.deepEqual(remisesAVenir(seances, "2026-10-02", "2026-10-07").map((r) => r.nom), ["TP1"]);
  assert.deepEqual(remisesAVenir(seances, "2026-10-08"), []);
});

test("délais et titres", () => {
  assert.equal(joursEntre("2026-10-31", "2026-11-02"), 2);
  assert.deepEqual(["2026-09-22", "2026-09-23", "2026-09-24"].map((d) => delai(d, "2026-09-22")), ["aujourd'hui", "demain", "dans 2 jours"]);
  assert.equal(titreAFaire("2026-09-24", 5, "2026-09-24"), "À faire avant le cours d'aujourd'hui");
  assert.equal(titreAFaire("2026-09-24", 5, "2026-09-23"), "À faire avant demain");
  assert.equal(titreAFaire("2026-09-24", 5, "2026-09-22"), "À faire avant jeudi");
  // Même jour la semaine suivante : « jeudi » serait ambigu.
  assert.equal(titreAFaire("2026-09-24", 5, "2026-09-17"), "À faire avant le jeudi 24 septembre");
  assert.equal(titreAFaire(undefined, 5, "2026-09-17"), "À faire pour la rencontre 5");
});

const q = { id: "r05", titre: "", questions: [{ id: "a", notion: "A", justification: "", variantes: [{ reponse: "1", explication: "" }] }] };
const histo = (bonnes, total, partielle = false) => ({ date: 0, bonnes, total, dureeMs: 0, partielle });
const quest = (s) => etapeQuestionnaire(q, s && JSON.stringify({ version: 1, tentative: null, historique: [], vues: {}, maitrise: {}, ...s }), 5, "/x");

test("questionnaire : jamais fait, sous le seuil, réussi, en cours", () => {
  assert.deepEqual([quest(null).fait, quest(null).action, quest(null).detail], [false, "Commencer", "Pas commencé"]);
  const rate = quest({ historique: [histo(10, 10), histo(6, 10)] });
  assert.deepEqual([rate.fait, rate.action, rate.detail], [false, "Refaire", "Dernière tentative complète : 6 bonnes réponses sur 10"]);
  assert.equal(quest({ historique: [histo(9, 10)] }).fait, true);
  // Un entraînement ciblé réussi ne vaut pas le questionnaire complet.
  assert.equal(quest({ historique: [histo(2, 2, true)] }).fait, false);
  const cours = quest({ tentative: { items: [{ questionId: "a", variante: 0 }], reponses: [""], aRevoir: [], position: 0, debut: 0, partielle: false } });
  assert.deepEqual([cours.action, cours.detail], ["Continuer", "Tentative en cours : 0 réponse sur 1"]);
  assert.equal(etapeQuestionnaire(q, "illisible", 5, "/x").action, "Commencer");
});

test("trace : pas commencée, commencée, validée", () => {
  const t = { id: "t", titre: "Exercice - Trace while" };
  const ligne = { ligne: "1", contexte: "", valeurs: {}, affichage: "" };
  const s = (plus) => JSON.stringify({ version: 2, portees: [], lignes: [ligne], recopier: true, corrigee: false, indices: [], historique: [], debut: 0, ...plus });
  assert.deepEqual([etapeTrace(t, null, "/x").titre, etapeTrace(t, null, "/x").action], ["Trace while", "Commencer"]);
  assert.equal(etapeTrace(t, s(), "/x").detail, "Commencée : 1 ligne remplie");
  const faite = etapeTrace(t, s({ corrigee: true, historique: [{ date: 0, total: 1.6, pointsLigne: 1, pointsReste: 0.6, indices: 0 }] }), "/x");
  assert.deepEqual([faite.fait, faite.action, faite.detail], [true, "Revoir", "Dernier résultat : 1,6 sur 2"]);
});

test("rencontres lues : commencées, prochaine et déjà travaillées; toutes sans calendrier", () => {
  const vide = new Map();
  assert.deepEqual(rencontresUtiles(seances, vide, "2026-08-28"), [1, 2]);
  assert.deepEqual(rencontresUtiles(seances, new Map([["x", doc({ rencontre: 8 })]]), "2026-08-28"), [1, 2, 8]);
  assert.deepEqual(rencontresUtiles(seancesDe(entrees), vide, "2026-08-28"), [1, 2, 6, 8]);
});

test("rencontres passées et rencontre ouverte au départ", () => {
  assert.deepEqual(rencontresPassees(seances, new Map(), "2026-09-03"), [1]);
  assert.deepEqual(rencontresPassees(seancesDe(entrees), new Map([["x", doc()]]), "2026-09-03"), [1, 2]);
  assert.equal(rencontreChoisie([1, 2, 6], [1, 2, 8]), 2);
  assert.equal(rencontreChoisie([], [2, 8]), 2);
  assert.equal(rencontreChoisie([], []), undefined);
});

const catalogue = ["a", "b", "c", "d"].map((id) => ({ id, rencontre: 2, titre: id, notions: [] }));
const docs = new Map([["a", doc({ statut: "parfait" })], ["b", doc({ statut: "a-ameliorer", remarqueEtat: "validee", remarque: "B", retroactionLe: 1 })], ["c", doc({ statut: "erreur", remarqueEtat: "validee", remarque: "C", retroactionLe: 2 })]]);

test("exercices d'une rencontre : dans l'ordre de la page, peu importe leur état", () => {
  assert.deepEqual(etatsExercices(catalogue, docs, true).map((r) => [r.exo.id, r.statut, r.restant]), [
    ["a", "parfait", false], ["b", "a-ameliorer", true], ["c", "erreur", true], ["d", "non-commence", true],
  ]);
  assert.deepEqual(etatsExercices(catalogue, docs, false).map((r) => [r.exo.id, r.statut, r.restant]), [
    ["a", "remis", false], ["b", "remis", false], ["c", "remis", false], ["d", "non-commence", true],
  ]);
});

test("dates : « 1er » pour le premier du mois seulement", () => {
  assert.equal(formaterDateLongue("2027-02-01"), "lundi 1er février");
  assert.equal(formaterDateCourte("2027-04-01"), "jeu. 1er avr.");
  assert.deepEqual([formaterDateLongue("2027-02-11"), formaterDateLongue("2027-03-31")], ["jeudi 11 février", "mercredi 31 mars"]);
  assert.equal(premierDuMois("1 mars 2027 à 1 h 05"), "1er mars 2027 à 1 h 05");
});

test("rétroaction : la plus récente, validée, et jamais sans consentement", () => {
  assert.equal(derniereRetroaction(catalogue, docs, { retroactionIag: true }).remarque, "C");
  for (const c of [{ retroactionIag: false }, null, undefined]) assert.equal(derniereRetroaction(catalogue, docs, c), null);
  assert.equal(derniereRetroaction(catalogue, new Map([["a", doc({ remarqueEtat: "en-attente", remarque: "non" })]]), { retroactionIag: true }), null);
});

test("devoirs à la maison : GitHub toujours fait et PyCharm à cocher à la rencontre 1; exercice du catalogue remis; aucun ailleurs", () => {
  const r1 = etapesDevoirs(1, new Map(), new Set());
  assert.deepEqual(r1.map((e) => [e.titre, e.fait, e.vers]), [
    ["Préparer ton compte GitHub et te connecter au site", true, "/cours/rencontre1?onglet=Activités"], ["Installer PyCharm", false, "/recettes/installer-pyCharm"],
  ]);
  assert.deepEqual(etapesDevoirs(1, new Map(), new Set([r1[1].cle])).map((e) => e.fait), [true, true]);
  assert.equal(etapesDevoirs(9, new Map(), new Set(["devoirs/9-1"]))[0].fait, false); // pas une case à cocher
  const remis = etapesDevoirs(9, new Map([["r09_virus_liste_simple", doc({ rencontre: 9 })]]), new Set())[0];
  assert.deepEqual([remis.fait, remis.detail], [true, "Remis"]);
  assert.deepEqual(etapesDevoirs(2, new Map(), new Set()), []);
});
