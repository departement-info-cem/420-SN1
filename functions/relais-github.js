/**
 * Relais GitHub : reçoit les « push » des organisations GitHub du cours et les met dans la file « push-recus » (file.js).
 * preparer-correction.js fait la suite : GitHub veut une réponse en 10 secondes, et la file reprend après une panne.
 *
 * Aucun fichier dans les dépôts des étudiants : les push arrivent par le webhook de l'application GitHub
 * « SN1 autocorrecteur » (github-app.js), que chaque enseignant·e installe dans son organisation. Seules les organisations
 * d'organisations.js sont acceptées.
 *
 * Message publié (JSON), sans code ni renseignement lisible sur l'étudiant·e :
 *   { depotId, depotChiffre, installation, sha, commitLe, fichiers: ["R05/r05_cible.py", …] }
 * depotChiffre : nom du dépôt (il contient le nom GitHub de l'étudiant·e), chiffré (pseudonyme.js).
 *
 * Secrets (firebase functions:secrets:set …) :
 *   GITHUB_WEBHOOK_SECRET : secret partagé avec le webhook (signature X-Hub-Signature-256)
 *   SECRET_PSEUDONYMES    : chiffrement du nom des dépôts (pseudonyme.js)
 */
const crypto = require("node:crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { SECRET_PSEUDONYMES, chiffrerDepot } = require("./pseudonyme.js");
const { organisationAcceptee } = require("./organisations.js");
const { RECUS, publier } = require("./file.js");

const GITHUB_WEBHOOK_SECRET = defineSecret("GITHUB_WEBHOOK_SECRET");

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

const relaisGithub = onRequest(
  {
    region: "northamerica-northeast1",
    memory: "256MiB",
    maxInstances: 5,
    timeoutSeconds: 30,
    invoker: "public", // GitHub ne s'authentifie pas auprès de Google : la signature HMAC protège l'entrée.
    secrets: [GITHUB_WEBHOOK_SECRET, SECRET_PSEUDONYMES],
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
      const messageId = await publier(RECUS, {
        depotId: depot.id,
        depotChiffre: chiffrerDepot(depot.full_name),
        installation: p.installation?.id ?? null,
        sha: p.after,
        commitLe: p.head_commit?.timestamp ?? null,
        fichiers,
      });
      logger.info("Push reçu", { livraison, messageId, fichiers: fichiers.length });
      res.status(202).send();
    } catch (erreur) {
      // 500 : la livraison apparaît en échec dans GitHub (Recent Deliveries) et peut être renvoyée.
      logger.error("Relais GitHub en échec", { livraison, erreur: String(erreur) });
      res.status(500).send("erreur");
    }
  },
);

module.exports = { relaisGithub, fichiersExercices, signatureValide };
