#!/usr/bin/env node
/**
 * Migration vers le format actuel (PLAN-PSEUDONYMES.md). Sans --appliquer : simulation, rien n'est écrit.
 *
 *   - le champ « courriel » devient « identifiant », partout;
 *   - chaque étudiant·e est désigné·e par son pseudonyme « e-<32 hex> » (les alias de test perdent aussi le domaine);
 *     les enseignant·es gardent leur courriel;
 *   - les alias de test « zz-test-… » deviennent « test-… »;
 *   - nom, prénom, N° étudiant et nom GitHub sont chiffrés pour les enseignant·es du groupe;
 *   - les identifiants GitHub deviennent des pseudonymes, les noms de dépôts sont chiffrés, le cache des dépôts est vidé.
 *
 *   node outils/migrer-pseudonymes.mjs              (simulation)
 *   node outils/migrer-pseudonymes.mjs --appliquer
 *
 * Accepte une base jamais migrée, à moitié migrée ou déjà migrée (rien à faire). Avant : sauvegarder la base; créer le
 * secret (firebase functions:secrets:set SECRET_PSEUDONYMES), déployer les fonctions et les règles; chaque enseignant·e
 * qui doit lire les noms a créé sa clé. Variables : SECRET_PSEUDONYMES (la même valeur que le secret), PROJET (défaut :
 * cem-sn1). Identifiants administrateur : gcloud auth application-default login. À lancer hors des heures d'utilisation.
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
const { pseudonyme, pseudonymeGithub, hacheLogin, chiffrerDepot } = require("./pseudonyme.js");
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
    .map(([identifiant]) => ({ identifiant, jwk: cles.get(identifiant).jwk, empreinte: cles.get(identifiant).empreinte }));

/** Identifiant actuel d'une ancienne valeur (courriel, pseudonyme avec domaine, alias de test). */
function nouveau(valeur) {
  if (typeof valeur !== "string" || enseignants.has(valeur)) return valeur;
  const actuel = /^(e-[0-9a-f]{32}|(?:zz-)?test-(\d+|[0-9a-f]{8}))(@cegepmontpetit[.]ca)?$/.exec(valeur);
  if (actuel) return actuel[1].replace(/^zz-/, "");
  if (!valeur.endsWith("@cegepmontpetit.ca")) return valeur;
  // Les anciens alias de test contenaient le nom.
  if (valeur.startsWith("zz-test-")) return `test-${pseudonyme(valeur, secret).slice(2, 10)}`;
  return pseudonyme(valeur, secret);
}

const estObjet = (v) => !!v && Object.getPrototypeOf(v) === Object.prototype;
/** Champ « courriel » → « identifiant », à toute profondeur; les Timestamp et autres types Firestore restent tels quels. */
function renommer(v) {
  if (Array.isArray(v)) return v.map(renommer);
  if (!estObjet(v)) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => (k === "courriel" || k === "identifiant" ? ["identifiant", nouveau(x)] : [k, renommer(x)])));
}
const contient = (v) =>
  Array.isArray(v) ? v.some(contient) : estObjet(v) && Object.entries(v).some(([k, x]) => k === "courriel" || (k === "identifiant" && nouveau(x) !== x) || contient(x));

async function* documents(collection) {
  const refs = await collection.listDocuments();
  for (let i = 0; i < refs.length; i += 300) {
    const snaps = await db.getAll(...refs.slice(i, i + 300));
    for (const s of snaps) {
      if (s.exists) yield s;
      for (const sous of await s.ref.listCollections()) yield* documents(sous);
    }
  }
}

