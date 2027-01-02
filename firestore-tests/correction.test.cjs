/**
 * Parcours d'une remise contre l'émulateur Firestore : npm run test:correction.
 *   push → relais-github.js → preparer-correction.js → (serveur de correction) → serveurs.js → resultats.js
 * Aucun projet réel n'est touché; GitHub et Pub/Sub sont simulés, et le serveur de correction est joué par les essais.
 */
const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Émulateur requis : npm run test:correction");
process.env.GCLOUD_PROJECT = "demo-sn1";
process.env.GITHUB_WEBHOOK_SECRET = "secret-webhook";
process.env.SECRET_PSEUDONYMES = "x".repeat(64);
const { createHmac, generateKeyPairSync, createHash } = require("node:crypto");
process.env.GITHUB_APP_CLE = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs1", format: "pem" });

// ── Faux Pub/Sub : les sujets et les abonnements doivent exister, comme chez Google ──
let sujets, abonnements, publies;
const erreur = (code) => Object.assign(new Error(`code ${code}`), { code });
require("../functions/node_modules/@google-cloud/pubsub");
require.cache[require.resolve("../functions/node_modules/@google-cloud/pubsub")].exports = {
  PubSub: class {
    async createTopic({ name, messageStoragePolicy }) {
      if (sujets.has(name)) throw erreur(6);
      assert.deepEqual(messageStoragePolicy.allowedPersistenceRegions, ["northamerica-northeast1"]);
      sujets.add(name);
    }
    topic = (nom) => ({
      createSubscription: async (id) => {
        if (!sujets.has(nom)) throw erreur(5);
        if (abonnements.has(id)) throw erreur(6);
        abonnements.add(id);
      },
      publishMessage: async ({ data }) => {
        if (!sujets.has(nom)) throw erreur(5);
        publies.push({ sujet: nom, brut: data.toString(), ...JSON.parse(data) });
        return "1";
      },
    });
  },
};

const { relaisGithub } = require("../functions/relais-github.js");
const { preparer, exerciceDuFichier } = require("../functions/preparer-correction.js");
const { serveurCorrection, reveillerDemande } = require("../functions/serveurs.js");
const { relancerCorrection } = require("../functions/enseignants.js");
const { pseudonymeGithub, sceller, desceller } = require("../functions/pseudonyme.js");
const { viderCache } = require("../functions/github-app.js");
const { viderGabarits } = require("../functions/depots.js");
const { ORGANISATIONS } = require("../functions/organisations.js");
const { getApps, initializeApp } = require("../functions/node_modules/firebase-admin/lib/app");
const { getFirestore, Timestamp } = require("../functions/node_modules/firebase-admin/lib/firestore");
const db = getFirestore(getApps()[0] ?? initializeApp());

// ── Faux GitHub ──
const SHA = "a".repeat(40), SHA2 = "b".repeat(40);
const ORG = "kevinleduc-cem", DEPOT = `${ORG}/devoir-eleve-login`, GABARIT = `${ORG}/devoir`;
const empreinteGit = (t) => createHash("sha1").update(t).digest("hex");
let depots, appelsGithub, github;
globalThis.fetch = async (url, { headers, method = "GET", body } = {}) => {
  const chemin = String(url).replace("https://api.github.com", "");
  const jeton = headers.Authorization.replace("Bearer ", "");
  appelsGithub.push(`${method} ${chemin} ${jeton.includes(".") ? "app" : jeton}`);
  const rep = (status, corps) => ({ ok: status < 400, status, json: async () => corps, text: async () => corps });
  if (github.panne) return rep(500);
  let m;
  if (chemin.endsWith("/installation")) return github.installee ? rep(200, { id: 1 }) : rep(404);
  if ((m = /^\/app\/installations\/(\d+)/.exec(chemin))) {
    const droits = JSON.parse(body).permissions.contents ? "code" : "meta";
    return rep(201, { token: `${droits}-${m[1]}`, expires_at: new Date(Date.now() + 3600_000).toISOString() });
  }
  if (chemin.includes("/collaborators")) return rep(200, github.equipe.map((id) => ({ id, login: "eleve-login", type: "User" })));
  const [, org, nom, ...reste] = chemin.slice(6).split("?")[0].match(/^\/?([^/]+)\/([^/]+)\/?(.*)$/);
  const depot = depots[`${org}/${nom}`];
  assert.ok(jeton.startsWith("code-"), "jeton sans droit de lecture du code");
  if (!depot) return rep(404);
  if (!reste[0]) return rep(200, { full_name: `${org}/${nom}`, ...(depot.gabarit ? { template_repository: { full_name: depot.gabarit, default_branch: "main" } } : {}) });
  if ((m = /^git\/trees\/(.+)$/.exec(reste[0]))) {
    const fichiers = depot[m[1]];
    return fichiers ? rep(200, { tree: Object.entries(fichiers).map(([path, t]) => ({ type: "blob", path, sha: empreinteGit(t) })) }) : rep(404);
  }
  m = /^git\/blobs\/(.+)$/.exec(reste[0]);
  return rep(200, Object.values(depot).filter((v) => typeof v === "object").flatMap(Object.values).find((t) => empreinteGit(t) === m[1]));
};

