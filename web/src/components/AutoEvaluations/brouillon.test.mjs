import assert from "node:assert/strict";
import test from "node:test";
import {
  ajouterQuestion, ajouterVariante, ajouterVersion, avecTableaux, basculerQuestion, basculerVariante, basculerVersion, chercher, deplacerQuestion,
  dupliquerQuestion, etatVariante, modifierQuestion, modifierVariante, modifierVersion, ouvrir, problemes, prochainProgramme, programme, programmeTableau, versionRetiree,
} from "./brouillon.ts";

const variante = (code, reponse) => ({ code, reponse, explication: "…" });
const base = () =>
  ouvrir({
    id: "r04",
    titre: "R04",
    questions: [
      { id: "q1", notionCarte: "bool", notion: "Égalité", justification: "…", variantes: [variante("\nprint(1)\n", "1"), variante("print(2)", "2")] },
      { id: "q2", notionCarte: "while", notion: "while", justification: "…", variantes: [variante("print(3)", "3")] },
    ],
  });
const NOTIONS = [
  { id: "bool", nom: "Booléens", exercices: [], traces: [] },
  { id: "while", nom: "while", exercices: [], traces: [] },
];
const textes = (l) => l.map((p) => p.texte);

test("questionnaire inchangé : rien à vérifier, rien ne bloque", () => {
  const o = base();
  assert.equal(o.questions[0].variantes[0].code, "print(1)");
  assert.deepEqual(problemes(o, o, new Map(), NOTIONS), []);
  assert.equal(prochainProgramme(o, o, new Map()), null);
});

test("réponse modifiée : exécutée, puis bloquée si Python affiche autre chose", () => {
  const o = base();
  const q = modifierVariante(o, "q1", 0, { reponse: "5" });
  assert.equal(prochainProgramme(q, o, new Map()), "print(1)");
  assert.match(textes(problemes(q, o, new Map(), NOTIONS))[0], /question 1, variante 1, vérification/);
  const s = new Map([["print(1)", { ok: true, texte: "1\n" }]]);
  assert.equal(etatVariante(q, q.questions[0], 0, o, s), "differente");
  assert.match(textes(problemes(q, o, s, NOTIONS))[0], /ne correspond pas à Python/);
  assert.deepEqual(problemes(modifierVariante(q, "q1", 0, { acceptees: ["1"] }), o, s, NOTIONS), []);
  assert.equal(etatVariante(q, q.questions[0], 0, o, new Map([["print(1)", { ok: false, texte: "NameError" }]])), "erreur");
});

test("variantes : copie à modifier, ajout effacé, variante enregistrée seulement retirée", () => {
  const o = base();
  const q = ajouterVariante(o, "q1", 1);
  assert.match(textes(problemes(q, o, new Map(), NOTIONS)).join(), /variante 3, même code que la variante 2/);
  assert.equal(basculerVariante(q, "q1", 2, o).questions[0].variantes.length, 2);
  const r = basculerVariante(o, "q1", 0, o);
  assert.deepEqual(r.questions[0].variantes.map((v) => !!v.retiree), [true, false]);
  assert.equal(JSON.stringify(basculerVariante(r, "q1", 0, o)), JSON.stringify(o), "remise : comme avant");
  // Une variante retirée ne bloque pas, même fausse.
  assert.deepEqual(problemes(modifierVariante(r, "q1", 0, { reponse: "" }), o, new Map(), NOTIONS), []);
  assert.match(textes(problemes(basculerVariante(o, "q2", 0, o), o, new Map(), NOTIONS))[0], /au moins une variante/);
});

test("questions : ajout, duplication, déplacement et retrait", () => {
  const o = base();
  const { questionnaire: q, id } = ajouterQuestion(o, true);
  assert.equal(id, "question-3");
  assert.equal(q.questions[2].defi, true);
  assert.match(textes(problemes(q, o, new Map(), NOTIONS)).join(), /question 3, la notion est vide/);
  assert.equal(basculerQuestion(q, id, o).questions.length, 2);
  assert.equal(basculerQuestion(o, "q1", o).questions[0].retiree, true);
  const d = dupliquerQuestion(o, "q1");
  assert.deepEqual(d.questionnaire.questions.map((x) => x.id), ["q1", "question-3", "q2"]);
  assert.equal(d.questionnaire.questions[1].notionCarte, "bool", "la copie compte dans la même notion");
  assert.deepEqual(deplacerQuestion(o, 0, 1).questions.map((x) => x.id), ["q2", "q1"]);
  assert.equal(deplacerQuestion(o, 0, -1), o);
});

test("versions : données et variantes avancent ensemble", () => {
  const donnees = (code) => ({ titre: "T", code, tableau: { expression: "f()", colonnes: ["a"], lignes: [["1"]] } });
  const o = ouvrir({ id: "r11", titre: "R11", versions: [donnees("x = 1"), donnees("x = 2")], questions: [{ id: "q", notionCarte: "bool", notion: "n", justification: "j", parVersion: true, variantes: [variante("print(x)", "1"), variante("print(x)", "2")] }] });
  // Même code, mais données différentes : pas des jumelles.
  assert.deepEqual(problemes(o, o, new Map(), NOTIONS), []);
  let q = ajouterVersion(o, 1);
  assert.equal(q.questions[0].variantes.length, 3);
  assert.match(textes(problemes(q, o, new Map(), NOTIONS)).join(), /version 3, même code que la version 2/);
  q = modifierVersion(q, 2, { code: "x = 3" });
  assert.equal(prochainProgramme(q, o, new Map()), programmeTableau(q.versions[2]));
  const s = new Map([[programmeTableau(q.versions[2]), { ok: true, texte: '__donnees__{"colonnes": ["b"], "lignes": [["3"]]}\n' }]]);
  assert.deepEqual(avecTableaux(q, s).versions[2].tableau, { expression: "f()", colonnes: ["b"], lignes: [["3"]] });
  assert.equal(prochainProgramme(q, o, s), programme(q, q.questions[0].variantes[2], 2));
  assert.equal(basculerVersion(q, 2, o).versions.length, 2);
  const r = basculerVersion(o, 0, o);
  assert.ok(versionRetiree(r, 0));
  assert.equal(r.versions.length, 2);
  assert.equal(JSON.stringify(basculerVersion(r, 0, o)), JSON.stringify(o));
});

test("recherche sans accents ni majuscules", () => {
  assert.deepEqual(chercher(base(), "EGALITE").map((t) => [t.numero, t.variante]), [[1, undefined]]);
  assert.deepEqual(chercher(base(), "print(2)").map((t) => [t.numero, t.variante]), [[1, 1]]);
  assert.deepEqual(chercher(base(), " "), []);
});

test("nouvelle question : notion de la carte obligatoire, sauf pour un défi", () => {
  const o = base();
  const manque = (q) => textes(problemes(q, o, new Map(), NOTIONS)).some((t) => t.includes("choisis la notion où elle compte"));
  const { questionnaire: q, id } = ajouterQuestion(o, false);
  assert.ok(manque(q));
  assert.ok(!manque(modifierQuestion(q, id, { notionCarte: "while" })));
  assert.ok(manque(modifierQuestion(q, id, { notionCarte: "inconnue" })));
  assert.ok(!manque(ajouterQuestion(o, true).questionnaire));
});
