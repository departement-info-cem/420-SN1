// Extraction du catalogue des exercices à partir des pages du cours (docs/01-cours/NN-rencontreN.mdx).
//
// Un exercice est un bloc « ::::info Exercice - Titre » qui contient (facultatif) un fichier indiqué en
// code en ligne (`r05_cible.py`) et une note « :::note Notions visées » (liste séparée par des virgules).
// Le catalogue est la source des identifiants : le serveur qui écrit progression/{uid}/exercices/{id}
// utilise le même nom de fichier (sans extension) comme identifiant.
//
// Fonctions pures (sans dépendance), testées par extraire.test.js.

/** Texte sans mise en forme Markdown (code en ligne, gras, italique, liens). */
function nettoyer(texte) {
  return texte
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Nom affiché d'une notion : sans mise en forme, mais le code en ligne garde ses « * » et « _ » (`read_csv()`, `**`). */
function nomNotion(texte) {
  return texte
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/(`[^`]*`)/)
    .map((m) => (/^`.*`$/.test(m) ? m.slice(1, -1) : m.replace(/[`*_]/g, "").replace(/&nbsp;/g, " ")))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/** Identifiant stable d'une notion : minuscules, sans accents, tirets. */
function slug(texte) {
  return nettoyer(texte)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Découpe sur les virgules qui ne sont pas entre parenthèses. */
function separer(liste) {
  const morceaux = [];
  let profondeur = 0;
  let courant = "";
  for (const c of liste) {
    if (c === "(") profondeur += 1;
    if (c === ")") profondeur = Math.max(0, profondeur - 1);
    if (c === "," && profondeur === 0) {
      morceaux.push(courant);
      courant = "";
    } else courant += c;
  }
  morceaux.push(courant);
  return morceaux;
}

function extraireNotions(texte) {
  const vues = new Set();
  const notions = [];
  for (const morceau of separer(texte)) {
    const label = nomNotion(morceau).replace(/\.$/, "");
    const id = slug(label);
    if (!label || !id || vues.has(id)) continue;
    vues.add(id);
    notions.push({ id, label });
  }
  return notions;
}

/** Note « Notions visées » d'un exercice. */
const NOTE_NOTIONS = /^\s*:::note\s+Notions visées\s*$/i;
const OUVERTURE = /^\s*(:{3,})(?:info|tip|note)\s+Exercice\s*[-–—]\s*(.+?)\s*$/i;

/**
 * Docusaurus transforme « :::info Titre » en « :::info[Titre] » avant de lire la page : les plugins remark
 * voient cette forme. On revient à la forme d'origine pour n'avoir qu'une seule syntaxe à reconnaître.
 */
function formeOriginale(ligne) {
  return ligne.replace(/^(\s*:{3,}[A-Za-z][\w-]*)\[(.*)\]\s*$/, "$1 $2");
}

/**
 * @param {string} source contenu d'une page de rencontre
 * @param {number} rencontre numéro de la rencontre
 * @returns {{id:string, rencontre:number, titre:string, notions:{id:string,label:string}[]}[]}
 */
function extraireExercices(source, rencontre) {
  const lignes = source.split(/\r?\n/).map(formeOriginale);
  const exercices = [];
  const idsPris = new Set();
  for (let i = 0; i < lignes.length; i += 1) {
    const ouverture = OUVERTURE.exec(lignes[i]);
    if (!ouverture) continue;
    const fermeture = new RegExp(`^\\s*${ouverture[1]}\\s*$`);
    let fin = i + 1;
    while (fin < lignes.length && !fermeture.test(lignes[fin])) fin += 1;
    const bloc = lignes.slice(i + 1, fin);

    const titre = nettoyer(ouverture[2]);
    const fichier = bloc.join("\n").match(/`([A-Za-z0-9_\-]+)\.(?:py|md)`/);
    let id = fichier ? fichier[1].toLowerCase() : `r${String(rencontre).padStart(2, "0")}_${slug(titre).replace(/-/g, "_")}`;
    let n = 2;
    const base = id;
    while (idsPris.has(id)) id = `${base}_${n++}`;
    idsPris.add(id);

    let notions = [];
    const debutNote = bloc.findIndex((l) => NOTE_NOTIONS.test(l));
    if (debutNote >= 0) {
      const texte = [];
      for (let j = debutNote + 1; j < bloc.length && !/^\s*:::\s*$/.test(bloc[j]); j += 1) texte.push(bloc[j]);
      notions = extraireNotions(texte.join(" "));
    }
    exercices.push({ id, rencontre, titre, notions });
    i = fin;
  }
  return exercices;
}

module.exports = { extraireExercices, extraireNotions, formeOriginale, NOTE_NOTIONS, OUVERTURE, slug, nettoyer };
