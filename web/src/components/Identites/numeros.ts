/**
 * N° étudiant à partir de l'identifiant enregistré (pseudonyme « e-… », ou adresse). Sans aucune dépendance : utilisé
 * aussi par les modules testés avec Node. Les N° déchiffrés sont déposés ici par magasin.ts (en mémoire seulement).
 */
export const matricules = new Map<string, string>();

const PSEUDONYME = /^e-([0-9a-f]{6})[0-9a-f]{26}@/;

export const estPseudonyme = (courriel: string): boolean => PSEUDONYME.test(courriel);

/** Sans la clé, le début du pseudonyme. Pour toute autre adresse : la partie avant « @ ». */
export function numeroDe(courriel: string): string {
  const p = PSEUDONYME.exec(courriel);
  if (!p) return courriel.split("@")[0];
  return matricules.get(courriel) || `e-${p[1]}`;
}
