import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import SuiviGroupe from "@site/src/components/Exercices/SuiviGroupe";

export default function PageMonEspaceSuiviExercices(): JSX.Element {
  return (
    <Layout title="Suivi des exercices" description="Suivi des exercices de programmation des groupes (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="suivi">
              <SuiviGroupe />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
