#!/usr/bin/env node
/**
 * Migration (une seule fois) vers les pseudonymes et les noms chiffrés (PLAN-PSEUDONYMES.md) : remplace le courriel de
 * chaque étudiant·e par son pseudonyme dans toute la base, et chiffre nom, prénom et N° étudiant pour les
 * enseignant·es de son groupe. Les noms GitHub sont chiffrés de même, les identifiants GitHub pseudonymisés, les noms
 * de dépôts chiffrés par le secret, et le cache des dépôts vidé (le relais le refait). L'identifiant des enseignant·es
 * ne change pas. Sans --appliquer : simulation, rien n'est écrit.
 *
 *   node outils/migrer-pseudonymes.mjs              (simulation)
 *   node outils/migrer-pseudonymes.mjs --appliquer
 *
 * Avant : sauvegarder la base; créer le secret (firebase functions:secrets:set SECRET_PSEUDONYMES), déployer les
 * fonctions; chaque enseignant·e d'un groupe qui doit lire les noms a créé sa clé (Mon espace → Évaluations).
 * Variables : SECRET_PSEUDONYMES (la même valeur que le secret), PROJET (défaut : cem-sn1). Identifiants
 * administrateur : gcloud auth application-default login. Peut être relancé sans danger après une interruption.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chiffrerIdentite } from "../web/src/components/Identites/chiffrement.ts";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(racine, "functions/package.json"));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { pseudonyme, EST_PSEUDONYME, pseudonymeGithub, hacheLogin, chiffrerDepot } = require("./pseudonyme.js");
const { chiffrerPour } = require("./enveloppe.js");

const appliquer = process.argv.includes("--appliquer");
const secret = process.env.SECRET_PSEUDONYMES;
if (!secret || secret.length < 32) {
  console.error("SECRET_PSEUDONYMES absent ou trop court.");
  process.exit(1);
}
initializeApp({ projectId: process.env.PROJET || "cem-sn1" });
const db = getFirestore();

const autorisations = await db.collection("autorisations").get();
const enseignants = new Map(autorisations.docs.filter((d) => d.data().role === "enseignant").map((d) => [d.id, d.data()]));
const cles = new Map((await db.collection("evalCles").get()).docs.map((d) => [d.id, d.data()]));
const destinataires = (groupe) =>
  [...enseignants]
    .filter(([c, e]) => cles.has(c) && (e.groupes ?? []).includes(groupe))
    .map(([courriel]) => ({ courriel, jwk: cles.get(courriel).jwk, empreinte: cles.get(courriel).empreinte }));

/** Nouvel identifiant, ou null s'il n'y a rien à changer. Les anciens alias de test contenaient le nom. */
function nouveau(courriel) {
  if (typeof courriel !== "string" || !courriel.endsWith("@cegepmontpetit.ca") || enseignants.has(courriel) || EST_PSEUDONYME.test(courriel)) return null;
  if (courriel.startsWith("zz-test-")) {
    return /^zz-test-(\d+|[0-9a-f]{8})@/.test(courriel) ? null : `zz-test-${pseudonyme(courriel, secret).slice(2, 10)}@cegepmontpetit.ca`;
  }
  return pseudonyme(courriel, secret);
}

// 1. Préparer les autorisations (et vérifier les clés AVANT d'écrire quoi que ce soit).
const etudiants = [];
const sansCle = new Set();
for (const d of autorisations.docs) {
  const x = d.data();
  if (x.role !== "etudiant") continue;
  const id = nouveau(d.id) ?? d.id;
  const { nom, prenom, loginGithub, ...reste } = x;
  if (nom || prenom || loginGithub) {
    const dest = destinataires(x.groupe);
    if (!dest.length) {
      sansCle.add(x.groupe);
      continue;
    }
    const matricule = d.id.startsWith("zz-test-") ? "" : d.id.split("@")[0];
    if (nom || prenom) reste.identite = await chiffrerIdentite({ nom: nom ?? "", prenom: prenom ?? "", matricule }, dest);
    if (loginGithub) {
      const login = String(loginGithub).toLowerCase();
      reste.github = { ...(await chiffrerPour({ login }, dest)), h: hacheLogin(login, secret) };
    }
  } else if (id === d.id) continue;
  etudiants.push({ ancien: d.id, id, donnees: { ...reste, ajouteLe: FieldValue.serverTimestamp() } });
}
if (sansCle.size) {
  console.error(`Aucun·e enseignant·e avec une clé pour le(s) groupe(s) ${[...sansCle].join(", ")} : crée la clé (Mon espace → Évaluations), puis relance.`);
  process.exit(1);
}

