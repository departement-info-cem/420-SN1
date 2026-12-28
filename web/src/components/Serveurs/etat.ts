/**
 * Serveurs de correction (écrans 28 et 28a) : calculs sans React ni Firebase, testés par etat.test.mjs.
 * L'état est écrit par chaque instance du correcteur (serveur-correction/presence.py).
 */

export interface InstanceServeur {
  id: string;
  machine: string;
  numero: number;
  version: string;
  paralleles: number;
  demarreLe: number;
  vuLe: number;
  /** Arrêt normal (une panne ne s'annonce pas). */
  arret: boolean;
  /** Dernière demande de vérification reçue. */
  demande: string | null;
  /** L'IA locale répond; null si l'instance est arrêtée. */
  ia: boolean | null;
  enCours: string[];
  corrections: number;
  derniereCorrection: { exercice: string; le: number } | null;
  derniereErreur: { message: string; le: number } | null;
}

export interface Demande {
  id: string;
  le: number;
}

export type EtatInstance = "corrige" | "attente" | "sans-ia" | "muette" | "arretee" | "verification";

/** Temps laissé aux instances pour répondre à une demande. */
export const DELAI_REPONSE = 15_000;
/** Deux signes de vie manqués (un aux 30 minutes, INTERVALLE de presence.py) et une marge. */
export const SILENCE = 65 * 60_000;

/** `echue` : le délai de réponse à la demande est écoulé. */
export function etatDe(i: InstanceServeur, demande: Demande | null, echue: boolean, maintenant: number): EtatInstance {
  if (i.arret) return "arretee";
  // Un signe de vie plus récent que la demande vaut une réponse (instance démarrée ou reconnectée depuis).
  if (demande && i.demande !== demande.id && i.vuLe < demande.le) return echue ? "muette" : "verification";
  if (maintenant - i.vuLe > SILENCE) return "muette";
  if (i.ia === false) return "sans-ia";
  return i.enCours.length ? "corrige" : "attente";
}

export const enLigne = (e: EtatInstance): boolean => e === "corrige" || e === "attente" || e === "sans-ia";

export interface Ligne extends InstanceServeur {
  etat: EtatInstance;
}

export interface MachineServeur {
  nom: string;
  instances: Ligne[];
}

/** Machines et instances, toujours dans le même ordre. */
export function parMachine(lignes: readonly Ligne[]): MachineServeur[] {
  const machines = new Map<string, Ligne[]>();
  for (const l of lignes) machines.set(l.machine, [...(machines.get(l.machine) ?? []), l]);
  return [...machines]
    .map(([nom, instances]) => ({ nom, instances: instances.sort((a, b) => a.numero - b.numero) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));
}

/** « 2 instances en ligne, 1 arrêtée ». */
export function resumeMachine({ instances }: MachineServeur): string {
  const n = (f: (e: EtatInstance) => boolean) => instances.filter((i) => f(i.etat)).length;
  const actives = n(enLigne);
  const attente = n((e) => e === "verification");
  const muettes = n((e) => e === "muette");
  const arretees = n((e) => e === "arretee");
  const parties = [
    actives ? `${actives} instance${actives > 1 ? "s" : ""} en ligne` : !attente && "aucune instance en ligne",
    attente > 0 && `${attente} en vérification`,
    muettes > 0 && `${muettes} ne répond${muettes > 1 ? "ent" : ""} pas`,
    arretees > 0 && `${arretees} arrêtée${arretees > 1 ? "s" : ""}`,
  ].filter(Boolean);
  return parties.join(", ").replace(/^./, (l) => l.toUpperCase());
}

/**
 * Instances en ligne qui n'exécutent pas toutes le même code. `machines` : celles qui diffèrent de la majorité, ou []
 * sans majorité (rien ne dit alors laquelle est à jour). null : une seule version.
 */
export function versionsDifferentes(lignes: readonly Ligne[]): { machines: string[]; majorite: string | null } | null {
  const comptes = new Map<string, number>();
  const actives = lignes.filter((l) => enLigne(l.etat));
  for (const l of actives) comptes.set(l.version, (comptes.get(l.version) ?? 0) + 1);
  if (comptes.size < 2) return null;
  const [premiere, seconde] = [...comptes].sort((a, b) => b[1] - a[1]);
  if (premiere[1] === seconde[1]) return { machines: [], majorite: null };
  return { majorite: premiere[0], machines: [...new Set(actives.filter((l) => l.version !== premiere[0]).map((l) => l.machine))].sort() };
}

/**
 * Avis de l'accueil : dernier signe de vie si plus aucune instance n'est en ligne; null si tout va bien ou si aucun
 * serveur n'est connu (rien à annoncer avant la première instance).
 */
export function dernierSigneSiAucun(instances: readonly InstanceServeur[], maintenant: number): number | null {
  if (!instances.length || instances.some((i) => enLigne(etatDe(i, null, false, maintenant)))) return null;
  return Math.max(...instances.map((i) => i.vuLe));
}
