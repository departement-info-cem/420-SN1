/**
 * Accès à Firebase. Ce module n'est importé que dynamiquement (voir chargerServices dans CompteContext) :
 * le SDK Firebase n'est donc ni exécuté au build (SSR) ni téléchargé par les visiteurs non connectés.
 */
import { getApps, initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  GithubAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  count,
  doc,
  type DocumentData,
  type DocumentSnapshot,
  getDoc,
  getDocFromServer,
  deleteDoc,
  deleteField,
  getDocs,
  getDocsFromCache,
  getDocsFromServer,
  getCountFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Query,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  terminate,
  Timestamp,
  updateDoc,
  writeBatch,
  clearIndexedDbPersistence,
  where,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { normaliserExercice } from "../Exercices/normaliser";
import { ecouterDelta, type CopieExercices, type SourceExercices } from "../Exercices/ecouteDelta";
import { normaliserEvenement, type Evenement, type EvenementLu } from "../Journal/journal";
import type { DocumentsBruts } from "../Confidentialite/mesDonnees";
import { noterIdentite } from "../Identites/magasin";
import { chiffrerIdentite, estIdentiteChiffree, partagerIdentite, type Destinataire, type Identite, type IdentiteChiffree } from "../Identites/chiffrement";
import type { BlocageNotes } from "../Evaluations/blocageNotes";
import type { Consentement, EtatNotion, ExerciceDoc, RemarqueEtat, StatutIag } from "../Exercices/types";
import { normaliserBrouillon, type ActionRemarque, type Brouillon } from "../Validation/validation";
import {
  firebaseConfig,
  type Autorisation,
  type Profil,
} from "./config";

const app = getApps()[0] ?? initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "fr";
void setPersistence(auth, browserLocalPersistence);

/**
 * Cache Firestore persistant (IndexedDB) partagé entre les onglets : les lectures répétées
 * pendant une session sont servies depuis le disque au lieu de consommer le quota Firestore.
 * Si IndexedDB n'est pas disponible (navigation privée, quota), on retombe sur le cache en mémoire.
 * 100 Mo : le suivi des enseignants (écrans 8 et 9) garde tous les exercices de leurs groupes sur le disque; au-delà,
 * Firestore évince les plus anciens et le suivi le détecte (nombre de documents) puis les relit.
 */
function creerFirestore() {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager(), cacheSizeBytes: 100 * 1024 * 1024 }),
    });
  } catch (erreur) {
    console.warn("Cache persistant indisponible, cache en mémoire :", erreur);
    return getFirestore(app);
  }
}
const db = creerFirestore();

/**
 * Vide le cache local après la déconnexion : le compte suivant ne doit pas retrouver les données
 * du précédent. L'instance doit être terminée avant clearIndexedDbPersistence; on recharge la page
 * ensuite pour repartir d'une instance neuve.
 */
export async function viderCacheFirestore(): Promise<void> {
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (erreur) {
    console.warn("Vidage du cache Firestore impossible :", erreur);
  }
}

/**
 * Cache journalier dans localStorage : certaines lectures (autorisation, profil, consentement)
 * ne changent pas d'une visite à l'autre; on ne les refait qu'une fois par jour au lieu de à chaque page.
 * Les écritures qui touchent une donnée liée invalident immédiatement leur entrée.
 */
function jourCourant(): string {
  return new Date().toISOString().slice(0, 10);
}

function lireCacheJournalier<T>(cle: string): { v: T | null } | null {
  try {
    const brut = window.localStorage.getItem(`sn1-cache-journalier-v2-${cle}`);
    if (brut === null) return null;
    const entree = JSON.parse(brut) as { j: string; v: T | null };
    return entree.j === jourCourant() ? { v: entree.v } : null;
  } catch {
    return null;
  }
}

function ecrireCacheJournalier<T>(cle: string, v: T | null): void {
  try {
    window.localStorage.setItem(`sn1-cache-journalier-v2-${cle}`, JSON.stringify({ j: jourCourant(), v }));
  } catch {
    /* localStorage plein ou indisponible : on relira Firestore demain */
  }
}

function effacerCacheJournalier(cle: string): void {
  try {
    window.localStorage.removeItem(`sn1-cache-journalier-v2-${cle}`);
  } catch {
    /* rien à faire */
  }
}

async function avecCacheJournalier<T>(cle: string, charger: () => Promise<T | null>, nullValide = true): Promise<T | null> {
  const cache = lireCacheJournalier<T>(cle);
  if (cache !== null) return cache.v;
  const valeur = await charger();
  // `nullValide` : une absence (null) peut être légitime (profil pas encore créé) ou transitoire
  // (autorisation pas encore accordée) — dans le second cas, mieux vaut ne pas la mémoriser.
  if (valeur !== null || nullValide) ecrireCacheJournalier(cle, valeur);
  return valeur;
}

export type { User };

export function ecouterSession(rappel: (utilisateur: User | null) => void): () => void {
  return onAuthStateChanged(auth, rappel);
}

/**
 * Adresse du Cégep retenue à la connexion, copiée dans le jeton par la fonction de blocage (functions/index.js).
 * C'est elle qui compte, pas l'adresse du compte Firebase, qui peut être l'adresse personnelle de GitHub.
 */
export async function lireCourrielSession(utilisateur: User): Promise<string | null> {
  const jeton = await utilisateur.getIdTokenResult();
  const identifiant = jeton.claims.identifiant;
  return typeof identifiant === "string" ? identifiant : null;
}

// ── Connexion GitHub ───────────────────────────────────────────────────────────

export async function connecterGitHub(): Promise<void> {
  const fournisseur = new GithubAuthProvider();
  // Lecture des adresses du compte, y compris privées : la fonction de blocage y cherche l'adresse du Cégep.
  fournisseur.addScope("user:email");
  fournisseur.setCustomParameters({ allow_signup: "true" });
  await signInWithPopup(auth, fournisseur);
}

/** L'utilisateur a fermé la fenêtre GitHub : ce n'est pas une erreur à afficher. */
export function estAnnulation(erreur: unknown): boolean {
  const code = (erreur as { code?: string })?.code;
  return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request";
}

export function deconnecter(): Promise<void> {
  return signOut(auth);
}

/**
 * Message lisible pour une erreur Firebase Auth. Les refus de la fonction de blocage (functions/index.js)
 * arrivent sous la forme d'une auth/internal-error dont le message contient le JSON renvoyé par la fonction.
 */
export function messageErreur(erreur: unknown): string {
  const code = (erreur as { code?: string })?.code ?? "";
  const message = (erreur as { message?: string })?.message ?? "";
  // Le refus peut être emballé plusieurs fois (JSON dans une chaîne JSON, surtout avec signInWithPopup) :
  // on déballe jusqu'au message le plus intérieur.
  let texte = message;
  let refus: string | null = null;
  for (let i = 0; i < 4; i++) {
    const trouve = texte.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (!trouve) break;
    try {
      refus = JSON.parse(`"${trouve[1]}"`) as string;
    } catch {
      refus = trouve[1];
    }
    texte = refus;
  }
  if (refus) {
    console.warn("Connexion refusée :", erreur);
    return refus.replace(/^HTTP Cloud Function returned an error:\s*/i, "");
  }
  switch (code) {
    case "auth/too-many-requests":
    case "auth/quota-exceeded":
      return "Trop de demandes. Réessaie dans quelques minutes.";
    case "auth/network-request-failed":
      return "Impossible de joindre le serveur. Vérifie ta connexion Internet.";
    case "permission-denied":
      return "Accès refusé.";
    case "auth/popup-blocked":
      return "Ton navigateur a bloqué la fenêtre de connexion. Autorise les fenêtres surgissantes pour ce site, puis réessaie.";
    case "auth/account-exists-with-different-credential":
      return "L'adresse principale de ton compte GitHub est déjà utilisée par un autre compte du site. Demande à ton enseignant·e de supprimer l'ancien compte.";
    case "auth/operation-not-allowed":
      return "La connexion avec GitHub n'est pas activée dans Firebase (Authentication → Sign-in method).";
    case "auth/unauthorized-domain":
      return "Ce domaine n'est pas autorisé dans Firebase (Authentication → Paramètres → Domaines autorisés).";
    default:
      console.error("Erreur Firebase Auth :", erreur);
      return `Une erreur inattendue est survenue (${code || "inconnue"}). Réessaie plus tard.`;
  }
}

// ── Autorisations (gérées par les enseignants dans la console Firebase) ───────

export async function lireAutorisation(identifiant: string): Promise<Autorisation | null> {
  // Une fois par jour suffit; une autorisation accordée après le cache se verra demain (ou à la déconnexion).
  // `nullValide = false` : l'absence est transitoire (autorisation pas encore accordée) — mieux vaut ne pas la
  // mémoriser, sinon un étudiant ajouté en plein journée attendrait demain pour entrer.
  return avecCacheJournalier(
    `autorisation-${identifiant}`,
    async () => {
      const snap = await getDoc(doc(db, "autorisations", identifiant));
      return snap.exists() ? (snap.data() as Autorisation) : null;
    },
    false,
  );
}

/**
 * Autorisation relue sur le serveur (sans le cache journalier), puis remise dans le cache : appelée à l'ouverture de
 * l'espace enseignant, pour qu'un groupe assigné aujourd'hui (écran 18) soit vu sans se déconnecter.
 */
