/**
 * Certificats HTTPS du serveur « en classe » (scripts/serve-https.mjs), générés sans dépendance.
 *
 * Deux niveaux, pour n'avoir à faire confiance qu'une seule fois :
 *  1. une AUTORITÉ locale (certs/autorite.pem + autorite-cle.pem), créée une seule fois, valide 10 ans.
 *     Son fichier certs/autorite-sn1.cer peut être installé dans « Autorités de certification
 *     racines de confiance » des postes du local : plus aucun avertissement, même si l'IP change.
 *  2. le CERTIFICAT DU SERVEUR (certs/cert.pem + key.pem), signé par l'autorité, refait
 *     automatiquement quand une adresse IP du PC n'y figure pas, quand il expire bientôt
 *     ou quand il n'a pas été signé par l'autorité actuelle.
 *
 * Tout passe par node:crypto (clés RSA, signature SHA-256) et un petit encodeur DER (X.509 v3).
 */
import {
  generateKeyPairSync,
  createPrivateKey,
  createHash,
  randomBytes,
  sign,
  X509Certificate,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { networkInterfaces, hostname } from "node:os";

const JOUR = 24 * 60 * 60 * 1000;
const DUREE_AUTORITE = 3650 * JOUR; // 10 ans
const DUREE_SERVEUR = 397 * JOUR; // plafond accepté par les navigateurs
const MARGE_RENOUVELLEMENT = 30 * JOUR;

// ---------------------------------------------------------------- encodeur DER minimal
function longueur(n) {
  if (n < 0x80) return Buffer.from([n]);
  const octets = [];
  while (n > 0) {
    octets.unshift(n & 0xff);
    n >>= 8;
  }
  return Buffer.from([0x80 | octets.length, ...octets]);
}
const tlv = (tag, contenu) => Buffer.concat([Buffer.from([tag]), longueur(contenu.length), contenu]);
const seq = (...e) => tlv(0x30, Buffer.concat(e));
const set = (...e) => tlv(0x31, Buffer.concat(e));
const entier = (buf) => tlv(0x02, buf[0] & 0x80 ? Buffer.concat([Buffer.from([0]), buf]) : buf);
const booleen = (v) => tlv(0x01, Buffer.from([v ? 0xff : 0]));
const octets = (buf) => tlv(0x04, buf);
const bits = (buf, inutilises = 0) => tlv(0x03, Buffer.concat([Buffer.from([inutilises]), buf]));
const utf8 = (s) => tlv(0x0c, Buffer.from(s, "utf8"));
const explicite = (n, contenu) => tlv(0xa0 + n, contenu);
function oid(texte) {
  const p = texte.split(".").map(Number);
  const sortie = [40 * p[0] + p[1]];
  for (const v of p.slice(2)) {
    const groupe = [v & 0x7f];
    for (let r = Math.floor(v / 128); r > 0; r = Math.floor(r / 128)) groupe.unshift((r & 0x7f) | 0x80);
    sortie.push(...groupe);
  }
  return tlv(0x06, Buffer.from(sortie));
}
function temps(d) {
  const z = (n) => String(n).padStart(2, "0");
  const corps = `${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z`;
  const an = d.getUTCFullYear();
  return an < 2050
    ? tlv(0x17, Buffer.from(z(an % 100) + corps)) // UTCTime
    : tlv(0x18, Buffer.from(an + corps)); // GeneralizedTime
}
const nom = (cn) => seq(set(seq(oid("2.5.4.10"), utf8("420-SN1"))), set(seq(oid("2.5.4.3"), utf8(cn))));
const extension = (id, valeur, critique = false) =>
  seq(oid(id), ...(critique ? [booleen(true)] : []), octets(valeur));
// Identifiant de clé (SKI / AKI) : empreinte SHA-1 de la clé publique.
const idCleSimple = (spkiDer) => createHash("sha1").update(spkiDer).digest();
const pem = (type, der) =>
  `-----BEGIN ${type}-----\n${der.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END ${type}-----\n`;

const ALGO_SHA256_RSA = seq(oid("1.2.840.113549.1.1.11"), tlv(0x05, Buffer.alloc(0)));

/** Construit et signe un certificat X.509 v3. */
function certificat({ sujet, emetteur, spki, cleEmetteur, spkiEmetteur, duree, autorite, ips = [], dns = [] }) {
  const maintenant = new Date(Date.now() - 5 * 60 * 1000); // marge d'horloge entre machines
  const serie = randomBytes(16);
  serie[0] &= 0x7f;
  serie[0] |= 0x01;
  const extensions = [
    extension("2.5.29.19", autorite ? seq(booleen(true)) : seq(), true), // basicConstraints
    autorite
      ? extension("2.5.29.15", bits(Buffer.from([0x86]), 1), true) // digitalSignature, keyCertSign, cRLSign
      : extension("2.5.29.15", bits(Buffer.from([0xa0]), 5), true), // digitalSignature, keyEncipherment
    extension("2.5.29.14", octets(idCleSimple(spki))), // subjectKeyIdentifier
    extension("2.5.29.35", seq(tlv(0x80, idCleSimple(spkiEmetteur)))), // authorityKeyIdentifier
  ];
  if (!autorite) {
    extensions.push(extension("2.5.29.37", seq(oid("1.3.6.1.5.5.7.3.1")))); // serverAuth
    const noms = [
      ...dns.map((d) => tlv(0x82, Buffer.from(d, "ascii"))),
      ...ips.map((ip) => tlv(0x87, Buffer.from(ip.split(".").map(Number)))),
    ];
    extensions.push(extension("2.5.29.17", seq(...noms))); // subjectAltName
  }
  const tbs = seq(
    explicite(0, entier(Buffer.from([2]))), // v3
    entier(serie),
    ALGO_SHA256_RSA,
    nom(emetteur),
    seq(temps(maintenant), temps(new Date(maintenant.getTime() + duree))),
    nom(sujet),
    spki,
    explicite(3, seq(...extensions)),
  );
  const signature = sign("sha256", tbs, cleEmetteur);
  return seq(tbs, ALGO_SHA256_RSA, bits(signature));
}

const nouvellesCles = () => generateKeyPairSync("rsa", { modulusLength: 2048 });
const spkiDe = (clePublique) => clePublique.export({ type: "spki", format: "der" });

// ---------------------------------------------------------------- adresses du PC
/** Adresses IPv4 auxquelles les postes du local peuvent joindre ce PC (+ 127.0.0.1). */
export function adressesLocales() {
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i.address);
  return [...new Set(["127.0.0.1", ...ips])];
}

