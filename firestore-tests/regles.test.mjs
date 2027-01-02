/**
 * Tests des règles de sécurité Firestore du site 420-SN1 (../firestore.rules), exécutés dans l'émulateur.
 * Lancer avec « npm test » (voir README.md).
 *
 * MODÈLE DE SÉCURITÉ TESTÉ
 * - Connexion GitHub seulement. La fonction de blocage (../functions/index.js) copie l'adresse du Cégep vérifiée
 *   dans le jeton de session (revendication « courriel »). Ici, on simule ce jeton : authenticatedContext(uid,
 *   { courriel }). Sans cette revendication, ou avec une adresse hors du Cégep, aucun accès.
 * - Liste d'autorisation autorisations/{courriel}, gérée par les enseignants et relue à chaque requête :
 *   étudiant { role: "etudiant", groupe }, enseignant { role: "enseignant", groupes: [...] }.
 *   Retirer une adresse de la liste coupe l'accès immédiatement.
 * - aideMemoires/{uid} (aide-mémoire personnalisé, ../web/src/components/AideMemoire) :
 *   EXIGENCE DE L'ENSEIGNANT : seuls l'étudiant et les enseignants qui ont son groupe dans leur liste « groupes »
 *   peuvent lire sa feuille. Les enseignants ne la modifient pas. Personne ne peut lister la collection.
 * - progression/{uid} et ses sous-collections questionnaires/{id} et traces/{id} (questionnaires d'auto-validation
 *   et traces interactives, ../web/src/components/Progression) : MÊME EXIGENCE que l'aide-mémoire. La fiche
 *   progression/{uid} garde le courriel de la session; les règles des exercices le relisent pour trouver le groupe.
 *   Un enseignant du groupe peut aussi lister les exercices de l'étudiant (page de consultation à venir).
 * - progression/{uid}/exercices/{id} (état des exercices de programmation, ../web/src/components/Exercices) :
 *   ÉCRIT PAR LE SERVEUR SEULEMENT (SDK Admin, qui contourne les règles; non simulé ici, on le remplace par une écriture
 *   avec les règles désactivées). EXIGENCE : l'étudiant lit les siens et peut les supprimer (loi 25), mais ne
 *   s'attribue jamais un statut; seuls les enseignants du groupe les lisent. Un enseignant retrouve le uid d'un étudiant
 *   de son groupe par une requête filtrée sur le courriel de la fiche progression/{uid}, jamais en listant tout.
 * - suiviGroupes/{groupe} (index du suivi des exercices, écrans enseignant 8 et 9) : ÉCRIT PAR LE SERVEUR SEULEMENT;
 *   lu (get) par les enseignants qui ont ce groupe dans leur liste « groupes », par personne d'autre; jamais listé.
 * - consentements/{uid} (consentement à l'IAG, ../web/src/components/Consentement) : l'étudiant le crée, le retire
 *   (retroactionIag à false) et le supprime; seuls les enseignants de son groupe le lisent.
 * - journalisation/{auto} (journal des actions, ex. consultation d'une solution guidée, ../web/src/components/SolutionsGuidees) :
 *   EXIGENCE DE L'ENSEIGNANT : l'étudiant crée ses propres événements (uid, courriel et heure fidèles); personne ne
 *   les modifie ni ne les supprime; seuls les enseignants qui ont son groupe dans leur liste « groupes » les lisent.
 * - retroactions/{auto} (composant <Feedback /> des pages, ../web/src/components/Feedback) :
 *   EXIGENCE DE L'ENSEIGNANT : seuls les étudiant·es connectés envoient une rétroaction (pas les enseignants), identifiée par l'uid et le
 *   courriel de leur session; chacun relit les siennes (jamais celles des autres); seuls les enseignants (tous)
 *   consultent l'ensemble et y ajoutent une note interne.
 * - Loi 25 : chacun peut supprimer ses propres données, même après son retrait de la liste. Exception voulue : le
 *   journal (il doit rester fidèle; sa conservation relève de l'enseignant).
 *
 * SI UN TEST ÉCHOUE après une modification de firestore.rules : vérifier d'abord la règle. Un test ne se change
 * que si l'exigence elle-même a changé (et on met alors à jour le commentaire d'intention du groupe de tests).
 *
 * TÉMOINS : assertFails réussit dès que Firestore refuse, quelle qu'en soit la cause (des règles cassées qui
 * refusent tout feraient aussi « réussir » un refus). Chaque refus de forme est donc précédé d'une écriture valide
 * qui ne diffère que par le point testé (casForme), et chaque refus d'accès a un cas « permis » sur le même
 * document (le propriétaire, ou l'enseignant du bon groupe).
 *
 * NON COUVERT ICI
 * - Le contenu des sections (références de blocs, masques, notes) : les règles n'en vérifient que la forme
 *   générale; le site le revalide à la lecture (normaliser dans web/src/components/AideMemoire/stockage.ts).
 * - La fonction de blocage (functions/index.js) : l'émulateur d'authentification n'est pas utilisé.
 * - Les profils : seulement deux cas de non-régression (lecture par un enseignant, refus entre étudiants).
 * - Le contenu des exercices (JSON dans « donnees ») : revalidé par le site à la lecture (lireSauvegarde dans
 *   correction.ts de ValidationConnaissances et de TraceInteractive).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";

// Les refus attendus produisent sinon un avertissement PERMISSION_DENIED par cas.
setLogLevel("silent");

const ici = dirname(fileURLToPath(import.meta.url));
const env = await initializeTestEnvironment({
  projectId: "demo-sn1",
  // REGLES : autre fichier de règles à tester (ex. une version modifiée exprès pour vérifier que les tests la refusent).
  firestore: { rules: readFileSync(process.env.REGLES ?? join(ici, "..", "firestore.rules"), "utf8"), host: "127.0.0.1", port: Number(process.env.PORT_FIRESTORE ?? 8080) },
});

// ── Personnes fictives ─────────────────────────────────────────────────────────
// Chaque cas repart de ces données (initialiser), pour que les cas soient indépendants.
const etudiantA = { uid: "uid-etudiant-a", identifiant: "e-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }; // groupe 1010
const etudiantB = { uid: "uid-etudiant-b", identifiant: "e-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }; // groupe 1010, sans feuille
const etudiantAutreGroupe = { uid: "uid-etudiant-c", identifiant: "e-cccccccccccccccccccccccccccccccc" }; // groupe 2020
const etudiantRetire = { uid: "uid-etudiant-x", identifiant: "e-ffffffffffffffffffffffffffffffff" }; // absent de la liste
const profGroupe1010 = { uid: "uid-prof-1010", identifiant: "prof.1010@cegepmontpetit.ca" }; // groupes [1010, 3030], administrateur
const profGroupe2020 = { uid: "uid-prof-2020", identifiant: "prof.2020@cegepmontpetit.ca" }; // groupes [2020]
const profAncienFormat = { uid: "uid-prof-ancien", identifiant: "prof.ancien@cegepmontpetit.ca" }; // groupe "1010" sans « groupes »

async function initialiser() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const t = Timestamp.now();
    const autoriser = (p, donnees) => setDoc(doc(db, "autorisations", p.identifiant), { ...donnees, ajouteLe: t });
    await autoriser(etudiantA, { role: "etudiant", groupe: "1010" });
    await autoriser(etudiantB, { role: "etudiant", groupe: "1010" });
    await autoriser(etudiantAutreGroupe, { role: "etudiant", groupe: "2020" });
    await autoriser(profGroupe1010, { role: "enseignant", groupes: ["1010", "3030"], admin: true }); // administrateur
    await autoriser(profGroupe2020, { role: "enseignant", groupes: ["2020"] });
    await autoriser(profAncienFormat, { role: "enseignant", groupe: "1010" });
    const feuille = (p) => setDoc(doc(db, "aideMemoires", p.uid), { identifiant: p.identifiant, version: 1, sections: [], modifieLe: 1, majLe: t });
    await feuille(etudiantA);
    await feuille(etudiantAutreGroupe);
    await feuille(profGroupe1010);
    await feuille(etudiantRetire); // feuille créée avant son retrait de la liste
    // Progression : fiche (courriel) + un questionnaire et une trace
    const progression = async (p) => {
      await setDoc(doc(db, "progression", p.uid), { identifiant: p.identifiant, majLe: t });
      await setDoc(doc(db, "progression", p.uid, "questionnaires", "r02"), { version: 1, donnees: "{}", modifieLe: 1, majLe: t });
      await setDoc(doc(db, "progression", p.uid, "traces", "trace-script"), { version: 1, donnees: "{}", modifieLe: 1, majLe: t });
      // Écrit par le serveur (SDK Admin) : les règles sont désactivées ici, comme pour lui.
      await setDoc(doc(db, "progression", p.uid, "exercices", "r05_cible"), {
        rencontre: 5,
        statut: "a-ameliorer",
        statutLe: t,
        notions: [
          { id: "while", etat: "acquise" },
          { id: "condition-arret", etat: "a-revoir", justification: "Le test est dans un break." },
          { id: "initialisation", etat: "non-demontree" },
        ],
        remarqueEtat: "validee",
        remarque: "Essaie de placer la condition d'arrêt dans le while.",
      });
      // Rétroaction de l'IAG en attente de validation (serveur-correction/correcteur.py).
      await setDoc(doc(db, "progression", p.uid, "brouillons", "r05_cible"), {
        commitSha: "abc123",
        remarque: "Texte non validé.",
        lignes: [{ ligne: 3, type: "amelioration", explication: "Non validé." }],
        notions: [],
        creeLe: t,
      });
    };
    await progression(etudiantA);
    await progression(etudiantAutreGroupe);
    await progression(etudiantRetire);
    // Journalisation : un événement existant pour A et pour l'étudiant du groupe 2020
    const evenement = (p, id) =>
      setDoc(doc(db, "journalisation", id), {
        type: "consultation-solution",
        uid: p.uid,
        identifiant: p.identifiant,
        date: t,
        details: { rencontre: 2, solution: "r02-question-de-gravite" },
      });
    await setDoc(doc(db, "consentements", etudiantA.uid), { identifiant: etudiantA.identifiant, version: 1, retroactionIag: true, decideLe: t, majLe: t });
    // Index du suivi des exercices (serveur-correction/correcteur.py, signaler_suivi).
    await setDoc(doc(db, "suiviGroupes", "1010"), { etudiants: { [etudiantA.uid]: { majLe: t, depot: "org/exercices-a" } }, majLe: t });
    await setDoc(doc(db, "suiviGroupes", "2020"), { etudiants: { [etudiantAutreGroupe.uid]: { majLe: t, depot: "org/exercices-c" } }, majLe: t });
    await evenement(etudiantA, "evenement-a");
    await evenement(etudiantAutreGroupe, "evenement-c");
  });
}

/**
 * Heure fournie par le client, forcément différente de request.time : avec Timestamp.now(), l'émulateur local reçoit
 * parfois la requête dans la même milliseconde, et le refus attendu devient un succès (test instable).
 */
const heureClient = () => Timestamp.fromMillis(Date.now() - 60_000);

/** Firestore vu par cette personne (jeton avec la revendication « courriel », comme après la fonction de blocage). */
const db = (p) => env.authenticatedContext(p.uid, { identifiant: p.identifiant }).firestore();
const feuilleDe = (vu, proprietaire) => doc(vu, "aideMemoires", proprietaire.uid);

/** Feuille valide, telle que le site l'enregistre (web/src/components/Compte/services.ts). */
const feuilleValide = (identifiant, changements = {}) => ({
  identifiant,
  version: 1,
  sections: [
    { id: "a-classer", theme: "a-classer", elements: [{ ref: "rencontre5/for/info-x", masques: ["t", "3.1"], note: "note", demi: false }] },
  ],
  modifieLe: Date.now(),
  majLe: serverTimestamp(),
  ...changements,
});

// ── Exécution ──────────────────────────────────────────────────────────────────
let reussis = 0;
const echecs = [];
const PERMIS = true;
const REFUSE = false;

