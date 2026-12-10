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
  doc,
  getDoc,
  deleteDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { normaliserExercice } from "../Exercices/normaliser";
import type { Consentement, ExerciceDoc } from "../Exercices/types";
import {
  firebaseConfig,
  type Autorisation,
  type Profil,
} from "./config";

const app = getApps()[0] ?? initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "fr";
void setPersistence(auth, browserLocalPersistence);
const db = getFirestore(app);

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
  const courriel = jeton.claims.courriel;
  return typeof courriel === "string" ? courriel : null;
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

export async function lireAutorisation(courriel: string): Promise<Autorisation | null> {
  const snap = await getDoc(doc(db, "autorisations", courriel));
  return snap.exists() ? (snap.data() as Autorisation) : null;
}

// ── Profils ────────────────────────────────────────────────────────────────────

export async function lireProfil(uid: string): Promise<Profil | null> {
  const snap = await getDoc(doc(db, "profils", uid));
  return snap.exists() ? (snap.data() as Profil) : null;
}

export function enregistrerProfil(uid: string, profil: Profil): Promise<void> {
  return setDoc(doc(db, "profils", uid), { ...profil, majLe: serverTimestamp() });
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

export function enregistrerAideMemoire(uid: string, courriel: string, donnees: DonneesAideMemoire): Promise<void> {
  return setDoc(doc(db, "aideMemoires", uid), {
    courriel,
    version: donnees.version,
    sections: donnees.sections,
    modifieLe: Math.round(donnees.modifieLe),
    majLe: serverTimestamp(),
  });
}

// ── Progression : questionnaires d'auto-validation et traces interactives (src/components/Progression) ──

/** Sous-collection de progression/{uid} (garder synchronisé avec firestore.rules). */
export type TypeProgression = "questionnaires" | "traces";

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

// La fiche progression/{uid} (courriel de la session) est écrite une fois par session : les règles s'en
// servent pour retrouver le groupe de l'étudiant quand un enseignant lit ses exercices.
const fichesEcrites = new Set<string>();

export async function enregistrerProgression(
  uid: string,
  courriel: string,
  type: TypeProgression,
  id: string,
  donnees: string,
): Promise<void> {
  const cleFiche = `${uid}:${courriel}`;
  if (!fichesEcrites.has(cleFiche)) {
    await setDoc(doc(db, "progression", uid), { courriel, majLe: serverTimestamp() });
    fichesEcrites.add(cleFiche);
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
 * Événements journalisés dans journalisation/{auto} (lus par les enseignants du groupe, voir firestore.rules).
 * Nouveau type : l'ajouter ici et dans evenementValide (firestore.rules), avec ses tests.
 */
export type Evenement =
  | {
      type: "consultation-solution";
      details: { rencontre: number; solution: string };
    }
  | {
      type: "consultation-comparaison";
      details: { rencontre: number; exercice: string };
    };

export async function journaliser(uid: string, courriel: string, evenement: Evenement): Promise<void> {
  await addDoc(collection(db, "journalisation"), {
    type: evenement.type,
    uid,
    courriel,
    date: serverTimestamp(),
    details: evenement.details,
  });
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
  return onSnapshot(
    collection(db, "progression", uid, "exercices"),
    (snap) => rappel(exercicesDe(snap.docs)),
    erreur,
  );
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

/**
 * uid d'un étudiant à partir de son courriel (fiche progression/{uid}, écrite à sa première sauvegarde).
 * null : l'étudiant n'a encore rien enregistré. Réservé aux enseignants de son groupe (firestore.rules).
 */
export async function trouverUidEtudiant(courriel: string): Promise<string | null> {
  const snap = await getDocs(query(collection(db, "progression"), where("courriel", "==", courriel)));
  return snap.docs[0]?.id ?? null;
}

export interface EtudiantDuGroupe {
  courriel: string;
  groupe: string;
  /** Absent tant que l'étudiant ne s'est jamais connecté et n'a pas créé son profil. */
  uid?: string;
  surnom?: string;
}

/**
 * Étudiants des groupes donnés (autorisations/{courriel}, rôle étudiant), avec l'uid et le surnom de leur profil
 * quand il existe. Réservé aux enseignants (firestore.rules : lecture de autorisations et profils).
 */
export async function lireEtudiantsDesGroupes(groupes: string[]): Promise<EtudiantDuGroupe[]> {
  const [autorisations, profils] = await Promise.all([
    getDocs(query(collection(db, "autorisations"), where("role", "==", "etudiant"))),
    getDocs(collection(db, "profils")),
  ]);
  const profilParCourriel = new Map<string, { uid: string; surnom?: string }>();
  profils.forEach((p) => {
    const d = p.data();
    if (typeof d.courriel === "string") profilParCourriel.set(d.courriel, { uid: p.id, surnom: typeof d.surnom === "string" ? d.surnom : undefined });
  });
  const etudiants: EtudiantDuGroupe[] = [];
  autorisations.forEach((a) => {
    const groupe = a.data().groupe;
    if (typeof groupe !== "string" || !groupes.includes(groupe)) return;
    etudiants.push({ courriel: a.id, groupe, ...profilParCourriel.get(a.id) });
  });
  return etudiants;
}

// ── Consentement à la rétroaction IAG (consentements/{uid}) ────────────────────────

export async function lireConsentement(uid: string): Promise<Consentement | null> {
  const snap = await getDoc(doc(db, "consentements", uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  if (typeof d.retroactionIag !== "boolean") return null;
  return { retroactionIag: d.retroactionIag, decideLe: typeof d.decideLe?.toMillis === "function" ? d.decideLe.toMillis() : 0 };
}

export function enregistrerConsentement(uid: string, courriel: string, retroactionIag: boolean): Promise<void> {
  return setDoc(doc(db, "consentements", uid), {
    courriel,
    version: 1,
    retroactionIag,
    decideLe: serverTimestamp(),
    majLe: serverTimestamp(),
  });
}

/** Retirer sa décision (droit à l'effacement) : la personne sera de nouveau invitée à choisir. */
export function supprimerConsentement(uid: string): Promise<void> {
  return deleteDoc(doc(db, "consentements", uid));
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
  queryString: string;
  domain: string;
  userAgent: string;
}

/**
 * Crée (id null) ou met à jour la rétroaction retroactions/{id} de la personne connectée, identifiée par son uid
 * et son courriel (celui de la session, vérifié par firestore.rules).
 * Retourne l'identifiant du document, à repasser pour les envois suivants (commentaire, nouvelle note).
 */
export async function enregistrerRetroaction(
  id: string | null,
  uid: string,
  courriel: string,
  contenu: ContenuRetroaction,
): Promise<string> {
  const ref = id ? doc(db, "retroactions", id) : doc(collection(db, "retroactions"));
  const donnees = { uid, courriel, ...contenu, updatedAt: serverTimestamp(), submittedAt: serverTimestamp() };
  if (id) await setDoc(ref, donnees, { merge: true });
  else await setDoc(ref, { ...donnees, createdAt: serverTimestamp() });
  // Garde la liste de lireMesRetroactions à jour sans relire Firestore.
  const liste = mesRetroactions.get(uid);
  if (liste) {
    const maj: MaRetroaction = {
      id: ref.id,
      surveyId: contenu.surveyId,
      rating: contenu.rating,
      comment: contenu.comment,
      date: Date.now(),
    };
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

/** Rétroactions de la personne connectée (firestore.rules : requête filtrée sur son uid). */
export function lireMesRetroactions(uid: string): Promise<MaRetroaction[]> {
  let liste = mesRetroactions.get(uid);
  if (!liste) {
    liste = getDocs(query(collection(db, "retroactions"), where("uid", "==", uid))).then((snap) =>
      snap.docs.map((d) => {
        const donnees = d.data();
        const envoi = donnees.submittedAt;
        return {
          id: d.id,
          surveyId: typeof donnees.surveyId === "string" ? donnees.surveyId : "",
          rating: typeof donnees.rating === "number" ? donnees.rating : 0,
          comment: typeof donnees.comment === "string" ? donnees.comment : "",
          date: typeof envoi?.toMillis === "function" ? envoi.toMillis() : 0,
        };
      }),
    );
    // Échec (réseau, règles pas encore déployées) : on réessaiera au prochain composant.
    liste.catch(() => mesRetroactions.delete(uid));
    mesRetroactions.set(uid, liste);
  }
  return liste;
}

/** Suit toutes les rétroactions (enseignants seulement, voir firestore.rules). */
export function ecouterRetroactions(
  rappel: (documents: Array<Record<string, unknown> & { id: string }>) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  return onSnapshot(
    collection(db, "retroactions"),
    (snap) => rappel(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
    erreur,
  );
}

/** Note interne d'un enseignant sur une rétroaction. */
export function enregistrerNoteRetroaction(id: string, note: string): Promise<void> {
  return updateDoc(doc(db, "retroactions", id), { note });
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
 * Une requête par sondage et par chargement du site : seuls les documents de ce sondage sont lus.
 */
export function lireResumeSondage(surveyId: string): Promise<ResumeSondage> {
  let resume = resumes.get(surveyId);
  if (!resume) {
    resume = Promise.all([
      getDocs(query(collection(db, "retroactions"), where("surveyId", "==", surveyId))),
      lireCourrielsEnseignants(),
    ]).then(([snap, enseignants]) => {
      const repartition = [0, 0, 0, 0, 0];
      let somme = 0;
      let commentaires = 0;
      let derniere = 0;
      snap.docs.forEach((d) => {
        const donnees = d.data();
        const note = donnees.rating;
        if (typeof note !== "number" || note < 1 || note > 5) return;
        if (typeof donnees.courriel === "string" && enseignants.has(donnees.courriel)) return;
        repartition[Math.round(note) - 1] += 1;
        somme += note;
        if (typeof donnees.comment === "string" && donnees.comment.trim()) commentaires += 1;
        derniere = Math.max(derniere, dateMs(donnees.submittedAt));
      });
      const nombre = repartition.reduce((s, n) => s + n, 0);
      return { nombre, moyenne: nombre ? somme / nombre : 0, commentaires, repartition, derniere: derniere || null };
    });
    resume.catch(() => resumes.delete(surveyId));
    resumes.set(surveyId, resume);
  }
  return resume;
}
