#!/usr/bin/env node
/**
 * Traces d'exécution interactives (src/data/traces/*.ts).
 *
 * Vérifier : chaque trace est exécutée avec Python (scripts/trace_python.py) et sa solution
 * (portées, lignes, contextes, valeurs, affichage) est comparée à la trace réelle.
 *     node scripts/verifier-traces.js [r03 r04 ...]
 *
 * Générer : produit la solution d'un programme, prête à coller dans un fichier de données
 * (il reste à écrire les explications de chaque étape).
 *     node scripts/verifier-traces.js --generer programme.py
 *
 * Python doit être accessible via la commande `python`, ou la variable PYTHON.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { spawnSync } = require("child_process");
const ts = require("typescript");

const dossier = path.join(__dirname, "..", "src", "data", "traces");
const traceur = path.join(__dirname, "trace_python.py");
const python = process.env.PYTHON || "python";

const nettoyerCode = (code) => code.replace(/^\r?\n/, "").replace(/\r?\n\s*$/, "");

/** Exécute le traceur Python et retourne { portees, etapes, sortie } au format des données. */
function tracer(code, options = {}) {
  const args = [traceur];
  if (options.retourApresAppelSeul) args.push("--retour-appels-seuls");
  const r = spawnSync(python, args, {
    input: code,
    encoding: "utf8",
    env: { ...process.env, PYTHONIOENCODING: "utf-8" },
  });
  if (r.error) throw new Error(`Impossible d'exécuter « ${python} » : ${r.error.message}`);
  if (r.status !== 0) throw new Error(r.stderr.trim());
  const brut = JSON.parse(r.stdout);
  // Une portée sans variable (ex. « globale » quand tout est dans une fonction) n'a pas de colonne.
  brut.portees = brut.portees.filter((p) => p.variables.length > 0);
  const etapes = brut.lignes.map((l) => {
    const valeurs = {};
    for (const p of brut.portees) {
      const v = l.valeurs[p.nom];
      if (!v) continue;
      const liste = p.variables.map((nom) => (nom in v ? v[nom] : null));
      while (liste.length && liste[liste.length - 1] === null) liste.pop();
      if (liste.length) valeurs[p.nom] = liste;
    }
    return { ligne: l.ligne, contexte: l.contexte, valeurs, affichage: l.affichage };
  });
  return { portees: brut.portees, etapes, sortie: brut.sortie };
}

/* ─────────────────────────────── Générer ─────────────────────────────── */

