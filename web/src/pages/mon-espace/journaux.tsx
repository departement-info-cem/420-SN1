import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import Journaux from "@site/src/components/Journal/Journaux";

export default function PageMonEspaceJournaux(): JSX.Element {
  return (
    <Layout title="Journaux" description="Solutions, rétroactions et réponses ouvertes par les étudiant·es (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="journaux">
              <Journaux />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
