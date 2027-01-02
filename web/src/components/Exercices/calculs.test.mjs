/**
 * Tests des calculs purs des exercices. Lancer : « npm run test:exercices » (dans web/).
 * Node 22 exécute directement le TypeScript sans dépendance (--experimental-strip-types).
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  aReprendre,
  compter,
  compterParRencontre,
  contradiction,
  dateLisible,
  estRevise,
  iagAutoriseDe,
  lectureNotions,
  libelleExecution,
  lignesNumerotees,
  nouvelleVersionEnCorrection,
  nouvellesVersions,
  texteNouvellesVersions,
  peutComparer,
  peutVoirErreurs,
  statutDe,
  pourcentParfaits,
  remarqueVisible,
  remarquesEnAttente,
  rencontresDe,
} from "./calculs.ts";
import { normaliserExercice } from "./normaliser.ts";
import { debutDeLigne, ligneDe, sectionDe, titresDe } from "../Enseignant/regles.ts";
import { analyserTableau, courrielDe, nomFichierExport, nomPropre, validerFiche, versTableau } from "../Enseignant/etudiants.ts";
import { ecrireXlsx, lireXlsx, lireZip } from "../Enseignant/xlsx.ts";
import { cleJournal, codeDe, ecouterAnnonces, estCacheAbime, messageLisible, signalerErreur } from "../Erreurs/signalerErreur.ts";
import { dateVersMs, echeanceDestruction, estEchu, initiale, msVersDate, tousLesGroupes } from "../Enseignant/admin.ts";
import {
  comptesEtudiants,
  correspond,
  depotCourt,
  avecReperes,
  estChiffre,
  urlDepot,
  libelleSuivi,
  lignesGroupe,
  matriceRencontre,
  nomCourtExercice,
  peutModifierEvaluation,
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
  corrige: true,
  statut,
  statutLe: 0,
  retroactionLe: 0,
  lignes: [],
  iagEnAttente: false,
  notions: [],
  remarqueEtat: "aucune",
  ...extra,
});

test("peutVoirErreurs : seulement « en erreur », avec le consentement et quelque chose à montrer", () => {
  const code = { codeEtudiant: "print(1)" };
  assert.equal(peutVoirErreurs(doc("erreur", code), true), true);
  assert.equal(peutVoirErreurs(doc("erreur", code), false), false);
  assert.equal(peutVoirErreurs(doc("erreur"), true), false);
  assert.equal(peutVoirErreurs(doc("erreur", { notions: [{ id: "a", etat: "a-revoir" }] }), true), true);
  for (const s of ["parfait", "a-ameliorer"]) assert.equal(peutVoirErreurs(doc(s, code), true), false);
  assert.equal(peutVoirErreurs(undefined, true), false);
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

test("gestion des étudiants : noms, fiche, courriel", () => {
  assert.equal(nomPropre("  D'Amours-Côté  "), "D'Amours-Côté");
  assert.equal(nomPropre("Marie   Ève"), "Marie Ève");
  assert.equal(nomPropre("<b>"), null);
  assert.equal(nomPropre(""), null);
  assert.equal(nomPropre("a".repeat(61)), null);
  assert.equal(courrielDe(" 2682396 "), "2682396@cegepmontpetit.ca");
  assert.deepEqual(validerFiche({ nom: "Béland", prenom: "Camille", noEtudiant: "2493743", groupe: "1010" }, ["1010"]), {});
  assert.deepEqual(Object.keys(validerFiche({ nom: "", prenom: "C3", noEtudiant: "abc", groupe: "2020" }, ["1010"])), ["nom", "prenom", "noEtudiant", "groupe"]);
});

test("importation Excel : colonnes, ajouts, modifications, groupe fixe, erreurs par ligne", () => {
  const tableau = [
    ["Nom", "Prénom", "N° étudiant", "Groupe"],
    ["Arsenault", "Félix", "2512345", "1010"],
    ["Lemieux", "Sophie", "2561873", "1010"],
    ["Pelletier", "Zoé", "2549920", "1050"],
    ["Morin", "Thomas", "2512345", "1010"],
    ["Roy", "", "2577014", "1010"],
    [],
    ["Côté", "Léa", "12ab", "1010"],
    ["Roy", "Olivier", "2512346", "1010"],
  ];
  const existants = new Map([
    ["2561873@cegepmontpetit.ca", { nom: "Lemieux", prenom: "Sophie-Anne", groupe: "1010" }],
    ["2512346@cegepmontpetit.ca", { nom: "Roy", prenom: "Olivier", groupe: "1020" }],
  ]);
  const a = analyserTableau(tableau, ["1010", "1020"], existants);
  assert.equal(a.erreurFichier, undefined);
  assert.deepEqual(a.lignes.map((l) => [l.ligne, l.erreur ?? l.action]), [
    [2, "ajout"],
    [3, "modification"],
    [4, "Groupe non assigné à ton compte (1010, 1020)"],
    [5, "N° étudiant déjà utilisé dans le fichier (ligne 2)"],
    [6, "Prénom manquant ou invalide"],
    [8, "N° étudiant invalide (chiffres seulement)"],
    [9, "Le groupe ne peut pas être modifié (actuellement 1020)"],
  ]);
  assert.equal(a.lignes[0].prenom, "Félix");
  assert.deepEqual(a.lignes[1].avant, { nom: "Lemieux", prenom: "Sophie-Anne", groupe: "1010" });
  assert.ok(a.lignes.filter((l) => l.erreur).every((l) => l.action === "erreur"));
  // Colonnes dans un autre ordre.
  const b = analyserTableau([["groupe", "no_etudiant", "prenom", "nom"], ["1020", "2600837", "William", "Gagnon"]], ["1020"], new Map());
  assert.deepEqual(b.lignes[0], { ligne: 2, nom: "Gagnon", prenom: "William", noEtudiant: "2600837", loginGithub: "", groupe: "1020", action: "ajout", identifiant: "2600837@cegepmontpetit.ca" });
  assert.match(analyserTableau([["nom", "prenom"], ["A", "B"]], ["1010"], new Map()).erreurFichier, /no_etudiant, groupe/);
  // Aller-retour : la liste exportée, réimportée telle quelle, ne change rien (et personne n'est retiré).
  const liste = [{ nom: "Lemieux", prenom: "Sophie-Anne", noEtudiant: "2561873", groupe: "1010" }];
  assert.deepEqual(analyserTableau(versTableau(liste, false), ["1010"], existants).lignes.map((l) => l.action), ["inchange"]);
  assert.deepEqual(versTableau([{ nom: "A", prenom: "B", noEtudiant: "1", groupe: "1010", erreur: "x" }], true), [["nom", "prenom", "no_etudiant", "login_github", "groupe", "erreur"], ["A", "B", "1", "", "1010", "x"]]);
  assert.equal(nomFichierExport("1110", new Date("2026-12-19T23:30:00-05:00")), "etudiants-1110-2026-12-19.xlsx");
  assert.equal(nomFichierExport(null, new Date("2026-12-19T12:00:00-05:00")), "etudiants-tous-mes-groupes-2026-12-19.xlsx");
});

test("importation Excel : comptes de test (login_github au lieu du N°)", () => {
  const existants = new Map([
    ["test-nikola-tesla@cegepmontpetit.ca", { nom: "Tesla", prenom: "Nikola", groupe: "1020", loginGithub: "nikolateslasn1" }],
  ]);
  const tableau = [
    ["nom", "prenom", "no_etudiant", "login_github", "groupe"],
    ["Tesla", "Nicolas", "", "NikolaTeslaSN1", "1020"],
    ["Curie", "Marie", "", "mariecuriesn1", "1020"],
    ["Bohr", "Niels", "2512345", "nielsbohr", "1020"],
    ["Pas", "DeCle", "", "", "1020"],
    ["Mauvais", "Login", "", "pas valide!", "1020"],
    ["Curie", "Pierre", "", "mariecuriesn1", "1020"],
    ["Tesla", "Nikola", "", "nikolateslasn1", "1010"],
  ];
  const a = analyserTableau(tableau, ["1010", "1020"], existants);
  assert.deepEqual(a.lignes.map((l) => l.erreur ?? l.action), [
    "modification",
    "ajout",
    "ajout",
    "N° étudiant manquant (ou nom GitHub pour un compte de test)",
    "Nom GitHub invalide",
    "Nom GitHub déjà utilisé dans le fichier (ligne 3)",
    "Nom GitHub déjà utilisé dans le fichier (ligne 2)",
  ]);
  // Étudiant réel avec un nom GitHub dans le fichier : c'est un étudiant réel, et ce nom est ignoré.
  assert.deepEqual([a.lignes[2].identifiant, a.lignes[2].loginGithub], ["2512345@cegepmontpetit.ca", ""]);
  // Étudiant réel exporté avec son nom GitHub (copié à sa connexion), réimporté tel quel : inchangé, nom GitHub gardé.
  const reel = new Map([["2682396@cegepmontpetit.ca", { nom: "Lemieux", prenom: "Sophie", groupe: "1020", loginGithub: "slemieux" }]]);
  const rr = analyserTableau(versTableau([{ nom: "Lemieux", prenom: "Sophie", noEtudiant: "2682396", loginGithub: "slemieux", groupe: "1020" }], false), ["1020"], reel);
  assert.deepEqual(rr.lignes.map((l) => [l.action, l.loginGithub]), [["inchange", "slemieux"]]);
  const rm = analyserTableau([["nom", "prenom", "no_etudiant", "login_github", "groupe"], ["Lemieux", "Sophie-Anne", "2682396", "autre", "1020"]], ["1020"], reel);
  assert.deepEqual(rm.lignes.map((l) => [l.action, l.loginGithub]), [["modification", "slemieux"]]);
  assert.equal(a.lignes[0].identifiant, "test-nikola-tesla@cegepmontpetit.ca");
  assert.equal(a.lignes[0].loginGithub, "nikolateslasn1");
  assert.equal(a.lignes[1].identifiant, undefined); // nouveau compte de test : alias créé par le serveur
  // Groupe d'un compte de test existant : non modifiable non plus.
  const g = analyserTableau([tableau[0], ["Tesla", "Nikola", "", "nikolateslasn1", "1010"]], ["1010", "1020"], existants);
  assert.equal(g.lignes[0].erreur, "Le groupe ne peut pas être modifié (actuellement 1020)");
  // Aller-retour d'un compte de test exporté : inchangé.
  const r = analyserTableau(versTableau([{ nom: "Tesla", prenom: "Nikola", noEtudiant: "", loginGithub: "nikolateslasn1", groupe: "1020" }], false), ["1020"], existants);
  assert.deepEqual(r.lignes.map((l) => l.action), ["inchange"]);
  // Sans colonne login_github, l'import fonctionne comme avant (colonne facultative).
  assert.equal(analyserTableau([["nom", "prenom", "no_etudiant", "groupe"], ["A", "B", "2512345", "1020"]], ["1020"], new Map()).erreurFichier, undefined);
});

test("administration : échéance de destruction (loi 25), initiales, dates, groupes connus", () => {
  const fin = dateVersMs("2026-12-18");
  assert.equal(msVersDate(echeanceDestruction(fin)), "2027-01-18");
  assert.equal(msVersDate(echeanceDestruction(dateVersMs("2027-01-31"))), "2027-02-28"); // fin de mois
  assert.equal(msVersDate(echeanceDestruction(dateVersMs("2026-05-20"))), "2026-06-20");
  assert.equal(estEchu(fin, dateVersMs("2027-01-17")), false);
  assert.equal(estEchu(fin, dateVersMs("2027-01-18")), true);
  assert.equal(estEchu(0, Date.now()), false); // fin de session pas encore saisie
  assert.equal(initiale("Marie Tremblay", "marie.tremblay@cegepmontpetit.ca"), "M. Tremblay");
  assert.equal(initiale(undefined, "kevin.leduc@cegepmontpetit.ca"), "kevin.leduc");
  assert.equal(msVersDate(dateVersMs("2026-12-18")), "2026-12-18");
  assert.equal(dateVersMs("pas une date"), 0);
  assert.deepEqual(tousLesGroupes([{ numero: "1030" }], [{ groupes: ["1020", "1010"] }, { groupes: ["1030"] }]), ["1010", "1020", "1030"]);
});

test("erreurs : codes, messages lisibles (jamais « INTERNAL »), clé du journal, annonce", () => {
  assert.equal(codeDe({ code: "permission-denied" }), "permission-denied");
  assert.equal(codeDe({ code: "firestore/unavailable" }), "unavailable");
  assert.equal(codeDe(new TypeError("Failed to fetch")), "reseau");
  assert.equal(codeDe(new Error("x")), "inconnu");
  assert.match(messageLisible({ code: "permission-denied" }), /Accès refusé/);
  assert.match(messageLisible({ code: "functions/unavailable" }), /ne répond pas/);
  assert.match(messageLisible({ code: "failed-precondition" }), /index/);
  assert.equal(messageLisible({ code: "functions/not-found", message: "x" }), "Ces données n'existent plus (elles ont peut-être été supprimées).");
  // Message déjà rédigé par nos fonctions : gardé; « INTERNAL » : remplacé.
  assert.equal(messageLisible({ code: "functions/already-exists", message: "Ce compte GitHub est déjà un compte de test." }), "Ce compte GitHub est déjà un compte de test.");
  assert.equal(messageLisible({ code: "functions/internal", message: "INTERNAL" }), "Une erreur inattendue est survenue. Réessaie.");
  assert.equal(cleJournal("suivi.groupe", { code: "unavailable" }), "suivi.groupe|unavailable");
  // Cache Firestore abîmé (réparé tout seul) : assertion interne, IndexedDB, perte de données. Pas un refus ni le réseau.
  assert.equal(estCacheAbime(new Error("FIRESTORE (12.19.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)")), true);
  assert.equal(estCacheAbime(new Error("IndexedDbTransactionError: transaction aborted")), true);
  assert.equal(estCacheAbime({ code: "data-loss", message: "x" }), true);
  assert.equal(estCacheAbime({ code: "permission-denied", message: "Missing or insufficient permissions." }), false);
  assert.equal(estCacheAbime({ code: "unavailable", message: "Failed to get document because the client is offline." }), false);
  assert.equal(estCacheAbime(new TypeError("Failed to fetch")), false);
  // Une annonce par signalement (sauf annonce: false); la console reçoit le détail.
  const recues = [];
  const arret = ecouterAnnonces((a) => recues.push(a));
  const console0 = console.error;
  console.error = () => {};
  try {
    assert.match(signalerErreur("test.contexte", { code: "unavailable" }), /ne répond pas/);
    signalerErreur("test.contexte", { code: "unavailable" }, { annonce: false });
  } finally {
    console.error = console0;
    arret();
  }
  assert.equal(recues.length, 1);
  assert.equal(recues[0].contexte, "test.contexte");
});

test("xlsx : écrire puis relire (accents, N° gardé en texte, caractères spéciaux), réimport sans changement", async () => {
  const lignes = [
    ["nom", "prenom", "no_etudiant", "groupe"],
    ["D'Amours-Côté", "Marie-Ève", "0682396", "1010"],
    ["A & B <c>", "\"Zoé\"", "2512345", "1010"],
  ];
  const octets = ecrireXlsx("Groupe 1010", lignes);
  assert.deepEqual(await lireXlsx(octets.buffer), lignes);
  const existants = new Map([["0682396@cegepmontpetit.ca", { nom: "D'Amours-Côté", prenom: "Marie-Ève", groupe: "1010" }]]);
  const a = analyserTableau(await lireXlsx(ecrireXlsx("x", versTableau([{ nom: "D'Amours-Côté", prenom: "Marie-Ève", noEtudiant: "0682396", groupe: "1010" }], false)).buffer), ["1010"], existants);
  assert.deepEqual(a.lignes.map((l) => l.action), ["inchange"]);
});

test("xlsx : classeur compressé (comme Excel), chaînes partagées, nombres, cellules et lignes vides", async () => {
  const sheet = '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>groupe</t></is></c></row>' +
    '<row r="2"/><row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3"><v>2682396</v></c><c r="D3"><v>1010.0</v></c></row></sheetData></worksheet>';
  const partages = '<sst><si><t>nom</t></si><si><r><t>no_</t></r><r><t>etudiant</t></r></si><si><t xml:space="preserve">Béland &amp; fils</t></si></sst>';
  const deflate = async (texte) => new Uint8Array(await new Response(new Blob([new TextEncoder().encode(texte)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  // Archive ZIP « deflate » faite à la main (méthode 8), comme celles d'Excel.
  const fichiers = [["xl/worksheets/sheet1.xml", sheet], ["xl/sharedStrings.xml", partages]];
  const parties = [];
  const central = [];
  let pos = 0;
  for (const [nom, texte] of fichiers) {
    const n = new TextEncoder().encode(nom);
    const z = await deflate(texte);
    const l = new DataView(new ArrayBuffer(30));
    l.setUint32(0, 0x04034b50, true); l.setUint16(8, 8, true); l.setUint32(18, z.length, true); l.setUint16(26, n.length, true);
    parties.push(new Uint8Array(l.buffer), n, z);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(10, 8, true); c.setUint32(20, z.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    central.push(new Uint8Array(c.buffer), n);
    pos += 30 + n.length + z.length;
  }
  const taille = central.reduce((t, x) => t + x.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(10, fichiers.length, true); fin.setUint32(12, taille, true); fin.setUint32(16, pos, true);
  const zip = new Uint8Array(await new Blob([...parties, ...central, new Uint8Array(fin.buffer)]).arrayBuffer());
  assert.equal((await lireZip(zip.buffer)).size, 2);
  assert.deepEqual(await lireXlsx(zip.buffer), [["nom", "no_etudiant", "", "groupe"], [], ["Béland & fils", "2682396", "", "1010"]]);
  await assert.rejects(lireXlsx(new TextEncoder().encode("pas un zip").buffer), /pas un classeur Excel/);
});

test("règles de correction : titres, section courante, lignes", () => {
  const texte = "# Règles\n\n## Générales\n- a\n```\n# pas un titre\n```\n### r05_cible\n- b\n- c\n### r05_devine\n- d";
  const titres = titresDe(texte);
  assert.deepEqual(titres.map((t) => [t.ligne, t.niveau, t.texte]), [[1, 1, "Règles"], [3, 2, "Générales"], [8, 3, "r05_cible"], [11, 3, "r05_devine"]]);
  assert.deepEqual(sectionDe(titres, 9, 12), { debut: 8, fin: 10, titre: titres[2] });
  assert.deepEqual(sectionDe(titres, 12, 12), { debut: 11, fin: 12, titre: titres[3] });
  assert.equal(sectionDe(titresDe("texte\n# Titre"), 1, 2), null);
  assert.equal(ligneDe(texte, 0), 1);
  assert.equal(ligneDe(texte, texte.indexOf("### r05_cible")), 8);
  assert.equal(debutDeLigne(texte, 8), texte.indexOf("### r05_cible"));
  assert.equal(debutDeLigne("a\nb", 9), 3);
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

test("aReprendre : en erreur, puis à améliorer, dans l'ordre de la page; rien sans consentement", () => {
  const exos = ["a", "b", "c", "d", "e"].map((id) => ({ id, titre: id, rencontre: 2, notions: [] }));
  const etats = new Map([
    ["a", doc("a-ameliorer")],
    ["b", doc("parfait")],
    ["c", doc("erreur", { iagEnAttente: true })],
    ["d", doc("a-ameliorer")],
  ]);
  const lus = aReprendre(exos, etats).map((x) => [x.exo.id, x.statut, x.enCorrection]);
  assert.deepEqual(lus, [["c", "erreur", true], ["a", "a-ameliorer", false], ["d", "a-ameliorer", false]]);
  assert.deepEqual(aReprendre(exos, etats, false), []);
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

const etudiant = (identifiant, exercices, extra = {}) => ({ identifiant, exercices: new Map(exercices), ...extra });

test("recherche par « Nom, Prénom », sans accents", () => {
  assert.ok(correspond({ identifiant: "1@x.ca", nom: "Béland", prenom: "Camille", exercices: new Map() }, "beland, cam"));
});

test("urlDepot : lien GitHub seulement pour « org/depot »", () => {
  assert.equal(urlDepot("org/exercices-camb.dev_1"), "https://github.com/org/exercices-camb.dev_1");
  for (const d of [undefined, "", "exercices", "org/a/b", "org/a?x=1"]) assert.equal(urlDepot(d), undefined);
});

test("libelleSuivi : repère sans la clé, jamais le surnom; même numéro quel que soit l'ordre reçu", () => {
  const e = (n, plus = {}) => etudiant(`e-${String(n).padStart(32, "0")}`, [], { groupe: "1090", surnom: "Lynx", ...plus });
  const [c, test1, a, b] = avecReperes([e(3), etudiant("test-1", [], { groupe: "1090" }), e(1), e(2, { nom: "Béland", prenom: "Camille" })]);
  assert.deepEqual([a, b, c, test1].map(libelleSuivi), ["Étudiant·e 1", "Béland, Camille", "Étudiant·e 3", "Test"]);
  assert.deepEqual([a, b, c, test1].map(estChiffre), [true, false, true, true]);
  assert.equal(libelleSuivi({ identifiant: "1234567@x.ca", repere: "Étudiant·e 1" }), "1234567", "le numéro s'il est lisible");
  const dix = avecReperes(Array.from({ length: 10 }, (_, i) => e(i + 1)));
  assert.deepEqual(lignesGroupe(catalogue, dix).map((l) => l.etudiant.repere).slice(-2), ["Étudiant·e 9", "Étudiant·e 10"]);
});

test("lignesGroupe, totalGroupe et totalRencontre", () => {
  const etudiants = [
    etudiant("2@x.ca", [["r05_cible", doc("parfait")], ["r05_devine", doc("parfait")]], { surnom: "Zèbre" }),
    etudiant("1@x.ca", [["r02_a", doc("erreur", { rencontre: 2 })]], { surnom: "Aigle" }),
    etudiant("3@x.ca", []),
  ];
  const lignes = lignesGroupe(catalogue, etudiants);
  assert.deepEqual(lignes.map((l) => l.etudiant.identifiant), ["1@x.ca", "2@x.ca", "3@x.ca"]);
  assert.equal(lignes[1].global.parfait, 2);
  assert.equal(lignes[0].parRencontre[2].erreur, 1);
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
  assert.deepEqual(lignesGroupe(catalogue, etudiants, "parfaits").map((l) => l.etudiant.surnom), ["Béluga", "Castor", "Aigle"]);
  assert.ok(correspond(etudiants[0], "exercices-bel"));
  assert.ok(!correspond(etudiants[2], "bel"));
  assert.ok(correspond(etudiants[2], "  "));
  assert.equal(depotCourt("org/exercices-bel"), "exercices-bel");
  assert.equal(depotCourt(undefined), undefined);
  assert.equal(nomCourtExercice("r05_liste_aleatoire_boucle"), "liste aleatoire boucle");
  const surnoms = (tri) => matriceRencontre(catalogue, etudiants, 5, tri).lignes.map((l) => l.etudiant.surnom);
  assert.deepEqual(surnoms("parfaits"), ["Béluga", "Castor", "Aigle"]);
  const m = matriceRencontre(catalogue, etudiants, 5);
  assert.deepEqual(pourcentsParExercice(m.lignes, m.exercices.length), [33, 0, 0]);
  const c = comptesEtudiants(catalogue, etudiants);
  assert.equal(c.total, 12);
  assert.equal(c.erreur, 2);
  assert.equal(c.parfait, 1);
});

test("recherche : ni le numéro « Étudiant·e 7 », ni l'identifiant, ni le surnom", () => {
  const e = etudiant(`e-${"0a7b".repeat(8)}`, [], { repere: "Étudiant·e 7", surnom: "Lynx" });
  for (const r of ["7", "Étudiant·e 7", "0a7b", "lynx", "chiffré"]) assert.ok(!correspond(e, r), r);
  assert.ok(correspond(etudiant("1234567@x.ca", []), "34567"), "matricule");
});

// ── Statut et notions modifiés par un·e enseignant·e (écran 26) ──

const BRUT = {
  rencontre: 5,
  remis: true,
  commitSha: "aaaaaaa",
  statut: "erreur",
  statutLe: 1000,
  notions: [{ id: "while", etat: "a-revoir", justification: "…" }, { id: "initialisation", etat: "acquise" }],
  remarqueEtat: "validee",
  solutionPossible: "print(1)",
  codeEtudiant: "print(2)",
};
const modifie = (correction) => normaliserExercice({ ...BRUT, correctionEnseignant: { commitSha: "aaaaaaa", le: 5000, notions: {}, ...correction } });

test("modification : la valeur de l'enseignant·e l'emporte, celle de l'IAG est gardée", () => {
  const d = modifie({ statut: "parfait", notions: { while: "acquise" } });
  assert.equal(d.statut, "parfait");
  assert.equal(d.statutAuto, "erreur");
  assert.equal(d.statutRevise, true);
  assert.equal(d.statutLe, 5000);
  assert.equal(d.solutionPossible, "print(1)"); // la solution suit le statut de l'enseignant·e
  assert.deepEqual(d.notions[0], { id: "while", etat: "acquise", revisee: true, auto: "a-revoir" }); // sans l'ancienne justification
  assert.deepEqual(d.notions[1], { id: "initialisation", etat: "acquise" });
  assert.ok(estRevise(d));
  assert.equal(compter(catalogue, new Map([["r05_cible", d]])).parfait, 1);
});

test("modification : ignorée pour une autre version du code, ou si elle est invalide", () => {
  for (const c of [{ commitSha: "bbbbbbb", statut: "parfait" }, { statut: "excellent", notions: { while: "bof" } }]) {
    const d = modifie(c);
    assert.equal(d.statut, "erreur");
    assert.equal(d.solutionPossible, undefined);
    assert.equal(estRevise(d), false);
  }
});

test("modification : jamais montrée sans consentement", () => {
  assert.equal(statutDe(modifie({ statut: "parfait" }), false), "remis");
});

test("modification : une notion sans verdict de l'IAG peut être ajoutée, les autres restent « à venir »", () => {
  const d = normaliserExercice({ ...BRUT, notions: [], correctionEnseignant: { commitSha: "aaaaaaa", notions: { while: "acquise" } } });
  assert.deepEqual(lectureNotions(catalogue[1], d).map((x) => x.etat), ["acquise", "a-venir", "a-venir"]);
});

test("contradiction entre le statut et les notions", () => {
  const n = (...etats) => etats.map((etat, i) => ({ id: `n${i}`, label: `N${i}`, etat }));
  assert.match(contradiction("parfait", n("acquise", "a-revoir")), /la notion « N1 » est « À revoir »/);
  assert.match(contradiction("parfait", n("a-revoir", "a-revoir")), /les notions « N0 », « N1 » sont/);
  assert.match(contradiction("a-ameliorer", n("acquise", "non-demontree")), /aucune notion/);
  assert.equal(contradiction("parfait", n("acquise", "non-demontree")), null);
  assert.equal(contradiction("erreur", n("a-revoir")), null);
  assert.equal(contradiction("erreur", n("a-venir")), null);
});

test("peutModifierEvaluation : exercice corrigé et consentement seulement", () => {
  const d = normaliserExercice(BRUT);
  assert.equal(peutModifierEvaluation({ iag: true }, d), true);
  assert.equal(peutModifierEvaluation({ iag: undefined }, d), true);
  assert.equal(peutModifierEvaluation({ iag: false }, d), false);
  assert.equal(peutModifierEvaluation({ iag: null }, d), false);
  assert.equal(peutModifierEvaluation({ iag: undefined }, { ...d, codeEtudiant: undefined }), false);
  assert.equal(peutModifierEvaluation({ iag: true }, undefined), false);
});
