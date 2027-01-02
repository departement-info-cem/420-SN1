/**
 * Prépare la correction d'un push (relais-github.js) ou d'une relance (enseignants.js), lus dans la file « push-recus ».
 *
 * Pour chaque fichier, le code est lu au commit exact (depots.js); vide ou identique au fichier de départ : ignoré.
 *   - Sans consentement à l'IAG, ou fichier de réponses .md : « Remis » est écrit ici. Le code n'est ni conservé ni envoyé.
 *   - Avec consentement : marque « En correction », puis { numero, fichier, code } dans la file « corrections ».
 * « numero » : tout ce qu'il faut pour ranger le résultat (personnes, exercice, commit), scellé (pseudonyme.js). Le serveur de
 * correction le renvoie tel quel avec son résultat (serveurs.js) : il ne sait ni de qui vient le code, ni de quel dépôt.
 *
 * Une panne de GitHub ou de Firestore relance la fonction (24 heures au plus); tout peut être refait sans risque.
 *
 * Collections réservées au serveur (aucune règle Firestore : tout client est refusé) :
 *   comptesGithub/{gh-…} : { uid, identifiant, majLe }, écrit à chaque connexion (index.js, avantConnexion)
 *   depots/{d-…}         : { etudiants: [{ githubId: "gh-…", uid, identifiant }], majLe }, cache de cette fonction
 */
const { createHash } = require("node:crypto");
const { onMessagePublished } = require("firebase-functions/v2/pubsub");
const logger = require("firebase-functions/logger");
const { SECRET_PSEUDONYMES, pseudonymeGithub, pseudonymeDepot, dechiffrerDepot, sceller } = require("./pseudonyme.js");
const { GITHUB_APP_CLE, jetonDepot } = require("./github-app.js");
const { RECUS, CORRECTIONS, publier } = require("./file.js");
const { ouvrirCommit } = require("./depots.js");
const r = require("./resultats.js");

const EN_PARALLELE = 5; // fichiers d'un même push
const MAX_CODE_ENVOYE = 200_000; // au-delà, ce n'est plus un exercice du cours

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
  const { db, FieldValue } = r.charger();
  const ref = db.doc(`depots/${pseudonymeDepot(depot.id)}`);
  const cache = await ref.get();
  if (cache.exists) return cache.data().etudiants;

  const etudiants = [];
  for (const c of await collaborateurs(depot.full_name, idInstallation)) {
    const githubId = pseudonymeGithub(c.id);
    const compte = await db.doc(`comptesGithub/${githubId}`).get();
    etudiants.push({
      githubId,
      uid: compte.exists ? compte.data().uid : null,
      identifiant: compte.exists ? compte.data().identifiant : null,
    });
  }
  // Pas de cache tant qu'un étudiant ne s'est jamais connecté : on réessaiera au prochain push.
  if (etudiants.length > 0 && etudiants.every((e) => e.uid)) {
    await ref.set({ etudiants, majLe: FieldValue.serverTimestamp() });
  }
  return etudiants;
}

/** Exercices du cours : id → { rencontre, md }. Généré avant chaque déploiement (firebase.json, predeploy). */
let catalogue = null;
function lireCatalogue() {
  if (!catalogue) {
    try {
      catalogue = require("./catalogue.json");
    } catch {
      catalogue = {};
      logger.warn("catalogue.json absent : les exercices sont reconnus par leur nom seulement");
    }
  }
  return catalogue;
}

/**
 * « R05/r05_cible.py » → { id, rencontre, reponses }; null si ce n'est pas un exercice. Un programme ajouté au cours depuis
 * le dernier déploiement est reconnu par son nom (rNN_…). Un .md compte seulement si l'énoncé demande ce fichier : des notes
 * « r05_cible.md » ne remplacent pas le résultat de r05_cible.py.
 */
function exerciceDuFichier(chemin, connus = lireCatalogue()) {
  const m = /^([a-z0-9_]{1,80})[.](py|md)$/.exec(chemin.split("/").pop().toLowerCase());
  if (!m) return null;
  const [, id, extension] = m;
  const reponses = extension === "md";
  const connu = Object.hasOwn(connus, id) ? connus[id] : null;
  if (reponses && !connu?.md) return null;
  if (connu) return { id, rencontre: connu.rencontre, reponses };
  const numero = /^r(\d{2})_/.exec(id);
  return numero ? { id, rencontre: Number(numero[1]), reponses } : null;
}

async function preparer(m) {
  const depot = dechiffrerDepot(m.depotChiffre);
  if (!depot) return void logger.error("Message illisible (nom du dépôt)");
  const recus = m.relance ? m.etudiants : await etudiantsDuDepot({ id: m.depotId, full_name: depot }, m.installation);
  const personnes = [];
  for (const { uid, identifiant } of recus) {
    const groupe = uid && identifiant ? await r.groupeDe(identifiant) : null;
    if (!groupe) continue;
    const consentement = await r.charger().db.doc(`consentements/${uid}`).get();
    personnes.push({ uid, identifiant, groupe, consenti: consentement.data()?.retroactionIag === true, change: false });
  }
  if (!personnes.length) return;

  const lireCode = await ouvrirCommit(depot, m.sha, m.installation);
  const bilan = { fichiers: m.fichiers.length, envoyes: 0 };

  async function traiter(chemin) {
    const exercice = exerciceDuFichier(chemin);
    if (!exercice) return;
    const remise = { ...exercice, chemin, sha: m.sha, commitLe: r.date(m.commitLe), relance: m.relance === true };
    const code = await lireCode(chemin);
    const aEnvoyer = [];
    for (const p of personnes) {
      let change;
      if (code === null) change = await r.retirerMarque(p.uid, remise);
      else if (!p.consenti || exercice.reponses || code.length > MAX_CODE_ENVOYE) change = await r.ecrireRemis(p, remise);
      else {
        const marque = await r.marquer(p, remise);
        change = marque.change;
        if (marque.envoyer) aEnvoyer.push(p);
      }
      p.change ||= change;
    }
    if (!aEnvoyer.length) return;
    const numero = sceller({
      id: exercice.id, rencontre: exercice.rencontre, chemin, sha: m.sha, commitLe: m.commitLe ?? null, relance: remise.relance,
      personnes: aEnvoyer.map(({ uid, identifiant }) => ({ uid, identifiant })), code: empreinte(code),
    });
    await publier(CORRECTIONS, { numero, fichier: chemin.split("/").pop(), code });
    bilan.envoyes += 1;
  }
  try {
    for (let i = 0; i < m.fichiers.length; i += EN_PARALLELE) await Promise.all(m.fichiers.slice(i, i + EN_PARALLELE).map(traiter));
  } finally {
    for (const p of personnes) if (p.change) await r.signalerSuivi(p.groupe, p.uid, m.depotChiffre);
  }
  logger.info("Push préparé", bilan);
}

const empreinte = (code) => createHash("sha256").update(code, "utf8").digest("base64url");

const preparerCorrection = onMessagePublished(
  { topic: RECUS, region: "northamerica-northeast1", memory: "256MiB", maxInstances: 5, timeoutSeconds: 300, retry: true, secrets: [GITHUB_APP_CLE, SECRET_PSEUDONYMES] },
  (event) => preparer(event.data.message.json),
);

module.exports = { preparerCorrection, preparer, exerciceDuFichier, empreinte };
