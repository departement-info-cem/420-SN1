import assert from "node:assert/strict";
import { test } from "node:test";
import { concerneLesNotes, encadreVisible, groupesAuBlocage, groupesRestants, suiviGroupes } from "./blocageNotes.ts";

const JOUR = 86_400_000;
const b = (x = {}) => ({ actif: true, evaluation: "intra", titre: "Intra", depuis: 100 * JOUR, par: "a@x", groupes: ["1010"], leveLe: null, levePar: null, ...x });
const seance = (...groupes) => ({ id: "s", evaluation: "intra", par: "a@x", groupes, hote: "", statut: "active", lanceLe: 0 });

test("seuls l'intra et le final notés bloquent les notes, pas les rattrapages", () => {
  assert.ok(concerneLesNotes({ categorie: "intra", nature: "sommative" }, false));
  assert.ok(concerneLesNotes({ categorie: "final", nature: "sommative" }, false));
  assert.ok(!concerneLesNotes({ categorie: "intra", nature: "sommative" }, true));
  assert.ok(!concerneLesNotes({ categorie: "intra", nature: "formative" }, false));
  assert.ok(!concerneLesNotes({ categorie: "controle", nature: "sommative" }, false));
});

test("état des groupes de tous les enseignants", () => {
  const profs = [{ identifiant: "a@x", groupes: ["1020", "1010"] }, { identifiant: "b@x", groupes: ["1030", "1010"] }];
  const suivi = suiviGroupes(profs, [seance("1020")], b({ groupes: ["1010", "1020"] }));
  assert.deepEqual(suivi.map((g) => [g.groupe, g.etat]), [["1010", "termine"], ["1020", "en-cours"], ["1030", "a-venir"]]);
  assert.deepEqual(suivi[0].enseignants, ["a@x", "b@x"]);
  assert.deepEqual(groupesRestants(suivi), ["1020", "1030"]);
});

test("un blocage repris garde les groupes déjà passés, sauf pour un autre examen ou une autre session", () => {
  const ancien = b({ actif: false });
  assert.deepEqual(groupesAuBlocage(ancien, "intra", ["1020"], 101 * JOUR), ["1010", "1020"]);
  assert.deepEqual(groupesAuBlocage(ancien, "final", ["1020"], 101 * JOUR), ["1020"]);
  assert.deepEqual(groupesAuBlocage(ancien, "intra", ["1020"], 200 * JOUR), ["1020"]);
  assert.deepEqual(groupesAuBlocage(null, "intra", ["1020"], 0), ["1020"]);
});

test("encadré : absent avant, affiché pendant, puis une journée après la levée", () => {
  assert.ok(!encadreVisible(null, 0));
  assert.ok(encadreVisible(b(), 500 * JOUR));
  const leve = b({ actif: false, leveLe: 110 * JOUR });
  assert.ok(encadreVisible(leve, 110.5 * JOUR));
  assert.ok(!encadreVisible(leve, 112 * JOUR));
});
