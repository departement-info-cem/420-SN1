import assert from "node:assert/strict";
import test from "node:test";
import {
  aEnregistrer, ajouterTrace, avecSolutions, basculerTrace, deplacerTrace, dupliquerTrace, etatTrace, expliquer, lireProgramme, modifierTrace, nombreARelire, ouvrir,
  problemes, prochainProgramme, programme, trouver,
} from "./brouillon.ts";
import { tracesDepuis } from "../TraceInteractive/cours.ts";

const g = (ligne, valeurs, plus = {}) => ({ ligne, contexte: "globale", valeurs: { globale: valeurs }, ...plus });
const contenu = () => ({
  id: "r04",
  traces: [
    {
      id: "r04-a", titre: "Somme", notions: ["Variables"], notionsCarte: ["variables"], code: "\nx = 1\ny = 2\nprint(x + y)\n",
      portees: [{ nom: "globale", variables: ["x", "y"] }],
      etapes: [g(1, ["1"], { explication: "x reçoit 1." }), g(2, ["1", "2"], { explication: "y reçoit 2." }), g(3, ["1", "2"], { affichage: "3", explication: "On affiche 3." })],
    },
    { id: "r04-b", titre: "Autre", notions: [], notionsCarte: ["variables"], page: true, code: "z = 1", portees: [{ nom: "globale", variables: ["z"] }], etapes: [g(1, ["1"])] },
  ],
});
const NOTIONS = [{ id: "variables", nom: "Variables", exercices: [] }];
const textes = (l) => l.map((p) => p.texte);
const resultat = (b, id, solution) => new Map([[programme(b.traces.find((t) => t.id === id)), { ok: true, texte: "", solution }]]);

test("rien de modifié : rien à calculer, rien ne bloque, même contenu", () => {
  const o = ouvrir(contenu());
  assert.equal(o.traces[0].code, "x = 1\ny = 2\nprint(x + y)");
  assert.equal(prochainProgramme(o, o, new Map()), null);
  assert.deepEqual(problemes(o, new Map(), NOTIONS), []);
  const lu = tracesDepuis(JSON.stringify(aEnregistrer(o)), "r04");
  assert.deepEqual(JSON.parse(JSON.stringify(ouvrir(lu))), JSON.parse(JSON.stringify(o)));
  assert.throws(() => tracesDepuis(JSON.stringify(lu), "r05"));
});

test("code modifié : la solution est recalculée et chaque explication suit son étape", () => {
  const o = ouvrir(contenu());
  const b = modifierTrace(o, "r04-a", { code: "x = 5\nt = 0\ny = 2\nprint(x + y)" });
  assert.deepEqual(lireProgramme(prochainProgramme(b, o, new Map())), { code: "x = 5\nt = 0\ny = 2\nprint(x + y)", retourAppelsSeuls: false });
  assert.equal(etatTrace(b.traces[0], new Map()), "a-verifier");
  assert.match(textes(problemes(b, new Map(), NOTIONS))[0], /trace 1, calcul/);

  const s = resultat(b, "r04-a", {
    portees: [{ nom: "globale", variables: ["x", "t", "y"] }],
    etapes: [g(1, ["5"]), g(2, ["5", "0"]), g(3, ["5", "0", "2"]), g(4, ["5", "0", "2"], { affichage: "7" })],
  });
  const c = avecSolutions(b, o, s);
  assert.deepEqual(c.traces[0].etapes.map((e) => e.explication), [undefined, undefined, "y reçoit 2.", "On affiche 3."]);
  assert.equal(nombreARelire(c.traces[0]), 2);
  assert.equal(etatTrace(c.traces[0], s), "verifiee");
  assert.deepEqual(problemes(c, s, NOTIONS), []);
  assert.ok(!JSON.stringify(aEnregistrer(c)).match(/aRelire|resolu/));

  const relu = expliquer(c, "r04-a", 3, "On affiche 7.");
  assert.equal(nombreARelire(relu.traces[0]), 1);
  assert.equal(nombreARelire(expliquer(relu, "r04-a", 2, "y reçoit 2.").traces[0]), 0, "relue telle quelle");
  // Code d'origine remis : les explications enregistrées reviennent, sans exécuter Python.
  const retour = avecSolutions(modifierTrace(c, "r04-a", { code: o.traces[0].code }), o, new Map());
  assert.equal(retour.traces[0].etapes[0].explication, "x reçoit 1.");
  assert.equal(etatTrace(retour.traces[0], new Map()), "verifiee");
  assert.equal(nombreARelire(retour.traces[0]), 0);
});

