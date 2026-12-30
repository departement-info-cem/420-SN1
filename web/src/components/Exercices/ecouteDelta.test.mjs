import assert from "node:assert/strict";
import test from "node:test";
import { DUREE_COPIE, ecouterDelta } from "./ecouteDelta.ts";

const doc = (id, ms, v = id) => ({ id, data: () => ({ v, majLe: { toMillis: () => ms } }) });
const ajout = (d) => ({ type: "added", doc: d });

async function lancer({ copie = null, cache = [], maintenant = 1000, compter } = {}) {
  const t = { ecrites: [], vues: [], depuis: undefined, emettre: null };
  t.arreter = ecouterDelta(
    {
      lireCopie: () => copie,
      ecrireCopie: (c) => t.ecrites.push(c),
      lireCache: async () => cache,
      ecouter: (depuis, rappel) => {
        t.depuis = depuis;
        t.emettre = rappel;
        return () => {};
      },
      maintenant: () => maintenant,
      compter,
    },
    (d) => d.v,
    (m) => t.vues.push([...m.keys()].sort()),
    assert.fail,
  );
  await new Promise((r) => setImmediate(r));
  return t;
}

test("première visite : lecture complète, copie écrite seulement après la réponse du serveur", async () => {
  const t = await lancer();
  assert.equal(t.depuis, null);
  t.emettre([ajout(doc("a", 10))], false);
  assert.equal(t.ecrites.length, 0);
  t.emettre([ajout(doc("b", 20))], true);
  assert.deepEqual(t.ecrites.at(-1), { ids: ["a", "b"], vu: 20, completeLe: 1000 });
  assert.deepEqual(t.vues.at(-1), ["a", "b"]);
});

test("visite suivante : cache affiché tout de suite, écoute du delta seulement", async () => {
  const t = await lancer({ copie: { ids: ["a"], vu: 10, completeLe: 500 }, cache: [doc("a", 10)] });
  assert.equal(t.depuis, 10);
  assert.deepEqual(t.vues, [["a"]]);
  t.emettre([ajout(doc("b", 30))], true);
  assert.deepEqual(t.vues.at(-1), ["a", "b"]);
  assert.deepEqual(t.ecrites.at(-1), { ids: ["a", "b"], vu: 30, completeLe: 500 });
});

test("cache incomplet ou copie expirée : lecture complète", async () => {
  const copie = { ids: ["a", "b"], vu: 10, completeLe: 500 };
  assert.equal((await lancer({ copie, cache: [doc("a", 10)] })).depuis, null);
  const expiree = await lancer({ copie, cache: [doc("a", 1), doc("b", 2)], maintenant: 500 + DUREE_COPIE });
  assert.equal(expiree.depuis, null);
});

test("écoute arrêtée avant la lecture du cache : aucune écoute Firestore", async () => {
  let ecoutes = 0;
  const arreter = ecouterDelta(
    { lireCopie: () => ({ ids: [], vu: 1, completeLe: 0 }), ecrireCopie() {}, lireCache: async () => [], ecouter: () => (ecoutes++, () => {}), maintenant: () => 1 },
    (d) => d,
    () => {},
    assert.fail,
  );
  arreter();
  await new Promise((r) => setImmediate(r));
  assert.equal(ecoutes, 0);
});

test("nombre différent sur le serveur (document supprimé) : tout est relu; nombre égal : non", async () => {
  const etat = { copie: { ids: ["a", "b"], vu: 10, completeLe: 500 }, cache: [doc("a", 10), doc("b", 5)] };
  const pareil = await lancer({ ...etat, compter: async () => 2 });
  pareil.emettre([], true);
  await new Promise((r) => setImmediate(r));
  assert.equal(pareil.depuis, 10);

  const t = await lancer({ ...etat, compter: async () => 1 });
  t.emettre([], true);
  await new Promise((r) => setImmediate(r));
  assert.equal(t.depuis, null);
  t.emettre([ajout(doc("a", 10))], true);
  assert.deepEqual(t.vues.at(-1), ["a"]);
  assert.deepEqual(t.ecrites.at(-1), { ids: ["a"], vu: 10, completeLe: 1000 });
});
