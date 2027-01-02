/**
 * Fonctions de blocage Firebase Auth (Identity Platform) du site 420-SN1.
 *
 * Seule la connexion avec GitHub est acceptée. Avant qu'un compte soit créé et avant chaque connexion, la fonction
 * lit les adresses vérifiées du compte GitHub, y cherche une adresse du Cégep, puis la cherche dans la collection
 * Firestore « autorisations » : une personne absente de la liste n'obtient jamais de session.
 *
 * L'adresse retenue est copiée dans le jeton de la session (revendication « courriel ») : c'est elle que lisent
 * firestore.rules et le site, car l'adresse principale du compte Firebase peut être personnelle (GitHub). Pour un·e
 * étudiant·e, c'est son PSEUDONYME (pseudonyme.js) : son adresse du Cégep n'est jamais écrite dans la base.
 *
 * Comptes de test (comptes GitHub des enseignants SANS adresse du Cégep, ex. Gmail) : comptesTest/{idGitHub}
 * = { courriel: "test-NN@cegepmontpetit.ca", login }. L'identifiant NUMÉRIQUE GitHub ne change jamais et ne peut pas
 * être choisi par quelqu'un d'autre : seul ce compte GitHub obtient cet alias. Comme une vraie adresse, l'alias doit
 * figurer dans « autorisations ». Aucune règle Firestore ne vise comptesTest : aucun client ne le lit ni ne l'écrit;
 * il est créé par creerCompteTest (enseignants.js) et retiré dans le site ou par outils/comptes-test.mjs (SDK Admin).
 *
 * Déploiement : firebase deploy --only functions
 */
// N'importer que le module identity : « firebase-functions/v2 » charge tous les déclencheurs, ce qui dépasse
// le délai de 10 s accordé par firebase deploy pour analyser le code (surtout sous Windows).
const { beforeUserCreated, beforeUserSignedIn, HttpsError } = require("firebase-functions/v2/identity");

// Montréal, comme la base Firestore. Aucune instance minimale : rien n'est facturé au repos.
// accessToken : Identity Platform transmet le jeton GitHub, pour lire les adresses vérifiées du compte.
const { SECRET_PSEUDONYMES, pseudonyme, pseudonymeGithub, hacheLogin } = require("./pseudonyme.js");
const { chiffrerPour, destinatairesDuGroupe } = require("./enveloppe.js");

const OPTIONS = {
  secrets: [SECRET_PSEUDONYMES],
  region: "northamerica-northeast1",
  memory: "256MiB",
  maxInstances: 5,
  accessToken: true,
};

// firebase-admin est chargé au premier appel seulement (inutile pendant l'analyse du déploiement).
let db = null;
function firestore() {
  if (!db) {
    const { getApps, initializeApp } = require("firebase-admin/app");
    const { getFirestore } = require("firebase-admin/firestore");
    db = getFirestore(getApps()[0] ?? initializeApp());
  }
  return db;
}

const DOMAINE = "@cegepmontpetit.ca";
/** Préfixe des alias de test : impossible à confondre avec une vraie adresse (matricule ou prénom.nom). */
const PREFIXE_TEST = "test-";

function refuser(message) {
  return new HttpsError("permission-denied", message);
}

function estAdresseDuCegep(identifiant) {
  return typeof identifiant === "string" && identifiant.toLowerCase().endsWith(DOMAINE);
}

/**
 * Adresses du Cégep vérifiées par GitHub (Settings → Emails). GitHub a envoyé un courriel de confirmation à chacune :
 * l'étudiant contrôle donc bien cette adresse, même si l'adresse principale de son compte est personnelle.
 */
