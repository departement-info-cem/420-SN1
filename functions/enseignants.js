/**
 * Fonctions appelables par les enseignant·es depuis le site (écrans 14, 15 et 16). Chaque appel vérifie la session :
 * revendication « courriel » (fonction de blocage, index.js) et autorisations/{courriel} avec le rôle enseignant.
 *
 * reglesCorrection (écran 14) : lit, enregistre et montre l'historique de regles-correction.md, dans le dépôt privé
 *   des enseignants (departement-info-cem/420-SN1-prof), le fichier que le correcteur relit avant chaque correction.
 *   Le jeton GitHub reste ici (secret GITHUB_TOKEN_REGLES : fine-grained, ce dépôt seulement, Contents en lecture et
 *   écriture); le navigateur ne le voit jamais. Chaque enregistrement est un commit signé du nom de l'enseignant·e :
 *   l'historique est celui de Git. Conflit (un·e collègue a enregistré entre-temps) : refus, rien n'est écrasé.
 *
 * relancerCorrection (écrans 15 et 16) : refait la correction d'exercices déjà remis (ex. après une modification des
 *   règles). Seulement pour les étudiant·es des groupes de l'enseignant·e. Un message par étudiant·e et par commit est
 *   publié dans le sujet Pub/Sub « github-push » avec relance: true (le correcteur corrige alors de nouveau le même
 *   commit), et une marque « reçu » (recuSha = "relance:<sha>") affiche « En correction » tout de suite.
 *   simuler: true donne seulement le nombre de corrections qui seraient relancées.
 *
 * modifierEvaluation (écrans 9 et 26) : statut ou verdict d'une notion corrigé par l'enseignant·e. La valeur automatique
 *   n'est jamais écrasée : la décision va dans le champ correctionEnseignant du document de l'exercice, liée à la version
 *   du code (commitSha). Une relance de la même version la garde; une nouvelle version remise ne l'applique plus.
 *   Refusé sans consentement à la rétroaction IAG. Chaque changement est noté dans progression/{uid}/revisions.
 *
 * traiterRemarque (écran 13) : publie, garde en brouillon ou écarte la remarque préparée par l'IAG. Le texte est copié dans
 *   le document de l'exercice (lu par l'étudiant·e) seulement à la publication; avant, il reste dans brouillons. Mêmes
 *   conditions que modifierEvaluation. Une relance ou une nouvelle version remet une nouvelle remarque à valider.
 *
 * supprimerEtudiant (écran 10) : suppression DÉFINITIVE de TOUTES les données Firebase d'un·e étudiant·e d'un des groupes
 *   de l'enseignant·e (seul son dépôt GitHub reste) : avancement (progression/{uid} et ses sous-collections : exercices,
 *   brouillons, revisions, questionnaires, traces, tentatives), consentement et son historique, profil, aide-mémoire, journal,
 *   rétroactions sur les pages du cours, évaluations en classe (soumissions, participation, machines), comptesGithub,
 *   comptesTest (alias de test), entrées du suivi (suiviGroupes) et du cache des dépôts, compte Firebase Auth, puis
 *   l'autorisation. Firestore.rules ne permet pas cette suppression à un
 *   client : elle passe par ici (SDK Admin). Toute NOUVELLE collection liée à un étudiant doit être ajoutée ici.
 *
 * pseudonymes (écrans 10 et 11) : le pseudonyme d'adresses d'étudiant·es (pseudonyme.js), pour que le site les ajoute
 *   sans jamais écrire leur courriel. Le secret reste ici.
 *
 * nomsDepots (écrans 8 et 9) : déchiffre des noms de dépôts (pseudonyme.js) pour l'affichage du suivi.
 *
 * creerCompteTest (écrans 10 et 11) : faux étudiant à partir d'un compte GitHub sans adresse du Cégep (ex. Gmail) :
 *   identifiant numérique trouvé sur GitHub, alias aléatoire test-<8 hex>@cegepmontpetit.ca (sans nom),
 *   comptesTest/{gh-…} (lu par la fonction de blocage, index.js) et autorisations/{alias} avec le nom GitHub chiffré.
 *   Seulement dans un groupe de l'enseignant·e. Le groupe ne se modifie pas ensuite, comme pour un vrai étudiant.
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { publier } = require("./relais-github.js");
const { SECRET_PSEUDONYMES, pseudonyme, pseudonymeGithub, hacheLogin, chiffrerDepot, dechiffrerDepot } = require("./pseudonyme.js");
const { chiffrerPour, destinatairesDuGroupe } = require("./enveloppe.js");
const { GITHUB_APP_CLE, jetonOrganisation } = require("./github-app.js");
const { ORGANISATIONS } = require("./organisations.js");
const { randomBytes } = require("node:crypto");

const GITHUB_TOKEN_REGLES = defineSecret("GITHUB_TOKEN_REGLES");
const PREFIXE_TEST = "test-"; // garder synchronisé avec index.js (PREFIXE_TEST) et le site (etudiants.ts)
const DEPOT_REGLES = "departement-info-cem/420-SN1-prof";
const FICHIER_REGLES = "exercices/code_solution/regles-correction.md";
const TAILLE_MAX_REGLES = 200_000;
/** Garde-fou : au-delà, la relance est refusée (charge des serveurs de correction et de Qwen). */
const MAX_CORRECTIONS = 3000;

/** Nom du fichier sans « .py ». Souvent « r05_… », mais pas toujours (ex. sciences_nature, rencontre 3). */
const NOM_EXERCICE = /^[a-z0-9_]{1,80}$/;

const OPTIONS = { region: "northamerica-northeast1", memory: "256MiB", maxInstances: 5, timeoutSeconds: 60 };

