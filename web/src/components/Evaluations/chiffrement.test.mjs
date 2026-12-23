// Tests du chiffrement des soumissions (chiffrement.ts). Lancer : npm run test:evaluations (dans web/).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chiffrer,
  dechiffrer,
  empreinteClePrivee,
  empreinteDe,
  ErreurCle,
  genererCouple,
  importerClePrivee,
} from "./chiffrement.ts";

const couple = await genererCouple();
const autre = await genererCouple();

test("le couple généré a une clé privée PEM et une empreinte lisible", () => {
  assert.match(couple.pemPrive, /^-----BEGIN PRIVATE KEY-----\n[A-Za-z0-9+/=\n]+\n-----END PRIVATE KEY-----\n$/);
  assert.match(couple.empreinte, /^[0-9A-F]{4} · [0-9A-F]{4} · [0-9A-F]{4}$/);
  assert.equal(JSON.parse(couple.jwkPublique).kty, "RSA");
  assert.equal(JSON.parse(couple.jwkPublique).d, undefined, "la clé publique ne contient aucune partie privée");
});

test("aller-retour : ce qui est chiffré se déchiffre à l'identique (accents, code, gros volume)", async () => {
  const valeur = {
    reponses: { q1: "B", q2: "True", code4: "age = int(input(\"Âge : \"))\nif age < 0:\n    print(\"Âge invalide\")" },
    trace: [["1", "4", ""]],
    gros: "x".repeat(200_000),
  };
  const texte = await chiffrer(valeur, couple.jwkPublique);
  assert.ok(!texte.includes("Âge"), "le texte chiffré ne laisse rien voir");
  const cle = await importerClePrivee(couple.pemPrive);
  assert.deepEqual(await dechiffrer(texte, cle), valeur);
});

test("deux chiffrements du même contenu diffèrent (clé AES et IV aléatoires)", async () => {
  const a = await chiffrer({ n: 1 }, couple.jwkPublique);
  const b = await chiffrer({ n: 1 }, couple.jwkPublique);
  assert.notEqual(a, b);
});

test("une autre clé privée ne déchiffre pas et donne un message clair", async () => {
  const texte = await chiffrer({ secret: 42 }, couple.jwkPublique);
  const mauvaise = await importerClePrivee(autre.pemPrive);
  await assert.rejects(() => dechiffrer(texte, mauvaise), (e) => e instanceof ErreurCle && /autre clé/.test(e.message));
});

test("la clé privée collée retrouve l'empreinte de sa clé publique (et pas celle d'une autre)", async () => {
  const cle = await importerClePrivee(`  ${couple.pemPrive.replace(/\n/g, "\r\n")}  `);
  assert.equal(await empreinteClePrivee(cle), couple.empreinte);
  assert.notEqual(await empreinteClePrivee(cle), autre.empreinte);
  assert.equal(await empreinteDe(couple.jwkPublique), couple.empreinte);
});

test("un texte qui n'est pas une clé est refusé avec un message clair", async () => {
  await assert.rejects(() => importerClePrivee("bonjour !"), ErreurCle);
  await assert.rejects(() => importerClePrivee("-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----"), ErreurCle);
});

test("une soumission altérée est refusée (intégrité AES-GCM)", async () => {
  const texte = await chiffrer({ note: 10 }, couple.jwkPublique);
  const env = JSON.parse(Buffer.from(texte, "base64").toString());
  const d = Buffer.from(env.d, "base64");
  d[0] ^= 1;
  env.d = d.toString("base64");
  const altere = Buffer.from(JSON.stringify(env)).toString("base64");
  const cle = await importerClePrivee(couple.pemPrive);
  await assert.rejects(() => dechiffrer(altere, cle));
});