// ── Outils ──
const PROF = "prof.a@cegepmontpetit.ca";
const ELEVE = `e-${"1".repeat(32)}`, ELEVE2 = `e-${"2".repeat(32)}`;
const CHEMIN = "R05/r05_cible.py";
const CODE = "print('bravo')\n";

function appelHttp(fonction, corps, entetes = {}) {
  const rawBody = Buffer.from(JSON.stringify(corps));
  return new Promise((ok, non) => {
    const res = {
      code: 200, status(c) { this.code = c; return this; }, send() { ok({ code: this.code }); }, json(j) { ok({ code: this.code, corps: j }); },
      on() {}, setHeader() {}, getHeader() {},
    };
    Promise.resolve(fonction({ method: "POST", body: corps, rawBody, headers: entetes, get: (n) => entetes[n.toLowerCase()] }, res)).catch(non);
  });
}

async function pousser({ org = ORG, sha = SHA, le = "2026-12-30T10:00:00Z", fichiers = [CHEMIN], secret = "secret-webhook" } = {}) {
  const corps = {
    ref: "refs/heads/main", after: sha, commits: [{ modified: fichiers }], head_commit: { timestamp: le },
    repository: { id: 101, full_name: `${org}/devoir-eleve-login`, default_branch: "main", owner: { login: org } },
    sender: { type: "User" }, installation: { id: 1 },
  };
  const signature = `sha256=${createHmac("sha256", secret).update(Buffer.from(JSON.stringify(corps))).digest("hex")}`;
  return (await appelHttp(relaisGithub, corps, { "x-hub-signature-256": signature, "x-github-event": "push", "x-github-delivery": "livraison-1" })).code;
}

const messages = (sujet) => publies.filter((m) => m.sujet === sujet);
/** Ce que fait la file « push-recus » : livre les messages à preparerCorrection. */
async function livrer() {
  const recus = messages("push-recus");
  publies = publies.filter((m) => m.sujet !== "push-recus");
  for (const m of recus) await preparer(m);
  return messages("corrections");
}
const remettre = async (o) => {
  publies = publies.filter((m) => m.sujet !== "corrections");
  assert.equal(await pousser(o), 202);
  return (await livrer()).at(-1);
};
const serveur = (action, champs) => appelHttp(serveurCorrection, { action, ...champs });
const RESULTAT = {
  statut: "parfait", execution: { etat: "ok" }, solution: "print('solution')", lignes: [{ ligne: 1, type: "amelioration", source: "iag" }],
  notions: [{ id: "while", etat: "acquise" }],
  brouillon: { remarque: "Bravo", lignes: [{ ligne: 1, type: "amelioration", explication: "Texte" }], notions: [{ id: "while", etat: "acquise", justification: "ok" }] },
};
const rendre = (m, champs = {}) => serveur("resultat", { numero: m.numero, code: m.code, ...RESULTAT, ...champs });
const doc = async (chemin) => (await db.doc(chemin).get()).data();
const exercice = (uid = "eleve1", id = "r05_cible") => doc(`progression/${uid}/exercices/${id}`);
const brouillon = (uid = "eleve1") => doc(`progression/${uid}/brouillons/r05_cible`);
const consentir = (uid, identifiant, oui) => db.doc(`consentements/${uid}`).set({ identifiant, retroactionIag: oui });
const relancer = (d = {}) => relancerCorrection.run({ data: { groupes: ["1110"], ...d }, auth: { uid: "x", token: { identifiant: PROF } } });
/** « Remis » et rien d'autre : aucune trace du code ni de l'IAG. */
function estRemis(x, sha = SHA) {
  assert.equal(x.remis, true);
  assert.equal(x.commitSha, sha);
  for (const c of ["statut", "statutLe", "execution", "codeEtudiant", "solutionPossible", "remarque", "correctionEnseignant", "recuSha"]) assert.equal(x[c], undefined, c);
  assert.deepEqual([x.notions, x.lignes, x.remarqueEtat, x.iagEnAttente], [[], [], "aucune", false]);
}

