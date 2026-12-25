import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import PageCle from "@site/src/components/Cle/PageCle";

export default function PageMonEspaceCle(): JSX.Element {
  return (
    <Layout title="Ma clé" description="Clé de chiffrement de l'enseignant·e.">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="cle">
              <PageCle />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