export async function lireAutorisationFraiche(identifiant: string): Promise<Autorisation | null> {
  const snap = await getDoc(doc(db, "autorisations", identifiant));
  const autorisation = snap.exists() ? (snap.data() as Autorisation) : null;
  if (autorisation) ecrireCacheJournalier(`autorisation-${identifiant}`, autorisation);
  return autorisation;
}

/**
 * Oublie le cache journalier d'une autorisation (appelé à la déconnexion, voir CompteContext) :
 * sans cela, un rôle changé en plein journée resterait affiché sur cette machine jusqu'à demain.
 */
export function oublierCacheAutorisation(identifiant?: string | null): void {
  if (identifiant) effacerCacheJournalier(`autorisation-${identifiant}`);
}

// ── Profils ────────────────────────────────────────────────────────────────────

export async function lireProfil(uid: string): Promise<Profil | null> {
  return avecCacheJournalier(`profil-${uid}`, async () => {
    const snap = await getDoc(doc(db, "profils", uid));
    return snap.exists() ? (snap.data() as Profil) : null;
  });
}

export async function enregistrerProfil(uid: string, profil: Profil): Promise<void> {
  await setDoc(doc(db, "profils", uid), { ...profil, majLe: serverTimestamp() });
  ecrireCacheJournalier(`profil-${uid}`, profil);
}

// ── Préférences des enseignant·es (src/components/MesGroupes/useExclureTests.ts) ──

/** null : rien d'enregistré. */
export async function lireExclureTests(uid: string): Promise<boolean | null> {
  const valeur = (await getDoc(doc(db, "preferences", uid))).data()?.exclureTests;
  return typeof valeur === "boolean" ? valeur : null;
}

export async function enregistrerExclureTests(uid: string, exclureTests: boolean): Promise<void> {
  await setDoc(doc(db, "preferences", uid), { exclureTests, majLe: serverTimestamp() });
}

// ── Aide-mémoire personnalisé (src/components/AideMemoire) ────────────────────

/**
 * Document aideMemoires/{uid} : lu et modifié par son propriétaire, lu par les enseignants de son groupe
 * (firestore.rules). Le courriel de la session y est ajouté : les règles s'en servent pour retrouver le groupe.
 */
export interface DonneesAideMemoire {
  version: 1;
  sections: unknown[];
  modifieLe: number;
}

/**
 * Suit l'aide-mémoire de la personne connectée (un autre onglet ou un autre appareil peut le modifier).
 * `donnees` est null si le document n'existe pas encore; `enAttente` signale l'écho local d'une écriture
 * pas encore confirmée par le serveur.
 */
export function ecouterAideMemoire(
  uid: string,
  rappel: (donnees: unknown | null, enAttente: boolean) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  return onSnapshot(
    doc(db, "aideMemoires", uid),
    (snap) => rappel(snap.exists() ? snap.data() : null, snap.metadata.hasPendingWrites),
    erreur,
  );
}

export function enregistrerAideMemoire(uid: string, identifiant: string, donnees: DonneesAideMemoire): Promise<void> {
  return setDoc(doc(db, "aideMemoires", uid), {
    identifiant,
    version: donnees.version,
    sections: donnees.sections,
    modifieLe: Math.round(donnees.modifieLe),
    majLe: serverTimestamp(),
  });
}

/**
 * Suit les notes de l'aide-mémoire (notesAideMemoire/{uid}); null si le document n'existe pas encore. L'écho local d'une
 * écriture et une absence lue dans le cache seulement sont ignorés.
 */
export function ecouterNotesAideMemoire(uid: string, rappel: (notes: unknown | null) => void, erreur: (erreur: unknown) => void): () => void {
  return onSnapshot(
    doc(db, "notesAideMemoire", uid),
    (snap) => {
      const donnees = snap.data();
      if (snap.metadata.hasPendingWrites || (!donnees && snap.metadata.fromCache)) return;
      rappel(donnees ? donnees.notes : null);
    },
    erreur,
  );
}

/** Refusé (permission-denied) pendant le blocage des notes. */
export function enregistrerNotesAideMemoire(uid: string, identifiant: string, notes: Record<string, string>): Promise<void> {
  return setDoc(doc(db, "notesAideMemoire", uid), { identifiant, notes, majLe: serverTimestamp() });
}

function versBlocageNotes(d: DocumentData): BlocageNotes {
  // Écho local : l'heure du serveur n'est pas encore connue.
  const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : Date.now());
  return {
    actif: d.actif === true,
    evaluation: String(d.evaluation ?? ""),
    titre: String(d.titre ?? ""),
    depuis: ms(d.depuis),
    par: String(d.par ?? ""),
    groupes: Array.isArray(d.groupes) ? d.groupes.filter((g: unknown): g is string => typeof g === "string") : [],
    leveLe: d.actif === true ? null : ms(d.leveLe),
    levePar: typeof d.levePar === "string" ? d.levePar : null,
  };
}

const refBlocageNotes = () => doc(db, "blocageNotes", "etat");

/** Suit le blocage des notes de l'aide-mémoire (../Evaluations/blocageNotes.ts); null : jamais activé. */
export function ecouterBlocageNotes(rappel: (b: BlocageNotes | null) => void, erreur: (erreur: unknown) => void): () => void {
  return onSnapshot(refBlocageNotes(), (snap) => rappel(snap.exists() ? versBlocageNotes(snap.data()) : null), erreur);
}

/** État relu sur le serveur, juste avant de lancer un examen. */
export async function lireBlocageNotes(): Promise<BlocageNotes | null> {
  const snap = await getDocFromServer(refBlocageNotes());
  return snap.exists() ? versBlocageNotes(snap.data()) : null;
}

/** Lève le blocage pour tous les groupes de tou·tes les enseignant·es. */
export function leverBlocageNotes(par: string): Promise<void> {
  return updateDoc(refBlocageNotes(), { actif: false, leveLe: serverTimestamp(), levePar: par });
}

// ── Progression : questionnaires d'auto-validation, traces interactives et tentatives d'exercices (src/components/Progression) ──

/** Sous-collection de progression/{uid} (garder synchronisé avec firestore.rules). */
export type TypeProgression = "questionnaires" | "traces" | "tentatives";

/**
 * Suit un exercice de la personne connectée : progression/{uid}/{type}/{id}.
 * `donnees` (le JSON de la sauvegarde du composant) est null si l'exercice n'a jamais été enregistré;
 * `enAttente` signale l'écho local d'une écriture pas encore confirmée par le serveur.
 */
export function ecouterProgression(
  uid: string,
  type: TypeProgression,
  id: string,
  rappel: (donnees: string | null, enAttente: boolean) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  return onSnapshot(
    doc(db, "progression", uid, type, id),
    (snap) => {
      const donnees = snap.exists() ? snap.data().donnees : null;
      rappel(typeof donnees === "string" ? donnees : null, snap.metadata.hasPendingWrites);
    },
    erreur,
  );
}

/**
 * Suit tous les questionnaires, ou toutes les traces, d'une personne (id → `donnees`) : ceux déjà lus viennent du cache, seuls ceux modifiés
 * depuis sont écoutés (et facturés). Préfixe « sn1-suivi- » : copie effacée à la déconnexion (effacerCopieSuivi).
 */
export function ecouterProgressions(uid: string, type: "questionnaires" | "traces", rappel: (sauvegardes: Map<string, string>) => void, erreur: (erreur: unknown) => void): () => void {
  return ecouterDelta(
    sourceDelta(collection(db, "progression", uid, type), `sn1-suivi-${type}-v1-${uid}`),
    (d) => {
      const donnees = (d as { donnees?: unknown }).donnees;
      return typeof donnees === "string" ? donnees : null;
    },
    rappel,
    erreur,
  );
}

/** Lit une fois la sauvegarde d'un·e étudiant·e (enseignant·es du groupe, voir firestore.rules); null si rien d'enregistré. */
export async function lireProgression(uid: string, type: TypeProgression, id: string): Promise<string | null> {
  const donnees = (await getDoc(doc(db, "progression", uid, type, id))).data()?.donnees;
  return typeof donnees === "string" ? donnees : null;
}

// La fiche progression/{uid} (courriel de la session) est écrite une fois par appareil : les règles s'en
// servent pour retrouver le groupe de l'étudiant quand un enseignant lit ses exercices. La trace est gardée
// dans localStorage (par appareil) pour ne pas réécrire la fiche à chaque nouvelle page ouverte.
function ficheDejaEcrite(uid: string): boolean {
  try {
    return window.localStorage.getItem(`sn1-fiche-${uid}`) !== null;
  } catch {
    return false;
  }
}

function marquerFicheEcrite(uid: string): void {
  try {
    window.localStorage.setItem(`sn1-fiche-${uid}`, "1");
  } catch {
    /* localStorage indisponible : la fiche sera réécrite, pas grave */
  }
}

/** Supprime les traces `sn1-fiche-*` des autres uid (appelé à la déconnexion); celui de la session est conservé. */
export function nettoyerFichesOrphelines(uidDeLaSession?: string | null): void {
  try {
    const aGarder: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const cle = window.localStorage.key(i);
      if (cle !== null && cle.startsWith("sn1-fiche-")) aGarder.push(cle);
    }
    for (const cle of aGarder) {
      if (uidDeLaSession != null && cle === `sn1-fiche-${uidDeLaSession}`) continue;
      window.localStorage.removeItem(cle);
    }
  } catch {
    /* rien à faire */
  }
}

