#!/usr/bin/env node
/**
 * Données de DÉMONSTRATION pour voir les écrans des exercices (état, notions, comparaison, suivi enseignant).
 *
 * <identifiant> : courriel d'un·e enseignant·e, pseudonyme « e-… » ou alias « test-… » (champ « identifiant »).
 *
 *   node outils/semer-exercices-demo.cjs <identifiant>             écrit les documents de démonstration
 *   node outils/semer-exercices-demo.cjs <identifiant> --effacer   supprime ceux qui portent la marque demo: true
 *   node outils/semer-exercices-demo.cjs <identifiant> --simuler   affiche ce qui serait écrit, sans rien écrire
 *
 * Écrit dans progression/{uid}/exercices/{id} (l'état normalement écrit par le serveur) avec le SDK Admin :
 * il faut donc des identifiants administrateur (voir le bas de ce fichier). Chaque document porte demo: true.
 * L'uid est retrouvé à partir de l'identifiant (profils, progression, puis Firebase Auth) : la personne doit s'être
 * connectée au site au moins une fois. Les exercices et leurs notions viennent des vraies pages du cours.
 */
const fs = require("fs");
const path = require("path");

const racine = path.join(__dirname, "..");
const { extraireExercices } = require(path.join(racine, "web/plugins/exercices/extraire.js"));

const [identifiant, ...options] = process.argv.slice(2);
if (!identifiant || identifiant.startsWith("--")) {
  console.error("Usage : node outils/semer-exercices-demo.cjs <identifiant> [--effacer | --simuler]");
  process.exit(1);
}
const effacer = options.includes("--effacer");
const simuler = options.includes("--simuler");

function catalogue() {
  const dossier = path.join(racine, "web/docs/01-cours");
  const tout = [];
  for (const nom of fs.readdirSync(dossier).sort()) {
    const m = /^\d+-rencontre(\d+)\.mdx?$/.exec(nom);
    if (m) tout.push(...extraireExercices(fs.readFileSync(path.join(dossier, nom), "utf8"), Number(m[1])));
  }
  return tout;
}

const CODE_GRAVITE = `masse = 50
gravite = 3.71
poids = masse * gravite
print("Masse sur Terre (kg) :", masse)
print("Le poids sur Mars est de", poids, "N.")`;
const SOLUTION_GRAVITE = `masse = 50
GRAVITE_MARS = 3.71  # m/s²

poids = masse * GRAVITE_MARS

print(f"Masse sur Terre (kg) : {masse}")
print(f"Le poids sur Mars est de {round(poids, 1)} N.")`;

/** Scénario : quelle réussite pour chaque exercice (rencontres 1 à 5), le reste est « non commencé ». */
function scenario(exo, i, nbRencontre) {
  const r = exo.rencontre;
  if (r === 1) return "parfait";
  if (r === 2) return exo.id === "r02_question_de_gravite" ? "a-ameliorer" : i % 5 === 3 ? "a-ameliorer" : "parfait";
  if (r === 3) return i % 4 === 1 ? "erreur" : i % 4 === 2 ? "a-ameliorer" : "parfait";
  if (r === 4) return i < Math.ceil(nbRencontre / 2) ? (i % 3 === 0 ? "a-ameliorer" : "parfait") : null;
  if (r === 5) return i === 0 ? "a-ameliorer" : null;
  return null;
}

