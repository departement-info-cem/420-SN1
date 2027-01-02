/**
 * Essai de modifierEvaluation, de traiterRemarque, de supprimerEtudiant et de creerCompteTest (functions/enseignants.js), et du
 * relais GitHub (functions/relais-github.js), contre l'émulateur Firestore : npm run test:fonctions.
 * Aucun projet réel n'est touché; GitHub et Pub/Sub sont simulés.
 */
const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Émulateur requis : npm run test:fonctions");
process.env.GCLOUD_PROJECT = "demo-sn1";
process.env.GITHUB_TOKEN_REGLES = "jeton-de-test";
process.env.GITHUB_WEBHOOK_SECRET = "secret-webhook";
process.env.SECRET_PSEUDONYMES = "x".repeat(64);
const { createHmac, createVerify, generateKeyPairSync } = require("node:crypto");
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.GITHUB_APP_CLE = privateKey.export({ type: "pkcs1", format: "pem" }); // format du fichier .pem de GitHub

// Faux Pub/Sub : garde les messages publiés (relais-github.js le charge au premier appel).
const publies = [];
require("../functions/node_modules/@google-cloud/pubsub");
require.cache[require.resolve("../functions/node_modules/@google-cloud/pubsub")].exports = {
  PubSub: class {
    topic = () => ({ publishMessage: async (m) => (publies.push(JSON.parse(m.data)), "1") });
  },
};

const { modifierEvaluation, traiterRemarque, supprimerEtudiant, creerCompteTest, consentementSuivi } = require("../functions/enseignants.js");
const { avantConnexion } = require("../functions/index.js");
const { relaisGithub } = require("../functions/relais-github.js");
const { pseudonymeGithub } = require("../functions/pseudonyme.js");
const { CLIENT_ID, viderCache } = require("../functions/github-app.js");
const { ORGANISATIONS } = require("../functions/organisations.js");
const { getApps, initializeApp } = require("../functions/node_modules/firebase-admin/lib/app");
const { getFirestore } = require("../functions/node_modules/firebase-admin/lib/firestore");
// Comme en production : firebase-functions crée une app nommée (vérification du jeton), et il n'y a pas d'app par défaut.
const db = getFirestore(getApps()[0] ?? initializeApp({ projectId: "demo-sn1" }, "__FIREBASE_FUNCTIONS_SDK__"));

// Faux serveur Firebase Auth : note les comptes supprimés.
const comptesSupprimes = [];
const serveurAuth = require("node:http").createServer((req, res) => {
  let corps = "";
  req.on("data", (d) => (corps += d));
  req.on("end", () => {
    if (req.url.endsWith("accounts:delete")) comptesSupprimes.push(JSON.parse(corps).localId);
    res.setHeader("Content-Type", "application/json");
    res.end("{}");
  });
});

let githubEnPanne = false;
globalThis.fetch = async (url) => {
  if (githubEnPanne) throw new Error("panne");
  const corps = String(url).includes("/git/trees/")
    ? { tree: [{ type: "blob", path: "exercices/code_solution/R05/r05_cible.py" }] }
    : { encoding: "base64", content: Buffer.from("print('solution')").toString("base64") };
  return { ok: true, status: 200, json: async () => corps, text: async () => "" };
};

const fetchSolution = globalThis.fetch;

