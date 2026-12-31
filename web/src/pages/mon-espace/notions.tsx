import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import Page from "@site/src/components/GestionNotions/Page";

export default function PageMonEspaceNotions(): JSX.Element {
  return (
    <Layout title="Notions" description="Gestion des notions du cours (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="gestion-notions">
              <Page />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
