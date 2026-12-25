import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import PageSolutions from "@site/src/components/SolutionsGuidees/PageSolutions";

export default function PageMonEspaceSolutions(): JSX.Element {
  return (
    <Layout title="Solutions guidées" description="Solutions guidées pas à pas des exercices du cours 420-SN1.">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="solutions">
              <PageSolutions />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
