// Génère, pour chaque bloc épinglable des pages de cours, un fragment MDX autonome
// (docs/_aidememoire/<id>.mdx) et un registre (docs/_aidememoire/registre.js).
//
// La page /aidememoire/mon-aide-memoire n'affiche que ces fragments : l'aide-mémoire d'un étudiant ne contient que
// des identifiants, et le contenu vient toujours du site compilé. Impossible d'y introduire autre chose
// que la matière du cours, même en modifiant le stockage du navigateur.
//
// Les fragments sont dans docs/ pour être compilés par le chargeur MDX de Docusaurus (admonitions,
// composants globaux, coloration). Le dossier commence par « _ » : aucune page n'est créée.

const fs = require("fs");
const path = require("path");
const { unwrapMdxCodeBlocks, admonitionTitleToDirectiveLabel } = require("@docusaurus/utils");
const { ADMONITIONS, slugDePage, trouverBlocs } = require("./ids");

const DOSSIER_SORTIE = path.join("docs", "_aidememoire");

/** Mêmes extensions de syntaxe que le chargeur MDX de Docusaurus (+ remark-math de la config). */
async function creerParseur() {
  const [{ unified }, { default: parse }, { default: mdx }, { default: frontmatter }, { default: directive },
    { default: gfm }, { default: comment }, { default: math }] = await Promise.all([
    import("unified"), import("remark-parse"), import("remark-mdx"), import("remark-frontmatter"),
    import("remark-directive"), import("remark-gfm"), import("@slorber/remark-comment"), import("remark-math"),
  ]);
  return unified().use(parse).use(mdx).use(frontmatter).use(directive).use(gfm).use(comment).use(math);
}

/** Même préparation du texte que le préprocesseur de Docusaurus (« :::info Titre » → « :::info[Titre] »). */
function pretraiter(contenu) {
  return admonitionTitleToDirectiveLabel(unwrapMdxCodeBlocks(contenu), ADMONITIONS);
}

/** Noms locaux importés par une instruction import. */
function nomsImportes(instruction) {
  const noms = [];
  const clause = instruction.match(/import\s+([\s\S]*?)\s+from\s/)?.[1] ?? "";
  for (const partie of clause.replace(/[{}]/g, ",").split(",")) {
    const nom = partie.trim().split(/\s+as\s+/).at(-1)?.replace(/^\*\s*/, "").trim();
    if (nom) noms.push(nom);
  }
  return noms;
}

