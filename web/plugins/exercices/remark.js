// Plugins remark : donnent l'identifiant de l'exercice (nom du fichier, voir extraire.js) aux blocs
// « Exercice - … » des pages de cours, pour que src/theme/Admonition affiche leur état.
//
// - `avant` (beforeDefaultRemarkPlugins) repère les directives d'exercice sur l'arbre original et leur
//   associe, dans l'ordre de la page, les identifiants calculés par extraireExercices (même source que le catalogue).
// - `apres` (remarkPlugins) passe l'identifiant en prop (exerciceId), lue par src/theme/Admonition.
//   La note « Notions visées » du bloc le reçoit aussi (notionsDe) : elle est masquée quand l'état montre déjà les notions.
//   Le plugin d'admonitions remplace `node.data` : l'identifiant est gardé dans une propriété à part.

const { extraireExercices, formeOriginale, NOTE_NOTIONS, OUVERTURE } = require("./extraire");

const CLE = "__exerciceId";
const CLE_NOTIONS = "__notionsDe";

function numeroRencontre(chemin) {
  const m = /[\\/]\d+-rencontre(\d+)\.mdx?$/.exec(chemin ?? "");
  return m ? Number(m[1]) : null;
}

/** Premier descendant qui répond au test, dans l'ordre de la page. */
function trouver(noeud, test) {
  for (const enfant of noeud.children ?? []) {
    const trouve = test(enfant) ? enfant : trouver(enfant, test);
    if (trouve) return trouve;
  }
  return null;
}

function avant() {
  return (arbre, fichier) => {
    const rencontre = numeroRencontre(fichier.path);
    if (rencontre === null) return;
    const source = String(fichier.value);
    const lignes = source.split(/\r?\n/).map(formeOriginale);
    const exercices = extraireExercices(source, rencontre);

    const directives = [];
    (function visiter(noeud) {
      if (noeud.type === "containerDirective" && noeud.position && OUVERTURE.test(lignes[noeud.position.start.line - 1] ?? "")) {
        directives.push(noeud);
      }
      (noeud.children ?? []).forEach(visiter);
    })(arbre);

    // Les deux listes suivent l'ordre de la page; en cas d'écart, mieux vaut ne rien afficher que se tromper.
    if (directives.length !== exercices.length) return;
    directives.forEach((noeud, i) => {
      noeud[CLE] = exercices[i].id;
      const note = trouver(noeud, (n) => n.type === "containerDirective" && n.position && NOTE_NOTIONS.test(lignes[n.position.start.line - 1] ?? ""));
      if (note) note[CLE_NOTIONS] = exercices[i].id;
    });
  };
}

function apres() {
  return (arbre) => {
    (function visiter(noeud) {
      for (const [cle, prop] of [[CLE, "exerciceId"], [CLE_NOTIONS, "notionsDe"]]) {
        if (!noeud[cle]) continue;
        noeud.data = noeud.data ?? {};
        noeud.data.hProperties = { ...(noeud.data.hProperties ?? {}), [prop]: noeud[cle] };
      }
      (noeud.children ?? []).forEach(visiter);
    })(arbre);
  };
}

module.exports = { avant, apres, numeroRencontre };
