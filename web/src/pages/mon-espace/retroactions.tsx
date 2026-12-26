import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import PageRetroactions from "@site/src/components/Retroactions/PageRetroactions";

export default function PageMonEspaceRetroactions(): JSX.Element {
  return (
    <Layout title="Avis sur les pages" description="Rétroactions des pages du cours 420-SN1 (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="avis">
              <PageRetroactions />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
