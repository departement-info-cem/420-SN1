// Plugin Docusaurus : catalogue des exercices (titre, notions visées) extrait des pages du cours.
// Les données sont exposées côté client avec usePluginData("docusaurus-plugin-exercices").

const fs = require("fs");
const path = require("path");
const { extraireExercices } = require("./extraire");

module.exports = function pluginExercices(context, options = {}) {
  const dossierCours = options.docsDir ?? path.join("docs", "01-cours");
  return {
    name: "docusaurus-plugin-exercices",
    getPathsToWatch() {
      return [path.join(context.siteDir, dossierCours, "*.{md,mdx}")];
    },
    async loadContent() {
      const dossier = path.join(context.siteDir, dossierCours);
      const exercices = [];
      for (const nom of fs.readdirSync(dossier).sort()) {
        const m = /^\d+-rencontre(\d+)\.mdx?$/.exec(nom);
        if (!m) continue;
        exercices.push(...extraireExercices(fs.readFileSync(path.join(dossier, nom), "utf8"), Number(m[1])));
      }
      return { exercices };
    },
    async contentLoaded({ content, actions }) {
      actions.setGlobalData(content);
    },
  };
};
