import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import Administration from "@site/src/components/Enseignant/Administration";

export default function PageMonEspaceAdministration(): JSX.Element {
  return (
    <Layout title="Administration" description="Enseignants et groupes du cours (administrateurs).">
      <main>
        <BrowserOnly>{() => <Administration />}</BrowserOnly>
      </main>
    </Layout>
  );
}
