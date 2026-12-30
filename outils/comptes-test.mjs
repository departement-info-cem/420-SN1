#!/usr/bin/env node
/**
 * Comptes de TEST : des comptes GitHub sans adresse du Cégep (ex. Gmail) qui se connectent au site comme étudiants.
 *
 *   node outils/comptes-test.mjs                     crée ou met à jour les comptes de outils/comptes-test.csv
 *   node outils/comptes-test.mjs --simuler           affiche ce qui serait fait, sans rien écrire
 *   node outils/comptes-test.mjs --lister            liste les comptes de test enregistrés dans Firestore
 *   node outils/comptes-test.mjs --retirer           supprime TOUS les comptes de test et toutes leurs données
 *   node outils/comptes-test.mjs --retirer <login>   supprime un seul compte de test (login GitHub)
 *   (--fichier <chemin> : autre fichier CSV que outils/comptes-test.csv)
 *
 * Fichier CSV (une ligne par compte, « # » pour un commentaire; voir comptes-test.exemple.csv) :
 *   login,alias,groupe
 *   mon-compte-test1,test-01,1090
 *
 * Pour chaque compte : l'identifiant NUMÉRIQUE GitHub est trouvé avec l'API publique de GitHub, puis
 *   - comptesTest/{idGitHub} = { courriel: "test-01@cegepmontpetit.ca", login }  (lu par functions/index.js);
 *   - autorisations/test-01@cegepmontpetit.ca = { role: "etudiant", groupe, ajouteLe }.
 * La fonction de blocage donne alors cet alias comme courriel à la session : le site, les règles, le relais GitHub et
 * le correcteur traitent le compte comme un étudiant ordinaire du groupe. Changer le groupe dans le CSV puis relancer
 * le script déplace le compte (l'ancien index du suivi est nettoyé).
 *
 * --retirer supprime l'alias, l'autorisation, le compte Firebase Auth et les données du compte : profil, progression
 * (questionnaires, traces, tentatives, exercices, brouillons), consentement, aide-mémoire, journal, rétroactions,
 * comptesGithub, entrées des index suiviGroupes et du cache depots. Les dépôts GitHub ne sont pas touchés.
 *
 * Identifiants administrateur (comme outils/semer-exercices-demo.cjs) : gcloud auth application-default login
 * (ou GOOGLE_APPLICATION_CREDENTIALS vers une clé de compte de service, jamais dans le dépôt).
 */
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, "..");
const DOMAINE = "@cegepmontpetit.ca";
const PREFIXE = "test-"; // garder synchronisé avec functions/index.js (PREFIXE_TEST)

const args = process.argv.slice(2);
const simuler = args.includes("--simuler");
const lister = args.includes("--lister");
const iRetirer = args.indexOf("--retirer");
const retirer = iRetirer >= 0;
const loginARetirer = retirer && args[iRetirer + 1] && !args[iRetirer + 1].startsWith("--") ? args[iRetirer + 1].toLowerCase() : null;
const iFichier = args.indexOf("--fichier");
const fichier = iFichier >= 0 ? args[iFichier + 1] : join(ici, "comptes-test.csv");

// firebase-admin 14 (API modulaire), installé dans functions/.
const require = createRequire(import.meta.url);
const modules = join(racine, "functions/node_modules/firebase-admin/lib");
const { initializeApp } = require(join(modules, "app/index.js"));
const { getFirestore, FieldValue, FieldPath } = require(join(modules, "firestore/index.js"));
const { getAuth } = require(join(modules, "auth/index.js"));
initializeApp({ projectId: "cem-sn1" });
const db = getFirestore();

// ── Lecture du CSV ──

