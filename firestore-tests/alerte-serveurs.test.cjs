/**
 * Essai de l'alerte « aucun serveur de correction » (functions/alerte-serveurs.js) contre l'émulateur Firestore, avec de
 * faux agents : npm run test:alerte. Aucun projet réel n'est touché, aucun courriel n'est envoyé.
 */
const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Émulateur requis : npm run test:alerte");
process.env.GCLOUD_PROJECT = "demo-sn1";
const { verifier, lireSecret } = require("../functions/alerte-serveurs.js");
const { initializeApp } = require("../functions/node_modules/firebase-admin/lib/app");
const { getFirestore, FieldValue } = require("../functions/node_modules/firebase-admin/lib/firestore");
const db = getFirestore(initializeApp({ projectId: "demo-sn1" }));

const delais = { reponse: 700, lecture: 100, confirmation: 400 };
/** Faux agents : ceux qui « répondent » recopient la demande, comme presence.py. */
let agents = {};
const ecrire = (nom, demande) => {
  const { repond, ...etat } = agents[nom];
  return db.doc(`serveursCorrection/${nom}`).set({ arret: false, message: null, ia: null, ...etat, demande: repond ? demande : "ancienne" });
};
db.doc("serveursDemande/verification").onSnapshot((d) => {
  if (d.exists) for (const nom of Object.keys(agents)) void ecrire(nom, d.data().id);
});

const actif = { etat: "actif", ia: true, repond: true };
const desactive = { etat: "desactive", ia: false, repond: true };

async function tour(nouveaux, { pendantPause, envoiRate } = {}) {
  agents = nouveaux;
  const { docs } = await db.collection("serveursCorrection").get();
  await Promise.all(docs.map((d) => d.ref.delete()));
  const courriels = [];
  if (pendantPause) setTimeout(() => (agents = pendantPause), 900);
  const envoyer = async (c, a) => {
    if (envoiRate) throw new Error("Gmail");
    courriels.push({ ...c, a });
  };
  await verifier({ db, FieldValue, envoyer, delais });
  return courriels;
}

(async () => {
  const refDest = db.doc("serveursAlerte/destinataires");
  await Promise.all([db.doc("serveursAlerte/etat").delete(), refDest.delete()]);
  const etapes = [
    ["un serveur prêt parmi d'autres : rien", async () => assert.deepEqual(await tour({ A: actif, B: desactive }), [])],
    ["panne brève (mise à jour) : rien", async () =>
      assert.deepEqual(await tour({ A: { ...actif, etat: "mise-a-jour" } }, { pendantPause: { A: actif } }), [])],
    ["envoi raté : retenté au tour suivant", async () => {
      await assert.rejects(tour({ A: desactive }, { envoiRate: true }), /Gmail/);
      assert.equal((await db.doc("serveursAlerte/etat").get()).exists, false);
    }],
    ["panne : un courriel, avec la raison de chacun", async () => {
      const [c, ...autres] = await tour({
        A: desactive, B: { ...actif, repond: false }, C: { ...actif, ia: false },
        D: { ...desactive, etat: "erreur", message: "Mémoire insuffisante" }, E: { ...actif, arret: true },
      });
      assert.equal(autres.length, 0);
      for (const l of ["- A : désactivé\n", "- B : ne répond pas", "- C : activé, mais l'IA ne répond pas", "- D : en erreur : Mémoire insuffisante", "- E : agent arrêté"]) {
        assert.ok(c.text.includes(l), `${l} absent de :\n${c.text}`);
      }
    }],
    ["panne déjà annoncée : silence", async () => assert.deepEqual(await tour({ A: desactive }), [])],
    ["retour : un courriel, puis silence", async () => {
      const [c] = await tour({ A: actif });
      assert.match(c.subject, /a repris/);
      assert.deepEqual(await tour({ A: actif }), []);
    }],
    ["aucun serveur inscrit : courriel", async () => assert.match((await tour({}))[0].text, /Aucun serveur n'est inscrit/)],
    ["destinataires et courriel d'essai", async () => {
      await refDest.set({ courriels: ["a@exemple.ca", " b@exemple.ca ", 3], essai: true });
      const [essai, retour, ...autres] = await tour({ A: actif });
      assert.match(essai.subject, /essai/);
      assert.match(retour.subject, /a repris/);
      assert.deepEqual([essai.a, retour.a, autres], [["a@exemple.ca", "b@exemple.ca"], ["a@exemple.ca", "b@exemple.ca"], []]);
      assert.deepEqual(await tour({ A: actif }), []);
      await refDest.update({ essai: true });
      await tour({ A: actif }, { envoiRate: true }); // essai raté : ne bloque pas la vérification
      assert.equal((await refDest.get()).data().essai, false);
    }],
    ["secret", async () => {
      assert.deepEqual(lireSecret("a@gmail.com:abcd efgh\n"), { de: "a@gmail.com", motDePasse: "abcdefgh" });
      assert.throws(() => lireSecret("abcd"), /mal formé/);
    }],
  ];
  let echecs = 0;
  for (const [nom, essai] of etapes) {
    try {
      await essai();
      console.log(`✔ ${nom}`);
    } catch (e) {
      echecs += 1;
      console.error(`✖ ${nom}\n`, e);
    }
  }
  console.log(`${etapes.length - echecs} réussis, ${echecs} échec(s)`);
  process.exit(echecs ? 1 : 0);
})();
