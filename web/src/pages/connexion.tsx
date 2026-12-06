import React from "react";
import Layout from "@theme/Layout";
import BrowserOnly from "@docusaurus/BrowserOnly";
import Connexion from "@site/src/components/Compte/Connexion";

export default function PageConnexion(): JSX.Element {
  return (
    <Layout title="Connexion" description="Connexion à l'espace du cours 420-SN1, réservé au Cégep Édouard-Montpetit.">
      <main>
        <BrowserOnly>{() => <Connexion />}</BrowserOnly>
      </main>
    </Layout>
  );
}
