import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import ReglesCorrection from "@site/src/components/Enseignant/ReglesCorrection";

export default function PageMonEspaceReglesCorrection(): JSX.Element {
  return (
    <Layout title="Règles de correction" description="Règles de correction des exercices (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="regles">
              <ReglesCorrection />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
