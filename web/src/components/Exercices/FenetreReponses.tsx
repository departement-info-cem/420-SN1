/**
 * Réponses d'une auto-évaluation ou trace d'un·e étudiant·e, en lecture seule : même correction que celle qu'il ou elle
 * voit dans le cours. Seule la dernière tentative garde ses réponses; une tentative pas soumise est montrée sans correction.
 */
import React, { useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import { lienMatiere } from "../Notions/mesNotions";
import { TraceConsultee } from "../TraceInteractive/evaluation";
import { lireSauvegarde as lireTrace } from "../TraceInteractive/correction";
import type { TraceExercice } from "../TraceInteractive/types";
import { estCorrecte, lireSauvegarde, trouverVariante } from "../ValidationConnaissances/correction";
import { CorrectionQuestion, EnonceQuestion, EtiquetteNotion } from "../ValidationConnaissances/Question";
import type { Questionnaire } from "../ValidationConnaissances/types";
import questions from "../ValidationConnaissances/styles.module.css";
import { dateLisible } from "./calculs";
import { BadgeTravail } from "./ColonnesPreparation";
import styles from "./Exercices.module.css";
import { libelleSuivi, type EtudiantSuivi } from "./groupe";
import type { ResultatPreparation } from "./preparation";
import type { Travail } from "./usePreparation";

const RIEN = <p className={styles.vide}>Rien à montrer : une nouvelle tentative vient d'être commencée, et les réponses précédentes ne sont pas conservées.</p>;

function Reponses({ questionnaire, rencontre, donnees }: { questionnaire: Questionnaire; rencontre: number; donnees: string | null }): JSX.Element {
  const [choix, setChoix] = useState<"ratees" | "toutes" | null>(null);
  const { tentative, items } = useMemo(() => {
    const t = lireSauvegarde(questionnaire, donnees).tentative;
    return {
      tentative: t,
      items: (t?.items ?? []).flatMap((item, i) => {
        const trouve = trouverVariante(questionnaire, item);
        if (!t || !trouve) return [];
        const { lien } = trouve.question;
        const reponse = t.reponses[i] ?? "";
        return [{ ...trouve, lien: lien && lienMatiere(rencontre, lien), rang: i + 1, reponse, correcte: estCorrecte(reponse, trouve.variante) }];
      }),
    };
  }, [questionnaire, rencontre, donnees]);

  if (!tentative) return RIEN;
  if (!tentative.fin) {
    const repondues = items.filter((x) => x.reponse.trim());
    if (!repondues.length) return RIEN;
    return (
      <div className={questions.couleurs}>
        <p className={styles.soustitre}>
          Pas encore soumis : {repondues.length} réponse{repondues.length > 1 ? "s" : ""} sur {items.length}, sans correction.
        </p>
        {repondues.map((x) => (
          <article key={x.rang} className={clsx(questions.carte, questions.carteCorrection)}>
            <div className={questions.enteteQuestion}>
              <h4 className={questions.numero}>Question {x.rang}</h4>
              <EtiquetteNotion question={x.question} />
            </div>
            <EnonceQuestion questionnaire={questionnaire} question={x.question} variante={x.variante} />
            <div className={questions.comparaison}>
              <div className={clsx(questions.sortieBloc, styles.reponseEnCours)}>
                <span className={questions.sortieEtiquette}>Sa réponse</span>
                <code className={questions.sortie}>{x.reponse.trim()}</code>
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  }

  const ratees = items.filter((x) => !x.correcte);
  const filtre = ratees.length ? (choix ?? "ratees") : "toutes";
  const nb = items.length;
  return (
    <div className={questions.couleurs}>
      {tentative.partielle && (
        <p className={styles.soustitre}>
          {tentative.cible ? "Entraînement ciblé" : "Reprise des questions ratées"} de {nb} question{nb > 1 ? "s" : ""} : les réponses de la tentative complète ne sont pas conservées.
        </p>
      )}
      <div className={questions.filtres} role="group" aria-label="Questions affichées">
        <button type="button" aria-pressed={filtre === "ratees"} disabled={!ratees.length} className={clsx(questions.filtre, filtre === "ratees" && questions.filtreActif)} onClick={() => setChoix("ratees")}>
          Ratées ({ratees.length})
        </button>
        <button type="button" aria-pressed={filtre === "toutes"} className={clsx(questions.filtre, filtre === "toutes" && questions.filtreActif)} onClick={() => setChoix("toutes")}>
          Toutes ({nb})
        </button>
      </div>
      {(filtre === "ratees" ? ratees : items).map(({ lien, question, ...x }) => (
        // La variante est cherchée dans `question.variantes` (même tableau) : seul le lien change.
        <CorrectionQuestion key={x.rang} questionnaire={questionnaire} idAncre={`reponse-${x.rang}`} {...x} question={{ ...question, lien }} enseignant />
      ))}
    </div>
  );
}

function Trace({ trace, donnees }: { trace: TraceExercice; donnees: string | null }): JSX.Element {
  const sauvegarde = useMemo(() => lireTrace(donnees), [donnees]);
  return (
    <>
      {!sauvegarde.corrigee && <p className={styles.soustitre}>Pas encore soumis : ce qui est rempli jusqu'ici, sans correction.</p>}
      <TraceConsultee trace={trace} sauvegarde={sauvegarde} />
    </>
  );
}

export default function FenetreReponses({
  etudiant,
  rencontre,
  travail,
  resultat: r,
  donnees,
  fermer,
}: {
  etudiant: EtudiantSuivi;
  rencontre: number;
  travail: Travail;
  resultat: ResultatPreparation;
  /** Sauvegarde (JSON) de l'étudiant·e, en temps réel. */
  donnees: string | null;
  fermer: () => void;
}): JSX.Element {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    bouton.current?.focus();
    // Sur « window » : Échap quitte d'abord le plein écran de la trace (écouté sur « document »).
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer]);
  const date = r.enCours ? undefined : r.essais[0]?.date;
  return (
    <div className={clsx(styles.carte, styles.fond)} onClick={fermer}>
      <div className={styles.dialogue} role="dialog" aria-modal="true" aria-labelledby="titre-reponses" onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogueEntete}>
          <div>
            <h2 id="titre-reponses">
              {travail.questionnaire ? "Réponses" : "Trace"} de {libelleSuivi(etudiant)}
            </h2>
            <div className={styles.meta}>
              <BadgeTravail r={r} />
              <span>
                R{rencontre} · {travail.titre}
              </span>
              {date && <span>Tentative du {dateLisible(date)}</span>}
            </div>
          </div>
          <button ref={bouton} type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer">
            ×
          </button>
        </div>
        <div className={styles.corpsReponses}>
          {!r.consultable ? RIEN : travail.questionnaire ? <Reponses questionnaire={travail.questionnaire} rencontre={rencontre} donnees={donnees} /> : travail.trace && <Trace trace={travail.trace} donnees={donnees} />}
        </div>
      </div>
    </div>
  );
}