export async function enregistrerProgression(
  uid: string,
  identifiant: string,
  type: TypeProgression,
  id: string,
  donnees: string,
): Promise<void> {
  if (!ficheDejaEcrite(uid)) {
    await setDoc(doc(db, "progression", uid), { identifiant, majLe: serverTimestamp() });
    marquerFicheEcrite(uid);
  }
  await setDoc(doc(db, "progression", uid, type, id), {
    version: 1,
    donnees,
    modifieLe: Date.now(),
    majLe: serverTimestamp(),
  });
}

// ── Journalisation ─────────────────────────────────────────────────────────────

/**
 * Événements journalisés dans journalisation/{auto} (types et lecture : ../Journal/journal.ts), lus par l'étudiant·e et
 * par les enseignants de son groupe (firestore.rules).
 */
export async function journaliser(uid: string, identifiant: string, evenement: Evenement): Promise<void> {
  await addDoc(collection(db, "journalisation"), {
    type: evenement.type,
    uid,
    identifiant,
    date: serverTimestamp(),
    details: evenement.details,
  });
}

/**
 * Suit le journal d'une personne (id → événement) : les événements déjà lus viennent du cache, seuls les nouveaux sont
 * facturés (un événement n'est jamais modifié). Préfixe « sn1-suivi- » : copie effacée à la déconnexion.
 */
export function ecouterJournal(identifiant: string, rappel: (journal: Map<string, EvenementLu>) => void, erreur: (erreur: unknown) => void): () => void {
  return ecouterDelta(
    sourceDelta(query(collection(db, "journalisation"), where("identifiant", "==", identifiant)), `sn1-suivi-journal-v1-${identifiant}`, "date"),
    normaliserEvenement,
    rappel,
    erreur,
  );
}

/**
 * Tout ce que la personne connectée peut lire sur elle-même (« Télécharger mes données », ../Confidentialite). Lu sur le
 * serveur, jamais dans le cache : hors connexion, mieux vaut un échec qu'un fichier incomplet. Nouvelle collection qui
 * contient des renseignements d'étudiant·es : l'ajouter ici (ou à NON_INCLUS) et dans effacerEtudiant (functions/enseignants.js).
 */
export async function lireMesDonnees(uid: string, identifiant: string): Promise<DocumentsBruts> {
  const un = async (...chemin: [string, ...string[]]) => (await getDocFromServer(doc(db, ...chemin))).data() ?? null;
  const liste = async (q: Query) => (await getDocsFromServer(q)).docs;
  const parId = async (type: string) => Object.fromEntries((await liste(collection(db, "progression", uid, type))).map((d) => [d.id, d.data()]));
  const miens = async (q: Query) => (await liste(q)).map((d) => d.data());
  const [autorisation, profil, questionnaires, traces, tentatives, exercices, aideMemoire, notesAideMemoire, consentement, historiqueConsentement, journal, avis, evaluation] =
    await Promise.all([
      un("autorisations", identifiant),
      un("profils", uid),
      parId("questionnaires"),
      parId("traces"),
      parId("tentatives"),
      parId("exercices"),
      un("aideMemoires", uid),
      un("notesAideMemoire", uid),
      un("consentements", uid),
      miens(collection(db, "consentements", uid, "historique")),
      miens(query(collection(db, "journalisation"), where("identifiant", "==", identifiant))),
      miens(query(collection(db, "retroactions"), where("uid", "==", uid))),
      un("evalParticipants", uid),
    ]);
  return {
    groupe: typeof autorisation?.groupe === "string" ? autorisation.groupe : null,
    profil, questionnaires, traces, tentatives, exercices, aideMemoire, notesAideMemoire, consentement, historiqueConsentement, journal, avis, evaluation,
  };
}

// ── Exercices de programmation (src/components/Exercices) ─────────────────────────

/**
 * Suit tous les exercices de la personne connectée : progression/{uid}/exercices/{id}.
 * Les documents sont écrits par le serveur (jamais par le site, voir firestore.rules); un document non conforme
 * est ignoré (l'exercice apparaît alors comme non commencé).
 */
export function ecouterExercices(
  uid: string,
  rappel: (exercices: Map<string, ExerciceDoc>) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  return ecouterDelta(sourceDelta(collection(db, "progression", uid, "exercices"), `sn1-exercices-v1-${uid}`), normaliserExercice, rappel, erreur);
}

/** Collection écoutée par delta (../Exercices/ecouteDelta.ts); `cle` : copie locale des identifiants et de la date vus. */
function sourceDelta(documents: Query, cle: string, champDate = "majLe"): SourceExercices {
  return {
    lireCopie: () => {
      try {
        const c = JSON.parse(window.localStorage.getItem(cle) ?? "null") as CopieExercices | null;
        return c && Array.isArray(c.ids) && typeof c.vu === "number" && typeof c.completeLe === "number" ? c : null;
      } catch {
        return null;
      }
    },
    ecrireCopie: (copie) => {
      try {
        window.localStorage.setItem(cle, JSON.stringify(copie));
      } catch {
        /* localStorage indisponible : lecture complète à la prochaine visite */
      }
    },
    lireCache: async () => (await getDocsFromCache(documents)).docs,
    ecouter: (depuis, recevoir, echec) =>
      onSnapshot(
        depuis === null ? documents : query(documents, where(champDate, ">", Timestamp.fromMillis(depuis))),
        { includeMetadataChanges: true },
        (snap) => recevoir(snap.docChanges(), !snap.metadata.fromCache),
        echec,
      ),
    maintenant: () => Date.now(),
    champDate,
  };
}

function exercicesDe(docs: { id: string; data: () => unknown }[]): Map<string, ExerciceDoc> {
  const exercices = new Map<string, ExerciceDoc>();
  for (const d of docs) {
    const exercice = normaliserExercice(d.data());
    if (exercice) exercices.set(d.id, exercice);
  }
  return exercices;
}

/** Exercices d'un étudiant, pour un enseignant de son groupe (uid : voir trouverUidEtudiant). */
export async function lireExercicesEtudiant(uid: string): Promise<Map<string, ExerciceDoc>> {
  const snap = await getDocs(collection(db, "progression", uid, "exercices"));
  return exercicesDe(snap.docs);
}

// ── Suivi des activités par les enseignants (écrans 8 et 9, src/components/Exercices/suiviDonnees.ts) ──────────

function millisDe(valeur: unknown): number {
  const v = valeur as { toMillis?: () => number } | null | undefined;
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
}

/** Entrée de l'index suiviGroupes/{groupe} : date du dernier exercice écrit (ms) et dépôt GitHub de l'étudiant. */
export interface EntreeSuivi {
  majLe: number;
  /** Nom du dépôt, chiffré par le serveur (nomsDepots). */
  depotChiffre?: string;
}

/**
 * Suit l'index du suivi d'un groupe (un seul petit document, écrit par le serveur après chaque exercice) : il dit QUELS
 * étudiants ont changé et quand. Une écoute coûte une lecture à l'ouverture (souvent servie par le cache si l'écoute
 * a été reprise depuis moins de 30 minutes), puis une par changement. Index absent : Map vide.
 */
export function ecouterSuiviGroupe(
  groupe: string,
  rappel: (index: Map<string, EntreeSuivi>, retraitLe: number, consentements: Map<string, boolean | null>) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  return onSnapshot(
    doc(db, "suiviGroupes", groupe),
    (snap) => {
      const index = new Map<string, EntreeSuivi>();
      const etudiants = (snap.exists() ? snap.data().etudiants : null) as Record<string, Record<string, unknown>> | null;
      if (etudiants && typeof etudiants === "object") {
        for (const [uid, e] of Object.entries(etudiants)) {
          if (!e || typeof e !== "object") continue;
          index.set(uid, { majLe: millisDe(e.majLe), ...(typeof e.depotChiffre === "string" ? { depotChiffre: e.depotChiffre } : {}) });
        }
      }
      const consentements = new Map<string, boolean | null>();
      for (const [uid, c] of Object.entries((snap.data()?.consentements ?? {}) as Record<string, { iag?: unknown } | null>)) {
        consentements.set(uid, typeof c?.iag === "boolean" ? c.iag : null);
      }
      rappel(index, millisDe(snap.data()?.retraitLe), consentements);
    },
    erreur,
  );
}

/**
 * Prévient quand un étudiant du groupe est ajouté ou modifié (par un·e collègue, ou à sa connexion) après `depuis`. Une
 * lecture à l'ouverture, puis une par changement. Un étudiant SUPPRIMÉ ne passe pas par ici : voir retraitLe, ci-dessus.
 */
export function ecouterListeGroupe(groupe: string, depuis: number, rappel: () => void, erreur: (erreur: unknown) => void): () => void {
  return onSnapshot(
    query(collection(db, "autorisations"), where("role", "==", "etudiant"), where("groupe", "==", groupe), where("ajouteLe", ">", Timestamp.fromMillis(depuis))),
    (snap) => {
      // Les écritures de ce poste, pas encore confirmées, sont déjà appliquées à la liste (écran 10).
      if (!snap.metadata.hasPendingWrites && snap.docChanges().some((c) => c.type !== "removed")) rappel();
    },
    erreur,
  );
}

