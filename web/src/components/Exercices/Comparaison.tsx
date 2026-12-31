import React, { useEffect, useRef } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { Highlight } from "prism-react-renderer";
import { usePrismTheme } from "@docusaurus/theme-common";
import styles from "./Exercices.module.css";
import { dateLisible, estRevise, LIBELLES, libelleExecution, lignesNumerotees, remarqueVisible, statutDe } from "./calculs";
import { useExercices } from "./ExercicesContext";
import { LIEN_JOURNAL } from "../EspaceEtudiant/liens";
import type { ExerciceCatalogue, ExerciceDoc, LectureNotion, LigneSignalee, Statut } from "./types";

const LIBELLE_NOTION: Record<LectureNotion["etat"], string> = {
  acquise: "Acquise",
  "a-revoir": "À revoir",
  "non-demontree": "Non démontrée",
  "a-venir": "À venir",
};

const CLASSE_STATUT: Record<Statut, string> = {
  parfait: styles.badgeParfait,
  "a-ameliorer": styles.badgeAmeliorer,
  erreur: styles.badgeErreur,
  "en-correction": styles.badgeCorrection,
  remis: styles.badgeRemis,
  "non-commence": styles.badgeNeutre,
};

const LIBELLE_LIGNE: Record<LigneSignalee["type"], string> = { erreur: "erreur", amelioration: "amélioration possible" };

