/**
 * Relais GitHub → Pub/Sub : reçoit les « push » des organisations GitHub du cours et publie un événement dans
 * le sujet Pub/Sub « github-push », lu par les serveurs de correction (requêtes sortantes seulement).
 *
 * Aucun fichier dans les dépôts des étudiants : les push arrivent par le webhook de l'application GitHub
 * « SN1 autocorrecteur » (github-app.js), que chaque enseignant·e installe dans son organisation. Seules les organisations
 * d'organisations.js sont acceptées.
 *
 * Le message est publié pour tout le monde (sans consentement, l'exercice est « Remis », sans vérification). C'est le
 * serveur de correction qui relit consentements/{uid} juste avant d'envoyer du code à Qwen.
 *
 * Fichiers de réponses rNN_….md (ex. r01_expressions.md) : publiés aussi, mais le correcteur les marque seulement
 * « Remis » (ni exécution, ni IAG). Ils ne reçoivent donc pas la marque « reçu » ci-dessous. Les autres .md (README) sont ignorés.
 *
 * Marque « reçu » (« En correction » dès le push) : après la publication, pour chaque étudiant inscrit qui a consenti à
 * la rétroaction IAG, chaque fichier rNN_….py du push reçoit dans progression/{uid}/exercices/{id} :
 *   { rencontre, recuSha, recuLe, recuCommitLe, majLe } (fusion : un statut déjà là est gardé)
 * et l'index du suivi suiviGroupes/{groupe} est mis à jour. Le correcteur retire la marque quand il écrit le résultat,
 * ou quand il ignore le fichier (fichier de départ, hors catalogue) : rien ne reste « En correction ». Le site ignore
 * une marque de plus de 7 jours (durée de conservation des messages Pub/Sub). Un échec ici ne bloque pas la correction.
 *
 * Message publié (JSON) :
 *   { depot, depotChiffre, sha, commitLe, etudiants: [{ uid, courriel, login? }], fichiers: ["r05_cible.py", …] }
 * depotChiffre : la seule forme du nom du dépôt que la base enregistre (pseudonyme.js).
 *   attributs : delivery_id (identifiant de livraison GitHub, pour éliminer les doublons), depot
 * uid et courriel sont null si l'étudiant ne s'est jamais connecté au site (comptesGithub absent).
 *
 * Collections réservées au serveur (aucune règle Firestore : tout client est refusé) :
 *   comptesGithub/{gh-…}  : { uid, courriel, majLe }, écrit à chaque connexion (index.js, avantConnexion)
 *   depots/{d-…}          : { etudiants: [{ githubId: "gh-…", uid, courriel }], majLe }, cache de ce relais
 *
 * Secrets (firebase functions:secrets:set …) :
 *   GITHUB_WEBHOOK_SECRET : secret partagé avec le webhook (signature X-Hub-Signature-256)
 *   GITHUB_APP_CLE        : clé privée de l'application GitHub (github-app.js)
 *   SECRET_PSEUDONYMES    : pseudonymes et chiffrement du nom des dépôts (pseudonyme.js)
 */
