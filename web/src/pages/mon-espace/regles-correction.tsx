import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import ReglesCorrection from "@site/src/components/Enseignant/ReglesCorrection";

export default function PageMonEspaceReglesCorrection(): JSX.Element {
  return (
    <Layout title="Règles de correction" description="Règles de correction des exercices (espace enseignant).">
      <main>
        <BrowserOnly>{() => <ReglesCorrection />}</BrowserOnly>
      </main>
    </Layout>
  );
}