async function cas(nom, attendu, operation) {
  await initialiser();
  try {
    await (attendu ? assertSucceeds(operation()) : assertFails(operation()));
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (erreur) {
    echecs.push(nom);
    console.log(`  ✗ ${nom} (attendu : ${attendu ? "permis" : "refusé"}) ${erreur.message?.split("\n")[0] ?? ""}`);
  }
}

/**
 * Refus d'une feuille mal formée, avec témoin : la même écriture sans la modification doit d'abord réussir.
 * `modifier` reçoit une feuille valide de l'étudiant A et la rend invalide sur un seul point.
 */
async function casForme(nom, modifier) {
  await cas(nom, REFUSE, async () => {
    const ref = feuilleDe(db(etudiantA), etudiantA);
    await assertSucceeds(setDoc(ref, feuilleValide(etudiantA.identifiant))); // témoin
    return setDoc(ref, modifier(feuilleValide(etudiantA.identifiant)));
  });
}

function groupe(titre, intention) {
  console.log(`\n${titre}\n  (${intention})`);
}

// ── aideMemoires ───────────────────────────────────────────────────────────────

groupe("Propriétaire", "l'étudiant gère sa propre feuille");
await cas("A lit sa feuille", PERMIS, () => getDoc(feuilleDe(db(etudiantA), etudiantA)));
await cas("B lit sa feuille pas encore créée (le site la crée à la première modification)", PERMIS, () =>
  getDoc(feuilleDe(db(etudiantB), etudiantB)));
await cas("A remplace sa feuille", PERMIS, () => setDoc(feuilleDe(db(etudiantA), etudiantA), feuilleValide(etudiantA.identifiant)));
await cas("B crée sa feuille", PERMIS, () => setDoc(feuilleDe(db(etudiantB), etudiantB), feuilleValide(etudiantB.identifiant)));
await cas("A supprime sa feuille", PERMIS, () => deleteDoc(feuilleDe(db(etudiantA), etudiantA)));

groupe(
  "Forme du document",
  "le courriel enregistré sert à retrouver le groupe : il doit être celui de la session; champs et bornes contrôlés",
);
await casForme("courriel d'un étudiant d'un autre groupe (s'y rattacher)", (f) => ({ ...f, identifiant: etudiantAutreGroupe.identifiant }));
await casForme("champ supplémentaire (ex. groupe)", (f) => ({ ...f, groupe: "2020" }));
await casForme("courriel manquant", ({ identifiant, ...f }) => f);
await casForme("majLe fourni par le client (doit être l'heure du serveur)", (f) => ({ ...f, majLe: heureClient() }));
await casForme("version 2", (f) => ({ ...f, version: 2 }));
await casForme("51 sections (maximum 50, comme stockage.ts)", (f) => ({ ...f, sections: Array.from({ length: 51 }, (_, i) => ({ id: `s${i}` })) }));
await cas("50 sections (borne permise)", PERMIS, () =>
  setDoc(feuilleDe(db(etudiantA), etudiantA), feuilleValide(etudiantA.identifiant, { sections: Array.from({ length: 50 }, (_, i) => ({ id: `s${i}` })) })));
await casForme("sections n'est pas une liste", (f) => ({ ...f, sections: { a: 1 } }));
await casForme("modifieLe décimal", (f) => ({ ...f, modifieLe: 1.5 }));
await cas("mise à jour partielle qui ne change que le courriel", REFUSE, async () => {
  const ref = feuilleDe(db(etudiantA), etudiantA);
  await assertSucceeds(updateDoc(ref, { modifieLe: 2, majLe: serverTimestamp() })); // témoin
  return updateDoc(ref, { identifiant: etudiantAutreGroupe.identifiant, majLe: serverTimestamp() });
});

groupe("Autres étudiants", "personne d'autre que le propriétaire et les enseignants de son groupe ne lit la feuille");
await cas("B (même groupe) lit la feuille de A", REFUSE, () => getDoc(feuilleDe(db(etudiantB), etudiantA)));
await cas("étudiant d'un autre groupe lit la feuille de A", REFUSE, () => getDoc(feuilleDe(db(etudiantAutreGroupe), etudiantA)));
await cas("B écrit dans la feuille de A", REFUSE, () => setDoc(feuilleDe(db(etudiantB), etudiantA), feuilleValide(etudiantB.identifiant)));
await cas("B écrit dans la feuille de A avec le courriel de A", REFUSE, () =>
  setDoc(feuilleDe(db(etudiantB), etudiantA), feuilleValide(etudiantA.identifiant)));
await cas("B supprime la feuille de A", REFUSE, () => deleteDoc(feuilleDe(db(etudiantB), etudiantA)));
await cas("A liste la collection", REFUSE, () => getDocs(collection(db(etudiantA), "aideMemoires")));

groupe(
  "Enseignants",
  "exigence : lecture seule, et seulement pour les groupes de sa liste « groupes »",
);
await cas("prof 1010 lit la feuille de A (groupe 1010)", PERMIS, () => getDoc(feuilleDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 lit la feuille d'un étudiant du groupe 2020", REFUSE, () => getDoc(feuilleDe(db(profGroupe1010), etudiantAutreGroupe)));
await cas("prof 2020 lit la feuille d'un étudiant du groupe 2020", PERMIS, () => getDoc(feuilleDe(db(profGroupe2020), etudiantAutreGroupe)));
await cas("prof 2020 lit la feuille de A (groupe 1010)", REFUSE, () => getDoc(feuilleDe(db(profGroupe2020), etudiantA)));
await cas("prof à l'ancien format (groupe 1010, sans « groupes ») lit A", REFUSE, () =>
  getDoc(feuilleDe(db(profAncienFormat), etudiantA)));
await cas("prof 1010 modifie la feuille de A", REFUSE, () => setDoc(feuilleDe(db(profGroupe1010), etudiantA), feuilleValide(etudiantA.identifiant)));
await cas("prof 1010 supprime la feuille de A", REFUSE, () => deleteDoc(feuilleDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 liste la collection", REFUSE, () => getDocs(collection(db(profGroupe1010), "aideMemoires")));
await cas("prof 2020 lit la feuille du prof 1010", REFUSE, () => getDoc(feuilleDe(db(profGroupe2020), profGroupe1010)));
await cas("prof 1010 lit sa propre feuille", PERMIS, () => getDoc(feuilleDe(db(profGroupe1010), profGroupe1010)));
await cas("prof 1010 lit une feuille inexistante", REFUSE, () => getDoc(doc(db(profGroupe1010), "aideMemoires", "inconnu")));

groupe("Sans session valide", "la revendication « courriel » (adresse du Cégep) et la liste d'autorisation sont exigées");
await cas("visiteur anonyme lit la feuille de A", REFUSE, () => getDoc(feuilleDe(env.unauthenticatedContext().firestore(), etudiantA)));
await cas("session de A sans revendication « courriel »", REFUSE, () =>
  getDoc(feuilleDe(env.authenticatedContext(etudiantA.uid, {}).firestore(), etudiantA)));
await cas("session de A avec une adresse hors du Cégep", REFUSE, () =>
  getDoc(feuilleDe(env.authenticatedContext(etudiantA.uid, { identifiant: "etudiant.a@gmail.com" }).firestore(), etudiantA)));
await cas("étudiant retiré de la liste lit sa feuille", REFUSE, () => getDoc(feuilleDe(db(etudiantRetire), etudiantRetire)));
await cas("étudiant retiré de la liste modifie sa feuille", REFUSE, () =>
  setDoc(feuilleDe(db(etudiantRetire), etudiantRetire), feuilleValide(etudiantRetire.identifiant)));
await cas("étudiant retiré de la liste supprime sa feuille (loi 25)", PERMIS, () => deleteDoc(feuilleDe(db(etudiantRetire), etudiantRetire)));

// ── progression (questionnaires et traces) ────────────────────────────────────

const ficheDe = (vu, proprietaire) => doc(vu, "progression", proprietaire.uid);
const exerciceDe = (vu, proprietaire, type = "questionnaires", id = "r02") =>
  doc(vu, "progression", proprietaire.uid, type, id);
const exercicesDe = (vu, proprietaire, type = "questionnaires") => collection(vu, "progression", proprietaire.uid, type);
/** Fiche et exercice valides, tels que le site les enregistre (enregistrerProgression dans services.ts). */
const ficheValide = (identifiant, changements = {}) => ({ identifiant, majLe: serverTimestamp(), ...changements });
const exerciceValide = (changements = {}) => ({
  version: 1,
  donnees: JSON.stringify({ version: 1, tentative: null, historique: [], vues: {}, maitrise: {} }),
  modifieLe: Date.now(),
  majLe: serverTimestamp(),
  ...changements,
});

/** Refus d'un exercice mal formé, avec témoin (même principe que casForme). */
async function casFormeExercice(nom, modifier, type = "questionnaires", id = "r02") {
  await cas(nom, REFUSE, async () => {
    await assertSucceeds(setDoc(exerciceDe(db(etudiantA), etudiantA, type, "temoin"), exerciceValide())); // témoin
    return setDoc(exerciceDe(db(etudiantA), etudiantA, type, id), modifier(exerciceValide()));
  });
}

groupe("Progression : propriétaire", "l'étudiant gère sa fiche, ses questionnaires et ses traces");
await cas("A lit sa fiche", PERMIS, () => getDoc(ficheDe(db(etudiantA), etudiantA)));
await cas("A lit un questionnaire", PERMIS, () => getDoc(exerciceDe(db(etudiantA), etudiantA)));
await cas("A lit une trace", PERMIS, () => getDoc(exerciceDe(db(etudiantA), etudiantA, "traces", "trace-script")));
await cas("A liste ses traces", PERMIS, () => getDocs(exercicesDe(db(etudiantA), etudiantA, "traces")));
await cas("B lit un questionnaire pas encore fait", PERMIS, () => getDoc(exerciceDe(db(etudiantB), etudiantB)));
await cas("B crée sa fiche puis un questionnaire", PERMIS, async () => {
  await assertSucceeds(setDoc(ficheDe(db(etudiantB), etudiantB), ficheValide(etudiantB.identifiant)));
  return setDoc(exerciceDe(db(etudiantB), etudiantB), exerciceValide());
});
await cas("A enregistre une trace", PERMIS, () => setDoc(exerciceDe(db(etudiantA), etudiantA, "traces", "portee-locale"), exerciceValide()));
await cas("A enregistre une tentative", PERMIS, () => setDoc(exerciceDe(db(etudiantA), etudiantA, "tentatives", "r02_vitesse_impact"), exerciceValide()));
await cas("A lit une tentative", PERMIS, () => getDoc(exerciceDe(db(etudiantA), etudiantA, "tentatives", "r02_vitesse_impact")));
await cas("A supprime un questionnaire", PERMIS, () => deleteDoc(exerciceDe(db(etudiantA), etudiantA)));
await cas("A supprime sa fiche", PERMIS, () => deleteDoc(ficheDe(db(etudiantA), etudiantA)));

groupe(
  "Progression : forme",
  "le courriel de la fiche doit être celui de la session; exercices : type, identifiant, champs et taille contrôlés",
);
await cas("fiche avec le courriel d'un étudiant d'un autre groupe (s'y rattacher)", REFUSE, async () => {
  await assertSucceeds(setDoc(ficheDe(db(etudiantA), etudiantA), ficheValide(etudiantA.identifiant))); // témoin
  return setDoc(ficheDe(db(etudiantA), etudiantA), ficheValide(etudiantAutreGroupe.identifiant));
});
await cas("fiche avec un champ supplémentaire (ex. groupe)", REFUSE, async () => {
  await assertSucceeds(setDoc(ficheDe(db(etudiantA), etudiantA), ficheValide(etudiantA.identifiant))); // témoin
  return setDoc(ficheDe(db(etudiantA), etudiantA), ficheValide(etudiantA.identifiant, { groupe: "2020" }));
});
await casFormeExercice("sous-collection inconnue (autre que questionnaires, traces et tentatives)", (e) => e, "notes", "r02");
await casFormeExercice("identifiant avec des caractères interdits", (e) => e, "questionnaires", "r02 copie!");
await casFormeExercice("donnees n'est pas une chaîne (objet)", (e) => ({ ...e, donnees: { tentative: null } }));
await casFormeExercice("donnees de plus de 100 000 caractères", (e) => ({ ...e, donnees: "x".repeat(100001) }));
await cas("donnees de 100 000 caractères (borne permise)", PERMIS, () =>
  setDoc(exerciceDe(db(etudiantA), etudiantA), exerciceValide({ donnees: "x".repeat(100000) })));
await casFormeExercice("champ supplémentaire (ex. courriel)", (e) => ({ ...e, identifiant: etudiantA.identifiant }));
await casFormeExercice("version 2", (e) => ({ ...e, version: 2 }));
await casFormeExercice("majLe fourni par le client", (e) => ({ ...e, majLe: heureClient() }));
await casFormeExercice("modifieLe décimal", (e) => ({ ...e, modifieLe: 1.5 }));

groupe("Progression : autres étudiants", "personne d'autre que le propriétaire et les enseignants de son groupe");
await cas("B (même groupe) lit la fiche de A", REFUSE, () => getDoc(ficheDe(db(etudiantB), etudiantA)));
await cas("B (même groupe) lit un questionnaire de A", REFUSE, () => getDoc(exerciceDe(db(etudiantB), etudiantA)));
await cas("B (même groupe) liste les traces de A", REFUSE, () => getDocs(exercicesDe(db(etudiantB), etudiantA, "traces")));
await cas("B (même groupe) lit une tentative de A", REFUSE, () => getDoc(exerciceDe(db(etudiantB), etudiantA, "tentatives", "r02_vitesse_impact")));
await cas("B écrit un questionnaire de A", REFUSE, () => setDoc(exerciceDe(db(etudiantB), etudiantA), exerciceValide()));
await cas("B remplace la fiche de A par son courriel", REFUSE, () => setDoc(ficheDe(db(etudiantB), etudiantA), ficheValide(etudiantB.identifiant)));
await cas("B supprime une trace de A", REFUSE, () => deleteDoc(exerciceDe(db(etudiantB), etudiantA, "traces", "trace-script")));
await cas("A liste la collection progression", REFUSE, () => getDocs(collection(db(etudiantA), "progression")));

groupe("Progression : enseignants", "exigence : lecture seule, et seulement pour les groupes de sa liste « groupes »");
await cas("prof 1010 lit la fiche de A", PERMIS, () => getDoc(ficheDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 lit un questionnaire de A", PERMIS, () => getDoc(exerciceDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 liste les traces de A", PERMIS, () => getDocs(exercicesDe(db(profGroupe1010), etudiantA, "traces")));
await cas("prof 1010 liste les tentatives de A", PERMIS, () => getDocs(exercicesDe(db(profGroupe1010), etudiantA, "tentatives")));
await cas("prof 1010 lit un questionnaire d'un étudiant du groupe 2020", REFUSE, () =>
  getDoc(exerciceDe(db(profGroupe1010), etudiantAutreGroupe)));
await cas("prof 1010 liste les questionnaires d'un étudiant du groupe 2020", REFUSE, () =>
  getDocs(exercicesDe(db(profGroupe1010), etudiantAutreGroupe)));
await cas("prof 2020 lit une trace d'un étudiant du groupe 2020", PERMIS, () =>
  getDoc(exerciceDe(db(profGroupe2020), etudiantAutreGroupe, "traces", "trace-script")));
await cas("prof à l'ancien format (groupe 1010, sans « groupes ») lit un questionnaire de A", REFUSE, () =>
  getDoc(exerciceDe(db(profAncienFormat), etudiantA)));
await cas("prof 1010 modifie un questionnaire de A", REFUSE, () => setDoc(exerciceDe(db(profGroupe1010), etudiantA), exerciceValide()));
await cas("prof 1010 supprime une trace de A", REFUSE, () => deleteDoc(exerciceDe(db(profGroupe1010), etudiantA, "traces", "trace-script")));
await cas("prof 1010 modifie une tentative de A", REFUSE, () =>
  setDoc(exerciceDe(db(profGroupe1010), etudiantA, "tentatives", "r02_vitesse_impact"), exerciceValide()));
await cas("prof 1010 liste la collection progression", REFUSE, () => getDocs(collection(db(profGroupe1010), "progression")));
await cas("prof 1010 lit un exercice de B, sans fiche", REFUSE, () => getDoc(exerciceDe(db(profGroupe1010), etudiantB)));

groupe("Progression : sans session valide", "la revendication « courriel » et la liste d'autorisation sont exigées");
await cas("visiteur anonyme lit un questionnaire de A", REFUSE, () =>
  getDoc(exerciceDe(env.unauthenticatedContext().firestore(), etudiantA)));
await cas("session de A avec une adresse hors du Cégep", REFUSE, () =>
  getDoc(exerciceDe(env.authenticatedContext(etudiantA.uid, { identifiant: "etudiant.a@gmail.com" }).firestore(), etudiantA)));
await cas("étudiant retiré de la liste lit sa trace", REFUSE, () =>
  getDoc(exerciceDe(db(etudiantRetire), etudiantRetire, "traces", "trace-script")));
await cas("étudiant retiré de la liste enregistre un questionnaire", REFUSE, () =>
  setDoc(exerciceDe(db(etudiantRetire), etudiantRetire), exerciceValide()));
await cas("étudiant retiré de la liste supprime sa trace et sa fiche (loi 25)", PERMIS, async () => {
  await assertSucceeds(deleteDoc(exerciceDe(db(etudiantRetire), etudiantRetire, "traces", "trace-script")));
  return deleteDoc(ficheDe(db(etudiantRetire), etudiantRetire));
});

// ── journalisation ─────────────────────────────────────────────────────────────

const evenementDe = (vu, id) => doc(vu, "journalisation", id);
const nouvelEvenement = (vu) => doc(collection(vu, "journalisation"));
const journalDe = (vu, p) => query(collection(vu, "journalisation"), where("identifiant", "==", p.identifiant));
/** Événement valide, tel que le site l'enregistre (journaliser dans services.ts). */
const evenementValide = (p, changements = {}) => ({
  type: "consultation-solution",
  uid: p.uid,
  identifiant: p.identifiant,
  date: serverTimestamp(),
  details: { rencontre: 3, solution: "r03-aire-d-un-rectangle" },
  ...changements,
});

/** Refus d'un événement mal formé, avec témoin (même principe que casForme). */
async function casFormeEvenement(nom, modifier) {
  await cas(nom, REFUSE, async () => {
    await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementValide(etudiantA))); // témoin
    return setDoc(nouvelEvenement(db(etudiantA)), modifier(evenementValide(etudiantA)));
  });
}

groupe("Journalisation : étudiant", "il crée et relit ses propres événements, sans pouvoir les modifier ni les supprimer");
await cas("A journalise la consultation d'une solution", PERMIS, () => setDoc(nouvelEvenement(db(etudiantA)), evenementValide(etudiantA)));
await cas("A lit un de ses événements", PERMIS, () => getDoc(evenementDe(db(etudiantA), "evenement-a")));
await cas("A liste son journal", PERMIS, () => getDocs(journalDe(db(etudiantA), etudiantA)));
await cas("A liste les nouveautés de son journal (identifiant et date)", PERMIS, () =>
  getDocs(query(journalDe(db(etudiantA), etudiantA), where("date", ">", heureClient()))));
await cas("A liste toute la collection (sans filtre)", REFUSE, () => getDocs(collection(db(etudiantA), "journalisation")));
await cas("étudiant retiré de la liste relit son journal", REFUSE, () => getDocs(journalDe(db(etudiantRetire), etudiantRetire)));
await cas("A modifie un de ses événements", REFUSE, () =>
  updateDoc(evenementDe(db(etudiantA), "evenement-a"), { details: { rencontre: 2, solution: "autre" } }));
await cas("A supprime un de ses événements", REFUSE, () => deleteDoc(evenementDe(db(etudiantA), "evenement-a")));
await cas("A remplace un de ses événements (même contenu valide)", REFUSE, () =>
  setDoc(evenementDe(db(etudiantA), "evenement-a"), evenementValide(etudiantA)));

groupe("Journalisation : forme", "uid, courriel et heure fidèles à la session; type connu; détails contrôlés");
await casFormeEvenement("au nom d'un autre étudiant (uid et courriel de B)", (e) => ({ ...e, uid: etudiantB.uid, identifiant: etudiantB.identifiant }));
await casFormeEvenement("courriel d'un autre étudiant", (e) => ({ ...e, identifiant: etudiantAutreGroupe.identifiant }));
await casFormeEvenement("date fournie par le client (doit être l'heure du serveur)", (e) => ({ ...e, date: heureClient() }));
await casFormeEvenement("type inconnu", (e) => ({ ...e, type: "connexion" }));
await casFormeEvenement("champ supplémentaire (ex. groupe)", (e) => ({ ...e, groupe: "1010" }));
await casFormeEvenement("details manquant", ({ details, ...e }) => e);
await casFormeEvenement("details avec un champ supplémentaire", (e) => ({ ...e, details: { ...e.details, duree: 3 } }));
await casFormeEvenement("rencontre hors bornes (16)", (e) => ({ ...e, details: { ...e.details, rencontre: 16 } }));
await casFormeEvenement("rencontre en texte", (e) => ({ ...e, details: { ...e.details, rencontre: "3" } }));
await casFormeEvenement("identifiant de solution avec des caractères interdits", (e) => ({ ...e, details: { ...e.details, solution: "R03 aire!" } }));
await casFormeEvenement("identifiant de solution de plus de 80 caractères", (e) => ({ ...e, details: { ...e.details, solution: "a".repeat(81) } }));

groupe("Journalisation : autres personnes", "seuls les enseignants du groupe de l'étudiant lisent son journal, en lecture seule");
await cas("prof 1010 lit un événement de A", PERMIS, () => getDoc(evenementDe(db(profGroupe1010), "evenement-a")));
await cas("prof 1010 liste le journal de A", PERMIS, () => getDocs(journalDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 lit un événement d'un étudiant du groupe 2020", REFUSE, () => getDoc(evenementDe(db(profGroupe1010), "evenement-c")));
await cas("prof 1010 liste le journal d'un étudiant du groupe 2020", REFUSE, () => getDocs(journalDe(db(profGroupe1010), etudiantAutreGroupe)));
await cas("prof 2020 lit un événement d'un étudiant du groupe 2020", PERMIS, () => getDoc(evenementDe(db(profGroupe2020), "evenement-c")));
await cas("prof 1010 liste toute la collection (sans filtre)", REFUSE, () => getDocs(collection(db(profGroupe1010), "journalisation")));
await cas("prof 1010 modifie un événement de A", REFUSE, () =>
  updateDoc(evenementDe(db(profGroupe1010), "evenement-a"), { type: "consultation-solution" }));
await cas("prof 1010 supprime un événement de A", REFUSE, () => deleteDoc(evenementDe(db(profGroupe1010), "evenement-a")));
await cas("B (même groupe) lit un événement de A", REFUSE, () => getDoc(evenementDe(db(etudiantB), "evenement-a")));
await cas("B (même groupe) liste le journal de A", REFUSE, () => getDocs(journalDe(db(etudiantB), etudiantA)));
await cas("visiteur anonyme journalise un événement", REFUSE, () =>
  setDoc(nouvelEvenement(env.unauthenticatedContext().firestore()), evenementValide(etudiantA)));
await cas("étudiant retiré de la liste journalise un événement", REFUSE, () =>
  setDoc(nouvelEvenement(db(etudiantRetire)), evenementValide(etudiantRetire)));

// ── retroactions ───────────────────────────────────────────────────────────────

const retroactionDe = (vu, id) => doc(vu, "retroactions", id);
/** Rétroaction valide, telle que le site l'enregistre (enregistrerRetroaction dans services.ts). */
const retroactionValide = (p, changements = {}) => ({
  uid: p.uid,
  identifiant: p.identifiant,
  surveyId: "Rencontre #4 - if",
  rating: 4,
  ratingLabel: "Merci !",
  comment: "",
  page: "/420-SN1/cours/rencontre4",
  url: "https://exemple.ca/420-SN1/cours/rencontre4",
  domain: "exemple.ca",
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  submittedAt: serverTimestamp(),
  ...changements,
});
/** Modification par son auteur (setDoc fusionné, sans createdAt), comme le site après « Modifier ma note ». */
const modificationRetroaction = (p, changements = {}) => {
  const { createdAt, ...reste } = retroactionValide(p, {
    rating: 2, comment: "Exemple plus clair svp", queryString: deleteField(), userAgent: deleteField(), ...changements,
  });
  return reste;
};

/** Refus d'une rétroaction mal formée, avec témoin (même principe que casForme). */
async function casFormeRetroaction(nom, modifier) {
  await cas(nom, REFUSE, async () => {
    await assertSucceeds(setDoc(retroactionDe(db(etudiantA), "temoin"), retroactionValide(etudiantA))); // témoin
    return setDoc(retroactionDe(db(etudiantA), "nouvelle"), modifier(retroactionValide(etudiantA)));
  });
}

/** Rétroactions existantes : une de A, une importée de l'ancienne base (visitorId, sans uid). */
async function ajouterRetroactions() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const t = Timestamp.now();
    const base = { surveyId: "Rencontre #4 - if", rating: 3, ratingLabel: "", comment: "", page: "/p", url: "", queryString: "",
      domain: "", userAgent: "", createdAt: t, updatedAt: t, submittedAt: t };
    await setDoc(doc(ctx.firestore(), "retroactions", "retro-a"), { ...base, uid: etudiantA.uid, identifiant: etudiantA.identifiant });
    await setDoc(doc(ctx.firestore(), "retroactions", "retro-importee"), { ...base, visitorId: "0b6c-uuid" });
  });
}
/** Comme cas, avec les rétroactions existantes. */
const casRetro = (nom, attendu, operation) => cas(nom, attendu, async () => { await ajouterRetroactions(); return operation(); });

groupe("Rétroactions : personne connectée", "elle crée, modifie et relit ses rétroactions, sans voir celles des autres ni les supprimer");
await cas("A crée une rétroaction", PERMIS, () => setDoc(retroactionDe(db(etudiantA), "nouvelle"), retroactionValide(etudiantA)));
await cas("un enseignant crée une rétroaction (il voit un résumé à la place)", REFUSE, async () => {
  await assertSucceeds(setDoc(retroactionDe(db(etudiantA), "temoin"), retroactionValide(etudiantA))); // témoin
  return setDoc(retroactionDe(db(profGroupe1010), "nouvelle"), retroactionValide(profGroupe1010));
});
await casRetro("un enseignant modifie une rétroaction à son nom (créée avant)", REFUSE, async () => {
  await env.withSecurityRulesDisabled((ctx) =>
    updateDoc(doc(ctx.firestore(), "retroactions", "retro-a"), { uid: profGroupe1010.uid, identifiant: profGroupe1010.identifiant }));
  return setDoc(retroactionDe(db(profGroupe1010), "retro-a"), modificationRetroaction(profGroupe1010), { merge: true });
});
await casRetro("A modifie sa note et ajoute un commentaire", PERMIS, () =>
  setDoc(retroactionDe(db(etudiantA), "retro-a"), modificationRetroaction(etudiantA), { merge: true }));
await casRetro("A change la date de création de sa rétroaction", REFUSE, async () => {
  await assertSucceeds(setDoc(retroactionDe(db(etudiantA), "retro-a"), modificationRetroaction(etudiantA), { merge: true })); // témoin
  return setDoc(retroactionDe(db(etudiantA), "retro-a"), { ...modificationRetroaction(etudiantA), createdAt: serverTimestamp() }, { merge: true });
});
await casRetro("A ajoute une note interne à sa rétroaction", REFUSE, async () => {
  await assertSucceeds(setDoc(retroactionDe(db(etudiantA), "retro-a"), modificationRetroaction(etudiantA), { merge: true })); // témoin
  return setDoc(retroactionDe(db(etudiantA), "retro-a"), { ...modificationRetroaction(etudiantA), note: "parfait" }, { merge: true });
});
const retroactionsDe = (vu, p) => query(collection(vu, "retroactions"), where("uid", "==", p.uid));
await casRetro("A lit sa rétroaction", PERMIS, () => getDoc(retroactionDe(db(etudiantA), "retro-a")));
await casRetro("A liste ses rétroactions (filtre sur son uid)", PERMIS, () => getDocs(retroactionsDe(db(etudiantA), etudiantA)));
await casRetro("B lit la rétroaction de A", REFUSE, () => getDoc(retroactionDe(db(etudiantB), "retro-a")));
await casRetro("B liste les rétroactions de A (filtre sur l'uid de A)", REFUSE, () => getDocs(retroactionsDe(db(etudiantB), etudiantA)));
await casRetro("A lit une rétroaction importée (sans uid)", REFUSE, () => getDoc(retroactionDe(db(etudiantA), "retro-importee")));
await casRetro("étudiant retiré de la liste lit sa rétroaction", REFUSE, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "retroactions", "retro-a"), { uid: etudiantRetire.uid }));
  return getDoc(retroactionDe(db(etudiantRetire), "retro-a"));
});
await casRetro("A liste toutes les rétroactions (sans filtre)", REFUSE, () => getDocs(collection(db(etudiantA), "retroactions")));
await casRetro("A supprime sa rétroaction", REFUSE, () => deleteDoc(retroactionDe(db(etudiantA), "retro-a")));
await casRetro("B modifie la rétroaction de A (en se l'attribuant)", REFUSE, () =>
  setDoc(retroactionDe(db(etudiantB), "retro-a"), modificationRetroaction(etudiantB), { merge: true }));