/** Exercices lus pour le suivi : documents valides, nombre de documents bruts, plus grande date majLe vue (ms). */
export interface LotExercices {
  exercices: Map<string, ExerciceDoc>;
  /** Identifiants de TOUS les documents lus (valides ou non) : sert à vérifier que le cache est complet. */
  ids: string[];
  vu: number;
}

function lotDe(docs: { id: string; data: () => Record<string, unknown> }[]): LotExercices {
  let vu = 0;
  for (const d of docs) vu = Math.max(vu, millisDe(d.data().majLe));
  return { exercices: exercicesDe(docs), ids: docs.map((d) => d.id), vu };
}

/**
 * Exercices d'un étudiant pour le suivi. `depuis` null : lecture complète (première visite); sinon SEULEMENT les
 * documents modifiés après cette date (majLe, écrit par le serveur) : une lecture par document changé.
 * Les documents lus restent dans le cache IndexedDB (lireExercicesEnCache).
 */
export async function lireExercicesSuivi(uid: string, depuis: number | null): Promise<LotExercices> {
  const exercices = collection(db, "progression", uid, "exercices");
  const snap = await getDocs(depuis === null ? exercices : query(exercices, where("majLe", ">", Timestamp.fromMillis(depuis))));
  return lotDe(snap.docs);
}

/** Exercices d'un étudiant tels qu'ils sont dans le cache IndexedDB : aucune lecture Firestore. null : cache illisible. */
export async function lireExercicesEnCache(uid: string): Promise<LotExercices | null> {
  try {
    return lotDe((await getDocsFromCache(collection(db, "progression", uid, "exercices"))).docs);
  } catch {
    return null;
  }
}

/**
 * uid d'un étudiant à partir de son courriel (fiche progression/{uid}, écrite à sa première sauvegarde).
 * null : l'étudiant n'a encore rien enregistré. Réservé aux enseignants de son groupe (firestore.rules).
 */
export async function trouverUidEtudiant(identifiant: string): Promise<string | null> {
  const snap = await getDocs(query(collection(db, "progression"), where("identifiant", "==", identifiant)));
  return snap.docs[0]?.id ?? null;
}

export interface EtudiantDuGroupe {
  identifiant: string;
  groupe: string;
  /** Absent tant que l'étudiant ne s'est jamais connecté. */
  uid?: string;
  surnom?: string;
  /** Saisis par l'enseignant·e (écrans 10 et 11) : remplis à l'affichage seulement, une fois la clé saisie. */
  nom?: string;
  prenom?: string;
  /** Champ chiffré de l'autorisation (../Identites/chiffrement.ts). */
  identite?: unknown;
  /** Nom GitHub, chiffré pour les enseignant·es du groupe (écrit par le serveur). */
  github?: unknown;
}

/**
 * Étudiants des groupes donnés (autorisations/{courriel}, rôle étudiant), avec l'uid et le surnom de leur profil
 * quand il existe (sinon l'uid de leur fiche de progression, sans surnom). Réservé aux enseignants (firestore.rules : lecture de autorisations et profils).
 * Les requêtes sont ciblées par groupe (index composé (role, groupe)) et les profils sont chargés par lots
 * de 30 adresses, au lieu de lire toute la collection autorisations puis toute la collection profils.
 */
export async function lireEtudiantsDesGroupes(groupes: string[], depuis: number | null = null): Promise<EtudiantDuGroupe[]> {
  // depuis : seulement les autorisations ajoutées ou modifiées depuis cette date (ajouteLe, réécrit à chaque
  // modification par firestore.rules) : la liste en cache est complétée sans tout relire (index (role, groupe, ajouteLe)).
  const lots = await Promise.all(
    groupes.map((g) => {
      const base = [where("role", "==", "etudiant"), where("groupe", "==", g)];
      const filtres = depuis === null ? base : [...base, where("ajouteLe", ">", Timestamp.fromMillis(depuis))];
      return getDocs(query(collection(db, "autorisations"), ...filtres));
    }),
  );
  const courriels: string[] = [];
  // uid noté par le serveur à la connexion (functions/index.js).
  const connectes = new Map<string, string>();
  lots.forEach((lot) => {
    lot.forEach((a) => {
      courriels.push(a.id);
      const uid: unknown = a.data().uid;
      if (typeof uid === "string") connectes.set(a.id, uid);
    });
  });
  // Profils par lots de 30 (la clause « in » de Firestore en accepte au plus 30).
  const profilsParCourriel = new Map<string, { uid: string; surnom?: string }>();
  for (let i = 0; i < courriels.length; i += 30) {
    const lot = courriels.slice(i, i + 30);
    if (lot.length === 0) continue;
    const snap = await getDocs(query(collection(db, "profils"), where("identifiant", "in", lot)));
    snap.forEach((p) => {
      const d = p.data();
      if (typeof d.identifiant === "string") {
        profilsParCourriel.set(d.identifiant, { uid: p.id, surnom: typeof d.surnom === "string" ? d.surnom : undefined });
      }
    });
  }
  // Connecté avant que le serveur note l'uid, et sans profil : l'uid vient de la fiche progression/{uid} (courriel), écrite par le
  // relais GitHub ou le correcteur dès le premier exercice remis : une requête par étudiant concerné (filtrée sur le
  // courriel, seule forme permise par firestore.rules).
  const sansProfil = courriels.filter((c) => !connectes.has(c) && !profilsParCourriel.has(c));
  const fiches = await Promise.all(
    sansProfil.map(async (c) => {
      try {
        return [c, await trouverUidEtudiant(c)] as const;
      } catch {
        return [c, null] as const;
      }
    }),
  );
  for (const [c, uid] of fiches) if (uid) profilsParCourriel.set(c, { uid });

  const etudiants: EtudiantDuGroupe[] = [];
  lots.forEach((lot) => {
    lot.forEach((a) => {
      const donnees = a.data();
      const groupe = typeof donnees.groupe === "string" ? donnees.groupe : undefined;
      if (groupe === undefined) return;
      const profil = profilsParCourriel.get(a.id);
      etudiants.push({
        identifiant: a.id,
        groupe,
        uid: connectes.get(a.id) ?? profil?.uid,
        surnom: profil?.surnom,
        ...(donnees.identite ? { identite: donnees.identite as unknown } : {}),
        ...(donnees.github ? { github: donnees.github as unknown } : {}),
      });
    });
  });
  return etudiants;
}

// ── Journal des erreurs (src/components/Erreurs/signalerErreur.ts) ─────────────────

export interface EntreeErreur {
  contexte: string;
  code: string;
  message: string;
  page: string;
  role: "etudiant" | "enseignant";
}

/** Une erreur du site, inscrite pour les administrateurs (firestore.rules : forme vérifiée, aucune donnée personnelle). */
export async function journaliserErreur(e: EntreeErreur): Promise<void> {
  await addDoc(collection(db, "erreursSite"), { ...e, quand: serverTimestamp() });
}

export interface ErreurJournal extends EntreeErreur {
  id: string;
  /** ms, 0 si inconnue. */
  quand: number;
}

/** Les plus récentes erreurs du journal (administrateurs seulement). */
export async function lireErreurs(nombre = 50): Promise<ErreurJournal[]> {
  const snap = await getDocs(query(collection(db, "erreursSite"), orderBy("quand", "desc"), limit(nombre)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      contexte: String(x.contexte ?? ""),
      code: String(x.code ?? ""),
      message: String(x.message ?? ""),
      page: String(x.page ?? ""),
      role: x.role === "enseignant" ? "enseignant" : "etudiant",
      quand: typeof x.quand?.toMillis === "function" ? x.quand.toMillis() : 0,
    };
  });
}

export async function supprimerErreurs(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 400) {
    const lot = writeBatch(db);
    for (const id of ids.slice(i, i + 400)) lot.delete(doc(db, "erreursSite", id));
    await lot.commit();
  }
}

// ── Administration (écrans 18 et 19, administrateurs seulement) ───────────────────

export interface Enseignant {
  identifiant: string;
  nomComplet?: string;
  groupes: string[];
  admin: boolean;
}

/** Enseignants de la liste d'autorisation (quelques documents : relus à chaque ouverture de l'écran 18). */
export async function lireEnseignants(): Promise<Enseignant[]> {
  const snap = await getDocs(query(collection(db, "autorisations"), where("role", "==", "enseignant")));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      identifiant: d.id,
      ...(typeof x.nomComplet === "string" ? { nomComplet: x.nomComplet } : {}),
      groupes: Array.isArray(x.groupes) ? x.groupes.filter((g: unknown): g is string => typeof g === "string") : [],
      admin: x.admin === true,
    };
  });
}

/** Ajoute ou modifie un enseignant (firestore.rules : administrateurs seulement). */
export function enregistrerEnseignant(identifiant: string, e: { nomComplet: string; groupes: string[]; admin: boolean }): Promise<void> {
  return setDoc(doc(db, "autorisations", identifiant), {
    role: "enseignant",
    nomComplet: e.nomComplet,
    groupes: [...new Set(e.groupes)].sort(),
    admin: e.admin,
    ajouteLe: serverTimestamp(),
  });
}

