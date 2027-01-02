import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTIONS, choixApresConnexion, outilActif, sectionOuverte } from "./liens.ts";

const section = (cle) => SECTIONS.find((s) => s.cle === cle);

test("outilActif : l'onglet de l'adresse, sinon le premier de la page", () => {
  assert.equal(outilActif("administration", "?onglet=erreurs").nom, "Erreurs récentes");
  assert.equal(outilActif("administration", "?onglet=serveurs").nom, "Serveurs de correction");
  assert.equal(outilActif("administration", "").nom, "Enseignants");
  assert.equal(outilActif("evaluations", "?onglet=inconnu").nom, "Lancer une évaluation");
  assert.equal(outilActif("notions", "?groupe=1090").nom, "Carte des notions");
  assert.equal(outilActif("cle", ""), undefined, "« Ma clé » est seulement dans le menu de l'avatar");
});

test("sectionOuverte : fermée au départ pour Contenu du cours et Administration, et ouverte à l'arrivée sur une de ses pages", () => {
  assert.deepEqual(SECTIONS.filter((s) => !sectionOuverte(s, {})).map((s) => s.cle), ["contenu", "administration"]);
  assert.equal(sectionOuverte(section("contenu"), { contenu: true }), true, "ouverte à la main");
  assert.equal(sectionOuverte(section("correction"), { correction: false }), false);
  assert.equal(sectionOuverte(section("administration"), { administration: false }, outilActif("administration", "")), true);
  const courant = outilActif("administration", "");
  assert.equal(sectionOuverte(section("administration"), {}, courant, courant.vers), false, "fermée à la main sur cette page");
  assert.equal(sectionOuverte(section("administration"), {}, outilActif("administration", "?onglet=groupes"), courant.vers), true);
});

test("choixApresConnexion : Contenu du cours et Administration se referment, les autres gardent leur choix", () => {
  const choix = choixApresConnexion({ contenu: true, administration: true, correction: false, groupes: true });
  assert.deepEqual(choix, { correction: false, groupes: true });
  assert.equal(sectionOuverte(section("contenu"), choix), false);
});
