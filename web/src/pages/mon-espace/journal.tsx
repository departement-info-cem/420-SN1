import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import MonJournal from "@site/src/components/Journal/MonJournal";

export default function PageMonEspaceJournal(): JSX.Element {
  return (
    <Layout title="Mon journal" description="Ce que le site note quand tu ouvres une solution, une rétroaction ou une réponse (espace étudiant).">
      <main>
        <BrowserOnly>{() => <MonJournal />}</BrowserOnly>
      </main>
    </Layout>
  );
}