/** Retire un enseignant : il perd l'accès. Ses groupes et leurs étudiants restent (ils peuvent être réassignés). */
export function retirerEnseignant(identifiant: string): Promise<void> {
  return deleteDoc(doc(db, "autorisations", identifiant));
}

export interface FicheGroupe {
  numero: string;
  session: string;
  /** Fin de la session (ms). */
  finSession: number;
}

export async function lireGroupes(): Promise<FicheGroupe[]> {
  const snap = await getDocs(collection(db, "groupes"));
  return snap.docs.map((d) => {
    const x = d.data();
    return { numero: d.id, session: typeof x.session === "string" ? x.session : "", finSession: typeof x.finSession?.toMillis === "function" ? x.finSession.toMillis() : 0 };
  });
}

export function enregistrerGroupe(numero: string, fiche: { session: string; finSession: Date }): Promise<void> {
  return setDoc(doc(db, "groupes", numero), { session: fiche.session, finSession: Timestamp.fromDate(fiche.finSession), majLe: serverTimestamp() });
}

/** Nombre d'étudiants d'un groupe : agrégation (une lecture par tranche de 1000), sans lire les documents. */
export async function compterEtudiants(groupe: string): Promise<number> {
  const snap = await getCountFromServer(query(collection(db, "autorisations"), where("role", "==", "etudiant"), where("groupe", "==", groupe)));
  return snap.data().count;
}

/** Supprime DÉFINITIVEMENT un groupe et toutes les données de ses étudiants (fonction supprimerGroupe, loi 25). */
export async function supprimerGroupe(numero: string, confirmation: string): Promise<{ etudiants: number; enseignants: number }> {
  const appel = httpsCallable<{ numero: string; confirmation: string }, { etudiants: number; enseignants: number }>(fonctions, "supprimerGroupe");
  return (await appel({ numero, confirmation })).data;
}

// ── Gestion des étudiants par les enseignant·es (écrans 10 et 11) ─────────────────

export interface FicheEtudiant {
  nom: string;
  prenom: string;
  /** N° étudiant; vide pour un compte de test. */
  matricule: string;
  groupe: string;
}

/** Autorisation d'une adresse, lue sur le serveur (pas de cache) : sert à refuser un doublon avant un ajout. */
export async function lireAutorisationDirecte(identifiant: string): Promise<Autorisation | null> {
  const snap = await getDoc(doc(db, "autorisations", identifiant));
  return snap.exists() ? (snap.data() as Autorisation) : null;
}

/** Pseudonymes d'adresses d'étudiant·es (fonction pseudonymes) : le secret reste sur le serveur. */
export async function pseudonymes(courriels: string[]): Promise<Record<string, string>> {
  const appel = httpsCallable<{ courriels: string[] }, { pseudonymes: Record<string, string> }>(fonctions, "pseudonymes");
  const resultat: Record<string, string> = {};
  for (let i = 0; i < courriels.length; i += 500) Object.assign(resultat, (await appel({ courriels: courriels.slice(i, i + 500) })).data.pseudonymes);
  return resultat;
}

/** Noms de dépôts en clair pour des valeurs chiffrées (fonction nomsDepots) : le secret reste sur le serveur. */
export async function nomsDepots(chiffres: string[]): Promise<Record<string, string>> {
  const appel = httpsCallable<{ chiffres: string[] }, { noms: Record<string, string> }>(fonctions, "nomsDepots");
  const resultat: Record<string, string> = {};
  for (let i = 0; i < chiffres.length; i += 500) Object.assign(resultat, (await appel({ chiffres: chiffres.slice(i, i + 500) })).data.noms);
  return resultat;
}

// ── Identités chiffrées (src/components/Identites) ──

/** Retient les champs chiffrés de ces étudiant·es, pour les déchiffrer (enseignants). Un refus est ignoré. */
export async function lireIdentitesEtudiants(courriels: string[]): Promise<void> {
  await Promise.all(
    courriels.map(async (c) => {
      const snap = await getDoc(doc(db, "autorisations", c)).catch(() => null);
      await noterIdentite(c, snap?.data()?.identite);
    }),
  );
}

/** Par groupe : les enseignant·es qui l'ont et qui ont créé leur clé. Gardé en mémoire pour la page. */
let destinatairesLus: Promise<Map<string, Destinataire[]>> | null = null;
function lireDestinataires(): Promise<Map<string, Destinataire[]>> {
  destinatairesLus ??= Promise.all([lireEnseignants(), getDocs(collection(db, "evalCles"))]).then(([enseignants, cles]) => {
    const publiques = new Map(cles.docs.map((d) => [d.id, d.data()]));
    const parGroupe = new Map<string, Destinataire[]>();
    for (const e of enseignants) {
      const c = publiques.get(e.identifiant);
      if (!c) continue;
      for (const g of e.groupes) parGroupe.set(g, [...(parGroupe.get(g) ?? []), { identifiant: e.identifiant, jwk: String(c.jwk), empreinte: String(c.empreinte) }]);
    }
    return parGroupe;
  });
  destinatairesLus.catch(() => (destinatairesLus = null));
  return destinatairesLus;
}

/** Après la création d'une clé : la liste gardée en mémoire n'est plus à jour. */
export function oublierDestinataires(): void {
  destinatairesLus = null;
}

export interface AccesGroupe {
  groupe: string;
  /** Fiches sans copie pour ma clé actuelle. */
  illisibles: number;
  /** Aucun·e autre enseignant·e du groupe n'a de clé. */
  seul: boolean;
  /** Collègues qui peuvent lire au moins une de ces fiches. */
  collegues: string[];
}

export async function accesAuxNoms(moi: string, empreinte: string, groupes: string[]): Promise<AccesGroupe[]> {
  const [enseignants, cles] = await Promise.all([lireEnseignants(), getDocs(collection(db, "evalCles"))]);
  const publiques = new Map(cles.docs.map((d) => [d.id, String(d.data().empreinte)]));
  return Promise.all(
    groupes.map(async (groupe) => {
      const snap = await getDocs(query(collection(db, "autorisations"), where("role", "==", "etudiant"), where("groupe", "==", groupe)));
      const autres = enseignants.filter((e) => e.identifiant !== moi && e.groupes.includes(groupe) && publiques.has(e.identifiant));
      const collegues = new Set<string>();
      let illisibles = 0;
      for (const d of snap.docs) {
        const manquantes = [d.data().identite, d.data().github].filter(estIdentiteChiffree).filter((v) => v.cles[moi]?.e !== empreinte);
        if (!manquantes.length) continue;
        illisibles += 1;
        for (const e of autres) {
          if (manquantes.some((v) => v.cles[e.identifiant]?.e === publiques.get(e.identifiant))) collegues.add(e.nomComplet ?? e.identifiant);
        }
      }
      return { groupe, illisibles, seul: autres.length === 0, collegues: [...collegues] };
    }),
  );
}

/** Chiffre l'identité pour les enseignant·es du groupe. La personne connectée doit pouvoir la relire. */
async function chiffrerPourGroupe(identite: Identite, groupe: string): Promise<IdentiteChiffree> {
  const destinataires = (await lireDestinataires()).get(groupe) ?? [];
  const moi = (await auth.currentUser?.getIdTokenResult())?.claims.identifiant;
  if (!destinataires.some((d) => d.identifiant === moi)) {
    throw new Error("Crée d'abord ta clé de chiffrement (Mon espace → Enseignant → Ma clé).");
  }
  return chiffrerIdentite(identite, destinataires);
}

/**
 * Après la saisie de la clé : redonne une copie aux enseignant·es de mes groupes qui n'en ont pas (nouveau·elle collègue,
 * clé régénérée) et retire celles des autres. Retourne le nombre d'étudiant·es mis à jour.
 */
export async function partagerIdentites(moi: string, groupes: string[], clePrivee: CryptoKey): Promise<number> {
  destinatairesLus = null;
  const destinataires = await lireDestinataires();
  let n = 0;
  for (const g of groupes) {
    const snap = await getDocs(query(collection(db, "autorisations"), where("role", "==", "etudiant"), where("groupe", "==", g)));
    for (const d of snap.docs) {
      const changements: Record<string, IdentiteChiffree> = {};
      for (const champ of ["identite", "github"] as const) {
        const actuelle = d.data()[champ] as unknown;
        if (!estIdentiteChiffree(actuelle)) continue;
        const nouvelle = await partagerIdentite(actuelle, moi, clePrivee, destinataires.get(g) ?? []);
        if (nouvelle) changements[champ] = nouvelle;
      }
      if (!Object.keys(changements).length) continue;
      await updateDoc(d.ref, { ...changements, ajouteLe: serverTimestamp() });
      n += 1;
    }
  }
  return n;
}

/**
 * Ajoute ou modifie un étudiant (autorisations/{courriel}). firestore.rules n'accepte que les groupes de l'enseignant·e
 * (avant comme après), et refuse d'écraser l'étudiant d'un autre groupe.
 */
