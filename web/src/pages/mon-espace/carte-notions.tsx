import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import CarteNotions from "@site/src/components/Notions/CarteNotions";

export default function PageMonEspaceCarteNotions(): JSX.Element {
  return (
    <Layout title="Carte des notions" description="Notions maîtrisées et à revoir, par étudiant·e (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="notions">
              <CarteNotions />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
