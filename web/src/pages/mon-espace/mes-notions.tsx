import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import PageMesNotions from "@site/src/components/Notions/PageMesNotions";

export default function PageMonEspaceMesNotions(): JSX.Element {
  return (
    <Layout title="Mes notions" description="Notions à revoir, réussies et pas encore vues (espace étudiant).">
      <main>
        <BrowserOnly>{() => <PageMesNotions />}</BrowserOnly>
      </main>
    </Layout>
  );
}