await casRetro("B modifie la rétroaction de A (uid de A conservé)", REFUSE, () =>
  setDoc(retroactionDe(db(etudiantB), "retro-a"), modificationRetroaction(etudiantA), { merge: true }));
await casRetro("A modifie sa rétroaction créée sans courriel (le courriel s'ajoute)", PERMIS, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "retroactions", "retro-a"), { identifiant: deleteField() }));
  return setDoc(retroactionDe(db(etudiantA), "retro-a"), modificationRetroaction(etudiantA), { merge: true });
});
await casRetro("A modifie une rétroaction importée (sans uid)", REFUSE, () =>
  setDoc(retroactionDe(db(etudiantA), "retro-importee"), modificationRetroaction(etudiantA), { merge: true }));
await cas("visiteur anonyme crée une rétroaction", REFUSE, () =>
  setDoc(retroactionDe(env.unauthenticatedContext().firestore(), "nouvelle"), retroactionValide(etudiantA)));
await cas("étudiant retiré de la liste crée une rétroaction", REFUSE, () =>
  setDoc(retroactionDe(db(etudiantRetire), "nouvelle"), retroactionValide(etudiantRetire)));

groupe("Rétroactions : forme", "uid et heures fidèles à la session; note de 1 à 5; textes bornés; pas de note interne");
await casFormeRetroaction("au nom d'un autre (uid de B)", (r) => ({ ...r, uid: etudiantB.uid }));
await casFormeRetroaction("sans uid (ancien format visitorId)", ({ uid, ...r }) => ({ ...r, visitorId: "0b6c-uuid" }));
await casFormeRetroaction("date fournie par le client", (r) => ({ ...r, submittedAt: heureClient() }));
await casFormeRetroaction("date de création fournie par le client", (r) => ({ ...r, createdAt: heureClient() }));
await casFormeRetroaction("note 0", (r) => ({ ...r, rating: 0 }));
await casFormeRetroaction("note 6", (r) => ({ ...r, rating: 6 }));
await casFormeRetroaction("note en texte", (r) => ({ ...r, rating: "4" }));
await casFormeRetroaction("commentaire de plus de 500 caractères", (r) => ({ ...r, comment: "a".repeat(501) }));
await casFormeRetroaction("surveyId vide", (r) => ({ ...r, surveyId: "" }));
await casFormeRetroaction("courriel d'un autre", (r) => ({ ...r, identifiant: etudiantB.identifiant }));
await casFormeRetroaction("sans courriel", ({ identifiant, ...r }) => r);
await casFormeRetroaction("champ supplémentaire (groupe)", (r) => ({ ...r, groupe: "1010" }));
await casFormeRetroaction("note interne à la création", (r) => ({ ...r, note: "parfait" }));
await casFormeRetroaction("champ manquant (domain)", ({ domain, ...r }) => r);
await casFormeRetroaction("navigateur enregistré (userAgent)", (r) => ({ ...r, userAgent: "Mozilla/5.0" }));
await casFormeRetroaction("paramètres de l'adresse (queryString)", (r) => ({ ...r, queryString: "?onglet=if" }));
await casFormeRetroaction("paramètres dans l'adresse (url)", (r) => ({ ...r, url: `${r.url}?onglet=if` }));
await casRetro("A modifie une ancienne rétroaction en gardant le navigateur", REFUSE, async () => {
  await assertSucceeds(setDoc(retroactionDe(db(etudiantA), "retro-a"), modificationRetroaction(etudiantA), { merge: true })); // témoin
  await ajouterRetroactions();
  const { queryString, userAgent, ...sansRetrait } = modificationRetroaction(etudiantA);
  return setDoc(retroactionDe(db(etudiantA), "retro-a"), sansRetrait, { merge: true });
});

