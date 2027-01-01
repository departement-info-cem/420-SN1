/**
 * Tests des règles Firestore des ÉVALUATIONS EN CLASSE (../firestore.rules, section « Évaluations »).
 * Lancés par « npm test » après regles.test.mjs (voir lancer.mjs).
 *
 * EXIGENCES TESTÉES (PLAN-EVALUATIONS.md)
 * - Les étudiant·es ne lisent JAMAIS les réponses attendues (evalCorriges) avant d'avoir soumis, et seulement si
 *   l'évaluation permet la révélation (petits contrôles).
 * - Le contenu (sans réponses) n'est lisible que par un·e étudiant·e qui a rejoint la séance active de CETTE
 *   évaluation avec le bon code. Le code lui-même n'est lisible que par les enseignant·es.
 * - Une seule complétion : une soumission par étudiant·e et par évaluation, jamais modifiée par l'étudiant·e.
 * - Seul·e l'enseignant·e qui a lancé la séance la clôture et pose son code; il ou elle (ou un·e enseignant·e du
 *   groupe) lit et ré-écrit les soumissions.
 * - Machines : la machine déclare son état, seul·e un·e enseignant·e l'exclut (« faire quitter »).
 *
 * TÉMOINS : chaque refus a un cas permis qui ne diffère que par le point testé (voir regles.test.mjs).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import {
  arrayUnion,
  collection,
  deleteDoc,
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
  writeBatch,
} from "firebase/firestore";

setLogLevel("silent");

const ici = dirname(fileURLToPath(import.meta.url));
const env = await initializeTestEnvironment({
  projectId: "demo-sn1",
  firestore: { rules: readFileSync(process.env.REGLES ?? join(ici, "..", "firestore.rules"), "utf8"), host: "127.0.0.1", port: Number(process.env.PORT_FIRESTORE ?? 8080) },
});

const etudiantA = { uid: "uid-etudiant-a", identifiant: "e-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }; // groupe 1010
const etudiantB = { uid: "uid-etudiant-b", identifiant: "e-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }; // groupe 1010
const etudiantC = { uid: "uid-etudiant-c", identifiant: "e-cccccccccccccccccccccccccccccccc" }; // groupe 2020
const etudiantRetire = { uid: "uid-etudiant-x", identifiant: "e-ffffffffffffffffffffffffffffffff" }; // absent de la liste
const profLanceur = { uid: "uid-prof-1010", identifiant: "prof.1010@cegepmontpetit.ca" }; // groupes [1010], lance la séance
const profAutre = { uid: "uid-prof-2020", identifiant: "prof.2020@cegepmontpetit.ca" }; // groupes [2020]
const profSansCle = { uid: "uid-prof-3030", identifiant: "prof.3030@cegepmontpetit.ca" }; // groupes [3030], pas de clé
const admin = { uid: "uid-admin", identifiant: "admin.sn1@cegepmontpetit.ca" }; // administrateur, groupes []

const SESSION = "Sess1234abcd";
const CODE = "K7P4Q";
const SESSION_2 = "Sess5678efgh";
const CODE_2 = "M3R8T";
const MACHINE = "Mach1234abcd";
const EMPREINTE = "7F3A · 91C2 · 0B6E";

/** Contenu valide tel que l'éditeur l'enregistre. */
const contenuValide = (p, changements = {}) => ({
  titre: "Contrôle : conditions",
  categorie: "controle",
  nature: "sommative",
  consignes: "Réponds à chaque élément.",
  dureeMin: 15,
  revelerReponses: true,
  elements: [{ id: "q1", type: "question", points: 1, enonce: "Qu'affiche ce code ?", code: "print(1)" }],
  majLe: serverTimestamp(),
  majPar: p.identifiant,
  ...changements,
});

