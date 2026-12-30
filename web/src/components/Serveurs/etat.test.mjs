import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RENOUVELLEMENT, SILENCE, avisSiAucun, etatDe, lignes } from "./etat.ts";

const T = 1_800_000_000_000;
const serveur = (plus = {}) => ({ machine: "A", etat: "actif", message: null, version: "5284877", versionLe: T, vuLe: T, arret: false, demande: null, ia: true, enCours: [], corrections: 0, ...plus });

test("etatDe : sans demande, d'après le dernier signe de vie", () => {
  const etat = (plus) => etatDe(serveur(plus), null, 0, T);
  assert.equal(etat(), "attente");
  assert.equal(etat({ enCours: ["r05_cible"] }), "corrige");
  assert.equal(etat({ ia: false, enCours: ["r05_cible"] }), "sans-ia");
  for (const e of ["desactive", "demarrage", "arret", "mise-a-jour", "erreur"]) assert.equal(etat({ etat: e, ia: false }), e);
  assert.equal(etat({ vuLe: T - SILENCE - 1 }), "muet");
  assert.equal(etat({ arret: true, ia: null, vuLe: T - SILENCE - 1 }), "arrete");
});

test("etatDe : une demande sans réponse devient « Ne répond pas » après le délai", () => {
  const demande = { id: "d2", le: T };
  const ancien = serveur({ demande: "d1", vuLe: T - 10 * 60_000 });
  assert.equal(etatDe(ancien, demande, 0, T), "verification");
  assert.equal(etatDe(ancien, demande, T, T), "muet");
  assert.equal(etatDe({ ...ancien, demande: "d2" }, demande, T, T), "attente");
  assert.equal(etatDe({ ...ancien, vuLe: T + 1 }, demande, T, T), "attente", "démarré après la demande");
});

test("etatDe : un renouvellement ne fait pas clignoter l'état", () => {
  const demande = { id: "d3", le: T };
  const precedente = T - RENOUVELLEMENT;
  assert.equal(etatDe(serveur({ demande: "d2", vuLe: precedente + 500 }), demande, precedente, T), "attente");
  assert.equal(etatDe(serveur({ demande: "d1", vuLe: precedente - 500 }), demande, precedente, T), "muet", "reste muet");
});

test("lignes : ordre, et demande envoyée mais pas encore appliquée", () => {
  const l = (serveurs, consignes = {}) => lignes(serveurs, new Map(Object.entries(consignes)), null, 0, T);
  assert.deepEqual(l([serveur({ machine: "S10" }), serveur({ machine: "S2" })]).map((s) => s.machine), ["S2", "S10"]);
  const demandee = (etat, actif, plus = {}) => l([serveur({ etat, ...plus })], { A: actif })[0].demandee;
  assert.equal(demandee("desactive", true), true);
  assert.equal(demandee("actif", false), true);
  assert.equal(demandee("demarrage", true), false);
  assert.equal(demandee("arret", false), false);
  assert.equal(demandee("mise-a-jour", true), false);
  assert.equal(demandee("desactive", true, { vuLe: 0 }), false, "machine éteinte");
});

test("avisSiAucun : avis de l'accueil", () => {
  assert.equal(avisSiAucun([], T), null);
  assert.equal(avisSiAucun([serveur(), serveur({ arret: true })], T), null);
  assert.deepEqual(avisSiAucun([serveur({ arret: true, vuLe: T - 5 }), serveur({ vuLe: T - 2 * SILENCE })], T), { genre: "panne", dernier: T - 5 });
  assert.deepEqual(avisSiAucun([serveur({ etat: "desactive" }), serveur({ arret: true, vuLe: T - 5 })], T), { genre: "inactifs", dernier: T });
});

test("la page renouvelle sa demande avant la fin du direct, et SILENCE couvre deux signes manqués", () => {
  const py = readFileSync(new URL("../../../../serveur-correction/presence.py", import.meta.url), "utf8");
  const [, secondes] = /^DIRECT = (\d+)/m.exec(py);
  assert.ok(RENOUVELLEMENT * 1.5 < secondes * 1000);
  const [, minutes] = /^INTERVALLE = (\d+) \* 60/m.exec(py);
  assert.ok(SILENCE > 2 * minutes * 60_000 && SILENCE < 3 * minutes * 60_000);
});
