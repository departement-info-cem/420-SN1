/**
 * Pseudonymes des étudiant·es (PLAN-PSEUDONYMES.md) : aucun document Firestore ne contient leur courriel du Cégep.
 *
 * pseudonyme = « e-<32 hex> », HMAC-SHA256(secret, courriel en minuscules) tronqué à 128 bits. C'est l'« identifiant »
 * de l'étudiant·e partout : autorisations/{identifiant}, champ « identifiant », revendication de session. Le même
 * courriel donne toujours le même pseudonyme; sans le secret (Secret Manager, fonctions seulement), on ne peut pas faire le calcul.
 * Secret perdu ou changé = plus aucun étudiant ne retrouve ses données.
 *
 * L'identifiant d'un·e enseignant·e reste son courriel; celui d'un compte de test est un alias test-…, qui ne
 * désigne personne.
 *
 * GitHub, avec le même secret : l'identifiant numérique du compte devient « gh-<32 hex> » et celui d'un dépôt
 * « d-<32 hex> »; le nom du dépôt est chiffré (AES-GCM) par le serveur, qui seul peut le relire (relance, suivi).
 * Le nom d'utilisateur, lui, est chiffré pour les enseignant·es (enveloppe.js).
 */
const { createCipheriv, createDecipheriv, createHmac, randomBytes } = require("node:crypto");
const { defineSecret } = require("firebase-functions/params");

const SECRET_PSEUDONYMES = defineSecret("SECRET_PSEUDONYMES");
const EST_PSEUDONYME = /^e-[0-9a-f]{32}$/;

function pseudonyme(courriel, secret = SECRET_PSEUDONYMES.value()) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("SECRET_PSEUDONYMES absent ou trop court (32 caractères au moins).");
  const hache = createHmac("sha256", secret).update(courriel.trim().toLowerCase()).digest("hex");
  return `e-${hache.slice(0, 32)}`;
}

function hmac(domaine, valeur, secret) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("SECRET_PSEUDONYMES absent ou trop court (32 caractères au moins).");
  return createHmac("sha256", secret).update(`${domaine}:${valeur}`).digest();
}

const pseudonymeGithub = (id, secret = SECRET_PSEUDONYMES.value()) => `gh-${hmac("github", id, secret).toString("hex").slice(0, 32)}`;
const pseudonymeDepot = (id, secret = SECRET_PSEUDONYMES.value()) => `d-${hmac("depot", id, secret).toString("hex").slice(0, 32)}`;
/** Empreinte d'un nom d'utilisateur : dit s'il a changé, sans pouvoir être relu. */
const hacheLogin = (login, secret = SECRET_PSEUDONYMES.value()) => hmac("login", login, secret).toString("base64url").slice(0, 22);

function chiffrerDepot(nom, secret = SECRET_PSEUDONYMES.value()) {
  const iv = randomBytes(12);
  const chiffre = createCipheriv("aes-256-gcm", hmac("cle-depot", "v1", secret), iv);
  const corps = Buffer.concat([chiffre.update(nom, "utf8"), chiffre.final()]);
  return `v1.${iv.toString("base64url")}.${Buffer.concat([corps, chiffre.getAuthTag()]).toString("base64url")}`;
}

/** null si la valeur n'est pas un nom de dépôt chiffré avec ce secret. */
function dechiffrerDepot(valeur, secret = SECRET_PSEUDONYMES.value()) {
  const cle = hmac("cle-depot", "v1", secret);
  try {
    const [version, iv, reste] = String(valeur).split(".");
    if (version !== "v1") return null;
    const octets = Buffer.from(reste, "base64url");
    const dechiffre = createDecipheriv("aes-256-gcm", cle, Buffer.from(iv, "base64url"));
    dechiffre.setAuthTag(octets.subarray(-16));
    return Buffer.concat([dechiffre.update(octets.subarray(0, -16)), dechiffre.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Objet chiffré et signé (AES-GCM) : celui qui le transporte ne peut ni le lire, ni le changer, ni en fabriquer un. */
function sceller(objet, secret = SECRET_PSEUDONYMES.value()) {
  const iv = randomBytes(12);
  const chiffre = createCipheriv("aes-256-gcm", hmac("cle-correction", "v1", secret), iv);
  return Buffer.concat([iv, chiffre.update(JSON.stringify(objet), "utf8"), chiffre.final(), chiffre.getAuthTag()]).toString("base64url");
}

/** null si la valeur n'a pas été scellée ici. */
function desceller(valeur, secret = SECRET_PSEUDONYMES.value()) {
  const cle = hmac("cle-correction", "v1", secret);
  try {
    const octets = Buffer.from(valeur, "base64url");
    const dechiffre = createDecipheriv("aes-256-gcm", cle, octets.subarray(0, 12), { authTagLength: 16 });
    dechiffre.setAuthTag(octets.subarray(-16));
    return JSON.parse(Buffer.concat([dechiffre.update(octets.subarray(12, -16)), dechiffre.final()]).toString("utf8"));
  } catch {
    return null;
  }
}

module.exports = { sceller, desceller, SECRET_PSEUDONYMES, EST_PSEUDONYME, pseudonyme, pseudonymeGithub, pseudonymeDepot, hacheLogin, chiffrerDepot, dechiffrerDepot };