async function initialiser({ session = "active", participantA = true, soumissionA = false, reveler = true } = {}) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const t = Timestamp.now();
    const autoriser = (p, d) => setDoc(doc(db, "autorisations", p.identifiant), { ...d, ajouteLe: t });
    await autoriser(etudiantA, { role: "etudiant", groupe: "1010" });
    await autoriser(etudiantB, { role: "etudiant", groupe: "1010" });
    await autoriser(etudiantC, { role: "etudiant", groupe: "2020" });
    await autoriser(profLanceur, { role: "enseignant", groupes: ["1010"] });
    await autoriser(profAutre, { role: "enseignant", groupes: ["2020"] });
    await autoriser(profSansCle, { role: "enseignant", groupes: ["3030"] });
    await autoriser(admin, { role: "enseignant", groupes: [], admin: true });
    await setDoc(doc(db, "evalCles", profLanceur.identifiant), { jwk: "{}", empreinte: EMPREINTE, creeLe: t });
    await setDoc(doc(db, "evalCles", profAutre.identifiant), { jwk: "{}", empreinte: EMPREINTE, creeLe: t });
    for (const id of ["r04", "r05"]) {
      await setDoc(doc(db, "evalContenus", id), { ...contenuValide(profLanceur), revelerReponses: reveler, majLe: t });
      await setDoc(doc(db, "evalCorriges", id), { elements: { q1: { reponse: "1", explication: "…" } }, majLe: t });
    }
    if (session) {
      await setDoc(doc(db, "evalSession", profLanceur.identifiant), { id: SESSION, evaluation: "r04", par: profLanceur.identifiant, groupes: ["1010"], hote: "10.0.12.5", statut: session, lanceLe: t });
      await setDoc(doc(db, "evalCodes", profLanceur.identifiant), { code: CODE, session: SESSION });
      // Deuxième séance au même moment : autre enseignant·e, autre évaluation, autre code.
      await setDoc(doc(db, "evalSession", profAutre.identifiant), { id: SESSION_2, evaluation: "r05", par: profAutre.identifiant, groupes: ["2020"], hote: "10.0.12.6", statut: "active", lanceLe: t });
      await setDoc(doc(db, "evalCodes", profAutre.identifiant), { code: CODE_2, session: SESSION_2 });
      await setDoc(doc(db, "evalMachines", MACHINE), {
        session: SESSION, par: profLanceur.identifiant, identifiant: etudiantA.identifiant, etat: "en-cours", repondus: 1, total: 8, vuLe: t, exclue: false,
      });
    }
    if (participantA) {
      await setDoc(doc(db, "evalParticipants", etudiantA.uid), {
        session: SESSION, evaluation: "r04", par: profLanceur.identifiant, identifiant: etudiantA.identifiant, code: CODE, machine: MACHINE, rejointLe: t,
      });
    }
    if (soumissionA) {
      await setDoc(doc(db, "evalSoumissions", `r04__${etudiantA.uid}`), soumission(etudiantA, { soumisLe: t, majLe: t }));
    }
  });
}

const db = (p) => env.authenticatedContext(p.uid, { identifiant: p.identifiant }).firestore();
const heureClient = () => Timestamp.fromMillis(Date.now() - 60_000);

const participant = (p, changements = {}) => ({
  session: SESSION, evaluation: "r04", par: profLanceur.identifiant, identifiant: p.identifiant, code: CODE, machine: MACHINE, rejointLe: serverTimestamp(), ...changements,
});
const machine = (p, changements = {}) => ({
  session: SESSION, par: profLanceur.identifiant, identifiant: p.identifiant, etat: "attente-code", repondus: 0, total: 8, vuLe: serverTimestamp(), exclue: false, ...changements,
});
const soumission = (p, changements = {}) => ({
  evaluation: "r04",
  session: SESSION,
  uid: p.uid,
  identifiant: p.identifiant,
  groupe: p === etudiantC ? "2020" : "1010",
  par: profLanceur.identifiant,
  version: 1,
  donnees: "Y2hpZmZyw6k=",
  soumisLe: serverTimestamp(),
  majLe: serverTimestamp(),
  ...changements,
});
const refSoumission = (vu, p, evaluation = "r04") => doc(vu, "evalSoumissions", `${evaluation}__${p.uid}`);

let reussis = 0;
const echecs = [];
const PERMIS = true;
const REFUSE = false;

