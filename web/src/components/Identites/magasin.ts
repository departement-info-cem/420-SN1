/**
 * Identités déchiffrées, EN MÉMOIRE SEULEMENT : la clé privée collée et les noms disparaissent au rechargement de la
 * page ou dans un nouvel onglet. Rien n'est écrit dans localStorage (les copies locales du site gardent le champ
 * « identite » chiffré, ou le pseudonyme).
 */
import { useSyncExternalStore } from "react";
import { empreinteClePrivee, importerClePrivee } from "../Evaluations/chiffrement";
import { dechiffrerIdentite, estIdentiteChiffree, type Identite, type IdentiteChiffree } from "./chiffrement";
import { matricules } from "./numeros";

export interface CleDeverrouillee {
  cle: CryptoKey;
  empreinte: string;
}

let cle: CleDeverrouillee | null = null;
let moi = "";
let version = 0;
const enveloppes = new Map<string, IdentiteChiffree>();
const claires = new Map<string, Identite>();
const abonnes = new Set<() => void>();

function signaler(): void {
  version += 1;
  abonnes.forEach((f) => f());
}

async function dechiffrer(courriel: string): Promise<boolean> {
  const env = enveloppes.get(courriel);
  const k = cle;
  if (!env || !k) return false;
  const identite = await dechiffrerIdentite(env, moi, k.cle).catch(() => null);
  if (!identite || cle !== k) return false;
  claires.set(courriel, identite);
  matricules.set(courriel, identite.matricule);
  return true;
}

/** Retient le champ « identite » d'une autorisation lue (sans effet s'il est absent). */
export async function noterIdentite(courriel: string, identite: unknown): Promise<void> {
  if (!estIdentiteChiffree(identite)) return;
  if (enveloppes.get(courriel)?.d === identite.d && (claires.has(courriel) || !cle)) return;
  enveloppes.set(courriel, identite);
  claires.delete(courriel);
  matricules.delete(courriel);
  if (await dechiffrer(courriel)) signaler();
}

/** Lance une ErreurCle si le texte collé n'est pas une clé privée. */
export async function deverrouiller(pem: string, courriel: string): Promise<CleDeverrouillee> {
  const privee = await importerClePrivee(pem);
  cle = { cle: privee, empreinte: await empreinteClePrivee(privee) };
  moi = courriel;
  await Promise.all([...enveloppes.keys()].map(dechiffrer));
  signaler();
  return cle;
}

export function verrouiller(): void {
  cle = null;
  claires.clear();
  matricules.clear();
  signaler();
}

const abonner = (f: () => void) => {
  abonnes.add(f);
  return () => void abonnes.delete(f);
};

export function useCleDeverrouillee(): CleDeverrouillee | null {
  return useSyncExternalStore(abonner, () => cle, () => null);
}

/** Change à chaque identité nouvellement déchiffrée : à mettre dans les dépendances d'un useMemo. */
export function useVersionIdentites(): number {
  return useSyncExternalStore(abonner, () => version, () => 0);
}

export const identiteDe = (courriel: string): Identite | undefined => claires.get(courriel);

/** La liste avec « nom » et « prenom » remplis pour les identités déchiffrées (retient aussi les champs chiffrés). */
export function avecIdentites<T extends { courriel: string; identite?: unknown }>(liste: readonly T[]): (T & { nom?: string; prenom?: string })[] {
  return liste.map((e) => {
    if (enveloppes.get(e.courriel) !== e.identite) void noterIdentite(e.courriel, e.identite);
    const i = claires.get(e.courriel);
    return i ? { ...e, nom: i.nom, prenom: i.prenom } : { ...e };
  });
}
