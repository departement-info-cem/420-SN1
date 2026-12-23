import React, { type JSX } from "react";
import Head from "@docusaurus/Head";
import BrowserOnly from "@docusaurus/BrowserOnly";
import LayoutProvider from "@theme/Layout/Provider";
import PageEtudiant from "@site/src/components/Evaluations/PageEtudiant";

/**
 * Page d'évaluation en classe, plein écran : volontairement sans <Layout> (ni navigation, ni recherche, ni pied de page).
 * LayoutProvider fournit quand même les contextes du thème (mode clair/sombre…), requis par le panneau de code réutilisé.
 */
export default function PageEvaluation(): JSX.Element {
  return (
    <LayoutProvider>
      <Head>
        <title>Évaluation · 420-SN1</title>
        <meta name="robots" content="noindex" />
      </Head>
      <BrowserOnly>{() => <PageEtudiant />}</BrowserOnly>
    </LayoutProvider>
  );
}