async function cas(nom, attendu, operation, etat) {
  await initialiser(etat);
  try {
    await (attendu ? assertSucceeds(operation()) : assertFails(operation()));
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (erreur) {
    echecs.push(nom);
    console.log(`  ✗ ${nom} (attendu : ${attendu ? "permis" : "refusé"}) ${erreur.message?.split("\n")[0] ?? ""}`);
  }
}
const groupe = (titre, intention) => console.log(`\n${titre} — ${intention}`);

// ── Clés publiques ─────────────────────────────────────────────────────────────
groupe("evalCles", "lues par toute personne autorisée, écrites par leur enseignant·e seulement");
const cle = (changements = {}) => ({ jwk: '{"kty":"RSA"}', empreinte: EMPREINTE, creeLe: serverTimestamp(), ...changements });
await cas("un·e étudiant·e lit la clé publique de l'enseignant·e", PERMIS, () => getDoc(doc(db(etudiantA), "evalCles", profLanceur.identifiant)));
await cas("une personne retirée de la liste lit la clé", REFUSE, () => getDoc(doc(db(etudiantRetire), "evalCles", profLanceur.identifiant)));
await cas("l'enseignant·e publie sa clé", PERMIS, () => setDoc(doc(db(profSansCle), "evalCles", profSansCle.identifiant), cle()));
await cas("l'enseignant·e publie une clé au nom d'un·e collègue", REFUSE, () => setDoc(doc(db(profSansCle), "evalCles", profAutre.identifiant), cle()));
await cas("un·e étudiant·e publie une clé à son nom", REFUSE, () => setDoc(doc(db(etudiantA), "evalCles", etudiantA.identifiant), cle()));
await cas("empreinte mal formée", REFUSE, () => setDoc(doc(db(profSansCle), "evalCles", profSansCle.identifiant), cle({ empreinte: "abc" })));
await cas("date fournie par le client", REFUSE, () => setDoc(doc(db(profSansCle), "evalCles", profSansCle.identifiant), cle({ creeLe: heureClient() })));

// ── Contenu et corrigé ─────────────────────────────────────────────────────────
groupe("evalContenus", "lu par les enseignant·es, et par un·e étudiant·e qui a rejoint la séance de cette évaluation");
await cas("un·e enseignant·e lit un contenu", PERMIS, () => getDoc(doc(db(profAutre), "evalContenus", "r05")));
await cas("A (a rejoint la séance r04) lit le contenu de r04", PERMIS, () => getDoc(doc(db(etudiantA), "evalContenus", "r04")));
await cas("A lit le contenu d'une autre évaluation (r05)", REFUSE, () => getDoc(doc(db(etudiantA), "evalContenus", "r05")));
await cas("B (n'a pas rejoint) lit le contenu de r04", REFUSE, () => getDoc(doc(db(etudiantB), "evalContenus", "r04")));
await cas("A lit le contenu de r04 après la clôture", REFUSE, () => getDoc(doc(db(etudiantA), "evalContenus", "r04")), { session: "cloture" });
await cas("A lit le contenu de r04 sans séance", REFUSE, () => getDoc(doc(db(etudiantA), "evalContenus", "r04")), { session: null });
await cas("un·e enseignant·e enregistre un contenu", PERMIS, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre)));
await cas("un·e étudiant·e enregistre un contenu", REFUSE, () => setDoc(doc(db(etudiantA), "evalContenus", "intra"), contenuValide(etudiantA)));
await cas("contenu : catégorie inconnue", REFUSE, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre, { categorie: "examen" })));
await cas("contenu : nature inconnue", REFUSE, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre, { nature: "notee" })));
await cas("contenu : durée prévue absente (null) acceptée", PERMIS, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre, { dureeMin: null })));
await cas("contenu : durée prévue négative", REFUSE, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre, { dureeMin: -5 })));
await cas("contenu : auteur·e falsifié·e", REFUSE, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre, { majPar: profLanceur.identifiant })));
await cas("contenu : identifiant invalide", REFUSE, () => setDoc(doc(db(profAutre), "evalContenus", "Intra Finale"), contenuValide(profAutre)));
await cas("contenu : champ de plus (réponses glissées dans le contenu)", REFUSE, () => setDoc(doc(db(profAutre), "evalContenus", "intra"), contenuValide(profAutre, { reponses: {} })));