groupe("Rétroactions : enseignants", "tous les enseignants lisent toutes les rétroactions et y ajoutent une note interne seulement");
await casRetro("prof 1010 liste toutes les rétroactions", PERMIS, () => getDocs(collection(db(profGroupe1010), "retroactions")));
const sondage = (vu) => query(collection(vu, "retroactions"), where("surveyId", "==", "Rencontre #4 - if"));
await casRetro("prof 2020 liste les rétroactions d'un sondage (résumé dans le composant)", PERMIS, () => getDocs(sondage(db(profGroupe2020))));
await casRetro("A liste les rétroactions d'un sondage", REFUSE, () => getDocs(sondage(db(etudiantA))));
await cas("prof 1010 liste les enseignants de la liste d'autorisation (exclus du résumé)", PERMIS, () =>
  getDocs(query(collection(db(profGroupe1010), "autorisations"), where("role", "==", "enseignant"))));
await cas("A liste les enseignants de la liste d'autorisation", REFUSE, () =>
  getDocs(query(collection(db(etudiantA), "autorisations"), where("role", "==", "enseignant"))));
await casRetro("prof 2020 lit une rétroaction importée", PERMIS, () => getDoc(retroactionDe(db(profGroupe2020), "retro-importee")));
await casRetro("prof 1010 ajoute une note interne", PERMIS, () => updateDoc(retroactionDe(db(profGroupe1010), "retro-a"), { note: "Ajouter un exemple" }));
await casRetro("prof 1010 ajoute une note interne, datée par le serveur", PERMIS, () =>
  updateDoc(retroactionDe(db(profGroupe1010), "retro-a"), { note: "Ajouter un exemple", updatedAt: serverTimestamp() }));
await casRetro("prof 1010 ajoute une note interne avec une fausse date", REFUSE, () =>
  updateDoc(retroactionDe(db(profGroupe1010), "retro-a"), { note: "x", updatedAt: new Date(2020, 0, 1) }));
await casRetro("prof 1010 ajoute une note interne de plus de 2000 caractères", REFUSE, () =>
  updateDoc(retroactionDe(db(profGroupe1010), "retro-a"), { note: "a".repeat(2001) }));
await casRetro("prof 1010 change la note d'étoiles", REFUSE, () => updateDoc(retroactionDe(db(profGroupe1010), "retro-a"), { rating: 5 }));
await casRetro("prof 1010 supprime une rétroaction", REFUSE, () => deleteDoc(retroactionDe(db(profGroupe1010), "retro-a")));

// ── exercices (écrits par le serveur) ────────────────────────────────────────

const exerciceServeurDe = (vu, p, id = "r05_cible") => doc(vu, "progression", p.uid, "exercices", id);
const exercicesServeurDe = (vu, p) => collection(vu, "progression", p.uid, "exercices");
const ficheParCourriel = (vu, p) => query(collection(vu, "progression"), where("identifiant", "==", p.identifiant));
/** Document tel que le serveur l'écrit : un client ne doit jamais pouvoir en créer un. */
const exerciceServeurValide = () => ({ rencontre: 5, statut: "parfait", statutLe: serverTimestamp(), notions: [], remarqueEtat: "aucune" });
/** Témoin : la lecture du même exercice par son propriétaire réussit, donc le refus qui suit vient bien de l'écriture. */
const temoinLecture = (p = etudiantA) => assertSucceeds(getDoc(exerciceServeurDe(db(p), p)));

groupe("Exercices : étudiant", "il lit ses exercices et peut les supprimer, mais ne s'attribue jamais un statut");
await cas("A lit un de ses exercices", PERMIS, () => getDoc(exerciceServeurDe(db(etudiantA), etudiantA)));
await cas("A liste ses exercices", PERMIS, () => getDocs(exercicesServeurDe(db(etudiantA), etudiantA)));
await cas("A s'attribue un statut « parfait » (nouvel exercice)", REFUSE, async () => {
  await temoinLecture();
  return setDoc(exerciceServeurDe(db(etudiantA), etudiantA, "r05_devine"), exerciceServeurValide());
});
await cas("A remplace son exercice par un statut « parfait »", REFUSE, async () => {
  await temoinLecture();
  return setDoc(exerciceServeurDe(db(etudiantA), etudiantA), exerciceServeurValide());
});
await cas("A modifie le statut de son exercice", REFUSE, async () => {
  await temoinLecture();
  return updateDoc(exerciceServeurDe(db(etudiantA), etudiantA), { statut: "parfait" });
});
await cas("A supprime son exercice (loi 25)", PERMIS, () => deleteDoc(exerciceServeurDe(db(etudiantA), etudiantA)));
await cas("A supprime l'exercice d'un étudiant du groupe 2020", REFUSE, async () => {
  await temoinLecture();
  return deleteDoc(exerciceServeurDe(db(etudiantA), etudiantAutreGroupe));
});
await cas("B (même groupe) lit un exercice de A", REFUSE, async () => {
  await temoinLecture();
  return getDoc(exerciceServeurDe(db(etudiantB), etudiantA));
});
await cas("B (même groupe) liste les exercices de A", REFUSE, async () => {
  await temoinLecture();
  return getDocs(exercicesServeurDe(db(etudiantB), etudiantA));
});
await cas("étudiant retiré de la liste lit son exercice", REFUSE, async () => {
  await temoinLecture();
  return getDoc(exerciceServeurDe(db(etudiantRetire), etudiantRetire));
});
await cas("visiteur anonyme lit un exercice de A", REFUSE, async () => {
  await temoinLecture();
  return getDoc(exerciceServeurDe(env.unauthenticatedContext().firestore(), etudiantA));
});

