/**
 * Aperçu étudiant·e : les traces telles que l'étudiant·e les voit, avec les modifications non enregistrées. Même fenêtre que
 * l'aperçu d'une évaluation; même tableau et même correction que la trace du cours. Rien n'est écrit dans un compte.
 */
import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import styles from "../Evaluations/Evaluations.module.css";
import { LogoEval } from "../Evaluations/Icones";
import { tracesActives, type TracesRencontre } from "../TraceInteractive/cours";
import type { LigneSaisie, PorteeSaisie } from "../TraceInteractive/correction";
import { TraceASaisir, TraceCorrigee } from "../TraceInteractive/evaluation";
import { Introduction } from "../TraceInteractive/TracesDuCours";
import trace from "../TraceInteractive/styles.module.css";

export default function Apercu({ contenu, titre, depart, onFermer }: { contenu: TracesRencontre; titre: string; depart: string | null; onFermer: () => void }): JSX.Element {
  const traces = tracesActives(contenu);
  const [choisie, setChoisie] = useState(depart);
  const [reponses, setReponses] = useState<Record<string, { portees: PorteeSaisie[]; lignes: LigneSaisie[] }>>({});
  const [corrigee, setCorrigee] = useState(false);
  const t = traces.find((x) => x.id === choisie) ?? traces[0];

  useEffect(() => {
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onFermer();
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [onFermer]);

  return (
    <div className={styles.apercu} role="dialog" aria-modal="true" aria-labelledby="apercu-titre">
      <header className={styles.barreEval}>
        <span className={styles.logo} aria-hidden>
          <LogoEval />
        </span>
        <div className={styles.barreTitre}>
          <strong id="apercu-titre">Aperçu étudiant·e · {titre}</strong>
          <span className={styles.discret}>Rien n'est enregistré : la trace remplie ici reste dans l'aperçu.</span>
        </div>
        <span className={styles.espace} />
        {traces.length > 1 && (
          <div className={styles.pastilles} role="group" aria-label="Traces">
            {traces.map((x, i) => (
              <button key={x.id} type="button" title={x.titre} aria-pressed={x === t} aria-label={`Trace ${i + 1}, ${x.titre}`} className={clsx(styles.pastille, x === t && styles.pastilleActive)} onClick={() => setChoisie(x.id)}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
        <label className={styles.caseLigne}>
          <input type="checkbox" checked={corrigee} onChange={(e) => setCorrigee(e.target.checked)} />
          Montrer la correction
        </label>
        <button type="button" className="button button--secondary" onClick={onFermer}>
          Fermer l'aperçu
        </button>
      </header>
      <div className={styles.pleinCorps}>
        <div key={t.id} className={styles.colonneLecture}>
          {t.introduction && (
            <div>
              <Introduction texte={t.introduction} />
            </div>
          )}
          <section className={styles.element} aria-label={t.titre}>
            <div className={trace.conteneur}>
              {/* Le tableau suit dans son propre cadre (comme dans une évaluation) : rien sous le titre. */}
              <header className={trace.hero} style={{ marginBottom: "-1.5rem" }}>
                <div className={trace.heroIcone} aria-hidden>
                  🕵️
                </div>
                <div className={trace.heroTexte}>
                  <div className={trace.surtitre}>Trace d'exécution interactive</div>
                  <h3 className={trace.heroTitre}>{t.titre}</h3>
                  {!!t.notions?.length && (
                    <ul className={trace.notions} aria-label="Notions visées">
                      {t.notions.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </header>
            </div>
            {corrigee ? (
              <TraceCorrigee trace={t} reponse={reponses[t.id]} points={2} />
            ) : (
              <TraceASaisir titre={t.titre} code={t.code} reponse={reponses[t.id]} onChange={(portees, lignes) => setReponses((r) => ({ ...r, [t.id]: { portees, lignes } }))} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
