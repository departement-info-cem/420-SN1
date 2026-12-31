import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import Page from "@site/src/components/AutoEvaluations/Page";

export default function PageMonEspaceAutoEvaluations(): JSX.Element {
  return (
    <Layout title="Auto-évaluations" description="Éditeur des questionnaires d'auto-évaluation des rencontres (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="autoevaluations">
              <Page />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
