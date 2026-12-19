/**
 * Tests des calculs purs des exercices. Lancer : « npm run test:exercices » (dans web/).
 * Node 22 exécute directement le TypeScript sans dépendance (--experimental-strip-types).
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  compter,
  compterParRencontre,
  dateLisible,
  iagAutoriseDe,
  lectureNotions,
  libelleExecution,
  lignesNumerotees,
  nouvelleVersionEnCorrection,
  nouvellesVersions,
  texteNouvellesVersions,
  peutComparer,
  statutDe,
  pourcentParfaits,
  remarqueVisible,
  remarquesEnAttente,
  rencontresDe,
} from "./calculs.ts";
import { normaliserExercice } from "./normaliser.ts";
import {
  comptesEtudiants,
  correspond,
  depotCourt,
  identifiant,
  libelleEtudiant,
  lignesGroupe,
  matriceRencontre,
  nomCourtExercice,
  pourcentsParExercice,
  totalGroupe,
  totalRencontre,
} from "./groupe.ts";

const catalogue = [
  { id: "r02_a", rencontre: 2, titre: "A", notions: [{ id: "f-strings", label: "f-strings" }] },
  {
    id: "r05_cible",
    rencontre: 5,
    titre: "Cible",
    notions: [
      { id: "while", label: "while" },
      { id: "condition-d-arret", label: "condition d'arrêt" },
      { id: "initialisation", label: "initialisation" },
    ],
  },
  { id: "r05_devine", rencontre: 5, titre: "Devine", notions: [{ id: "input", label: "input()" }] },
  { id: "r05_stats", rencontre: 5, titre: "Statistiques", notions: [] },
];

const doc = (statut, extra = {}) => ({
  rencontre: 5,
  statut,
  statutLe: 0,
  retroactionLe: 0,
  lignes: [],
  iagEnAttente: false,
  notions: [],
  remarqueEtat: "aucune",
  ...extra,
});

test("peutComparer : seulement « parfait » et « à améliorer », avec un code à comparer", () => {
  const code = { codeEtudiant: "x = 1", solutionPossible: "y = 2" };
  assert.equal(peutComparer(doc("parfait", code)), true);
  assert.equal(peutComparer(doc("a-ameliorer", code)), true);
  assert.equal(peutComparer(doc("erreur", code)), false);
  assert.equal(peutComparer(doc("parfait")), false);
  assert.equal(peutComparer(undefined), false);
});

test("lignesNumerotees : numéros, fin de fichier et lignes signalées", () => {
  const l = lignesNumerotees("a = 1\r\nb = 2\nprint(a)\n\n", [
    { ligne: 2, type: "amelioration", source: "iag" },
    { ligne: 2, type: "erreur", source: "execution" },
  ]);
  assert.deepEqual(l.map((x) => x.numero), [1, 2, 3]);
  assert.equal(l[0].texte, "a = 1");
  assert.deepEqual(l[1].types, ["amelioration", "erreur"]);
  assert.deepEqual(l[2].types, []);
});

test("dateLisible : date en français, null si inconnue", () => {
  assert.equal(dateLisible(0), null);
  assert.match(dateLisible(Date.UTC(2026, 9, 14, 14, 42)), /14 octobre 2026.*10 h 42/);
});

test("compter : un exercice sans document est non commencé", () => {
  const exercices = new Map([
    ["r02_a", doc("parfait", { rencontre: 2 })],
    ["r05_cible", doc("a-ameliorer")],
    ["r05_devine", doc("erreur")],
  ]);
  assert.deepEqual(compter(catalogue, exercices), { parfait: 1, "a-ameliorer": 1, erreur: 1, "en-correction": 0, remis: 0, "non-commence": 1, total: 4 });
});

test("compter : sans aucun document, tout est non commencé", () => {
  assert.deepEqual(compter(catalogue, new Map()), { parfait: 0, "a-ameliorer": 0, erreur: 0, "en-correction": 0, remis: 0, "non-commence": 4, total: 4 });
});

test("compter : un document d'un exercice absent du catalogue est ignoré", () => {
  const c = compter(catalogue, new Map([["r99_inconnu", doc("parfait")]]));
  assert.equal(c.parfait, 0);
  assert.equal(c.total, 4);
});

test("rencontresDe et compterParRencontre", () => {
  assert.deepEqual(rencontresDe(catalogue), [2, 5]);
  const exercices = new Map([["r05_cible", doc("parfait")]]);
  const parRencontre = compterParRencontre(catalogue, exercices);
  assert.equal(parRencontre[5].parfait, 1);
  assert.equal(parRencontre[5].total, 3);
  assert.equal(parRencontre[2]["non-commence"], 1);
});

test("pourcentParfaits : arrondi, et 0 sans exercice", () => {
  assert.equal(pourcentParfaits({ parfait: 1, "a-ameliorer": 0, erreur: 0, "non-commence": 2, total: 3 }), 33);
  assert.equal(pourcentParfaits({ parfait: 2, "a-ameliorer": 0, erreur: 0, "non-commence": 1, total: 3 }), 67);
  assert.equal(pourcentParfaits({ parfait: 0, "a-ameliorer": 0, erreur: 0, "non-commence": 0, total: 0 }), 0);
});

test("lectureNotions : sans document, toutes les notions sont à venir", () => {
  const lecture = lectureNotions(catalogue[1], undefined);
  assert.deepEqual(lecture.map((n) => n.etat), ["a-venir", "a-venir", "a-venir"]);
});

test("lectureNotions : document sans verdict, les notions sont à venir (pas des échecs)", () => {
  const lecture = lectureNotions(catalogue[1], doc("a-ameliorer"));
  assert.deepEqual(lecture.map((n) => n.etat), ["a-venir", "a-venir", "a-venir"]);
});

test("lectureNotions : verdicts, et notion absente des verdicts = non démontrée", () => {
  const d = doc("a-ameliorer", {
    notions: [
      { id: "while", etat: "acquise" },
      { id: "condition-d-arret", etat: "a-revoir", justification: "Le test est dans un break." },
    ],
  });
  const lecture = lectureNotions(catalogue[1], d);
  assert.deepEqual(lecture.map((n) => n.etat), ["acquise", "a-revoir", "non-demontree"]);
  assert.equal(lecture[1].justification, "Le test est dans un break.");
});

test("lectureNotions : un verdict d'une notion hors catalogue est ignoré", () => {
  const d = doc("parfait", { notions: [{ id: "while", etat: "acquise" }, { id: "inconnue", etat: "a-revoir" }] });
  assert.equal(lectureNotions(catalogue[1], d).length, 3);
});

test("remarqueVisible : seulement une fois validée", () => {
  assert.equal(remarqueVisible(doc("a-ameliorer", { remarqueEtat: "validee", remarque: "Bravo." })), "Bravo.");
  assert.equal(remarqueVisible(doc("a-ameliorer", { remarqueEtat: "en-attente", remarque: "Brouillon" })), null);
  assert.equal(remarqueVisible(doc("a-ameliorer", { remarqueEtat: "validee" })), null);
  assert.equal(remarqueVisible(undefined), null);
});

test("remarquesEnAttente", () => {
  const exercices = new Map([
    ["a", doc("erreur", { remarqueEtat: "en-attente" })],
    ["b", doc("parfait")],
    ["c", doc("a-ameliorer", { remarqueEtat: "en-attente" })],
  ]);
  assert.equal(remarquesEnAttente(exercices), 2);
});

test("normaliserExercice : marque « reçu » du relais → « En correction » dès le push", () => {
  const t = 1_800_000_000_000;
  const ts = (ms) => ({ toMillis: () => ms });
  // Document créé par la seule marque (premier envoi) : En correction, avec consentement seulement.
  const marque = normaliserExercice({ rencontre: 2, recuSha: "abc", recuLe: ts(t - 60_000) }, t);
  assert.ok(marque);
  assert.equal(marque.iagEnAttente, true);
  assert.equal(statutDe(marque), "en-correction");
  assert.equal(statutDe(marque, false), "remis");
  // Nouvelle version d'un exercice déjà corrigé : le statut reste, « nouvelle version en correction ».
  const nouvelle = normaliserExercice({ rencontre: 2, statut: "parfait", commitSha: "old", recuSha: "abc", recuLe: ts(t), notions: [], remarqueEtat: "aucune" }, t);
  assert.equal(statutDe(nouvelle), "parfait");
  assert.equal(nouvelleVersionEnCorrection(nouvelle), true);
  // Marque du commit déjà corrigé, marque expirée (7 jours), ou document sans marque ni statut : rien.
  assert.equal(normaliserExercice({ rencontre: 2, statut: "parfait", commitSha: "abc", recuSha: "abc", recuLe: ts(t), notions: [], remarqueEtat: "aucune" }, t).iagEnAttente, false);
  assert.equal(normaliserExercice({ rencontre: 2, recuSha: "abc", recuLe: ts(t - 8 * 24 * 3600 * 1000) }, t), null);
  assert.equal(normaliserExercice({ rencontre: 2, majLe: ts(t) }, t), null);
});

test("normaliserExercice : document conforme", () => {
  const n = normaliserExercice({
    rencontre: 5,
    statut: "a-ameliorer",
    statutLe: { toMillis: () => 1700000000000 },
    notions: [{ id: "while", etat: "acquise" }],
    remarqueEtat: "validee",
    remarque: "Essaie la condition dans le while.",
    codeEtudiant: "x = 1",
    solutionPossible: "y = 2",
  });
  assert.equal(n.statut, "a-ameliorer");
  assert.equal(n.statutLe, 1700000000000);
  assert.equal(n.remarque, "Essaie la condition dans le while.");
  assert.equal(n.codeEtudiant, "x = 1");
});

test("normaliserExercice : champs du correcteur (execution, lignes, iagEnAttente, retroactionLe)", () => {
  const n = normaliserExercice({
    rencontre: 2,
    statut: "a-ameliorer",
    retroactionLe: { toMillis: () => 1800000000000 },
    execution: { etat: "erreur", ligne: 3 },
    iagEnAttente: true,
    lignes: [
      { ligne: 7, type: "amelioration", source: "iag" },
      { ligne: 3, type: "erreur", source: "execution" },
      { ligne: 3, type: "erreur", source: "execution" },
      { ligne: 0, type: "erreur", source: "execution" },
      { ligne: 4, type: "autre", source: "iag" },
      { ligne: 5, type: "erreur", source: "inconnue" },
    ],
  });
  assert.equal(n.retroactionLe, 1800000000000);
  assert.deepEqual(n.execution, { etat: "erreur", ligne: 3 });
  assert.equal(n.iagEnAttente, true);
  assert.deepEqual(n.lignes.map((l) => l.ligne), [3, 7]);
});

test("normaliserExercice : remis sans vérification (sans consentement), exécution invalide écartée", () => {
  const remis = normaliserExercice({ rencontre: 2, remis: true });
  assert.equal(remis.statut, undefined);
  assert.equal(remis.execution, undefined);
  assert.equal(statutDe(remis), "remis");
  assert.deepEqual(normaliserExercice({ rencontre: 2, execution: { etat: "ok" } }).execution, { etat: "ok" });
  assert.equal(normaliserExercice({ rencontre: 2, execution: { etat: "genial" } }), null);
  assert.equal(normaliserExercice({ rencontre: 2 }), null);
  const ancien = normaliserExercice({ rencontre: 5, statut: "parfait", tests: { reussis: 4, total: 3 } });
  assert.equal(ancien.execution, undefined);
  assert.deepEqual(ancien.lignes, []);
  assert.equal(ancien.iagEnAttente, false);
});

test("normaliserExercice : solution possible seulement pour « parfait » et « à améliorer »", () => {
  assert.equal(normaliserExercice({ rencontre: 5, statut: "erreur", solutionPossible: "y = 2" }).solutionPossible, undefined);
  assert.equal(normaliserExercice({ rencontre: 5, execution: { etat: "ok" }, solutionPossible: "y = 2" }).solutionPossible, undefined);
  assert.equal(normaliserExercice({ rencontre: 5, statut: "parfait", solutionPossible: "y = 2" }).solutionPossible, "y = 2");
});

test("statutDe : non commencé, statut IAG, en correction, remis; consentement refusé", () => {
  assert.equal(statutDe(undefined), "non-commence");
  assert.equal(statutDe(doc("parfait")), "parfait");
  assert.equal(statutDe(doc(undefined, { iagEnAttente: true })), "en-correction");
  assert.equal(statutDe(doc(undefined, { execution: { etat: "ok" } })), "remis");
  // Consentement refusé ou retiré : un ancien statut IAG n'est plus montré.
  assert.equal(statutDe(doc("parfait"), false), "remis");
  assert.equal(statutDe(doc(undefined, { iagEnAttente: true }), false), "remis");
  assert.equal(nouvelleVersionEnCorrection(doc("parfait", { iagEnAttente: true })), true);
  assert.equal(nouvelleVersionEnCorrection(doc("parfait")), false);
  const avecNouvelle = new Map([["r05_cible", doc("parfait", { iagEnAttente: true })], ["r05_devine", doc("erreur")]]);
  assert.equal(nouvellesVersions(catalogue, avecNouvelle), 1);
  assert.equal(nouvellesVersions(catalogue, avecNouvelle, false), 0);
  assert.equal(texteNouvellesVersions(1), "1 nouvelle version en correction");
  assert.equal(texteNouvellesVersions(3), "3 nouvelles versions en correction");
  assert.equal(libelleExecution(doc(undefined, { execution: { etat: "saisie" } })), "s'exécute (attend une saisie)");
  assert.equal(libelleExecution(doc("parfait")), null);
});

test("iagAutoriseDe : seulement après une acceptation (ou pendant la lecture du choix)", () => {
  assert.equal(iagAutoriseDe({ retroactionIag: true }), true);
  assert.equal(iagAutoriseDe({ retroactionIag: false }), false);
  // Décision retirée ou jamais prise : les anciens statuts IAG ne sont plus montrés.
  assert.equal(iagAutoriseDe(null), false);
  assert.equal(iagAutoriseDe(undefined), true);
});

test("compter : remis et en correction comptés à part", () => {
  const exercices = new Map([
    ["r02_a", doc(undefined, { rencontre: 2, execution: { etat: "ok" } })],
    ["r05_cible", doc(undefined, { iagEnAttente: true })],
    ["r05_devine", doc("parfait")],
  ]);
  const c = compter(catalogue, exercices);
  assert.deepEqual([c.remis, c["en-correction"], c.parfait, c["non-commence"], c.total], [1, 1, 1, 1, 4]);
  assert.equal(compter(catalogue, exercices, false).remis, 3);
});

test("normaliserExercice : forme inattendue", () => {
  assert.equal(normaliserExercice(null), null);
  assert.equal(normaliserExercice({ rencontre: 5, statut: "genial" }), null);
  assert.equal(normaliserExercice({ rencontre: "5", statut: "parfait" }), null);
  assert.equal(normaliserExercice({ statut: "parfait" }), null);
});

test("normaliserExercice : jamais de remarque non validée, verdicts invalides écartés", () => {
  const n = normaliserExercice({
    rencontre: 5,
    statut: "erreur",
    remarqueEtat: "en-attente",
    remarque: "Brouillon d'IAG",
    notions: [{ id: "while", etat: "genial" }, { etat: "acquise" }, { id: "for", etat: "a-revoir" }],
  });
  assert.equal(n.remarque, undefined);
  assert.deepEqual(n.notions, [{ id: "for", etat: "a-revoir" }]);
});

test("normaliserExercice : états inconnus ramenés à des valeurs sûres", () => {
  const n = normaliserExercice({ rencontre: 5, statut: "parfait", remarqueEtat: "autre" });
  assert.equal(n.remarqueEtat, "aucune");
  assert.deepEqual(n.notions, []);
});

test("normaliserExercice : justifications conservées seulement si la remarque est validée", () => {
  const brut = (etat) => ({
    rencontre: 5,
    statut: "a-ameliorer",
    remarqueEtat: etat,
    notions: [{ id: "while", etat: "a-revoir", justification: "Texte de l'IAG." }],
  });
  assert.equal(normaliserExercice(brut("validee")).notions[0].justification, "Texte de l'IAG.");
  assert.equal(normaliserExercice(brut("en-attente")).notions[0].justification, undefined);
  assert.equal(normaliserExercice(brut("aucune")).notions[0].justification, undefined);
  assert.equal(normaliserExercice(brut("en-attente")).notions[0].etat, "a-revoir");
});

const etudiant = (courriel, exercices, extra = {}) => ({ courriel, exercices: new Map(exercices), ...extra });

test("identifiant et libellé d'un étudiant", () => {
  assert.equal(identifiant("1234567@cegepmontpetit.ca"), "1234567");
  assert.equal(libelleEtudiant({ courriel: "1234567@x.ca" }), "1234567");
  assert.equal(libelleEtudiant({ courriel: "1234567@x.ca", surnom: "Lynx" }), "Lynx · 1234567");
});

test("lignesGroupe, totalGroupe et totalRencontre", () => {
  const etudiants = [
    etudiant("2@x.ca", [["r05_cible", doc("parfait")], ["r05_devine", doc("parfait")]], { surnom: "Zèbre" }),
    etudiant("1@x.ca", [["r02_a", doc("erreur", { rencontre: 2 })]], { surnom: "Aigle" }),
    etudiant("3@x.ca", []),
  ];
  const lignes = lignesGroupe(catalogue, etudiants);
  assert.deepEqual(lignes.map((l) => l.etudiant.courriel), ["3@x.ca", "1@x.ca", "2@x.ca"]);
  assert.equal(lignes[2].global.parfait, 2);
  assert.equal(lignes[1].parRencontre[2].erreur, 1);
  const total = totalGroupe(lignes);
  assert.equal(total.total, 12);
  assert.equal(total.parfait, 2);
  assert.equal(total.erreur, 1);
  assert.equal(total["non-commence"], 9);
  assert.equal(totalRencontre(lignes, 5).parfait, 2);
  assert.equal(totalRencontre(lignes, 5).total, 9);
});

test("matriceRencontre : statuts et remarques en attente", () => {
  const etudiants = [etudiant("1@x.ca", [["r05_cible", doc("a-ameliorer", { remarqueEtat: "en-attente" })]])];
  const m = matriceRencontre(catalogue, etudiants, 5);
  assert.deepEqual(m.exercices.map((e) => e.id), ["r05_cible", "r05_devine", "r05_stats"]);
  assert.deepEqual(m.lignes[0].cellules.map(({ statut, enAttente }) => ({ statut, enAttente })), [
    { statut: "a-ameliorer", enAttente: true },
    { statut: "non-commence", enAttente: false },
    { statut: "non-commence", enAttente: false },
  ]);
  assert.ok(m.lignes[0].cellules[0].doc);
  assert.equal(m.lignes[0].cellules[0].nouvelleVersion, false);
  const enCours = matriceRencontre(catalogue, [etudiant("1@x.ca", [["r05_cible", doc("parfait", { iagEnAttente: true })]])], 5);
  assert.equal(enCours.lignes[0].cellules[0].statut, "parfait");
  assert.equal(enCours.lignes[0].cellules[0].nouvelleVersion, true);
  assert.equal(m.lignes[0].comptes["a-ameliorer"], 1);
  assert.equal(m.lignes[0].comptes.total, 3);
});

test("suivi : sans consentement (refus ou décision retirée), aucun statut IAG n'est montré à l'enseignant", () => {
  const exercices = [["r05_cible", doc("parfait", { remarqueEtat: "en-attente" })]];
  for (const iag of [false, null]) {
    const m = matriceRencontre(catalogue, [etudiant("1@x.ca", exercices, { iag })], 5);
    assert.deepEqual({ statut: m.lignes[0].cellules[0].statut, enAttente: m.lignes[0].cellules[0].enAttente }, { statut: "remis", enAttente: false });
    assert.equal(lignesGroupe(catalogue, [etudiant("1@x.ca", exercices, { iag })])[0].global.parfait, 0);
  }
  // Consentement non lu (undefined) ou accepté : le statut écrit par le serveur (seulement avec consentement) est montré.
  for (const iag of [undefined, true]) {
    assert.equal(matriceRencontre(catalogue, [etudiant("1@x.ca", exercices, { iag })], 5).lignes[0].cellules[0].statut, "parfait");
  }
});

test("suivi : tris, recherche, noms courts, pourcentages par exercice", () => {
  const etudiants = [
    etudiant("b@x.ca", [["r05_cible", doc("erreur")], ["r05_devine", doc("erreur")]], { surnom: "Béluga", depot: "org/exercices-bel" }),
    etudiant("a@x.ca", [["r05_cible", doc("parfait")]], { surnom: "Aigle" }),
    etudiant("c@x.ca", [], { surnom: "Castor" }),
  ];
  assert.deepEqual(lignesGroupe(catalogue, etudiants, "erreurs").map((l) => l.etudiant.surnom), ["Béluga", "Aigle", "Castor"]);
  assert.deepEqual(lignesGroupe(catalogue, etudiants, "parfaits").map((l) => l.etudiant.surnom), ["Béluga", "Castor", "Aigle"]);
  assert.ok(correspond(etudiants[0], "BELUGA"));
  assert.ok(correspond(etudiants[0], "exercices-bel"));
  assert.ok(correspond(etudiants[1], "a@x"));
  assert.ok(!correspond(etudiants[2], "bel"));
  assert.ok(correspond(etudiants[2], "  "));
  assert.equal(depotCourt("org/exercices-bel"), "exercices-bel");
  assert.equal(depotCourt(undefined), undefined);
  assert.equal(nomCourtExercice("r05_liste_aleatoire_boucle"), "liste aleatoire boucle");
  const m = matriceRencontre(catalogue, etudiants, 5);
  assert.deepEqual(pourcentsParExercice(m.lignes, m.exercices.length), [33, 0, 0]);
  const c = comptesEtudiants(catalogue, etudiants);
  assert.equal(c.total, 12);
  assert.equal(c.erreur, 2);
  assert.equal(c.parfait, 1);
});
