import assert from "node:assert/strict";
import { test } from "node:test";
import { avecNotes, memesNotes, normaliserNotes, notesAffichees, notesApres, notesDe } from "./notes.ts";

const el = (ref, note = "") => ({ ref, masques: [], note, demi: false });
const feuille = (...elements) => ({ version: 1, sections: [{ id: "a-classer", theme: "a-classer", elements }], modifieLe: 1 });

test("les notes sont séparées de la feuille puis remises", () => {
  const a = feuille(el("a", "note A"), el("b"));
  assert.deepEqual(notesDe(a), { a: "note A" });
  const sans = avecNotes(a, {});
  assert.deepEqual(notesDe(sans), {});
  assert.deepEqual(avecNotes(sans, notesDe(a)), a);
  assert.equal(avecNotes(feuille(el("constructor")), {}).sections[0].elements[0].note, "");
});

test("une note écrite, effacée ou d'un bloc retiré", () => {
  const avant = feuille(el("a", "A"), el("b", "B"));
  assert.deepEqual(notesApres({ a: "A", b: "B" }, avant, feuille(el("a", "A2"), el("b"))), { a: "A2" });
  assert.deepEqual(notesApres({ a: "A", b: "B" }, avant, feuille(el("a", "A"))), { a: "A" });
  assert.deepEqual(notesApres({ a: "A", ailleurs: "X" }, feuille(el("a", "A")), feuille(el("a", "A"))), { a: "A", ailleurs: "X" });
});

test("comparaison et validation", () => {
  assert.ok(memesNotes({ a: "1" }, { a: "1" }));
  assert.ok(!memesNotes({ a: "1" }, { b: "1" }));
  assert.ok(!memesNotes({ a: "1" }, {}));
  assert.deepEqual(normaliserNotes({ a: "ok", b: 3, c: "" }), { a: "ok" });
  assert.deepEqual(normaliserNotes(null), {});
  assert.equal(normaliserNotes({ a: "x".repeat(20000) }).a.length, 10000);
});

test("hors blocage, les anciennes notes sont reprises sans écraser les nouvelles", () => {
  assert.deepEqual(notesAffichees({ serveur: null, heritees: { a: "vieille" }, feuilleMajLe: 1, bloqueDepuis: null }), { a: "vieille" });
  assert.deepEqual(notesAffichees({ serveur: { a: "neuve" }, heritees: { a: "vieille", b: "B" }, feuilleMajLe: 1, bloqueDepuis: null }), { a: "neuve", b: "B" });
});

test("pendant le blocage, une note glissée dans la feuille n'est pas affichée", () => {
  assert.deepEqual(notesAffichees({ serveur: { a: "A" }, heritees: { b: "triche" }, feuilleMajLe: 200, bloqueDepuis: 100 }), { a: "A" });
  assert.deepEqual(notesAffichees({ serveur: null, heritees: { b: "triche" }, feuilleMajLe: 200, bloqueDepuis: 100 }), {});
  assert.deepEqual(notesAffichees({ serveur: null, heritees: { b: "ancienne" }, feuilleMajLe: 50, bloqueDepuis: 100 }), { b: "ancienne" });
});
