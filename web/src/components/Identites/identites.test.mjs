import assert from "node:assert/strict";
import { test } from "node:test";
import { genererCouple, importerClePrivee } from "../Evaluations/chiffrement.ts";
import { chiffrerIdentite, dechiffrerIdentite, partagerIdentite } from "./chiffrement.ts";
import { matricules, numeroDe } from "./numeros.ts";

const identite = { nom: "Béland", prenom: "Camille", matricule: "2493743" };
async function prof(identifiant) {
  const c = await genererCouple();
  return { dest: { identifiant, jwk: c.jwkPublique, empreinte: c.empreinte }, privee: await importerClePrivee(c.pemPrive) };
}

test("chaque enseignant·e du groupe lit avec sa clé, les autres non; rien en clair", async () => {
  const [a, b, c] = await Promise.all([prof("a@x"), prof("b@x"), prof("c@x")]);
  const env = await chiffrerIdentite(identite, [a.dest, b.dest]);
  assert.ok(!/Béland|Camille|2493743/.test(JSON.stringify(env)));
  assert.deepEqual(await dechiffrerIdentite(env, "a@x", a.privee), identite);
  assert.deepEqual(await dechiffrerIdentite(env, "b@x", b.privee), identite);
  assert.equal(await dechiffrerIdentite(env, "c@x", c.privee), null);
});

test("partage : nouveau collègue, clé régénérée, collègue retiré", async () => {
  const [a, b, a2] = await Promise.all([prof("a@x"), prof("b@x"), prof("a@x")]);
  const seul = await chiffrerIdentite(identite, [a.dest]);
  const deux = await partagerIdentite(seul, "a@x", a.privee, [a.dest, b.dest]);
  assert.deepEqual(await dechiffrerIdentite(deux, "b@x", b.privee), identite);
  assert.equal(await partagerIdentite(deux, "a@x", a.privee, [a.dest, b.dest]), null, "déjà à jour");
  const neuve = await partagerIdentite(deux, "a@x", a.privee, [a2.dest, b.dest]);
  assert.deepEqual(await dechiffrerIdentite(neuve, "a@x", a2.privee), identite, "l'ancienne clé a ouvert, la nouvelle lit");
  const sansB = await partagerIdentite(deux, "a@x", a.privee, [a.dest]);
  assert.deepEqual(Object.keys(sansB.cles), ["a@x"]);
});

test("N° affiché : pseudonyme abrégé sans la clé", () => {
  const p = `e-${"ab12cd".padEnd(32, "0")}`;
  assert.equal(numeroDe(p), "🔒 chiffré");
  matricules.set(p, "2493743");
  assert.equal(numeroDe(p), "2493743");
  assert.equal(numeroDe("test-0bde5424"), "🔒 chiffré", "jamais l'identifiant d'un compte de test");
  matricules.set("test-0bde5424", undefined);
  assert.equal(numeroDe("test-0bde5424"), "compte de test");
  assert.equal(numeroDe("prof.nom@cegepmontpetit.ca"), "prof.nom");
});
