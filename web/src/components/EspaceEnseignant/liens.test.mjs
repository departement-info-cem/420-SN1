import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTIONS, outilActif, sectionOuverte } from "./liens.ts";

const section = (cle) => SECTIONS.find((s) => s.cle === cle);

test("outilActif : l'onglet de l'adresse, sinon le premier de la page", () => {
  assert.equal(outilActif("administration", "?onglet=erreurs").nom, "Erreurs récentes");
  assert.equal(outilActif("administration", "?onglet=serveurs").nom, "Serveurs de correction");
  assert.equal(outilActif("administration", "").nom, "Enseignants");
  assert.equal(outilActif("evaluations", "?onglet=inconnu").nom, "Lancer une évaluation");
  assert.equal(outilActif("notions", "?groupe=1090").nom, "Carte des notions");
  assert.equal(outilActif("cle", ""), undefined, "« Ma clé » est seulement dans le menu de l'avatar");
});

test("sectionOuverte : fermée au départ pour Administration seulement, et toujours ouverte pour la page affichée", () => {
  assert.deepEqual(SECTIONS.filter((s) => !sectionOuverte(s, {})).map((s) => s.cle), ["administration"]);
  assert.equal(sectionOuverte(section("correction"), { correction: false }), false);
  assert.equal(sectionOuverte(section("administration"), { administration: false }, outilActif("administration", "")), true);
});
