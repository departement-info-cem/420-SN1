import React, { useEffect, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import { chargerServices } from "../Compte/CompteContext";
import type { ChangementEvaluation } from "../Compte/services";
import styles from "./Exercices.module.css";
import { contradiction, estRevise, lectureNotions, LIBELLES, statutDe } from "./calculs";
import { IconeNotion } from "./Comparaison";
import { IconeStatut } from "./SuiviGroupe";
import type { EtatNotion, ExerciceCatalogue, ExerciceDoc, StatutIag } from "./types";

const STATUTS_CHOIX: StatutIag[] = ["parfait", "a-ameliorer", "erreur"];
const NOTIONS_CHOIX: EtatNotion[] = ["acquise", "a-revoir", "non-demontree"];
const LIBELLE_NOTION: Record<EtatNotion, string> = { acquise: "Acquise", "a-revoir": "À revoir", "non-demontree": "Non démontrée" };

/** Document tel qu'il sera une fois le changement enregistré : le choix s'affiche tout de suite. */
function avecChangement(doc: ExerciceDoc, c: ChangementEvaluation): ExerciceDoc {
  if ("statut" in c) {
    const auto = doc.statutRevise ? doc.statutAuto : doc.statut;
    return { ...doc, statut: c.statut ?? auto, statutRevise: c.statut !== null, statutAuto: auto };
  }
  const { id, etat } = c.notion;
  const v = doc.notions.find((n) => n.id === id);
  const auto = v?.revisee ? v.auto : v?.etat;
  const autres = doc.notions.filter((n) => n.id !== id);
  if (etat === null) return { ...doc, notions: auto ? [...autres, { id, etat: auto }] : autres };
  return { ...doc, notions: [...autres, { id, etat, revisee: true, ...(auto ? { auto } : {}) }] };
}

function Choix<T extends string>({
  nom,
  options,
  valeur,
  occupe,
  choisir,
}: {
  nom: string;
  options: { valeur: T; libelle: string; icone: ReactNode }[];
  valeur: string | undefined;
  occupe: boolean;
  choisir: (valeur: T) => void;
}): JSX.Element {
  return (
    <div role="group" aria-label={nom} className={styles.choixEvaluation}>
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          aria-pressed={o.valeur === valeur}
          // aria-disabled plutôt que disabled : le bouton garde le focus du clavier pendant l'enregistrement.
          aria-disabled={occupe}
          className={clsx(styles.optionEvaluation, o.valeur === valeur && styles[`option-${o.valeur}`])}
          onClick={() => !occupe && o.valeur !== valeur && choisir(o.valeur)}
        >
          {o.icone}
          {o.libelle}
        </button>
      ))}
    </div>
  );
}

/** « Valeur automatique : … · Revenir à la valeur automatique », sous une valeur modifiée. */
function ValeurAuto({ libelle, occupe, revenir }: { libelle: string; occupe: boolean; revenir: () => void }): JSX.Element {
  return (
    <p className={styles.valeurAuto}>
      Valeur automatique : {libelle} ·{" "}
      <button type="button" className={styles.lien} aria-disabled={occupe} onClick={() => !occupe && revenir()}>
        Revenir à la valeur automatique
      </button>
    </p>
  );
}

export const NOTE_ENREGISTREMENT = "Chaque changement est enregistré tout de suite. L'étudiant·e voit « Révisé par ton enseignant·e ».";

/** Statut et notions d'un exercice, enregistrés un changement à la fois (fonction modifierEvaluation). */
export function useEvaluation(uid: string, exo: ExerciceCatalogue, doc: ExerciceDoc) {
  // Version regardée à l'ouverture : si l'étudiant·e en remet une autre, on le dit au lieu de modifier la mauvaise.
  const [version] = useState(doc.commitSha ?? "");
  /** Affichage en avance sur Firestore; remplacé par le document dès qu'il change. */
  const [apercu, setApercu] = useState<ExerciceDoc | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState("");
  useEffect(() => setApercu(null), [doc]);
  const affiche = apercu ?? doc;
  const depassee = doc.commitSha !== version;

  async function enregistrer(changement: ChangementEvaluation) {
    setOccupe(true);
    setErreur(null);
    setAnnonce("Enregistrement…");
    const avant = apercu;
    const suivant = avecChangement(affiche, changement);
    setApercu(suivant);
    const s = await chargerServices();
    try {
      const r = await s.modifierEvaluation({ uid, exercice: exo.id, commitSha: version }, changement);
      setAnnonce(
        r.solutionManquante
          ? "Enregistré, mais la solution possible n'a pas été trouvée : l'étudiant·e ne pourra pas comparer son code."
          : "Enregistré.",
      );
    } catch (e) {
      // Retour à l'affichage d'avant CE changement (les précédents sont enregistrés), sauf si Firestore a répondu depuis.
      setApercu((a) => (a === suivant ? avant : a));
      setAnnonce("");
      setErreur(s.messageFonction(e));
    } finally {
      setOccupe(false);
    }
  }

  return { version, affiche, depassee, bloque: occupe || depassee, erreur, annonce, enregistrer };
}