/** Faux GitHub pour l'application : installée dans les organisations de « installees » (nom → id). */
function fauxGithubApp(installees, { appEnPanne = false } = {}) {
  viderCache();
  const appels = [];
  const json = (status, corps) => ({ ok: status < 400, status, json: async () => corps });
  globalThis.fetch = async (url, { headers, method = "GET", body } = {}) => {
    const chemin = String(url).replace("https://api.github.com", "");
    const jeton = headers.Authorization.replace("Bearer ", "");
    appels.push(`${method} ${chemin} ${jeton.includes(".") ? "app" : jeton}`);
    if (chemin.endsWith("/installation") || chemin.startsWith("/app/")) {
      if (appEnPanne) return json(500);
      const [entete, corps, signature] = jeton.split(".");
      assert.ok(createVerify("RSA-SHA256").update(`${entete}.${corps}`).verify(publicKey, signature, "base64url"));
      assert.equal(JSON.parse(Buffer.from(corps, "base64url")).iss, CLIENT_ID);
    }
    if (chemin.endsWith("/installation")) {
      const id = installees[chemin.split("/")[2]];
      return id ? json(200, { id }) : json(404);
    }
    if (chemin.startsWith("/app/installations/")) {
      assert.deepEqual(JSON.parse(body), { permissions: { metadata: "read" } });
      return json(201, { token: `jeton-${chemin.split("/")[3]}`, expires_at: new Date(Date.now() + 3600_000).toISOString() });
    }
    if (chemin.includes("/collaborators")) return json(200, [{ id: 42, login: "eleve", type: "User" }]);
    if (chemin.startsWith("/users/")) return json(200, { id: 77, login: "testeur" });
    throw new Error(`appel imprévu : ${chemin}`);
  };
  return appels;
}

/** Envoie un push au relais, signé comme GitHub; retourne le code HTTP. */
async function pousser({ org, id, installation, secret = "secret-webhook", fichiers = ["R05/r05_cible.py"] }) {
  const corps = {
    ref: "refs/heads/main", after: SHA, commits: [{ modified: fichiers }], head_commit: { timestamp: "2026-12-30T10:00:00Z" },
    repository: { id, full_name: `${org}/devoir-eleve`, default_branch: "main", owner: { login: org } },
    sender: { type: "User" }, ...(installation ? { installation: { id: installation } } : {}),
  };
  const rawBody = Buffer.from(JSON.stringify(corps));
  const entetes = {
    "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`,
    "x-github-event": "push", "x-github-delivery": "livraison-1",
  };
  return new Promise((ok, non) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, send() { ok(this.code); }, on() {}, setHeader() {}, getHeader() {} };
    Promise.resolve(relaisGithub({ method: "POST", body: corps, rawBody, headers: entetes, get: (n) => entetes[n.toLowerCase()] }, res)).catch(non);
  });
}

const PROF = "prof.a@cegepmontpetit.ca";
const ELEVE = `e-${"1".repeat(32)}`;
const SHA = "a".repeat(40);
const ref = db.doc("progression/eleve1/exercices/r05_cible");
const appeler = (data, identifiant = PROF) =>
  modifierEvaluation.run({ data: { uid: "eleve1", exercice: "r05_cible", commitSha: SHA, ...data }, auth: { uid: "x", token: { identifiant } } });
const refBrouillon = db.doc("progression/eleve1/brouillons/r05_cible");
const remarque = (data, identifiant = PROF) =>
  traiterRemarque.run({ data: { uid: "eleve1", exercice: "r05_cible", commitSha: SHA, etatVu: "en-attente", ...data }, auth: { uid: "x", token: { identifiant } } });
const lire = async () => (await ref.get()).data();
const refuse = (promesse, code) => assert.rejects(promesse, (e) => e.code === code || assert.fail(`${e.code} : ${e.message}`));

async function preparer() {
  githubEnPanne = false;
  globalThis.fetch = fetchSolution;
  publies.length = 0;
  await db.recursiveDelete(db.doc("progression/eleve1"));
  await db.doc(`autorisations/${PROF}`).set({ role: "enseignant", groupes: ["1110"] });
  await db.doc("autorisations/prof.b@cegepmontpetit.ca").set({ role: "enseignant", groupes: ["1120"] });
  await db.doc(`autorisations/${ELEVE}`).set({ role: "etudiant", groupe: "1110" });
  await db.doc("progression/eleve1").set({ identifiant: ELEVE });
  await db.doc("consentements/eleve1").set({ identifiant: ELEVE, retroactionIag: true });
  await db.doc("suiviGroupes/1110").set({ etudiants: { eleve1: { depotChiffre: "v1.depot" }, autre: { depotChiffre: "v1.autre" } } });
  await ref.set({ rencontre: 5, remis: true, commitSha: SHA, statut: "erreur", notions: [{ id: "while", etat: "a-revoir" }], codeEtudiant: "x", remarqueEtat: "en-attente" });
  await refBrouillon.set({ commitSha: SHA, remarque: "Texte de l'IAG", lignes: [], notions: [] });
}

