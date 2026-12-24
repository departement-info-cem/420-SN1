/**
 * Chiffrement du nom, du prénom et du N° étudiant (PLAN-PSEUDONYMES.md) — API Web Crypto, dans le navigateur.
 *
 * Champ « identite » de autorisations/{pseudonyme} : le JSON est chiffré (AES-GCM 256) avec une clé aléatoire propre à
 * l'étudiant·e, et cette clé est chiffrée (RSA-OAEP) une fois pour CHAQUE enseignant·e du groupe (« cles »), avec sa
 * clé publique (evalCles/{courriel}, la même que pour les évaluations). Une seule clé privée par enseignant·e.
 *
 * Aucune dépendance au reste du site : testé directement avec Node (identites.test.mjs).
 */

export interface Identite {
  nom: string;
  prenom: string;
  /** Vide pour un compte de test. */
  matricule: string;
}

export interface Destinataire {
  identifiant: string;
  /** Clé publique (JWK sérialisée) et son empreinte, telles que publiées dans evalCles. */
  jwk: string;
  empreinte: string;
}

export interface IdentiteChiffree {
  v: 1;
  iv: string;
  d: string;
  cles: Record<string, { e: string; k: string }>;
}

const RSA = { name: "RSA-OAEP", hash: "SHA-256" } as const;

const versBase64 = (o: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(o as ArrayBuffer)));
const depuisBase64 = (t: string): Uint8Array => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

export function estIdentiteChiffree(v: unknown): v is IdentiteChiffree {
  const i = v as IdentiteChiffree | null;
  return !!i && i.v === 1 && typeof i.iv === "string" && typeof i.d === "string" && !!i.cles && typeof i.cles === "object";
}

async function envelopper(brute: ArrayBuffer | Uint8Array, d: Destinataire): Promise<{ e: string; k: string }> {
  const j = JSON.parse(d.jwk) as JsonWebKey;
  const publique = await crypto.subtle.importKey("jwk", { kty: "RSA", e: j.e, n: j.n, alg: "RSA-OAEP-256", ext: true }, RSA, false, ["encrypt"]);
  return { e: d.empreinte, k: versBase64(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, publique, brute)) };
}

export async function chiffrerIdentite(identite: Identite, destinataires: readonly Destinataire[]): Promise<IdentiteChiffree> {
  if (destinataires.length === 0) throw new Error("Aucun·e enseignant·e du groupe n'a de clé de chiffrement.");
  const aes = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const d = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(identite)));
  const brute = await crypto.subtle.exportKey("raw", aes);
  const cles: IdentiteChiffree["cles"] = {};
  for (const dest of destinataires) cles[dest.identifiant] = await envelopper(brute, dest);
  return { v: 1, iv: versBase64(iv), d: versBase64(d), cles };
}

/** Clé AES de l'étudiant·e, ouverte avec ma copie. null : pas de copie pour moi, ou faite pour une autre clé. */
async function ouvrir(env: IdentiteChiffree, moi: string, clePrivee: CryptoKey): Promise<ArrayBuffer | null> {
  const copie = env.cles[moi];
  if (!copie) return null;
  try {
    return await crypto.subtle.decrypt({ name: "RSA-OAEP" }, clePrivee, depuisBase64(copie.k));
  } catch {
    return null;
  }
}

export async function dechiffrerIdentite(env: IdentiteChiffree, moi: string, clePrivee: CryptoKey): Promise<Identite | null> {
  const brute = await ouvrir(env, moi, clePrivee);
  if (!brute) return null;
  const aes = await crypto.subtle.importKey("raw", brute, { name: "AES-GCM" }, false, ["decrypt"]);
  const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: depuisBase64(env.iv) }, aes, depuisBase64(env.d));
  return JSON.parse(new TextDecoder().decode(clair)) as Identite;
}

/**
 * Redonne une copie à chaque destinataire qui n'en a pas, ou dont la clé a changé, et retire les copies des autres.
 * null : rien à changer, ou je ne peux pas ouvrir cette identité.
 */
export async function partagerIdentite(
  env: IdentiteChiffree,
  moi: string,
  clePrivee: CryptoKey,
  destinataires: readonly Destinataire[],
): Promise<IdentiteChiffree | null> {
  if (destinataires.length === 0) return null;
  const aJour = destinataires.every((d) => env.cles[d.identifiant]?.e === d.empreinte);
  if (aJour && Object.keys(env.cles).length === destinataires.length) return null;
  const brute = await ouvrir(env, moi, clePrivee);
  if (!brute) return null;
  const cles: IdentiteChiffree["cles"] = {};
  for (const d of destinataires) {
    cles[d.identifiant] = env.cles[d.identifiant]?.e === d.empreinte ? env.cles[d.identifiant] : await envelopper(brute, d);
  }
  return { ...env, cles };
}