export async function enregistrerEtudiant(identifiant: string, fiche: FicheEtudiant, modification: boolean): Promise<IdentiteChiffree> {
  const identite = await chiffrerPourGroupe({ nom: fiche.nom, prenom: fiche.prenom, matricule: fiche.matricule }, fiche.groupe);
  const reference = doc(db, "autorisations", identifiant);
  // Modification : « github » (écrit par le serveur) reste en place.
  if (modification) await updateDoc(reference, { identite, ajouteLe: serverTimestamp() });
  else await setDoc(reference, { role: "etudiant", groupe: fiche.groupe, identite, ajouteLe: serverTimestamp() });
  return identite;
}

/**
 * Crée un compte de test (fonction creerCompteTest, functions/enseignants.js) : compte GitHub sans adresse du Cégep, qui
 * se connecte comme un étudiant du groupe. Retourne son alias (test-…@cegepmontpetit.ca) et le login GitHub vérifié.
 */
export async function creerCompteTest(fiche: { login: string; nom: string; prenom: string; groupe: string }): Promise<{ identifiant: string; idGithub: number; github: IdentiteChiffree; identite: IdentiteChiffree }> {
  const identite = await chiffrerPourGroupe({ nom: fiche.nom, prenom: fiche.prenom, matricule: "" }, fiche.groupe);
  const appel = httpsCallable<{ login: string; groupe: string; identite: IdentiteChiffree }, { identifiant: string; idGithub: number; github: IdentiteChiffree }>(fonctions, "creerCompteTest");
  return { ...(await appel({ login: fiche.login, groupe: fiche.groupe, identite })).data, identite };
}

/**
 * Supprime DÉFINITIVEMENT un étudiant (fonction supprimerEtudiant, functions/enseignants.js) : avancement, remarques,
 * consentements et leur historique, évaluations en classe, compte de connexion, puis l'autorisation. Son dépôt GitHub n'est pas touché.
 */
export async function supprimerEtudiant(identifiant: string): Promise<void> {
  await httpsCallable<{ identifiant: string }, { supprime: boolean }>(fonctions, "supprimerEtudiant")({ identifiant });
}

// ── Outils des enseignant·es : règles de correction et relance (functions/enseignants.js, écrans 14 à 16) ──────

const fonctions = getFunctions(app, "northamerica-northeast1");

/** Message lisible d'une erreur d'une fonction appelable (HttpsError : message déjà en français). */
export function messageFonction(erreur: unknown): string {
  const e = erreur as { code?: string; message?: string };
  // « internal » : erreur non prévue (ou fonction pas encore déployée); son message (« INTERNAL ») n'aide personne.
  if (e?.code === "functions/internal") return "Le serveur ne répond pas. Réessaie dans quelques instants.";
  // Le SDK ajoute le code HTTP à la fin (« … [409] ») : inutile à lire.
  return e?.message?.replace(/ \[\d{3}\]$/, "") || "Une erreur inattendue est survenue.";
}

export interface ModificationRegles {
  sha: string;
  auteur: string;
  /** Date ISO, ou null. */
  date: string | null;
  message: string;
}

export interface Regles {
  texte: string;
  /** Version (blob GitHub) de départ : un enregistrement est refusé si un·e collègue a enregistré entre-temps. */
  sha: string | null;
  derniere: ModificationRegles | null;
  fichier: string;
}

const appelRegles = httpsCallable<Record<string, unknown>, unknown>(fonctions, "reglesCorrection");

export async function lireRegles(): Promise<Regles> {
  return (await appelRegles({ action: "lire" })).data as Regles;
}

/** Date et auteur de la dernière modification des règles seulement (fenêtre de relance). */
export async function infoRegles(): Promise<ModificationRegles | null> {
  return ((await appelRegles({ action: "info" })).data as { derniere: ModificationRegles | null }).derniere;
}

export async function enregistrerRegles(texte: string, sha: string | null): Promise<{ sha: string | null; derniere: ModificationRegles | null }> {
  return (await appelRegles({ action: "enregistrer", texte, sha })).data as { sha: string | null; derniere: ModificationRegles | null };
}

export async function historiqueRegles(): Promise<ModificationRegles[]> {
  return ((await appelRegles({ action: "historique" })).data as { versions: ModificationRegles[] }).versions;
}

export async function versionRegles(sha: string): Promise<string> {
  return ((await appelRegles({ action: "version", sha })).data as { texte: string }).texte;
}

export interface DemandeRelance {
  /** Groupes visés, ou « tous » (tous les groupes de l'enseignant·e). */
  groupes: string[] | "tous";
  rencontre: number | null;
  exercice: string | null;
  uid: string | null;
  simuler?: boolean;
}

/** Relance la correction (ou, avec simuler, compte seulement) : { corrections, etudiants }. */
export async function relancerCorrection(demande: DemandeRelance): Promise<{ corrections: number; etudiants: number }> {
  const appel = httpsCallable<DemandeRelance, { corrections: number; etudiants: number }>(fonctions, "relancerCorrection");
  return (await appel(demande)).data;
}

/** Un seul changement à la fois : le statut, ou une notion. null : revenir à la valeur automatique (écran 26). */
export type ChangementEvaluation = { statut: StatutIag | null } | { notion: { id: string; etat: EtatNotion | null } };

/**
 * Modifie le statut ou une notion d'un exercice (fonction modifierEvaluation, functions/enseignants.js). `commitSha` :
 * version regardée; refusé si l'étudiant·e en a remis une autre entre-temps.
 */
export async function modifierEvaluation(
  cible: { uid: string; exercice: string; commitSha: string },
  changement: ChangementEvaluation,
): Promise<{ solutionManquante: boolean }> {
  const appel = httpsCallable<typeof cible & ChangementEvaluation, { solutionManquante: boolean }>(fonctions, "modifierEvaluation");
  return (await appel({ ...cible, ...changement })).data;
}

/**
 * Justifications des notions rédigées par l'IAG pour cette version du code (brouillon en attente de validation) : aide
 * l'enseignant·e à juger. L'étudiant·e ne peut pas les lire (firestore.rules). Vide s'il n'y en a pas.
 */
export async function lireJustifications(uid: string, exercice: string, commitSha: string): Promise<Map<string, string>> {
  return (await lireBrouillon(uid, exercice, commitSha))?.justifications ?? new Map();
}

/** Remarque préparée par l'IAG (écran 13) et ce qui l'explique; null s'il n'y en a pas pour cette version du code. */
export async function lireBrouillon(uid: string, exercice: string, commitSha: string): Promise<Brouillon | null> {
  const d = (await getDoc(doc(db, "progression", uid, "brouillons", exercice))).data();
  return d && d.commitSha === commitSha ? normaliserBrouillon(d) : null;
}

/**
 * Publie, garde en brouillon ou écarte une remarque (fonction traiterRemarque, functions/enseignants.js). `etatVu` : état
 * affiché; refusé si un·e collègue l'a changé entre-temps. `remarque` : inutile pour « ne-pas-publier ».
 */
export async function traiterRemarque(demande: {
  uid: string;
  exercice: string;
  commitSha: string;
  etatVu: RemarqueEtat;
  action: ActionRemarque;
  remarque?: string;
}): Promise<void> {
  await httpsCallable<typeof demande, { ok: true }>(fonctions, "traiterRemarque")(demande);
}

// ── Consentement à la rétroaction IAG (consentements/{uid}) ────────────────────────

