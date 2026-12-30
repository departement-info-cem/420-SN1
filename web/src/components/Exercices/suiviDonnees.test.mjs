// Liste des étudiants partagée entre enseignant·es (suiviDonnees.ts), avec un faux Firestore : npm run test:exercices.
import assert from "node:assert/strict";
import { register } from "node:module";
import { beforeEach, test } from "node:test";

// Les services Firebase et le journal des erreurs sont remplacés; tout le reste est le vrai code.
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, suivant) {
      if (s === "../Compte/CompteContext") return { url: "data:text/javascript,export const chargerServices = async () => globalThis.fauxServices;", shortCircuit: true };
      if (s === "../Erreurs/signalerErreur") return { url: "data:text/javascript,export const codeDe = (e) => e.code; export const signalerErreur = (c, e) => { globalThis.erreurs.push([c, String(e)]); return String(e); };", shortCircuit: true };
      return suivant(s, c);
    }`),
);

const G = "1010";
const stockage = new Map();
globalThis.window = { localStorage: { getItem: (k) => stockage.get(k) ?? null, setItem: (k, v) => stockage.set(k, v), removeItem: (k) => stockage.delete(k) } };
globalThis.erreurs = [];

let base; // identifiant → date d'ajout ou de modification
let retraitLe;
let ecoutes;
let decisions;
let lectures;
globalThis.fauxServices = {
  ecouterSuiviGroupe(g, rappel) {
    const e = { index: () => rappel(new Map(), retraitLe, new Map(decisions)) };
    ecoutes.add(e);
    queueMicrotask(e.index);
    return () => ecoutes.delete(e);
  },
  ecouterListeGroupe(g, depuis, rappel) {
    const e = { liste: rappel };
    ecoutes.add(e);
    return () => ecoutes.delete(e);
  },
  async lireEtudiantsDesGroupes([groupe], depuis = null) {
    lectures.push(depuis === null ? "tout" : "delta");
    return [...base].filter(([, le]) => depuis === null || le > depuis).map(([identifiant]) => ({ identifiant, groupe }));
  },
};
const ajouter = (id) => {
  base.set(id, Date.now());
  for (const e of ecoutes) e.liste?.();
};
const supprimer = (id) => {
  base.delete(id);
  retraitLe += 1;
  for (const e of ecoutes) e.index?.();
};
const pause = () => new Promise((r) => setTimeout(r, 20));

const { suiviDe } = await import("./suiviDonnees.ts");
const noms = (suivi) => suivi.lire()[G].etudiants.map((e) => e.identifiant).sort();
/** Nouvelle visite : autre instance, même navigateur (copie locale gardée). */
const ouvrir = async (prof) => {
  suiviDe("personne");
  const suivi = suiviDe(prof);
  const arret = suivi.suivre([G]);
  await pause();
  return { suivi, arret };
};

beforeEach(() => {
  stockage.clear();
  const ancien = Date.now() - 24 * 3600 * 1000;
  base = new Map([["e-1", ancien], ["e-2", ancien]]);
  retraitLe = 100;
  ecoutes = new Set();
  decisions = [];
  lectures = [];
  erreurs.length = 0;
});

test("page ouverte : ajout et suppression d'un·e collègue visibles tout de suite", async () => {
  const { suivi, arret } = await ouvrir("b");
  assert.deepEqual(noms(suivi), ["e-1", "e-2"]);
  supprimer("e-1");
  await pause();
  assert.deepEqual(noms(suivi), ["e-2"]);
  ajouter("e-3");
  await pause();
  assert.deepEqual(noms(suivi), ["e-2", "e-3"]);
  arret();
  assert.equal(ecoutes.size, 0);
  assert.deepEqual(erreurs, []);
});

test("page fermée pendant la suppression : visible à la visite suivante, sans se déconnecter", async () => {
  (await ouvrir("b")).arret();
  supprimer("e-1");
  const { suivi } = await ouvrir("b");
  assert.deepEqual(noms(suivi), ["e-2"]);
});

test("sans suppression, la liste n'est pas relue en entier", async () => {
  (await ouvrir("b")).arret();
  await ouvrir("b");
  assert.deepEqual(lectures, ["tout", "delta"]);
});

test("copie d'avant ce champ : relue une fois", async () => {
  (await ouvrir("b")).arret();
  const cle = [...stockage.keys()][0];
  const copie = JSON.parse(stockage.get(cle));
  delete copie.listes[G].retraitVu;
  stockage.set(cle, JSON.stringify(copie));
  base.delete("e-1"); // supprimé par l'ancienne version : aucun signal
  const { suivi, arret } = await ouvrir("b");
  assert.deepEqual(noms(suivi), ["e-2"]);
  arret();
  await ouvrir("b");
  assert.deepEqual(lectures, ["tout", "tout", "delta"]);
});

test("consentement : décision et retrait visibles en direct, sans lecture; aucune décision : « pas encore répondu »", async () => {
  let lus = 0;
  Object.assign(fauxServices, {
    lireEtudiantsDesGroupes: async ([groupe]) => [{ identifiant: "e-1", groupe, uid: "u1" }],
    lireExercicesSuivi: async () => ({ exercices: new Map([["r05", { statut: "parfait" }]]), ids: ["r05"], vu: 1 }),
    lireConsentement: async () => {
      lus += 1;
      throw { code: "permission-denied" };
    },
  });
  const { suivi } = await ouvrir("c");
  const iag = () => suivi.lire()[G].etudiants[0].iag;
  assert.equal(iag(), null);
  for (const decision of [true, false, null]) {
    decisions = [["u1", decision]];
    for (const e of ecoutes) e.index?.();
    await pause();
    assert.equal(iag(), decision);
  }
  assert.equal(lus, 1);
});
