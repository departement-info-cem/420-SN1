/**
 * Tests du format des tentatives (versions successives, lecture de l'ancien format). Lancer : « npm run test:exercices » (dans web/).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { lireSauvegarde, peutSoumettre, soumettre, TAILLE_MAX_SAUVEGARDE } from "./donnees.ts";

test("sauvegarde absente ou invalide : brouillon de départ, aucune version", () => {
  assert.deepEqual(lireSauvegarde(null, "x = 1\n\n"), { version: 2, versions: [], brouillon: "x = 1\n\n" });
  assert.deepEqual(lireSauvegarde("pas du json", ""), { version: 2, versions: [], brouillon: "" });
  assert.deepEqual(lireSauvegarde(JSON.stringify({ version: 9 }), "d"), { version: 2, versions: [], brouillon: "d" });
});

test("ancien format : la tentative soumise devient la version 1, l'ancienne « corrigée » la version en cours", () => {
  const ancien = { version: 1, brouillon: "b", soumise: { texte: "print(1)", le: 10 }, corrigee: { texte: "print(2)", le: 20 } };
  assert.deepEqual(lireSauvegarde(JSON.stringify(ancien)), { version: 2, versions: [{ texte: "print(1)", le: 10 }], brouillon: "print(2)" });
  const sansCorrigee = { ...ancien, corrigee: null };
  assert.deepEqual(lireSauvegarde(JSON.stringify(sansCorrigee)), { version: 2, versions: [{ texte: "print(1)", le: 10 }], brouillon: null });
  const nonSoumise = { version: 1, brouillon: "en cours", soumise: null, corrigee: null };
  assert.deepEqual(lireSauvegarde(JSON.stringify(nonSoumise)), { version: 2, versions: [], brouillon: "en cours" });
});

test("versions successives : soumettre fige la version et ferme la boîte", () => {
  let s = lireSauvegarde(null, "");
  s = { ...s, brouillon: "print('a')\r\n\n" };
  s = soumettre(s, 100);
  assert.deepEqual(s, { version: 2, versions: [{ texte: "print('a')", le: 100 }], brouillon: null });
  assert.equal(soumettre(s, 200), s, "rien à soumettre sans version en cours");
  s = soumettre({ ...s, brouillon: "print('b')" }, 300);
  assert.equal(s.versions.length, 2);
  // Relu tel quel après un aller-retour JSON.
  assert.deepEqual(lireSauvegarde(JSON.stringify(s)), s);
});

test("avant la première soumission, il y a toujours une boîte de saisie", () => {
  assert.equal(lireSauvegarde(JSON.stringify({ version: 2, versions: [], brouillon: null }), "dep").brouillon, "dep");
});

test("versions invalides ignorées", () => {
  const brut = JSON.stringify({ version: 2, versions: [{ texte: "ok", le: 1 }, { texte: 3, le: 2 }, null], brouillon: null });
  assert.deepEqual(lireSauvegarde(brut).versions, [{ texte: "ok", le: 1 }]);
});

test("limite de taille : on ne peut plus soumettre si le document dépasserait la limite", () => {
  const gros = "x".repeat(19000);
  const versions = Array.from({ length: 4 }, (_, i) => ({ texte: gros, le: i }));
  assert.equal(peutSoumettre({ version: 2, versions, brouillon: "petit" }), true);
  assert.equal(peutSoumettre({ version: 2, versions, brouillon: gros }), false);
  assert.ok(TAILLE_MAX_SAUVEGARDE < 100000);
});

test("collage depuis une page web : sauts de ligne Unicode, espaces insécables et caractères invisibles nettoyés", async () => {
  const { nettoyerCollage, nettoyerFrappe, normaliserTexte } = await import("./donnees.ts");
  const colle = "def f(x):\u2028\u00A0\u00A0\u00A0\u00A0return x\u200B * 2\r\n\tprint(f(2))\u2029fin\uFEFF";
  assert.equal(nettoyerCollage(colle), "def f(x):\n    return x * 2\n    print(f(2))\nfin");
  assert.equal(nettoyerCollage("x = 1\ny = 2"), "x = 1\ny = 2", "texte ordinaire inchangé");
  // À la frappe : même longueur (le curseur ne bouge pas).
  const frappe = "a\u00A0=\u20281";
  assert.equal(nettoyerFrappe(frappe), "a =\n1");
  assert.equal(nettoyerFrappe(frappe).length, frappe.length);
  assert.equal(normaliserTexte("print(1)\u2028\u2028"), "print(1)");
});
