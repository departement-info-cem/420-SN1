import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import PageConfidentialite from "@site/src/components/Confidentialite/PageConfidentialite";

export default function PageMonEspaceConfidentialite(): JSX.Element {
  return (
    <Layout title="Confidentialité" description="Ton consentement IAG, ton journal et une copie de tes données (espace étudiant).">
      <main>
        <BrowserOnly>{() => <PageConfidentialite />}</BrowserOnly>
      </main>
    </Layout>
  );
}
