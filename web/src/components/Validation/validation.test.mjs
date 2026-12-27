import test from "node:test";
import assert from "node:assert/strict";
import { filtrer, ilYA, itemsDe, normaliserBrouillon, suivante } from "./validation.ts";
import { normaliserExercice } from "../Exercices/normaliser.ts";

const catalogue = [{ id: "r05_a", rencontre: 5, titre: "A", notions: [] }, { id: "r09_b", rencontre: 9, titre: "B", notions: [] }];
const doc = (remarqueEtat, le = 0, plus = {}) => ({ commitSha: "a1", remarqueEtat, retroactionLe: le, statut: "erreur", ...plus });
const etudiant = (uid, exercices, plus = {}) => ({ identifiant: `e-${uid}`, uid, iag: true, exercices: new Map(Object.entries(exercices)), ...plus });
const F = { etat: "en-attente", rencontre: null, exercice: null, ordre: "recentes" };

test("liste : seulement avec une remarque, un consentement et un exercice connu", () => {
  const items = itemsDe(
    [
      etudiant("u1", { r05_a: doc("en-attente"), r09_b: doc("aucune"), r99_x: doc("en-attente") }),
      etudiant("u2", { r05_a: doc("en-attente") }, { iag: false }),
      etudiant("u3", { r05_a: doc("en-attente", 0, { commitSha: undefined }) }),
      etudiant(undefined, { r05_a: doc("en-attente") }),
    ],
    catalogue,
  );
  assert.deepEqual(items.map((i) => i.cle), ["u1/r05_a/a1"]);
});

test("filtres et ordre", () => {
  const items = itemsDe([etudiant("u1", { r05_a: doc("en-attente", 1), r09_b: doc("en-attente", 3) }), etudiant("u2", { r05_a: doc("en-attente", 2), r09_b: doc("validee", 4) })], catalogue);
  const cles = (f) => filtrer(items, { ...F, ...f }).map((i) => i.cle.slice(0, 8));
  assert.deepEqual(cles({}), ["u1/r09_b", "u2/r05_a", "u1/r05_a"]);
  assert.deepEqual(cles({ ordre: "anciennes", rencontre: 5 }), ["u1/r05_a", "u2/r05_a"]);
  assert.deepEqual(cles({ ordre: "exercice" }), ["u2/r05_a", "u1/r05_a", "u1/r09_b"]);
  assert.deepEqual(cles({ exercice: "r09_b" }), ["u1/r09_b"]);
  assert.deepEqual(cles({ etat: "validee" }), ["u2/r09_b"]);
});

test("remarque suivante", () => {
  const items = [{ cle: "a" }, { cle: "b" }, { cle: "c" }];
  assert.equal(suivante(items, "a"), "b");
  assert.equal(suivante(items, "c"), "b");
  assert.equal(suivante([{ cle: "a" }], "a"), null);
  assert.equal(suivante(items, "x"), "a");
});

test("brouillon : contenu non conforme ignoré, version de l'enseignant·e gardée à part", () => {
  const b = normaliserBrouillon({ remarque: "IAG", remarqueEnseignant: "Moi", lignes: [{ ligne: 2, type: "erreur", explication: "x" }, { ligne: "3" }, null], notions: [{ id: "n", justification: "j" }, { id: 3 }] });
  assert.deepEqual([b.remarqueIag, b.remarqueEnseignant, b.lignes.length, b.justifications.get("n")], ["IAG", "Moi", 1, "j"]);
  assert.equal(normaliserBrouillon({}).remarqueEnseignant, undefined);
});

test("remarque écartée : jamais de texte montré à l'étudiant·e", () => {
  const d = normaliserExercice({ rencontre: 5, statut: "erreur", remarqueEtat: "non-publiee", remarque: "secret" });
  assert.deepEqual([d.remarqueEtat, d.remarque], ["non-publiee", undefined]);
});

test("ancienneté", () => {
  const m = 60_000;
  assert.deepEqual([ilYA(0, 5), ilYA(1, 2), ilYA(1, 12 * m + 1), ilYA(1, 180 * m + 1), ilYA(1, 72 * 60 * m + 1)], ["", "1 min", "12 min", "3 h", "3 j"]);
});