/** Les fragments sont plus profonds que la page : les imports relatifs deviennent « @site/… ». */
function rendreChemineAbsolu(instruction, dossierPage, siteDir) {
  return instruction.replace(/(from\s+)(["'])(\.{1,2}\/[^"']+)\2/, (_, from, guillemet, relatif) => {
    const absolu = path.relative(siteDir, path.resolve(dossierPage, relatif)).split(path.sep).join("/");
    return `${from}${guillemet}@site/${absolu}${guillemet}`;
  });
}

/** Retire l'indentation de la ligne où commence le bloc (blocs imbriqués dans des onglets). */
function desindenter(source, contenu, debut) {
  const debutLigne = contenu.lastIndexOf("\n", debut - 1) + 1;
  const indentation = contenu.slice(debutLigne, debut);
  if (!/^[ \t]*$/.test(indentation) || !indentation) return source;
  return source
    .split("\n")
    .map((ligne, i) => {
      if (i === 0) return ligne;
      if (ligne.startsWith(indentation)) return ligne.slice(indentation.length);
      return ligne.replace(new RegExp(`^[ \\t]{0,${indentation.length}}`), "");
    })
    .join("\n");
}

/** Les exemples ne sont pas exécutables dans l'aide-mémoire. */
function retirerExecution(source) {
  return source.replace(/^([ \t]*(?:```|~~~)[^\n]*)$/gm, (ligne) =>
    ligne
      .replace(/\s+executable(?=\s|$)/, "")
      .replace(/\s+entrees=(["']).*?\1/, "")
      .replace(/\s+retour-appels-seuls(?=\s|$)/, "")
  );
}

function ecrireSiDifferent(fichier, contenu) {
  if (fs.existsSync(fichier) && fs.readFileSync(fichier, "utf8") === contenu) return false;
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, contenu);
  return true;
}

function supprimerObsoletes(dossier, gardes) {
  if (!fs.existsSync(dossier)) return;
  for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
    const chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) {
      supprimerObsoletes(chemin, gardes);
      if (fs.readdirSync(chemin).length === 0) fs.rmdirSync(chemin);
    } else if (!gardes.has(chemin)) {
      fs.unlinkSync(chemin);
    }
  }
}

/**
 * @param {string} siteDir racine du site Docusaurus
 * @param {string} dossierCours dossier des rencontres (relatif à siteDir)
 * @param {string} routeCours route des rencontres (ex. « /cours »)
 */
async function generer(siteDir, dossierCours, routeCours) {
  const parseur = await creerParseur();
  const sortie = path.join(siteDir, DOSSIER_SORTIE);
  const gardes = new Set();
  const pages = {};
  const blocs = [];

  const fichiers = fs
    .readdirSync(path.join(siteDir, dossierCours))
    .filter((f) => /\.mdx?$/.test(f) && !f.startsWith("_"))
    .sort();

  for (const nomFichier of fichiers) {
    const cheminFichier = path.join(siteDir, dossierCours, nomFichier);
    const contenu = pretraiter(fs.readFileSync(cheminFichier, "utf8").replace(/\r\n/g, "\n"));
    const arbre = parseur.parse(contenu);
    const page = slugDePage(cheminFichier);
    const titrePage = contenu.match(/^---[\s\S]*?^title:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "") ?? page;
    const imports = arbre.children
      .filter((n) => n.type === "mdxjsEsm" && /^\s*import\s/.test(n.value))
      .flatMap((n) => n.value.split(/\n(?=\s*import\s)/))
      .map((instruction) => ({
        instruction: rendreChemineAbsolu(instruction.trim(), path.dirname(cheminFichier), siteDir),
        noms: nomsImportes(instruction),
      }));

    const trouves = trouverBlocs(arbre, cheminFichier);
    if (trouves.length) pages[page] = { titre: titrePage, url: `${routeCours}/${page}` };

    for (const bloc of trouves) {
      const { start, end } = bloc.noeud.position;
      const source = retirerExecution(desindenter(contenu.slice(start.offset, end.offset), contenu, start.offset));
      const importsUtiles = imports
        .filter(({ noms }) => noms.some((nom) => new RegExp(`\\b${nom}\\b`).test(source)))
        .map(({ instruction }) => instruction);
      const fragment = `{/* Généré par plugins/aide-memoire à partir de ${dossierCours.replace(/\\/g, "/")}/${nomFichier} — ne pas modifier. */}\n\n${importsUtiles.join("\n")}${importsUtiles.length ? "\n\n" : ""}${source}\n`;
      const fichier = path.join(sortie, `${bloc.id}.mdx`);
      ecrireSiDifferent(fichier, fragment);
      gardes.add(fichier);
      blocs.push(bloc);
    }
  }

  const lignes = blocs.map((b) => {
    const meta = {
      page: b.id.split("/")[0],
      type: b.type,
      titre: b.titre || undefined,
      langage: b.langage || undefined,
      onglet: b.onglet || undefined,
      ongletLabel: b.ongletLabel || undefined,
    };
    return `  ${JSON.stringify(b.id)}: { ...${JSON.stringify(meta)}, charger: () => import(${JSON.stringify(`./${b.id}.mdx`)}) },`;
  });
  const registre = `// Généré par plugins/aide-memoire — ne pas modifier.\n\nexport const pages = ${JSON.stringify(pages, null, 2)};\n\nexport const blocs = {\n${lignes.join("\n")}\n};\n`;
  const fichierRegistre = path.join(sortie, "registre.js");
  ecrireSiDifferent(fichierRegistre, registre);
  gardes.add(fichierRegistre);
  supprimerObsoletes(sortie, gardes);
  return { pages: Object.keys(pages).length, blocs: blocs.length };
}

module.exports = { generer, DOSSIER_SORTIE };