/** Les choix eux-mêmes : statut, avertissement s'il contredit les notions, puis une rangée par notion. */
export default function ChoixEvaluation({
  exo,
  evaluation,
  justifications,
  large = false,
}: {
  exo: ExerciceCatalogue;
  evaluation: ReturnType<typeof useEvaluation>;
  /** Rédigées par l'IAG, par notion. */
  justifications: ReadonlyMap<string, string>;
  /** Pleine page : notion et justification à gauche, choix à droite. */
  large?: boolean;
}): JSX.Element {
  const { affiche, bloque, enregistrer } = evaluation;
  const statut = statutDe(affiche);
  const notions = lectureNotions(exo, affiche);
  const alerte = estRevise(affiche) ? contradiction(statut, notions) : null;
  return (
    <div className={clsx(styles.evaluation, large && styles.evaluationLarge)}>
      <section aria-label="Statut de l'exercice">
        <div className={styles.titreEvaluation}>
          <span>Statut de l'exercice</span>
          {affiche.statutRevise && <span className={styles.badgeRevise}>Modifié</span>}
        </div>
        <Choix
          nom="Statut de l'exercice"
          options={STATUTS_CHOIX.map((s) => ({ valeur: s, libelle: LIBELLES[s], icone: <IconeStatut statut={s} taille={14} /> }))}
          valeur={affiche.statut}
          occupe={bloque}
          // Choisir la valeur automatique revient à elle.
          choisir={(s) => void enregistrer({ statut: affiche.statutRevise && s === affiche.statutAuto ? null : s })}
        />
        {affiche.statutRevise ? (
          <ValeurAuto
            libelle={affiche.statutAuto ? LIBELLES[affiche.statutAuto] : "aucune"}
            occupe={bloque}
            revenir={() => void enregistrer({ statut: null })}
          />
        ) : (
          !affiche.statut && <p className={styles.valeurAuto}>Aucun statut automatique pour cette version.</p>
        )}
      </section>

      {alerte && (
        <p className={styles.alerteEvaluation} role="status">
          <strong>À vérifier :</strong> {alerte}
        </p>
      )}

      {exo.notions.length > 0 && (
        <section aria-label="Notions de l'exercice">
          <div className={styles.titreEvaluation}>Notions de l'exercice</div>
          <ul className={styles.listeEvaluation}>
            {notions.map((n) => {
              const verdict = affiche.notions.find((v) => v.id === n.id);
              const justification = justifications.get(n.id) ?? (verdict?.revisee ? undefined : verdict?.justification);
              return (
                <li key={n.id}>
                  <div className={styles.titreEvaluation}>
                    <span>{n.label}</span>
                    {n.revisee && <span className={styles.badgeRevise}>Modifié</span>}
                  </div>
                  <Choix
                    nom={`Verdict : ${n.label}`}
                    options={NOTIONS_CHOIX.map((e) => ({ valeur: e, libelle: LIBELLE_NOTION[e], icone: <IconeNotion etat={e} /> }))}
                    valeur={verdict?.etat ?? (n.etat === "a-venir" ? undefined : n.etat)}
                    occupe={bloque}
                    choisir={(e) => void enregistrer({ notion: { id: n.id, etat: verdict?.revisee && e === verdict.auto ? null : e } })}
                  />
                  {justification && (
                    <p className={styles.justificationIag}>
                      <span>IAG :</span> {justification}
                    </p>
                  )}
                  {n.revisee && (
                    <ValeurAuto
                      libelle={verdict?.auto ? LIBELLE_NOTION[verdict.auto] : "aucune"}
                      occupe={bloque}
                      revenir={() => void enregistrer({ notion: { id: n.id, etat: null } })}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
