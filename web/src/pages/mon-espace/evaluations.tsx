import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import PageEnseignant from "@site/src/components/Evaluations/PageEnseignant";

export default function PageMonEspaceEvaluations(): JSX.Element {
  return (
    <Layout title="Évaluations" description="Évaluations en classe : séance, éditeur et résultats (espace enseignant).">
      <main>
        <BrowserOnly>{() => <PageEnseignant />}</BrowserOnly>
      </main>
    </Layout>
  );
}
