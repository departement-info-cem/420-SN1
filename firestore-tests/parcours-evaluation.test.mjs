/**
 * Parcours complet d'une évaluation, de bout en bout, dans l'émulateur (règles réelles + modules du site) :
 * l'enseignant·e publie sa clé, importe web/src/components/Evaluations/exemple-controle.json, lance la séance; deux
 * étudiant·es rejoignent avec le code (un mauvais code est refusé), lisent le contenu (sans réponses), soumettent
 * chiffré (l'un pendant la séance, l'autre à la clôture); l'enseignant·e déchiffre, corrige le code à écrire,
 * ré-enregistre la copie re-chiffrée et produit les lignes de l'export LÉA.
 * Lancé par « npm test » (lancer.mjs), après les tests des règles.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { assertFails, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, setLogLevel, Timestamp, updateDoc, where, writeBatch } from "firebase/firestore";

const ici = dirname(fileURLToPath(import.meta.url));
const web = join(ici, "..", "web", "src");
const { lireEvaluation } = await import(pathToFileURL(join(web, "components/Evaluations/importation.ts")).href);
const { chiffrer, dechiffrer, genererCouple, importerClePrivee } = await import(pathToFileURL(join(web, "components/Evaluations/chiffrement.ts")).href);
const { bilan } = await import(pathToFileURL(join(web, "components/Evaluations/correction.ts")).href);
const { estRepondu, matriculeDe } = await import(pathToFileURL(join(web, "components/Evaluations/types.ts")).href);

setLogLevel("silent");
const env = await initializeTestEnvironment({
  projectId: "demo-sn1",
  firestore: { rules: readFileSync(join(ici, "..", "firestore.rules"), "utf8"), host: "127.0.0.1", port: Number(process.env.PORT_FIRESTORE ?? 8080) },
});
await env.clearFirestore();

const prof = { uid: "uid-prof", identifiant: "prof.sn1@cegepmontpetit.ca" };
const alice = { uid: "uid-alice", identifiant: "2418877@cegepmontpetit.ca" };
const nathan = { uid: "uid-nathan", identifiant: "2412345@cegepmontpetit.ca" };
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const t = Timestamp.now();
  await setDoc(doc(db, "autorisations", prof.identifiant), { role: "enseignant", groupes: ["1020"], ajouteLe: t });
  await setDoc(doc(db, "autorisations", alice.identifiant), { role: "etudiant", groupe: "1020", ajouteLe: t });
  await setDoc(doc(db, "autorisations", nathan.identifiant), { role: "etudiant", groupe: "1020", ajouteLe: t });
});
const instances = new Map();
/** Une seule instance Firestore par personne (un lot ne mélange pas les instances). */
const db = (p) => instances.get(p.uid) ?? instances.set(p.uid, env.authenticatedContext(p.uid, { identifiant: p.identifiant }).firestore()).get(p.uid);
const etape = (t) => console.log(`  ✓ ${t}`);

// 1. Clé de l'enseignant·e
const couple = await genererCouple();
await setDoc(doc(db(prof), "evalCles", prof.identifiant), { jwk: couple.jwkPublique, empreinte: couple.empreinte, creeLe: serverTimestamp() });
etape(`clé publiée (empreinte ${couple.empreinte})`);

// 2. Import du fichier d'exemple (comme l'Éditeur : contenu et corrigé séparés)
const ev = lireEvaluation(readFileSync(join(web, "components/Evaluations/exemple-controle.json"), "utf8"));
const lotEd = writeBatch(db(prof));
lotEd.set(doc(db(prof), "evalContenus", ev.id), { ...JSON.parse(JSON.stringify(ev.contenu)), majPar: prof.identifiant, majLe: serverTimestamp() });
lotEd.set(doc(db(prof), "evalCorriges", ev.id), { elements: JSON.parse(JSON.stringify(ev.corrige.elements)), majLe: serverTimestamp() });
await lotEd.commit();
etape(`« ${ev.contenu.titre} » importée (${ev.contenu.elements.length} éléments)`);