groupe("evalCorriges", "jamais lu par un·e étudiant·e avant sa soumission, et seulement si la révélation est permise");
await cas("un·e enseignant·e lit un corrigé", PERMIS, () => getDoc(doc(db(profAutre), "evalCorriges", "r04")));
await cas("A, en cours d'évaluation, lit le corrigé", REFUSE, () => getDoc(doc(db(etudiantA), "evalCorriges", "r04")));
await cas("A, après sa soumission, lit le corrigé (révélation permise)", PERMIS, () => getDoc(doc(db(etudiantA), "evalCorriges", "r04")), { soumissionA: true });
await cas("A, après sa soumission, lit le corrigé (révélation interdite : intra)", REFUSE, () => getDoc(doc(db(etudiantA), "evalCorriges", "r04")), { soumissionA: true, reveler: false });
await cas("A, après sa soumission de r04, lit le corrigé de r05", REFUSE, () => getDoc(doc(db(etudiantA), "evalCorriges", "r05")), { soumissionA: true });
await cas("un·e enseignant·e enregistre un corrigé", PERMIS, () => setDoc(doc(db(profAutre), "evalCorriges", "intra"), { elements: {}, majLe: serverTimestamp() }));
await cas("un·e étudiant·e enregistre un corrigé", REFUSE, () => setDoc(doc(db(etudiantA), "evalCorriges", "intra"), { elements: {}, majLe: serverTimestamp() }));

// ── Séance et code ─────────────────────────────────────────────────────────────
groupe("evalSession / evalCodes", "lancée avec son code dans un même lot, clôturée et fermée par son enseignant·e");
const lancer = (p, changementsSession = {}, code = CODE, id = p.identifiant) => {
  const vu = db(p);
  const lot = writeBatch(vu);
  lot.set(doc(vu, "evalSession", id), { id: SESSION, evaluation: "r04", par: p.identifiant, groupes: [], hote: "10.0.12.5", statut: "active", lanceLe: serverTimestamp(), ...changementsSession });
  lot.set(doc(vu, "evalCodes", id), { code, session: changementsSession.id ?? SESSION });
  return lot.commit();
};
await cas("l'enseignant·e lance une séance avec son code", PERMIS, () => lancer(profLanceur), { session: null });
await cas("lancer une séance pendant celle d'un·e collègue", PERMIS, async () => {
  await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "evalSession", profAutre.identifiant)));
  return lancer(profAutre, { groupes: ["2020"], evaluation: "r05" }, CODE_2);
});
await cas("lancer une deuxième séance quand la sienne est en cours", REFUSE, () => lancer(profLanceur, { id: "NouvelleSeance1" }));
await cas("lancer pour ses groupes", PERMIS, () => lancer(profLanceur, { groupes: ["1010"] }), { session: null });
await cas("lancer pour le groupe d'un·e collègue", REFUSE, () => lancer(profLanceur, { groupes: ["1010", "2020"] }), { session: null });
await cas("lancer à la place d'un·e collègue (son document)", REFUSE, () => lancer(profLanceur, {}, CODE, profAutre.identifiant), { session: null });
await cas("lancer sous l'ancien identifiant « active »", REFUSE, () => lancer(profLanceur, {}, CODE, "active"), { session: null });
await cas("lancer sans clé publique", REFUSE, () => lancer(profSansCle), { session: null });
await cas("lancer une évaluation sans contenu", REFUSE, () => lancer(profLanceur, { evaluation: "inconnue" }), { session: null });
await cas("lancer au nom d'un·e collègue", REFUSE, () => lancer(profLanceur, { par: profAutre.identifiant }), { session: null });
await cas("code de 6 caractères", REFUSE, () => lancer(profLanceur, {}, "K7P4QM"), { session: null });
await cas("code avec un caractère ambigu (O)", REFUSE, () => lancer(profLanceur, {}, "K7P4O"), { session: null });
await cas("un·e étudiant·e lance une séance", REFUSE, () => lancer(etudiantA), { session: null });
await cas("un·e étudiant·e lit la séance (sans le code)", PERMIS, () => getDoc(doc(db(etudiantB), "evalSession", profLanceur.identifiant)));
await cas("un visiteur non connecté voit qu'une séance est en cours", PERMIS, () => getDocs(collection(env.unauthenticatedContext().firestore(), "evalSession")));
await cas("un visiteur non connecté lit le code", REFUSE, () => getDoc(doc(env.unauthenticatedContext().firestore(), "evalCodes", profLanceur.identifiant)));
await cas("un·e étudiant·e lit le code", REFUSE, () => getDoc(doc(db(etudiantB), "evalCodes", profLanceur.identifiant)));
await cas("l'enseignant·e lit le code de sa séance", PERMIS, () => getDoc(doc(db(profLanceur), "evalCodes", profLanceur.identifiant)));
await cas("un·e enseignant·e lit le code d'un·e collègue", REFUSE, () => getDoc(doc(db(profAutre), "evalCodes", profLanceur.identifiant)));
await cas("un·e collègue remplace le code de la séance", REFUSE, () => setDoc(doc(db(profAutre), "evalCodes", profLanceur.identifiant), { code: "AAAAA", session: SESSION }));
const cloturer = (p, changements = {}) => updateDoc(doc(db(p), "evalSession", profLanceur.identifiant), { statut: "cloture", clotureLe: serverTimestamp(), ...changements });
await cas("l'enseignant·e de la séance la clôture", PERMIS, () => cloturer(profLanceur));
await cas("un·e collègue clôture la séance", REFUSE, () => cloturer(profAutre));
await cas("clôture qui change aussi l'évaluation", REFUSE, () => cloturer(profLanceur, { evaluation: "r05" }));
await cas("l'enseignant·e de la séance la ferme (suppression)", PERMIS, () => deleteDoc(doc(db(profLanceur), "evalSession", profLanceur.identifiant)));
await cas("un·e collègue ferme la séance", REFUSE, () => deleteDoc(doc(db(profAutre), "evalSession", profLanceur.identifiant)));
await cas("un·e administrateur·rice ferme une séance oubliée", PERMIS, () => deleteDoc(doc(db(admin), "evalSession", profLanceur.identifiant)));