export async function lireConsentement(uid: string): Promise<Consentement | null> {
  return avecCacheJournalier(`consentement-${uid}`, async () => {
    const snap = await getDoc(doc(db, "consentements", uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    if (typeof d.retroactionIag !== "boolean") return null;
    return { retroactionIag: d.retroactionIag, decideLe: typeof d.decideLe?.toMillis === "function" ? d.decideLe.toMillis() : 0 };
  });
}

/** Version du texte du consentement (FenetreConsentement) : enregistrée avec chaque décision. */
export const VERSION_CONSENTEMENT = 3;

export async function enregistrerConsentement(uid: string, identifiant: string, retroactionIag: boolean): Promise<void> {
  // Décision et ligne d'historique (écran 12) dans le même lot : l'une ne va jamais sans l'autre.
  const lot = writeBatch(db);
  lot.set(doc(db, "consentements", uid), {
    identifiant,
    version: VERSION_CONSENTEMENT,
    retroactionIag,
    decideLe: serverTimestamp(),
    majLe: serverTimestamp(),
  });
  lot.set(doc(collection(db, "consentements", uid, "historique")), {
    decision: retroactionIag ? "accorde" : "refuse",
    version: VERSION_CONSENTEMENT,
    le: serverTimestamp(),
    identifiant,
  });
  await lot.commit();
  ecrireCacheJournalier<Consentement | null>(`consentement-${uid}`, { retroactionIag, decideLe: Date.now() });
}

/** Retirer sa décision (droit à l'effacement) : la personne sera de nouveau invitée à choisir. */
export async function supprimerConsentement(uid: string, identifiant?: string | null): Promise<void> {
  const lot = writeBatch(db);
  lot.delete(doc(db, "consentements", uid));
  // Le retrait est noté dans l'historique (écran 12); la décision elle-même disparaît (aucune décision).
  if (identifiant) {
    lot.set(doc(collection(db, "consentements", uid, "historique")), { decision: "retire", version: VERSION_CONSENTEMENT, le: serverTimestamp(), identifiant });
  }
  try {
    await lot.commit();
  } catch (erreur) {
    // Personne retirée de la liste : l'historique lui est fermé, mais le droit à l'effacement reste (décision seule).
    if (!identifiant) throw erreur;
    await deleteDoc(doc(db, "consentements", uid));
  }
  effacerCacheJournalier(`consentement-${uid}`);
}

export interface LigneHistoriqueConsentement {
  id: string;
  decision: "accorde" | "refuse" | "retire";
  version: number;
  /** ms, 0 si inconnue. */
  le: number;
}

/**
 * Écran 12 (enseignant·e, lecture seule) : consentement actuel (lu sur le serveur, pas le cache journalier) et
 * historique des décisions, du plus récent au plus ancien. Lu seulement à l'ouverture du panneau.
 */
export async function lireConsentementsEtudiant(
  uid: string,
  identifiant: string,
): Promise<{ actuel: (Consentement & { version: number }) | null; historique: LigneHistoriqueConsentement[] }> {
  const [actuel, historique] = await Promise.all([
    // Refus des règles : aucun document, donc aucune décision.
    getDoc(doc(db, "consentements", uid)).catch((e: { code?: string }) => {
      if (e?.code === "permission-denied") return null;
      throw e;
    }),
    getDocs(query(collection(db, "consentements", uid, "historique"), where("identifiant", "==", identifiant))),
  ]);
  const a = actuel?.exists() ? actuel.data() : null;
  const lignes = historique.docs
    .map((d) => {
      const x = d.data();
      return {
        id: d.id,
        decision: x.decision,
        version: typeof x.version === "number" ? x.version : 1,
        le: typeof x.le?.toMillis === "function" ? x.le.toMillis() : 0,
      } as LigneHistoriqueConsentement;
    })
    .filter((l) => ["accorde", "refuse", "retire"].includes(l.decision))
    .sort((x, y) => y.le - x.le);
  return {
    actuel:
      a && typeof a.retroactionIag === "boolean"
        ? { retroactionIag: a.retroactionIag, decideLe: typeof a.decideLe?.toMillis === "function" ? a.decideLe.toMillis() : 0, version: typeof a.version === "number" ? a.version : 1 }
        : null,
    historique: lignes,
  };
}

// ── Rétroactions (src/components/Feedback, consultées dans src/components/Retroactions) ──────────────

/** Contenu d'une rétroaction envoyée par le composant <Feedback /> (garder synchronisé avec firestore.rules). */
export interface ContenuRetroaction {
  surveyId: string;
  rating: number;
  ratingLabel: string;
  comment: string;
  page: string;
  url: string;
  domain: string;
}

/**
 * Crée (id null) ou met à jour la rétroaction retroactions/{id} de la personne connectée, identifiée par son uid
 * et son courriel (celui de la session, vérifié par firestore.rules).
 * Retourne l'identifiant du document, à repasser pour les envois suivants (commentaire, nouvelle note).
 */
export async function enregistrerRetroaction(
  id: string | null,
  uid: string,
  identifiant: string,
  contenu: ContenuRetroaction,
): Promise<string> {
  const ref = id ? doc(db, "retroactions", id) : doc(collection(db, "retroactions"));
  const donnees = { uid, identifiant, ...contenu, updatedAt: serverTimestamp(), submittedAt: serverTimestamp() };
  // Champs qui ne sont plus enregistrés : retirés d'une rétroaction plus ancienne dès qu'elle est modifiée (exigé par les règles).
  if (id) await setDoc(ref, { ...donnees, queryString: deleteField(), userAgent: deleteField() }, { merge: true });
  else await setDoc(ref, { ...donnees, createdAt: serverTimestamp() });
  const maj: MaRetroaction = {
    id: ref.id,
    surveyId: contenu.surveyId,
    rating: contenu.rating,
    comment: contenu.comment,
    date: Date.now(),
  };
  // Garde la copie locale et la promesse de lireMesRetroactions à jour sans relire Firestore.
  const copie = lireCopieRetroactions(uid);
  if (copie) {
    ecrireCopieRetroactions(uid, {
      dernierSync: copie.dernierSync,
      liste: [...copie.liste.filter((r) => r.id !== ref.id), maj],
    });
  }
  const liste = mesRetroactions.get(uid);
  if (liste) {
    mesRetroactions.set(uid, liste.then((l) => [...l.filter((r) => r.id !== ref.id), maj]));
  }
  return ref.id;
}

/** Rétroaction déjà envoyée par la personne connectée (pour la réafficher dans le composant <Feedback />). */
export interface MaRetroaction {
  id: string;
  surveyId: string;
  rating: number;
  comment: string;
  /** Date d'envoi (ms). */
  date: number;
}

// Une seule requête par chargement du site, partagée par tous les <Feedback /> (une page en a souvent une dizaine).
const mesRetroactions = new Map<string, Promise<MaRetroaction[]>>();

/**
 * Copie locale des rétroactions envoyées depuis ce navigateur (localStorage, par uid).
 * Le composant <Feedback /> est alors servi immédiatement, sans lire Firestore; une requête delta
 * (updatedAt > dernier sync) rattrage au besoin les envois faits depuis un autre appareil.
 */
interface CopieRetroactions {
  dernierSync: number;
  liste: MaRetroaction[];
}

function cleCopieRetroactions(uid: string): string {
  return `sn1-mes-retroactions-v2-${uid}`;
}

function lireCopieRetroactions(uid: string): CopieRetroactions | null {
  try {
    const brut = window.localStorage.getItem(cleCopieRetroactions(uid));
    if (brut === null) return null;
    const copie = JSON.parse(brut) as CopieRetroactions;
    return Array.isArray(copie.liste) ? copie : null;
  } catch {
    return null;
  }
}

function ecrireCopieRetroactions(uid: string, copie: CopieRetroactions): void {
  try {
    window.localStorage.setItem(cleCopieRetroactions(uid), JSON.stringify(copie));
  } catch {
    /* localStorage plein : la copie sera refaite à la prochaine visite */
  }
}

export function effacerCopieRetroactions(uid?: string | null): void {
  try {
    if (uid != null) {
      window.localStorage.removeItem(cleCopieRetroactions(uid));
      return;
    }
    const aGarder: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const cle = window.localStorage.key(i);
      if (cle !== null && cle.startsWith("sn1-mes-retroactions-")) aGarder.push(cle);
    }
    for (const cle of aGarder) window.localStorage.removeItem(cle);
  } catch {
    /* rien à faire */
  }
}

function normaliserRetroactionDoc(id: string, donnees: Record<string, unknown>): MaRetroaction {
  const envoi = donnees.submittedAt as { toMillis?: () => number } | undefined;
  return {
    id,
    surveyId: typeof donnees.surveyId === "string" ? donnees.surveyId : "",
    rating: typeof donnees.rating === "number" ? donnees.rating : 0,
    comment: typeof donnees.comment === "string" ? donnees.comment : "",
    date: typeof envoi?.toMillis === "function" ? envoi.toMillis() : 0,
  };
}

/** Requête delta : seulement les rétroactions modifiées depuis `depuis` (index composé (uid, updatedAt)). */
async function lireDeltaMesRetroactions(uid: string, depuis: number): Promise<MaRetroaction[]> {
  const snap = await getDocs(
    query(collection(db, "retroactions"), where("uid", "==", uid), where("updatedAt", ">", Timestamp.fromMillis(depuis))),
  );
  return snap.docs.map((d) => normaliserRetroactionDoc(d.id, d.data()));
}

async function chargerMesRetroactions(uid: string): Promise<MaRetroaction[]> {
  const copie = lireCopieRetroactions(uid);
  if (copie) {
    // La copie est servie immédiatement; la requête delta rattrape les envois d'un autre appareil.
    void (async () => {
      try {
        const delta = await lireDeltaMesRetroactions(uid, copie.dernierSync);
        if (delta.length === 0) return;
        const parId = new Map(copie.liste.map((r) => [r.id, r]));
        for (const r of delta) parId.set(r.id, r);
        ecrireCopieRetroactions(uid, { dernierSync: Date.now(), liste: [...parId.values()] });
      } catch {
        /* hors-ligne ou règles pas encore déployées : la copie actuelle reste valable */
      }
    })();
    return copie.liste;
  }
  // Première visite sur cet appareil : lecture complète, puis la copie sert les fois suivantes.
  const snap = await getDocs(query(collection(db, "retroactions"), where("uid", "==", uid)));
  const liste = snap.docs.map((d) => normaliserRetroactionDoc(d.id, d.data()));
  ecrireCopieRetroactions(uid, { dernierSync: Date.now(), liste });
  return liste;
}

/** Rétroactions de la personne connectée (firestore.rules : requête filtrée sur son uid). */
export function lireMesRetroactions(uid: string): Promise<MaRetroaction[]> {
  let liste = mesRetroactions.get(uid);
  if (!liste) {
    liste = chargerMesRetroactions(uid);
    // Échec (réseau, règles pas encore déployées) : on réessaiera au prochain composant.
    liste.catch(() => mesRetroactions.delete(uid));
    mesRetroactions.set(uid, liste);
  }
  return liste;
}

/** Nombre de rétroactions envoyées depuis cette date (accueil des enseignant·es) : une agrégation, sans lire les documents. */
export async function compterRetroactionsDepuis(ms: number): Promise<number> {
  const snap = await getCountFromServer(query(collection(db, "retroactions"), where("submittedAt", ">", Timestamp.fromMillis(ms))));
  return snap.data().count;
}

// Copie locale de la visionneuse enseignant·e : identifiants et date vus (les rétroactions sont dans le cache de Firestore).
const CLE_VUE_RETROACTIONS = "sn1-vue-retroactions-v4";
// Les copies précédentes contenaient les commentaires (et la première, les courriels des étudiant·es) : effacées.
if (typeof window !== "undefined") for (const c of ["", "-v2", "-v3"]) window.localStorage.removeItem(`sn1-vue-retroactions${c}`);

/** Efface la copie locale du suivi des activités (src/components/Exercices/suiviDonnees.ts), à la déconnexion. */
export function effacerCopieSuivi(): void {
  try {
    const aEffacer: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const cle = window.localStorage.key(i);
      if (cle !== null && cle.startsWith("sn1-suivi-")) aEffacer.push(cle);
    }
    for (const cle of aEffacer) window.localStorage.removeItem(cle);
  } catch {
    /* rien à faire */
  }
}