groupe("Exercices : enseignants", "lecture seule, pour les groupes de leur liste; le uid se retrouve par le courriel de la fiche");
await cas("prof 1010 lit un exercice de A", PERMIS, () => getDoc(exerciceServeurDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 liste les exercices de A", PERMIS, () => getDocs(exercicesServeurDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 lit un exercice d'un étudiant du groupe 2020", REFUSE, async () => {
  await assertSucceeds(getDoc(exerciceServeurDe(db(profGroupe2020), etudiantAutreGroupe))); // témoin
  return getDoc(exerciceServeurDe(db(profGroupe1010), etudiantAutreGroupe));
});
await cas("prof 1010 liste les exercices d'un étudiant du groupe 2020", REFUSE, async () => {
  await assertSucceeds(getDocs(exercicesServeurDe(db(profGroupe2020), etudiantAutreGroupe))); // témoin
  return getDocs(exercicesServeurDe(db(profGroupe1010), etudiantAutreGroupe));
});
await cas("prof 1010 modifie le statut d'un exercice de A", REFUSE, async () => {
  await assertSucceeds(getDoc(exerciceServeurDe(db(profGroupe1010), etudiantA))); // témoin
  return updateDoc(exerciceServeurDe(db(profGroupe1010), etudiantA), { statut: "parfait" });
});
await cas("prof 1010 crée un exercice pour A", REFUSE, async () => {
  await assertSucceeds(getDoc(exerciceServeurDe(db(profGroupe1010), etudiantA))); // témoin
  return setDoc(exerciceServeurDe(db(profGroupe1010), etudiantA, "r05_devine"), exerciceServeurValide());
});
await cas("prof 1010 supprime un exercice de A", REFUSE, async () => {
  await assertSucceeds(getDoc(exerciceServeurDe(db(profGroupe1010), etudiantA))); // témoin
  return deleteDoc(exerciceServeurDe(db(profGroupe1010), etudiantA));
});
await cas("prof à l'ancien format (groupe 1010, sans « groupes ») lit un exercice de A", REFUSE, async () => {
  await assertSucceeds(getDoc(exerciceServeurDe(db(profGroupe1010), etudiantA))); // témoin
  return getDoc(exerciceServeurDe(db(profAncienFormat), etudiantA));
});
await cas("prof 1010 retrouve la fiche de A par son courriel", PERMIS, () => getDocs(ficheParCourriel(db(profGroupe1010), etudiantA)));
await cas("prof 1010 retrouve la fiche d'un étudiant du groupe 2020 par son courriel", REFUSE, async () => {
  await assertSucceeds(getDocs(ficheParCourriel(db(profGroupe2020), etudiantAutreGroupe))); // témoin
  return getDocs(ficheParCourriel(db(profGroupe1010), etudiantAutreGroupe));
});
await cas("B (étudiant) cherche la fiche de A par son courriel", REFUSE, async () => {
  await assertSucceeds(getDocs(ficheParCourriel(db(profGroupe1010), etudiantA))); // témoin
  return getDocs(ficheParCourriel(db(etudiantB), etudiantA));
});

groupe("Exercices : delta du suivi", "un enseignant du groupe ne télécharge que les exercices modifiés depuis une date");
const exercicesModifiesDepuis = (vu, p) =>
  query(exercicesServeurDe(vu, p), where("majLe", ">", Timestamp.fromMillis(Date.now() - 3600_000)));
await cas("prof 1010 liste les exercices de A modifiés depuis une date", PERMIS, () => getDocs(exercicesModifiesDepuis(db(profGroupe1010), etudiantA)));
await cas("prof 1010 liste les exercices modifiés d'un étudiant du groupe 2020", REFUSE, async () => {
  await assertSucceeds(getDocs(exercicesModifiesDepuis(db(profGroupe2020), etudiantAutreGroupe))); // témoin
  return getDocs(exercicesModifiesDepuis(db(profGroupe1010), etudiantAutreGroupe));
});

// ── suiviGroupes (index du suivi des exercices) ───────────────────────────────

const suiviDe = (vu, g) => doc(vu, "suiviGroupes", g);
groupe("Index du suivi des exercices", "lu par les enseignants du groupe seulement; écrit par le serveur seulement");
await cas("prof 1010 lit l'index du groupe 1010", PERMIS, () => getDoc(suiviDe(db(profGroupe1010), "1010")));
await cas("prof 1010 lit l'index du groupe 2020", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe2020), "2020"))); // témoin
  return getDoc(suiviDe(db(profGroupe1010), "2020"));
});
await cas("prof à l'ancien format (groupe 1010, sans « groupes ») lit l'index du groupe 1010", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe1010), "1010"))); // témoin
  return getDoc(suiviDe(db(profAncienFormat), "1010"));
});
await cas("A (étudiant du groupe 1010) lit l'index de son groupe", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe1010), "1010"))); // témoin
  return getDoc(suiviDe(db(etudiantA), "1010"));
});
await cas("visiteur anonyme lit l'index du groupe 1010", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe1010), "1010"))); // témoin
  return getDoc(suiviDe(env.unauthenticatedContext().firestore(), "1010"));
});
await cas("prof 1010 liste tous les index", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe1010), "1010"))); // témoin
  return getDocs(collection(db(profGroupe1010), "suiviGroupes"));
});
await cas("prof 1010 modifie l'index du groupe 1010", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe1010), "1010"))); // témoin
  return updateDoc(suiviDe(db(profGroupe1010), "1010"), { majLe: serverTimestamp() });
});
await cas("prof 1010 crée l'index du groupe 3030", REFUSE, () => setDoc(suiviDe(db(profGroupe1010), "3030"), { etudiants: {}, majLe: serverTimestamp() }));
await cas("A modifie l'index de son groupe", REFUSE, async () => {
  await assertSucceeds(getDoc(suiviDe(db(profGroupe1010), "1010"))); // témoin
  return setDoc(suiviDe(db(etudiantA), "1010"), { etudiants: {}, majLe: serverTimestamp() }, { merge: true });
});

// ── brouillons (rétroaction de l'IAG en attente de validation) ─────────────────

const brouillonDe = (vu, p, id = "r05_cible") => doc(vu, "progression", p.uid, "brouillons", id);
const brouillonsDe = (vu, p) => collection(vu, "progression", p.uid, "brouillons");
/** Témoin : l'enseignant du groupe lit le brouillon, donc le refus qui suit ne vient pas d'un document absent. */
const temoinBrouillon = (p = etudiantA, prof = profGroupe1010) => assertSucceeds(getDoc(brouillonDe(db(prof), p)));

groupe("Brouillons : enseignants", "lecture seule, pour les groupes de leur liste (validation de la rétroaction IAG)");
await cas("prof 1010 lit le brouillon de A", PERMIS, () => getDoc(brouillonDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 liste les brouillons de A", PERMIS, () => getDocs(brouillonsDe(db(profGroupe1010), etudiantA)));
await cas("prof 1010 lit le brouillon d'un étudiant du groupe 2020", REFUSE, async () => {
  await temoinBrouillon(etudiantAutreGroupe, profGroupe2020);
  return getDoc(brouillonDe(db(profGroupe1010), etudiantAutreGroupe));
});
await cas("prof 1010 modifie le brouillon de A", REFUSE, async () => {
  await temoinBrouillon();
  return updateDoc(brouillonDe(db(profGroupe1010), etudiantA), { remarque: "autre" });
});
await cas("prof 1010 supprime le brouillon de A", REFUSE, async () => {
  await temoinBrouillon();
  return deleteDoc(brouillonDe(db(profGroupe1010), etudiantA));
});

groupe("Brouillons : étudiants", "jamais lus par l'étudiant (texte non validé); il peut seulement les supprimer (loi 25)");
await cas("A lit son brouillon", REFUSE, async () => {
  await temoinBrouillon();
  return getDoc(brouillonDe(db(etudiantA), etudiantA));
});
await cas("A liste ses brouillons", REFUSE, async () => {
  await temoinBrouillon();
  return getDocs(brouillonsDe(db(etudiantA), etudiantA));
});
await cas("A crée un brouillon", REFUSE, async () => {
  await temoinBrouillon();
  return setDoc(brouillonDe(db(etudiantA), etudiantA, "r05_devine"), { commitSha: "x", remarque: "x", lignes: [], notions: [], creeLe: serverTimestamp() });
});
await cas("A modifie son brouillon", REFUSE, async () => {
  await temoinBrouillon();
  return updateDoc(brouillonDe(db(etudiantA), etudiantA), { remarque: "Parfait!" });
});
await cas("A supprime son brouillon (loi 25)", PERMIS, () => deleteDoc(brouillonDe(db(etudiantA), etudiantA)));
await cas("B (même groupe) lit le brouillon de A", REFUSE, async () => {
  await temoinBrouillon();
  return getDoc(brouillonDe(db(etudiantB), etudiantA));
});

// ── collections réservées au serveur (relais GitHub) ───────────────────────────

groupe("comptesGithub et depots", "réservées au serveur : aucun client ne lit ni n'écrit (uid et courriel)");
await cas("prof 1010 lit comptesGithub", REFUSE, async () => {
  await temoinBrouillon(); // témoin : le même prof lit bien d'autres documents
  return getDoc(doc(db(profGroupe1010), "comptesGithub", "12345678"));
});
await cas("A se crée une entrée comptesGithub", REFUSE, async () => {
  await assertSucceeds(getDoc(exerciceServeurDe(db(etudiantA), etudiantA))); // témoin
  return setDoc(doc(db(etudiantA), "comptesGithub", "12345678"), { uid: etudiantA.uid, identifiant: etudiantA.identifiant });
});
await cas("prof 1010 lit depots", REFUSE, async () => {
  await temoinBrouillon();
  return getDocs(collection(db(profGroupe1010), "depots"));
});

// ── consentements ──────────────────────────────────────────────────────────────

const consentementDe = (vu, p) => doc(vu, "consentements", p.uid);
/** Consentement valide, tel que le site l'enregistre (enregistrerConsentement dans services.ts). */
const consentementValide = (identifiant, changements = {}) => ({
  identifiant,
  version: 1,
  retroactionIag: true,
  decideLe: serverTimestamp(),
  majLe: serverTimestamp(),
  ...changements,
});

/** Refus d'un consentement mal formé, avec témoin : B enregistre d'abord un consentement valide. */
async function casFormeConsentement(nom, modifier) {
  await cas(nom, REFUSE, async () => {
    const ref = consentementDe(db(etudiantB), etudiantB);
    await assertSucceeds(setDoc(ref, consentementValide(etudiantB.identifiant))); // témoin
    return setDoc(ref, modifier(consentementValide(etudiantB.identifiant)));
  });
}

groupe("Consentements : étudiant", "il crée, retire et supprime son propre consentement");
await cas("A lit son consentement", PERMIS, () => getDoc(consentementDe(db(etudiantA), etudiantA)));
await cas("B lit son consentement pas encore créé", PERMIS, () => getDoc(consentementDe(db(etudiantB), etudiantB)));
await cas("B enregistre son consentement", PERMIS, () => setDoc(consentementDe(db(etudiantB), etudiantB), consentementValide(etudiantB.identifiant)));
await cas("B enregistre son consentement (texte version 3)", PERMIS, () =>
  setDoc(consentementDe(db(etudiantB), etudiantB), consentementValide(etudiantB.identifiant, { version: 3 })));
await cas("B refuse (retroactionIag à false)", PERMIS, () =>
  setDoc(consentementDe(db(etudiantB), etudiantB), consentementValide(etudiantB.identifiant, { retroactionIag: false })));
await cas("A retire son consentement", PERMIS, () =>
  setDoc(consentementDe(db(etudiantA), etudiantA), consentementValide(etudiantA.identifiant, { retroactionIag: false })));
await cas("A supprime son consentement", PERMIS, () => deleteDoc(consentementDe(db(etudiantA), etudiantA)));

groupe("Consentements : forme", "courriel et heures fidèles à la session; champs et types contrôlés");
await casFormeConsentement("courriel d'un autre étudiant", (c) => ({ ...c, identifiant: etudiantA.identifiant }));
await casFormeConsentement("champ supplémentaire (ex. groupe)", (c) => ({ ...c, groupe: "1010" }));
await casFormeConsentement("retroactionIag en texte", (c) => ({ ...c, retroactionIag: "oui" }));
await casFormeConsentement("retroactionIag manquant", ({ retroactionIag, ...c }) => c);
await casFormeConsentement("version 4 (texte inconnu)", (c) => ({ ...c, version: 4 }));
await casFormeConsentement("decideLe fourni par le client (doit être l'heure du serveur)", (c) => ({ ...c, decideLe: heureClient() }));
await casFormeConsentement("majLe fourni par le client", (c) => ({ ...c, majLe: heureClient() }));

groupe("Consentements : autres personnes", "seuls les enseignants du groupe de l'étudiant le lisent, en lecture seule");
await cas("prof 1010 lit le consentement de A", PERMIS, () => getDoc(consentementDe(db(profGroupe1010), etudiantA)));
await cas("prof 2020 lit le consentement de A", REFUSE, async () => {
  await assertSucceeds(getDoc(consentementDe(db(profGroupe1010), etudiantA))); // témoin
  return getDoc(consentementDe(db(profGroupe2020), etudiantA));
});
await cas("B (même groupe) lit le consentement de A", REFUSE, async () => {
  await assertSucceeds(getDoc(consentementDe(db(etudiantA), etudiantA))); // témoin
  return getDoc(consentementDe(db(etudiantB), etudiantA));
});
await cas("B enregistre un consentement au nom de A", REFUSE, async () => {
  await assertSucceeds(setDoc(consentementDe(db(etudiantB), etudiantB), consentementValide(etudiantB.identifiant))); // témoin
  return setDoc(consentementDe(db(etudiantB), etudiantA), consentementValide(etudiantA.identifiant));
});
await cas("prof 1010 modifie le consentement de A", REFUSE, async () => {
  await assertSucceeds(getDoc(consentementDe(db(profGroupe1010), etudiantA))); // témoin
  return setDoc(consentementDe(db(profGroupe1010), etudiantA), consentementValide(etudiantA.identifiant, { retroactionIag: false }));
});
await cas("prof 1010 supprime le consentement de A", REFUSE, async () => {
  await assertSucceeds(getDoc(consentementDe(db(profGroupe1010), etudiantA))); // témoin
  return deleteDoc(consentementDe(db(profGroupe1010), etudiantA));
});
await cas("visiteur anonyme enregistre un consentement", REFUSE, async () => {
  await assertSucceeds(setDoc(consentementDe(db(etudiantB), etudiantB), consentementValide(etudiantB.identifiant))); // témoin
  return setDoc(consentementDe(env.unauthenticatedContext().firestore(), etudiantB), consentementValide(etudiantB.identifiant));
});
await cas("étudiant retiré de la liste enregistre un consentement", REFUSE, async () => {
  await assertSucceeds(setDoc(consentementDe(db(etudiantB), etudiantB), consentementValide(etudiantB.identifiant))); // témoin
  return setDoc(consentementDe(db(etudiantRetire), etudiantRetire), consentementValide(etudiantRetire.identifiant));
});
await cas("étudiant retiré de la liste supprime son consentement (loi 25)", PERMIS, async () => {
  await env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "consentements", etudiantRetire.uid), { identifiant: etudiantRetire.identifiant, version: 1, retroactionIag: true, decideLe: Timestamp.now(), majLe: heureClient() }));
  return deleteDoc(consentementDe(db(etudiantRetire), etudiantRetire));
});

