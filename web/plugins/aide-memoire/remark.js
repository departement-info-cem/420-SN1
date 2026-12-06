// Plugins remark : donnent un identifiant d'aide-mémoire aux blocs épinglables des pages de cours.
//
// - `avant` (beforeDefaultRemarkPlugins) calcule les identifiants sur l'arbre original, avant que le
//   plugin d'admonitions de Docusaurus ne transforme les directives (même arbre que generer.js).
//   Blocs de code : l'identifiant est ajouté à la ligne d'options (« amid=… »), lue par src/theme/CodeBlock.
// - `apres` (remarkPlugins) passe l'identifiant des admonitions en prop (amId), lue par src/theme/Admonition.
//   Le plugin d'admonitions remplace `node.data` : l'identifiant est donc gardé dans une propriété à part.

const { estPageDeCours, trouverBlocs } = require("./ids");

const CLE = "__aideMemoireId";

function avant() {
  return (arbre, fichier) => {
    if (!estPageDeCours(fichier.path)) return;
    for (const { noeud, id, type } of trouverBlocs(arbre, fichier.path)) {
      if (type === "code") {
        noeud.meta = `${noeud.meta ?? ""} amid=${id}`.trim();
      } else {
        noeud[CLE] = id;
      }
    }
  };
}

function apres() {
  return (arbre) => {
    (function visiter(noeud) {
      if (noeud[CLE]) {
        noeud.data = noeud.data ?? {};
        noeud.data.hProperties = { ...(noeud.data.hProperties ?? {}), amId: noeud[CLE] };
      }
      (noeud.children ?? []).forEach(visiter);
    })(arbre);
  };
}

module.exports = { avant, apres };
