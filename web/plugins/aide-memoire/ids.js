// Identifiants stables des blocs de matière qu'un étudiant peut épingler dans son aide-mémoire.
//
// Ce module est partagé par :
// - le plugin remark (remark.js), qui ajoute l'identifiant aux blocs des pages de cours (bouton 📌);
// - le générateur (generer.js), qui extrait chaque bloc dans un fragment MDX affiché par /aidememoire/mon-aide-memoire.
// Les deux parcourent le même arbre mdast : ils calculent donc les mêmes identifiants.
//
// Format : <page>/<onglet>/<bloc>, par exemple « rencontre5/for/info-structure-de-la-boucle-for ».
// - Admonition avec titre : slug du titre (survit aux corrections du contenu).
// - Admonition sans titre ou bloc de code : empreinte du contenu.
// - Un suffixe -2, -3… distingue les doublons dans un même onglet.

const path = require("path");

/** Mots-clés d'admonitions de docusaurus.config.js (défauts de Docusaurus + types « -nt »). */
const ADMONITIONS = [
  "secondary", "info", "success", "danger", "note", "tip", "warning", "important", "caution",
  "note-nt", "info-nt", "tip-nt", "warning-nt", "danger-nt",
];

/**
 * Onglets dont les blocs ne peuvent pas être épinglés : exercices, activités, solutions
 * (le formatif ne doit pas se retrouver sur un aide-mémoire d'examen) et onglets administratifs ou de conseils (« Réussir le cours »).
 * Testé sur la valeur de chaque TabItem englobant (onglets imbriqués compris).
 */
const ONGLETS_EXCLUS = /activit|exercice|solution|admin|reussir|^tp\d*$/i;

/** Dossier des pages de cours, relatif à la racine du site. */
const DOSSIER_COURS = path.join("docs", "01-cours");

/** La page est-elle une rencontre dont les blocs sont épinglables? */
function estPageDeCours(cheminFichier) {
  if (!cheminFichier) return false;
  const normalise = path.normalize(cheminFichier);
  return normalise.includes(path.sep + DOSSIER_COURS + path.sep) && !path.basename(normalise).startsWith("_");
}

/** « 05-rencontre5.mdx » → « rencontre5 » */
function slugDePage(cheminFichier) {
  return path.basename(cheminFichier).replace(/\.mdx?$/, "").replace(/^\d+-/, "");
}

function slugifier(texte, max = 48) {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/, "");
}

/** Texte brut d'un nœud mdast (équivalent de mdast-util-to-string, sans dépendance ESM). */
function texteDe(noeud) {
  if (!noeud) return "";
  if (typeof noeud.value === "string") return noeud.value;
  if (typeof noeud.alt === "string") return noeud.alt;
  return (noeud.children ?? []).map(texteDe).join("");
}

/** Empreinte FNV-1a (32 bits, base 36) du texte, sans tenir compte des espaces. */
function empreinte(texte) {
  let h = 0x811c9dc5;
  const s = texte.replace(/\s+/g, "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, "0");
}

function attribut(noeud, nom) {
  const attr = (noeud.attributes ?? []).find((a) => a.type === "mdxJsxAttribute" && a.name === nom);
  return typeof attr?.value === "string" ? attr.value : undefined;
}

function estAdmonition(noeud) {
  return noeud.type === "containerDirective" && ADMONITIONS.includes(noeud.name);
}

/** Titre d'une admonition : étiquette « :::info[Titre] » (après le préprocesseur de Docusaurus). */
function titreAdmonition(noeud) {
  if (noeud.attributes?.title) return String(noeud.attributes.title);
  const premier = noeud.children?.[0];
  if (premier?.data?.directiveLabel) return texteDe(premier).trim();
  return "";
}

/**
 * Parcourt l'arbre d'une page de cours et retourne les blocs épinglables, dans l'ordre du document.
 * @returns {{noeud: any, id: string, type: string, titre: string, onglet: string, ongletLabel: string}[]}
 */
function trouverBlocs(arbre, cheminFichier) {
  const page = slugDePage(cheminFichier);
  const blocs = [];
  const vus = new Map();

  function visiter(noeud, onglets, dansAdmonition, dansDetails) {
    if (noeud.type === "mdxJsxFlowElement" && noeud.name === "TabItem") {
      onglets = [...onglets, { valeur: attribut(noeud, "value") ?? "", label: attribut(noeud, "label") ?? "" }];
    }
    if (noeud.type === "mdxJsxFlowElement" && noeud.name === "details") dansDetails = true;

    const admonition = estAdmonition(noeud);
    const code = noeud.type === "code";
    if ((admonition || code) && !dansAdmonition && !dansDetails) {
      const exclu = onglets.some((o) => ONGLETS_EXCLUS.test(o.valeur) || ONGLETS_EXCLUS.test(o.label));
      if (!exclu) {
        const onglet = onglets.at(-1) ?? { valeur: "", label: "" };
        const titre = admonition ? titreAdmonition(noeud) : "";
        const base = admonition
          ? `${noeud.name.replace(/-nt$/, "")}-${slugifier(titre) || empreinte(texteDe(noeud))}`
          : `code-${empreinte(noeud.value ?? "")}`;
        const prefixe = `${page}/${slugifier(onglet.valeur) || "-"}/${base}`;
        const n = (vus.get(prefixe) ?? 0) + 1;
        vus.set(prefixe, n);
        blocs.push({
          noeud,
          id: n === 1 ? prefixe : `${prefixe}-${n}`,
          type: admonition ? noeud.name.replace(/-nt$/, "") : "code",
          titre,
          langage: code ? noeud.lang ?? "" : undefined,
          onglet: onglet.valeur,
          ongletLabel: onglet.label.trim(),
        });
      }
    }
    for (const enfant of noeud.children ?? []) {
      visiter(enfant, onglets, dansAdmonition || admonition, dansDetails);
    }
  }

  visiter(arbre, [], false, false);
  return blocs;
}

module.exports = { ADMONITIONS, ONGLETS_EXCLUS, estPageDeCours, slugDePage, slugifier, empreinte, trouverBlocs };
