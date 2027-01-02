/**
 * Alerte « aucun serveur de correction » : aux 15 minutes, vérifie qu'au moins un serveur est activé et que son IA
 * répond, AVANT qu'une remise reste sans réponse. Un courriel par panne, puis un autre quand un serveur est de retour.
 *
 * Même demande que la page « Serveurs de correction » (serveursDemande/verification) : chaque agent répond en quelques
 * secondes (serveur-correction/presence.py). Après un échec, second contrôle 3 minutes plus tard : une mise à jour ou un
 * redémarrage ne déclenche rien.
 *
 * serveursAlerte/etat : { enPanne: bool, depuis: timestamp }
 * serveursAlerte/destinataires : { courriels: [adresse], essai?: bool }, modifiable dans la console Firebase, sans
 *   redéployer. Document absent ou liste vide : l'expéditeur s'écrit à lui-même. essai: true envoie un courriel d'essai
 *   au prochain passage, puis revient à false.
 * Réservés au serveur : AUCUNE règle Firestore.
 *
 * Secret (firebase functions:secrets:set ALERTE_COURRIEL), en une ligne :
 *   expediteur@gmail.com:mot-de-passe-d-application
 * Les courriels ne contiennent aucune donnée d'étudiant.
 */
const { randomUUID } = require("node:crypto");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

const ALERTE_COURRIEL = defineSecret("ALERTE_COURRIEL");
const PAGE = "https://info.cegepmontpetit.ca/420-SN1/mon-espace/administration?onglet=serveurs";
const DELAIS = { reponse: 30_000, lecture: 2_000, confirmation: 180_000 };
const ETATS = {
  desactive: "désactivé",
  demarrage: "en démarrage",
  arret: "en train de s'arrêter",
  "mise-a-jour": "mise à jour en cours",
  erreur: "en erreur",
};

const attendre = (ms) => new Promise((fin) => setTimeout(fin, ms));

/** Pourquoi ce serveur ne corrige pas; null s'il est prêt. */
function raison(s, demande) {
  if (s.arret === true) return "agent arrêté";
  if (s.demande !== demande) return "ne répond pas (panne, machine éteinte ou en veille, réseau coupé)";
  if (s.etat !== "actif") return (ETATS[s.etat] ?? "état inconnu") + (s.etat === "erreur" && s.message ? ` : ${s.message}` : "");
  return s.ia === true ? null : "activé, mais l'IA ne répond pas";
}

/** null si un serveur est prêt à corriger; sinon, la raison pour chaque serveur. */
async function controler(db, FieldValue, delais) {
  const id = randomUUID();
  await db.doc("serveursDemande/verification").set({ id, le: FieldValue.serverTimestamp() });
  const fin = Date.now() + delais.reponse;
  for (;;) {
    await attendre(delais.lecture);
    const { docs } = await db.collection("serveursCorrection").get();
    // Sans « etat » : document d'un ancien correcteur, sans agent.
    const serveurs = docs.filter((d) => d.data().etat).map((d) => ({ nom: d.id, raison: raison(d.data(), id) }));
    if (serveurs.some((s) => !s.raison)) return null;
    if (Date.now() >= fin) return serveurs;
  }
}

function courrielPanne(serveurs) {
  const liste = serveurs.map((s) => `- ${s.nom} : ${s.raison}`).join("\n") || "- Aucun serveur n'est inscrit.";
  return {
    subject: "420-SN1 : aucun serveur de correction n'est prêt",
    text: `Aucun serveur ne peut corriger les exercices en ce moment.

${liste}

Que faire : ouvrir Administration > Serveurs de correction, puis activer un serveur.
${PAGE}

Aucune remise n'est perdue : elles attendent jusqu'à 7 jours.
Un autre courriel suivra quand un serveur sera de retour.`,
  };
}

