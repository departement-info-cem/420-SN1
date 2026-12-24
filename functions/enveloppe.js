/**
 * Chiffrement d'une valeur pour les enseignant·es d'un groupe, côté serveur : même format que le champ « identite »
 * (web/src/components/Identites/chiffrement.ts), pour que le site l'ouvre avec la même clé privée. Le serveur n'a que
 * les clés publiques (evalCles) : il chiffre, mais ne peut pas relire.
 */
const { webcrypto } = require("node:crypto");

const RSA = { name: "RSA-OAEP", hash: "SHA-256" };
const b64 = (o) => Buffer.from(o).toString("base64");

/** destinataires : [{ courriel, jwk (JSON), empreinte }], au moins un. */
async function chiffrerPour(objet, destinataires) {
  const { subtle } = webcrypto;
  const aes = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const d = await subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(objet)));
  const brute = await subtle.exportKey("raw", aes);
  const cles = {};
  for (const x of destinataires) {
    const j = JSON.parse(x.jwk);
    const publique = await subtle.importKey("jwk", { kty: "RSA", e: j.e, n: j.n, alg: "RSA-OAEP-256", ext: true }, RSA, false, ["encrypt"]);
    cles[x.identifiant] = { e: x.empreinte, k: b64(await subtle.encrypt({ name: "RSA-OAEP" }, publique, brute)) };
  }
  return { v: 1, iv: b64(iv), d: b64(d), cles };
}

/** Les enseignant·es du groupe qui ont créé leur clé. */
async function destinatairesDuGroupe(db, groupe) {
  const profs = await db.collection("autorisations").where("groupes", "array-contains", groupe).get();
  const liste = [];
  for (const p of profs.docs) {
    if (p.data().role !== "enseignant") continue;
    const cle = (await db.doc(`evalCles/${p.id}`).get()).data();
    if (cle) liste.push({ identifiant: p.id, jwk: cle.jwk, empreinte: cle.empreinte });
  }
  return liste;
}

module.exports = { chiffrerPour, destinatairesDuGroupe };
