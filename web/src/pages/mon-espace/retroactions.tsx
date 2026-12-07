import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import PageRetroactions from "@site/src/components/Retroactions/PageRetroactions";

export default function PageMonEspaceRetroactions(): JSX.Element {
  return (
    <Layout title="Rétroactions" description="Rétroactions des pages du cours 420-SN1 (espace enseignant).">
      <main>
        <BrowserOnly>{() => <PageRetroactions />}</BrowserOnly>
      </main>
    </Layout>
  );
}