function courrielRetour(depuis) {
  const quand = depuis.toLocaleString("fr-CA", { timeZone: "America/Toronto", dateStyle: "long", timeStyle: "short" });
  return {
    subject: "420-SN1 : la correction a repris",
    text: `Un serveur de correction est de nouveau prêt. Les remises en attente sont corrigées automatiquement.

Aucun serveur n'était prêt depuis le ${quand}.
${PAGE}`,
  };
}

const courrielEssai = {
  subject: "420-SN1 : essai de l'alerte des serveurs de correction",
  text: `Ceci est un essai : aucun problème à signaler.

Un courriel semblable arrivera si aucun serveur de correction n'est prêt.`,
};

/** `envoyer` lève une erreur en cas d'échec : l'état n'est alors pas noté, et le courriel est retenté 15 minutes plus tard. */
async function verifier({ db, FieldValue, envoyer: envoyerA, delais = DELAIS }) {
  const refDestinataires = db.doc("serveursAlerte/destinataires");
  const reglages = (await refDestinataires.get()).data();
  const courriels = Array.isArray(reglages?.courriels) ? reglages.courriels : [];
  const destinataires = courriels.filter((c) => typeof c === "string" && c.includes("@")).map((c) => c.trim());
  const envoyer = (courriel) => envoyerA(courriel, destinataires);
  if (reglages?.essai === true) {
    await refDestinataires.update({ essai: false }); // d'abord : un envoi raté ne doit pas se répéter ni bloquer l'alerte
    await envoyer(courrielEssai).catch((e) => logger.error("Courriel d'essai non envoyé", e));
  }

  const ref = db.doc("serveursAlerte/etat");
  const alerte = (await ref.get()).data();
  let serveurs = await controler(db, FieldValue, delais);
  if (!serveurs) {
    if (alerte?.enPanne) {
      await envoyer(courrielRetour(alerte.depuis.toDate()));
      await ref.set({ enPanne: false });
    }
    return;
  }
  if (alerte?.enPanne) return; // déjà annoncée
  const depuis = new Date();
  await attendre(delais.confirmation);
  serveurs = await controler(db, FieldValue, delais);
  if (!serveurs) return;
  await envoyer(courrielPanne(serveurs));
  await ref.set({ enPanne: true, depuis });
}

/** « expéditeur:mot de passe ». Google affiche le mot de passe avec des espaces, à ignorer. */
function lireSecret(valeur) {
  const [de, motDePasse] = valeur.split(":").map((m) => m.trim());
  if (!de?.includes("@") || !motDePasse) throw new Error("Secret ALERTE_COURRIEL mal formé : voir functions/alerte-serveurs.js");
  return { de, motDePasse: motDePasse.replace(/\s/g, "") };
}

async function envoyerCourriel(courriel, destinataires) {
  const { de, motDePasse } = lireSecret(ALERTE_COURRIEL.value());
  const transport = require("nodemailer").createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user: de, pass: motDePasse },
    connectionTimeout: 20_000, socketTimeout: 20_000,
  });
  await transport.sendMail({ from: { name: "Serveurs de correction 420-SN1", address: de }, to: destinataires.length ? destinataires : de, ...courriel });
  logger.info("Courriel envoyé", { sujet: courriel.subject });
}

exports.alerteServeurs = onSchedule(
  {
    schedule: "*/15 * * * *",
    timeZone: "America/Toronto",
    region: "northamerica-northeast1",
    secrets: [ALERTE_COURRIEL],
    memory: "256MiB",
    maxInstances: 1,
    timeoutSeconds: 300, // deux contrôles, la pause entre les deux, l'envoi et une marge
    retryCount: 0,
  },
  async () => {
    const { getApps, initializeApp } = require("firebase-admin/app");
    const { getFirestore, FieldValue } = require("firebase-admin/firestore");
    await verifier({ db: getFirestore(getApps()[0] ?? initializeApp()), FieldValue, envoyer: envoyerCourriel });
  },
);
exports.verifier = verifier;
exports.lireSecret = lireSecret;