function lireCsv() {
  if (!existsSync(fichier)) {
    console.error(`Fichier introuvable : ${fichier}\nCopie outils/comptes-test.exemple.csv vers outils/comptes-test.csv et remplis-le.`);
    process.exit(1);
  }
  const comptes = [];
  const erreurs = [];
  readFileSync(fichier, "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .forEach((ligne, i) => {
      const t = ligne.trim();
      if (!t || t.startsWith("#")) return;
      const [login, alias, groupe] = t.split(/[,;]/).map((c) => c?.trim() ?? "");
      if (login.toLowerCase() === "login") return; // en-tête
      const nom = alias.toLowerCase().replace(new RegExp(`${DOMAINE.replace(".", "\\.")}$`), "");
      if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(login)) erreurs.push(`ligne ${i + 1} : login GitHub invalide « ${login} »`);
      else if (!nom.startsWith(PREFIXE) || !/^[a-z0-9._-]+$/.test(nom)) erreurs.push(`ligne ${i + 1} : l'alias doit commencer par « ${PREFIXE} » (ex. ${PREFIXE}01)`);
      else if (!/^[A-Za-z0-9_-]{1,10}$/.test(groupe)) erreurs.push(`ligne ${i + 1} : groupe invalide « ${groupe} »`);
      else comptes.push({ login: login.toLowerCase(), courriel: `${nom}${DOMAINE}`, groupe });
    });
  const doublons = (cle) => comptes.map((c) => c[cle]).filter((v, i, t) => t.indexOf(v) !== i);
  for (const d of doublons("login")) erreurs.push(`login en double : ${d}`);
  for (const d of doublons("courriel")) erreurs.push(`alias en double : ${d}`);
  if (erreurs.length) {
    console.error(`Erreurs dans ${fichier} :\n  - ${erreurs.join("\n  - ")}`);
    process.exit(1);
  }
  return comptes;
}

/** Identifiant numérique d'un compte GitHub (API publique, 60 requêtes par heure sans jeton). */
async function idGithub(login) {
  const r = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "sn1-comptes-test", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (r.status === 404) throw new Error(`compte GitHub « ${login} » introuvable`);
  if (!r.ok) throw new Error(`GitHub ${r.status} pour « ${login} » (limite de requêtes? réessaie dans une heure)`);
  const id = (await r.json()).id;
  if (typeof id !== "number") throw new Error(`réponse inattendue de GitHub pour « ${login} »`);
  return id;
}

// ── Création / mise à jour ──

async function uidDe(idGh) {
  const snap = await db.doc(`comptesGithub/${idGh}`).get();
  return snap.exists ? snap.data().uid ?? null : null;
}

/** Retire l'uid des index suiviGroupes (tous, sauf `garder`). */
async function nettoyerIndex(uid, garder = null) {
  const snap = await db.collection("suiviGroupes").get();
  for (const d of snap.docs) {
    if (d.id === garder) continue;
    for (const champ of ["etudiants", "consentements"]) {
      if (!d.data()[champ]?.[uid]) continue;
      if (simuler) console.log(`    (simulé) retrait de l'index suiviGroupes/${d.id} (${champ})`);
      else await d.ref.update(new FieldPath(champ, uid), FieldValue.delete());
    }
  }
}

async function synchroniser() {
  const comptes = lireCsv();
  console.log(`${comptes.length} compte(s) dans ${fichier}${simuler ? " (simulation : rien n'est écrit)" : ""}\n`);
  for (const c of comptes) {
    let id;
    try {
      id = await idGithub(c.login);
    } catch (e) {
      console.error(`✗ ${c.login} : ${e.message}`);
      process.exitCode = 1;
      continue;
    }
    // Un alias ne doit appartenir qu'à un seul compte GitHub.
    const autre = await db.collection("comptesTest").where("courriel", "==", c.courriel).get();
    const conflit = autre.docs.find((d) => d.id !== String(id));
    if (conflit) {
      console.error(`✗ ${c.login} : l'alias ${c.courriel} appartient déjà au compte GitHub ${conflit.data().login ?? conflit.id}`);
      process.exitCode = 1;
      continue;
    }
    const ancien = (await db.doc(`comptesTest/${id}`).get()).data();
    if (ancien && ancien.courriel !== c.courriel) {
      console.error(`✗ ${c.login} : déjà enregistré sous ${ancien.courriel}. Retire-le d'abord (--retirer ${c.login}) pour changer d'alias.`);
      process.exitCode = 1;
      continue;
    }
    const autorisation = (await db.doc(`autorisations/${c.courriel}`).get()).data();
    console.log(`✓ ${c.login} (GitHub ${id}) → ${c.courriel}, groupe ${c.groupe}${autorisation && autorisation.groupe !== c.groupe ? ` (était ${autorisation.groupe})` : ""}`);
    if (simuler) continue;
    await db.doc(`comptesTest/${id}`).set({ courriel: c.courriel, login: c.login, majLe: FieldValue.serverTimestamp() });
    if (!autorisation || autorisation.groupe !== c.groupe || autorisation.role !== "etudiant") {
      await db.doc(`autorisations/${c.courriel}`).set({ role: "etudiant", groupe: c.groupe, ajouteLe: FieldValue.serverTimestamp() });
    }
    const uid = await uidDe(id);
    if (uid && autorisation && autorisation.groupe !== c.groupe) await nettoyerIndex(uid, c.groupe);
  }
  console.log("\nConnexion : sur le site, « Se connecter avec GitHub » avec ce compte (fenêtre privée ou autre profil du navigateur).");
}

