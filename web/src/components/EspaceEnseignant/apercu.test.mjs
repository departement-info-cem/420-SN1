import assert from "node:assert/strict";
import { test } from "node:test";
import { aValider, avancement, comparer, enumerer, etudiantsAVoir, exerciceEnErreur, rencontreCommune, situationsDe } from "./apercu.ts";

const JOUR = 86_400_000;
const MAINTENANT = Date.UTC(2026, 8, 22, 16);
const entree = (n, dates) => ({ id: `cours/rencontre${n}`, customProps: { calendrier: { Kevin: Object.entries(dates).map(([g, d]) => ({ [g]: d })) } } });
const ENTREES = [
  entree(3, { 1090: "2026-09-10", 1110: "2026-09-14" }),
  entree(4, { 1090: "2026-09-17", 1110: "2026-09-28" }),
  entree(5, { 1090: "2026-09-24", 1110: "2026-10-05" }),
  entree(6, { 1090: "2026-10-01", 1110: "2026-10-12" }),
];
const doc = (rencontre, statut, plus = {}) => ({ rencontre, corrige: true, statut, statutLe: 0, retroactionLe: MAINTENANT - JOUR, lignes: [], iagEnAttente: false, notions: [], remarqueEtat: "aucune", ...plus });
const etudiant = (identifiant, exercices = {}, plus = {}) => ({ identifiant, uid: `u-${identifiant}`, iag: true, exercices: new Map(Object.entries(exercices)), ...plus });
const exo = (id, rencontre) => ({ id, rencontre, titre: id, notions: [] });
const CATALOGUE = [exo("a", 4), exo("b", 4), exo("c", 4), exo("d", 3)];
const situer = (groupes, etudiants = {}, jour = "2026-09-22") => situationsDe(ENTREES, groupes, (g) => etudiants[g] ?? [], [3, 4, 5], jour);

test("situationsDe : prochain cours d'abord, et dernière rencontre donnée qui a des notions", () => {
  const s = situer(["1110", "1090"]);
  assert.deepEqual(s.map((x) => [x.groupe, x.prochaine.rencontre, x.prochaine.date, x.precedente]), [["1090", 5, "2026-09-24", 4], ["1110", 4, "2026-09-28", 3]]);
  assert.equal(situer(["1090"], {}, "2026-09-24")[0].prochaine.rencontre, 5, "le jour du cours, c'est encore le prochain");
  const fini = situer(["1090"], {}, "2026-12-20")[0];
  assert.deepEqual([fini.prochaine, fini.precedente], [undefined, 5], "la rencontre 6 n'a pas de notions");
});

test("situationsDe : groupe sans calendrier, d'après les remises (comptes de test ignorés)", () => {
  const e = { 9999: [etudiant("x", { d: doc(3, "parfait") }), etudiant("test-1", { z: doc(5, "parfait") })] };
  const [s] = situer(["9999"], e);
  assert.deepEqual([s.prochaine.rencontre, s.prochaine.date, s.precedente], [4, undefined, 3]);
});

test("rencontreCommune : la moins avancée; rien pour un seul groupe ou un groupe qui n'a pas commencé", () => {
  assert.equal(rencontreCommune(situer(["1090", "1110"])), 3);
  assert.equal(rencontreCommune(situer(["1090"])), undefined);
  assert.equal(rencontreCommune(situer(["1090", "9999"])), undefined);
});

test("avancement : faits et réussis; une personne jamais connectée ne compte pas comme faite", () => {
  const gens = [etudiant("a"), etudiant("b"), etudiant("c"), etudiant("d", {}, { uid: undefined })];
  assert.deepEqual(avancement(gens, new Map([["u-a/5", 90], ["u-b/5", 60], ["u-c/4", 100]]), 5, 90), { faits: 2, reussis: 1 });
});

test("exerciceEnErreur : jamais de statut IAG sans consentement", () => {
  const e = { a: doc(4, "erreur"), b: doc(4, "erreur") };
  const gens = [etudiant("x", e), etudiant("y", { b: doc(4, "erreur") }), etudiant("z", { a: doc(4, "erreur") }, { iag: false }), etudiant("w", { a: doc(4, "erreur") }, { iag: null })];
  assert.deepEqual([exerciceEnErreur(gens, CATALOGUE, 4).exo.id, exerciceEnErreur(gens, CATALOGUE, 4).n], ["b", 2]);
  assert.equal(exerciceEnErreur(gens, CATALOGUE, 3), null);
});

test("etudiantsAVoir : causes, ordre et cas à ne pas signaler", () => {
  const ligne = (e, aRevoir) => ({ etudiant: e, cellules: [], aRevoir });
  const vieux = { retroactionLe: MAINTENANT - 12 * JOUR };
  const r = etudiantsAVoir(
    [
      ligne(etudiant("correct", { a: doc(4, "parfait") }), 2),
      ligne(etudiant("notions", { a: doc(4, "parfait") }), 5),
      ligne(etudiant("erreurs", { a: doc(4, "erreur"), b: doc(4, "erreur"), c: doc(4, "erreur") }), 3),
      ligne(etudiant("parti", { d: doc(3, "parfait", vieux) }), 0),
      ligne(etudiant("rien"), 0),
      ligne(etudiant("attente", { d: doc(3, "parfait", vieux), a: doc(4, undefined, { iagEnAttente: true, retroactionLe: 0 }) }), 0),
      ligne(etudiant("sansdate", { d: doc(3, "parfait", { retroactionLe: 0 }) }), 0),
      ligne(etudiant("jamais", {}, { uid: undefined }), 0),
    ],
    CATALOGUE,
    4,
    MAINTENANT,
  );
  assert.deepEqual(r.map((x) => [x.etudiant.identifiant, x.causes.join(", ")]), [
    ["erreurs", "3 notions à revoir, 3 exercices en erreur"],
    ["notions", "5 notions à revoir"],
    ["parti", "Aucune remise depuis 12 jours"],
    ["rien", "Aucun exercice remis"],
  ]);
});

test("aValider : seulement les remarques en attente, et la plus ancienne date connue", () => {
  const item = (etat, retroactionLe) => ({ etat, doc: { retroactionLe } });
  assert.deepEqual(aValider([item("en-attente", 50), item("en-attente", 0), item("en-attente", 30), item("validee", 10)]), { n: 3, plusAncienne: 30 });
  assert.deepEqual(aValider([]), { n: 0, plusAncienne: 0 });
});

test("comparer : notions les plus difficiles d'abord, sans celles qui n'ont aucun résultat", () => {
  const c = (id, pourcent) => ({ colonne: { id, nom: id }, pourcent });
  const r = comparer([[c("x", 10), c("y", 40), c("z", null)], [c("y", 60), c("x", null), c("z", null)]], 6);
  assert.deepEqual(r, [{ id: "y", nom: "y", pourcents: [40, 60] }, { id: "x", nom: "x", pourcents: [10, null] }]);
  assert.deepEqual(comparer([], 6), []);
});

test("enumerer", () => assert.deepEqual([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(enumerer), ["", "a", "a et b", "a, b et c"]));