async function preparerBase() {
  viderCache();
  viderGabarits();
  sujets = new Set(["push-recus"]);
  if (!abonnements) abonnements = new Set();
  else sujets.add("corrections"); // l'abonnement n'est vérifié qu'une fois par instance
  publies = [];
  appelsGithub = [];
  github = { equipe: [42], installee: true, panne: false };
  depots = {
    [GABARIT]: { main: { [CHEMIN]: "# à faire\n", "R05/r05_autre.py": "# à faire\n" } },
    [DEPOT]: { gabarit: GABARIT, [SHA]: { [CHEMIN]: CODE, "R05/r05_autre.py": "# à faire\n" }, [SHA2]: { [CHEMIN]: "print('mieux')\n" } },
  };
  for (const c of ["progression", "consentements", "depots", "serveursCorrection", "serveursConsigne", "serveursDemande", "suiviGroupes"]) {
    for (const d of await db.collection(c).listDocuments()) await db.recursiveDelete(d);
  }
  await db.doc(`autorisations/${PROF}`).set({ role: "enseignant", groupes: ["1110"] });
  for (const [uid, identifiant, id] of [["eleve1", ELEVE, 42], ["eleve2", ELEVE2, 43]]) {
    await db.doc(`autorisations/${identifiant}`).set({ role: "etudiant", groupe: "1110" });
    await db.doc(`comptesGithub/${pseudonymeGithub(id)}`).set({ uid, identifiant });
    await consentir(uid, identifiant, true);
  }
}

