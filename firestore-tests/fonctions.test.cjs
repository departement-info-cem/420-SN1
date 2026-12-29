/**
 * Essai de modifierEvaluation, de traiterRemarque et de supprimerEtudiant (functions/enseignants.js) contre l'émulateur Firestore : npm run test:fonctions.
 * Aucun projet réel n'est touché; GitHub (solution possible) est simulé.
 */
const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Émulateur requis : npm run test:fonctions");
process.env.GCLOUD_PROJECT = "demo-sn1";
process.env.GITHUB_TOKEN_REGLES = "jeton-de-test";

const { modifierEvaluation, traiterRemarque, supprimerEtudiant } = require("../functions/enseignants.js");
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
  "suppression d'un compte de test : données, compte Firebase Auth et autorisation": async () => {
    await new Promise((ok) => serveurAuth.listen(0, "127.0.0.1", ok));
    process.env.FIREBASE_AUTH_EMULATOR_HOST = `127.0.0.1:${serveurAuth.address().port}`;
    try {
      const identifiant = "test-0a1b2c3d";
      await db.doc(`autorisations/${identifiant}`).set({ role: "etudiant", groupe: "1110" });
      await db.doc("comptesTest/gh-1").set({ identifiant });
      await db.doc("comptesGithub/gh-1").set({ identifiant, uid: "uidTest" });
      await db.doc("progression/uidTest/exercices/r05_cible").set({ remis: true });
      await supprimerEtudiant.run({ data: { identifiant }, auth: { uid: "x", token: { identifiant: PROF } } });
      assert.deepEqual(comptesSupprimes, ["uidTest"]);
      for (const chemin of [`autorisations/${identifiant}`, "comptesTest/gh-1", "comptesGithub/gh-1", "progression/uidTest/exercices/r05_cible"]) {
        assert.equal((await db.doc(chemin).get()).exists, false, chemin);
      }
    } finally {
      delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
      serveurAuth.close();
      serveurAuth.closeAllConnections();
    }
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
