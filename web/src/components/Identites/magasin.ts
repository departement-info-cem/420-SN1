/**
 * Identités déchiffrées, EN MÉMOIRE SEULEMENT : la clé privée collée et les noms disparaissent au rechargement de la
 * page ou dans un nouvel onglet. Rien n'est écrit dans localStorage (les copies locales du site gardent les champs
 * « identite », « github » et « depotChiffre » chiffrés, ou le pseudonyme).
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
/** Noms GitHub (champ « github »), même enveloppe que l'identité. */
const enveloppesGithub = new Map<string, IdentiteChiffree>();
const logins = new Map<string, string>();
/** Noms de dépôts déchiffrés par le serveur (fonction nomsDepots), par valeur chiffrée. */
const depots = new Map<string, string>();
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

async function dechiffrerGithub(courriel: string): Promise<boolean> {
  const env = enveloppesGithub.get(courriel);
  const k = cle;
  if (!env || !k) return false;
  const contenu = (await dechiffrerIdentite(env, moi, k.cle).catch(() => null)) as unknown as { login?: string } | null;
  if (!contenu?.login || cle !== k) return false;
  logins.set(courriel, contenu.login);
  return true;
}

/** Retient le champ « github » d'une autorisation lue (sans effet s'il est absent). */
export async function noterGithub(courriel: string, github: unknown): Promise<void> {
  if (!estIdentiteChiffree(github)) return;
  if (enveloppesGithub.get(courriel)?.d === github.d && (logins.has(courriel) || !cle)) return;
  enveloppesGithub.set(courriel, github);
  logins.delete(courriel);
  if (await dechiffrerGithub(courriel)) signaler();
}

export const depotConnu = (chiffre: string): boolean => depots.has(chiffre);

/** Sans effet si la page a été reverrouillée entre-temps. */
export function noterDepots(noms: Record<string, string>): void {
  if (!cle) return;
  for (const [chiffre, nom] of Object.entries(noms)) depots.set(chiffre, nom);
  signaler();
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
  await Promise.all([...[...enveloppes.keys()].map(dechiffrer), ...[...enveloppesGithub.keys()].map(dechiffrerGithub)]);
  signaler();
  return cle;
}

export function verrouiller(): void {
  cle = null;
  claires.clear();
  logins.clear();
  depots.clear();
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

/**
 * La liste avec « nom », « prenom », « loginGithub » et « depot » remplis pour ce qui est déchiffré (retient aussi les
 * champs chiffrés).
 */
export function avecIdentites<T extends { courriel: string; identite?: unknown; github?: unknown; depotChiffre?: string }>(
  liste: readonly T[],
): (T & { nom?: string; prenom?: string; loginGithub?: string; depot?: string })[] {
  return liste.map((e) => {
    if (enveloppes.get(e.courriel) !== e.identite) void noterIdentite(e.courriel, e.identite);
    if (enveloppesGithub.get(e.courriel) !== e.github) void noterGithub(e.courriel, e.github);
    const i = claires.get(e.courriel);
    const login = logins.get(e.courriel);
    const depot = e.depotChiffre ? depots.get(e.depotChiffre) : undefined;
    return { ...e, ...(i ? { nom: i.nom, prenom: i.prenom } : {}), ...(login ? { loginGithub: login } : {}), ...(depot ? { depot } : {}) };
  });
}