// ── Blocage des notes de l'aide-mémoire ────────────────────────────────────────
groupe("blocageNotes / notesAideMemoire", "mesure commune : activée au lancement d'un examen, levée par n'importe quel·le enseignant·e; les notes restent lisibles");
const etatNotes = (p) => doc(db(p), "blocageNotes", "etat");
const blocage = (p, changements = {}) => ({ actif: true, evaluation: "r04", titre: "Intra", depuis: serverTimestamp(), par: p.identifiant, groupes: ["1010"], leveLe: null, levePar: null, ...changements });
const poserBlocage = (actif) =>
  env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "blocageNotes", "etat"), blocage(profLanceur, { actif, ...(actif ? {} : { leveLe: Timestamp.now(), levePar: profAutre.identifiant }) })));
const notesA = (p = etudiantA, changements = {}) => setDoc(doc(db(p), "notesAideMemoire", etudiantA.uid), { identifiant: p.identifiant, notes: { "rencontre1/bloc": "Ma note" }, majLe: serverTimestamp(), ...changements });
const lever = (p, changements = {}) => updateDoc(etatNotes(p), { actif: false, leveLe: serverTimestamp(), levePar: p.identifiant, ...changements });

await cas("A écrit ses notes (jamais de blocage)", PERMIS, () => notesA());
await cas("A écrit ses notes (blocage levé)", PERMIS, async () => (await poserBlocage(false), notesA()));
await cas("A crée ses notes pendant le blocage", REFUSE, async () => (await poserBlocage(true), notesA()));
await cas("A modifie ses notes pendant le blocage", REFUSE, async () => {
  await assertSucceeds(notesA());
  await poserBlocage(true);
  return notesA(etudiantA, { notes: { "rencontre1/bloc": "Triche" } });
});
await cas("un·e étudiant·e d'un autre groupe et d'un·e autre enseignant·e est bloqué·e aussi", REFUSE, async () => {
  await poserBlocage(true);
  return setDoc(doc(db(etudiantC), "notesAideMemoire", etudiantC.uid), { identifiant: etudiantC.identifiant, notes: {}, majLe: serverTimestamp() });
});
await cas("A lit ses notes pendant le blocage", PERMIS, async () => {
  await assertSucceeds(notesA());
  await poserBlocage(true);
  return getDoc(doc(db(etudiantA), "notesAideMemoire", etudiantA.uid));
});
await cas("A modifie sa feuille (épingler, classer) pendant le blocage", PERMIS, async () => {
  await poserBlocage(true);
  return setDoc(doc(db(etudiantA), "aideMemoires", etudiantA.uid), { identifiant: etudiantA.identifiant, version: 1, sections: [], modifieLe: 1, majLe: serverTimestamp() });
});
await cas("B lit les notes de A", REFUSE, async () => (await assertSucceeds(notesA()), getDoc(doc(db(etudiantB), "notesAideMemoire", etudiantA.uid))));
await cas("B écrit dans les notes de A", REFUSE, () => notesA(etudiantB));
await cas("notes avec un champ de plus", REFUSE, () => notesA(etudiantA, { autre: 1 }));
await cas("notes qui ne sont pas un dictionnaire", REFUSE, () => notesA(etudiantA, { notes: "texte" }));
await cas("un·e étudiant·e lit l'état du blocage", PERMIS, () => getDoc(etatNotes(etudiantA)));
await cas("un visiteur non connecté lit l'état du blocage", REFUSE, () => getDoc(doc(env.unauthenticatedContext().firestore(), "blocageNotes", "etat")));
await cas("un·e étudiant·e active le blocage", REFUSE, () => setDoc(etatNotes(etudiantA), blocage(etudiantA)));
await cas("un·e étudiant·e lève le blocage", REFUSE, async () => (await poserBlocage(true), lever(etudiantA)));
await cas("un·e étudiant·e supprime le blocage", REFUSE, async () => (await poserBlocage(true), deleteDoc(etatNotes(etudiantA))));
await cas("examen lancé et notes bloquées dans un même lot", PERMIS, () => {
  const vu = db(profLanceur);
  const lot = writeBatch(vu);
  lot.set(doc(vu, "evalSession", profLanceur.identifiant), { id: SESSION, evaluation: "r04", par: profLanceur.identifiant, groupes: ["1010"], hote: "10.0.12.5", statut: "active", lanceLe: serverTimestamp() });
  lot.set(doc(vu, "evalCodes", profLanceur.identifiant), { code: CODE, session: SESSION });
  lot.set(doc(vu, "blocageNotes", "etat"), blocage(profLanceur));
  return lot.commit();
}, { session: null });
await cas("bloquer de nouveau après une levée", PERMIS, async () => (await poserBlocage(false), setDoc(etatNotes(profAutre), blocage(profAutre))));
await cas("bloquer au nom d'un·e collègue", REFUSE, () => setDoc(etatNotes(profAutre), blocage(profLanceur)));
await cas("examen d'un·e collègue pendant le blocage : groupe ajouté", PERMIS, async () => (await poserBlocage(true), updateDoc(etatNotes(profAutre), { groupes: arrayUnion("2020") })));
await cas("retirer un groupe déjà noté", REFUSE, async () => (await poserBlocage(true), updateDoc(etatNotes(profAutre), { groupes: ["2020"] })));
await cas("un·e collègue lève le blocage", PERMIS, async () => (await poserBlocage(true), lever(profAutre)));
await cas("lever au nom d'un·e collègue", REFUSE, async () => (await poserBlocage(true), lever(profAutre, { levePar: profLanceur.identifiant })));
await cas("après la levée, A modifie ses notes", PERMIS, async () => {
  await poserBlocage(true);
  await assertSucceeds(lever(profAutre));
  return notesA();
});

