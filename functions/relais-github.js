/**
 * Relais GitHub → Pub/Sub : reçoit le webhook « push » de l'organisation GitHub du cours et publie un événement dans
 * le sujet Pub/Sub « github-push », lu par les serveurs de correction (requêtes sortantes seulement).
 *
 * Aucun fichier dans les dépôts des étudiants : le webhook est configuré sur l'organisation (Settings → Webhooks,
 * événement « Pushes » seulement, content type application/json, secret = GITHUB_WEBHOOK_SECRET).
 *
 * Le consentement IAG n'est PAS vérifié ici : le statut d'un exercice vient des tests et doit être calculé pour tout
 * le monde (page de consentement : « les statuts […] s'affichent dans tous les cas »). C'est le serveur de correction
 * qui relit consentements/{uid} juste avant d'envoyer du code à Qwen.
 *
 * Message publié (JSON) :
 *   { depot, sha, commitLe, etudiants: [{ githubId, login, uid, courriel }], fichiers: ["r05_cible.py", …] }
 *   attributs : delivery_id (identifiant de livraison GitHub, pour éliminer les doublons), depot
 * uid et courriel sont null si l'étudiant ne s'est jamais connecté au site (comptesGithub absent).
 *
 * Collections réservées au serveur (aucune règle Firestore : tout client est refusé) :
 *   comptesGithub/{githubId} : { uid, courriel, login, majLe }, écrit à chaque connexion (index.js, avantConnexion)
 *   depots/{repositoryId}    : { full_name, etudiants: [{ githubId, login, uid, courriel }], majLe }, cache de ce relais
 *
 * Secrets (firebase functions:secrets:set …) :
 *   GITHUB_WEBHOOK_SECRET : secret partagé avec le webhook (signature X-Hub-Signature-256)
 *   GITHUB_TOKEN          : fine-grained token, organisation du cours, tous les dépôts, Metadata en lecture seule
 */
const crypto = require("node:crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

const GITHUB_WEBHOOK_SECRET = defineSecret("GITHUB_WEBHOOK_SECRET");
const GITHUB_TOKEN = defineSecret("GITHUB_TOKEN");
const SUJET = "github-push";

// Chargés au premier appel seulement (inutiles pendant l'analyse du déploiement).
let services = null;
function charger() {
  if (!services) {
    const { getApps, initializeApp } = require("firebase-admin/app");
    const { getFirestore, FieldValue } = require("firebase-admin/firestore");
    const { PubSub } = require("@google-cloud/pubsub");
    const app = getApps()[0] ?? initializeApp();
    services = { db: getFirestore(app), FieldValue, pubsub: new PubSub() };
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

/**
 * Fichiers .py ajoutés ou modifiés par le push (tous commits confondus, dans l'ordre), sans ceux supprimés ensuite.
 * Exporté pour les tests.
 */
function fichiersPython(commits) {
  const fichiers = new Set();
  for (const c of commits ?? []) {
    for (const f of [...(c.added ?? []), ...(c.modified ?? [])]) {
      if (typeof f === "string" && f.endsWith(".py")) fichiers.add(f);
    }
    for (const f of c.removed ?? []) fichiers.delete(f);
  }
  return [...fichiers];
}

/** Collaborateurs directs du dépôt (GitHub Classroom y ajoute l'étudiant; les enseignants ont accès par l'organisation). */
async function collaborateurs(fullName) {
  const reponse = await fetch(`https://api.github.com/repos/${fullName}/collaborators?affiliation=direct&per_page=100`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${GITHUB_TOKEN.value()}`,
      "User-Agent": "sn1-relais-github",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!reponse.ok) throw new Error(`GitHub collaborators ${fullName} : HTTP ${reponse.status}`);
  return (await reponse.json()).filter((c) => c.type !== "Bot");
}

/** Étudiants du dépôt, avec leur uid et leur courriel du Cégep (cache depots/{id} une fois tous connus). */
async function etudiantsDuDepot(depot) {
  const { db, FieldValue } = charger();
  const ref = db.doc(`depots/${depot.id}`);
  const cache = await ref.get();
  if (cache.exists) return cache.data().etudiants;

  const etudiants = [];
  for (const c of await collaborateurs(depot.full_name)) {
    const compte = await db.doc(`comptesGithub/${c.id}`).get();
    etudiants.push({
      githubId: c.id,
      login: c.login,
      uid: compte.exists ? compte.data().uid : null,
      courriel: compte.exists ? compte.data().courriel : null,
    });
  }
  // Pas de cache tant qu'un étudiant ne s'est jamais connecté : on réessaiera au prochain push.
  if (etudiants.length > 0 && etudiants.every((e) => e.uid)) {
    await ref.set({ full_name: depot.full_name, etudiants, majLe: FieldValue.serverTimestamp() });
  }
  return etudiants;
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
    secrets: [GITHUB_WEBHOOK_SECRET, GITHUB_TOKEN],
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
    // Seulement la branche par défaut; une branche supprimée (deleted) ou un push de bot ne donne rien à corriger.
    if (p.deleted || p.sender?.type === "Bot" || p.ref !== `refs/heads/${depot?.default_branch}`) {
      return void res.status(204).send();
    }
    const fichiers = fichiersPython(p.commits);
    if (fichiers.length === 0) return void res.status(204).send();

    try {
      const message = {
        depot: depot.full_name,
        sha: p.after,
        commitLe: p.head_commit?.timestamp ?? null,
        etudiants: await etudiantsDuDepot(depot),
        fichiers,
      };
      const id = await publier(message, { delivery_id: livraison, depot: depot.full_name });
      logger.info("Push publié", { depot: depot.full_name, livraison, messageId: id, fichiers: fichiers.length });
      res.status(202).send();
    } catch (erreur) {
      // 500 : la livraison apparaît en échec dans GitHub (Recent Deliveries) et peut être renvoyée.
      logger.error("Relais GitHub en échec", { depot: depot?.full_name, livraison, erreur: String(erreur) });
      res.status(500).send("erreur");
    }
  },
);

module.exports = { relaisGithub, fichiersPython, signatureValide };
