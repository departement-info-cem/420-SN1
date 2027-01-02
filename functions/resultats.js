/**
 * Écriture des résultats dans progression/{uid}/exercices/{id} et brouillons/{id}. Seul endroit qui le fait, avec les
 * décisions des enseignant·es (enseignants.js) : les serveurs de correction n'ont aucun accès à la base.
 *
 * Marque « reçu » { recuSha, recuLe, recuCommitLe } : « En correction » sur le site. Posée avant l'envoi au serveur, retirée
 * avec le résultat. Un résultat de serveur n'est accepté que si SA marque est encore là : chaque correction sert une
 * seule fois, et une remise plus récente remplace l'ancienne. Le site ignore une marque de plus de 7 jours.
 */
let services = null;
function charger() {
  if (!services) {
    const { getApps, initializeApp } = require("firebase-admin/app");
    const { getFirestore, FieldValue } = require("firebase-admin/firestore");
    services = { db: getFirestore(getApps()[0] ?? initializeApp()), FieldValue };
  }
  return services;
}

const MAX_CODE = 20_000; // garder synchronisé avec normaliser.ts (un code plus long n'est pas affiché)
const marquesDe = (sha) => [sha, `relance:${sha}`]; // push, relance (enseignants.js)
const MARQUE_VALIDE = 7 * 24 * 3600 * 1000; // garder synchronisé avec normaliser.ts
/** Une remise plus récente que la version corrigée attend-elle déjà sa correction? */
const remiseEnAttente = (x) => !!x.recuSha && !marquesDe(x.commitSha).includes(x.recuSha) && Date.now() - millis(x.recuLe) < MARQUE_VALIDE;
const millis = (v) => (v?.toMillis ? v.toMillis() : v instanceof Date ? v.getTime() : 0);
const date = (iso) => (iso && !Number.isNaN(Date.parse(iso)) ? new Date(iso) : null);
/** Ce commit est-il plus ancien que cette date? Une date inconnue ne bloque rien. */
const plusAncien = (commitLe, autre) => !!commitLe && !!autre && commitLe.getTime() < millis(autre);

const sansMarque = (F) => ({ recuSha: F.delete(), recuLe: F.delete(), recuCommitLe: F.delete() });
const refs = (db, uid, id) => ({
  fiche: db.doc(`progression/${uid}`),
  exercice: db.doc(`progression/${uid}/exercices/${id}`),
  brouillon: db.doc(`progression/${uid}/brouillons/${id}`),
  consentement: db.doc(`consentements/${uid}`),
});

/** La fiche permet aux enseignant·es du groupe de lire les exercices (firestore.rules, enseigneA). */
function assurerFiche(t, F, fiche, identifiant) {
  if (!fiche.exists) t.set(fiche.ref, { identifiant, majLe: F.serverTimestamp() });
}

/** Rien à écrire, mais la marque de CETTE remise ne doit pas rester. majLe : le suivi des enseignant·es voit le retrait. */
function ignorer(t, F, snap, sha) {
  if (!marquesDe(sha).includes(snap.data()?.recuSha)) return false;
  t.update(snap.ref, { ...sansMarque(F), majLe: F.serverTimestamp() });
  return true;
}

/** Commit déjà corrigé (message en double) ou plus ancien que ce qui est corrigé ou en attente. */
function depassee(x, { sha, commitLe, relance }) {
  if (!relance && x.commitSha === sha) return true;
  if (plusAncien(commitLe, x.commitLe)) return true;
  return !!x.recuSha && !marquesDe(sha).includes(x.recuSha) && plusAncien(commitLe, x.recuCommitLe);
}

/** remise : { id, rencontre, chemin, sha, commitLe: Date|null, relance }. Chaque fonction retourne true si l'exercice a changé. */
function retirerMarque(uid, { id, sha }) {
  const { db, FieldValue: F } = charger();
  return db.runTransaction(async (t) => ignorer(t, F, await t.get(refs(db, uid, id).exercice), sha));
}

