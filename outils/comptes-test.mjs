#!/usr/bin/env node
/**
 * Comptes de TEST (faux étudiants) : liste et retrait en ligne de commande. On les CRÉE dans le site (page Étudiant·es,
 * fonction creerCompteTest) : l'identifiant GitHub y est remplacé par un pseudonyme, que ce script ne peut pas calculer.
 *
 *   node outils/comptes-test.mjs --lister             liste les comptes de test enregistrés dans Firestore
 *   node outils/comptes-test.mjs --retirer            supprime TOUS les comptes de test et toutes leurs données
 *   node outils/comptes-test.mjs --retirer test-…     supprime un seul compte de test
 *   (--simuler : affiche ce qui serait supprimé, sans rien supprimer)
 *
 * --retirer supprime les mêmes données que la fonction supprimerEtudiant (effacerEtudiant, functions/enseignants.js, à
 * garder synchronisés). Les dépôts GitHub ne sont pas touchés.
 *
 * Identifiants administrateur (comme outils/semer-exercices-demo.cjs) : gcloud auth application-default login
 * (ou GOOGLE_APPLICATION_CREDENTIALS vers une clé de compte de service, jamais dans le dépôt).
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, "..");
const PREFIXE = "test-"; // garder synchronisé avec functions/index.js (PREFIXE_TEST)

const args = process.argv.slice(2);
const simuler = args.includes("--simuler");
const lister = args.includes("--lister");
const iRetirer = args.indexOf("--retirer");
const retirer = iRetirer >= 0;
const aRetirer = retirer && args[iRetirer + 1] && !args[iRetirer + 1].startsWith("--") ? args[iRetirer + 1].toLowerCase() : null;

// firebase-admin 14 (API modulaire), installé dans functions/.
const require = createRequire(import.meta.url);
const modules = join(racine, "functions/node_modules/firebase-admin/lib");
const { initializeApp } = require(join(modules, "app/index.js"));
const { getFirestore, FieldValue, FieldPath } = require(join(modules, "firestore/index.js"));
const { getAuth } = require(join(modules, "auth/index.js"));
initializeApp({ projectId: "cem-sn1" });
const db = getFirestore();

async function uidDe(idGh) {
  const snap = await db.doc(`comptesGithub/${idGh}`).get();
  return snap.exists ? snap.data().uid ?? null : null;
}

/** Retire l'uid de tous les index suiviGroupes. */
async function nettoyerIndex(uid) {
  const snap = await db.collection("suiviGroupes").get();
  for (const d of snap.docs) {
    for (const champ of ["etudiants", "consentements"]) {
      if (!d.data()[champ]?.[uid]) continue;
      if (simuler) console.log(`    (simulé) retrait de l'index suiviGroupes/${d.id} (${champ})`);
      else await d.ref.update(new FieldPath(champ, uid), FieldValue.delete());
    }
  }
}

// ── Liste ──

async function listerComptes() {
  const snap = await db.collection("comptesTest").get();
  if (snap.empty) return console.log("Aucun compte de test.");
  for (const d of snap.docs.sort((a, b) => String(a.data().identifiant).localeCompare(String(b.data().identifiant)))) {
    const { identifiant } = d.data();
    const autorisation = identifiant ? (await db.doc(`autorisations/${identifiant}`).get()).data() : null;
    console.log(`${identifiant ?? `comptesTest/${d.id} (sans identifiant)`}  groupe ${autorisation?.groupe ?? "— (pas d'autorisation)"}  ${(await uidDe(d.id)) ? "déjà connecté" : "jamais connecté"}`);
  }
}

// ── Retrait ──

async function supprimerRequete(requete, quoi) {
  const snap = await requete.get();
  for (const d of snap.docs) {
    if (simuler) console.log(`    (simulé) suppression ${quoi} ${d.ref.path}`);
    else await d.ref.delete();
  }
}

async function supprimerDoc(chemin, recursif = false) {
  const ref = db.doc(chemin);
  if (!(await ref.get()).exists && !recursif) return;
  if (simuler) return console.log(`    (simulé) suppression ${chemin}${recursif ? " (et sous-collections)" : ""}`);
  if (recursif) await db.recursiveDelete(ref);
  else await ref.delete();
}

async function retirerCompte(idGh, identifiant) {
  console.log(`- ${identifiant}`);
  const uid = await uidDe(idGh);
  if (uid) {
    await supprimerDoc(`progression/${uid}`, true);
    await supprimerDoc(`profils/${uid}`);
    await supprimerDoc(`consentements/${uid}`, true);
    await supprimerDoc(`aideMemoires/${uid}`);
    await supprimerDoc(`notesAideMemoire/${uid}`);
    await nettoyerIndex(uid);
    try {
      if (simuler) console.log(`    (simulé) suppression du compte Firebase Auth ${uid}`);
      else await getAuth().deleteUser(uid);
    } catch (e) {
      if (e.code !== "auth/user-not-found") throw e;
    }
  }
  for (const collection of ["journalisation", "retroactions", "evalSoumissions", "evalParticipants", "evalMachines"]) {
    await supprimerRequete(db.collection(collection).where("identifiant", "==", identifiant), "document");
  }
  if (uid) await supprimerRequete(db.collection("retroactions").where("uid", "==", uid), "document");
  // Cache du relais GitHub : les dépôts de ce compte seront relus (sans lui) au prochain push.
  const depots = await db.collection("depots").get();
  for (const d of depots.docs) {
    if ((d.data().etudiants ?? []).some((e) => e.identifiant === identifiant || String(e.githubId) === idGh)) await supprimerDoc(d.ref.path);
  }
  await supprimerDoc(`comptesGithub/${idGh}`);
  await supprimerDoc(`autorisations/${identifiant}`);
  if (uid) await nettoyerIndex(uid); // de nouveau : consentementSuivi (functions/enseignants.js) a pu y réécrire
  await supprimerDoc(`comptesTest/${idGh}`);
}

async function retirerComptes() {
  const snap = await db.collection("comptesTest").get();
  const cibles = snap.docs.filter((d) => !aRetirer || d.data().identifiant === aRetirer);
  if (cibles.length === 0) return console.log(aRetirer ? `Aucun compte de test « ${aRetirer} ».` : "Aucun compte de test.");
  console.log(`${cibles.length} compte(s) de test à retirer${simuler ? " (simulation : rien n'est supprimé)" : ""} :`);
  for (const d of cibles) {
    const { identifiant } = d.data();
    if (typeof identifiant !== "string" || !identifiant.startsWith(PREFIXE)) {
      console.error(`  ✗ comptesTest/${d.id} ignoré : alias inattendu « ${identifiant} » (seuls les alias ${PREFIXE}… sont supprimés)`);
      continue;
    }
    await retirerCompte(d.id, identifiant);
  }
  console.log(simuler ? "\nSimulation terminée." : "\nTerminé.");
}

function echec(e) {
  if (/Could not load the default credentials|credential/i.test(String(e?.message))) {
    console.error("Identifiants administrateur manquants. Lance une fois :  gcloud auth application-default login");
  } else {
    console.error(e?.message ?? e);
  }
  process.exit(1);
}
// Le SDK lève l'erreur d'identifiants hors de la promesse : on l'attrape aussi ici.
process.on("uncaughtException", echec);
process.on("unhandledRejection", echec);

if (lister) listerComptes().catch(echec);
else if (retirer) retirerComptes().catch(echec);
else {
  console.error("Usage : --lister, ou --retirer [test-…] [--simuler]. Les comptes de test se créent dans le site (page Étudiant·es).");
  process.exitCode = 1;
}