async function adressesGitHub(accessToken) {
  if (!accessToken) throw refuser("GitHub n'a pas transmis l'accès à tes adresses courriel. Réessaie.");
  let reponse;
  try {
    reponse = await fetch("https://api.github.com/user/emails", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "sn1-cem-auth",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    throw refuser("GitHub ne répond pas. Réessaie dans quelques instants.");
  }
  if (!reponse.ok) throw refuser("Impossible de lire tes adresses courriel sur GitHub. Réessaie.");
  const adresses = await reponse.json();
  return adresses
    .filter((a) => a.verified && estAdresseDuCegep(a.email))
    .map((a) => a.email.toLowerCase());
}

/** Alias de test de ce compte GitHub (comptesTest/{idGitHub}), ou null. */
async function aliasDeTest(event) {
  const id = event.additionalUserInfo?.profile?.id;
  if (typeof id !== "number") return null;
  const snap = await firestore().doc(`comptesTest/${pseudonymeGithub(id)}`).get();
  const identifiant = snap.exists ? snap.data().identifiant : null;
  return typeof identifiant === "string" && identifiant.startsWith(PREFIXE_TEST)
    ? identifiant.toLowerCase()
    : null;
}

/** Adresses du Cégep prouvées par la connexion. Toute autre méthode que GitHub est refusée. */
async function adressesProuvees(event) {
  const fournisseur = event.credential?.providerId ?? event.additionalUserInfo?.providerId;
  if (fournisseur !== "github.com") {
    throw refuser("Connecte-toi avec ton compte GitHub.");
  }
  const duCegep = await adressesGitHub(event.credential?.accessToken);
  if (duCegep.length > 0) return duCegep;
  const alias = await aliasDeTest(event);
  if (alias) return [alias];
  throw refuser(
    `Ton compte GitHub n'a aucune adresse du Cégep (…${DOMAINE}) vérifiée. Ajoute matricule${DOMAINE} dans ` +
      "GitHub (Settings → Emails), clique sur le lien de confirmation reçu dans Outlook, puis réessaie.",
  );
}

/** Première adresse prouvée qui figure dans la collection « autorisations ». */
async function trouverAutorisation(event) {
  // Adresses du Cégep prouvées par GitHub, ou l'alias d'un compte de test.
  const adresses = await adressesProuvees(event);
  if (adresses.length === 0) {
    throw refuser(`Utilise ton adresse du Cégep (matricule${DOMAINE}). L'espace du cours est réservé au Cégep Édouard-Montpetit.`);
  }
  for (const adresse of adresses) {
    // Enseignant·e et compte de test : sous leur adresse. Étudiant·e : sous son pseudonyme seulement.
    const directe = await firestore().doc(`autorisations/${adresse}`).get();
    if (directe.exists && (directe.data().role === "enseignant" || adresse.startsWith(PREFIXE_TEST))) {
      return { identifiant: adresse, autorisation: directe.data() };
    }
    const identifiant = pseudonyme(adresse);
    const snap = await firestore().doc(`autorisations/${identifiant}`).get();
    if (snap.exists && snap.data().role === "etudiant") return { identifiant, autorisation: snap.data() };
  }
  throw refuser(
    `Le compte ${adresses.join(", ")} n'est pas inscrit au cours 420-SN1. ` +
      "Si tu suis ce cours, demande à ton enseignant·e de t'ajouter.",
  );
}

exports.avantCreationCompte = beforeUserCreated(OPTIONS, async (event) => {
  await trouverAutorisation(event);
});

/**
 * Pont compte GitHub → uid et pseudonyme, pour le relais GitHub (relais-github.js) : le webhook ne connaît que
 * l'identifiant numérique GitHub, rangé sous son pseudonyme. Réservé au serveur. Un échec ne bloque pas la connexion.
 * Écrit aussi le nom GitHub de l'étudiant dans son autorisation (champ « github »), CHIFFRÉ pour les enseignant·es du
 * groupe qui ont une clé, et son uid : c'est ce qui dit aux enseignant·es qu'il s'est déjà connecté. Réécrits seulement s'ils ont changé.
 */
async function noterCompteGithub(event, identifiant, autorisation) {
  const profil = event.additionalUserInfo?.profile;
  if (typeof profil?.id !== "number" || !event.data?.uid) return;
  try {
    const { FieldValue } = require("firebase-admin/firestore");
    await firestore().doc(`comptesGithub/${pseudonymeGithub(profil.id)}`).set({ uid: event.data.uid, identifiant, majLe: FieldValue.serverTimestamp() });
    // ajouteLe change aussi, pour que la liste en cache des enseignant·es (delta) le reçoive.
    if (autorisation?.role !== "etudiant") return;
    const changements = {};
    if (autorisation.uid !== event.data.uid) changements.uid = event.data.uid;
    const login = typeof profil.login === "string" ? profil.login.toLowerCase() : null;
    const h = login && hacheLogin(login);
    if (login && autorisation.github?.h !== h) {
      const destinataires = await destinatairesDuGroupe(firestore(), autorisation.groupe);
      if (destinataires.length) Object.assign(changements, { github: { ...(await chiffrerPour({ login }, destinataires)), h }, loginGithub: FieldValue.delete() });
    }
    if (!Object.keys(changements).length) return;
    await firestore().doc(`autorisations/${identifiant}`).update({ ...changements, ajouteLe: FieldValue.serverTimestamp() });
  } catch (erreur) {
    console.error("comptesGithub non mis à jour :", erreur);
  }
}

exports.avantConnexion = beforeUserSignedIn(OPTIONS, async (event) => {
  const { identifiant, autorisation } = await trouverAutorisation(event);
  await noterCompteGithub(event, identifiant, autorisation);
  // Revendications de la session, lues par firestore.rules (courriel) et par le site (courriel, role).
  // Le rôle n'y est qu'à titre indicatif : les règles relisent la collection à chaque requête.
  return { sessionClaims: { identifiant, role: autorisation.role } };
});

// Correction : webhook « push » de GitHub → file → code préparé → serveurs de correction (voir file.js).
exports.relaisGithub = require("./relais-github.js").relaisGithub;
exports.preparerCorrection = require("./preparer-correction.js").preparerCorrection;
// Seul accès des serveurs de correction au site : résultats, état de la machine et consignes (voir serveurs.js).
const serveurs = require("./serveurs.js");
exports.serveurCorrection = serveurs.serveurCorrection;
exports.reveillerConsigne = serveurs.reveillerConsigne;
exports.reveillerDemande = serveurs.reveillerDemande;

// Outils des enseignant·es (écrans 14, 15 et 16) : règles de correction et relance de la correction (voir enseignants.js).
const enseignants = require("./enseignants.js");
exports.reglesCorrection = enseignants.reglesCorrection;
exports.relancerCorrection = enseignants.relancerCorrection;
exports.modifierEvaluation = enseignants.modifierEvaluation;
exports.traiterRemarque = enseignants.traiterRemarque;
exports.supprimerEtudiant = enseignants.supprimerEtudiant;
exports.creerCompteTest = enseignants.creerCompteTest;
exports.supprimerGroupe = enseignants.supprimerGroupe;
exports.pseudonymes = enseignants.pseudonymes;
exports.nomsDepots = enseignants.nomsDepots;
exports.consentementSuivi = enseignants.consentementSuivi;

// Aux 15 minutes : courriel si aucun serveur de correction n'est prêt (voir alerte-serveurs.js).
exports.alerteServeurs = require("./alerte-serveurs.js").alerteServeurs;