const essais = {
  "relais : deux organisations acceptées, chacune avec son propre jeton; l'étudiant est reconnu": async () => {
    ORGANISATIONS.push("Org-Collegue");
    try {
      const appels = fauxGithubApp({});
      await db.doc(`comptesGithub/${pseudonymeGithub(42)}`).set({ uid: "eleve1", identifiant: ELEVE });
      assert.equal(await pousser({ org: "kevinleduc-cem", id: 101, installation: 1 }), 202);
      assert.equal(await pousser({ org: "org-collegue", id: 102, installation: 2 }), 202); // casse différente
      assert.deepEqual(appels.filter((a) => a.includes("collaborators")).map((a) => a.split(" ").pop()), ["jeton-1", "jeton-2"]);
      assert.deepEqual(publies.map((m) => [m.depot, m.etudiants[0].uid]), [["kevinleduc-cem/devoir-eleve", "eleve1"], ["org-collegue/devoir-eleve", "eleve1"]]);
      assert.equal((await lire()).recuSha, SHA);
    } finally {
      ORGANISATIONS.pop();
    }
  },
  "relais : fichier de réponses .md publié, sans marque « En correction »; README ignoré": async () => {
    fauxGithubApp({});
    await db.doc(`comptesGithub/${pseudonymeGithub(42)}`).set({ uid: "eleve1", identifiant: ELEVE });
    const envoi = { org: "kevinleduc-cem", id: 107, installation: 1 };
    assert.equal(await pousser({ ...envoi, fichiers: ["README.md", "R01/r01_expressions.md"] }), 202);
    assert.deepEqual(publies.map((m) => m.fichiers), [["R01/r01_expressions.md"]]);
    assert.equal((await db.doc("progression/eleve1/exercices/r01_expressions").get()).exists, false);
    assert.equal(await pousser({ ...envoi, fichiers: ["README.md"] }), 204);
  },
  "relais : organisation inconnue ignorée sans rien publier; mauvaise signature refusée": async () => {
    const appels = fauxGithubApp({ intrus: 9 });
    assert.equal(await pousser({ org: "intrus", id: 103, installation: 9 }), 204);
    assert.equal(await pousser({ org: "kevinleduc-cem", id: 104, installation: 1, secret: "autre" }), 401);
    assert.deepEqual([appels, publies], [[], []]);
  },
  "relais : application en panne ou non installée : 500 (la livraison peut être renvoyée), rien n'est publié": async () => {
    fauxGithubApp({ "kevinleduc-cem": 1 }, { appEnPanne: true });
    assert.equal(await pousser({ org: "kevinleduc-cem", id: 105, installation: 1 }), 500);
    fauxGithubApp({});
    assert.equal(await pousser({ org: "kevinleduc-cem", id: 106 }), 500);
    assert.deepEqual(publies, []);
  },
  "compte de test : le login est cherché avec l'application; refus clair si elle n'est installée nulle part": async () => {
    const identite = { v: 1, iv: "a", d: "b", cles: { x: "y" } };
    const creer = () => creerCompteTest.run({ data: { login: "testeur", groupe: "1110", identite }, auth: { uid: "x", token: { identifiant: PROF } } });
    const appels = fauxGithubApp({ "kevinleduc-cem": 1 });
    // Aucune clé de chiffrement d'enseignant·e dans la base d'essai : refus attendu, après la recherche du login.
    await refuse(creer(), "failed-precondition");
    assert.equal(appels.pop(), "GET /users/testeur jeton-1");
    fauxGithubApp({});
    await refuse(creer(), "unavailable");
  },
  "suppression d'un compte de test : données, compte Firebase Auth et autorisation": async () => {
    await new Promise((ok) => serveurAuth.listen(0, "127.0.0.1", ok));
    process.env.FIREBASE_AUTH_EMULATOR_HOST = `127.0.0.1:${serveurAuth.address().port}`;
    try {
      const identifiant = "test-0a1b2c3d";
      await db.doc(`autorisations/${identifiant}`).set({ role: "etudiant", groupe: "1110" });
      await db.doc("comptesTest/gh-1").set({ identifiant });
      await db.doc("comptesGithub/gh-1").set({ identifiant, uid: "uidTest" });
      await db.doc("progression/uidTest/exercices/r05_cible").set({ remis: true });
      await db.doc("aideMemoires/uidTest").set({ identifiant });
      await db.doc("notesAideMemoire/uidTest").set({ identifiant, notes: { a: "note" } });
      await db.doc("suiviGroupes/1110").set({ consentements: { uidTest: { iag: true }, autre: { iag: false } } }, { merge: true });
      await supprimerEtudiant.run({ data: { identifiant }, auth: { uid: "x", token: { identifiant: PROF } } });
      assert.deepEqual(comptesSupprimes, ["uidTest"]);
      for (const chemin of [`autorisations/${identifiant}`, "comptesTest/gh-1", "comptesGithub/gh-1", "progression/uidTest/exercices/r05_cible", "aideMemoires/uidTest", "notesAideMemoire/uidTest"]) {
        assert.equal((await db.doc(chemin).get()).exists, false, chemin);
      }
      // Signalé aux autres enseignant·es du groupe, sans toucher au reste de l'index.
      const index = (await db.doc("suiviGroupes/1110").get()).data();
      assert.ok(index.retraitLe.toMillis() > 0);
      assert.equal(index.etudiants.autre.depotChiffre, "v1.autre");
      assert.deepEqual(index.consentements, { autre: { iag: false } });
    } finally {
      delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
      serveurAuth.close();
      serveurAuth.closeAllConnections();
    }
  },
  "connexion : l'uid est noté dans la fiche de l'étudiant, une seule fois": async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => [] }); // aucune adresse du Cégep : compte de test
    const fiche = db.doc("autorisations/test-0a1b2c3e");
    await fiche.set({ role: "etudiant", groupe: "1110" });
    await db.doc(`comptesTest/${pseudonymeGithub(78)}`).set({ identifiant: "test-0a1b2c3e" });
    const connecter = () =>
      avantConnexion.run({ data: { uid: "uid78" }, credential: { providerId: "github.com", accessToken: "x" }, additionalUserInfo: { profile: { id: 78, login: "nouveau" } } });
    assert.equal((await connecter()).sessionClaims.identifiant, "test-0a1b2c3e");
    const premiere = (await fiche.get()).data();
    assert.equal(premiere.uid, "uid78"); // même si aucun·e enseignant·e n'a de clé pour le nom GitHub
    assert.ok(premiere.ajouteLe);
    await connecter();
    assert.ok((await fiche.get()).data().ajouteLe.isEqual(premiere.ajouteLe));
  },
  "consentement retiré : code, statuts, remarques et brouillons effacés; l'exercice reste « Remis »": async () => {
    const signaler = () => consentementSuivi.run({ params: { uid: "eleve1" }, data: { before: { data: () => ({ identifiant: ELEVE, retroactionIag: true }) }, after: { data: () => undefined } } });
    const fiche = db.doc("progression/eleve1");
    await ref.set({
      rencontre: 5, remis: true, commitSha: SHA, chemin: "R05/r05_cible.py", premierDepotLe: new Date(0), statut: "parfait", statutLe: new Date(0), execution: { etat: "ok" },
      notions: [{ id: "while", etat: "acquise" }], lignes: [{ ligne: 1, type: "erreur", source: "iag" }], codeEtudiant: "x", solutionPossible: "y", remarque: "Bravo",
      remarqueEtat: "validee", iagEnAttente: false, correctionEnseignant: { commitSha: SHA, statut: "parfait", notions: {} },
    });
    const dejaRemis = fiche.collection("exercices").doc("r05_autre");
    await dejaRemis.set({ rencontre: 5, remis: true, commitSha: SHA, notions: [], lignes: [], remarqueEtat: "aucune", iagEnAttente: false });
    await fiche.collection("revisions").add({ exercice: "r05_cible", valeur: "Bravo", par: PROF });
    await fiche.collection("questionnaires").doc("r05").set({ donnees: "{}" });
    await db.doc("progression/autre/exercices/r05_cible").set({ statut: "parfait", codeEtudiant: "z" });

    await signaler(); // consentement toujours donné : événement en retard, rien n'est effacé
    assert.equal((await lire()).codeEtudiant, "x");

    await db.doc("consentements/eleve1").delete();
    await signaler();
    const { majLe, premierDepotLe, ...reste } = await lire();
    assert.ok(majLe && premierDepotLe);
    assert.deepEqual(reste, { rencontre: 5, remis: true, commitSha: SHA, chemin: "R05/r05_cible.py", notions: [], lignes: [], remarqueEtat: "aucune", iagEnAttente: false });
    assert.equal((await refBrouillon.get()).exists, false);
    assert.equal((await fiche.collection("revisions").get()).size, 0);
    // Rien d'autre ne change : exercice déjà « Remis », questionnaires, autres étudiant·es.
    assert.equal((await dejaRemis.get()).data().majLe, undefined);
    assert.ok((await fiche.collection("questionnaires").doc("r05").get()).exists);
    assert.equal((await db.doc("progression/autre/exercices/r05_cible").get()).data().codeEtudiant, "z");
    const index = (await db.doc("suiviGroupes/1110").get()).data();
    assert.ok(index.etudiants.eleve1.majLe); // le suivi des enseignant·es voit le changement
    assert.equal(index.etudiants.eleve1.depotChiffre, "v1.depot");
    await signaler(); // événement en double
    assert.ok((await lire()).majLe.isEqual(majLe));
  },
  "consentement : chaque décision est recopiée dans l'index du groupe, sans rien changer d'autre": async () => {
    const instantane = (d) => ({ data: () => d });
    const signaler = (avant, apres) => consentementSuivi.run({ params: { uid: "eleve1" }, data: { before: instantane(avant), after: instantane(apres) } });
    const index = async () => (await db.doc("suiviGroupes/1110").get()).data();
    const doc = db.doc("consentements/eleve1");
    const oui = { identifiant: ELEVE, retroactionIag: true };
    const non = { identifiant: ELEVE, retroactionIag: false };
    await signaler(undefined, oui);
    assert.deepEqual((await index()).consentements, { eleve1: { iag: true } });
    assert.equal((await index()).etudiants.eleve1.depotChiffre, "v1.depot");
    await doc.set(non);
    await signaler(undefined, oui); // événement en retard : c'est la décision actuelle qui compte
    assert.deepEqual((await index()).consentements, { eleve1: { iag: false } });
    await doc.delete();
    await signaler(non, undefined);
    assert.deepEqual((await index()).consentements, { eleve1: { iag: null } });
    // Étudiant supprimé entre-temps : rien n'est écrit.
    await db.doc("suiviGroupes/1110").set({});
    await db.doc(`autorisations/${ELEVE}`).delete();
    await signaler(oui, undefined);
    assert.deepEqual(await index(), {});
  },
  "statut : la valeur automatique reste, la solution est copiée, le suivi est signalé": async () => {
    assert.deepEqual(await appeler({ statut: "parfait" }), { solutionManquante: false });
    const d = await lire();
    assert.equal(d.statut, "erreur");
    assert.equal(d.correctionEnseignant.statut, "parfait");
    assert.equal(d.correctionEnseignant.commitSha, SHA);
    assert.equal(d.solutionPossible, "print('solution')");
    assert.equal(JSON.stringify(d).includes(PROF), false); // l'étudiant lit ce document
    const index = (await db.doc("suiviGroupes/1110").get()).data();
    assert.equal(index.etudiants.eleve1.depotChiffre, "v1.depot");
    assert.equal(index.etudiants.autre.depotChiffre, "v1.autre");
    assert.equal(index.etudiants.eleve1.majLe.toMillis(), d.majLe.toMillis());
    const revisions = (await db.collection("progression/eleve1/revisions").get()).docs.map((x) => x.data());
    assert.equal(revisions.length, 1);
    assert.equal(revisions[0].par, PROF);
  },
  "notion et statut se cumulent; tout rétablir efface la décision et la solution": async () => {
    await appeler({ notion: { id: "while", etat: "acquise" } });
    await appeler({ statut: "a-ameliorer" });
    let c = (await lire()).correctionEnseignant;
    assert.deepEqual([c.statut, c.notions], ["a-ameliorer", { while: "acquise" }]);
    await appeler({ notion: { id: "while", etat: null } });
    c = (await lire()).correctionEnseignant;
    assert.deepEqual([c.statut, c.notions], ["a-ameliorer", {}]);
    await appeler({ statut: null });
    const d = await lire();
    assert.equal(d.correctionEnseignant, undefined);
    assert.equal(d.solutionPossible, undefined);
  },
  "passer à « En erreur » retire la solution; GitHub en panne n'empêche pas le changement": async () => {
    await ref.update({ statut: "parfait", solutionPossible: "s" });
    await appeler({ statut: "erreur" });
    assert.equal((await lire()).solutionPossible, undefined);
    githubEnPanne = true;
    assert.deepEqual(await appeler({ statut: "a-ameliorer" }), { solutionManquante: true });
    assert.equal((await lire()).correctionEnseignant.statut, "a-ameliorer");
  },
  "une ancienne décision ne se mélange pas à une nouvelle version": async () => {
    await ref.update({ correctionEnseignant: { commitSha: "b".repeat(40), statut: "parfait", notions: { x: "acquise" } } });
    await appeler({ notion: { id: "while", etat: "acquise" } });
    const c = (await lire()).correctionEnseignant;
    assert.deepEqual([c.statut, c.notions, c.commitSha], [undefined, { while: "acquise" }, SHA]);
  },
  "refus : autre groupe, étudiant, sans consentement, version dépassée, exercice absent, demande invalide": async () => {
    await refuse(appeler({ statut: "parfait" }, "prof.b@cegepmontpetit.ca"), "permission-denied");
    await refuse(appeler({ statut: "parfait" }, ELEVE), "unauthenticated"); // un pseudonyme n'est pas une adresse d'enseignant·e
    await refuse(appeler({ statut: "parfait", commitSha: "c".repeat(40) }), "aborted");
    await refuse(appeler({ statut: "parfait", exercice: "r05_devine" }), "not-found");
    for (const d of [{}, { statut: "bravo" }, { notion: { id: "a.b", etat: "acquise" } }, { notion: { id: "a", etat: "x" } }, { statut: null, notion: { id: "a", etat: null } }, { statut: "parfait", uid: "a/b" }]) {
      await refuse(appeler(d), "invalid-argument");
    }
    for (const choix of [{ retroactionIag: false }, null]) {
      if (choix) await db.doc("consentements/eleve1").set(choix);
      else await db.doc("consentements/eleve1").delete();
      await refuse(appeler({ statut: "parfait" }), "failed-precondition");
      await refuse(appeler({ notion: { id: "while", etat: "acquise" } }), "failed-precondition");
    }
    assert.equal((await lire()).correctionEnseignant, undefined);
  },
  "remarque : publiée, puis retirée; le texte de l'IAG reste dans le brouillon": async () => {
    await remarque({ action: "publier", remarque: "  Bravo!\nContinue.  " });
    let d = await lire();
    assert.deepEqual([d.remarqueEtat, d.remarque], ["validee", "Bravo!\nContinue."]);
    assert.equal(JSON.stringify(d).includes(PROF), false); // l'étudiant lit ce document
    const b = (await refBrouillon.get()).data();
    assert.deepEqual([b.remarque, b.remarqueEnseignant], ["Texte de l'IAG", "Bravo!\nContinue."]);
    const index = (await db.doc("suiviGroupes/1110").get()).data();
    assert.equal(index.etudiants.eleve1.majLe.toMillis(), d.majLe.toMillis());
    assert.equal(index.etudiants.eleve1.depotChiffre, "v1.depot");
    await remarque({ action: "ne-pas-publier", etatVu: "validee" });
    d = await lire();
    assert.deepEqual([d.remarqueEtat, d.remarque], ["non-publiee", undefined]);
    assert.equal((await db.collection("progression/eleve1/revisions").get()).size, 2);
  },
  "exercice sans numéro de rencontre (sciences_nature) : accepté": async () => {
    await db.doc("progression/eleve1/exercices/sciences_nature").set(await lire());
    await db.doc("progression/eleve1/brouillons/sciences_nature").set((await refBrouillon.get()).data());
    await remarque({ exercice: "sciences_nature", action: "publier", remarque: "Bravo" });
    await appeler({ exercice: "sciences_nature", notion: { id: "while", etat: "acquise" } });
    assert.equal((await db.doc("progression/eleve1/exercices/sciences_nature").get()).data().remarqueEtat, "validee");
  },
  "remarque : un brouillon ne change rien pour l'étudiant·e": async () => {
    const avant = await lire();
    await remarque({ action: "brouillon", remarque: "À revoir demain" });
    assert.deepEqual(await lire(), avant);
    assert.equal((await refBrouillon.get()).data().remarqueEnseignant, "À revoir demain");
  },
  "remarque refusée : autre groupe, étudiant, déjà traitée, version dépassée, sans brouillon, sans consentement, invalide": async () => {
    const ok = { action: "publier", remarque: "Bravo" };
    await refuse(remarque(ok, "prof.b@cegepmontpetit.ca"), "permission-denied");
    await refuse(remarque(ok, ELEVE), "unauthenticated");
    await refuse(remarque({ ...ok, etatVu: "validee" }), "aborted");
    await refuse(remarque({ ...ok, commitSha: "c".repeat(40) }), "aborted");
    for (const d of [{}, { action: "effacer" }, { action: "publier", remarque: "  " }, { action: "publier", remarque: "x".repeat(2001) }, { ...ok, etatVu: "aucune" }, { ...ok, uid: "a/b" }]) {
      await refuse(remarque(d), "invalid-argument");
    }
    await refBrouillon.update({ commitSha: "b".repeat(40) });
    await refuse(remarque(ok), "not-found");
    await refBrouillon.update({ commitSha: SHA });
    await db.doc("consentements/eleve1").set({ retroactionIag: false });
    await refuse(remarque(ok), "failed-precondition");
    const d = await lire();
    assert.deepEqual([d.remarqueEtat, d.remarque], ["en-attente", undefined]);
  },
};

(async () => {
  let echecs = 0;
  for (const [nom, essai] of Object.entries(essais)) {
    try {
      await preparer();
      await essai();
      console.log(`✔ ${nom}`);
    } catch (e) {
      echecs += 1;
      console.error(`✖ ${nom}\n`, e);
    }
  }
  console.log(`${Object.keys(essais).length - echecs} réussis, ${echecs} échec(s)`);
  process.exit(echecs ? 1 : 0);
})();
