/** Liste des traces par rencontre, et recherche dans leur contenu. */
import React, { useEffect, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import propres from "../AutoEvaluations/AutoEvaluations.module.css";
import { signalerErreur } from "../Erreurs/signalerErreur";
import styles from "../Evaluations/Evaluations.module.css";
import { TITRES } from "../Notions/rencontres";
import { idQuestionnaire, RENCONTRES_TRACES } from "../Notions/sources";
import { tracesActives, type TraceCours } from "../TraceInteractive/cours";
import { tracesEnregistrees } from "../TraceInteractive/version";
import { trouver } from "./brouillon";

export const PAGE = "/mon-espace/traces";
export const titreCourt = (titre: string): string => titre.replace(/^Exercice\s*-\s*/, "");

export default function Liste(): JSX.Element {
  const [liste, setListe] = useState<{ rencontre: number; traces: TraceCours[] }[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [texte, setTexte] = useState("");

  useEffect(() => {
    let annule = false;
    Promise.all(RENCONTRES_TRACES.map(async (rencontre) => ({ rencontre, traces: (await tracesEnregistrees(idQuestionnaire(rencontre), true)).contenu.traces }))).then(
      (l) => !annule && setListe(l),
      (e) => !annule && setErreur(signalerErreur("traces.liste", e, { annonce: false })),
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

  const trouvailles = liste.flatMap(({ rencontre, traces }) =>
    traces.flatMap((trace) => {
      const t = trouver(trace, texte);
      return t ? [{ ...t, trace, rencontre }] : [];
    }),
  );
  const s = trouvailles.length > 1 ? "s" : "";
  return (
    <div className={styles.pile}>
      <label className={styles.champ}>
        <span className={styles.libelle}>Chercher dans toutes les traces</span>
        <input type="search" value={texte} placeholder="Une notion, un bout de code, une explication…" onChange={(e) => setTexte(e.target.value)} />
      </label>
      <section className={styles.carte}>
        <div className={styles.tableauDefilant}>
          {texte.trim() ? (
            <table className={`${styles.tableau} ${propres.liste}`}>
              <caption className={styles.discret} role="status">
                {trouvailles.length === 0 ? "Aucune trace trouvée." : `${trouvailles.length} trace${s} trouvée${s}`}
              </caption>
              {trouvailles.length > 0 && (
                <>
                  <thead>
                    <tr>
                      <th scope="col">Rencontre</th>
                      <th scope="col">Trace</th>
                      <th scope="col">Trouvé dans</th>
                      <th scope="col">
                        <span className={styles.invisible}>Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {trouvailles.map(({ trace, rencontre, ou, etape }) => (
                      <tr key={trace.id}>
                        <td>R{String(rencontre).padStart(2, "0")}</td>
                        <th scope="row">
                          {titreCourt(trace.titre)}
                          {trace.retiree && " (retirée)"}
                        </th>
                        <td>{ou}</td>
                        <td>
                          <Link to={`${PAGE}?rencontre=${rencontre}&trace=${encodeURIComponent(trace.id)}&etape=${(etape ?? 0) + 1}`} aria-label={`Modifier ${trace.titre}`}>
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
                  <th scope="col">Rencontre</th>
                  <th scope="col">Traces</th>
                  <th scope="col">
                    <span className={styles.invisible}>Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {liste.map(({ rencontre, traces }) => (
                  <tr key={rencontre}>
                    <th scope="row">
                      Rencontre {rencontre} · {TITRES[rencontre]}
                    </th>
                    <td>
                      {tracesActives({ id: "", traces }).map((t) => (
                        <div key={t.id}>{titreCourt(t.titre)}</div>
                      ))}
                      {traces.every((t) => t.retiree) && "Aucune"}
                    </td>
                    <td>
                      <Link to={`${PAGE}?rencontre=${rencontre}`} aria-label={`Modifier les traces de la rencontre ${rencontre}`}>
                        Modifier
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