let services = null;
function charger() {
  if (!services) {
    const { getApps, initializeApp } = require("firebase-admin/app");
    const { getFirestore, FieldValue, FieldPath } = require("firebase-admin/firestore");
    const app = getApps()[0] ?? initializeApp();
    services = { app, db: getFirestore(app), FieldValue, FieldPath };
  }
  return services;
}

/** La personne connectée est un·e enseignant·e de la liste : { courriel, groupes }. Sinon : refus. */
async function enseignant(request) {
  const identifiant = request.auth?.token?.identifiant;
  if (typeof identifiant !== "string" || !/^[a-z0-9._-]+@cegepmontpetit[.]ca$/.test(identifiant)) {
    throw new HttpsError("unauthenticated", "Connecte-toi avec ton compte du Cégep.");
  }
  const snap = await charger().db.doc(`autorisations/${identifiant}`).get();
  const a = snap.data();
  if (!a || a.role !== "enseignant") throw new HttpsError("permission-denied", "Réservé aux enseignant·es.");
  return { identifiant, groupes: Array.isArray(a.groupes) ? a.groupes.filter((g) => typeof g === "string") : [], admin: a.admin === true };
}

const nomCourt = (identifiant) => identifiant.split("@")[0];

// ── Règles de correction (écran 14) ──────────────────────────────────────────