test("valeur changée dans une ligne : explication gardée, à relire", () => {
  const o = ouvrir(contenu());
  const b = modifierTrace(o, "r04-a", { code: "x = 1\ny = 3\nprint(x + y)" });
  const s = resultat(b, "r04-a", { portees: o.traces[0].portees, etapes: [g(1, ["1"]), g(2, ["1", "3"]), g(3, ["1", "3"], { affichage: "4" })] });
  assert.deepEqual(avecSolutions(b, o, s).traces[0].etapes.map((e) => [e.explication, !!e.aRelire]), [["x reçoit 1.", false], ["y reçoit 2.", true], ["On affiche 3.", true]]);
  const retour = avecSolutions(modifierTrace(avecSolutions(b, o, s), "r04-a", { code: o.traces[0].code }), o, s);
  assert.equal(JSON.stringify(aEnregistrer(retour)), JSON.stringify(aEnregistrer(o)), "code d'origine remis : comme avant");
});

test("programme en erreur : bloqué, explications gardées", () => {
  const o = ouvrir(contenu());
  const b = modifierTrace(o, "r04-a", { code: "x = " });
  const s = new Map([[programme(b.traces[0]), { ok: false, texte: "SyntaxError" }]]);
  assert.equal(etatTrace(b.traces[0], s), "erreur");
  assert.equal(prochainProgramme(b, o, s), null);
  assert.match(textes(problemes(b, s, NOTIONS))[0], /ne peut pas être calculée/);
  assert.equal(b.traces[0].etapes[0].explication, "x reçoit 1.");
});

test("ajout, copie, retrait et ordre", () => {
  const o = ouvrir(contenu());
  const { brouillon: b, id } = ajouterTrace(o);
  assert.equal(id, "r04-trace-3");
  assert.deepEqual(textes(problemes(b, new Map(), NOTIONS)), ["trace 3, le titre est vide", "trace 3, le code est vide", "trace 3, choisis au moins une notion de la carte"]);
  assert.equal(basculerTrace(b, id, o).traces.length, 2, "jamais enregistrée : effacée");
  const copie = dupliquerTrace(o, "r04-b");
  assert.deepEqual([copie.id, copie.brouillon.traces[2].page, copie.brouillon.traces[2].etapes.length], ["r04-trace-3", undefined, 1]);
  const r = basculerTrace(o, "r04-a", o);
  assert.equal(r.traces[0].retiree, true);
  assert.deepEqual(problemes(modifierTrace(r, "r04-a", { titre: "" }), new Map(), NOTIONS), []);
  assert.equal(JSON.stringify(basculerTrace(r, "r04-a", o)), JSON.stringify(o), "remise : comme avant");
  assert.deepEqual(deplacerTrace(o, 0, 1).traces.map((t) => t.id), ["r04-b", "r04-a"]);
  assert.equal(deplacerTrace(o, 0, -1), o);
});

test("recherche", () => {
  const t = contenu().traces[0];
  assert.equal(trouver(t, "SOMME").ou, "le titre");
  assert.equal(trouver(t, "print").ou, "le code");
  assert.deepEqual(trouver(t, "recoit 2"), { ou: "l'explication de l'étape 2", etape: 1 });
  assert.equal(trouver(t, "rien"), null);
  assert.equal(trouver(t, " "), null);
});