// 2. Documents qui portent le courriel.
const changements = [];
const compte = { autorisations: etudiants.length };
const noter = (nom, ref, donnees) => {
  changements.push({ ref, donnees });
  compte[nom] = (compte[nom] ?? 0) + 1;
};
const examiner = (nom, docs) => {
  for (const d of docs) {
    const courriel = nouveau(d.data().courriel);
    if (courriel) noter(nom, d.ref, { courriel });
  }
};
for (const c of ["profils", "aideMemoires", "progression", "consentements", "journalisation", "retroactions", "evalSoumissions", "evalParticipants", "evalMachines"]) {
  examiner(c, (await db.collection(c).get()).docs);
}
for (const ref of await db.collection("consentements").listDocuments()) examiner("consentements/historique", (await ref.collection("historique").get()).docs);
// comptesGithub et comptesTest : l'identifiant du document (numéro GitHub) devient son pseudonyme, sans le nom d'utilisateur.
const deplacements = [];
for (const c of ["comptesGithub", "comptesTest"]) {
  for (const d of (await db.collection(c).get()).docs) {
    if (!/^\d+$/.test(d.id)) {
      const courriel = nouveau(d.data().courriel);
      if (courriel) noter(c, d.ref, { courriel });
      continue;
    }
    const { login, ...reste } = d.data();
    deplacements.push({ ancien: d.ref, nouveau: db.doc(`${c}/${pseudonymeGithub(Number(d.id), secret)}`), donnees: { ...reste, courriel: nouveau(reste.courriel) ?? reste.courriel } });
    compte[c] = (compte[c] ?? 0) + 1;
  }
}
// Cache du relais, rangé par numéro de dépôt : effacé, il sera refait au prochain push sous la nouvelle forme.
const caches = (await db.collection("depots").get()).docs.filter((d) => /^\d+$/.test(d.id));
if (caches.length) compte.depots = caches.length;
for (const d of (await db.collection("suiviGroupes").get()).docs) {
  const donnees = {};
  for (const [uid, e] of Object.entries(d.data().etudiants ?? {})) {
    if (typeof e?.depot !== "string") continue;
    donnees[`etudiants.${uid}.depotChiffre`] = chiffrerDepot(e.depot, secret);
    donnees[`etudiants.${uid}.depot`] = FieldValue.delete();
  }
  if (Object.keys(donnees).length) noter("suiviGroupes", d.ref, donnees);
}

console.table(compte);
if (!appliquer) {
  console.log("Simulation : rien n'est écrit. Ajoute --appliquer.");
  process.exit(0);
}

// 3. Écrire : nouvelles autorisations, puis le reste, puis le retrait des anciennes (reprise possible à chaque étape).
async function ecrire(operations) {
  const ecrivain = db.bulkWriter();
  operations.forEach((op) => void op(ecrivain));
  await ecrivain.close();
}
await ecrire(etudiants.map((e) => (w) => w.set(db.doc(`autorisations/${e.id}`), e.donnees)));
await ecrire(changements.map((c) => (w) => w.update(c.ref, c.donnees)));
await ecrire(deplacements.map((x) => (w) => w.set(x.nouveau, x.donnees)));
await ecrire([...deplacements.map((x) => x.ancien), ...caches.map((d) => d.ref)].map((ref) => (w) => w.delete(ref)));
await ecrire(etudiants.filter((e) => e.id !== e.ancien).map((e) => (w) => w.delete(db.doc(`autorisations/${e.ancien}`))));

// 4. Les sessions ouvertes portent encore l'ancien courriel : les étudiant·es devront se reconnecter.
let sessions = 0;
let page;
do {
  const lot = await getAuth().listUsers(1000, page);
  for (const u of lot.users) {
    const compteGithub = await db.collection("comptesGithub").where("uid", "==", u.uid).limit(1).get();
    if (!compteGithub.empty && enseignants.has(compteGithub.docs[0].data().courriel)) continue;
    await getAuth().revokeRefreshTokens(u.uid);
    sessions += 1;
  }
  page = lot.pageToken;
} while (page);
console.log(`Terminé. ${sessions} session(s) d'étudiant·es fermée(s).`);
