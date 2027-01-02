import assert from "node:assert/strict";
import test from "node:test";
import { diagnostic, estCorrecte, lireSauvegarde, nombreParTentative, nouvelleTentative, questionnaireDepuis, questionsActives, trouverVariante } from "./correction.ts";

const v = (reponse, extra = {}) => ({ reponse, explication: "", ...extra });

test("nombres : « .0 » facultatif et virgule décimale", () => {
  assert.ok(estCorrecte("5", v("5.0")));
  assert.ok(estCorrecte("5.0", v("5")));
  assert.ok(estCorrecte("2,5", v("2.5")));
  assert.ok(estCorrecte("2.5 5.0 a b", v("2.5 5 a b")));
  assert.ok(estCorrecte("2,5 5,0 A B", v("2.5 5 a b")));
  assert.ok(!estCorrecte("5.1", v("5")));
});

test("casse et espaces répétées ignorées, espaces manquantes non", () => {
  assert.ok(estCorrecte("  2  5.0   7 ", v("2 5 7")));
  assert.ok(estCorrecte("bonjour", v("Bonjour")));
  assert.ok(!estCorrecte("257", v("2 5 7")));
  assert.match(diagnostic("257", v("2 5 7")), /espaces/);
});

test("listes et lignes", () => {
  assert.ok(estCorrecte("[1, 2.0]", v("[1.0, 2]")));
  assert.ok(estCorrecte("[1,2]", v("[1,2]")));
  assert.ok(estCorrecte("a  \nB", v("a\nb")));
  // Espaces ajoutées par erreur au début ou à la fin de chaque ligne.
  assert.ok(estCorrecte(" a \n  4.0\t\n b \n", v("a\n4\nb")));
  assert.ok(!estCorrecte("a b", v("a\nb")));
  assert.match(diagnostic("a b", v("a\nb")), /changements de ligne/);
});

test("casse obligatoire quand la variante le demande", () => {
  const stricte = v("ALLO Toi", { casse: true });
  assert.ok(estCorrecte("ALLO  Toi", stricte));
  assert.ok(!estCorrecte("allo toi", stricte));
  assert.match(diagnostic("allo toi", stricte), /majuscules/);
});

test("versions : toutes les questions d'une tentative portent sur les mêmes données, qui changent ensuite", () => {
  const variantes = [v("a"), v("b"), v("c")];
  const questions = ["q1", "q2", "q3"].map((id) => ({ id, notion: id, parVersion: true, variantes }));
  let vues = {};
  let derniere = null;
  const vus = new Set();
  for (let essai = 0; essai < 3; essai++) {
    const options = { partielle: essai === 1, cible: essai === 1 };
    const r = nouvelleTentative(questions, vues, derniere, options);
    const versions = new Set(r.tentative.items.map((i) => i.variante));
    assert.equal(versions.size, 1);
    assert.equal(r.tentative.items.length, 3);
    vus.add([...versions][0]);
    vues = r.vues;
    derniere = r.tentative;
  }
  assert.equal(vus.size, 3);
});

test("variantes retirées : plus jamais tirées, mais une tentative en cours reste valide", () => {
  const q = { id: "q1", notion: "q1", nombre: 3, variantes: [v("a"), v("b", { retiree: true }), v("c")] };
  assert.equal(nombreParTentative(q), 2);
  for (let i = 0; i < 30; i++) {
    const { tentative, vues } = nouvelleTentative([q], {}, null, { partielle: false });
    assert.deepEqual(tentative.items.map((x) => x.variante).sort(), [0, 2]);
    assert.equal(vues.q1.length, 3);
  }
  const questionnaire = { id: "r", titre: "", questions: [q] };
  const tentative = { items: [{ questionId: "q1", variante: 1 }], reponses: [""], aRevoir: [false], position: 0, debut: 0, partielle: false };
  assert.ok(lireSauvegarde(questionnaire, JSON.stringify({ version: 1, tentative })).tentative);
});

test("questions retirées : ni posées ni numérotées", () => {
  const q = (id, extra) => ({ id, notion: id, variantes: [v("a")], ...extra });
  const questionnaire = { id: "r04", titre: "R04", questions: [q("q1", { retiree: true }), q("q2"), q("q3", { variantes: [v("a", { retiree: true })] }), q("q4")] };
  assert.deepEqual(questionsActives(questionnaire).map((x) => x.id), ["q2", "q4"]);
  assert.equal(trouverVariante(questionnaire, { questionId: "q4", variante: 0 }).numero, 2);
  assert.ok(trouverVariante(questionnaire, { questionId: "q1", variante: 0 }));
  assert.equal(questionnaireDepuis(JSON.stringify(questionnaire), "r04").questions.length, 4);
  assert.throws(() => questionnaireDepuis(JSON.stringify(questionnaire), "r05"));
});

test("premier questionnaire : premières variantes non retirées, puis tirage habituel", () => {
  const variantes = [v("a", { retiree: true }), v("b"), v("c"), v("d"), v("e")];
  const q = (id, extra) => ({ id, notion: id, variantes, ...extra });
  const questions = [q("q1"), q("q2", { nombre: 2 }), q("q3", { defi: true })];
  const liees = [q("q4", { parVersion: true }), q("q5", { parVersion: true })];
  const choix = (r, id) => r.tentative.items.filter((x) => x.questionId === id).map((x) => x.variante);
  for (let i = 0; i < 30; i++) {
    // Même après un premier essai abandonné (variantes déjà comptées comme vues).
    for (const vues of [{}, { q1: [0, 1, 0, 0, 0], q2: [0, 1, 1, 0, 0], q4: [0, 1, 0, 0, 0] }]) {
      const r = nouvelleTentative(questions, vues, null, { partielle: false, premiere: true });
      assert.deepEqual([choix(r, "q1"), choix(r, "q2"), choix(r, "q3")], [[1], [1, 2], [1]]);
      const suite = nouvelleTentative(questions, r.vues, r.tentative, { partielle: false, premiere: false });
      assert.ok(choix(suite, "q1")[0] > 1);
      assert.deepEqual(choix(suite, "q2").sort(), [3, 4]);
      const versions = nouvelleTentative(liees, vues, null, { partielle: false, premiere: true });
      assert.deepEqual(versions.tentative.items.map((x) => x.variante), [1, 1]);
    }
  }
});

test("version retirée : jamais tirée", () => {
  const variantes = [v("a"), v("b", { retiree: true }), v("c")];
  const questions = ["q1", "q2"].map((id) => ({ id, notion: id, parVersion: true, variantes }));
  for (let i = 0; i < 30; i++) assert.ok(nouvelleTentative(questions, {}, null, { partielle: false }).tentative.items.every((x) => x.variante !== 1));
});
