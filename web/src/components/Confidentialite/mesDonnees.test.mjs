import { test } from "node:test";
import assert from "node:assert/strict";
import { composerMesDonnees, NON_INCLUS } from "./mesDonnees.ts";

const le = (iso) => ({ toMillis: () => Date.parse(iso) });
const VIDE = {
  groupe: null, profil: null, questionnaires: {}, traces: {}, tentatives: {}, exercices: {}, aideMemoire: null, notesAideMemoire: null,
  consentement: null, historiqueConsentement: [], journal: [], avis: [], evaluation: null,
};
const composer = (b) => composerMesDonnees({ ...VIDE, ...b }, "e-abc", new Date("2027-02-18T15:00:00Z"));

test("un compte sans données donne un fichier valide, avec ce qui n'est pas inclus", () => {
  const d = JSON.parse(JSON.stringify(composer({})));
  assert.equal(d.telechargeLe, "2027-02-18T15:00:00.000Z");
  assert.deepEqual(d.exercices, {});
  assert.equal(d.profil, null);
  assert.deepEqual(d.nonInclus, NON_INCLUS);
});

test("le travail enregistré est ouvert, les dates sont lisibles", () => {
  const { questionnaires: q } = composer({
    questionnaires: {
      r04: { identifiant: "e-abc", donnees: '{"reponses":[1]}', modifieLe: Date.parse("2027-02-10T12:00:00Z"), majLe: le("2027-02-10T12:00:01Z") },
      r05: { donnees: "{abîmé" },
    },
  });
  assert.deepEqual(q.r04, { donnees: { reponses: [1] }, modifieLe: "2027-02-10T12:00:00.000Z", majLe: "2027-02-10T12:00:01.000Z" });
  assert.equal(q.r05.donnees, "{abîmé");
});

test("exercice : le code et le statut, sans la solution possible; « remis » seulement est gardé", () => {
  const { exercices } = composer({
    exercices: { a: { statut: "parfait", codeEtudiant: "x = 1", solutionPossible: "SECRET" }, b: { remis: true, retroactionLe: le("2027-02-01T00:00:00Z") } },
  });
  assert.deepEqual(exercices.a, { statut: "parfait", codeEtudiant: "x = 1" });
  assert.deepEqual(exercices.b, { remis: true, retroactionLe: "2027-02-01T00:00:00.000Z" });
});

test("note interne, code de la séance et adresse de l'enseignant·e ne sont jamais dans le fichier", () => {
  const texte = JSON.stringify(
    composer({
      avis: [{ rating: 4, comment: "Clair", note: "NOTE-INTERNE", uid: "u1", submittedAt: le("2027-02-01T00:00:00Z") }],
      evaluation: { evaluation: "controle-1", par: "prof@exemple.ca", code: "B2KDA", machine: "m", session: "s", rejointLe: le("2027-02-01T00:00:00Z") },
    }),
  );
  assert.match(texte, /Clair/);
  assert.match(texte, /controle-1/);
  for (const secret of ["NOTE-INTERNE", "prof@exemple.ca", "B2KDA"]) assert.ok(!texte.includes(secret), secret);
});

test("journal et consentements du plus ancien au plus récent", () => {
  const d = composer({
    journal: [{ type: "b", date: le("2027-02-02T00:00:00Z") }, { type: "a", date: le("2027-02-01T00:00:00Z") }],
    historiqueConsentement: [{ decision: "retire", le: le("2027-02-02T00:00:00Z") }, { decision: "accorde", le: le("2027-02-01T00:00:00Z") }],
  });
  assert.deepEqual(d.journal.map((j) => j.type), ["a", "b"]);
  assert.deepEqual(d.consentementIag.historique.map((h) => h.decision), ["accorde", "retire"]);
});