/** Pictogramme d'état d'une notion (maquette de l'écran 3), décoratif : l'état est aussi écrit en toutes lettres. */
export function IconeNotion({ etat }: { etat: LectureNotion["etat"] }): JSX.Element {
  const commun = { width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": true, className: styles.iconeNotion } as const;
  if (etat === "acquise") {
    return (
      <svg {...commun}>
        <circle cx="8" cy="8" r="7" fill="var(--ex-parfait-plein)" />
        <path d="M4.5 8.3l2.3 2.3 4.7-4.9" fill="none" stroke="var(--ex-fond)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (etat === "a-revoir") {
    return (
      <svg {...commun}>
        <path d="M8 1.5l7 12.5H1z" fill="var(--ex-revoir-icone)" strokeLinejoin="round" />
        <path d="M8 6v4M8 11.6v.4" stroke="#1b1b1d" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg {...commun}>
      <circle cx="8" cy="8" r="6" fill="none" stroke="var(--ex-neutre)" strokeWidth="1.6" strokeDasharray="3 2" />
    </svg>
  );
}

/**
 * Code Python numéroté et coloré (thème Prism du site, comme les blocs de code du cours); les lignes signalées
 * (erreur, amélioration) sont surlignées et annoncées aux lecteurs d'écran.
 */
export function CodeNumerote({ code, lignes = [], titre }: { code: string; lignes?: LigneSignalee[]; titre: string }): JSX.Element {
  const theme = usePrismTheme();
  const numerotees = lignesNumerotees(code, lignes);
  // Même découpage que lignesNumerotees (fins de ligne normalisées, lignes vides finales retirées) : tokens[i] ↔ numerotees[i].
  const source = numerotees.map((l) => l.texte).join("\n");
  return (
    <Highlight theme={theme} code={source} language="python">
      {({ className, style, tokens, getTokenProps }) => (
        <pre className={clsx(className, styles.code, styles.codeNumerote)} style={style} aria-label={titre} tabIndex={0}>
          {numerotees.map((l, i) => (
            <span
              key={l.numero}
              className={clsx(
                styles.codeLigne,
                l.types.includes("erreur") ? styles.ligneErreur : l.types.includes("amelioration") && styles.ligneAmelioration,
              )}
            >
              <span className={styles.numero} aria-hidden="true">
                {l.numero}
              </span>
              <span>
                {l.texte ? (tokens[i] ?? []).map((token, k) => <span key={k} {...getTokenProps({ token })} />) : " "}
              </span>
              {l.types.length > 0 && <span className="sr-only"> (ligne {l.numero} : {l.types.map((t) => LIBELLE_LIGNE[t]).join(", ")})</span>}
              {"\n"}
            </span>
          ))}
        </pre>
      )}
    </Highlight>
  );
}

/**
 * Écran 3 — Comparaison (offerte pour « parfait » et « à améliorer », voir peutComparer) :
 * la dernière version corrigée de l'étudiant, lignes signalées surlignées, à côté de la solution possible.
 * La remarque et les justifications n'apparaissent qu'une fois validées par l'enseignant; les notions et la remarque
 * ne sont montrées qu'avec le consentement à la rétroaction IAG. Ouvrir la comparaison est journalisé
 * (consultation-comparaison), et la fenêtre le dit à l'étudiant.
 * Exercice « en erreur » (voir peutVoirErreurs) : mêmes remarques, notions et code, sans la solution possible;
 * l'ouverture est journalisée aussi (consultation-erreurs).
 * `enseignant` : vue d'un·e enseignant·e (écran 9, « Voir son code et la solution possible ») : textes à la 3e personne,
 * aucune journalisation (le journal ne concerne que les consultations des étudiants).
 */
export default function Comparaison({
  exo,
  doc,
  notions,
  iag,
  onClose,
  enseignant,
}: {
  exo: ExerciceCatalogue;
  doc: ExerciceDoc;
  notions: LectureNotion[];
  iag: boolean;
  onClose: () => void;
  enseignant?: { nom: string };
}): JSX.Element {
  const { journaliserRetroaction } = useExercices();
  const fermer = useRef<HTMLButtonElement>(null);
  const remarque = iag ? remarqueVisible(doc) : null;
  const enAttente = iag && !remarque && doc.remarqueEtat === "en-attente";
  const iagEnPreparation = iag && doc.iagEnAttente;
  const dateStatut = dateLisible(doc.statutLe);
  const statut = statutDe(doc, iag);
  const sansSolution = !enseignant && statut === "erreur";
  const execution = libelleExecution(doc);
  const lignesExecution = doc.lignes.filter((l) => l.source === "execution");
  // Lignes de Qwen : seulement avec le consentement (elles sont déjà absentes du document sans consentement).
  const lignes = iag ? doc.lignes : lignesExecution;

  useEffect(() => {
    if (!enseignant) journaliserRetroaction(sansSolution ? "consultation-erreurs" : "consultation-comparaison", exo.rencontre, exo.id);
    // Une seule journalisation par ouverture (ou quand la solution apparaît : exercice recorrigé, fenêtre ouverte).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sansSolution]);

  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    fermer.current?.focus();
    const surTouche = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", surTouche);
    return () => {
      document.removeEventListener("keydown", surTouche);
      precedent?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={clsx(styles.carte, styles.fond)} onClick={onClose}>
      <div className={styles.dialogue} role="dialog" aria-modal="true" aria-labelledby="titre-comparaison" onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogueEntete}>
          <div>
            <h2 id="titre-comparaison">
              {enseignant ? `Code de ${enseignant.nom} et solution possible : ${exo.titre}` : `${sansSolution ? "Mes erreurs" : "Comparer avec la solution possible"} : ${exo.titre}`}
            </h2>
            <div className={styles.meta}>
              <span className={clsx(styles.badge, CLASSE_STATUT[statut])}>{LIBELLES[statut]}</span>
              {doc.statut && !doc.statutRevise && <span>Statut établi par IAG</span>}
              {iag && estRevise(doc) && (
                <span className={styles.badgeRevise}>{enseignant ? "Révisé par un·e enseignant·e" : "Révisé par ton enseignant·e"}</span>
              )}
              {dateStatut && <span>Dernier changement de statut : {dateStatut}</span>}
              {execution && <span>Exécution : {execution}</span>}
            </div>
          </div>
          <button ref={fermer} type="button" className={styles.fermer} onClick={onClose} aria-label={sansSolution ? "Fermer" : "Fermer la comparaison"}>
            ×
          </button>
        </div>

        {iag && (remarque || enAttente || iagEnPreparation) && (
          <section aria-labelledby="titre-remarques">
            <h3 id="titre-remarques">Remarques</h3>
            {remarque && (
              <>
                <p className={styles.soustitre}>
                  {enseignant ? "Rétroaction préparée par IAG et validée par un·e enseignant·e" : "Rétroaction préparée par IAG et validée par ton enseignant"}
                </p>
                <p className={styles.remarque}>{remarque}</p>
              </>
            )}
            {!remarque && (enAttente || iagEnPreparation) && (
              <>
                <p className={styles.soustitre}>
                  {enseignant
                    ? iagEnPreparation
                      ? "La rétroaction IAG est en préparation."
                      : "Une rétroaction préparée par l'IAG attend la validation d'un·e enseignant·e : l'étudiant·e ne la voit pas encore."
                    : iagEnPreparation
                      ? "La rétroaction IAG est en préparation : elle s'affichera ici une fois validée par ton enseignant"
                      : "Une rétroaction plus détaillée peut être disponible sur demande. Si tu en ressens le besoin, parles-en à ton enseignant·e."}
                </p>
                {!enseignant && doc.statut === "a-ameliorer" && !doc.statutRevise && (
                  <p className={styles.remarque}>
                    Le statut « À améliorer » est établi automatiquement : il y a une faible chance qu'il s'agisse d'un faux
                    positif, c'est-à-dire que ton code soit en fait correct. Compare avec la solution possible, puis discute-en
                    avec ton enseignant pour comprendre ce qui peut être amélioré (ou confirmer que ton code est bon).
                  </p>
                )}
              </>
            )}
          </section>
        )}

        {iag && notions.length > 0 && (
          <section aria-labelledby="titre-notions">
            <div className={styles.enteteSection}>
              <h3 id="titre-notions">Notions de l'exercice</h3>
              <span className={styles.soustitre}>{notions.some((n) => n.revisee) ? "Verdicts déterminés par IAG, sauf ceux marqués « révisée »" : "Verdicts déterminés par IAG"}</span>
            </div>
            <ul className={styles.grilleNotions}>
              {notions.map((n) => (
                <li key={n.id} className={styles.carteNotion}>
                  <div className={styles.notionEntete}>
                    <span className={styles.notionNom}>
                      <IconeNotion etat={n.etat} />
                      {n.label}
                    </span>
                    <span className={styles.notionEtat}>
                      {LIBELLE_NOTION[n.etat]}
                      {n.revisee && " (révisée)"}
                    </span>
                  </div>
                  {n.justification && <div className={styles.notionJustification}>{n.justification}</div>}
                </li>
              ))}
            </ul>
            {notions.some((n) => n.etat === "non-demontree") && (
              <p className={styles.note}>« Non démontrée » veut dire que l'exercice ne permet pas de conclure. Ce n'est pas un échec.</p>
            )}
          </section>
        )}

        {!enseignant && !sansSolution && (
          <p className={styles.note}>Ta solution peut être différente et quand même bonne. Compare surtout la logique, pas les noms de variables.</p>
        )}

        <div className={styles.colonnes}>
          <div className={styles.colonne}>
            <h3>{enseignant ? "Sa dernière version" : "Ta dernière version"}</h3>
            {doc.codeEtudiant ? (
              <CodeNumerote code={doc.codeEtudiant} lignes={lignes} titre={enseignant ? `Dernière version de ${enseignant.nom}` : "Ta dernière version"} />
            ) : (
              <p className={styles.vide}>Aucun code n'a été conservé pour cet exercice.</p>
            )}
            {lignes.length > 0 && (
              <p className={styles.note}>
                <span className={clsx(styles.pastilleLigne, styles.ligneErreur)} aria-hidden="true" /> erreur{" "}
                <span className={clsx(styles.pastilleLigne, styles.ligneAmelioration)} aria-hidden="true" /> amélioration possible
              </p>
            )}
          </div>
          <div className={styles.colonne}>
            <h3>Solution possible</h3>
            {sansSolution ? (
              <p className={styles.vide}>
                Corrige ton code, puis remets-le.
                <br />
                Tu pourras le comparer avec la solution possible quand il ne sera plus « En erreur ».
              </p>
            ) : doc.solutionPossible ? (
              <CodeNumerote code={doc.solutionPossible} titre="Solution possible" />
            ) : (
              <p className={styles.vide}>Aucune solution possible n'est disponible pour cet exercice.</p>
            )}
          </div>
        </div>
        {!enseignant && (
          <p className={styles.note}>
            L'ouverture de cette fenêtre est notée dans ton <Link to={LIEN_JOURNAL}>journal du cours</Link>, que ton enseignant·e peut consulter.
          </p>
        )}
      </div>
    </div>
  );
}
