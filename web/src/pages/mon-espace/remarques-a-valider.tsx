import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import PageValidation from "@site/src/components/Validation/PageValidation";

export default function PageMonEspaceRemarquesAValider(): JSX.Element {
  return (
    <Layout title="Rétroactions à valider" description="Remarques préparées par l'IA à relire avant publication (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="validation">
              <PageValidation />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