// 1. Tout préparer (et vérifier les clés AVANT d'écrire quoi que ce soit).
const ecritures = [];
const retraits = [];
const sansCle = new Set();
const compte = {};
for (const collection of await db.listCollections()) {
  for await (const snap of documents(collection)) {
    const nom = snap.ref.path.split("/").filter((_, i) => i % 2 === 0).join("/");
    let donnees = snap.data();
    let cible = snap.ref;
    let change = contient(donnees);

    if (nom === "autorisations" && donnees.role === "etudiant") {
      cible = db.doc(`autorisations/${nouveau(snap.id)}`);
      const { nom: patronyme, prenom, loginGithub, ...reste } = donnees;
      if (patronyme || prenom || loginGithub) {
        const dest = destinataires(donnees.groupe);
        if (!dest.length) {
          sansCle.add(donnees.groupe);
          continue;
        }
        const matricule = /^(zz-)?test-/.test(snap.id) || snap.id.startsWith("e-") ? "" : snap.id.split("@")[0];
        if (patronyme || prenom) reste.identite = await chiffrerIdentite({ nom: patronyme ?? "", prenom: prenom ?? "", matricule }, dest);
        if (loginGithub) {
          const login = String(loginGithub).toLowerCase();
          reste.github = { ...(await chiffrerPour({ login }, dest)), h: hacheLogin(login, secret) };
        }
        donnees = reste;
        change = true;
      }
      if (change || cible.id !== snap.id) donnees = { ...donnees, ajouteLe: FieldValue.serverTimestamp() };
    } else if ((nom === "comptesGithub" || nom === "comptesTest") && /^\d+$/.test(snap.id)) {
      const { login, ...reste } = donnees;
      donnees = reste;
      cible = db.doc(`${nom}/${pseudonymeGithub(Number(snap.id), secret)}`);
    } else if (nom === "depots" && (change || /^\d+$/.test(snap.id))) {
      // Cache du relais : effacé, il sera refait au prochain push sous la nouvelle forme.
      retraits.push(snap.ref);
      compte[nom] = (compte[nom] ?? 0) + 1;
      continue;
    } else if (nom === "suiviGroupes") {
      const etudiants = {};
      for (const [uid, e] of Object.entries(donnees.etudiants ?? {})) {
        if (typeof e?.depot !== "string") {
          etudiants[uid] = e;
          continue;
        }
        const { depot, ...reste } = e;
        etudiants[uid] = { ...reste, depotChiffre: chiffrerDepot(depot, secret) };
        change = true;
      }
      donnees = { ...donnees, etudiants };
    }

    const deplace = cible.path !== snap.ref.path;
    if (!change && !deplace) continue;
    ecritures.push({ ref: cible, donnees: renommer(donnees) });
    if (deplace) retraits.push(snap.ref);
    compte[nom] = (compte[nom] ?? 0) + 1;
  }
}
if (sansCle.size) {
  console.error(`Aucun·e enseignant·e avec une clé pour le(s) groupe(s) ${[...sansCle].join(", ")} : crée la clé (Mon espace → Évaluations), puis relance.`);
  process.exit(1);
}

console.table(compte);
if (!appliquer) {
  console.log("Simulation : rien n'est écrit. Ajoute --appliquer.");
  process.exit(0);
}

// 2. Écrire, puis seulement retirer les anciens documents (relançable après une interruption).
async function lancer(operations) {
  const ecrivain = db.bulkWriter();
  operations.forEach((op) => void op(ecrivain));
  await ecrivain.close();
}
await lancer(ecritures.map((e) => (w) => w.set(e.ref, e.donnees)));
await lancer(retraits.map((ref) => (w) => w.delete(ref)));

// 3. Les sessions ouvertes portent encore l'ancienne revendication : tout le monde devra se reconnecter.
let sessions = 0;
if (ecritures.length || retraits.length) {
  let page;
  do {
    const lot = await getAuth().listUsers(1000, page);
    for (const u of lot.users) {
      await getAuth().revokeRefreshTokens(u.uid);
      sessions += 1;
    }
    page = lot.pageToken;
  } while (page);
}
console.log(`Terminé. ${sessions} session(s) fermée(s).`);
