/**
 * Lecture du code dans les dépôts des étudiant·es, avec l'application GitHub (github-app.js). Les erreurs ne contiennent
 * jamais le nom d'un dépôt : elles vont dans les journaux des fonctions.
 */
const { jetonContenu } = require("./github-app.js");

const DUREE_GABARIT = 10 * 60_000;
const gabarits = new Map(); // dépôt gabarit → { le, fichiers, jeton }

async function lire(chemin, jeton, accept = "application/vnd.github+json") {
  let reponse;
  try {
    reponse = await fetch(`https://api.github.com/repos/${chemin}`, {
      headers: { Accept: accept, Authorization: `Bearer ${jeton}`, "User-Agent": "sn1-relais-github", "X-GitHub-Api-Version": "2022-11-28" },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new Error(`GitHub injoignable : ${e.name}`);
  }
  if (reponse.status === 404 || reponse.status === 409) return null; // 409 : dépôt vide
  if (!reponse.ok) throw new Error(`GitHub ${reponse.status} (lecture d'un dépôt)`);
  return reponse;
}

/** Fichiers du dépôt à ce commit : chemin → empreinte Git du contenu. Map vide si le commit n'existe plus. */
async function fichiersDe(depot, ref, jeton) {
  const reponse = await lire(`${depot}/git/trees/${encodeURIComponent(ref)}?recursive=1`, jeton);
  const { tree = [] } = reponse ? await reponse.json() : {};
  return new Map(tree.filter((x) => x.type === "blob").map((x) => [x.path, x.sha]));
}

async function contenu(depot, empreinte, jeton) {
  const reponse = await lire(`${depot}/git/blobs/${empreinte}`, jeton, "application/vnd.github.raw+json");
  return reponse ? reponse.text() : null;
}

/** Fichiers de départ (gabarit GitHub Classroom du dépôt), ou null s'il n'y en a pas. */
async function gabaritDe(depot, jeton) {
  const reponse = await lire(depot, jeton);
  const modele = reponse && (await reponse.json()).template_repository;
  if (!modele) return null;
  const enCache = gabarits.get(modele.full_name);
  if (enCache && Date.now() - enCache.le < DUREE_GABARIT) return enCache;
  // Gabarit dans une autre organisation, sans l'application : le jeton du dépôt lit au moins un gabarit public.
  const sien = (await jetonContenu(modele.full_name)) ?? jeton;
  const gabarit = { nom: modele.full_name, le: Date.now(), jeton: sien, fichiers: await fichiersDe(modele.full_name, modele.default_branch ?? "HEAD", sien) };
  gabarits.set(modele.full_name, gabarit);
  return gabarit;
}

/** Pour comparer deux versions : fins de ligne, espaces de fin de ligne et lignes vides finales ignorés. */
const normaliser = (code) => code.split(/\r?\n/).map((l) => l.trimEnd()).join("\n").trim();

/**
 * Lecteur des fichiers d'un commit : lecteur(chemin) → le code, ou null s'il n'y a rien à corriger (fichier absent, vide
 * ou identique au fichier de départ). GitHub Classroom crée le dépôt par un commit au nom de l'étudiant·e avec TOUS les
 * fichiers de départ : sans ce filtre, chaque exercice serait « Remis » avant d'avoir été ouvert.
 */
async function ouvrirCommit(depot, sha, idInstallation) {
  const jeton = await jetonContenu(depot, idInstallation);
  if (!jeton) throw new Error("application GitHub absente de l'organisation, ou sans accès à ce dépôt");
  const [fichiers, gabarit] = await Promise.all([fichiersDe(depot, sha, jeton), gabaritDe(depot, jeton)]);
  return async (chemin) => {
    const empreinte = fichiers.get(chemin);
    const depart = gabarit?.fichiers.get(chemin);
    if (!empreinte || empreinte === depart) return null;
    const [code, codeDepart] = await Promise.all([contenu(depot, empreinte, jeton), depart ? contenu(gabarit.nom, depart, gabarit.jeton) : null]);
    if (code === null) return null;
    const propre = normaliser(code);
    return propre === "" || (codeDepart !== null && propre === normaliser(codeDepart)) ? null : code;
  };
}

/** Pour les tests. */
const viderGabarits = () => gabarits.clear();

module.exports = { ouvrirCommit, viderGabarits };
