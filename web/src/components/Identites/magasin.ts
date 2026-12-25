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

async function dechiffrer(identifiant: string): Promise<boolean> {
  const env = enveloppes.get(identifiant);
  const k = cle;
  if (!env || !k) return false;
  const identite = await dechiffrerIdentite(env, moi, k.cle).catch(() => null);
  if (!identite || cle !== k) return false;
  claires.set(identifiant, identite);
  matricules.set(identifiant, identite.matricule);
  return true;
}

async function dechiffrerGithub(identifiant: string): Promise<boolean> {
  const env = enveloppesGithub.get(identifiant);
  const k = cle;
  if (!env || !k) return false;
  const contenu = (await dechiffrerIdentite(env, moi, k.cle).catch(() => null)) as unknown as { login?: string } | null;
  if (!contenu?.login || cle !== k) return false;
  logins.set(identifiant, contenu.login);
  return true;
}

/** Retient le champ « github » d'une autorisation lue (sans effet s'il est absent). */
export async function noterGithub(identifiant: string, github: unknown): Promise<void> {
  if (!estIdentiteChiffree(github)) return;
  if (enveloppesGithub.get(identifiant)?.d === github.d && (logins.has(identifiant) || !cle)) return;
  enveloppesGithub.set(identifiant, github);
  logins.delete(identifiant);
  if (await dechiffrerGithub(identifiant)) signaler();
}

export const depotConnu = (chiffre: string): boolean => depots.has(chiffre);

/** Sans effet si la page a été reverrouillée entre-temps. */
export function noterDepots(noms: Record<string, string>): void {
  if (!cle) return;
  for (const [chiffre, nom] of Object.entries(noms)) depots.set(chiffre, nom);
  signaler();
}

/** Retient le champ « identite » d'une autorisation lue (sans effet s'il est absent). */
export async function noterIdentite(identifiant: string, identite: unknown): Promise<void> {
  if (!estIdentiteChiffree(identite)) return;
  if (enveloppes.get(identifiant)?.d === identite.d && (claires.has(identifiant) || !cle)) return;
  enveloppes.set(identifiant, identite);
  claires.delete(identifiant);
  matricules.delete(identifiant);
  if (await dechiffrer(identifiant)) signaler();
}

/** Lance une ErreurCle si le texte collé n'est pas une clé privée. */
export async function deverrouiller(pem: string, identifiant: string): Promise<CleDeverrouillee> {
  const privee = await importerClePrivee(pem);
  cle = { cle: privee, empreinte: await empreinteClePrivee(privee) };
  moi = identifiant;
  await Promise.all([...[...enveloppes.keys()].map(dechiffrer), ...[...enveloppesGithub.keys()].map(dechiffrerGithub)]);
  signaler();
  return cle;
}

/** Pour reprendre les fiches au remplacement de la clé. */
export const cleCourante = (): CleDeverrouillee | null => cle;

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

export const identiteDe = (identifiant: string): Identite | undefined => claires.get(identifiant);

/**
 * La liste avec « nom », « prenom », « loginGithub » et « depot » remplis pour ce qui est déchiffré (retient aussi les
 * champs chiffrés).
 */
export function avecIdentites<T extends { identifiant: string; identite?: unknown; github?: unknown; depotChiffre?: string }>(
  liste: readonly T[],
): (T & { nom?: string; prenom?: string; loginGithub?: string; depot?: string })[] {
  return liste.map((e) => {
    if (enveloppes.get(e.identifiant) !== e.identite) void noterIdentite(e.identifiant, e.identite);
    if (enveloppesGithub.get(e.identifiant) !== e.github) void noterGithub(e.identifiant, e.github);
    const i = claires.get(e.identifiant);
    const login = logins.get(e.identifiant);
    const depot = e.depotChiffre ? depots.get(e.depotChiffre) : undefined;
    return { ...e, ...(i ? { nom: i.nom, prenom: i.prenom } : {}), ...(login ? { loginGithub: login } : {}), ...(depot ? { depot } : {}) };
  });
}
