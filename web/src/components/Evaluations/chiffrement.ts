/**
 * Chiffrement des soumissions d'évaluation (PLAN-EVALUATIONS.md § 6) — API Web Crypto, rien côté serveur.
 *
 * - Chaque enseignant·e a un couple RSA-OAEP 2048 (SHA-256), généré dans son navigateur. La clé publique (JWK) est
 *   publiée dans evalCles/{courriel}; la clé privée est remise une seule fois au format PEM (PKCS#8) et gardée dans
 *   son gestionnaire de secrets.
 * - Chiffrement hybride : une clé AES-GCM 256 aléatoire chiffre le JSON, elle-même chiffrée par RSA-OAEP. Le tout
 *   est un JSON compact encodé en base64 (champ « donnees » de evalSoumissions).
 *
 * Ce module n'utilise que `crypto.subtle` (navigateur en contexte sécurisé, ou Node.js pour les tests) et ne
 * dépend d'aucun autre fichier du site : `npm run test:evaluations` l'importe directement.
 */

const RSA = { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" } as const;
const VERSION = 1;

function subtil(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  if (!s) {
    throw new Error(
      "Chiffrement indisponible : la page doit être ouverte en HTTPS (serveur en classe) ou sur localhost.",
    );
  }
  return s;
}

/** true si le navigateur peut chiffrer (contexte sécurisé). */
export function chiffrementDisponible(): boolean {
  return !!globalThis.crypto?.subtle;
}

// ── base64 ─────────────────────────────────────────────────────────────────────
function versBase64(octets: ArrayBuffer | Uint8Array): string {
  const u = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
function depuisBase64(texte: string): Uint8Array {
  const s = atob(texte);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

// ── Clés ───────────────────────────────────────────────────────────────────────
export interface CoupleCles {
  /** Clé publique au format JWK, sérialisée (champ « jwk » de evalCles). */
  jwkPublique: string;
  /** Clé privée PEM (PKCS#8), à remettre à l'enseignant·e. */
  pemPrive: string;
  /** Empreinte de la clé publique, « 7F3A · 91C2 · 0B6E ». */
  empreinte: string;
}

/** Génère un nouveau couple de clés (première utilisation, ou « Régénérer la clé »). */
export async function genererCouple(): Promise<CoupleCles> {
  const paire = (await subtil().generateKey(RSA, true, ["encrypt", "decrypt"])) as CryptoKeyPair;
  const jwk = await subtil().exportKey("jwk", paire.publicKey);
  const pkcs8 = await subtil().exportKey("pkcs8", paire.privateKey);
  const jwkPublique = jwkCanonique(jwk);
  return { jwkPublique, pemPrive: versPem(pkcs8), empreinte: await empreinteDe(jwkPublique) };
}

/** JWK publique réduite à ses champs essentiels, dans un ordre fixe (même empreinte partout). */
function jwkCanonique(jwk: JsonWebKey): string {
  return JSON.stringify({ alg: "RSA-OAEP-256", e: jwk.e, kty: "RSA", n: jwk.n });
}

/** Empreinte lisible (SHA-256, 6 premiers octets) : sert à reconnaître une clé à l'écran. */
export async function empreinteDe(jwkPublique: string): Promise<string> {
  const j = JSON.parse(jwkPublique) as JsonWebKey;
  const hache = new Uint8Array(await subtil().digest("SHA-256", new TextEncoder().encode(`${j.e}.${j.n}`)));
  const hex = [...hache.subarray(0, 6)].map((o) => o.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `${hex.slice(0, 4)} · ${hex.slice(4, 8)} · ${hex.slice(8, 12)}`;
}

function versPem(pkcs8: ArrayBuffer): string {
  const lignes = versBase64(pkcs8).match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lignes.join("\n")}\n-----END PRIVATE KEY-----\n`;
}

/** Erreur lisible, pour une clé collée invalide ou qui ne correspond pas. */
export class ErreurCle extends Error {}

/** Lit une clé privée PEM collée par l'enseignant·e (espaces et retours de ligne tolérés). */
export async function importerClePrivee(pem: string): Promise<CryptoKey> {
  const corps = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  if (!corps || !/^[A-Za-z0-9+/=]+$/.test(corps)) {
    throw new ErreurCle("Ce texte n'est pas une clé privée : colle tout le bloc, de « -----BEGIN PRIVATE KEY----- » à la fin.");
  }
  try {
    return await subtil().importKey("pkcs8", depuisBase64(corps), RSA, true, ["decrypt"]);
  } catch {
    throw new ErreurCle("Cette clé privée est incomplète ou abîmée : vérifie que tu l'as copiée en entier.");
  }
}

/** Empreinte de la clé publique correspondant à une clé privée (pour vérifier qu'elle est la bonne). */
export async function empreinteClePrivee(cle: CryptoKey): Promise<string> {
  const jwk = await subtil().exportKey("jwk", cle);
  return empreinteDe(jwkCanonique(jwk));
}

async function importerClePublique(jwkPublique: string): Promise<CryptoKey> {
  const j = JSON.parse(jwkPublique) as JsonWebKey;
  return subtil().importKey("jwk", { kty: "RSA", e: j.e, n: j.n, alg: "RSA-OAEP-256", ext: true }, RSA, false, ["encrypt"]);
}

// ── Chiffrer / déchiffrer ─────────────────────────────────────────────────────
interface Enveloppe {
  v: number;
  /** Empreinte de la clé publique utilisée (absente des premières soumissions) : dit quelle clé privée il faut. */
  e?: string;
  /** Clé AES chiffrée par RSA-OAEP. */
  k: string;
  iv: string;
  /** JSON chiffré par AES-GCM. */
  d: string;
}

/** Chiffre une valeur JSON pour la clé publique donnée. Retourne le texte du champ « donnees ». */
export async function chiffrer(valeur: unknown, jwkPublique: string): Promise<string> {
  const s = subtil();
  const publique = await importerClePublique(jwkPublique);
  const aes = await s.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const clair = new TextEncoder().encode(JSON.stringify(valeur));
  const chiffre = await s.encrypt({ name: "AES-GCM", iv }, aes, clair);
  const brute = await s.exportKey("raw", aes);
  const cleChiffree = await s.encrypt({ name: "RSA-OAEP" }, publique, brute);
  const enveloppe: Enveloppe = { v: VERSION, e: await empreinteDe(jwkPublique), k: versBase64(cleChiffree), iv: versBase64(iv), d: versBase64(chiffre) };
  return versBase64(new TextEncoder().encode(JSON.stringify(enveloppe)));
}

/** Déchiffre le champ « donnees » avec la clé privée de l'enseignant·e. */
export async function dechiffrer<T = unknown>(donnees: string, clePrivee: CryptoKey): Promise<T> {
  const s = subtil();
  let enveloppe: Enveloppe;
  try {
    enveloppe = JSON.parse(new TextDecoder().decode(depuisBase64(donnees))) as Enveloppe;
  } catch {
    throw new ErreurCle("Soumission illisible (format inconnu).");
  }
  if (enveloppe.v !== VERSION) throw new ErreurCle(`Soumission d'une version inconnue (${enveloppe.v}).`);
  let brute: ArrayBuffer;
  try {
    brute = await s.decrypt({ name: "RSA-OAEP" }, clePrivee, depuisBase64(enveloppe.k));
  } catch {
    throw new ErreurCle(
      `Cette soumission a été chiffrée avec une autre clé que celle que tu as collée${enveloppe.e ? ` : il faut la clé privée d'empreinte ${enveloppe.e}` : ""}.`,
    );
  }
  const aes = await s.importKey("raw", brute, { name: "AES-GCM" }, false, ["decrypt"]);
  const clair = await s.decrypt({ name: "AES-GCM", iv: depuisBase64(enveloppe.iv) }, aes, depuisBase64(enveloppe.d));
  return JSON.parse(new TextDecoder().decode(clair)) as T;
}