/** « En correction ». Retourne { change, envoyer } : envoyer = ce commit est à corriger. */
function marquer({ uid, identifiant }, remise) {
  const { db, FieldValue: F } = charger();
  const r = refs(db, uid, remise.id);
  return db.runTransaction(async (t) => {
    const [fiche, snap] = await t.getAll(r.fiche, r.exercice);
    const x = snap.data() ?? {};
    if (depassee(x, remise)) return { change: ignorer(t, F, snap, remise.sha), envoyer: false };
    assurerFiche(t, F, fiche, identifiant);
    t.set(r.exercice, {
      rencontre: remise.rencontre, recuSha: remise.relance ? `relance:${remise.sha}` : remise.sha, recuLe: F.serverTimestamp(),
      recuCommitLe: remise.commitLe, majLe: F.serverTimestamp(),
    }, { merge: true });
    return { change: true, envoyer: true };
  });
}

/** Champs communs à tout résultat; `x` : l'exercice avant. */
function champsCommuns(F, x, remise) {
  return {
    rencontre: remise.rencontre,
    remis: true,
    chemin: remise.chemin, // utile pour une relance
    commitSha: remise.sha,
    commitLe: remise.commitLe,
    // Première remise, gardée pour toujours : la page Consultations y compare l'ouverture des solutions.
    premierDepotLe: x.premierDepotLe ?? x.commitLe ?? remise.commitLe ?? F.serverTimestamp(),
    retroactionLe: F.serverTimestamp(),
    majLe: F.serverTimestamp(), // le suivi des enseignant·es ne télécharge que majLe > dernière date vue
    iagEnAttente: false,
    remarque: F.delete(), // une remarque validée portait sur un ancien résultat
    tests: F.delete(), // ancien format
  };
}

/** « Remis », sans vérification : ni statut, ni exécution, ni code conservé. */
function champsRemis(F, x, remise) {
  return {
    ...champsCommuns(F, x, remise),
    statut: F.delete(), statutLe: F.delete(), execution: F.delete(), codeEtudiant: F.delete(), solutionPossible: F.delete(),
    correctionEnseignant: F.delete(), notions: [], lignes: [], remarqueEtat: "aucune",
  };
}

/** Sans consentement, ou fichier de réponses .md. */
function ecrireRemis({ uid, identifiant }, remise) {
  const { db, FieldValue: F } = charger();
  const r = refs(db, uid, remise.id);
  return db.runTransaction(async (t) => {
    const [fiche, snap] = await t.getAll(r.fiche, r.exercice);
    const x = snap.data() ?? {};
    if (depassee(x, remise)) return ignorer(t, F, snap, remise.sha);
    assurerFiche(t, F, fiche, identifiant);
    t.set(r.exercice, { ...champsRemis(F, x, remise), ...sansMarque(F) }, { merge: true });
    t.delete(r.brouillon); // un ancien brouillon ne correspond plus au code
    return true;
  });
}

/** Statut, notions et code de l'IAG. x.correctionEnseignant : une relance de la même version garde la décision de l'enseignant·e. */
function champsIag(F, x, remise, res) {
  const d = x.correctionEnseignant;
  const decision = d && d.commitSha === remise.sha ? d : null;
  const champs = {
    ...champsCommuns(F, x, remise),
    statut: res.statut ?? F.delete(),
    execution: { etat: res.execution.etat, ligne: res.execution.ligne ?? F.delete() },
    codeEtudiant: [...res.code].slice(0, MAX_CODE).join(""),
    lignes: res.lignes,
    notions: res.notions,
    remarqueEtat: res.brouillon ? "en-attente" : "aucune",
  };
  if (!res.statut) champs.statutLe = F.delete();
  else if (x.statut !== res.statut || !x.statutLe) champs.statutLe = F.serverTimestamp();
  // Solution possible : jamais pour un exercice « En erreur ». undefined : solutionnaire injoignable, champ inchangé.
  const sansSolution = !["parfait", "a-ameliorer"].includes(res.statut) || res.solution === null;
  if (sansSolution) champs.solutionPossible = F.delete();
  else if (res.solution !== undefined) champs.solutionPossible = [...res.solution].slice(0, MAX_CODE).join("");
  if (d && !decision) champs.correctionEnseignant = F.delete();
  else if (decision?.statut === "erreur") champs.solutionPossible = F.delete();
  else if (decision?.statut && sansSolution) delete champs.solutionPossible; // la solution suit la décision : elle reste
  return champs;
}

