#!/usr/bin/env node
/**
 * Exporte le catalogue des exercices (pages du cours) pour le serveur de correction :
 *
 *   node serveur-correction/exporter-catalogue.cjs [sortie]     (défaut : catalogue.json, à côté de ce script)
 *   node serveur-correction/exporter-catalogue.cjs --fonctions  (functions/catalogue.json : numéro de rencontre et réponses .md
 *                                                                seulement; lancé par firebase deploy, voir firebase.json)
 *
 * Mêmes identifiants que le site (web/plugins/exercices/extraire.js), avec en plus l'énoncé (texte Markdown du bloc
 * « Exercice - … », sans la note « Notions visées ») et les sujets de chaque rencontre, que le correcteur transmet à Qwen.
 * Lancé automatiquement par correcteur.py à chaque démarrage (CATALOGUE_AUTO=oui). Déterministe : sans IA ni réseau,
 * les mêmes pages donnent le même catalogue (seule la date « genereLe » change).
 * Doit rester dans serveur-correction/ d'une copie du dépôt 420-SN1 : il lit ../web/docs/01-cours.
 */
const fs = require("fs");
const path = require("path");

const racine = path.join(__dirname, "..");
const { extraireExercices, formeOriginale, OUVERTURE } = require(path.join(racine, "web/plugins/exercices/extraire.js"));
const pourFonctions = process.argv[2] === "--fonctions";
const sortie = pourFonctions ? path.join(racine, "functions/catalogue.json") : path.resolve(process.argv[2] ?? path.join(__dirname, "catalogue.json"));

/** Énoncés des blocs « Exercice - … » de la page, dans l'ordre (même découpage que extraireExercices). */
function enonces(source) {
  const lignes = source.split(/\r?\n/).map(formeOriginale);
  const textes = [];
  for (let i = 0; i < lignes.length; i += 1) {
    const ouverture = OUVERTURE.exec(lignes[i]);
    if (!ouverture) continue;
    const fermeture = new RegExp(`^\\s*${ouverture[1]}\\s*$`);
    let fin = i + 1;
    while (fin < lignes.length && !fermeture.test(lignes[fin])) fin += 1;
    const bloc = [];
    let dansNotions = false;
    for (const l of lignes.slice(i + 1, fin)) {
      if (/^\s*:::note\s+Notions visées\s*$/i.test(l)) dansNotions = true;
      else if (dansNotions && /^\s*:::\s*$/.test(l)) dansNotions = false;
      else if (!dansNotions) bloc.push(l);
    }
    // Retire l'indentation commune (les blocs sont souvent indentés dans les pages).
    const retrait = Math.min(...bloc.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length), Infinity);
    textes.push(bloc.map((l) => (Number.isFinite(retrait) ? l.slice(retrait) : l)).join("\n").trim());
    i = fin;
  }
  return textes;
}

const dossier = path.join(racine, "web/docs/01-cours");
// Onglets qui ne sont pas de la matière (organisation, outils, activités, évaluations).
const ONGLETS_HORS_MATIERE = /^(plan de cours|intro|on commence!?|pycharm|github|env\. virtuel|aperçu|activités|trace|directives|exercices supplémentaires|.*activités à faire.*|.*tp\d.*)$/i;

/** Titre de la rencontre (frontmatter « title: 4 - 🔍 Conditions, while et raise »), sans numéro ni émoji. */
function titreRencontre(source) {
  const t = /^title:\s*(.+)$/m.exec(source)?.[1] ?? "";
  return t.replace(/^\d+\s*-\s*/, "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
}

/**
 * Sujets enseignés pendant la rencontre : les onglets de la page (<TabItem label="…">). Un onglet en italique
 * (« *match/case* ») est une matière facultative, pour aller plus loin.
 */
function sujetsRencontre(source) {
  const sujets = [];
  const facultatifs = [];
  for (const m of source.matchAll(/<TabItem[^>]*label="([^"]+)"/g)) {
    const brut = m[1].trim();
    const italique = /^\*.*\*$/.test(brut);
    const label = brut.replace(/^\*|\*$/g, "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
    if (!label || ONGLETS_HORS_MATIERE.test(label)) continue;
    const liste = italique ? facultatifs : sujets;
    if (!liste.includes(label)) liste.push(label);
  }
  return { sujets, facultatifs };
}

const exercices = {};
const rencontres = {};
for (const nom of fs.readdirSync(dossier).sort()) {
  const m = /^\d+-rencontre(\d+)\.mdx?$/.exec(nom);
  if (!m) continue;
  const numero = Number(m[1]);
  const source = fs.readFileSync(path.join(dossier, nom), "utf8");
  const textes = enonces(source);
  const notions = [];
  extraireExercices(source, numero).forEach((e, k) => {
    exercices[e.id] = { rencontre: e.rencontre, titre: e.titre, notions: e.notions, enonce: textes[k] ?? "" };
    for (const n of e.notions) if (!notions.includes(n.label)) notions.push(n.label);
  });
  rencontres[numero] = { titre: titreRencontre(source), ...sujetsRencontre(source), notionsExercices: notions };
}

fs.mkdirSync(path.dirname(sortie), { recursive: true });
/** L'énoncé demande-t-il un fichier de réponses (r01_expressions.md) au lieu d'un programme? */
const reponsesMd = (id, e) => e.enonce.toLowerCase().includes(`\`${id}.md\``);
const contenu = pourFonctions
  ? Object.fromEntries(Object.entries(exercices).map(([id, e]) => [id, { rencontre: e.rencontre, ...(reponsesMd(id, e) ? { md: true } : {}) }]))
  : { genereLe: new Date().toISOString(), rencontres, exercices };
fs.writeFileSync(sortie, JSON.stringify(contenu, null, 2) + "\n");
console.log(`${Object.keys(exercices).length} exercices et ${Object.keys(rencontres).length} rencontres exportés dans ${path.relative(process.cwd(), sortie)}`);
