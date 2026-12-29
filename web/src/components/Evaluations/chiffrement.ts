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
  /** La même clé privée en 346 caractères sur une ligne, pour les gestionnaires de mots de passe (voir cleCourte). */
  cleCourte: string;
  /** Empreinte de la clé publique, « 7F3A · 91C2 · 0B6E ». */
  empreinte: string;
}

/** Génère un nouveau couple de clés (première utilisation, ou « Régénérer la clé »). */
export async function genererCouple(): Promise<CoupleCles> {
  const paire = (await subtil().generateKey(RSA, true, ["encrypt", "decrypt"])) as CryptoKeyPair;
  const jwk = await subtil().exportKey("jwk", paire.publicKey);
  const pkcs8 = await subtil().exportKey("pkcs8", paire.privateKey);
  const jwkPublique = jwkCanonique(jwk);
  return { jwkPublique, pemPrive: versPem(pkcs8), cleCourte: await cleCourte(paire.privateKey), empreinte: await empreinteDe(jwkPublique) };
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

// ── Clé courte ─────────────────────────────────────────────────────────────────
// Un PEM fait environ 1 680 caractères, et certains gestionnaires intégrés aux navigateurs n'en gardent qu'une partie.
// Les deux nombres premiers de la clé RSA suffisent à la reconstruire : « SN1- » + base64url(p ‖ q), 346 caractères.
const PREFIXE_COURT = "SN1-";
const OCTETS_PREMIER = 128;
const LONGUEUR_COURTE = PREFIXE_COURT.length + Math.ceil((2 * OCTETS_PREMIER * 4) / 3);
const EXPOSANT = BigInt(65537);
const ZERO = BigInt(0);
const UN = BigInt(1);

const versBase64Url = (o: Uint8Array): string => versBase64(o).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const depuisBase64Url = (t: string): Uint8Array => depuisBase64(t.replace(/-/g, "+").replace(/_/g, "/"));
const versEntier = (o: Uint8Array): bigint => BigInt(`0x${[...o].map((b) => b.toString(16).padStart(2, "0")).join("") || "0"}`);
function entierUrl(n: bigint): string {
  const hex = n.toString(16);
  const paire = hex.length % 2 ? `0${hex}` : hex;
  return versBase64Url(Uint8Array.from(paire.match(/../g) ?? [], (h) => parseInt(h, 16)));
}

/** Inverse de a modulo m (Euclide étendu). */
function inverse(a: bigint, m: bigint): bigint {
  let [r0, r1, s0, s1] = [m, a % m, ZERO, UN];
  while (r1 !== ZERO) {
    const quotient = r0 / r1;
    [r0, r1] = [r1, r0 - quotient * r1];
    [s0, s1] = [s1, s0 - quotient * s1];
  }
  if (r0 !== UN) throw new Error("Nombre non inversible");
  return s0 < ZERO ? s0 + m : s0;
}

/** Clé privée complète à partir de ses deux nombres premiers. */
function depuisPremiers(p: bigint, q: bigint): Promise<CryptoKey> {
  const d = inverse(EXPOSANT, (p - UN) * (q - UN));
  const jwk: JsonWebKey = {
    kty: "RSA",
    alg: "RSA-OAEP-256",
    ext: true,
    n: entierUrl(p * q),
    e: entierUrl(EXPOSANT),
    d: entierUrl(d),
    p: entierUrl(p),
    q: entierUrl(q),
    dp: entierUrl(d % (p - UN)),
    dq: entierUrl(d % (q - UN)),
    qi: entierUrl(inverse(q, p)),
  };
  return subtil().importKey("jwk", jwk, RSA, true, ["decrypt"]);
}

/** Forme courte d'une clé privée. Aussi secrète que le PEM. */
export async function cleCourte(cle: CryptoKey): Promise<string> {
  const jwk = await subtil().exportKey("jwk", cle);
  const octets = new Uint8Array(2 * OCTETS_PREMIER);
  octets.set(depuisBase64Url(jwk.p!), 0);
  octets.set(depuisBase64Url(jwk.q!), OCTETS_PREMIER);
  return PREFIXE_COURT + versBase64Url(octets);
}

/** true si le texte a tout ce qu'il faut pour être une clé entière (courte ou PEM) : inutile d'attendre un clic. */
export function cleSembleEntiere(texte: string): boolean {
  const t = texte.trim();
  return t.startsWith(PREFIXE_COURT) ? t.length === LONGUEUR_COURTE : t.includes("END PRIVATE KEY-----");
}

/**
 * Reconstruit une clé PEM dont la fin a été coupée. Une clé PKCS#8 contient dans l'ordre n, e, d, p, q… : tant que n
 * et p sont entiers (environ les 950 premiers caractères), q = n / p et rien n'est perdu. null : trop court ou abîmé.
 */
function premiersDuPemCoupe(corps: string): [bigint, bigint] | null {
  try {
    const o = depuisBase64(corps.replace(/=+$/, "").slice(0, Math.floor(corps.replace(/=+$/, "").length / 4) * 4));
    let i = 0;
    /** Lit l'en-tête DER d'un élément du type attendu; retourne la longueur de son contenu. */
    const entete = (type: number): number => {
      if (o[i++] !== type) throw new Error("DER inattendu");
      let longueur = o[i++];
      if (longueur >= 0x80) {
        let n = longueur - 0x80;
        for (longueur = 0; n > 0; n--) longueur = longueur * 256 + o[i++];
      }
      return longueur;
    };
    const entier = (): bigint => {
      const fin = entete(0x02) + i;
      if (!(fin <= o.length)) throw new Error("Coupé");
      const valeur = versEntier(o.subarray(i, fin));
      i = fin;
      return valeur;
    };
    entete(0x30); // PrivateKeyInfo
    entier(); // version
    const algorithme = entete(0x30);
    i += algorithme;
    entete(0x04);
    entete(0x30); // RSAPrivateKey
    entier(); // version
    const n = entier();
    const e = entier();
    entier(); // d
    const p = entier();
    return e === EXPOSANT && p > UN && n % p === ZERO ? [p, n / p] : null;
  } catch {
    return null;
  }
}

/**
 * Lit une clé privée collée par l'enseignant·e : forme courte ou PEM (espaces et retours de ligne tolérés, fin coupée
 * réparée si possible).
 */
export async function importerClePrivee(pem: string): Promise<CryptoKey> {
  const compact = pem.replace(/\s+/g, "");
  if (compact.startsWith(PREFIXE_COURT)) {
    if (compact.length !== LONGUEUR_COURTE) {
      throw new ErreurCle(`Cette clé a ${compact.length} caractères au lieu de ${LONGUEUR_COURTE} : vérifie que tu l'as copiée en entier.`);
    }
    try {
      const octets = depuisBase64Url(compact.slice(PREFIXE_COURT.length));
      return await depuisPremiers(versEntier(octets.subarray(0, OCTETS_PREMIER)), versEntier(octets.subarray(OCTETS_PREMIER)));
    } catch {
      throw new ErreurCle("Cette clé privée est abîmée : vérifie que tu l'as copiée sans la modifier.");
    }
  }
  // Le pied (« -----END… ») peut lui-même être coupé : tout ce qui suit le premier tiret est ignoré.
  const corps = compact.replace(/^-----BEGINPRIVATEKEY-----/, "").replace(/-.*$/, "");
  if (!corps || !/^[A-Za-z0-9+/=]+$/.test(corps)) {
    throw new ErreurCle("Ce texte n'est pas une clé privée : colle-la en entier (elle commence par « SN1- » ou par « -----BEGIN PRIVATE KEY----- »).");
  }
  try {
    return await subtil().importKey("pkcs8", depuisBase64(corps), RSA, true, ["decrypt"]);
  } catch {
    const premiers = premiersDuPemCoupe(corps);
    if (premiers) {
      const reparee = await depuisPremiers(...premiers).catch(() => null);
      if (reparee) return reparee;
    }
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
