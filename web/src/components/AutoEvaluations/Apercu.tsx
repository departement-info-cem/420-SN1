/**
 * Aperçu étudiant·e : les questions telles que l'étudiant·e les voit, variante par variante, avec les modifications non
 * enregistrées. Même fenêtre que l'aperçu d'une évaluation; mêmes composants que le questionnaire.
 */
import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import ConsoleReponse from "../ConsoleReponse";
import styles from "../Evaluations/Evaluations.module.css";
import { LogoEval } from "../Evaluations/Icones";
import { lienMatiere } from "../Notions/mesNotions";
import QuestionText from "../Quiz/QuestionText";
import { estCorrecte, questionsActives } from "../ValidationConnaissances/correction";
import { CorrectionQuestion, EnonceQuestion, EtiquetteNotion } from "../ValidationConnaissances/Question";
import questions from "../ValidationConnaissances/styles.module.css";
import type { Questionnaire } from "../ValidationConnaissances/types";

export default function Apercu({ questionnaire, rencontre, depart, onFermer }: { questionnaire: Questionnaire; rencontre: number; depart: { question: string; variante: number } | null; onFermer: () => void }): JSX.Element {
  const [choix, setChoix] = useState<Record<string, number>>(depart ? { [depart.question]: depart.variante } : {});
  const [version, setVersion] = useState(depart?.variante ?? 0);
  const [reponses, setReponses] = useState<Record<string, string>>({});
  const [attendues, setAttendues] = useState(false);

  useEffect(() => {
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [onFermer]);
  // La question en cours de modification est montrée d'abord.
  useEffect(() => {
    if (depart) document.getElementById(`apercu-${depart.question}`)?.scrollIntoView();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const actives = questionsActives(questionnaire);
  const numeros = (variantes: { retiree?: boolean }[]) => variantes.flatMap((v, i) => (v.retiree ? [] : [i]));
  const pastilles = (nom: string, liste: number[], choisie: number, choisir: (v: number) => void) => (
    <div className={styles.pastilles} role="group" aria-label={`${nom}s`}>
      {liste.map((v) => (
        <button key={v} type="button" aria-pressed={v === choisie} aria-label={`${nom} ${v + 1}`} className={clsx(styles.pastille, v === choisie && styles.pastilleActive)} onClick={() => choisir(v)}>
          {nom === "Version" ? `Version ${v + 1}` : v + 1}
        </button>
      ))}
    </div>
  );
  const liee = actives.find((q) => q.parVersion);
  const versions = liee ? numeros(liee.variantes) : [];
  const versionVue = versions.includes(version) ? version : versions[0];

  return (
    <div className={styles.apercu} role="dialog" aria-modal="true" aria-labelledby="apercu-titre">
      <header className={styles.barreEval}>
        <span className={styles.logo} aria-hidden>
          <LogoEval />
        </span>
        <div className={styles.barreTitre}>
          <strong id="apercu-titre">Aperçu étudiant·e · {questionnaire.titre}</strong>
          <span className={styles.discret}>Rien n'est enregistré : les réponses tapées ici restent dans l'aperçu.</span>
        </div>
        <span className={styles.espace} />
        {versions.length > 1 && pastilles("Version", versions, versionVue, setVersion)}
        <label className={styles.caseLigne}>
          <input type="checkbox" checked={attendues} onChange={(e) => setAttendues(e.target.checked)} />
          Montrer la correction
        </label>
        <button type="button" className="button button--secondary" onClick={onFermer}>
          Fermer l'aperçu
        </button>
      </header>
      <div className={styles.pleinCorps}>
        <div className={clsx(styles.colonneLecture, questions.couleurs)}>
          <div>
            <h1 className={styles.titreEval}>{questionnaire.titre}</h1>
            {questionnaire.consignes && <QuestionText texte={questionnaire.consignes} />}
            <p className={styles.discret}>L'étudiant·e voit une question à la fois, avec {versions.length ? "la première version" : "la première variante de chaque question"} la première fois, puis un tirage au hasard à chaque tentative.</p>
          </div>
          {actives.map((origine, i) => {
            // Un lien « ?onglet=… » vaut pour la page de la rencontre, pas pour l'éditeur.
            const question = { ...origine, ...(origine.lien ? { lien: lienMatiere(rencontre, origine.lien) } : {}) };
            const liste = numeros(question.variantes);
            const demandee = choix[question.id] ?? liste[0];
            const v = question.parVersion ? versionVue : liste.includes(demandee) ? demandee : liste[0];
            const variante = question.variantes[v];
            const cle = `${question.id}-${v}`;
            const reponse = reponses[cle] ?? "";
            return (
              <section key={cle} id={`apercu-${question.id}`} className={styles.element} aria-label={`Question ${i + 1}`}>
                {!question.parVersion && liste.length > 1 && pastilles("Variante", liste, v, (n) => setChoix((c) => ({ ...c, [question.id]: n })))}
                {attendues ? (
                  <CorrectionQuestion
                    questionnaire={questionnaire}
                    idAncre={`correction-${cle}`}
                    numero={i + 1}
                    rang={i + 1}
                    question={question}
                    variante={variante}
                    reponse={reponse}
                    correcte={estCorrecte(reponse, variante)}
                  />
                ) : (
                  <div>
                    <div className={styles.elementEntete}>
                      <h2>Question {i + 1}</h2>
                      <EtiquetteNotion question={question} />
                    </div>
                    <EnonceQuestion questionnaire={questionnaire} question={question} variante={variante} />
                    <ConsoleReponse
                      valeur={reponse}
                      onChange={(r) => setReponses((x) => ({ ...x, [cle]: r }))}
                      titre="Console — votre réponse"
                      libelle={`Votre réponse à la question ${i + 1}`}
                      placeholder="Écrivez exactement ce que le code affiche…"
                    />
                    {variante.casse && <p className={questions.astuce}>Pour cette question, les majuscules et les minuscules comptent.</p>}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