const essais = {
  // En premier : l'abonnement n'est vérifié qu'une fois par instance.
  "premier serveur, avant toute remise : la file des corrections est créée, le correcteur peut démarrer": async () => {
    assert.ok(!sujets.has("corrections"));
    assert.equal((await serveur("etat", { machine: "Labo-1", etat: { etat: "desactive" }, abonner: true })).code, 200);
    assert.ok(sujets.has("corrections") && abonnements.has("corrections-serveurs") && abonnements.has("reveil-Labo-1"));
  },
  "avec consentement : « En correction », puis statut, code, brouillon et suivi": async () => {
    const m = await remettre();
    assert.ok(abonnements.has("corrections-serveurs")); // créé avant la première publication : rien n'est perdu
    assert.deepEqual([m.fichier, m.code], ["r05_cible.py", CODE]);
    let x = await exercice();
    assert.deepEqual([x.recuSha, x.statut, x.rencontre], [SHA, undefined, 5]);
    assert.deepEqual((await serveur("commencer", { numero: m.numero })).corps, { corriger: true });
    assert.equal((await rendre(m)).code, 200);
    x = await exercice();
    assert.deepEqual([x.statut, x.commitSha, x.codeEtudiant, x.solutionPossible, x.chemin, x.recuSha, x.remarqueEtat], ["parfait", SHA, CODE, "print('solution')", CHEMIN, undefined, "en-attente"]);
    assert.equal(x.premierDepotLe.toDate().toISOString(), "2026-12-30T10:00:00.000Z");
    assert.ok(x.statutLe && x.majLe && x.retroactionLe);
    const b = await brouillon();
    assert.deepEqual([b.commitSha, b.remarque, b.lignes[0].explication, b.notions[0].justification], [SHA, "Bravo", "Texte", "ok"]);
    assert.equal((await doc("progression/eleve1")).identifiant, ELEVE);
    const suivi = (await doc("suiviGroupes/1110")).etudiants.eleve1;
    assert.ok(suivi.depotChiffre.startsWith("v1.") && suivi.majLe.toMillis() >= x.majLe.toMillis());
  },
  "files : ni nom de dépôt, ni nom GitHub, ni identité en clair; aucun code dans la première": async () => {
    assert.equal(await pousser(), 202);
    const [recu] = messages("push-recus");
    await livrer();
    const [envoye] = messages("corrections");
    for (const brut of [recu.brut, envoye.brut]) for (const secret of ["eleve", ELEVE, ORG, "devoir"]) assert.ok(!brut.includes(secret), secret);
    assert.ok(!recu.brut.includes("bravo"));
    assert.deepEqual(Object.keys(JSON.parse(envoye.brut)).sort(), ["code", "fichier", "numero"]);
  },
  "sans consentement : « Remis » tout de suite, rien ne part au serveur": async () => {
    await consentir("eleve1", ELEVE, false);
    assert.equal(await remettre(), undefined);
    estRemis(await exercice());
    assert.ok((await doc("suiviGroupes/1110")).etudiants.eleve1);
  },
  "fichier de réponses .md : « Remis », même avec consentement; README et notes ignorés": async () => {
    depots[DEPOT][SHA] = { "README.md": "x", "R01/r01_expressions.md": "1. 0.125", "R05/r05_cible.md": "notes", "main.py": "print()" };
    assert.equal(await remettre({ fichiers: Object.keys(depots[DEPOT][SHA]) }), undefined);
    estRemis(await exercice("eleve1", "r01_expressions"));
    assert.deepEqual((await db.collection("progression/eleve1/exercices").get()).docs.map((d) => d.id), ["r01_expressions"]);
    assert.equal(await pousser({ fichiers: ["README.md"] }), 204);
  },
  "fichier de départ (identique, ou aux espaces près), vide ou supprimé : rien n'est écrit": async () => {
    Object.assign(depots[DEPOT][SHA], { [CHEMIN]: "# à faire   \r\n\r\n", "R05/r05_vide.py": "\n" });
    assert.equal(await remettre({ fichiers: [CHEMIN, "R05/r05_autre.py", "R05/r05_vide.py", "R05/r05_absent.py"] }), undefined);
    assert.equal((await db.collection("progression/eleve1/exercices").get()).size, 0);
    assert.equal(appelsGithub.filter((a) => a.includes(empreinteGit("# à faire\n"))).length, 1); // seulement pour comparer r05_cible
  },
  "consentement retiré dans la file : rien n'est analysé; pendant l'analyse : le résultat est jeté": async () => {
    const m = await remettre();
    await consentir("eleve1", ELEVE, false);
    assert.deepEqual((await serveur("commencer", { numero: m.numero })).corps, { corriger: false });
    estRemis(await exercice());
    await consentir("eleve1", ELEVE, true);
    const m2 = await remettre({ sha: SHA2, le: "2026-12-31T10:00:00Z" });
    assert.deepEqual((await serveur("commencer", { numero: m2.numero })).corps, { corriger: true });
    await consentir("eleve1", ELEVE, false);
    assert.equal((await rendre(m2)).code, 200);
    estRemis(await exercice(), SHA2);
    assert.equal(await brouillon(), undefined);
  },
  "un numéro ne sert qu'une fois; une remise plus récente remplace l'ancienne": async () => {
    const m = await remettre();
    await rendre(m);
    await rendre(m, { statut: "erreur" }); // rejoué avec une clé volée
    assert.equal((await exercice()).statut, "parfait");
    const ancien = await remettre({ sha: SHA2, le: "2026-12-31T10:00:00Z" });
    depots[DEPOT].c = { [CHEMIN]: "print('encore')\n" };
    const nouveau = await remettre({ sha: "c", le: "2027-01-01T10:00:00Z" });
    await rendre(ancien, { statut: "erreur" });
    assert.deepEqual([(await exercice()).commitSha, (await exercice()).recuSha], [SHA, "c"]);
    await rendre(nouveau, { statut: "a-ameliorer" });
    const x = await exercice();
    assert.deepEqual([x.commitSha, x.statut, x.premierDepotLe.toDate().toISOString()], ["c", "a-ameliorer", "2026-12-30T10:00:00.000Z"]);
  },
  "push en double ou plus ancien : pas corrigé une deuxième fois": async () => {
    await rendre(await remettre({ sha: SHA2, le: "2026-12-31T10:00:00Z" }));
    assert.equal(await remettre({ sha: SHA2, le: "2026-12-31T10:00:00Z" }), undefined);
    assert.equal(await remettre({ sha: SHA, le: "2026-12-30T10:00:00Z" }), undefined);
    assert.deepEqual([(await exercice()).commitSha, (await exercice()).recuSha], [SHA2, undefined]);
  },
  "équipe : une seule analyse; chacun selon son consentement": async () => {
    github.equipe = [42, 43];
    await consentir("eleve2", ELEVE2, false);
    const m = await remettre();
    assert.equal(messages("corrections").length, 1);
    await rendre(m);
    assert.equal((await exercice("eleve1")).statut, "parfait");
    estRemis(await exercice("eleve2"));
  },
  "faux résultats refusés : numéro inventé ou modifié, code changé, valeurs inconnues": async () => {
    const m = await remettre();
    const autre = Buffer.from(m.numero, "base64url");
    autre[20] ^= 1;
    for (const champs of [{ numero: "abc" }, { numero: null }, { numero: autre.toString("base64url") }, { code: "print('autre')" }, { statut: "super" }, { execution: null }, { solution: 3 }]) {
      assert.equal((await rendre(m, champs)).code, 400, JSON.stringify(champs));
    }
    assert.equal((await serveur("effacer")).code, 400);
    assert.equal((await serveur("constructor")).code, 400);
    assert.equal((await exercice()).statut, undefined);
    await rendre(m, { lignes: [{ ligne: -1, type: "erreur", source: "iag" }, { ligne: 2, type: "x" }, null], notions: [{ id: "a/b", etat: "acquise" }], intrus: "x", brouillon: null });
    const x = await exercice();
    assert.deepEqual([x.lignes, x.notions, x.intrus, x.remarqueEtat], [[], [], undefined, "aucune"]);
  },
  "« En erreur » : jamais de solution; hors catalogue : la marque est retirée": async () => {
    await rendre(await remettre(), { statut: "erreur", execution: { etat: "erreur", ligne: 3 } });
    let x = await exercice();
    assert.deepEqual([x.solutionPossible, x.execution], [undefined, { etat: "erreur", ligne: 3 }]);
    await rendre(await remettre({ sha: SHA2, le: "2026-12-31T10:00:00Z" }), { statut: null, brouillon: null, solution: null });
    x = await exercice();
    assert.deepEqual([x.statut, x.statutLe, x.execution, x.recuSha], [undefined, undefined, { etat: "ok" }, undefined]); // l'ancienne ligne n'est pas gardée
    await db.recursiveDelete(db.doc("progression/eleve1"));
    const m = await remettre();
    assert.equal((await serveur("resultat", { numero: m.numero, horsCatalogue: true })).code, 200);
    assert.equal((await exercice()).recuSha, undefined);
  },
  "relance : même commit corrigé de nouveau; la décision de l'enseignant·e reste": async () => {
    await rendre(await remettre());
    await db.doc("progression/eleve1/exercices/r05_cible").update({ correctionEnseignant: { commitSha: SHA, statut: "parfait", notions: {} } });
    assert.deepEqual(await relancer(), { corrections: 1, etudiants: 1 });
    assert.equal((await exercice()).recuSha, `relance:${SHA}`);
    publies = publies.filter((m) => m.sujet !== "corrections");
    const [m] = await livrer();
    await rendre(m, { statut: "erreur" });
    const x = await exercice();
    assert.deepEqual([x.statut, x.correctionEnseignant.statut, x.solutionPossible, x.recuSha], ["erreur", "parfait", "print('solution')", undefined]);
  },
  "relance : une remise plus récente déjà en attente n'est pas perdue; sans consentement, la marque ne reste pas": async () => {
    await rendre(await remettre());
    const attente = await remettre({ sha: SHA2, le: "2026-12-31T10:00:00Z" });
    assert.deepEqual(await relancer(), { corrections: 0, etudiants: 0 });
    await rendre(attente);
    assert.equal((await exercice()).commitSha, SHA2);
    await consentir("eleve1", ELEVE, false);
    await relancer();
    publies = publies.filter((m) => m.sujet !== "corrections");
    assert.deepEqual(await livrer(), []);
    estRemis(await exercice(), SHA2);
  },
  "GitHub en panne ou application absente : erreur, donc nouvel essai, sans nom de dépôt": async () => {
    await pousser();
    const [m] = messages("push-recus");
    github.panne = true;
    await assert.rejects(preparer(m), (e) => !String(e).includes("devoir"));
    github.panne = false;
    await preparer(m);
    await preparer(m); // livré deux fois
    assert.equal(messages("corrections").length, 2);
    for (const c of messages("corrections")) await rendre(c);
    assert.equal((await exercice()).statut, "parfait");
  },
  "relais : organisation inconnue ou mauvaise signature : rien n'est publié": async () => {
    assert.equal(await pousser({ org: "intrus" }), 204);
    assert.equal(await pousser({ secret: "autre" }), 401);
    ORGANISATIONS.push("Org-Collegue");
    try {
      assert.equal(await pousser({ org: "org-collegue" }), 202); // casse différente
    } finally {
      ORGANISATIONS.pop();
    }
    assert.deepEqual([appelsGithub, publies.length], [[], 1]);
  },
  "personne supprimée ou jamais connectée : ignorée": async () => {
    await pousser();
    await db.doc(`autorisations/${ELEVE}`).delete();
    assert.deepEqual(await livrer(), []);
    github.equipe = [99];
    await db.recursiveDelete(db.collection("depots"));
    await pousser();
    assert.deepEqual(await livrer(), []);
    assert.equal(await exercice(), undefined);
  },
  "serveur : état noté et validé, consignes en réponse, abonnement de réveil créé": async () => {
    const le = Timestamp.fromMillis(Date.parse("2027-01-02T10:00:00.123Z"));
    await db.doc("serveursConsigne/Labo-1").set({ actif: true, le, par: PROF });
    await db.doc("serveursConsigne/Labo-1__maj").set({ le, par: PROF });
    await db.doc("serveursDemande/verification").set({ id: "demande-1", le });
    const etat = { etat: "actif", version: "abc", versionLe: "2026-12-30T14:36:00-05:00", ia: true, enCours: ["r05_cible", "../x"], corrections: 3, intrus: "x", arret: false,
      derniereErreur: { message: "m".repeat(900), le: "2027-01-02T10:00:00.123456+00:00" }, derniereMaj: { ok: false, message: "raté", le: "2027-01-02T10:00:00+00:00" } };
    const r = await serveur("etat", { machine: "Labo-1", etat, abonner: true });
    const iso = "2027-01-02T10:00:00.123000+00:00";
    assert.deepEqual(r.corps, { consigne: { actif: true, le: iso }, maj: iso, demande: { id: "demande-1", le: iso } });
    assert.ok(abonnements.has("reveil-Labo-1"));
    const d = await doc("serveursCorrection/Labo-1");
    assert.deepEqual([d.etat, d.demande, d.enCours, d.intrus, d.derniereErreur.message.length, d.versionLe.toDate().toISOString()], ["actif", "demande-1", ["r05_cible"], undefined, 500, "2026-12-30T19:36:00.000Z"]);
    assert.ok(d.vuLe);
    assert.deepEqual((await serveur("etat", { machine: "Labo-2", etat: { etat: "desactive" } })).corps.consigne, null);
    for (const mauvais of [{ machine: "a/b", etat }, { machine: "x", etat: { etat: "pirate" } }, { machine: "x" }]) assert.equal((await serveur("etat", mauvais)).code, 400);
  },
  "réveil : une demande de la page publie un message vide, même si la file n'existe pas encore": async () => {
    sujets.delete("serveurs-reveil");
    await reveillerDemande.run({});
    assert.deepEqual(messages("serveurs-reveil").map((m) => m.brut), ["{}"]);
  },
  "noms de fichiers et sceau": async () => {
    const connus = { r01_expressions: { rencontre: 1, md: true }, r05_cible: { rencontre: 5 }, sciences_nature: { rencontre: 3 } };
    const lire = (c) => { const e = exerciceDuFichier(c, connus); return e && [e.id, e.rencontre, e.reponses]; };
    assert.deepEqual(lire("R03/sciences_nature.py"), ["sciences_nature", 3, false]);
    assert.deepEqual(lire("R01/R01_Expressions.md"), ["r01_expressions", 1, true]);
    assert.deepEqual(lire("r07_nouveau.py"), ["r07_nouveau", 7, false]); // ajouté au cours depuis le dernier déploiement
    for (const c of ["r05_cible.md", "main.py", "constructor.py", "README.md", "r05_notes.md", "r05_cible.txt"]) assert.equal(lire(c), null, c);
    assert.deepEqual(desceller(sceller({ a: "é" })), { a: "é" });
    for (const v of ["", "abc", null, undefined, 3]) assert.equal(desceller(v), null);
  },
};

(async () => {
  let echecs = 0;
  for (const [nom, essai] of Object.entries(essais)) {
    try {
      await preparerBase();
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
