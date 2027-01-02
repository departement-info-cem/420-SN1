/**
 * Serveurs de correction (écrans 28 et 28a) : calculs sans React ni Firebase, testés par etat.test.mjs.
 * L'état est écrit par l'agent de chaque machine (serveur-correction/agent.py), qui applique les consignes du site.
 */

export type EtatAgent = "desactive" | "demarrage" | "actif" | "arret" | "mise-a-jour" | "erreur";

export interface Serveur {
  machine: string;
  etat: EtatAgent;
  /** Raison de l'erreur. */
  message: string | null;
  /** Commit du code chargé, et sa date (0 : inconnue). */
  version: string;
  versionLe: number;
  /** Rien à installer; null : inconnu (GitHub n'a pas répondu, ou agent d'avant cette vérification). */
  aJour: boolean | null;
  /** Date de la nouvelle version (0 : aucune connue). */
  nouvelleLe: number;
  vuLe: number;
  /** Agent arrêté normalement (une panne ne s'annonce pas). */
  arret: boolean;
  /** Dernière demande de vérification reçue. */
  demande: string | null;
  /** L'IA locale répond. */
  ia: boolean | null;
  enCours: string[];
  /** Depuis l'activation. */
  corrections: number;
  derniereCorrection: { exercice: string; le: number } | null;
  derniereErreur: { message: string; le: number } | null;
  derniereMaj: { ok: boolean; message: string | null; le: number } | null;
}

export interface Demande {
  id: string;
  le: number;
}

/** État voulu de chaque machine, écrit par la page. */
export type Consignes = ReadonlyMap<string, boolean>;

type Silence = "arrete" | "muet" | "verification";
export type EtatServeur = Exclude<EtatAgent, "actif"> | "corrige" | "attente" | "sans-ia" | Silence;

/** Temps laissé aux serveurs pour répondre à une demande (deux fonctions à démarrer, au besoin). */
export const DELAI_REPONSE = 25_000;
/** La page ouverte renouvelle sa demande; le direct des serveurs dure 90 s après chacune (DIRECT de presence.py). */
export const RENOUVELLEMENT = 45_000;
/** Sans souris ni clavier pendant ce temps, la page cesse de renouveler : une page oubliée à l'écran ne consomme presque rien. */
export const PAUSE = 10 * 60_000;
/** Pendant un renouvellement, un état aussi récent reste affiché au lieu de « Vérification… ». */
const RECENT = 100_000;
/** Deux signes de vie manqués (un aux 30 minutes, INTERVALLE de presence.py) et une marge. */
export const SILENCE = 65 * 60_000;

/** `echueLe` : heure de la dernière demande dont le délai de réponse est écoulé (0 : aucune). */
export function etatDe(s: Serveur, demande: Demande | null, echueLe: number, maintenant: number): EtatServeur {
  if (s.arret) return "arrete";
  // Un signe de vie plus récent que la demande vaut une réponse (serveur démarré ou reconnecté depuis).
  if (demande && s.demande !== demande.id && s.vuLe < demande.le) {
    if (s.vuLe < echueLe) return "muet";
    if (maintenant - s.vuLe > RECENT) return "verification";
  }
  if (maintenant - s.vuLe > SILENCE) return "muet";
  if (s.etat !== "actif") return s.etat;
  if (s.ia === false) return "sans-ia";
  return s.enCours.length ? "corrige" : "attente";
}

/** Le serveur prend des corrections. */
export const enService = (e: EtatServeur): boolean => e === "corrige" || e === "attente" || e === "sans-ia";
/** L'agent répond : les boutons agissent tout de suite. */
export const joignable = (e: EtatServeur): boolean => e !== "arrete" && e !== "muet" && e !== "verification";

export interface Ligne extends Serveur {
  affiche: EtatServeur;
  /** État voulu. */
  voulu: boolean;
  /** Consigne envoyée, que l'agent n'a pas encore commencé à appliquer. */
  demandee: boolean;
}

export function lignes(serveurs: readonly Serveur[], consignes: Consignes, demande: Demande | null, echueLe: number, maintenant: number): Ligne[] {
  return [...serveurs]
    .sort((a, b) => a.machine.localeCompare(b.machine, "fr", { numeric: true }))
    .map((s) => {
      const affiche = etatDe(s, demande, echueLe, maintenant);
      const voulu = consignes.get(s.machine) ?? false;
      const enMarche = s.etat === "actif" || s.etat === "demarrage";
      return { ...s, affiche, voulu, demandee: joignable(affiche) && (voulu ? s.etat === "desactive" : enMarche) };
    });
}

/**
 * Avis de l'accueil si aucun serveur ne corrige : « inactifs » (un agent répond : le serveur s'active sur le site) ou
 * « panne ». null si tout va bien ou si aucun serveur n'est connu.
 */
export function avisSiAucun(serveurs: readonly Serveur[], maintenant: number): { genre: "inactifs" | "panne"; dernier: number } | null {
  const etats = serveurs.map((s) => etatDe(s, null, 0, maintenant));
  if (!etats.length || etats.some(enService)) return null;
  return { genre: etats.some(joignable) ? "inactifs" : "panne", dernier: Math.max(...serveurs.map((s) => s.vuLe)) };
}
