import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import PageConsentement from "@site/src/components/Consentement/PageConsentement";

export default function PageMonEspaceConsentement(): JSX.Element {
  return (
    <Layout title="Consentement IAG" description="Choix de la rétroaction par IAG sur les exercices du cours 420-SN1.">
      <main>
        <BrowserOnly>{() => <PageConsentement />}</BrowserOnly>
      </main>
    </Layout>
  );
}