// ── Rejoindre ──────────────────────────────────────────────────────────────────
groupe("evalParticipants", "accepté seulement avec le code de la séance active");
const rejoindre = (p, changements) => setDoc(doc(db(p), "evalParticipants", p.uid), participant(p, changements));
await cas("B rejoint avec le bon code", PERMIS, () => rejoindre(etudiantB));
await cas("B rejoint avec un mauvais code", REFUSE, () => rejoindre(etudiantB, { code: "AAAAA" }));
const seance2 = { session: SESSION_2, evaluation: "r05", par: profAutre.identifiant, code: CODE_2 };
await cas("C rejoint l'autre séance avec son code", PERMIS, () => rejoindre(etudiantC, seance2));
await cas("B rejoint l'autre séance avec son code (rattrapage)", PERMIS, () => rejoindre(etudiantB, seance2));
await cas("C rejoint l'autre séance avec le code de la première", REFUSE, () => rejoindre(etudiantC, { ...seance2, code: CODE }));
await cas("C mêle les deux séances (par de l'une, séance de l'autre)", REFUSE, () => rejoindre(etudiantC, { ...seance2, session: SESSION, evaluation: "r04" }));
await cas("B rejoint une autre séance", REFUSE, () => rejoindre(etudiantB, { session: "Autre12345" }));
await cas("B rejoint une autre évaluation", REFUSE, () => rejoindre(etudiantB, { evaluation: "r05" }));
await cas("B rejoint après la clôture", REFUSE, () => rejoindre(etudiantB), { session: "cloture" });
await cas("B rejoint au nom de A", REFUSE, () => setDoc(doc(db(etudiantB), "evalParticipants", etudiantA.uid), participant(etudiantA)));
await cas("une personne retirée de la liste rejoint", REFUSE, () => rejoindre(etudiantRetire));
await cas("rejointLe fourni par le client", REFUSE, () => rejoindre(etudiantB, { rejointLe: heureClient() }));

