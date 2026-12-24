/**
 * N° étudiant à partir de l'identifiant enregistré (pseudonyme « e-… », ou adresse). Sans aucune dépendance : utilisé
 * aussi par les modules testés avec Node. Les N° déchiffrés sont déposés ici par magasin.ts (en mémoire seulement).
 */
export const matricules = new Map<string, string>();

const PSEUDONYME = /^e-[0-9a-f]{32}$/;

/** Affiché à la place de toute valeur chiffrée tant que la clé n'est pas saisie. */
export const CHIFFRE = "🔒 chiffré";

export const estPseudonyme = (identifiant: string): boolean => PSEUDONYME.test(identifiant);

/** Sans la clé : « 🔒 chiffré ». Pour toute autre adresse que les pseudonymes : la partie avant « @ ». */
export function numeroDe(identifiant: string): string {
  if (!PSEUDONYME.test(identifiant)) return identifiant.split("@")[0];
  return matricules.get(identifiant) || CHIFFRE;
}
