/** Liste des questionnaires, et recherche dans toutes leurs questions. */
import React, { useEffect, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import { signalerErreur } from "../Erreurs/signalerErreur";
import styles from "../Evaluations/Evaluations.module.css";
import { idQuestionnaire, RENCONTRES_QUESTIONNAIRE } from "../Notions/sources";
import { questionsActives, variantesActives } from "../ValidationConnaissances/correction";
import type { Questionnaire } from "../ValidationConnaissances/types";
import { versionEnregistree } from "../ValidationConnaissances/version";
import { chercher } from "./brouillon";
import propres from "./AutoEvaluations.module.css";

export const PAGE = "/mon-espace/auto-evaluations";

export default function Liste(): JSX.Element {
  const [liste, setListe] = useState<{ rencontre: number; q: Questionnaire }[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [texte, setTexte] = useState("");

  useEffect(() => {
    let annule = false;
    Promise.all(RENCONTRES_QUESTIONNAIRE.map(async (rencontre) => ({ rencontre, q: (await versionEnregistree(idQuestionnaire(rencontre), true)).questionnaire }))).then(
      (l) => !annule && setListe(l),
      (e) => !annule && setErreur(signalerErreur("autoevaluations.liste", e, { annonce: false })),
    );
    return () => {
      annule = true;
    };
  }, []);

  if (erreur) {
    return (
      <p className={styles.erreurBloc} role="alert">
        {erreur}
      </p>
    );
  }
  if (!liste) return <p>Chargement…</p>;

  const trouvailles = liste.flatMap(({ rencontre, q }) => chercher(q, texte).map((t) => ({ ...t, rencontre })));
  return (
    <div className={styles.pile}>
      <label className={styles.champ}>
        <span className={styles.libelle}>Chercher dans tous les questionnaires</span>
        <input type="search" value={texte} placeholder="Une notion, un bout de code, une réponse…" onChange={(e) => setTexte(e.target.value)} />
      </label>
      <section className={styles.carte}>
        <div className={styles.tableauDefilant}>
          {texte.trim() ? (
            <table className={`${styles.tableau} ${propres.liste}`}>
              <caption className={styles.discret} role="status">
                {trouvailles.length === 0 ? "Aucune question trouvée." : `${trouvailles.length} question${trouvailles.length > 1 ? "s" : ""} trouvée${trouvailles.length > 1 ? "s" : ""}`}
              </caption>
              {trouvailles.length > 0 && (
                <>
                  <thead>
                    <tr>
                      <th scope="col">Rencontre</th>
                      <th scope="col">Question</th>
                      <th scope="col">Trouvé dans</th>
                      <th scope="col">
                        <span className={styles.invisible}>Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {trouvailles.map((t) => (
                      <tr key={`${t.rencontre}/${t.question.id}`}>
                        <td>R{String(t.rencontre).padStart(2, "0")}</td>
                        <th scope="row">
                          {t.numero} · {t.question.notion}
                          {t.question.retiree && " (retirée)"}
                        </th>
                        <td>{t.variante === undefined ? "la question" : `${t.question.parVersion ? "version" : "variante"} ${t.variante + 1}`}</td>
                        <td>
                          <Link to={`${PAGE}?rencontre=${t.rencontre}&question=${encodeURIComponent(t.question.id)}&variante=${(t.variante ?? 0) + 1}`} aria-label={`Modifier ${t.question.notion}`}>
                            Modifier
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </>
              )}
            </table>
          ) : (
            <table className={`${styles.tableau} ${propres.liste}`}>
              <thead>
                <tr>
                  <th scope="col">Questionnaire</th>
                  <th scope="col">Questions</th>
                  <th scope="col">Variantes</th>
                  <th scope="col">
                    <span className={styles.invisible}>Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {liste.map(({ rencontre, q }) => {
                  const questions = questionsActives(q);
                  const versions = q.versions && questions[0] ? variantesActives(questions[0]).length : 0;
                  return (
                    <tr key={rencontre}>
                      <th scope="row">{q.titre}</th>
                      <td>{questions.length}</td>
                      <td>
                        {questions.reduce((n, x) => n + variantesActives(x).length, 0)}
                        {versions > 0 && ` (${versions} version${versions > 1 ? "s" : ""})`}
                      </td>
                      <td>
                        <Link to={`${PAGE}?rencontre=${rencontre}`} aria-label={`Modifier ${q.titre}`}>
                          Modifier
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