// ── Machines ───────────────────────────────────────────────────────────────────
groupe("evalMachines", "la machine déclare son état; seul·e un·e enseignant·e l'exclut");
const MACHINE_B = "MachB1234abcd";
await cas("B déclare sa machine", PERMIS, () => setDoc(doc(db(etudiantB), "evalMachines", MACHINE_B), machine(etudiantB)));
await cas("B déclare sa machine déjà exclue = false requis", REFUSE, () => setDoc(doc(db(etudiantB), "evalMachines", MACHINE_B), machine(etudiantB, { exclue: true })));
await cas("B déclare une machine au courriel de A", REFUSE, () => setDoc(doc(db(etudiantB), "evalMachines", MACHINE_B), machine(etudiantA)));
await cas("B déclare une machine sans séance", REFUSE, () => setDoc(doc(db(etudiantB), "evalMachines", MACHINE_B), machine(etudiantB)), { session: null });
await cas("progression impossible (9 / 8)", REFUSE, () => setDoc(doc(db(etudiantB), "evalMachines", MACHINE_B), machine(etudiantB, { repondus: 9 })));
await cas("A met à jour sa progression", PERMIS, () => setDoc(doc(db(etudiantA), "evalMachines", MACHINE), machine(etudiantA, { etat: "en-cours", repondus: 5 })));
await cas("A lève lui-même son exclusion", REFUSE, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "evalMachines", MACHINE), { exclue: true }));
  return setDoc(doc(db(etudiantA), "evalMachines", MACHINE), machine(etudiantA, { exclue: false }));
});
await cas("la machine exclue de A passe à l'autre séance, exclusion levée", PERMIS, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "evalMachines", MACHINE), { exclue: true }));
  return setDoc(doc(db(etudiantA), "evalMachines", MACHINE), machine(etudiantA, { session: SESSION_2, par: profAutre.identifiant }));
});
const progres = { etat: "en-cours", repondus: 6, total: 8, vuLe: serverTimestamp() };
await cas("A met à jour sa progression sans renvoyer toute la fiche", PERMIS, () => updateDoc(doc(db(etudiantA), "evalMachines", MACHINE), progres));
await cas("… même exclue (l'exclusion reste)", PERMIS, async () => {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), "evalMachines", MACHINE), { exclue: true }));
  return updateDoc(doc(db(etudiantA), "evalMachines", MACHINE), progres);
});
await cas("B met à jour ainsi la fiche d'A", REFUSE, () => updateDoc(doc(db(etudiantB), "evalMachines", MACHINE), progres));
await cas("machine : séance et enseignant·e qui ne vont pas ensemble", REFUSE, () => setDoc(doc(db(etudiantB), "evalMachines", MACHINE_B), machine(etudiantB, { par: profAutre.identifiant })));
await cas("un·e enseignant·e exclut une machine de la séance d'un·e collègue", REFUSE, () => updateDoc(doc(db(profAutre), "evalMachines", MACHINE), { exclue: true }));
await cas("un·e enseignant·e supprime une machine de la séance d'un·e collègue", REFUSE, () => deleteDoc(doc(db(profAutre), "evalMachines", MACHINE)));
await cas("l'enseignant·e supprime une machine de sa séance", PERMIS, () => deleteDoc(doc(db(profLanceur), "evalMachines", MACHINE)));
await cas("l'enseignant·e exclut une machine de sa séance", PERMIS, () => updateDoc(doc(db(profLanceur), "evalMachines", MACHINE), { exclue: true }));
await cas("un·e enseignant·e change aussi l'état d'une machine", REFUSE, () => updateDoc(doc(db(profLanceur), "evalMachines", MACHINE), { exclue: true, etat: "soumis" }));
await cas("un·e étudiant·e liste les machines", REFUSE, () => getDocs(collection(db(etudiantB), "evalMachines")));
await cas("un·e enseignant·e liste les machines", PERMIS, () => getDocs(collection(db(profAutre), "evalMachines")));