// ── journalisation : comparaison avec la solution possible ───────────────────

const evenementComparaison = (p, details = { rencontre: 5, exercice: "r05_cible" }) => ({ ...evenementValide(p), type: "consultation-comparaison", details });

groupe("Journalisation : comparaison", "ouvrir la comparaison avec la solution possible est journalisé, avec un exercice bien formé");
await cas("A journalise l'ouverture d'une comparaison", PERMIS, () => setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA)));
await cas("événement de comparaison avec une majuscule dans l'exercice", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA, { rencontre: 5, exercice: "R05_Cible" }));
});
await cas("événement de comparaison avec un exercice de plus de 80 caractères", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA, { rencontre: 5, exercice: "a".repeat(81) }));
});
await cas("événement de comparaison avec un champ supplémentaire", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA, { rencontre: 5, exercice: "r05_cible", solution: "x" }));
});
await cas("événement de comparaison avec les détails d'une solution guidée", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA, { rencontre: 5, solution: "r05-x" }));
});
await cas("événement de solution guidée avec les détails d'une comparaison", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementValide(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementValide(etudiantA, { details: { rencontre: 5, exercice: "r05_cible" } }));
});
await cas("prof 1010 lit les événements de comparaison de A", PERMIS, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementComparaison(etudiantA)));
  return getDocs(journalDe(db(profGroupe1010), etudiantA));
});

await cas("A journalise l'ouverture de « Voir mes erreurs »", PERMIS, () =>
  setDoc(nouvelEvenement(db(etudiantA)), { ...evenementComparaison(etudiantA), type: "consultation-erreurs" }));
await casFormeEvenement("« Voir mes erreurs » avec un champ supplémentaire", (e) => ({ ...e, type: "consultation-erreurs", details: { rencontre: 5, exercice: "r05_cible", duree: 3 } }));

// ── journalisation : « Avais-tu bien prédit? » ────────────────────────────────

const prediction = { rencontre: 10, activite: "r10-texte-modes", numero: 2, resultat: "ratee" };
groupe("Journalisation : prédictions", "réponse facultative : résultat parmi deux valeurs, jamais de texte libre");
for (const resultat of ["reussie", "ratee"]) {
  await cas(`A note une prédiction « ${resultat} »`, PERMIS, () =>
    setDoc(nouvelEvenement(db(etudiantA)), evenementValide(etudiantA, { type: "prediction", details: { ...prediction, resultat } })));
}
await casFormeEvenement("prédiction avec un autre résultat", (e) => ({ ...e, type: "prediction", details: { ...prediction, resultat: "je ne sais pas" } }));
await casFormeEvenement("prédiction sans résultat", (e) => ({ ...e, type: "prediction", details: { rencontre: 10, activite: "r10-texte-modes", numero: 2 } }));
await casFormeEvenement("prédiction avec un champ supplémentaire", (e) => ({ ...e, type: "prediction", details: { ...prediction, commentaire: "x" } }));
await casFormeEvenement("prédiction avec un numéro de plus de 20", (e) => ({ ...e, type: "prediction", details: { ...prediction, numero: 21 } }));
await casFormeEvenement("réponse ouverte avec un résultat", (e) => ({ ...e, type: "consultation-reponse", details: prediction }));

// ── journalisation : réponses des activités « À vous de prédire » ─────────────

const evenementReponse = (p, details = { rencontre: 10, activite: "r10-texte-modes", numero: 2 }) => ({ ...evenementValide(p), type: "consultation-reponse", details });

groupe("Journalisation : réponses", "ouvrir une réponse d'une activité « À vous de prédire » est journalisé, avec une activité et un numéro bien formés");
await cas("A journalise l'ouverture d'une réponse", PERMIS, () => setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA)));
await cas("événement de réponse avec une activité mal formée (sans préfixe rNN)", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "texte-modes", numero: 2 }));
});
await cas("événement de réponse avec une majuscule dans l'activité", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "r10-Texte", numero: 2 }));
});
await cas("événement de réponse avec un numéro texte", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "r10-texte-modes", numero: "2" }));
});
await cas("événement de réponse avec un numéro 0", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "r10-texte-modes", numero: 0 }));
});
await cas("événement de réponse avec un numéro de plus de 20", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "r10-texte-modes", numero: 21 }));
});
await cas("événement de réponse sans numéro", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "r10-texte-modes" }));
});
await cas("événement de réponse avec un champ supplémentaire", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 10, activite: "r10-texte-modes", numero: 2, exercice: "x" }));
});
await cas("événement de réponse avec les détails d'une comparaison", REFUSE, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA))); // témoin
  return setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA, { rencontre: 5, exercice: "r05_cible" }));
});
await cas("prof 1010 lit les événements de réponse de A", PERMIS, async () => {
  await assertSucceeds(setDoc(nouvelEvenement(db(etudiantA)), evenementReponse(etudiantA)));
  return getDocs(journalDe(db(profGroupe1010), etudiantA));
});

// ── autorisations ──────────────────────────────────────────────────────────────

groupe("Liste d'autorisation", "un étudiant a un « groupe », un enseignant une liste « groupes »; seuls les enseignants la gèrent");
const PSEUDO = `e-${"1".repeat(32)}`;
const NOUVEAU = `e-${"2".repeat(32)}`;
const autorisation = (identifiant) => doc(db(profGroupe1010), "autorisations", identifiant);
await cas("un enseignant ajoute un enseignant avec groupes (liste)", PERMIS, () =>
  setDoc(autorisation("nouveau.prof@cegepmontpetit.ca"), { role: "enseignant", groupes: ["1010"], ajouteLe: serverTimestamp() }));
await cas("un enseignant ajoute un étudiant avec groupe", PERMIS, () =>
  setDoc(autorisation(NOUVEAU), { role: "etudiant", groupe: "1010", ajouteLe: serverTimestamp() }));
await cas("un enseignant ajoute un étudiant sans groupe", REFUSE, () =>
  setDoc(autorisation(NOUVEAU), { role: "etudiant", ajouteLe: serverTimestamp() }));
await cas("un enseignant ajoute un étudiant avec une liste groupes", REFUSE, () =>
  setDoc(autorisation(NOUVEAU), { role: "etudiant", groupe: "1010", groupes: ["2020"], ajouteLe: serverTimestamp() }));
await cas("A change son propre groupe", REFUSE, () => updateDoc(doc(db(etudiantA), "autorisations", etudiantA.identifiant), { groupe: "2020" }));

groupe("Gestion des étudiants (écrans 10 et 11)", "pseudonyme et nom chiffré seulement; un enseignant ne touche qu'aux étudiants de SES groupes");
const identiteChiffree = (changements = {}) => ({ v: 1, iv: "AAAAAAAAAAAAAAAA", d: "QUJD", cles: { [profGroupe1010.identifiant]: { e: "0000 · 0000 · 0000", k: "QUJD" } }, ...changements });
const etudiantNomme = (groupe, changements = {}) => ({ role: "etudiant", groupe, identite: identiteChiffree(), ajouteLe: serverTimestamp(), ...changements });
await cas("prof 1010 ajoute un étudiant du groupe 1010 (pseudonyme, nom chiffré)", PERMIS, () =>
  setDoc(autorisation(PSEUDO), etudiantNomme("1010")));
await cas("étudiant sous son adresse du Cégep", REFUSE, () => setDoc(autorisation("2493743@cegepmontpetit.ca"), etudiantNomme("1010")));
await cas("nom en clair", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { nom: "Béland" })));
await cas("identité chiffrée sans destinataire", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { identite: identiteChiffree({ cles: {} }) })));
await cas("identité avec un champ en clair", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { identite: identiteChiffree({ nom: "Béland" }) })));
await cas("identité trop grosse", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { identite: identiteChiffree({ d: "a".repeat(2001) }) })));
await cas("champ supplémentaire (ex. depot)", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { depot: "org/x" })));
await cas("prof 1010 ajoute un étudiant au groupe 2020 (pas le sien)", REFUSE, async () => {
  await assertSucceeds(setDoc(doc(db(profGroupe2020), "autorisations", PSEUDO), etudiantNomme("2020"))); // témoin
  await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "autorisations", PSEUDO)));
  return setDoc(autorisation(PSEUDO), etudiantNomme("2020"));
});
await cas("prof 1010 modifie le nom d'un étudiant de son groupe", PERMIS, () =>
  updateDoc(autorisation(etudiantA.identifiant), { identite: identiteChiffree({ d: "REVG" }), ajouteLe: serverTimestamp() }));
await cas("prof 1010 déplace un étudiant de son groupe 1010 vers son autre groupe 3030 (groupe non modifiable)", REFUSE, async () => {
  await assertSucceeds(updateDoc(autorisation(etudiantA.identifiant), { identite: identiteChiffree({ d: "REVG" }), ajouteLe: serverTimestamp() })); // témoin
  return updateDoc(autorisation(etudiantA.identifiant), { groupe: "3030", ajouteLe: serverTimestamp() });
});
await cas("prof 1010 déplace un étudiant de son groupe vers le groupe 2020", REFUSE, () =>
  updateDoc(autorisation(etudiantA.identifiant), { groupe: "2020", ajouteLe: serverTimestamp() }));
await cas("prof 1010 change un étudiant de son groupe en enseignant", REFUSE, () =>
  setDoc(autorisation(etudiantA.identifiant), { role: "enseignant", groupes: ["1010"], ajouteLe: serverTimestamp() }));
await cas("prof 1010 modifie un étudiant du groupe 2020", REFUSE, async () => {
  await assertSucceeds(updateDoc(doc(db(profGroupe2020), "autorisations", etudiantAutreGroupe.identifiant), { identite: identiteChiffree({ d: "REVG" }), ajouteLe: serverTimestamp() })); // témoin
  return updateDoc(autorisation(etudiantAutreGroupe.identifiant), { identite: identiteChiffree({ d: "REVG" }), ajouteLe: serverTimestamp() });
});
await cas("prof 1010 « ajoute » un étudiant déjà inscrit au groupe 2020 (écrase)", REFUSE, () =>
  setDoc(autorisation(etudiantAutreGroupe.identifiant), etudiantNomme("1010")));
await cas("prof 1010 retire un étudiant de son groupe", PERMIS, () => deleteDoc(autorisation(etudiantB.identifiant)));
await cas("prof 1010 retire un étudiant du groupe 2020", REFUSE, async () => {
  await assertSucceeds(getDoc(autorisation(etudiantAutreGroupe.identifiant))); // témoin : il le voit
  return deleteDoc(autorisation(etudiantAutreGroupe.identifiant));
});
await cas("prof à l'ancien format (sans « groupes ») ajoute un étudiant", REFUSE, () =>
  setDoc(doc(db(profAncienFormat), "autorisations", PSEUDO), etudiantNomme("1010")));