const crypto = require("node:crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { SECRET_PSEUDONYMES, pseudonymeGithub, pseudonymeDepot, chiffrerDepot } = require("./pseudonyme.js");
const { GITHUB_APP_CLE, jetonDepot } = require("./github-app.js");
const { organisationAcceptee } = require("./organisations.js");

const GITHUB_WEBHOOK_SECRET = defineSecret("GITHUB_WEBHOOK_SECRET");
const SUJET = "github-push";

// Chargés au premier appel seulement (inutiles pendant l'analyse du déploiement).
let services = null;
function charger() {
  if (!services) {
    const { getApps, initializeApp } = require("firebase-admin/app");
    const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
    const { PubSub } = require("@google-cloud/pubsub");
    const app = getApps()[0] ?? initializeApp();
    services = { db: getFirestore(app), FieldValue, Timestamp, pubsub: new PubSub() };
  }
  return services;
}

/** Signature HMAC SHA-256 du corps brut, comparée en temps constant. */
function signatureValide(corps, entete, secret) {
  if (typeof entete !== "string" || !entete.startsWith("sha256=")) return false;
  const attendue = Buffer.from("sha256=" + crypto.createHmac("sha256", secret).update(corps).digest("hex"));
  const recue = Buffer.from(entete);
  return recue.length === attendue.length && crypto.timingSafeEqual(recue, attendue);
}

/** Fichier d'un exercice : tout .py, ou un fichier de réponses « r01_expressions.md » (pas les README). */
function estFichierExercice(chemin) {
  return chemin.endsWith(".py") || /^r\d{2}_[a-z0-9_]{1,76}\.md$/i.test(chemin.split("/").pop());
}

/**
 * Fichiers d'exercices ajoutés ou modifiés par le push (tous commits confondus, dans l'ordre), sans ceux supprimés ensuite.
 * Exporté pour les tests.
 */
function fichiersExercices(commits) {
  const fichiers = new Set();
  for (const c of commits ?? []) {
    for (const f of [...(c.added ?? []), ...(c.modified ?? [])]) {
      if (typeof f === "string" && estFichierExercice(f)) fichiers.add(f);
    }
    for (const f of c.removed ?? []) fichiers.delete(f);
  }
  return [...fichiers];
}

/** Collaborateurs directs du dépôt (GitHub Classroom y ajoute l'étudiant; les enseignants ont accès par l'organisation). */
async function collaborateurs(fullName, idInstallation) {
  const jeton = await jetonDepot(fullName, idInstallation);
  if (!jeton) throw new Error("application GitHub non installée dans cette organisation");
  const reponse = await fetch(`https://api.github.com/repos/${fullName}/collaborators?affiliation=direct&per_page=100`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${jeton}`,
      "User-Agent": "sn1-relais-github",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!reponse.ok) throw new Error(`GitHub collaborators : HTTP ${reponse.status}`);
  return (await reponse.json()).filter((c) => c.type !== "Bot");
}

/** Étudiants du dépôt, avec leur uid et leur courriel du Cégep (cache depots/{id} une fois tous connus). */
async function etudiantsDuDepot(depot, idInstallation) {
  const { db, FieldValue } = charger();
  const ref = db.doc(`depots/${pseudonymeDepot(depot.id)}`);
  const cache = await ref.get();
  if (cache.exists) return cache.data().etudiants;

  const etudiants = [];
  for (const c of await collaborateurs(depot.full_name, idInstallation)) {
    const githubId = pseudonymeGithub(c.id);
    const compte = await db.doc(`comptesGithub/${githubId}`).get();
    etudiants.push({
      githubId,
      login: c.login,
      uid: compte.exists ? compte.data().uid : null,
      identifiant: compte.exists ? compte.data().identifiant : null,
    });
  }
  // Pas de cache tant qu'un étudiant ne s'est jamais connecté : on réessaiera au prochain push.
  if (etudiants.length > 0 && etudiants.every((e) => e.uid)) {
    // Le nom d'utilisateur ne sert qu'au message (journal du correcteur) : il n'est pas enregistré.
    const sansLogin = etudiants.map(({ githubId, uid, identifiant }) => ({ githubId, uid, identifiant }));
    await ref.set({ etudiants: sansLogin, majLe: FieldValue.serverTimestamp() });
  }
  return etudiants;
}

/** « R02/r02_vitesse_impact.py » → { id: "r02_vitesse_impact", rencontre: 2 }; null pour un autre fichier (.md compris). Exporté pour les tests. */
function exerciceDuFichier(chemin) {
  const nom = String(chemin).split("/").pop().toLowerCase();
  const m = /^r(\d{2})_[a-z0-9_]{1,76}\.py$/.exec(nom);
  return m ? { id: nom.slice(0, -3), rencontre: Number(m[1]) } : null;
}

/** Marque « reçu » (voir l'en-tête) : best-effort, journalisée en cas d'échec. */
async function marquerRecus(message) {
  const { db, FieldValue, Timestamp } = charger();
  const exercices = [...new Map(message.fichiers.map(exerciceDuFichier).filter(Boolean).map((e) => [e.id, e])).values()];
  if (exercices.length === 0) return 0;
  const commitLe = message.commitLe && !Number.isNaN(Date.parse(message.commitLe)) ? Timestamp.fromDate(new Date(message.commitLe)) : null;
  let marques = 0;
  for (const e of message.etudiants) {
    if (!e.uid || !e.identifiant) continue;
    const [consentement, autorisation, fiche] = await Promise.all([
      db.doc(`consentements/${e.uid}`).get(),
      db.doc(`autorisations/${e.identifiant}`).get(),
      db.doc(`progression/${e.uid}`).get(),
    ]);
    if (consentement.data()?.retroactionIag !== true) continue;
    const groupe = autorisation.data()?.groupe;
    if (autorisation.data()?.role !== "etudiant" || typeof groupe !== "string") continue;
    const lot = db.batch();
    // La fiche (courriel) permet aux enseignants du groupe de lire les exercices (firestore.rules, enseigneA).
    if (!fiche.exists) lot.set(fiche.ref, { identifiant: e.identifiant, majLe: FieldValue.serverTimestamp() });
    for (const x of exercices) {
      lot.set(
        db.doc(`progression/${e.uid}/exercices/${x.id}`),
        { rencontre: x.rencontre, recuSha: message.sha, recuLe: FieldValue.serverTimestamp(), recuCommitLe: commitLe, majLe: FieldValue.serverTimestamp() },
        { merge: true },
      );
    }
    await lot.commit();
    await db.doc(`suiviGroupes/${groupe}`).set(
      { etudiants: { [e.uid]: { majLe: FieldValue.serverTimestamp(), depotChiffre: message.depotChiffre } }, majLe: FieldValue.serverTimestamp() },
      { merge: true },
    );
    marques += exercices.length;
  }
  return marques;
}

async function publier(message, attributs) {
  const { pubsub } = charger();
  const donnees = Buffer.from(JSON.stringify(message));
  try {
    return await pubsub.topic(SUJET).publishMessage({ data: donnees, attributes: attributs });
  } catch (erreur) {
    if (erreur?.code !== 5) throw erreur; // 5 = NOT_FOUND : sujet pas encore créé
    await pubsub.createTopic(SUJET).catch((e) => {
      if (e?.code !== 6) throw e; // 6 = ALREADY_EXISTS (créé entre-temps par une autre instance)
    });
    return pubsub.topic(SUJET).publishMessage({ data: donnees, attributes: attributs });
  }
}

const relaisGithub = onRequest(
  {
    region: "northamerica-northeast1",
    memory: "256MiB",
    maxInstances: 5,
    timeoutSeconds: 30,
    invoker: "public", // GitHub ne s'authentifie pas auprès de Google : la signature HMAC protège l'entrée.
    secrets: [GITHUB_WEBHOOK_SECRET, GITHUB_APP_CLE, SECRET_PSEUDONYMES],
  },
  async (req, res) => {
    if (req.method !== "POST") return void res.status(405).send("POST seulement");
    if (!signatureValide(req.rawBody, req.get("X-Hub-Signature-256"), GITHUB_WEBHOOK_SECRET.value())) {
      return void res.status(401).send("signature invalide");
    }

    const evenement = req.get("X-GitHub-Event");
    const livraison = req.get("X-GitHub-Delivery") ?? "";
    if (evenement === "ping") return void res.status(200).send("pong");
    if (evenement !== "push") return void res.status(204).send();

    const p = req.body;
    const depot = p.repository;
    // N'importe qui peut installer l'application (elle est publique) : seules les organisations du cours sont acceptées.
    if (!organisationAcceptee(depot?.owner?.login)) {
      logger.warn("Push ignoré : organisation absente d'organisations.js", { livraison });
      return void res.status(204).send();
    }
    // Seulement la branche par défaut; une branche supprimée (deleted) ou un push de bot ne donne rien à corriger.
    if (p.deleted || p.sender?.type === "Bot" || p.ref !== `refs/heads/${depot?.default_branch}`) {
      return void res.status(204).send();
    }
    const fichiers = fichiersExercices(p.commits);
    if (fichiers.length === 0) return void res.status(204).send();

    try {
      // Journaux : jamais le nom du dépôt (il contient le nom GitHub de l'étudiant). « livraison » suffit pour retrouver
      // le push dans GitHub (Settings → Webhooks → Recent Deliveries).
      const message = {
        depot: depot.full_name,
        depotChiffre: chiffrerDepot(depot.full_name),
        sha: p.after,
        commitLe: p.head_commit?.timestamp ?? null,
        etudiants: await etudiantsDuDepot(depot, p.installation?.id),
        fichiers,
      };
      const id = await publier(message, { delivery_id: livraison, depot: depot.full_name });
      // « En correction » dès le push (après la publication : sans message, rien ne viendrait retirer la marque).
      let marques = 0;
      try {
        marques = await marquerRecus(message);
      } catch (erreur) {
        logger.warn("Marque « reçu » non écrite", { livraison, erreur: String(erreur) });
      }
      logger.info("Push publié", { livraison, messageId: id, fichiers: fichiers.length, marques });
      res.status(202).send();
    } catch (erreur) {
      // 500 : la livraison apparaît en échec dans GitHub (Recent Deliveries) et peut être renvoyée.
      logger.error("Relais GitHub en échec", { livraison, erreur: String(erreur) });
      res.status(500).send("erreur");
    }
  },
);

module.exports = { relaisGithub, fichiersExercices, signatureValide, exerciceDuFichier, publier };
