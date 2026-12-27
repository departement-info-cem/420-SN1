import test from "node:test";
import assert from "node:assert/strict";
import { adresseChoix, resoudreChoix } from "./choix.ts";

const G = ["1090", "1110"];
const R = [1, 4];
const lu = (search, memoire = {}, groupes = G, parDefaut) => {
  const { groupe, rencontre, rencontreChoisie } = resoudreChoix(search, memoire, groupes, R, parDefaut);
  return [groupe, rencontre, rencontreChoisie];
};

test("l'adresse passe avant la mémoire, la mémoire avant le choix par défaut", () => {
  assert.deepEqual(lu(""), ["1090", "session", false]);
  assert.deepEqual(lu("", { groupe: "1110", rencontre: "4" }), ["1110", 4, true]);
  assert.deepEqual(lu("?groupe=tous&rencontre=session", { groupe: "1110", rencontre: "4" }), ["tous", "session", true]);
  assert.deepEqual(lu("?groupe=1110", { groupe: "1090", rencontre: "1" }), ["1110", 1, true]);
});

test("valeurs qui n'existent pas ou plus : ignorées", () => {
  assert.deepEqual(lu("?groupe=9999&rencontre=7", { groupe: "2020", rencontre: "x" }), ["1090", "session", false]);
  assert.deepEqual(lu("?groupe=tous", {}, ["1090"]), ["1090", "session", false]);
});

test("groupe par défaut de la page (Étudiant·es) : seulement sans choix, et jamais donné comme un choix", () => {
  assert.equal(lu("", {}, G, "tous")[0], "tous");
  assert.equal(lu("", { groupe: "1110" }, G, "tous")[0], "1110");
  assert.equal(lu("", {}, ["1090"], "tous")[0], "1090");
  assert.equal(resoudreChoix("", {}, G, R).groupeChoisi, false);
  assert.equal(resoudreChoix("?groupe=1090", {}, G, R).groupeChoisi, true);
});

test("adresseChoix", () => {
  assert.equal(adresseChoix("suivi-exercices"), "/mon-espace/suivi-exercices");
  assert.equal(adresseChoix("suivi-exercices", undefined, "session"), "/mon-espace/suivi-exercices?rencontre=session");
  assert.equal(adresseChoix("carte-notions", "1110", 4), "/mon-espace/carte-notions?groupe=1110&rencontre=4");
  assert.equal(adresseChoix("gestion-etudiants", "tous"), "/mon-espace/gestion-etudiants?groupe=tous");
});