function documents(exercices) {
  const docs = [];
  const parRencontre = {};
  for (const e of exercices) (parRencontre[e.rencontre] ??= []).push(e);
  const maintenant = Date.now();
  let nAmeliorer = 0;
  for (const liste of Object.values(parRencontre)) {
    liste.forEach((exo, i) => {
      const statut = scenario(exo, i, liste.length);
      if (!statut) return;
      const doc = {
        demo: true,
        rencontre: exo.rencontre,
        statut,
        statutLe: new Date(maintenant - (30 - exo.rencontre * 5 + i) * 86400000),
        notions: [],
        remarqueEtat: "aucune",
      };
      if (statut === "parfait") {
        doc.notions = exo.notions.map((n) => ({ id: n.id, etat: "acquise" }));
      } else if (statut === "a-ameliorer" && exo.notions.length) {
        const aRevoir = exo.notions.length > 1 ? 1 : 0;
        doc.notions = exo.notions.map((n, k) => ({
          id: n.id,
          // La dernière notion est laissée sans verdict (« non démontrée ») s'il y en a plus de deux.
          ...(k === exo.notions.length - 1 && exo.notions.length > 2 ? null : k === aRevoir ? { etat: "a-revoir" } : { etat: "acquise" }),
        })).filter((n) => n.etat);
        nAmeliorer += 1;
        // Un exercice sur deux : remarque validée (visible); l'autre : en attente (aucun texte écrit, comme le prévoient les règles).
        if (nAmeliorer % 2 === 1 || exo.id === "r02_question_de_gravite") {
          doc.remarqueEtat = "validee";
          doc.remarque = "Ton programme fonctionne, mais relis l'énoncé : demande-toi ce qui changerait si la valeur de départ était modifiée.";
          doc.notions = doc.notions.map((n) => (n.etat === "a-revoir" ? { ...n, justification: "Cette notion est utilisée, mais la valeur est écrite en dur au lieu de dépendre de la variable." } : n));
        } else {
          doc.remarqueEtat = "en-attente";
        }
      }
      if (exo.id === "r02_question_de_gravite") {
        doc.codeEtudiant = CODE_GRAVITE;
        doc.solutionPossible = SOLUTION_GRAVITE;
      } else if (statut !== "erreur") {
        doc.codeEtudiant = `# Code de démonstration pour ${exo.id}\nresultat = 42\nprint(resultat)`;
        doc.solutionPossible = `# Solution possible (démonstration) pour ${exo.id}\nRESULTAT = 42\nprint(f"Résultat : {RESULTAT}")`;
      }
      docs.push({ id: exo.id, doc });
    });
  }
  return docs;
}

async function main() {
  const exercices = catalogue();
  const docs = documents(exercices);
  console.log(`${exercices.length} exercices dans le cours; ${docs.length} documents de démonstration.`);
  if (simuler) {
    for (const { id, doc } of docs) console.log(`  ${id.padEnd(40)} ${doc.statut.padEnd(12)} notions:${doc.notions.length} remarque:${doc.remarqueEtat}`);
    return;
  }

  // firebase-admin 14 : API modulaire (installé dans functions/).
  const modules = path.join(racine, "functions/node_modules/firebase-admin/lib");
  const { initializeApp } = require(path.join(modules, "app/index.js"));
  const { getFirestore, FieldValue } = require(path.join(modules, "firestore/index.js"));
  const { getAuth } = require(path.join(modules, "auth/index.js"));
  initializeApp({ projectId: "cem-sn1" });
  const db = getFirestore();

  let uid = null;
  for (const collection of ["profils", "progression"]) {
    const snap = await db.collection(collection).where("identifiant", "==", identifiant).limit(1).get();
    if (!snap.empty) { uid = snap.docs[0].id; break; }
  }
  if (!uid) {
    try { uid = (await getAuth().getUserByEmail(identifiant)).uid; } catch { /* pas trouvé */ }
  }
  if (!uid) {
    console.error(`Aucun uid trouvé pour ${identifiant} : la personne doit d'abord se connecter une fois au site.`);
    process.exit(1);
  }
  console.log(`uid : ${uid}`);
  const ref = db.collection("progression").doc(uid).collection("exercices");

  if (effacer) {
    const snap = await ref.where("demo", "==", true).get();
    const lot = db.batch();
    snap.forEach((d) => lot.delete(d.ref));
    await lot.commit();
    console.log(`${snap.size} documents de démonstration supprimés.`);
    return;
  }

  // La fiche progression/{uid} (courriel) permet aux enseignants du groupe de lire les exercices (voir firestore.rules).
  const fiche = db.collection("progression").doc(uid);
  if (!(await fiche.get()).exists) await fiche.set({ identifiant, majLe: FieldValue.serverTimestamp() });
  const lot = db.batch();
  for (const { id, doc } of docs) lot.set(ref.doc(id), { ...doc, majLe: FieldValue.serverTimestamp() });
  await lot.commit();
  console.log(`${docs.length} documents écrits. Recharge le site pour les voir.`);
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });

/*
 * Identifiants administrateur (au choix, une seule fois) :
 *  - Compte de service : console Firebase > Paramètres du projet > Comptes de service > Générer une clé privée,
 *    puis  set GOOGLE_APPLICATION_CREDENTIALS=C:\chemin\cle.json   (PowerShell : $env:GOOGLE_APPLICATION_CREDENTIALS="…")
 *    Ne mets JAMAIS cette clé dans le dépôt (elle donne un accès complet).
 *  - Ou gcloud : gcloud auth application-default login
 */
