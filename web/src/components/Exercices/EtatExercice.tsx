import React, { useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import styles from "./Exercices.module.css";
import { BarreProgression, LegendeStatuts, TitrePourcent } from "./BarreProgression";
import Comparaison from "./Comparaison";
import { compter, exercicesDeRencontre, LIBELLES, lectureNotions, peutComparer, remarqueVisible, statutDe } from "./calculs";
import { useExercices } from "./ExercicesContext";
import type { EtatAffiche, Statut } from "./types";

const CLASSE_BADGE: Record<Statut, string> = {
  parfait: styles.badgeParfait,
  "a-ameliorer": styles.badgeAmeliorer,
  erreur: styles.badgeErreur,
  "non-commence": styles.badgeNeutre,
};
const SYMBOLE: Record<Statut, string> = { parfait: "✓", "a-ameliorer": "!", erreur: "✕", "non-commence": "○" };

const LIBELLE_NOTION: Record<EtatAffiche, string> = {
  acquise: "acquise",
  "a-revoir": "à revoir",
  "non-demontree": "non démontrée",
  "a-venir": "à venir",
};
const CLASSE_NOTION: Record<EtatAffiche, string> = {
  acquise: styles.notionAcquise,
  "a-revoir": styles.notionRevoir,
  "non-demontree": styles.notionNonDemontree,
  "a-venir": styles.notionAVenir,
};
const SYMBOLE_NOTION: Record<EtatAffiche, string> = { acquise: "✓", "a-revoir": "↻", "non-demontree": "–", "a-venir": "·" };

/**
 * Écran 2 — état d'un exercice de la page de rencontre (affiché au-dessus du bloc « Exercice - … ») :
 * statut, notions (si rétroaction IAG acceptée), remarque validée, lien vers la comparaison (écran 3).
 * Sur le premier exercice de la page, résumé de la rencontre avec sa barre de progression.
 * Rien n'est affiché pour une personne non connectée ou qui n'est pas étudiante.
 */
export default function EtatExercice({ exerciceId }: { exerciceId: string }): JSX.Element | null {
  const { actif, chargement, erreur, catalogue, exercices, iag, consentement } = useExercices();
  const [comparaison, setComparaison] = useState(false);

  const exo = catalogue.find((e) => e.id === exerciceId);
  if (!actif || !exo || erreur) return null;

  const doc = exercices.get(exerciceId);
  const statut = statutDe(doc);
  const notions = lectureNotions(exo, doc);
  const remarque = iag ? remarqueVisible(doc) : null;
  // Le code et la solution ne sont pas de la rétroaction IAG : la comparaison est offerte avec ou sans consentement.
  const comparable = peutComparer(doc);

  const deLaRencontre = exercicesDeRencontre(catalogue, exo.rencontre);
  const premier = deLaRencontre[0]?.id === exerciceId;
  const comptes = compter(deLaRencontre, exercices);

  return (
    <>
      {premier && (
        <div className={clsx(styles.carte, styles.resume)} aria-busy={chargement}>
          <div className={styles.resumeEntete}>
            <TitrePourcent comptes={comptes} />
            <span className={styles.note}>Rencontre {exo.rencontre}</span>
          </div>
          <BarreProgression comptes={comptes} />
          <LegendeStatuts comptes={comptes} />
        </div>
      )}
      <div className={clsx(styles.carte, styles.exercice)} aria-busy={chargement}>
        <div className={styles.exerciceLigne}>
          <span className={clsx(styles.badge, CLASSE_BADGE[statut])}>
            <span aria-hidden="true">{SYMBOLE[statut]}</span> {LIBELLES[statut]}
          </span>
          <span className={styles.espace} />
          {comparable && (
            <button type="button" className={styles.lien} onClick={() => setComparaison(true)}>
              Comparer avec la solution possible
            </button>
          )}
        </div>

        {iag && exo.notions.length > 0 && (
          <ul className={styles.notions} aria-label="Notions visées">
            {notions.map((n) => (
              <li key={n.id} className={clsx(styles.notion, CLASSE_NOTION[n.etat])}>
                <span aria-hidden="true">{SYMBOLE_NOTION[n.etat]}</span> {n.label}
                <span className="sr-only"> : {LIBELLE_NOTION[n.etat]}</span>
              </li>
            ))}
          </ul>
        )}

        {remarque && <p className={styles.remarque}>{remarque}</p>}

        {consentement === null && exo.notions.length > 0 && (
          <p className={styles.note}>
            Les notions de cet exercice s'afficheront avec la rétroaction IAG. <Link to="/mon-espace/consentement">Faire mon choix</Link>
          </p>
        )}
        {consentement?.retroactionIag === false && (
          <p className={styles.note}>
            Rétroaction IAG désactivée : seul le statut est affiché. <Link to="/mon-espace/consentement">Modifier mon choix</Link>
          </p>
        )}
      </div>
      {comparaison && doc && comparable && (
        <Comparaison exo={exo} doc={doc} notions={notions} iag={iag} onClose={() => setComparaison(false)} />
      )}
    </>
  );
}
