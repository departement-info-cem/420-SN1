// Plugin Docusaurus : aide-mémoire personnalisé des étudiants.
//
// Avant chaque compilation (et à chaque modification d'une rencontre en mode dev), génère les fragments
// MDX des blocs épinglables et leur registre (voir generer.js). Les identifiants sont ajoutés aux pages
// de cours par les plugins remark de remark.js (configurés dans docusaurus.config.js).

const path = require("path");
const { generer } = require("./generer");

module.exports = function pluginAideMemoire(context, options = {}) {
  const dossierCours = options.docsDir ?? path.join("docs", "01-cours");
  const routeCours = options.routeCours ?? "/cours";
  return {
    name: "docusaurus-plugin-aide-memoire",
    getPathsToWatch() {
      return [path.join(context.siteDir, dossierCours, "*.{md,mdx}")];
    },
    async loadContent() {
      const { pages, blocs } = await generer(context.siteDir, dossierCours, routeCours);
      return { pages, blocs };
    },
  };
};
