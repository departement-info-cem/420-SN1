/**
 * Choix de la séance parmi celles en cours : une par enseignant·e, donc plusieurs possibles au même moment
 * (deux groupes dans deux locaux). Fonctions pures, testées dans evaluations.test.mjs.
 */
import type { Session } from "./types";

/** Séances actives d'abord, puis la plus récente. */
const parPriorite = (a: Session, b: Session) =>
  Number(b.statut === "active") - Number(a.statut === "active") || b.lanceLe - a.lanceLe;

/**
 * Séance d'un·e étudiant·e connecté·e : celle rejointe avec un code (rattrapage dans un autre groupe), sinon celle
 * de son groupe. null : aucune séance ne le ou la concerne, même si d'autres groupes sont en évaluation.
 */
export function seancePourEtudiant(sessions: Session[], groupe: string | undefined, choisie: string | null): Session | null {
  return (
    sessions.find((s) => s.id === choisie) ??
    sessions.filter((s) => !!groupe && s.groupes.includes(groupe)).sort(parPriorite)[0] ??
    null
  );
}

/** localhost : l'enseignant·e a ouvert le site sur le serveur même, l'adresse vue par les postes est inconnue. */
export const adresseInconnue = (hote: string) => !hote || hote === "localhost" || hote.endsWith(".localhost") || hote === "::1" || hote === "[::1]" || hote.startsWith("127.");

/**
 * Séance active qui concerne une machine dont on ne connaît pas encore l'étudiant·e : lancée depuis le même site (même
 * adresse), pour ne pas rediriger les machines d'un autre local.
 */
export function seanceDuLocal(sessions: Session[], hote: string): Session | null {
  return sessions.filter((s) => s.statut === "active" && (s.hote === hote || adresseInconnue(s.hote))).sort(parPriorite)[0] ?? null;
}

/** Séances à essayer avec un code tapé : la sienne d'abord, puis les autres (rattrapage). */
export function seancesAEssayer(sessions: Session[], sienne: Session | null): Session[] {
  const actives = sessions.filter((s) => s.statut === "active").sort(parPriorite);
  return sienne ? [...actives.filter((s) => s.id === sienne.id), ...actives.filter((s) => s.id !== sienne.id)] : actives;
}