// 3. Lancement : séance + code dans un même lot
const SESSION = "Seance0000001";
const CODE = "K7P4Q";
const lot = writeBatch(db(prof));
lot.set(doc(db(prof), "evalSession", prof.identifiant), { id: SESSION, evaluation: ev.id, par: prof.identifiant, groupes: ["1020"], hote: "10.0.12.5", statut: "active", lanceLe: serverTimestamp() });
lot.set(doc(db(prof), "evalCodes", prof.identifiant), { code: CODE, session: SESSION });
await lot.commit();
etape(`séance lancée, code ${CODE}`);

// 4. Une machine non connectée voit la séance; les étudiant·es rejoignent
const vue = await getDoc(doc(env.unauthenticatedContext().firestore(), "evalSession", prof.identifiant));
assert.equal(vue.data().evaluation, ev.id);
const participant = (p, code) => ({ session: SESSION, evaluation: ev.id, par: prof.identifiant, identifiant: p.identifiant, code, machine: `Machine${p.uid.slice(4)}x`, rejointLe: serverTimestamp() });
await assertFails(setDoc(doc(db(alice), "evalParticipants", alice.uid), participant(alice, "AAAAA")));
await assertFails(getDoc(doc(db(alice), "evalContenus", ev.id)));
for (const p of [alice, nathan]) {
  await setDoc(doc(db(p), "evalParticipants", p.uid), participant(p, CODE));
  await setDoc(doc(db(p), "evalMachines", `Machine${p.uid.slice(4)}x`), {
    session: SESSION, par: prof.identifiant, identifiant: p.identifiant, etat: "en-cours", repondus: 0, total: 4, vuLe: serverTimestamp(), exclue: false,
  });
}
etape("mauvais code refusé; Alice et Nathan ont rejoint");

// 5. Le contenu est lisible, sans aucune réponse; le corrigé ne l'est pas
const contenu = (await getDoc(doc(db(alice), "evalContenus", ev.id))).data();
assert.ok(!JSON.stringify(contenu).includes('"reponse"') && !JSON.stringify(contenu).includes('"etapes"'));
await assertFails(getDoc(doc(db(alice), "evalCorriges", ev.id)));
etape("contenu lu sans réponses; corrigé refusé pendant l'évaluation");

// 6. Soumissions chiffrées : Alice soumet, Nathan est soumis par la clôture
const cle = (await getDoc(doc(db(alice), "evalCles", prof.identifiant))).data();
const portees = [{ id: "p", nom: "globale", variables: [{ id: "va", nom: "a" }, { id: "vb", nom: "b" }] }];
const reponsesAlice = {
  q1: { type: "question", texte: "B" },
  q2: { type: "question", texte: "True" },
  t1: {
    type: "trace",
    portees,
    lignes: [
      { ligne: "1", contexte: "globale", valeurs: { va: "4", vb: "" }, affichage: "" },
      { ligne: "2", contexte: "globale", valeurs: { va: "4", vb: "8" }, affichage: "" },
      { ligne: "3", contexte: "globale", valeurs: { va: "4", vb: "8" }, affichage: "" },
      { ligne: "4", contexte: "globale", valeurs: { va: "4", vb: "8" }, affichage: "" },
      { ligne: "5", contexte: "globale", valeurs: { va: "4", vb: "8" }, affichage: "4 8" },
    ],
  },
  c1: { type: "code", code: 'age = int(input("Âge : "))\nif age < 0:\n    print("Âge invalide")\nif age < 18:\n    print("Mineur")\nelif age < 65:\n    print("Adulte")\nelse:\n    print("Aîné")' },
};
const reponsesNathan = { q1: { type: "question", texte: "C" } };
const soumettre = async (p, reponses, mode) => {
  const donnees = await chiffrer({ version: 1, evaluation: ev.id, soumisLe: Date.now(), mode, snapshot: contenu, reponses }, cle.jwk);
  await setDoc(doc(db(p), "evalSoumissions", `${ev.id}__${p.uid}`), {
    evaluation: ev.id, session: SESSION, uid: p.uid, identifiant: p.identifiant, groupe: "1020", par: prof.identifiant,
    version: 1, donnees, soumisLe: serverTimestamp(), majLe: serverTimestamp(),
  });
};
await soumettre(alice, reponsesAlice, "etudiant");
await assertFails(soumettre(alice, reponsesAlice, "etudiant"));
assert.equal(ev.contenu.elements.filter((e) => estRepondu(e, reponsesAlice[e.id])).length, 4);
etape("Alice a soumis (4 / 4 répondus); une deuxième soumission est refusée");

