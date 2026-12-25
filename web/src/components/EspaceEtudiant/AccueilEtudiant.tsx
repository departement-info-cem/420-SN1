import React, { useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import sidebarDocs from "../MainDocsGrid/sidebarDocs";
import { useAideMemoire } from "../AideMemoire/AideMemoireContext";
import CarteProfil from "../Compte/CarteProfil";
import { useCompte } from "../Compte/CompteContext";
import LienConsentement from "../Consentement/LienConsentement";
import { LIBELLES, lectureNotions, peutComparer, statutDe } from "../Exercices/calculs";
import Comparaison from "../Exercices/Comparaison";
import { CLASSE_BADGE } from "../Exercices/EtatExercice";
import { useExercices } from "../Exercices/ExercicesContext";
import ex from "../Exercices/Exercices.module.css";
import { formaterDateLongue, useMonGroupe } from "../MonGroupe";
import { dateDuJour } from "../NavigationRapide/navigationRapide";
import { raisonDe } from "../Notions/carte";
import IconeCarte from "../Notions/IconeCarte";
import { actionsDe, LIBELLES_ETUDIANT, lienExercice, type MesNotions } from "../Notions/mesNotions";
import { RENCONTRES } from "../Notions/rencontres";
import { aUnQuestionnaire } from "../Notions/sources";
import { useQuestions } from "../Notions/useQuestions";
import LienSolutions from "../SolutionsGuidees/LienSolutions";
import AFaire from "./AFaire";
import MaSession from "./MaSession";
import OngletsEtudiant from "./OngletsEtudiant";
import { delai, derniereRetroaction, prochainesDates, prochainesSeances, rencontresPassees, seancesDe, type Seance } from "./accueil";
import { LIEN_NOTIONS } from "./liens";
import { useAClasser } from "./useAClasser";
import { useMesNotionsSession } from "./useMesNotionsSession";
import styles from "./Accueil.module.css";

const NOTIONS_MONTREES = 3;

/** Accueil de l'espace étudiant (/mon-espace) : quoi faire maintenant, ce qui s'en vient, puis où en est la session. */
export default function AccueilEtudiant(): JSX.Element {
  const { groupe } = useCompte();
  const { exercices, consentement } = useExercices();
  const situation = useMonGroupe();
  const aujourdhui = dateDuJour();
  const seances = useMemo(() => seancesDe(sidebarDocs, situation?.dates), [situation]);
  const { notions, echecs, reessayer } = useMesNotionsSession();

  // Groupe sans calendrier : la rencontre qui suit la dernière où l'étudiant·e a travaillé.
  const prochaine: Seance | undefined = situation
    ? prochainesSeances(seances, aujourdhui)[0]
    : (seances[rencontresPassees(seances, exercices, aujourdhui).length] ?? seances.at(-1));

  return (
    <div className={clsx(ex.carte, styles.page)}>
      <CarteProfil accueil={`${groupe ? `Groupe ${groupe} · ` : ""}${formaterDateLongue(aujourdhui)}`} />
      <OngletsEtudiant actif="accueil" />

      <div className={clsx(styles.rangee, situation && prochaine && styles.rangeeDates)}>
        {prochaine ? (
          <AFaire key={prochaine.rencontre} seance={prochaine} seances={seances} aujourdhui={aujourdhui} notions={notions} />
        ) : (
          <section className={clsx(styles.bloc, styles.principal)} aria-labelledby="h-a-faire">
            <h2 id="h-a-faire">Aucun cours à venir</h2>
            <p>Toutes les rencontres de ton groupe sont passées. Tu peux encore consulter tes exercices, tes notions et ton aide-mémoire.</p>
          </section>
        )}
        {situation && prochaine && <ProchainesDates seances={seances} aujourdhui={aujourdhui} />}
      </div>

      {(consentement === null || consentement?.retroactionIag === false) && (
        <section className={styles.bandeau} aria-label="Rétroaction par IAG">
          <p>
            {consentement === null
              ? "Veux-tu que l'IA vérifie tes exercices et prépare des rétroactions, relues par ton enseignant·e?"
              : "Tu n'as pas accepté que l'IA vérifie tes exercices : on affiche seulement s'ils sont remis."}{" "}
            C'est ton choix, et il n'a aucun effet sur ta note.
          </p>
          <LienConsentement>{consentement === null ? "Faire mon choix" : "Revoir mon choix"}</LienConsentement>
        </section>
      )}

      <MaSession seances={seances} aujourdhui={aujourdhui} />

      <div className={clsx(styles.rangee, styles.rangeeBas)}>
        <div>
          <ARevoir notions={notions} echec={echecs > 0} reessayer={reessayer} />
          <LienSolutions />
        </div>
        <div>
          <Retroaction />
          <MonAideMemoire />
        </div>
      </div>
    </div>
  );
}

function ProchainesDates({ seances, aujourdhui }: { seances: readonly Seance[]; aujourdhui: string }): JSX.Element {
  return (
    <section className={styles.bloc} aria-labelledby="h-dates">
      <h2 id="h-dates">Tes prochaines dates</h2>
      <ul className={styles.dates}>
        {prochainesDates(seances, aujourdhui, aUnQuestionnaire).map((e) => {
          const [, jour, mois] = formaterDateLongue(e.date).split(" ");
          return (
            <li key={e.cle}>
              <time dateTime={e.date} className={styles.date}>
                <strong>{jour}</strong> {mois}
              </time>
              <div>
                <Link to={e.lien}>{e.titre}</Link>
                <div className={styles.discret}>{e.detail}</div>
                <div className={styles.discret}>{delai(e.date, aujourdhui)}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ARevoir({ notions, echec, reessayer }: { notions: MesNotions | null; echec: boolean; reessayer: () => void }): JSX.Element {
  const questions = useQuestions(RENCONTRES);
  const n = notions?.aRevoir.length ?? 0;
  return (
    <section className={styles.bloc} aria-labelledby="h-notions">
      <div className={styles.enteteBloc}>
        <h2 id="h-notions">À revoir en premier</h2>
        <Link to={LIEN_NOTIONS}>{n > 1 ? `Voir mes ${n} notions à revoir` : "Voir toutes mes notions"}</Link>
      </div>
      {echec && (
        <p role="alert">
          Un questionnaire n'a pas pu être lu : la liste peut être incomplète.{" "}
          <button type="button" className={ex.lien} onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}
      {!notions ? (
        <p className={styles.discret} role="status">
          Chargement de tes résultats…
        </p>
      ) : n === 0 ? (
        <p>
          {notions.reussies.length > 0
            ? "Rien à revoir pour l'instant. Continue avec les notions pas encore vues."
            : "Aucun résultat pour l'instant. Commence par un exercice ou par le questionnaire de la rencontre."}
        </p>
      ) : (
        <ul className={styles.notions}>
          {notions.aRevoir.slice(0, NOTIONS_MONTREES).map((notion) => (
            <li key={notion.id}>
              <div className={styles.notionTitre}>
                <IconeCarte etat={notion.cellule.etat} />
                <h3>{notion.nom}</h3>
                <span className={styles.discret}>{LIBELLES_ETUDIANT[notion.cellule.etat]}</span>
              </div>
              <p className={styles.discret}>{raisonDe(notion.cellule)}</p>
              <div className={styles.actions}>
                {actionsDe(notion, questions).map((a, i) => (
                  <Link key={a.texte} className={i === 0 ? "button button--secondary button--sm" : undefined} to={a.vers} aria-label={`${a.texte} : ${notion.nom}`}>
                    {a.texte}
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className={clsx(styles.discret, styles.pied)}>Ce n'est pas une note. Seuls toi et les enseignant·es de ton groupe voyez ces résultats.</p>
    </section>
  );
}

function Retroaction(): JSX.Element | null {
  const { catalogue, exercices, consentement } = useExercices();
  const [comparaison, setComparaison] = useState(false);
  const r = derniereRetroaction(catalogue, exercices, consentement);
  if (!r) return null;
  const statut = statutDe(r.doc);
  return (
    <section className={styles.bloc} aria-labelledby="h-retro">
      <h2 id="h-retro">Dernière rétroaction</h2>
      <div className={styles.notionTitre}>
        <Link to={lienExercice(r.exo)}>{r.exo.titre}</Link>
        <span className={clsx(ex.badge, CLASSE_BADGE[statut])}>{LIBELLES[statut]}</span>
      </div>
      <p className={ex.remarque}>{r.remarque}</p>
      <p className={styles.discret}>Préparée par IAG et validée par ton enseignant·e.</p>
      {peutComparer(r.doc) && (
        <button type="button" className="button button--secondary button--sm" aria-haspopup="dialog" onClick={() => setComparaison(true)}>
          Comparer avec la solution possible
        </button>
      )}
      {comparaison && <Comparaison exo={r.exo} doc={r.doc} notions={lectureNotions(r.exo, r.doc)} iag onClose={() => setComparaison(false)} />}
    </section>
  );
}

function MonAideMemoire(): JSX.Element {
  const { pret, erreurChargement, nombre } = useAideMemoire();
  const aClasser = useAClasser();
  const page = "/aidememoire/mon-aide-memoire";
  return (
    <section className={styles.bloc} aria-labelledby="h-aide">
      <h2 id="h-aide">Mon aide-mémoire</h2>
      <p>
        {erreurChargement ? (
          "Ton aide-mémoire n'a pas pu être lu."
        ) : !pret ? (
          "Chargement…"
        ) : nombre === 0 ? (
          "Aucun bloc pour l'instant. Épingle les blocs importants des rencontres avec 📌 : c'est la feuille que tu auras à l'examen."
        ) : (
          <>
            {nombre} {nombre > 1 ? "blocs épinglés" : "bloc épinglé"}
            {aClasser > 0 && (
              <>
                , dont <strong>{aClasser} à classer</strong>
              </>
            )}
            . C'est la feuille que tu auras à l'examen : garde-la en ordre.
          </>
        )}
      </p>
      <div className={styles.actions}>
        {aClasser > 0 && (
          <Link className="button button--secondary button--sm" to={`${page}?mode=organiser`}>
            {aClasser > 1 ? `Classer les ${aClasser} blocs` : "Classer le bloc"}
          </Link>
        )}
        <Link to={page}>Consulter</Link>
      </div>
    </section>
  );
}
