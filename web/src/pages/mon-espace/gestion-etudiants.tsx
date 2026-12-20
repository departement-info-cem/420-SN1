import React, { type JSX } from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import GestionEtudiants from "@site/src/components/Enseignant/GestionEtudiants";

export default function PageMonEspaceGestionEtudiants(): JSX.Element {
  return (
    <Layout title="Gestion des étudiants" description="Étudiants des groupes de l'enseignant·e (espace enseignant).">
      <main>
        <BrowserOnly>{() => <GestionEtudiants />}</BrowserOnly>
      </main>
    </Layout>
  );
}