await cas("A ajoute un étudiant", REFUSE, () => setDoc(doc(db(etudiantA), "autorisations", PSEUDO), etudiantNomme("1010")));
const githubChiffre = (changements = {}) => ({ ...identiteChiffree(), h: "empreinte", ...changements });
async function avecGithub() {
  await env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "autorisations", PSEUDO), { role: "etudiant", groupe: "1010", identite: identiteChiffree(), github: githubChiffre(), ajouteLe: Timestamp.now() }));
}
await cas("prof 1010 modifie le nom en gardant le nom GitHub chiffré", PERMIS, async () => {
  await avecGithub();
  return updateDoc(autorisation(PSEUDO), { identite: identiteChiffree({ d: "REVG" }), ajouteLe: serverTimestamp() });
});
await cas("prof 1010 redonne une copie de la clé du nom GitHub à un collègue", PERMIS, async () => {
  await avecGithub();
  const cles = { ...identiteChiffree().cles, "collegue@cegepmontpetit.ca": { e: "1111 · 1111 · 1111", k: "REVG" } };
  return updateDoc(autorisation(PSEUDO), { github: githubChiffre({ cles }), ajouteLe: serverTimestamp() });
});
await cas("prof 1010 remplace le contenu du nom GitHub", REFUSE, async () => {
  await avecGithub();
  return updateDoc(autorisation(PSEUDO), { github: githubChiffre({ d: "REVG" }), ajouteLe: serverTimestamp() });
});
await cas("prof 1010 efface le nom GitHub", REFUSE, async () => {
  await avecGithub();
  return setDoc(autorisation(PSEUDO), etudiantNomme("1010"));
});
await cas("prof 1010 pose un uid à l'ajout", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { uid: "x" })));
await cas("prof 1010 pose un uid à un étudiant jamais connecté", REFUSE, () =>
  updateDoc(autorisation(etudiantA.identifiant), { uid: "x", ajouteLe: serverTimestamp() }));
await cas("prof 1010 modifie le nom d'un étudiant déjà connecté (uid écrit par le serveur)", PERMIS, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "autorisations", etudiantA.identifiant), { uid: "u" }));
  return updateDoc(autorisation(etudiantA.identifiant), { identite: identiteChiffree(), ajouteLe: serverTimestamp() });
});
await cas("prof 1010 change l'uid d'un étudiant", REFUSE, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "autorisations", etudiantA.identifiant), { uid: "u" }));
  return updateDoc(autorisation(etudiantA.identifiant), { uid: "autre", ajouteLe: serverTimestamp() });
});
await cas("prof 1010 pose un nom GitHub à l'ajout", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { github: githubChiffre() })));
await cas("prof 1010 ajoute un nom GitHub à un étudiant qui n'en a pas", REFUSE, () =>
  updateDoc(autorisation(etudiantA.identifiant), { github: githubChiffre(), ajouteLe: serverTimestamp() }));
await cas("nom GitHub en clair", REFUSE, () => setDoc(autorisation(PSEUDO), etudiantNomme("1010", { loginGithub: "quelquun" })));

// ── historique des consentements (écran 12) ───────────────────────────────────

groupe("Historique des consentements", "l'étudiant ajoute une ligne par décision; l'enseignant du groupe la lit; personne ne la modifie");
const historiqueDe = (vu, p) => collection(vu, "consentements", p.uid, "historique");
const ligneValide = (p, changements = {}) => ({ decision: "accorde", version: 1, le: serverTimestamp(), identifiant: p.identifiant, ...changements });
const historiqueParCourriel = (vu, p) => query(historiqueDe(vu, p), where("identifiant", "==", p.identifiant));
async function ajouterLigne(p = etudiantA) {
  const ref = doc(historiqueDe(db(p), p));
  await assertSucceeds(setDoc(ref, ligneValide(p)));
  return ref;
}
await cas("A ajoute une ligne à son historique", PERMIS, () => setDoc(doc(historiqueDe(db(etudiantA), etudiantA)), ligneValide(etudiantA)));
await cas("A ajoute une ligne « retire »", PERMIS, () => setDoc(doc(historiqueDe(db(etudiantA), etudiantA)), ligneValide(etudiantA, { decision: "retire" })));
await cas("décision inconnue", REFUSE, () => setDoc(doc(historiqueDe(db(etudiantA), etudiantA)), ligneValide(etudiantA, { decision: "peut-etre" })));
await cas("date fournie par le client", REFUSE, () => setDoc(doc(historiqueDe(db(etudiantA), etudiantA)), ligneValide(etudiantA, { le: heureClient() })));
await cas("courriel d'un autre", REFUSE, () => setDoc(doc(historiqueDe(db(etudiantA), etudiantA)), ligneValide(etudiantA, { identifiant: etudiantB.identifiant })));
await cas("champ supplémentaire", REFUSE, () => setDoc(doc(historiqueDe(db(etudiantA), etudiantA)), ligneValide(etudiantA, { note: "x" })));
await cas("B ajoute une ligne à l'historique de A", REFUSE, () => setDoc(doc(historiqueDe(db(etudiantB), etudiantA)), ligneValide(etudiantB)));
await cas("A modifie une ligne de son historique", REFUSE, async () => {
  const ref = await ajouterLigne();
  return updateDoc(ref, { decision: "refuse" });
});
await cas("A supprime une ligne de son historique (loi 25)", PERMIS, async () => deleteDoc(await ajouterLigne()));
await cas("A lit son historique", PERMIS, async () => {
  await ajouterLigne();
  return getDocs(historiqueDe(db(etudiantA), etudiantA));
});
await cas("prof 1010 lit l'historique de A (requête sur le courriel)", PERMIS, async () => {
  await ajouterLigne();
  return getDocs(historiqueParCourriel(db(profGroupe1010), etudiantA));
});
await cas("prof 2020 lit l'historique de A", REFUSE, async () => {
  await ajouterLigne();
  await assertSucceeds(getDocs(historiqueParCourriel(db(profGroupe1010), etudiantA))); // témoin
  return getDocs(historiqueParCourriel(db(profGroupe2020), etudiantA));
});
await cas("prof 1010 écrit dans l'historique de A", REFUSE, () => setDoc(doc(historiqueDe(db(profGroupe1010), etudiantA)), ligneValide(etudiantA)));
await cas("B lit l'historique de A", REFUSE, async () => {
  await ajouterLigne();
  return getDocs(historiqueParCourriel(db(etudiantB), etudiantA));
});

// ── comptesTest (alias de test, fonction de blocage seulement) ──────────────────

groupe("Comptes de test", "aucun client ne lit ni n'écrit les alias : sinon n'importe qui prendrait l'identité d'un autre");
const aliasTest = (vu) => doc(vu, "comptesTest", "123456");
const aliasValide = { identifiant: "test-01", login: "prof-test-1" };
await cas("prof 1010 lit un alias de test", REFUSE, () => getDoc(aliasTest(db(profGroupe1010))));
await cas("prof 1010 crée un alias de test", REFUSE, () => setDoc(aliasTest(db(profGroupe1010)), aliasValide));
await cas("A crée un alias de test", REFUSE, () => setDoc(aliasTest(db(etudiantA)), aliasValide));
await cas("A liste les alias de test", REFUSE, () => getDocs(collection(db(etudiantA), "comptesTest")));
await cas("visiteur anonyme crée un alias de test", REFUSE, () => setDoc(aliasTest(env.unauthenticatedContext().firestore()), aliasValide));

// ── administration (écrans 18 et 19) ───────────────────────────────────────────

groupe("Administration : enseignants", "seul un administrateur ajoute, modifie ou retire un enseignant; il ne se retire pas son rôle");
const prof = (vu, identifiant) => doc(vu, "autorisations", identifiant);
const enseignantValide = (changements = {}) => ({ role: "enseignant", groupes: ["1010"], nomComplet: "Marie Tremblay", ajouteLe: serverTimestamp(), ...changements });
await cas("un administrateur ajoute un enseignant (nom complet, groupes)", PERMIS, () => setDoc(prof(db(profGroupe1010), "marie.tremblay@cegepmontpetit.ca"), enseignantValide()));
await cas("un administrateur nomme un autre administrateur", PERMIS, () => setDoc(prof(db(profGroupe1010), "marie.tremblay@cegepmontpetit.ca"), enseignantValide({ admin: true })));
await cas("un administrateur modifie les groupes d'un autre enseignant", PERMIS, () =>
  updateDoc(prof(db(profGroupe1010), profGroupe2020.identifiant), { groupes: ["2020", "1010"], ajouteLe: serverTimestamp() }));
await cas("un administrateur retire un autre enseignant", PERMIS, () => deleteDoc(prof(db(profGroupe1010), profGroupe2020.identifiant)));
await cas("un enseignant (pas administrateur) ajoute un enseignant", REFUSE, () => setDoc(prof(db(profGroupe2020), "marie.tremblay@cegepmontpetit.ca"), enseignantValide()));
await cas("un enseignant (pas administrateur) se donne d'autres groupes", REFUSE, () =>
  updateDoc(prof(db(profGroupe2020), profGroupe2020.identifiant), { groupes: ["2020", "1010"], ajouteLe: serverTimestamp() }));
await cas("un enseignant (pas administrateur) se nomme administrateur", REFUSE, () =>
  updateDoc(prof(db(profGroupe2020), profGroupe2020.identifiant), { admin: true, ajouteLe: serverTimestamp() }));
await cas("un enseignant (pas administrateur) retire un enseignant", REFUSE, () => deleteDoc(prof(db(profGroupe2020), profAncienFormat.identifiant)));
await cas("un administrateur se retire son propre rôle d'administrateur", REFUSE, () =>
  updateDoc(prof(db(profGroupe1010), profGroupe1010.identifiant), { admin: false, ajouteLe: serverTimestamp() }));
await cas("un administrateur change ses propres groupes (en restant administrateur)", PERMIS, () =>
  updateDoc(prof(db(profGroupe1010), profGroupe1010.identifiant), { groupes: ["1010"], ajouteLe: serverTimestamp() }));
await cas("un administrateur se retire lui-même", REFUSE, () => deleteDoc(prof(db(profGroupe1010), profGroupe1010.identifiant)));
await cas("champ admin sur un étudiant", REFUSE, () => setDoc(prof(db(profGroupe1010), PSEUDO), { role: "etudiant", groupe: "1010", admin: true, ajouteLe: serverTimestamp() }));
await cas("un administrateur change un étudiant en enseignant", REFUSE, () =>
  setDoc(prof(db(profGroupe1010), etudiantA.identifiant), enseignantValide()));

groupe("Administration : fiches des groupes", "lues par les enseignants, écrites par les administrateurs, jamais supprimées par un client");
const ficheGroupe = (changements = {}) => ({ session: "Automne 2026", finSession: Timestamp.fromDate(new Date("2026-12-18T12:00:00-05:00")), majLe: serverTimestamp(), ...changements });
const groupeDe = (vu, g) => doc(vu, "groupes", g);
await cas("un administrateur crée la fiche du groupe 1030", PERMIS, () => setDoc(groupeDe(db(profGroupe1010), "1030"), ficheGroupe()));
await cas("numéro de groupe qui n'a pas 4 chiffres", REFUSE, () => setDoc(groupeDe(db(profGroupe1010), "103"), ficheGroupe()));
await cas("session vide", REFUSE, () => setDoc(groupeDe(db(profGroupe1010), "1030"), ficheGroupe({ session: "" })));
await cas("fin de session qui n'est pas une date", REFUSE, () => setDoc(groupeDe(db(profGroupe1010), "1030"), ficheGroupe({ finSession: "2026-12-18" })));
await cas("champ supplémentaire", REFUSE, () => setDoc(groupeDe(db(profGroupe1010), "1030"), ficheGroupe({ note: "x" })));
await cas("un enseignant (pas administrateur) crée une fiche de groupe", REFUSE, () => setDoc(groupeDe(db(profGroupe2020), "1030"), ficheGroupe()));
async function avecFiche() {
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "groupes", "1010"), { session: "Automne 2026", finSession: Timestamp.now(), majLe: Timestamp.now() }));
}
await cas("un enseignant lit les fiches des groupes", PERMIS, async () => {
  await avecFiche();
  return getDocs(collection(db(profGroupe2020), "groupes"));
});
await cas("un étudiant lit les fiches des groupes", REFUSE, async () => {
  await avecFiche();
  return getDocs(collection(db(etudiantA), "groupes"));
});
await cas("un administrateur supprime une fiche de groupe (seulement par la fonction)", REFUSE, async () => {
  await avecFiche();
  return deleteDoc(groupeDe(db(profGroupe1010), "1010"));
});

// ── journal des erreurs du site ────────────────────────────────────────────────

