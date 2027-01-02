/**
 * Files d'attente (Pub/Sub) de la correction :
 *   push-recus       relais → preparerCorrection : commit et fichiers du push, nom du dépôt CHIFFRÉ, aucun code;
 *   corrections      preparerCorrection → serveurs de correction : { numero, fichier, code }, seulement avec consentement;
 *   serveurs-reveil  reveillerServeurs → agents des serveurs : message vide, « redemande tes consignes ».
 * Les sujets et les abonnements des serveurs sont créés ici au besoin, à Montréal : rien à faire dans la console.
 */
const RECUS = "push-recus";
const CORRECTIONS = "corrections";
const REVEIL = "serveurs-reveil";
const ABONNEMENT_CORRECTIONS = "corrections-serveurs"; // partagé par les serveurs; garder synchronisé avec correcteur.py

const DEJA_LA = 6; // ALREADY_EXISTS
const ABSENT = 5; // NOT_FOUND
const sujet = (name) => ({ name, messageStoragePolicy: { allowedPersistenceRegions: ["northamerica-northeast1"] } });

let pubsub = null;
function charger() {
  if (!pubsub) {
    const { PubSub } = require("@google-cloud/pubsub");
    pubsub = new PubSub();
  }
  return pubsub;
}

const creer = (promesse) =>
  promesse.catch((e) => {
    if (e?.code !== DEJA_LA) throw e;
  });

async function abonner(nomSujet, nom, options) {
  const creation = () => creer(charger().topic(nomSujet).createSubscription(nom, options));
  try {
    await creation();
  } catch (e) {
    if (e?.code !== ABSENT) throw e;
    await creer(charger().createTopic(sujet(nomSujet)));
    await creation();
  }
}

/**
 * Sans abonnement, un message publié est perdu et le correcteur refuse de démarrer : il est vérifié une fois par instance,
 * avant la première publication et quand un serveur se connecte.
 */
let abonnementPret = null;
function assurerCorrections() {
  abonnementPret ??= abonner(CORRECTIONS, ABONNEMENT_CORRECTIONS, {
    ackDeadlineSeconds: 600,
    messageRetentionDuration: { seconds: 7 * 24 * 3600 },
    expirationPolicy: {}, // jamais supprimé, même après un été sans remise
    retryPolicy: { minimumBackoff: { seconds: 10 }, maximumBackoff: { seconds: 600 } },
  }).catch((e) => {
    abonnementPret = null;
    throw e;
  });
  return abonnementPret;
}

/** Un abonnement par machine : chaque agent reçoit chaque réveil. Un réveil de plus de 10 minutes ne sert plus à rien. */
const abonnerMachine = (machine) =>
  abonner(REVEIL, `reveil-${machine}`, { ackDeadlineSeconds: 10, messageRetentionDuration: { seconds: 600 } });

async function publier(nomSujet, message) {
  if (nomSujet === CORRECTIONS) await assurerCorrections();
  const envoi = () => charger().topic(nomSujet).publishMessage({ data: Buffer.from(JSON.stringify(message)) });
  try {
    return await envoi();
  } catch (e) {
    if (e?.code !== ABSENT) throw e;
    await creer(charger().createTopic(sujet(nomSujet)));
    return envoi();
  }
}

module.exports = { RECUS, CORRECTIONS, REVEIL, publier, abonnerMachine, assurerCorrections };