// ---------------------------------------------------------------- point d'entrée
/**
 * S'assure que certs/ contient une autorité et un certificat serveur valides pour les adresses
 * actuelles du PC. Retourne { cert, key, autoriteCer, cree, raison }.
 */
export function assurerCertificat(dossier) {
  mkdirSync(dossier, { recursive: true });
  const f = (n) => join(dossier, n);
  const ips = adressesLocales();
  const dns = [...new Set(["localhost", hostname().toLowerCase()])];

  // 1. Autorité : créée une fois, puis réutilisée.
  let autorite;
  let cleAutorite;
  if (existsSync(f("autorite.pem")) && existsSync(f("autorite-cle.pem"))) {
    autorite = new X509Certificate(readFileSync(f("autorite.pem")));
    cleAutorite = createPrivateKey(readFileSync(f("autorite-cle.pem")));
  } else {
    const { publicKey, privateKey } = nouvellesCles();
    const spki = spkiDe(publicKey);
    const cn = `Autorité locale 420-SN1 (${hostname()})`;
    const der = certificat({
      sujet: cn,
      emetteur: cn,
      spki,
      spkiEmetteur: spki,
      cleEmetteur: privateKey,
      duree: DUREE_AUTORITE,
      autorite: true,
    });
    writeFileSync(f("autorite.pem"), pem("CERTIFICATE", der));
    writeFileSync(f("autorite-cle.pem"), privateKey.export({ type: "pkcs8", format: "pem" }));
    writeFileSync(f("autorite-sn1.cer"), der); // format DER : double-clic sous Windows pour l'installer
    autorite = new X509Certificate(der);
    cleAutorite = privateKey;
  }

  // 2. Certificat du serveur : refait s'il manque, expire bientôt, vient d'ailleurs ou ne couvre pas les IP.
  let raison = null;
  if (!existsSync(f("cert.pem")) || !existsSync(f("key.pem"))) {
    raison = "aucun certificat serveur";
  } else {
    const actuel = new X509Certificate(readFileSync(f("cert.pem")));
    const san = actuel.subjectAltName ?? "";
    const manquantes = ips.filter((ip) => !san.split(", ").includes(`IP Address:${ip}`));
    if (!actuel.checkIssued(autorite) || !actuel.verify(autorite.publicKey)) {
      raison = "certificat non signé par l'autorité locale";
      // Ancien certificat autosigné : on le garde de côté plutôt que de l'écraser.
      const ancien = f("ancien");
      mkdirSync(ancien, { recursive: true });
      for (const n of ["cert.pem", "key.pem", "certificat.cer"]) {
        if (existsSync(f(n))) renameSync(f(n), join(ancien, n));
      }
    } else if (new Date(actuel.validTo).getTime() - Date.now() < MARGE_RENOUVELLEMENT) {
      raison = "certificat bientôt expiré";
    } else if (manquantes.length) {
      raison = `nouvelle adresse IP (${manquantes.join(", ")})`;
    }
  }

  if (raison) {
    const { publicKey, privateKey } = nouvellesCles();
    const der = certificat({
      sujet: ips.find((ip) => ip !== "127.0.0.1") ?? "localhost",
      emetteur: autorite.subject.split("\n").find((l) => l.startsWith("CN=")).slice(3),
      spki: spkiDe(publicKey),
      spkiEmetteur: spkiDe(autorite.publicKey),
      cleEmetteur: cleAutorite,
      duree: DUREE_SERVEUR,
      autorite: false,
      ips,
      dns,
    });
    writeFileSync(f("cert.pem"), pem("CERTIFICATE", der) + autorite.toString()); // chaîne complète
    writeFileSync(f("key.pem"), privateKey.export({ type: "pkcs8", format: "pem" }));
  }

  return {
    cert: readFileSync(f("cert.pem")),
    key: readFileSync(f("key.pem")),
    autoriteCer: f("autorite-sn1.cer"),
    cree: Boolean(raison),
    raison,
    ips,
  };
}

// ---------------------------------------------------------------- commande « npm run certificat-https »
// Crée ou renouvelle seulement les certificats, sans démarrer le serveur.
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dossier = join(dirname(fileURLToPath(import.meta.url)), "..", "certs");
  const r = assurerCertificat(dossier);
  console.log(r.cree ? `\n  Nouveau certificat serveur (${r.raison}).` : "\n  Certificat serveur déjà à jour.");
  console.log(`  Adresses couvertes : ${r.ips.join(", ")}, localhost`);
  console.log(`  Autorité à installer sur les postes (optionnel) : ${r.autoriteCer}\n`);
}