groupe("Journal des erreurs", "écrit par toute session autorisée (forme stricte), lu et vidé par les administrateurs seulement");
const erreurValide = (p, role = "etudiant", changements = {}) => ({ contexte: "suivi.groupe", code: "permission-denied", message: "Missing or insufficient permissions.", page: "/mon-espace", role, quand: serverTimestamp(), ...changements });
const nouvelleErreur = (vu) => doc(collection(vu, "erreursSite"));
await cas("A (étudiant) inscrit une erreur", PERMIS, () => setDoc(nouvelleErreur(db(etudiantA)), erreurValide(etudiantA)));
await cas("prof 2020 (enseignant) inscrit une erreur", PERMIS, () => setDoc(nouvelleErreur(db(profGroupe2020)), erreurValide(profGroupe2020, "enseignant")));
await cas("A se déclare enseignant dans une erreur", REFUSE, () => setDoc(nouvelleErreur(db(etudiantA)), erreurValide(etudiantA, "enseignant")));
await cas("erreur avec un champ de plus (ex. courriel)", REFUSE, () => setDoc(nouvelleErreur(db(etudiantA)), erreurValide(etudiantA, "etudiant", { identifiant: etudiantA.identifiant })));
await cas("message de plus de 500 caractères", REFUSE, () => setDoc(nouvelleErreur(db(etudiantA)), erreurValide(etudiantA, "etudiant", { message: "x".repeat(501) })));
await cas("date fournie par le client", REFUSE, () => setDoc(nouvelleErreur(db(etudiantA)), erreurValide(etudiantA, "etudiant", { quand: heureClient() })));
await cas("personne retirée de la liste inscrit une erreur", REFUSE, () => setDoc(nouvelleErreur(db(etudiantRetire)), erreurValide(etudiantRetire)));
async function avecErreur() {
  const ref = nouvelleErreur(db(etudiantA));
  await assertSucceeds(setDoc(ref, erreurValide(etudiantA)));
  return ref.id;
}
await cas("un administrateur lit le journal", PERMIS, async () => {
  await avecErreur();
  return getDocs(collection(db(profGroupe1010), "erreursSite"));
});
await cas("un administrateur supprime une erreur", PERMIS, async () => deleteDoc(doc(db(profGroupe1010), "erreursSite", await avecErreur())));
await cas("un enseignant (pas administrateur) lit le journal", REFUSE, async () => {
  await avecErreur();
  return getDocs(collection(db(profGroupe2020), "erreursSite"));
});
await cas("A lit le journal", REFUSE, async () => {
  await avecErreur();
  return getDocs(collection(db(etudiantA), "erreursSite"));
});
await cas("A modifie une erreur", REFUSE, async () => updateDoc(doc(db(etudiantA), "erreursSite", await avecErreur()), { message: "x" }));

// ── Serveurs de correction ────────────────────────────────────────────────────

groupe("Serveurs de correction", "état écrit par leur agent seulement; lu, retiré et vérifié sur demande par les administrateurs");
{
  const instance = (p) => doc(db(p), "serveursCorrection", "SERVEUR-A");
  const demande = (p) => doc(db(p), "serveursDemande", "verification");
  const verification = (plus = {}) => ({ id: "demande-0001", le: serverTimestamp(), ...plus });
  await cas("un administrateur liste les serveurs", PERMIS, () => getDocs(collection(db(profGroupe1010), "serveursCorrection")));
  await cas("un enseignant (pas administrateur) les liste", REFUSE, () => getDocs(collection(db(profGroupe2020), "serveursCorrection")));
  await cas("A lit un serveur", REFUSE, () => getDoc(instance(etudiantA)));
  await cas("un administrateur modifie un serveur", REFUSE, () => setDoc(instance(profGroupe1010), { machine: "X" }));
  await cas("A retire un serveur", REFUSE, () => deleteDoc(instance(etudiantA)));
  await cas("un administrateur retire un serveur", PERMIS, () => deleteDoc(instance(profGroupe1010)));
  await cas("un administrateur demande une vérification", PERMIS, () => setDoc(demande(profGroupe1010), verification()));
  await cas("un administrateur la redemande", PERMIS, async () => {
    await assertSucceeds(setDoc(demande(profGroupe1010), verification()));
    return setDoc(demande(profGroupe1010), verification({ id: "demande-0002" }));
  });
  await cas("un administrateur lit la demande", PERMIS, () => getDoc(demande(profGroupe1010)));
  await cas("demande avec un champ de plus", REFUSE, () => setDoc(demande(profGroupe1010), verification({ par: "x" })));
  await cas("demande datée par le client", REFUSE, () => setDoc(demande(profGroupe1010), verification({ le: heureClient() })));
  await cas("un enseignant (pas administrateur) demande une vérification", REFUSE, () => setDoc(demande(profGroupe2020), verification()));
  await cas("A demande une vérification", REFUSE, () => setDoc(demande(etudiantA), verification()));
  const consigne = (p, id = "SERVEUR-A") => doc(db(p), "serveursConsigne", id);
  const voulue = (c, plus = {}) => ({ actif: true, le: serverTimestamp(), par: c.identifiant, ...plus });
  const maj = (c, plus = {}) => ({ le: serverTimestamp(), par: c.identifiant, ...plus });
  await cas("un administrateur active un serveur", PERMIS, () => setDoc(consigne(profGroupe1010), voulue(profGroupe1010)));
  await cas("un administrateur active puis désactive un serveur", PERMIS, async () => {
    await assertSucceeds(setDoc(consigne(profGroupe1010), voulue(profGroupe1010)));
    return setDoc(consigne(profGroupe1010), voulue(profGroupe1010, { actif: false }));
  });
  await cas("un administrateur demande une mise à jour", PERMIS, () => setDoc(consigne(profGroupe1010, "SERVEUR-A__maj"), maj(profGroupe1010)));
  await cas("un administrateur liste les consignes", PERMIS, () => getDocs(collection(db(profGroupe1010), "serveursConsigne")));
  await cas("un enseignant (pas administrateur) active un serveur", REFUSE, () => setDoc(consigne(profGroupe2020), voulue(profGroupe2020)));
  await cas("un enseignant (pas administrateur) demande une mise à jour", REFUSE, () => setDoc(consigne(profGroupe2020, "SERVEUR-A__maj"), maj(profGroupe2020)));
  await cas("un enseignant (pas administrateur) lit une consigne", REFUSE, () => getDoc(consigne(profGroupe2020)));
  await cas("A active un serveur", REFUSE, () => setDoc(consigne(etudiantA), voulue(etudiantA)));
  await cas("A lit une consigne", REFUSE, () => getDoc(consigne(etudiantA)));
  await cas("consigne avec une commande", REFUSE, () => setDoc(consigne(profGroupe1010), voulue(profGroupe1010, { commande: "rm" })));
  await cas("consigne sans booléen", REFUSE, () => setDoc(consigne(profGroupe1010), voulue(profGroupe1010, { actif: "oui" })));
  await cas("consigne sans « actif »", REFUSE, () => setDoc(consigne(profGroupe1010), maj(profGroupe1010)));
  await cas("consigne au nom d'un autre", REFUSE, () => setDoc(consigne(profGroupe1010), voulue(profGroupe2020)));
  await cas("consigne datée par le client", REFUSE, () => setDoc(consigne(profGroupe1010), voulue(profGroupe1010, { le: heureClient() })));
  await cas("consigne pour un autre document", REFUSE, () => setDoc(consigne(profGroupe1010, "SERVEUR-A__2"), voulue(profGroupe1010)));
  await cas("mise à jour avec un champ de plus", REFUSE, () => setDoc(consigne(profGroupe1010, "SERVEUR-A__maj"), maj(profGroupe1010, { branche: "x" })));
  await cas("un administrateur écrit un autre document de demande", REFUSE, () => setDoc(doc(db(profGroupe1010), "serveursDemande", "autre"), verification()));
}

// ── Contenu du cours modifié dans les éditeurs (auto-évaluations, traces, notions) ──────

for (const [collectionContenu, nom, idContenu] of [["questionnaires", "questionnaire", "r04"], ["tracesCours", "document de traces", "r04"], ["notionsCours", "document de notions", "session"]]) {
  groupe(`Contenu du cours : ${collectionContenu}`, "lu par toute personne inscrite, écrit par les enseignants seulement");
  const contenu = (p, plus = {}) => ({ donnees: '{"id":"r04"}', majLe: serverTimestamp(), majPar: p.identifiant, ...plus });
  const ref = (p, id = idContenu) => doc(db(p), collectionContenu, id);
  await cas(`un étudiant lit un ${nom} (même jamais enregistré)`, PERMIS, () => getDoc(ref(etudiantA)));
  await cas(`un visiteur sans session lit un ${nom}`, REFUSE, () => getDoc(doc(env.unauthenticatedContext().firestore(), collectionContenu, idContenu)));
  await cas(`un enseignant enregistre un ${nom}`, PERMIS, () => setDoc(ref(profGroupe1010), contenu(profGroupe1010)));
  await cas(`un étudiant enregistre un ${nom}`, REFUSE, () => setDoc(ref(etudiantA), contenu(etudiantA)));
  await cas("un enseignant enregistre au nom d'un autre", REFUSE, () => setDoc(ref(profGroupe1010), contenu(profGroupe2020)));
  await cas(`${nom} daté par le client`, REFUSE, () => setDoc(ref(profGroupe1010), contenu(profGroupe1010, { majLe: heureClient() })));
  await cas(`${nom} avec un champ de plus`, REFUSE, () => setDoc(ref(profGroupe1010), contenu(profGroupe1010, { note: "x" })));
  await cas(`${nom} trop volumineux`, REFUSE, () => setDoc(ref(profGroupe1010), contenu(profGroupe1010, { donnees: "x".repeat(900001) })));
  await cas(`identifiant de ${nom} inconnu`, REFUSE, () => setDoc(ref(profGroupe1010, "autre"), contenu(profGroupe1010)));
  await cas(`un enseignant supprime un ${nom}`, REFUSE, () => deleteDoc(ref(profGroupe1010)));
}

// ── profils (non-régression seulement) ────────────────────────────────────────

groupe("Profils", "non-régression des règles existantes");
await cas("un enseignant lit le profil de B", PERMIS, () => getDoc(doc(db(profGroupe1010), "profils", etudiantB.uid)));
await cas("A lit le profil de B", REFUSE, () => getDoc(doc(db(etudiantA), "profils", etudiantB.uid)));
{
  const profil = (c, plus = {}) => ({ identifiant: c.identifiant, surnom: "Prof Python", avatar: null, majLe: serverTimestamp(), ...plus });
  const ref = () => doc(db(profGroupe1010), "profils", profGroupe1010.uid);
  await cas("un enseignant crée son propre profil", PERMIS, () => setDoc(ref(), profil(profGroupe1010)));
  await cas("un enseignant relit son profil", PERMIS, () => getDoc(ref()));
  await cas("un enseignant écrit son profil au nom d'un autre", REFUSE, () => setDoc(ref(), profil(etudiantB)));
  await cas("un étudiant lit le profil d'un enseignant", REFUSE, () => getDoc(doc(db(etudiantA), "profils", profGroupe1010.uid)));
}

// ── preferences ──────────────────────────────────────────────────────────────

groupe("Préférences", "réglages d'affichage d'un·e enseignant·e");
{
  const ref = (c, uid = c.uid) => doc(db(c), "preferences", uid);
  const contenu = (plus = {}) => ({ exclureTests: false, majLe: serverTimestamp(), ...plus });
  await cas("un enseignant enregistre ses préférences", PERMIS, () => setDoc(ref(profGroupe1010), contenu()));
  await cas("un enseignant modifie ses préférences", PERMIS, () => setDoc(ref(profGroupe1010), contenu({ exclureTests: true })));
  await cas("un enseignant relit ses préférences", PERMIS, () => getDoc(ref(profGroupe1010)));
  await cas("un enseignant lit celles d'un collègue", REFUSE, () => getDoc(ref(profGroupe2020, profGroupe1010.uid)));
  await cas("un enseignant écrit celles d'un collègue", REFUSE, () => setDoc(ref(profGroupe2020, profGroupe1010.uid), contenu()));
  await cas("un étudiant enregistre des préférences", REFUSE, () => setDoc(ref(etudiantA), contenu()));
  await cas("préférence qui n'est pas un oui ou un non", REFUSE, () => setDoc(ref(profGroupe1010), contenu({ exclureTests: "non" })));
  await cas("préférences avec un champ de plus", REFUSE, () => setDoc(ref(profGroupe1010), contenu({ note: "x" })));
  await cas("préférences datées par le client", REFUSE, () => setDoc(ref(profGroupe1010), contenu({ majLe: heureClient() })));
}

console.log(`\n${reussis} réussis, ${echecs.length} échoués`);
if (echecs.length) console.log(`Échecs :\n${echecs.map((n) => `  - ${n}`).join("\n")}`);
await env.cleanup();
process.exit(echecs.length ? 1 : 0);