// ── Liste ──

async function listerComptes() {
  const snap = await db.collection("comptesTest").get();
  if (snap.empty) return console.log("Aucun compte de test.");
  for (const d of snap.docs.sort((a, b) => a.data().courriel.localeCompare(b.data().courriel))) {
    const { courriel, login } = d.data();
    const autorisation = (await db.doc(`autorisations/${courriel}`).get()).data();
    const uid = await uidDe(d.id);
    console.log(`${courriel}  ${login ?? "?"} (GitHub ${d.id})  groupe ${autorisation?.groupe ?? "— (pas d'autorisation)"}  ${uid ? "déjà connecté" : "jamais connecté"}`);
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

async function retirerCompte(idGh, courriel, login) {
  console.log(`- ${courriel} (${login ?? "?"}, GitHub ${idGh})`);
  const uid = await uidDe(idGh);
  if (uid) {
    await supprimerDoc(`progression/${uid}`, true);
    await supprimerDoc(`profils/${uid}`);
    await supprimerDoc(`consentements/${uid}`);
    await supprimerDoc(`aideMemoires/${uid}`);
    await nettoyerIndex(uid);
    try {
      if (simuler) console.log(`    (simulé) suppression du compte Firebase Auth ${uid}`);
      else await getAuth().deleteUser(uid);
    } catch (e) {
      if (e.code !== "auth/user-not-found") throw e;
    }
  }
  await supprimerRequete(db.collection("journalisation").where("courriel", "==", courriel), "événement");
  await supprimerRequete(db.collection("retroactions").where("courriel", "==", courriel), "rétroaction");
  // Cache du relais GitHub : les dépôts de ce compte seront relus (sans lui) au prochain push.
  const depots = await db.collection("depots").get();
  for (const d of depots.docs) {
    if ((d.data().etudiants ?? []).some((e) => String(e.githubId) === String(idGh))) await supprimerDoc(d.ref.path);
  }
  await supprimerDoc(`comptesGithub/${idGh}`);
  await supprimerDoc(`autorisations/${courriel}`);
  if (uid) await nettoyerIndex(uid); // de nouveau : consentementSuivi (functions/enseignants.js) a pu y réécrire
  await supprimerDoc(`comptesTest/${idGh}`);
}

async function retirerComptes() {
  const snap = await db.collection("comptesTest").get();
  const cibles = snap.docs.filter((d) => !loginARetirer || d.data().login === loginARetirer);
  if (cibles.length === 0) return console.log(loginARetirer ? `Aucun compte de test pour « ${loginARetirer} ».` : "Aucun compte de test.");
  console.log(`${cibles.length} compte(s) de test à retirer${simuler ? " (simulation : rien n'est supprimé)" : ""} :`);
  for (const d of cibles) {
    const { courriel, login } = d.data();
    if (typeof courriel !== "string" || !courriel.startsWith(PREFIXE)) {
      console.error(`  ✗ comptesTest/${d.id} ignoré : alias inattendu « ${courriel} » (seuls les alias ${PREFIXE}… sont supprimés)`);
      continue;
    }
    await retirerCompte(d.id, courriel, login);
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

const action = lister ? listerComptes : retirer ? retirerComptes : synchroniser;
action().catch(echec);