async function github(chemin, { methode = "GET", corps } = {}) {
  const reponse = await fetch(`https://api.github.com/repos/${DEPOT_REGLES}/${chemin}`, {
    method: methode,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${GITHUB_TOKEN_REGLES.value()}`,
      "User-Agent": "sn1-regles-correction",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(corps ? { "Content-Type": "application/json" } : {}),
    },
    body: corps ? JSON.stringify(corps) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (reponse.status === 404) return null;
  if (reponse.status === 409 || reponse.status === 422) {
    throw new HttpsError("aborted", "Les règles ont été modifiées entre-temps par un·e collègue. Recharge la page pour voir sa version.");
  }
  if (!reponse.ok) {
    logger.error("GitHub (règles)", { chemin, statut: reponse.status, texte: (await reponse.text()).slice(0, 300) });
    throw new HttpsError("unavailable", "GitHub ne répond pas comme prévu. Réessaie dans quelques instants.");
  }
  return reponse.json();
}

function decoder(contenu) {
  return Buffer.from(contenu.content ?? "", contenu.encoding === "base64" ? "base64" : "utf8").toString("utf8");
}

function resumeCommit(c) {
  return {
    sha: c.sha,
    auteur: c.commit?.author?.name ?? c.author?.login ?? "?",
    date: c.commit?.author?.date ?? null,
    message: (c.commit?.message ?? "").split("\n")[0],
  };
}

async function derniereModification() {
  const commits = await github(`commits?path=${encodeURIComponent(FICHIER_REGLES)}&per_page=1`);
  return commits?.[0] ? resumeCommit(commits[0]) : null;
}

const reglesCorrection = onCall({ ...OPTIONS, secrets: [GITHUB_TOKEN_REGLES] }, async (request) => {
  const prof = await enseignant(request);
  const { action } = request.data ?? {};

  if (action === "info") return { derniere: await derniereModification() };

  if (action === "lire") {
    const [contenu, derniere] = await Promise.all([github(`contents/${FICHIER_REGLES}`), derniereModification()]);
    return { texte: contenu ? decoder(contenu) : "", sha: contenu?.sha ?? null, derniere, fichier: FICHIER_REGLES };
  }

  if (action === "historique") {
    const commits = await github(`commits?path=${encodeURIComponent(FICHIER_REGLES)}&per_page=30`);
    return { versions: (commits ?? []).map(resumeCommit) };
  }

  if (action === "version") {
    const ref = request.data?.sha;
    if (typeof ref !== "string" || !/^[0-9a-f]{7,40}$/.test(ref)) throw new HttpsError("invalid-argument", "Version inconnue.");
    const contenu = await github(`contents/${FICHIER_REGLES}?ref=${ref}`);
    if (!contenu) throw new HttpsError("not-found", "Cette version n'existe pas.");
    return { texte: decoder(contenu) };
  }

  if (action === "enregistrer") {
    const { texte, sha } = request.data ?? {};
    if (typeof texte !== "string" || texte.length > TAILLE_MAX_REGLES) {
      throw new HttpsError("invalid-argument", `Le fichier doit faire au plus ${TAILLE_MAX_REGLES / 1000} ko.`);
    }
    if (sha !== null && (typeof sha !== "string" || !/^[0-9a-f]{40}$/.test(sha))) {
      throw new HttpsError("invalid-argument", "Version de départ inconnue.");
    }
    const nom = nomCourt(prof.identifiant);
    const resultat = await github(`contents/${FICHIER_REGLES}`, {
      methode: "PUT",
      corps: {
        message: `Règles de correction modifiées par ${nom} (site du cours)`,
        content: Buffer.from(texte, "utf8").toString("base64"),
        // sha : version que l'enseignant·e a modifiée. Si le fichier a changé depuis, GitHub refuse (409) : pas d'écrasement.
        ...(sha ? { sha } : {}),
        author: { name: nom, email: prof.identifiant },
        committer: { name: nom, email: prof.identifiant },
      },
    });
    logger.info("Règles de correction enregistrées", { par: prof.identifiant, commit: resultat?.commit?.sha });
    return { sha: resultat?.content?.sha ?? null, derniere: resultat?.commit ? resumeCommit({ sha: resultat.commit.sha, commit: resultat.commit }) : null };
  }

  throw new HttpsError("invalid-argument", "Action inconnue.");
});

// ── Relancer la correction (écrans 15 et 16) ─────────────────────────────────

/** « r05_cible » → « R05/r05_cible.py » (structure des dépôts GitHub Classroom), si le document n'a pas son chemin. */
function cheminParDefaut(id) {
  const m = /^r(\d{2})_/.exec(id);
  return m ? `R${m[1]}/${id}.py` : `${id}.py`;
}

function verifierDemande(d, groupes) {
  const demandes = d?.groupes === "tous" ? groupes : Array.isArray(d?.groupes) ? d.groupes : null;
  if (!demandes || demandes.length === 0 || demandes.some((g) => typeof g !== "string" || !groupes.includes(g))) {
    throw new HttpsError("permission-denied", "Tu ne peux relancer que les corrections de tes groupes.");
  }
  const rencontre = d.rencontre ?? null;
  if (rencontre !== null && !(Number.isInteger(rencontre) && rencontre > 0 && rencontre < 100)) throw new HttpsError("invalid-argument", "Rencontre invalide.");
  const exercice = d.exercice ?? null;
  if (exercice !== null && (typeof exercice !== "string" || !NOM_EXERCICE.test(exercice))) throw new HttpsError("invalid-argument", "Exercice invalide.");
  const uid = d.uid ?? null;
  if (uid !== null && (typeof uid !== "string" || !/^[A-Za-z0-9]{1,128}$/.test(uid))) throw new HttpsError("invalid-argument", "Étudiant·e invalide.");
  return { groupes: demandes, rencontre, exercice, uid, simuler: d.simuler === true };
}

const relancerCorrection = onCall({ ...OPTIONS, secrets: [SECRET_PSEUDONYMES] }, async (request) => {
  const prof = await enseignant(request);
  const demande = verifierDemande(request.data, prof.groupes);
  const { db, FieldValue, FieldPath } = charger();

  // Étudiant·es visé·es : celles et ceux de l'index du suivi de chaque groupe (uid, dépôt), dont l'autorisation
  // actuelle est bien dans ce groupe (l'index peut garder un étudiant qui a changé de groupe).
  const cibles = [];
  for (const g of demande.groupes) {
    const index = (await db.doc(`suiviGroupes/${g}`).get()).data()?.etudiants ?? {};
    for (const [uid, entree] of Object.entries(index)) {
      if (demande.uid && uid !== demande.uid) continue;
      // « depot » en clair : entrée d'avant la migration.
      const depot = entree?.depotChiffre ? dechiffrerDepot(entree.depotChiffre) : entree?.depot;
      if (typeof depot !== "string") continue;
      cibles.push({ uid, depot, groupe: g });
    }
  }
  if (demande.uid && cibles.length === 0) throw new HttpsError("not-found", "Cet·te étudiant·e n'a encore rien remis dans tes groupes.");

  const plan = [];
  for (const c of cibles) {
    const identifiant = (await db.doc(`progression/${c.uid}`).get()).data()?.identifiant;
    if (typeof identifiant !== "string") continue;
    const autorisation = (await db.doc(`autorisations/${identifiant}`).get()).data();
    if (autorisation?.role !== "etudiant" || autorisation.groupe !== c.groupe) continue;

    let requete = db.collection(`progression/${c.uid}/exercices`);
    if (demande.exercice) requete = requete.where(FieldPath.documentId(), "==", demande.exercice);
    else if (demande.rencontre) requete = requete.where("rencontre", "==", demande.rencontre);
    const docs = (await requete.get()).docs.filter((d) => typeof d.data().commitSha === "string");
    // Un message par commit : chaque exercice est corrigé dans la version déjà corrigée (son commitSha).
    const parCommit = new Map();
    for (const d of docs) {
      const x = d.data();
      const lot = parCommit.get(x.commitSha) ?? { sha: x.commitSha, commitLe: x.commitLe ?? null, docs: [] };
      lot.docs.push({ ref: d.ref, id: d.id, chemin: typeof x.chemin === "string" ? x.chemin : cheminParDefaut(d.id) });
      parCommit.set(x.commitSha, lot);
    }
    if (parCommit.size) plan.push({ ...c, identifiant, lots: [...parCommit.values()] });
  }

  const corrections = plan.reduce((n, p) => n + p.lots.reduce((m, l) => m + l.docs.length, 0), 0);
  if (demande.simuler) return { corrections, etudiants: plan.length };
  if (corrections === 0) return { corrections: 0, etudiants: 0 };
  if (corrections > MAX_CORRECTIONS) {
    throw new HttpsError("resource-exhausted", `Au plus ${MAX_CORRECTIONS} corrections à la fois : choisis une rencontre ou un groupe.`);
  }

  for (const p of plan) {
    for (const lot of p.lots) {
      const commitLe = lot.commitLe?.toDate ? lot.commitLe.toDate().toISOString() : null;
      await publier(
        {
          depot: p.depot,
          depotChiffre: chiffrerDepot(p.depot),
          sha: lot.sha,
          commitLe,
          etudiants: [{ githubId: null, login: null, uid: p.uid, identifiant: p.identifiant }],
          fichiers: lot.docs.map((d) => d.chemin),
          relance: true,
          demandePar: prof.identifiant,
        },
        { delivery_id: `relance-${Date.now()}-${p.uid}-${lot.sha.slice(0, 7)}`, depot: p.depot },
      );
      // « En correction » tout de suite (le correcteur retire la marque en écrivant le résultat).
      const marque = db.batch();
      for (const d of lot.docs) {
        marque.set(
          d.ref,
          { recuSha: `relance:${lot.sha}`, recuLe: FieldValue.serverTimestamp(), recuCommitLe: lot.commitLe ?? null, majLe: FieldValue.serverTimestamp() },
          { merge: true },
        );
      }
      await marque.commit();
    }
    await db.doc(`suiviGroupes/${p.groupe}`).set(
      { etudiants: { [p.uid]: { majLe: FieldValue.serverTimestamp(), depotChiffre: chiffrerDepot(p.depot) } }, majLe: FieldValue.serverTimestamp() },
      { merge: true },
    );
  }
  logger.info("Correction relancée", { par: prof.identifiant, ...demande, corrections, etudiants: plan.length });
  return { corrections, etudiants: plan.length };
});

// ── Modifier le statut ou une notion d'un exercice (écrans 9 et 26) ──────────

const STATUTS = ["parfait", "a-ameliorer", "erreur"]; // garder synchronisé avec normaliser.ts
const ETATS_NOTION = ["acquise", "a-revoir", "non-demontree"];
const MAX_NOTIONS = 30;
const MAX_CODE = 20_000; // garder synchronisé avec evaluation.py (MAX_CODE)
const DOSSIER_SOLUTIONS = "exercices/code_solution/";

/** La solution possible n'est montrée que pour ces statuts (même règle que correcteur.py, champ_solution). */
const montreSolution = (statut) => statut === "parfait" || statut === "a-ameliorer";

/** Un changement à la fois : { statut } ou { notion: { id, etat } }; null : revenir à la valeur automatique. */
function verifierModification(d) {
  const refus = (m) => {
    throw new HttpsError("invalid-argument", m);
  };
  if (typeof d?.uid !== "string" || !/^[A-Za-z0-9]{1,128}$/.test(d.uid)) refus("Étudiant·e invalide.");
  if (typeof d.exercice !== "string" || !NOM_EXERCICE.test(d.exercice)) refus("Exercice invalide.");
  if (typeof d.commitSha !== "string" || !/^[0-9a-f]{7,64}$/.test(d.commitSha)) refus("Version du code inconnue.");
  const commun = { uid: d.uid, exercice: d.exercice, commitSha: d.commitSha };
  if ((d.statut === undefined) === (d.notion === undefined)) refus("Un seul changement à la fois : le statut ou une notion.");
  if (d.statut !== undefined) {
    if (d.statut !== null && !STATUTS.includes(d.statut)) refus("Statut invalide.");
    return { ...commun, statut: d.statut };
  }
  const { id, etat } = d.notion ?? {};
  if (typeof id !== "string" || !/^[a-z0-9-]{1,80}$/.test(id)) refus("Notion invalide.");
  if (etat !== null && !ETATS_NOTION.includes(etat)) refus("Verdict invalide.");
  return { ...commun, notion: { id, etat } };
}

/** Solution d'un exercice dans le dépôt privé des enseignants, trouvée par le nom du fichier; null si absente. */
async function lireSolution(exercice) {
  const arbre = await github("git/trees/HEAD?recursive=1");
  const element = (arbre?.tree ?? []).find(
    (e) => e.type === "blob" && e.path.startsWith(DOSSIER_SOLUTIONS) && e.path.toLowerCase().endsWith(`/${exercice}.py`),
  );
  if (!element) return null;
  const contenu = await github(`contents/${element.path.split("/").map(encodeURIComponent).join("/")}`);
  const code = contenu ? decoder(contenu) : "";
  return code.trim() ? code.slice(0, MAX_CODE) : null;
}

/** Groupe de l'étudiant·e, s'il est dans la liste de l'enseignant·e. Sinon : refus. */
async function groupeDeLEtudiant(db, prof, uid) {
  const identifiant = (await db.doc(`progression/${uid}`).get()).data()?.identifiant;
  const autorisation = typeof identifiant === "string" ? (await db.doc(`autorisations/${identifiant}`).get()).data() : null;
  if (autorisation?.role !== "etudiant" || !prof.groupes.includes(autorisation.groupe)) {
    throw new HttpsError("permission-denied", "Tu ne peux modifier que les exercices des étudiant·es de tes groupes.");
  }
  return autorisation.groupe;
}

/** Données de l'exercice s'il peut être modifié : consentement à l'IAG, déjà corrigé, même version du code. Sinon : refus. */
function exerciceModifiable(consentement, doc, commitSha) {
  if (consentement.data()?.retroactionIag !== true) {
    throw new HttpsError("failed-precondition", "Cet·te étudiant·e n'a pas accepté la rétroaction par IA : son exercice ne peut pas être modifié.");
  }
  const d = doc.data();
  if (typeof d?.commitSha !== "string") throw new HttpsError("not-found", "Cet exercice n'a pas encore été remis et corrigé.");
  if (d.commitSha !== commitSha) {
    throw new HttpsError("aborted", "L'étudiant·e a remis une nouvelle version entre-temps : ferme cette fenêtre et regarde sa nouvelle version.");
  }
  return d;
}

/** Même transaction, même date que l'exercice : le suivi des enseignants (delta) voit le changement. */
function signalerSuivi(t, db, FieldValue, groupe, uid) {
  t.set(
    db.doc(`suiviGroupes/${groupe}`),
    { etudiants: { [uid]: { majLe: FieldValue.serverTimestamp() } }, majLe: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

const modifierEvaluation = onCall({ ...OPTIONS, secrets: [GITHUB_TOKEN_REGLES] }, async (request) => {
  const prof = await enseignant(request);
  const m = verifierModification(request.data);
  const { db, FieldValue } = charger();

  const groupe = await groupeDeLEtudiant(db, prof, m.uid);
  const ref = db.doc(`progression/${m.uid}/exercices/${m.exercice}`);
  const refConsentement = db.doc(`consentements/${m.uid}`);

  // Vérifié avant la lecture de la solution, puis de nouveau dans la transaction.
  // GitHub est lu hors de la transaction. S'il ne répond pas, le statut est quand même modifié, sans solution possible.
  let solution = null;
  if (m.statut !== undefined) {
    const d = exerciceModifiable(await refConsentement.get(), await ref.get(), m.commitSha);
    if (montreSolution(m.statut ?? d.statut) && typeof d.solutionPossible !== "string") {
      try {
        solution = await lireSolution(m.exercice);
      } catch (e) {
        logger.warn("Solution possible non lue", { exercice: m.exercice, erreur: String(e?.message ?? e) });
      }
    }
  }

  const solutionManquante = await db.runTransaction(async (t) => {
    const [consentement, doc] = await t.getAll(refConsentement, ref);
    const d = exerciceModifiable(consentement, doc, m.commitSha);
    // Une décision prise sur une ancienne version du code ne se mélange pas à celle-ci.
    const ancienne = d.correctionEnseignant?.commitSha === d.commitSha ? d.correctionEnseignant : {};
    const statut = m.statut === undefined ? (ancienne.statut ?? null) : m.statut;
    const notions = { ...ancienne.notions };
    if (m.notion?.etat === null) delete notions[m.notion.id];
    else if (m.notion) notions[m.notion.id] = m.notion.etat;
    if (Object.keys(notions).length > MAX_NOTIONS) throw new HttpsError("invalid-argument", "Trop de notions modifiées.");
    const reste = statut !== null || Object.keys(notions).length > 0;

    const visible = montreSolution(statut ?? d.statut);
    const champs = {
      correctionEnseignant: reste
        ? { commitSha: d.commitSha, le: FieldValue.serverTimestamp(), ...(statut === null ? {} : { statut }), notions }
        : FieldValue.delete(),
      majLe: FieldValue.serverTimestamp(),
    };
    if (m.statut !== undefined) {
      if (!visible) champs.solutionPossible = FieldValue.delete();
      else if (typeof d.solutionPossible !== "string" && solution) champs.solutionPossible = solution;
    }
    t.update(ref, champs);
    // Trace des décisions (qui, quand, sur quelle version) : lue par personne depuis le site, effacée avec l'étudiant·e.
    t.create(db.collection(`progression/${m.uid}/revisions`).doc(), {
      exercice: m.exercice,
      commitSha: d.commitSha,
      ...(m.notion ? { notion: m.notion.id, valeur: m.notion.etat } : { valeur: m.statut }),
      par: prof.identifiant,
      le: FieldValue.serverTimestamp(),
    });
    signalerSuivi(t, db, FieldValue, groupe, m.uid);
    return m.statut !== undefined && visible && typeof d.solutionPossible !== "string" && !solution;
  });
  logger.info("Évaluation modifiée", { par: prof.identifiant, ...m });
  return { solutionManquante };
});

// ── Valider la remarque préparée par l'IAG (écran 13) ────────────────────────

const MAX_REMARQUE = 2000; // garder synchronisé avec normaliser.ts et le site (Validation/validation.ts)
const ACTIONS_REMARQUE = ["publier", "brouillon", "ne-pas-publier"];
/** « aucune » : pas de remarque de l'IAG pour cette version, donc rien à valider. */
const ETATS_REMARQUE = ["en-attente", "validee", "non-publiee"];

function verifierRemarque(d) {
  const refus = (m) => {
    throw new HttpsError("invalid-argument", m);
  };
  if (typeof d?.uid !== "string" || !/^[A-Za-z0-9]{1,128}$/.test(d.uid)) refus("Étudiant·e invalide.");
  if (typeof d.exercice !== "string" || !NOM_EXERCICE.test(d.exercice)) refus("Exercice invalide.");
  if (typeof d.commitSha !== "string" || !/^[0-9a-f]{7,64}$/.test(d.commitSha)) refus("Version du code inconnue.");
  if (!ACTIONS_REMARQUE.includes(d.action)) refus("Action invalide.");
  if (!ETATS_REMARQUE.includes(d.etatVu)) refus("État de la remarque inconnu.");
  const commun = { uid: d.uid, exercice: d.exercice, commitSha: d.commitSha, action: d.action, etatVu: d.etatVu };
  if (d.action === "ne-pas-publier") return commun;
  const remarque = typeof d.remarque === "string" ? d.remarque.trim() : "";
  if (!remarque) refus("La remarque est vide. Pour ne rien montrer à l'étudiant·e, choisis « Ne pas publier ».");
  if (remarque.length > MAX_REMARQUE) refus(`La remarque dépasse ${MAX_REMARQUE} caractères.`);
  return { ...commun, remarque };
}

const traiterRemarque = onCall(OPTIONS, async (request) => {
  const prof = await enseignant(request);
  const r = verifierRemarque(request.data);
  const { db, FieldValue } = charger();
  const groupe = await groupeDeLEtudiant(db, prof, r.uid);
  const ref = db.doc(`progression/${r.uid}/exercices/${r.exercice}`);
  const refBrouillon = db.doc(`progression/${r.uid}/brouillons/${r.exercice}`);

  await db.runTransaction(async (t) => {
    const [consentement, doc, brouillon] = await t.getAll(db.doc(`consentements/${r.uid}`), ref, refBrouillon);
    const d = exerciceModifiable(consentement, doc, r.commitSha);
    if (brouillon.data()?.commitSha !== d.commitSha || !ETATS_REMARQUE.includes(d.remarqueEtat)) {
      throw new HttpsError("not-found", "Il n'y a pas de remarque à valider pour cette version de l'exercice.");
    }
    // Un·e collègue du même groupe (ou un autre onglet) l'a traitée entre-temps : on ne l'écrase pas sans le dire.
    if (d.remarqueEtat !== r.etatVu) {
      throw new HttpsError("aborted", "Cette remarque vient d'être traitée ailleurs : son état a changé. Vérifie-la de nouveau.");
    }
    // Le texte de l'IAG (remarque) reste intact : on peut toujours y revenir.
    if (r.remarque) t.update(refBrouillon, { remarqueEnseignant: r.remarque, modifieLe: FieldValue.serverTimestamp() });
    t.create(db.collection(`progression/${r.uid}/revisions`).doc(), {
      exercice: r.exercice,
      commitSha: d.commitSha,
      action: r.action,
      ...(r.remarque ? { valeur: r.remarque } : {}),
      par: prof.identifiant,
      le: FieldValue.serverTimestamp(),
    });
    if (r.action === "brouillon") return; // rien ne change pour l'étudiant·e
    t.update(ref, {
      remarqueEtat: r.action === "publier" ? "validee" : "non-publiee",
      remarque: r.action === "publier" ? r.remarque : FieldValue.delete(),
      majLe: FieldValue.serverTimestamp(),
    });
    signalerSuivi(t, db, FieldValue, groupe, r.uid);
  });
  logger.info("Remarque traitée", { par: prof.identifiant, uid: r.uid, exercice: r.exercice, action: r.action });
  return { ok: true };
});

// ── Supprimer un étudiant (écran 10) ─────────────────────────────────────────

/**
 * Toutes les données Firebase d'un étudiant, SAUF son autorisation (l'appelant la supprime en dernier) : avancement,
 * consentements, profil, aide-mémoire, journal, rétroactions, évaluations en classe, comptesGithub, comptesTest, index du
 * suivi, cache des dépôts, compte Firebase Auth. Retourne les comptes (uid) trouvés. Toute NOUVELLE collection liée à un étudiant va ici.
 */
async function effacerEtudiant(identifiant) {
  const { app, db, FieldValue, FieldPath } = charger();
  // uid : fiche de progression, profil, compte GitHub ou évaluation (selon ce que l'étudiant a déjà fait sur le site).
  // La valeur est soit l'identifiant du document, soit son champ « uid ».
  const uids = new Set();
  for (const collection of ["progression", "profils", "comptesGithub", "evalParticipants", "evalSoumissions"]) {
    const snap = await db.collection(collection).where("identifiant", "==", identifiant).get();
    snap.forEach((d) => uids.add(["comptesGithub", "evalSoumissions"].includes(collection) ? d.data().uid : d.id));
  }
  for (const uid of [...uids].filter((u) => typeof u === "string" && u)) {
    await db.recursiveDelete(db.doc(`progression/${uid}`));
    await db.recursiveDelete(db.doc(`consentements/${uid}`));
    await db.doc(`profils/${uid}`).delete();
    await db.doc(`aideMemoires/${uid}`).delete();
    await db.doc(`notesAideMemoire/${uid}`).delete();
    const index = await db.collection("suiviGroupes").get();
    for (const d of index.docs) {
      for (const champ of ["etudiants", "consentements"]) if (d.data()[champ]?.[uid]) await d.ref.update(new FieldPath(champ, uid), FieldValue.delete());
    }
    try {
      // app explicite : en production, la seule app est celle de firebase-functions, qui n'est pas l'app par défaut.
      await require("firebase-admin/auth").getAuth(app).deleteUser(uid);
    } catch (e) {
      if (e?.code !== "auth/user-not-found") throw e;
    }
  }
  // Documents retrouvés par le courriel de la session, ou par l'uid (rétroactions).
  const parCourriel = ["journalisation", "retroactions", "comptesTest", "evalSoumissions", "evalParticipants", "evalMachines"];
  for (const collection of parCourriel) {
    const snap = await db.collection(collection).where("identifiant", "==", identifiant).get();
    for (const d of snap.docs) await d.ref.delete();
  }
  for (const uid of uids) {
    const snap = await db.collection("retroactions").where("uid", "==", uid).get();
    for (const d of snap.docs) await d.ref.delete();
  }
  const comptes = await db.collection("comptesGithub").where("identifiant", "==", identifiant).get();
  const ids = new Set(comptes.docs.map((d) => d.id));
  for (const d of comptes.docs) await d.ref.delete();
  // Cache du relais GitHub : les dépôts de cet étudiant seront relus (sans lui) au prochain push.
  const depots = await db.collection("depots").get();
  for (const d of depots.docs) {
    if ((d.data().etudiants ?? []).some((e) => e.identifiant === identifiant || ids.has(String(e.githubId)))) await d.ref.delete();
  }
  return [...uids].filter((u) => typeof u === "string" && u);
}

const supprimerEtudiant = onCall(OPTIONS, async (request) => {
  const prof = await enseignant(request);
  const identifiant = request.data?.identifiant;
  if (typeof identifiant !== "string" || !/^(e-[0-9a-f]{32}|test-[a-z0-9-]{1,60})$/.test(identifiant)) throw new HttpsError("invalid-argument", "Identifiant invalide.");
  const { db, FieldValue } = charger();
  const autorisation = (await db.doc(`autorisations/${identifiant}`).get()).data();
  if (!autorisation) throw new HttpsError("not-found", "Cet·te étudiant·e n'est plus dans la liste.");
  if (autorisation.role !== "etudiant" || !prof.groupes.includes(autorisation.groupe)) {
    throw new HttpsError("permission-denied", "Tu ne peux supprimer que les étudiant·es de tes groupes.");
  }

  const comptes = await effacerEtudiant(identifiant);
  await db.doc(`autorisations/${identifiant}`).delete();
  // Les autres enseignant·es du groupe gardent une copie de la liste : ce champ, qu'ils écoutent, la leur fait relire.
  // Son consentement y est retiré de nouveau : consentementSuivi a pu l'y remettre pendant l'effacement (il ne le peut
  // plus sans autorisation).
  const consentements = Object.fromEntries(comptes.map((uid) => [uid, FieldValue.delete()]));
  await db.doc(`suiviGroupes/${autorisation.groupe}`).set({ retraitLe: FieldValue.serverTimestamp(), ...(comptes.length ? { consentements } : {}) }, { merge: true });
  logger.info("Étudiant supprimé", { par: prof.identifiant, identifiant, groupe: autorisation.groupe, comptes });
  return { supprime: true };
});

// ── Consentement en direct (écrans 8 à 10) ───────────────────────────────────

/**
 * À chaque décision d'un étudiant (accord, refus, retrait), la recopie dans l'index de son groupe, que ses enseignant·es
 * écoutent déjà : suiviGroupes/{groupe}.consentements.{uid} = { iag: bool | null } (null : décision retirée).
 * La décision est relue dans la transaction : les événements peuvent arriver en double ou dans le désordre.
 * Sans consentement, les résultats de l'IAG sont ensuite effacés (effacerResultatsIag). `retry` : un échec passager ne doit pas
 * laisser des données que l'étudiant·e croit effacées.
 */
const consentementSuivi = onDocumentWritten({ document: "consentements/{uid}", region: OPTIONS.region, retry: true }, async (event) => {
  const { uid } = event.params;
  const identifiant = (event.data.after.data() ?? event.data.before.data())?.identifiant;
  if (typeof identifiant !== "string" || !identifiant) return;
  const { db } = charger();
  await db.runTransaction(async (t) => {
    const [autorisation, consentement] = await t.getAll(db.doc(`autorisations/${identifiant}`), db.doc(`consentements/${uid}`));
    const { role, groupe } = autorisation.data() ?? {};
    if (role !== "etudiant" || !groupe) return; // étudiant supprimé : rien ne doit rester de lui
    const iag = consentement.data()?.retroactionIag;
    t.set(db.doc(`suiviGroupes/${groupe}`), { consentements: { [uid]: { iag: typeof iag === "boolean" ? iag : null } } }, { merge: true });
  });
  await effacerResultatsIag(uid, identifiant);
});

/** Exercice tel que le correcteur l'écrit sans consentement (serveur-correction/evaluation.py, champs_exercice) : « Remis », rien d'autre. */
const CHAMPS_IAG = ["statut", "statutLe", "execution", "codeEtudiant", "solutionPossible", "remarque", "correctionEnseignant", "tests"];

/**
 * Consentement retiré ou refusé (loi 25) : efface le code, les statuts, les notions, les remarques, les brouillons et la trace
 * des décisions des enseignant·es. L'exercice reste « Remis », avec sa version et ses dates : une relance de la correction
 * reste possible si l'étudiant·e accepte de nouveau. Le consentement est relu dans la transaction : redonné entre-temps, rien n'est effacé.
 */
async function effacerResultatsIag(uid, identifiant) {
  const { db, FieldValue } = charger();
  const exercicesEffaces = await db.runTransaction(async (t) => {
    const [consentement, autorisation] = await t.getAll(db.doc(`consentements/${uid}`), db.doc(`autorisations/${identifiant}`));
    if (consentement.data()?.retroactionIag === true) return 0;
    const [exercices, brouillons, revisions] = await Promise.all(
      ["exercices", "brouillons", "revisions"].map((c) => t.get(db.collection(`progression/${uid}/${c}`))),
    );
    let n = 0;
    for (const d of exercices.docs) {
      const x = d.data();
      const champs = CHAMPS_IAG.filter((c) => c in x);
      const aEffacer = champs.length || x.notions?.length || x.lignes?.length || x.iagEnAttente === true || (x.remarqueEtat ?? "aucune") !== "aucune";
      if (!aEffacer) continue;
      t.update(d.ref, {
        ...Object.fromEntries(champs.map((c) => [c, FieldValue.delete()])),
        remis: true,
        notions: [],
        lignes: [],
        remarqueEtat: "aucune",
        iagEnAttente: false,
        majLe: FieldValue.serverTimestamp(),
      });
      n += 1;
    }
    for (const d of [...brouillons.docs, ...revisions.docs]) t.delete(d.ref);
    const { role, groupe } = autorisation.data() ?? {};
    if (n && role === "etudiant" && groupe) signalerSuivi(t, db, FieldValue, groupe, uid);
    return n;
  });
  if (exercicesEffaces) logger.info("Résultats de l'IAG effacés (consentement retiré)", { exercices: exercicesEffaces });
}

// ── Créer un compte de test (écrans 10 et 11) ────────────────────────────────

const LOGIN_GITHUB = /^[A-Za-z\d](?:[A-Za-z\d-]{0,38})$/;

/** Forme du champ « identite » (garder synchronisé avec identiteValide, firestore.rules). */
function identiteValide(i) {
  return !!i && i.v === 1 && typeof i.iv === "string" && typeof i.d === "string" && i.d.length <= 2000 && !!i.cles && typeof i.cles === "object" && Object.keys(i.cles).length >= 1;
}

// ── Pseudonymes (écrans 10 et 11) ────────────────────────────────────────────

const pseudonymes = onCall({ ...OPTIONS, secrets: [SECRET_PSEUDONYMES] }, async (request) => {
  await enseignant(request);
  const courriels = request.data?.courriels;
  if (!Array.isArray(courriels) || courriels.length > 500 || !courriels.every((c) => typeof c === "string" && /^[a-z0-9._-]+@cegepmontpetit[.]ca$/.test(c))) {
    throw new HttpsError("invalid-argument", "Au plus 500 adresses du Cégep.");
  }
  return { pseudonymes: Object.fromEntries(courriels.map((c) => [c, pseudonyme(c)])) };
});

/** Un compte GitHub est public : le jeton de n'importe quelle organisation du cours suffit pour le chercher. */
async function jetonRecherche() {
  for (const org of ORGANISATIONS) {
    const jeton = await jetonOrganisation(org).catch((e) => void logger.warn("Application GitHub injoignable", { erreur: String(e) }));
    if (jeton) return jeton;
  }
  throw new HttpsError("unavailable", "GitHub ne répond pas. Réessaie dans quelques instants.");
}

const creerCompteTest = onCall({ ...OPTIONS, secrets: [GITHUB_APP_CLE, SECRET_PSEUDONYMES] }, async (request) => {
  const prof = await enseignant(request);
  const { login, groupe, identite } = request.data ?? {};
  if (typeof login !== "string" || !LOGIN_GITHUB.test(login)) throw new HttpsError("invalid-argument", "Login GitHub invalide.");
  if (!identiteValide(identite)) throw new HttpsError("invalid-argument", "Nom chiffré absent ou invalide.");
  if (typeof groupe !== "string" || !prof.groupes.includes(groupe)) throw new HttpsError("permission-denied", "Choisis un de tes groupes.");

  const reponse = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${await jetonRecherche()}`, "User-Agent": "sn1-comptes-test", "X-GitHub-Api-Version": "2022-11-28" },
    signal: AbortSignal.timeout(8000),
  });
  if (reponse.status === 404) throw new HttpsError("not-found", `Le compte GitHub « ${login} » n'existe pas.`);
  if (!reponse.ok) throw new HttpsError("unavailable", "GitHub ne répond pas. Réessaie dans quelques instants.");
  const profil = await reponse.json();
  const id = profil?.id;
  if (typeof id !== "number") throw new HttpsError("unavailable", "Réponse inattendue de GitHub.");
  const loginGithub = String(profil.login ?? login).toLowerCase();

  const { db, FieldValue } = charger();
  const githubId = pseudonymeGithub(id);
  const existant = (await db.doc(`comptesTest/${githubId}`).get()).data();
  if (existant) throw new HttpsError("already-exists", `Ce compte GitHub est déjà un compte de test (${existant.identifiant}).`);

  // Alias sans nom, pour que la base n'en contienne aucun en clair (32 bits aléatoires : pas de collision réaliste).
  const identifiant = `${PREFIXE_TEST}${randomBytes(4).toString("hex")}`;

  const destinataires = await destinatairesDuGroupe(db, groupe);
  if (!destinataires.length) throw new HttpsError("failed-precondition", "Aucun·e enseignant·e du groupe n'a de clé de chiffrement.");
  const github = { ...(await chiffrerPour({ login: loginGithub }, destinataires)), h: hacheLogin(loginGithub) };

  const lot = db.batch();
  lot.set(db.doc(`comptesTest/${githubId}`), { identifiant, creePar: prof.identifiant, majLe: FieldValue.serverTimestamp() });
  lot.set(db.doc(`autorisations/${identifiant}`), { role: "etudiant", groupe, identite, github, ajouteLe: FieldValue.serverTimestamp() });
  await lot.commit();
  logger.info("Compte de test créé", { par: prof.identifiant, identifiant, groupe });
  return { identifiant, idGithub: id, github };
});