if (process.argv[2] === "--generer") {
  const fichier = process.argv.slice(3).find((a) => !a.startsWith("--"));
  if (!fichier) {
    console.error("Usage : node scripts/verifier-traces.js --generer programme.py");
    process.exit(1);
  }
  const code = nettoyerCode(fs.readFileSync(fichier, "utf8").replace(/\r\n/g, "\n"));
  const { portees, etapes } = tracer(code, { retourApresAppelSeul: process.argv.includes("--retour-appels-seuls") });
  const q = (s) => JSON.stringify(s);
  const lignes = [];
  lignes.push("{");
  lignes.push(`  id: ${q(path.basename(fichier, ".py"))},`);
  lignes.push(`  titre: "",`);
  lignes.push(`  notions: [],`);
  lignes.push("  code: `\n" + code.replace(/[`\\]/g, "\\$&").replace(/\$\{/g, "\\${") + "\n`,");
  lignes.push("  portees: [");
  portees.forEach((p) => lignes.push(`    { nom: ${q(p.nom)}, variables: ${q(p.variables)} },`));
  lignes.push("  ],");
  lignes.push("  etapes: [");
  etapes.forEach((e) => {
    const valeurs = Object.entries(e.valeurs)
      .map(([nom, v]) => `${/^\w+$/.test(nom) ? nom : q(nom)}: ${q(v)}`)
      .join(", ");
    lignes.push("    {");
    lignes.push(`      ligne: ${e.ligne},`);
    lignes.push(`      contexte: ${q(e.contexte)},`);
    lignes.push(`      valeurs: { ${valeurs} },`);
    if (e.affichage) lignes.push(`      affichage: ${q(e.affichage)},`);
    lignes.push(`      explication: "",`);
    lignes.push("    },");
  });
  lignes.push("  ],");
  lignes.push("}");
  console.log(lignes.join("\n").replace(/,(\s*)\]/g, ",$1]"));
  process.exit(0);
}

/* ─────────────────────────────── Vérifier ─────────────────────────────── */

function charger(fichier) {
  const source = fs.readFileSync(fichier, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  });
  const module = { exports: {} };
  vm.runInNewContext(outputText, { module, exports: module.exports, require: () => ({}) });
  const d = module.exports.default;
  return Array.isArray(d) ? d : [d];
}

const demandes = process.argv.slice(2);
let erreurs = 0;
let avertissements = 0;
const signaler = (msg) => {
  erreurs++;
  console.error(`  ✗ ${msg}`);
};
const avertir = (msg) => {
  avertissements++;
  console.warn(`  ⚠ ${msg}`);
};

const fichiers = fs
  .readdirSync(dossier)
  .filter((f) => f.endsWith(".ts"))
  .filter((f) => demandes.length === 0 || demandes.includes(path.basename(f, ".ts")));
const ids = new Set();

for (const nom of fichiers) {
  for (const trace of charger(path.join(dossier, nom))) {
    console.log(`${nom} — ${trace.id} : ${trace.titre} (${trace.etapes.length} étapes)`);
    if (ids.has(trace.id)) signaler(`id en double : ${trace.id}`);
    ids.add(trace.id);
    let reel;
    try {
      reel = tracer(nettoyerCode(trace.code), { retourApresAppelSeul: trace.retourApresAppelSeul });
    } catch (e) {
      signaler(`exécution impossible : ${e.message}`);
      continue;
    }
    const portees = JSON.stringify(trace.portees.map((p) => [p.nom, p.variables]));
    const portéesReelles = JSON.stringify(reel.portees.map((p) => [p.nom, p.variables]));
    if (portees !== portéesReelles) {
      signaler(`portées différentes\n      données : ${portees}\n      Python  : ${portéesReelles}`);
    }
    const n = Math.max(trace.etapes.length, reel.etapes.length);
    for (let i = 0; i < n; i++) {
      const a = trace.etapes[i];
      const b = reel.etapes[i];
      const etiquette = `étape ${i + 1}`;
      if (!a || !b) {
        signaler(`${etiquette} : ${a ? "en trop" : "manquante"} (Python : ${b ? `ligne ${b.ligne}` : "—"})`);
        continue;
      }
      if (a.ligne !== b.ligne) signaler(`${etiquette} : ligne ${a.ligne}, Python : ${b.ligne}`);
      if (a.contexte !== b.contexte) signaler(`${etiquette} : contexte « ${a.contexte} », Python : « ${b.contexte} »`);
      if ((a.affichage ?? "") !== b.affichage) signaler(`${etiquette} : affichage « ${a.affichage ?? ""} », Python : « ${b.affichage} »`);
      for (const p of reel.portees) {
        const va = p.variables.map((_, k) => a.valeurs[p.nom]?.[k] ?? null);
        const vb = p.variables.map((_, k) => b.valeurs[p.nom]?.[k] ?? null);
        if (JSON.stringify(va) !== JSON.stringify(vb)) {
          signaler(`${etiquette} (ligne ${a.ligne}) : valeurs de ${p.nom} ${JSON.stringify(va)}, Python : ${JSON.stringify(vb)}`);
        }
      }
      if (!a.explication) avertir(`${etiquette} : explication manquante`);
    }
  }
}

console.log(
  erreurs
    ? `\n${erreurs} erreur(s), ${avertissements} avertissement(s).`
    : `\n✓ Toutes les traces sont conformes à l'exécution réelle (${avertissements} avertissement(s)).`,
);
process.exit(erreurs ? 1 : 0);
