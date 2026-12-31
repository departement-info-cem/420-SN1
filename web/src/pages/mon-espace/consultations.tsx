import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import Consultations from "@site/src/components/Journal/Consultations";

export default function PageMonEspaceConsultations(): JSX.Element {
  return (
    <Layout title="Consultations" description="Solutions, rétroactions et réponses ouvertes par les étudiant·es (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="consultations">
              <Consultations />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