// ── Noms des dépôts (écrans 8 et 9) ──────────────────────────────────────────

const nomsDepots = onCall({ ...OPTIONS, secrets: [SECRET_PSEUDONYMES] }, async (request) => {
  await enseignant(request);
  const chiffres = request.data?.chiffres;
  if (!Array.isArray(chiffres) || chiffres.length > 500 || !chiffres.every((c) => typeof c === "string" && c.length <= 500)) {
    throw new HttpsError("invalid-argument", "Au plus 500 dépôts.");
  }
  return { noms: Object.fromEntries(chiffres.map((c) => [c, dechiffrerDepot(c)]).filter(([, nom]) => nom !== null)) };
});

// ── Supprimer un groupe (écran 19, loi 25) ───────────────────────────────────

/**
 * Administrateurs seulement. Supprime DÉFINITIVEMENT un groupe : chacun de ses étudiants (toutes ses données, voir
 * effacerEtudiant, puis son autorisation), l'index du suivi, le groupe dans la liste de chaque enseignant, puis la
 * fiche du groupe. Les dépôts GitHub ne sont pas touchés. confirmation doit répéter le numéro (écran 19).
 */
const supprimerGroupe = onCall({ ...OPTIONS, timeoutSeconds: 300 }, async (request) => {
  const prof = await enseignant(request);
  if (!prof.admin) throw new HttpsError("permission-denied", "Réservé aux administrateurs.");
  const numero = request.data?.numero;
  if (typeof numero !== "string" || !/^[0-9A-Za-z_-]{1,10}$/.test(numero)) throw new HttpsError("invalid-argument", "Numéro de groupe invalide.");
  if (request.data?.confirmation !== numero) throw new HttpsError("failed-precondition", "Pour confirmer, tape le numéro du groupe.");
  const { db, FieldValue } = charger();

  const etudiants = await db.collection("autorisations").where("role", "==", "etudiant").where("groupe", "==", numero).get();
  let comptes = 0;
  for (const d of etudiants.docs) {
    comptes += (await effacerEtudiant(d.id)).length;
    await d.ref.delete();
  }
  await db.doc(`suiviGroupes/${numero}`).delete();
  const enseignants = await db.collection("autorisations").where("groupes", "array-contains", numero).get();
  for (const d of enseignants.docs) await d.ref.update({ groupes: FieldValue.arrayRemove(numero), ajouteLe: FieldValue.serverTimestamp() });
  await db.doc(`groupes/${numero}`).delete();
  logger.info("Groupe supprimé (loi 25)", { par: prof.identifiant, groupe: numero, etudiants: etudiants.size, comptes, enseignants: enseignants.size });
  return { etudiants: etudiants.size, enseignants: enseignants.size };
});

module.exports = { consentementSuivi, reglesCorrection, relancerCorrection, modifierEvaluation, traiterRemarque, verifierModification, supprimerEtudiant, creerCompteTest, supprimerGroupe, pseudonymes, nomsDepots, cheminParDefaut, verifierDemande };
