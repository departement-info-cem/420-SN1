import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import Page from "@site/src/components/EditeurTraces/Page";

export default function PageMonEspaceTraces(): JSX.Element {
  return (
    <Layout title="Traces" description="Éditeur des traces d'exécution des rencontres (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="traces">
              <Page />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