// ── Soumissions ────────────────────────────────────────────────────────────────
groupe("evalSoumissions", "une seule par étudiant·e et par évaluation, chiffrée pour l'enseignant·e de la séance");
const soumettre = (p, changements, id = `r04__${p.uid}`) => setDoc(doc(db(p), "evalSoumissions", id), soumission(p, changements));
await cas("A soumet pendant la séance", PERMIS, () => soumettre(etudiantA));
await cas("A soumet dans l'autre séance sans l'avoir rejointe", REFUSE, () => soumettre(etudiantA, { session: SESSION_2, evaluation: "r05", par: profAutre.identifiant }, `r05__${etudiantA.uid}`));
await cas("A soumet à la clôture", PERMIS, () => soumettre(etudiantA), { session: "cloture" });
await cas("A soumet sans séance", REFUSE, () => soumettre(etudiantA), { session: null });
await cas("B soumet sans avoir rejoint", REFUSE, () => soumettre(etudiantB));
await cas("A soumet une deuxième fois", REFUSE, () => soumettre(etudiantA), { soumissionA: true });
await cas("A soumet sous l'identifiant de B", REFUSE, () => soumettre(etudiantA, {}, `r04__${etudiantB.uid}`));
await cas("A soumet en se déclarant d'un autre groupe", REFUSE, () => soumettre(etudiantA, { groupe: "2020" }));
await cas("A chiffre pour une autre personne que l'enseignant·e de la séance", REFUSE, () => soumettre(etudiantA, { par: profAutre.identifiant }));
await cas("A soumet pour une autre évaluation", REFUSE, () => soumettre(etudiantA, { evaluation: "r05" }, `r05__${etudiantA.uid}`));
await cas("soumisLe fourni par le client", REFUSE, () => soumettre(etudiantA, { soumisLe: heureClient() }));
await cas("A vérifie s'il a déjà soumis (document absent)", PERMIS, () => getDoc(refSoumission(db(etudiantA), etudiantA)));
await cas("A relit sa soumission", PERMIS, () => getDoc(refSoumission(db(etudiantA), etudiantA)), { soumissionA: true });
await cas("B lit la soumission de A", REFUSE, () => getDoc(refSoumission(db(etudiantB), etudiantA)), { soumissionA: true });
await cas("A modifie sa soumission", REFUSE, () => updateDoc(refSoumission(db(etudiantA), etudiantA), { donnees: "autre" }), { soumissionA: true });
await cas("l'enseignant·e de la séance liste ses soumissions", PERMIS,
  () => getDocs(query(collection(db(profLanceur), "evalSoumissions"), where("par", "==", profLanceur.identifiant))), { soumissionA: true });
await cas("un·e enseignant·e liste les soumissions de son groupe", PERMIS,
  () => getDocs(query(collection(db(profLanceur), "evalSoumissions"), where("groupe", "==", "1010"))), { soumissionA: true });
await cas("un·e enseignant·e d'un autre groupe lit la soumission de A", REFUSE, () => getDoc(refSoumission(db(profAutre), etudiantA)), { soumissionA: true });
await cas("un·e enseignant·e liste toutes les soumissions sans filtre", REFUSE, () => getDocs(collection(db(profAutre), "evalSoumissions")), { soumissionA: true });
await cas("l'enseignant·e ré-écrit la soumission (note ajustée)", PERMIS,
  () => updateDoc(refSoumission(db(profLanceur), etudiantA), { donnees: "bm91dmVhdQ==", majLe: serverTimestamp() }), { soumissionA: true });
await cas("l'enseignant·e change l'auteur·e d'une soumission", REFUSE,
  () => updateDoc(refSoumission(db(profLanceur), etudiantA), { uid: etudiantB.uid, majLe: serverTimestamp() }), { soumissionA: true });
await cas("un·e enseignant·e d'un autre groupe ré-écrit la soumission", REFUSE,
  () => updateDoc(refSoumission(db(profAutre), etudiantA), { donnees: "x", majLe: serverTimestamp() }), { soumissionA: true });

console.log(`\n${reussis} réussis, ${echecs.length} échoués`);
if (echecs.length) console.log(`Échecs :\n${echecs.map((n) => `  - ${n}`).join("\n")}`);
await env.cleanup();
process.exit(echecs.length ? 1 : 0);
