#!/usr/bin/env node
/**
 * Vérifie les questionnaires d'auto-validation (src/data/validations/*.ts) :
 * chaque variante qui contient du code est exécutée avec Python et sa sortie
 * est comparée à la réponse attendue. Vérifie aussi la structure (ids uniques,
 * etc.).
 *
 * Usage : node scripts/verifier-validations.js [r02 r03 ...]
 * (Python doit être accessible via la commande `python`, ou la variable PYTHON.)
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { spawnSync } = require("child_process");
const ts = require("typescript");

const dossier = path.join(__dirname, "..", "src", "data", "validations");
const python = process.env.PYTHON || "python";
const demandes = process.argv.slice(2);

/**
 * Charge un fichier .ts de questionnaire. Les imports relatifs (ex. `./commun`) sont chargés de la
 * même façon ; les autres imports (types seulement) sont ignorés.
 */
function chargerModule(fichier) {
  const source = fs.readFileSync(fichier, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  });
  const module = { exports: {} };
  const requireLocal = (spec) =>
    spec.startsWith(".") ? chargerModule(path.join(path.dirname(fichier), spec.replace(/(\.ts)?$/, ".ts"))) : {};
  vm.runInNewContext(outputText, { module, exports: module.exports, require: requireLocal });
  return module.exports;
}
const charger = (fichier) => chargerModule(fichier).default;

const nettoyerCode = (code) => code.replace(/^\r?\n/, "").replace(/\r?\n$/, "");
const nettoyerSortie = (s) => s.replace(/\r\n/g, "\n").replace(/\s+$/, "");

let erreurs = 0;
let verifiees = 0;
const signaler = (msg) => {
  erreurs++;
  console.error(`  ✗ ${msg}`);
};

const fichiers = fs
  .readdirSync(dossier)
  .filter((f) => f.endsWith(".ts"))
  .filter((f) => demandes.length === 0 || demandes.includes(path.basename(f, ".ts")));

for (const nom of fichiers) {
  const questionnaire = charger(path.join(dossier, nom));
  // Fichiers partagés (ex. commun.ts) : pas de questionnaire par défaut.
  if (!questionnaire || !Array.isArray(questionnaire.questions)) continue;
  const versions = questionnaire.versions ?? (questionnaire.preambule ? [questionnaire.preambule] : []);
  const codePreambule = (p) => (p ? nettoyerCode(p.code) + "\n" : "");
  console.log(`${nom} — ${questionnaire.titre} (${questionnaire.questions.length} questions)`);
  versions.forEach((version) => {
    const tableau = version.tableau;
    if (!tableau) return;
    // On demande à Pandas le vrai contenu du DataFrame, mis en forme comme dans le tableau affiché.
    const script = [
      codePreambule(version),
      "import json as _json, pandas as _pd",
      `_df = ${tableau.expression}`,
      "print(_json.dumps({'colonnes': [str(c) for c in _df.columns], 'lignes': [['NaN' if _pd.isna(v) else str(v) for v in r] for r in _df.itertuples(index=False)]}))",
    ].join("\n");
    const r = spawnSync(python, ["-"], { input: script, encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    if (r.status !== 0) {
      signaler(`tableau du préambule : le code produit une erreur\n${r.stderr}`);
    } else {
      const reel = JSON.parse(r.stdout);
      if (JSON.stringify(reel.colonnes) !== JSON.stringify(tableau.colonnes)) {
        signaler(`tableau du préambule : colonnes ${JSON.stringify(tableau.colonnes)}, Pandas donne ${JSON.stringify(reel.colonnes)}`);
      }
      reel.lignes.forEach((ligne, i) => {
        if (JSON.stringify(ligne) !== JSON.stringify(tableau.lignes[i])) {
          signaler(`tableau du préambule, ligne ${i} : ${JSON.stringify(tableau.lignes[i])}, Pandas donne ${JSON.stringify(ligne)}`);
        }
      });
      if (tableau.lignes.length !== reel.lignes.length) {
        signaler(`tableau du préambule : ${tableau.lignes.length} lignes, Pandas en donne ${reel.lignes.length}`);
      }
      console.log("  tableau du préambule vérifié avec Pandas");
    }
  });
  const ids = new Set();
  questionnaire.questions.forEach((question, q) => {
    const etiquette = `Q${q + 1} (${question.id})`;
    if (ids.has(question.id)) signaler(`${etiquette} : id en double`);
    ids.add(question.id);
    if (!question.variantes?.length) signaler(`${etiquette} : aucune variante`);
    if (questionnaire.versions && (!question.parVersion || question.variantes?.length !== versions.length)) {
      signaler(`${etiquette} : il faut « parVersion » et une variante par version (${versions.length})`);
    }
    const nombre = question.nombre ?? 1;
    if (!Number.isInteger(nombre) || nombre < 1) signaler(`${etiquette} : « nombre » doit être un entier ≥ 1`);
    if (nombre > question.variantes.length) {
      signaler(`${etiquette} : nombre = ${nombre}, mais seulement ${question.variantes.length} variante(s)`);
    } else if (nombre > 1 && question.variantes.length < 2 * nombre) {
      console.warn(`  ⚠ ${etiquette} : ${question.variantes.length} variantes pour nombre = ${nombre} (idéalement ≥ ${2 * nombre})`);
    }
    const codes = question.variantes.map((v) => (v.code || "").trim());
    codes.forEach((c, v) => {
      if (c && codes.indexOf(c) !== v) signaler(`${etiquette} variante ${v + 1} : code identique à la variante ${codes.indexOf(c) + 1}`);
    });
    question.variantes.forEach((variante, v) => {
      const ev = `${etiquette} variante ${v + 1}`;
      if (!variante.explication) signaler(`${ev} : explication manquante`);
      if (!variante.code) return;
      const resultat = spawnSync(python, ["-"], {
        input: codePreambule(questionnaire.versions ? versions[v] : versions[0]) + nettoyerCode(variante.code),
        encoding: "utf8",
        env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      });
      if (resultat.error) {
        console.error(`Impossible d'exécuter « ${python} » : ${resultat.error.message}`);
        process.exit(2);
      }
      verifiees++;
      if (resultat.status !== 0) {
        signaler(`${ev} : le code produit une erreur\n${resultat.stderr}`);
        return;
      }
      const sortie = nettoyerSortie(resultat.stdout);
      const attendues = [variante.reponse, ...(variante.acceptees || [])].map(nettoyerSortie);
      if (!attendues.includes(sortie)) {
        signaler(`${ev} : attendu « ${variante.reponse} », Python affiche « ${sortie} »`);
      }
    });
  });
}

console.log(`\n${verifiees} variante(s) exécutée(s), ${erreurs} erreur(s).`);
process.exit(erreurs ? 1 : 0);
