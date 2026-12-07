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
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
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
export type Evenement = {
  type: "consultation-solution";
  details: { rencontre: number; solution: string };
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
