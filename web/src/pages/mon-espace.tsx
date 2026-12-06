import React from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import MonEspace from "@site/src/components/Compte/MonEspace";

export default function PageMonEspace(): JSX.Element {
  return (
    <Layout title="Mon espace" description="Espace personnel du cours 420-SN1.">
      <main>
        <BrowserOnly>{() => <MonEspace />}</BrowserOnly>
      </main>
    </Layout>
  );
}
