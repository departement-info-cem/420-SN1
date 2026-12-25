import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import CoquilleEnseignant from "@site/src/components/EspaceEnseignant/CoquilleEnseignant";
import GestionEtudiants from "@site/src/components/Enseignant/GestionEtudiants";

export default function PageMonEspaceGestionEtudiants(): JSX.Element {
  return (
    <Layout title="Gestion des étudiants" description="Étudiants des groupes de l'enseignant·e (espace enseignant).">
      <main>
        <BrowserOnly>
          {() => (
            <CoquilleEnseignant actif="etudiants">
              <GestionEtudiants />
            </CoquilleEnseignant>
          )}
        </BrowserOnly>
      </main>
    </Layout>
  );
}