// Révélation : Alice lit maintenant le corrigé (contrôle avec révélation), Nathan pas encore
assert.equal((await getDoc(doc(db(alice), "evalCorriges", ev.id))).data().elements.q1.reponse, "B");
await assertFails(getDoc(doc(db(nathan), "evalCorriges", ev.id)));
etape("réponses attendues révélées à Alice seulement");

await updateDoc(doc(db(prof), "evalSession", prof.identifiant), { statut: "cloture", clotureLe: serverTimestamp() });
await soumettre(nathan, reponsesNathan, "cloture");
etape("clôture : la saisie de Nathan est soumise");

// 7. Fin de séance : participants, machines, code et séance supprimés
const fin = writeBatch(db(prof));
for (const c of ["evalParticipants", "evalMachines"]) {
  (await getDocs(query(collection(db(prof), c), where("session", "==", SESSION)))).docs.forEach((d) => fin.delete(d.ref));
}
fin.delete(doc(db(prof), "evalCodes", prof.identifiant));
fin.delete(doc(db(prof), "evalSession", prof.identifiant));
await fin.commit();
await assertFails(getDoc(doc(db(alice), "evalContenus", ev.id)));
etape("séance terminée : le contenu n'est plus lisible par les étudiant·es");

// 8. Résultats : déchiffrement, notes automatiques, correction du code, re-chiffrement, export LÉA
const privee = await importerClePrivee(couple.pemPrive);
const corrige = (await getDoc(doc(db(prof), "evalCorriges", ev.id))).data();
const copies = (await getDocs(query(collection(db(prof), "evalSoumissions"), where("par", "==", prof.identifiant), where("evaluation", "==", ev.id)))).docs;
assert.equal(copies.length, 2);
const lues = await Promise.all(copies.map(async (d) => ({ id: d.id, identifiant: d.data().identifiant, donnees: await dechiffrer(d.data().donnees, privee) })));
const copieAlice = lues.find((c) => c.identifiant === alice.identifiant);
const avant = bilan(copieAlice.donnees.snapshot.elements, corrige.elements, copieAlice.donnees.reponses);
assert.deepEqual(avant.elements.map((n) => n.retenue), [1, 1, 2, null]);
assert.equal(avant.aCorriger, 1);
const correction = { c1: { points: 4, commentaire: "Deux if séparés : -12 affiche aussi « Mineur »." } };
await updateDoc(doc(db(prof), "evalSoumissions", copieAlice.id), {
  donnees: await chiffrer({ ...copieAlice.donnees, correction, corrigeLe: Date.now(), corrigePar: prof.identifiant }, couple.jwkPublique),
  majLe: serverTimestamp(),
});
const relue = await dechiffrer((await getDoc(doc(db(prof), "evalSoumissions", copieAlice.id))).data().donnees, privee);
const apres = bilan(relue.snapshot.elements, corrige.elements, relue.reponses, relue.correction);
assert.equal(apres.total, 8);
assert.equal(apres.aCorriger, 0);
etape(`Alice : ${avant.total} + ? → ${apres.total} / ${apres.max} après correction du code (copie re-chiffrée)`);

const copieNathan = lues.find((c) => c.identifiant === nathan.identifiant);
const bn = bilan(copieNathan.donnees.snapshot.elements, corrige.elements, copieNathan.donnees.reponses, { c1: { points: 0 } });
assert.equal(bn.total, 0);
const lignes = [
  ["matricule", "note"],
  [matriculeDe(alice.identifiant), String(apres.total)],
  [matriculeDe(nathan.identifiant), String(bn.total)],
];
assert.deepEqual(lignes.slice(1), [["2418877", "8"], ["2412345", "0"]]);
etape(`export LÉA : ${lignes.slice(1).map((l) => l.join(" → ")).join(", ")}`);

console.log("\nParcours complet réussi.");
await env.cleanup();
process.exit(0);