/**
 * Résultat reçu d'un serveur. Refusé sans la marque de cette remise; « Remis » si le consentement a été retiré pendant
 * l'analyse (sinon le code reviendrait après son effacement, enseignants.js, effacerResultatsIag).
 */
function ecrireIag(uid, remise, res) {
  const { db, FieldValue: F } = charger();
  const r = refs(db, uid, remise.id);
  return db.runTransaction(async (t) => {
    const [snap, consentement] = await t.getAll(r.exercice, r.consentement);
    const x = snap.data() ?? {};
    if (!marquesDe(remise.sha).includes(x.recuSha)) return false;
    if (plusAncien(remise.commitLe, x.commitLe)) return ignorer(t, F, snap, remise.sha);
    const consenti = consentement.data()?.retroactionIag === true;
    t.set(r.exercice, { ...(consenti ? champsIag(F, x, remise, res) : champsRemis(F, x, remise)), ...sansMarque(F) }, { merge: true });
    if (consenti && res.brouillon) t.set(r.brouillon, { ...res.brouillon, commitSha: remise.sha, creeLe: F.serverTimestamp() });
    else t.delete(r.brouillon);
    return true;
  });
}

/**
 * Juste avant l'analyse : reste-t-il quelque chose à corriger pour cette personne? Consentement retiré entre-temps :
 * « Remis » tout de suite, et le serveur n'analyse rien.
 */
async function aCorriger(personne, remise) {
  const { db } = charger();
  const r = refs(db, personne.uid, remise.id);
  const [snap, consentement] = await db.getAll(r.exercice, r.consentement);
  if (!marquesDe(remise.sha).includes(snap.data()?.recuSha)) return { corriger: false, change: false };
  if (consentement.data()?.retroactionIag === true) return { corriger: true, change: false };
  return { corriger: false, change: await ecrireIag(personne.uid, remise, null) };
}

/**
 * Index du suivi des enseignant·es : suiviGroupes/{groupe}.etudiants.{uid}. Le site lit ce SEUL petit document pour savoir
 * qui a changé, puis ne télécharge que les exercices modifiés. Écrit APRÈS les exercices (date toujours ≥) et hors
 * transaction : beaucoup de remises simultanées d'un groupe ne se bloquent pas entre elles.
 */
async function signalerSuivi(groupe, uid, depotChiffre) {
  const { db, FieldValue: F } = charger();
  await db.doc(`suiviGroupes/${groupe}`).set(
    { etudiants: { [uid]: { majLe: F.serverTimestamp(), ...(depotChiffre ? { depotChiffre } : {}) } }, majLe: F.serverTimestamp() },
    { merge: true },
  );
}

/** Groupe de l'étudiant·e; null si la personne n'est pas (ou plus) inscrite comme étudiante. */
async function groupeDe(identifiant) {
  const { role, groupe } = (await charger().db.doc(`autorisations/${identifiant}`).get()).data() ?? {};
  return role === "etudiant" && typeof groupe === "string" && groupe ? groupe : null;
}

module.exports = { charger, date, remiseEnAttente, retirerMarque, marquer, ecrireRemis, ecrireIag, aCorriger, signalerSuivi, groupeDe };
