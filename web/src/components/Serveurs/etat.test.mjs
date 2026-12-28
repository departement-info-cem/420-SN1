import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SILENCE, dernierSigneSiAucun, etatDe, parMachine, resumeMachine, versionsDifferentes } from "./etat.ts";

const T = 1_800_000_000_000;
const instance = (plus = {}) => ({ id: "A__1", machine: "A", numero: 1, version: "aaa", vuLe: T, arret: false, demande: null, ia: true, enCours: [], ...plus });

test("etatDe : sans demande, d'après le dernier signe de vie", () => {
  const etat = (plus) => etatDe(instance(plus), null, false, T);
  assert.equal(etat(), "attente");
  assert.equal(etat({ enCours: ["r05_cible"] }), "corrige");
  assert.equal(etat({ ia: false, enCours: ["r05_cible"] }), "sans-ia");
  assert.equal(etat({ vuLe: T - SILENCE - 1 }), "muette");
  assert.equal(etat({ arret: true, ia: null, vuLe: T - SILENCE - 1 }), "arretee");
});

test("etatDe : une demande sans réponse devient « Ne répond pas » après le délai", () => {
  const demande = { id: "d2", le: T };
  const ancienne = instance({ demande: "d1", vuLe: T - 60_000 });
  assert.equal(etatDe(ancienne, demande, false, T), "verification");
  assert.equal(etatDe(ancienne, demande, true, T), "muette");
  assert.equal(etatDe({ ...ancienne, demande: "d2" }, demande, true, T), "attente");
  assert.equal(etatDe({ ...ancienne, vuLe: T + 1 }, demande, true, T), "attente", "démarrée après la demande");
});

test("parMachine et resumeMachine", () => {
  const l = (machine, numero, etat) => ({ ...instance({ machine, numero }), etat });
  const machines = parMachine([l("S10", 1, "muette"), l("S2", 2, "arretee"), l("S2", 1, "attente")]);
  assert.deepEqual(machines.map((m) => [m.nom, m.instances.map((i) => i.numero)]), [["S2", [1, 2]], ["S10", [1]]]);
  assert.deepEqual(machines.map(resumeMachine), ["1 instance en ligne, 1 arrêtée", "Aucune instance en ligne, 1 ne répond pas"]);
});

test("versionsDifferentes : seulement les instances en ligne", () => {
  const l = (machine, version, etat = "attente") => ({ ...instance({ machine, version }), etat });
  assert.equal(versionsDifferentes([l("A", "x"), l("B", "y", "arretee")]), null);
  assert.deepEqual(versionsDifferentes([l("A", "x"), l("A", "x"), l("B", "y")]), { machines: ["B"], majorite: "x" });
  assert.deepEqual(versionsDifferentes([l("A", "x"), l("B", "y")]), { machines: [], majorite: null });
});

test("dernierSigneSiAucun : avis de l'accueil", () => {
  assert.equal(dernierSigneSiAucun([], T), null);
  assert.equal(dernierSigneSiAucun([instance(), instance({ arret: true })], T), null);
  assert.equal(dernierSigneSiAucun([instance({ arret: true, vuLe: T - 5 }), instance({ vuLe: T - 2 * SILENCE })], T), T - 5);
});

test("SILENCE suit l'intervalle du correcteur : deux signes manqués", () => {
  const py = readFileSync(new URL("../../../../serveur-correction/presence.py", import.meta.url), "utf8");
  const [, minutes] = /^INTERVALLE = (\d+) \* 60/m.exec(py);
  assert.ok(SILENCE > 2 * minutes * 60_000 && SILENCE < 3 * minutes * 60_000);
});