export function effacerCopieVueRetroactions(): void {
  try {
    window.localStorage.removeItem(CLE_VUE_RETROACTIONS);
  } catch {
    /* rien à faire */
  }
}

/**
 * Suit toutes les rétroactions, en temps réel (enseignants seulement, voir firestore.rules) : celles déjà lues viennent
 * du cache, seules celles modifiées depuis (updatedAt, notes des collègues comprises) sont écoutées. À l'ouverture, le
 * nombre de rétroactions est comparé à celui du serveur : si certaines ont été supprimées, tout est relu.
 */
export function ecouterRetroactions(
  rappel: (documents: Array<Record<string, unknown> & { id: string }>) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  const toutes = collection(db, "retroactions");
  return ecouterDelta(
    { ...sourceDelta(toutes, CLE_VUE_RETROACTIONS, "updatedAt"), compter: async () => (await getCountFromServer(toutes)).data().count },
    (d) => d as Record<string, unknown>,
    (documents) => rappel([...documents].map(([id, d]) => ({ ...d, id }))),
    erreur,
  );
}

/** Note interne d'un enseignant sur une rétroaction. */
export function enregistrerNoteRetroaction(id: string, note: string): Promise<void> {
  // updatedAt : les collègues, qui n'écoutent que ce qui a changé, reçoivent la note.
  return updateDoc(doc(db, "retroactions", id), { note, updatedAt: serverTimestamp() });
}

/** Résumé d'un sondage pour les enseignants (composant <Feedback /> vu par un·e enseignant·e). */
export interface ResumeSondage {
  nombre: number;
  moyenne: number;
  commentaires: number;
  /** Nombre de rétroactions de 1 à 5 étoiles (indices 0 à 4). */
  repartition: number[];
  /** Date de la plus récente (ms), null si aucune. */
  derniere: number | null;
}

let courrielsEnseignants: Promise<Set<string>> | null = null;
const resumes = new Map<string, Promise<ResumeSondage>>();

/**
 * Adresses des enseignants de la liste d'autorisation (enseignants seulement). Leurs rétroactions, envoyées avant
 * qu'elles leur soient interdites, sont écartées du résumé et de la visionneuse.
 */
export function lireCourrielsEnseignants(): Promise<Set<string>> {
  courrielsEnseignants ??= getDocs(query(collection(db, "autorisations"), where("role", "==", "enseignant"))).then(
    (snap) => new Set(snap.docs.map((d) => d.id)),
  );
  courrielsEnseignants.catch(() => (courrielsEnseignants = null));
  return courrielsEnseignants;
}

function dateMs(valeur: unknown): number {
  if (typeof valeur === "string") return Date.parse(valeur) || 0;
  const v = valeur as { toMillis?: () => number } | null;
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
}

/**
 * Rétroactions des étudiant·es pour un sondage (enseignants seulement, voir firestore.rules).
 * Les requêtes sont des agrégations (5 comptes de notes + 1 compte de commentaires + 1 lecture de la plus
 * récente) plutôt que la lecture de toutes les réponses : ≈ 8 lectures au lieu de N + 1.
 *
 * Attention : l'agrégation ne peut pas filtrer par auteur. Les anciennes rétroactions d'enseignant·es
 * (envoyées avant que les règles ne leur interdise) doivent être supprimées une fois pour toutes dans
 * la console Firebase, sinon elles gonflent le résumé.
 */
export function lireResumeSondage(surveyId: string): Promise<ResumeSondage> {
  let resume = resumes.get(surveyId);
  if (!resume) {
    const base = () => query(collection(db, "retroactions"), where("surveyId", "==", surveyId));
    resume = Promise.all([
      getCountFromServer(query(base(), where("rating", "==", 1))),
      getCountFromServer(query(base(), where("rating", "==", 2))),
      getCountFromServer(query(base(), where("rating", "==", 3))),
      getCountFromServer(query(base(), where("rating", "==", 4))),
      getCountFromServer(query(base(), where("rating", "==", 5))),
      getCountFromServer(query(base(), where("comment", "!=", ""))),
      getDocs(query(base(), orderBy("submittedAt", "desc"), limit(1))),
    ]).then(([n1, n2, n3, n4, n5, commentaires, derniere]) => {
      const repartition = [n1.data().count, n2.data().count, n3.data().count, n4.data().count, n5.data().count];
      const nombre = repartition.reduce((s, n) => s + n, 0);
      const somme = repartition.reduce((s, n, i) => s + n * (i + 1), 0);
      const snap = derniere.docs[0];
      return {
        nombre,
        moyenne: nombre ? somme / nombre : 0,
        commentaires: commentaires.data().count,
        repartition,
        derniere: snap ? dateMs(snap.data().submittedAt) || null : null,
      };
    });
    resume.catch(() => resumes.delete(surveyId));
    resumes.set(surveyId, resume);
  }
  return resume;
}

/* ── Contenu du cours modifié dans les éditeurs (auto-évaluations, traces, notions) ── */

/** Une collection par sorte de contenu, un document par rencontre (rXX); notionsCours : un seul document, « session ». */
export type CollectionContenu = "questionnaires" | "tracesCours" | "notionsCours";

export interface ContenuEnregistre {
  /** JSON du contenu (ValidationConnaissances/types.ts, TraceInteractive/cours.ts, Notions/notionsCours.ts). */
  donnees: string;
  /** Heure de l'enregistrement (ms) : sert à reconnaître la version modifiée. */
  majLe: number;
  majPar: string;
}

function versContenuEnregistre(snap: DocumentSnapshot): ContenuEnregistre | null {
  if (!snap.exists()) return null;
  const d = snap.data();
  return { donnees: d.donnees, majLe: d.majLe instanceof Timestamp ? d.majLe.toMillis() : 0, majPar: d.majPar };
}

/** null : pas dans la base. */
export async function lireContenuEnregistre(collection: CollectionContenu, id: string): Promise<ContenuEnregistre | null> {
  return versContenuEnregistre(await getDoc(doc(db, collection, id)));
}

export interface EcritureContenu {
  collection: CollectionContenu;
  id: string;
  /** JSON du contenu. */
  donnees: string;
  /** Heure de la version modifiée (null : jamais enregistrée). */
  base: number | null;
}

/**
 * Enregistre des contenus (enseignant·es seulement, firestore.rules) et retourne les versions enregistrées, dans le même
 * ordre. Tout ou rien : si un·e collègue a enregistré l'un d'eux depuis la lecture, rien n'est écrit et sa version est
 * retournée dans `conflit`.
 */
export async function enregistrerContenus(
  ecritures: readonly EcritureContenu[],
  identifiant: string,
): Promise<{ enregistres: ContenuEnregistre[] } | { conflit: ContenuEnregistre | null }> {
  const refs = ecritures.map((e) => doc(db, e.collection, e.id));
  const conflit = await runTransaction(db, async (transaction) => {
    // Toutes les lectures avant la première écriture : exigé par les transactions.
    const actuels = (await Promise.all(refs.map((ref) => transaction.get(ref)))).map(versContenuEnregistre);
    const change = actuels.findIndex((a, i) => (a?.majLe ?? null) !== ecritures[i].base);
    if (change >= 0) return { actuel: actuels[change] };
    ecritures.forEach((e, i) => transaction.set(refs[i], { donnees: e.donnees, majLe: serverTimestamp(), majPar: identifiant }));
    return null;
  });
  if (conflit) return { conflit: conflit.actuel };
  // Relues pour connaître l'heure du serveur.
  const relus = await Promise.all(refs.map(async (ref) => versContenuEnregistre(await getDocFromServer(ref))));
  return { enregistres: relus.map((r, i) => r ?? { donnees: ecritures[i].donnees, majLe: Date.now(), majPar: identifiant }) };
}

/** Un seul contenu : voir enregistrerContenus. */
export async function enregistrerContenu(
  collection: CollectionContenu,
  id: string,
  donnees: string,
  identifiant: string,
  base: number | null,
): Promise<{ enregistre: ContenuEnregistre } | { conflit: ContenuEnregistre | null }> {
  const r = await enregistrerContenus([{ collection, id, donnees, base }], identifiant);
  return "conflit" in r ? r : { enregistre: r.enregistres[0] };
}
