/**
 * Aperçu étudiant·e (Éditeur, maquette 11) : l'évaluation telle qu'un·e étudiant·e la voit, version par version, sans
 * séance ni enregistrement. Les réponses tapées ici restent dans l'aperçu; « Montrer les réponses attendues » affiche
 * ce que voit l'étudiant·e après sa soumission (si l'évaluation le permet).
 */
import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { bilan } from "./correction";
import { LectureElement, NoteObtenue, Pointage } from "./Lecture";
import { SaisieElement, libelleGenre, texteMd } from "./Saisie";
import { elementVu, nombreVersions, totalPoints, type ContenuEvaluation, type Corrige, type Reponse, type Reponses } from "./types";
import { LogoEval } from "./Icones";
import styles from "./Evaluations.module.css";

export default function Apercu({ contenu, corrige, onFermer }: { contenu: ContenuEvaluation; corrige: Corrige; onFermer: () => void }): JSX.Element {
  const versions = nombreVersions(contenu.elements);
  const [variante, setVariante] = useState(0);
  const [reponses, setReponses] = useState<Reponses>({});
  const [attendues, setAttendues] = useState(false);

  const notes = attendues ? bilan(contenu.elements, corrige.elements, reponses, {}, variante) : null;

  useEffect(() => {
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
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
          <strong id="apercu-titre">Aperçu étudiant·e · {contenu.titre}</strong>
          <span className={styles.discret}>Rien n'est enregistré : les réponses tapées ici restent dans l'aperçu.</span>
        </div>
        <span className={styles.espace} />
        {versions > 1 && (
          <div className={styles.pastilles} role="group" aria-label="Version">
            {Array.from({ length: versions }, (_, i) => (
              <button key={i} type="button" aria-pressed={variante === i} className={clsx(styles.pastille, variante === i && styles.pastilleActive)} onClick={() => setVariante(i)}>
                Version {i + 1}
              </button>
            ))}
          </div>
        )}
        <label className={styles.caseLigne}>
          <input type="checkbox" checked={attendues} onChange={(e) => setAttendues(e.target.checked)} />
          Montrer les réponses attendues
        </label>
        <button type="button" className="button button--secondary" onClick={onFermer}>
          Fermer l'aperçu
        </button>
      </header>
      <div className={styles.pleinCorps}>
        <div className={styles.colonneLecture}>
          <div>
            <h1 className={styles.titreEval}>{contenu.titre}</h1>
            {contenu.consignes && <div className={styles.consignes}>{texteMd(contenu.consignes)}</div>}
            <p className={styles.discret}>
              {contenu.dureeMin ? `Durée prévue : environ ${contenu.dureeMin} min. ` : ""}C'est ton enseignant·e qui met fin à l'évaluation. Total :{" "}
              {totalPoints(contenu.elements)} points.
              {versions > 1 ? ` Version ${variante + 1} sur ${versions} (chaque étudiant·e en reçoit une, tirée de son compte).` : ""}
            </p>
            {attendues && !contenu.revelerReponses && (
              <p className={styles.bandeauAttention}>Cette évaluation ne montre pas les réponses attendues aux étudiant·es après la soumission.</p>
            )}
            {notes && <Pointage bilan={notes} />}
          </div>
          {contenu.elements.map((e, i) => {
            const vu = elementVu(e, variante);
            return (
              <section key={`${e.id}-${variante}`} className={styles.element} aria-labelledby={`apercu-${e.id}`}>
                <div className={styles.elementEntete}>
                  <h2 id={`apercu-${e.id}`}>
                    {i + 1} · {e.type === "trace" ? e.titre ?? "Complète la trace d'exécution" : e.type === "code" ? "Écris le programme" : "Question"}
                  </h2>
                  {notes ? (
                    <NoteObtenue note={notes.elements[i]} />
                  ) : (
                    <span className={styles.discret}>
                      {libelleGenre(e)} · {e.points} {e.points > 1 ? "points" : "point"}
                    </span>
                  )}
                </div>
                {vu.enonce && <div className={styles.enonce}>{texteMd(vu.enonce)}</div>}
                {attendues ? (
                  <LectureElement element={e} reponse={reponses[e.id]} corrige={corrige.elements[e.id]} variante={variante} pasAPas />
                ) : (
                  <SaisieElement element={vu} reponse={reponses[e.id]} onChange={(r: Reponse) => setReponses((p) => ({ ...p, [e.id]: r }))} />
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
