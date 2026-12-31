// Page « Notions » (npm run test:notions).
import test from "node:test";
import assert from "node:assert/strict";
import { aClasser, aEnregistrer, ajouterNotion, aussiEn, bougerNotion, comptentAilleurs, contenuDe, deplacer, enlever, notionsTrouvees, ouvrir, probleme, renommerNotion, retirerNotion, suggestions } from "./rangement.ts";

const contenus = {
  notions: {
    id: "session",
    rencontres: {
      4: [{ id: "boucles", nom: "Boucles", exercices: ["while"] }, { id: "conditions", nom: "Conditions", exercices: ["if", "disparue"] }],
      5: [{ id: "boucles", nom: "Boucles", exercices: ["for"] }, { id: "dict", nom: "Dictionnaire", exercices: [] }],
    },
  },
  questionnaires: new Map([[5, { id: "r05", titre: "T", questions: [{ id: "q1", notion: "For", notionCarte: "boucles", justification: "j" }, { id: "q2", notion: "Défi", defi: true }, { id: "q3", notion: "Vieille", notionCarte: "boucles", retiree: true }, { id: "q4", notion: "Clés", notionCarte: "inconnue" }] }]]),
  traces: new Map([[4, { id: "r04", traces: [{ id: "t1", titre: "Exercice - Trace A", code: "x", notionsCarte: ["boucles", "conditions"] }] }]]),
};
const catalogue = [
  { id: "a", rencontre: 4, titre: "Cible", notions: [{ id: "while", label: "while" }, { id: "if", label: "if/else" }] },
  { id: "b", rencontre: 5, titre: "Passage", notions: [{ id: "for", label: "for" }, { id: "enumerate", label: "enumerate()" }] },
  { id: "c", rencontre: 5, titre: "Radar", notions: [{ id: "for", label: "for" }] },
];
const { elements, rangement: g } = ouvrir(contenus, catalogue, [4, 5]);
const ids = (l) => l.map((e) => e.id);
const enregistrer = (x) => aEnregistrer(contenus, g, x, elements);

test("ouvrir : éléments actifs, à classer si la notion est absente ou inconnue", () => {
  assert.deepEqual(ids(elements[5]), ["q1", "q4", "for", "enumerate"], "ni défi ni question retirée");
  assert.deepEqual(ids(aClasser(g, elements, 5)), ["q4", "enumerate"]);
  assert.equal(elements[5].find((e) => e.id === "for").source, "exercices Passage, Radar");
  assert.deepEqual(ids(contenuDe(g, elements, 4, "conditions")), ["t1", "if"]);
  assert.equal(elements[4][0].libelle, "Trace A");
});

test("rien de changé : rien à enregistrer", () => {
  assert.deepEqual(enregistrer(g), { questionnaires: [], traces: [] });
  const retour = deplacer(deplacer(g, 5, [{ cle: "question/q1", de: "boucles" }], "dict"), 5, [{ cle: "question/q1", de: "dict" }], "boucles");
  assert.deepEqual(enregistrer(retour), { questionnaires: [], traces: [] });
});

test("déplacer : seulement les documents touchés, le reste intact", () => {
  const x = deplacer(g, 5, [{ cle: "question/q1", de: "boucles" }, { cle: "exercice/enumerate", de: null }], "dict");
  const { notions, questionnaires, traces } = enregistrer(x);
  assert.deepEqual(notions.rencontres[5], [{ id: "boucles", nom: "Boucles", exercices: ["for"] }, { id: "dict", nom: "Dictionnaire", exercices: ["enumerate"] }]);
  assert.deepEqual(notions.rencontres[4], contenus.notions.rencontres[4], "étiquette absente du site gardée");
  assert.equal(traces.length, 0);
  const [[r, q]] = questionnaires;
  assert.equal(r, 5);
  assert.deepEqual(q.questions[0], { id: "q1", notion: "For", justification: "j", notionCarte: "dict" });
  assert.deepEqual(q.questions.slice(1), contenus.questionnaires.get(5).questions.slice(1));
});

test("trace : déplacée, comptée ailleurs aussi, enlevée d'une seule notion", () => {
  const dici = [{ cle: "trace/t1", de: "conditions" }];
  assert.equal(comptentAilleurs(g, 4, dici), true);
  assert.equal(comptentAilleurs(g, 4, [...dici, { cle: "trace/t1", de: "boucles" }]), false, "plus aucune notion ensuite");
  const seule = enlever(g, 4, dici);
  assert.deepEqual(enregistrer(seule).traces[0][1].traces[0].notionsCarte, ["boucles"]);
  assert.equal(comptentAilleurs(seule, 4, [{ cle: "trace/t1", de: "boucles" }]), false);
  assert.deepEqual(deplacer(seule, 4, [{ cle: "trace/t1", de: "boucles" }], "conditions", true).places[4]["trace/t1"], ["boucles", "conditions"]);
  assert.deepEqual(deplacer(g, 4, dici, "boucles").places[4]["trace/t1"], ["boucles"], "pas de double");
});

test("retirer : dans cette rencontre seulement, contenu à classer", () => {
  const x = retirerNotion(g, 5, "boucles");
  assert.deepEqual(ids(aClasser(x, elements, 5)), ["q1", "q4", "for", "enumerate"]);
  assert.deepEqual(ids(x.notions[4]), ["boucles", "conditions"]);
  const { questionnaires } = enregistrer(x);
  assert.equal("notionCarte" in questionnaires[0][1].questions[0], false);
  const y = retirerNotion(g, 4, "conditions");
  assert.deepEqual(ids(aClasser(y, elements, 4)), ["if"], "la trace compte encore dans l'autre notion");
});

test("renommer : partout; ordre; noms vides ou en double refusés", () => {
  const x = renommerNotion(g, "boucles", "Répétitions ");
  assert.deepEqual([4, 5].map((r) => enregistrer(x).notions.rencontres[r][0].nom), ["Répétitions", "Répétitions"]);
  assert.equal(probleme(g), null);
  assert.match(probleme(renommerNotion(g, "dict", " ")), /R5 n'a pas de nom/);
  assert.match(probleme(renommerNotion(g, "dict", "boucles")), /deux notions/);
  assert.deepEqual(ids(bougerNotion(g, 5, "dict", -1).notions[5]), ["dict", "boucles"]);
  assert.equal(bougerNotion(g, 5, "dict", 1), g);
});

test("ajouter : reprend une notion d'une autre rencontre, sinon un nouvel identifiant", () => {
  const reprise = ajouterNotion(g, 5, "conditions");
  assert.equal(reprise.notion.id, "conditions");
  assert.deepEqual(aussiEn(reprise.rangement, 5, "conditions"), [4]);
  assert.deepEqual(ids(suggestions(g, 5, "cond")), ["conditions"]);
  assert.deepEqual(suggestions(g, 5, "bou"), [], "déjà dans la rencontre");
  assert.equal(ajouterNotion(g, 5, "Énumérer (enumerate)").notion.id, "enumerer-enumerate");
  assert.equal(ajouterNotion(g, 5, "Dict", ["autre"]).notion.id, "dict-2");
  assert.equal(ajouterNotion(g, 5, "Tuples", ["tuples"]).notion.id, "tuples-2");
  assert.equal(ajouterNotion(g, 5, "boucles").rangement, g);
});

test("recherche : nom, élément ou exercice, sans accents", () => {
  assert.deepEqual(ids(notionsTrouvees(g, elements, 5, "radar")), ["boucles"]);
  assert.deepEqual(ids(notionsTrouvees(g, elements, 5, "DICTIONNAIRE")), ["dict"]);
});
