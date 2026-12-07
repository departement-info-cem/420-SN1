import React, { type JSX } from "react";
import Link from "@docusaurus/Link";
import { ancreRencontre } from "./ancre";
import styles from "./styles.module.css";

/**
 * Message affiché à la fin des exercices d'une rencontre, à la place des liens vers les solutions :
 * il invite à persévérer et à demander de l'aide à l'enseignant·e, puis mène à la solution guidée pas à pas,
 * offerte seulement dans l'espace étudiant (personne connectée, consultation journalisée).
 *
 * Utilisation dans une page MDX :
 *   import MessageSolutionsGuidees from "@site/src/components/SolutionsGuidees/MessageSolutionsGuidees";
 *   <MessageSolutionsGuidees rencontre={2} />
 */
export default function MessageSolutionsGuidees({ rencontre }: { rencontre: number }): JSX.Element {
  return (
    <section className={styles.message} aria-labelledby={`aide-exercices-r${rencontre}`}>
      <h2 id={`aide-exercices-r${rencontre}`} className={styles.messageTitre}>
        <span aria-hidden="true">🤝</span> Bloqué sur un exercice?
      </h2>
      <p>
        C'est normal, et c'est même là que l'apprentissage se fait : c'est en cherchant, en essayant et en se trompant
        que les notions s'installent pour de bon. Relisez les notes de la rencontre, consultez l'aide-mémoire et
        utilisez le débogueur pour observer ce que fait réellement votre code.
      </p>
      <p>
        <strong>N'hésitez surtout pas à demander de l'aide à votre enseignant·e.</strong> Vous accompagner fait partie
        de son rôle : en classe, pendant ses disponibilités ou par Teams, une question posée au bon moment permet de
        cerner précisément ce qui bloque et de vous donner le bon coup de pouce. Aucune question n'est de trop, et plus
        vous en parlez tôt, plus il est facile de vous aider.
      </p>
      <div className={styles.encadre}>
        <p>
          <span aria-hidden="true">📺</span> <strong>Solution guidée pas à pas.</strong> Pour chaque exercice, une
          solution détaillée qui récapitule la matière et les concepts de la rencontre est disponible dans votre espace
          étudiant. Servez-vous-en après avoir vraiment tenté l'exercice : pour valider votre démarche, ou pour repartir
          après être resté bloqué un bon moment.
        </p>
        <Link className="button button--primary button--sm" to={`/mon-espace#${ancreRencontre(rencontre)}`}>
          Voir les solutions guidées de la rencontre {rencontre}
        </Link>
      </div>
    </section>
  );
}
