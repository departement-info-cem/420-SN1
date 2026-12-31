import React, { Fragment, type JSX } from "react";
import Link from "@docusaurus/Link";
import Markdown from "markdown-to-jsx";
import { useContenu } from "../Compte/useContenu";
import { VoileProgression } from "../Progression";
import { tracesActives } from "./cours";
import TraceInteractive from "./index";
import styles from "./styles.module.css";
import { tracesEnregistrees } from "./version";

/** Texte au-dessus d'une trace : les liens du site restent des liens du site. */
export const Introduction = ({ texte }: { texte: string }): JSX.Element => (
  <Markdown options={{ forceBlock: true, overrides: { a: { component: ({ href, children }) => <Link to={href}>{children}</Link> } } }}>{texte}</Markdown>
);

/**
 * Traces d'une rencontre. Elles viennent de la base de données (Firestore, tracesCours/{rXX}) et se modifient dans
 * l'éditeur, /mon-espace/traces. Sans session, elles ne sont donc pas affichées.
 *
 * Usage (MDX) :
 *   <TracesDuCours rencontre={4} />                                        activités à faire à la maison, dans l'ordre
 *   <TracesDuCours rencontre={1} id="r01-trace-variables-varient" />       une trace placée ailleurs dans la page
 * Ajouter `guide` pour offrir le guide pas à pas (Guide.tsx), si la trace s'y prête (une seule portée : globale).
 */
export default function TracesDuCours({ rencontre, id, guide }: { rencontre: number; id?: string; guide?: boolean }): JSX.Element {
  const { contenu, etat, reessayer } = useContenu(tracesEnregistrees, `r${String(rencontre).padStart(2, "0")}`, "traces.version");
  if (contenu) {
    return (
      <>
        {tracesActives(contenu)
          .filter((t) => (id ? t.id === id : !t.page))
          .map((t) => (
            <Fragment key={t.id}>
              {t.introduction && <Introduction texte={t.introduction} />}
              <TraceInteractive trace={t} guide={guide} />
            </Fragment>
          ))}
      </>
    );
  }
  return (
    <section className={styles.conteneur} aria-label="Trace d'exécution interactive">
      <header className={styles.hero}>
        <div className={styles.heroIcone} aria-hidden>
          🕵️
        </div>
        <div className={styles.heroTexte}>
          <div className={styles.surtitre}>Rencontre {rencontre}</div>
          <h3 className={styles.heroTitre}>{id ? "Trace d'exécution interactive" : "Traces d'exécution interactives"}</h3>
        </div>
      </header>
      {etat === "erreur" ? (
        <p role="alert" className={styles.note}>
          Impossible de lire les traces pour l'instant. Vérifie ta connexion Internet.{" "}
          <button type="button" className="button button--sm button--secondary" onClick={reessayer}>
            Réessayer
          </button>
        </p>
      ) : etat === "hors-ligne" ? (
        <p className={styles.note}>Les traces se font sur le site en ligne du cours : elles ne sont pas dans la version hors ligne.</p>
      ) : etat === "connexion" || etat === "refuse" ? (
        <VoileProgression etat={etat} erreur={null} enregistrement="inactif" nom={id ? "cette trace" : "ces traces"}>
          <div className={styles.sansSession} />
        </VoileProgression>
      ) : (
        <p className={styles.note}>Chargement…</p>
      )}
    </section>
  );
}
