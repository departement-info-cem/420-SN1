/**
 * Configuration publique du projet Firebase « cem-sn1 ».
 *
 * Ces valeurs ne sont pas secrètes : elles identifient le projet auprès de Google. Ce sont les règles
 * de sécurité (firestore.rules) et la fonction de blocage (functions/index.js) qui protègent les données.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDNfChtBbk34IyuIClY90ebrAXTnDsaGBo",
  authDomain: "cem-sn1.firebaseapp.com",
  projectId: "cem-sn1",
  storageBucket: "cem-sn1.firebasestorage.app",
  messagingSenderId: "635965998057",
  appId: "1:635965998057:web:e2ad0525b8c6a6eca9c178",
};

/**
 * Domaine des adresses du Cégep. La connexion se fait avec GitHub : l'étudiant doit avoir ajouté et confirmé son
 * adresse du Cégep dans GitHub (Settings → Emails), et functions/index.js la cherche parmi les adresses vérifiées.
 */
export const DOMAINE = "cegepmontpetit.ca";

/** Présent dans localStorage tant qu'une session est ouverte : évite de charger Firebase sur chaque page sinon. */
export const CLE_SESSION = "sn1-compte-session";

export type Role = "etudiant" | "enseignant";

/** Document autorisations/{courriel} : géré par les enseignants. */
export interface Autorisation {
  role: Role;
  /** Groupe de l'étudiant. */
  groupe?: string;
  /** Groupes de l'enseignant (donne accès en lecture aux aide-mémoires de ces groupes, voir firestore.rules). */
  groupes?: string[];
  /** Enseignant administrateur (écrans 18 et 19). */
  admin?: boolean;
  nomComplet?: string;
}

/** Document profils/{uid} : géré par la personne elle-même (étudiant·e ou enseignant·e). */
export interface Profil {
  identifiant: string;
  surnom: string;
  /** Image 256 × 256 encodée en data URL (WebP ou JPEG), ou null pour l'avatar généré. */
  avatar: string | null;
}

export const SURNOM_MIN = 2;
export const SURNOM_MAX = 24;
/** Garder synchronisé avec firestore.rules. */
export const SURNOM_REGEX = /^[\p{L}\p{N} _.\-]+$/u;
/** Taille maximale de la data URL de l'avatar (garder synchronisé avec firestore.rules). */
export const AVATAR_MAX = 90_000;

export function validerSurnom(surnom: string): string | null {
  const s = surnom.trim();
  if (s.length < SURNOM_MIN || s.length > SURNOM_MAX) {
    return `Ton surnom doit contenir entre ${SURNOM_MIN} et ${SURNOM_MAX} caractères.`;
  }
  if (!SURNOM_REGEX.test(s)) {
    return "Utilise seulement des lettres, des chiffres, des espaces, « _ », « . » ou « - ».";
  }
  return null;
}
