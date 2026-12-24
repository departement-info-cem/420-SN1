/**
 * Rythme des signalements d'une machine à l'écran « Séance en cours ». Chaque signalement coûte des lectures et une
 * écriture Firestore (quota quotidien) : on écrit quand ce que voit l'enseignant·e change, sinon de loin en loin pour
 * montrer que la machine est encore là. Sans React ni Firebase, testé dans evaluations.test.mjs.
 */
import type { EtatMachine } from "./types";

/** Deux changements de progression sont séparés d'au moins 15 s. */
export const ECART_PROGRESSION = 15_000;
/** Sans changement, la machine se manifeste toutes les 2 minutes. */
export const ECART_PRESENCE = 2 * 60_000;
/** Au-delà, l'enseignant·e voit la machine « inactive » : au moins deux signes de présence manqués. */
export const INACTIVE_APRES = 5 * 60_000;

export interface Signal {
  etat: EtatMachine;
  repondus: number;
  total: number;
}

export interface Envoi {
  signal: Signal;
  le: number;
  echec: boolean;
}

/** Attente (ms) avant d'envoyer « signal », selon le dernier envoi (null : aucun). */
export function delaiSignal(dernier: Envoi | null, signal: Signal, maintenant: number): number {
  if (!dernier || dernier.signal.etat !== signal.etat) return 0;
  const change = dernier.signal.repondus !== signal.repondus || dernier.signal.total !== signal.total;
  return Math.max(0, dernier.le + (change || dernier.echec ? ECART_PROGRESSION : ECART_PRESENCE) - maintenant);
}

/**
 * Envoie « signal » au bon moment, puis le répète comme signe de présence. « dernier » survit d'un signal à l'autre.
 * Retourne l'arrêt.
 */
export function suivre(dernier: { current: Envoi | null }, signal: Signal, envoyer: (s: Signal) => Promise<boolean>): () => void {
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let actif = true;
  const planifier = () => {
    clearTimeout(minuterie);
    minuterie = setTimeout(() => {
      const envoi: Envoi = { signal, le: Date.now(), echec: false };
      dernier.current = envoi;
      void envoyer(signal).then((ok) => {
        envoi.echec = !ok;
        if (!ok && actif) planifier(); // réessayé plus tôt qu'un signe de présence
      });
      planifier();
    }, delaiSignal(dernier.current, signal, Date.now()));
  };
  planifier();
  return () => {
    actif = false;
    clearTimeout(minuterie);
  };
}
