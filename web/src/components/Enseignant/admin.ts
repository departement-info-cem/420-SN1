/**
 * Calculs purs de l'administration (écrans 18 et 19) : testés par ../Exercices/calculs.test.mjs.
 */

export const COURRIEL_CEGEP = /^[a-z0-9._-]+@cegepmontpetit\.ca$/;
export const NUMERO_GROUPE = /^\d{4}$/;

/** Échéance de destruction (loi 25) : un mois après la fin de la session, même jour (fin du mois au besoin). */
export function echeanceDestruction(finSession: number): number {
  if (!finSession) return 0;
  const d = new Date(finSession);
  const jour = d.getDate();
  const cible = new Date(d);
  cible.setDate(1);
  cible.setMonth(cible.getMonth() + 1);
  const dernierJour = new Date(cible.getFullYear(), cible.getMonth() + 1, 0).getDate();
  cible.setDate(Math.min(jour, dernierJour));
  return cible.getTime();
}

/** Le groupe a dépassé son échéance de destruction (ses données doivent être supprimées). */
export function estEchu(finSession: number, maintenant: number): boolean {
  const e = echeanceDestruction(finSession);
  return e > 0 && maintenant >= e;
}

/** « Kevin Leduc » → « K. Leduc » (colonne « Enseignant » de l'écran 19). */
export function initiale(nomComplet: string | undefined, identifiant: string): string {
  const n = (nomComplet ?? "").trim();
  if (!n) return identifiant.split("@")[0];
  const [prenom, ...reste] = n.split(/\s+/);
  return reste.length ? `${prenom[0]}. ${reste.join(" ")}` : prenom;
}

/** « 2026-12-18 » (champ date) ↔ ms, à midi heure de Montréal (évite un décalage d'un jour selon le fuseau). */
export function dateVersMs(valeur: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime() : 0;
}

export function msVersDate(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Tous les groupes connus : fiches (groupes/{n}) et groupes cités par un enseignant, triés. */
export function tousLesGroupes(fiches: readonly { numero: string }[], enseignants: readonly { groupes: readonly string[] }[]): string[] {
  return [...new Set([...fiches.map((f) => f.numero), ...enseignants.flatMap((e) => e.groupes)])].sort();
}
