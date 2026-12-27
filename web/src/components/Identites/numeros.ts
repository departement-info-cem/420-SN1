/**
 * N° étudiant à partir de l'identifiant enregistré (pseudonyme « e-… », ou adresse). Sans aucune dépendance : utilisé
 * aussi par les modules testés avec Node. Les N° déchiffrés sont déposés ici par magasin.ts (en mémoire seulement).
 */
export const matricules = new Map<string, string>();

const PSEUDONYME = /^e-[0-9a-f]{32}$/;

/** Affiché à la place de toute valeur chiffrée tant que la clé n'est pas saisie. */
export const CHIFFRE = "🔒 chiffré";

export const estPseudonyme = (identifiant: string): boolean => PSEUDONYME.test(identifiant);

/** Alias d'un compte de test (« test-… ») : montré seulement dans la page Étudiant·es. */
export const estAliasTest = (identifiant: string): boolean => identifiant.startsWith("test-");

/** Sans la clé : « 🔒 chiffré », jamais l'identifiant. Pour toute autre adresse que les pseudonymes : la partie avant « @ ». */
export function numeroDe(identifiant: string): string {
  // Pas de matricule pour un compte de test : présent dans « matricules » une fois son nom déchiffré.
  if (estAliasTest(identifiant)) return matricules.has(identifiant) ? "compte de test" : CHIFFRE;
  if (!PSEUDONYME.test(identifiant)) return identifiant.split("@")[0];
  return matricules.get(identifiant) || CHIFFRE;
}
