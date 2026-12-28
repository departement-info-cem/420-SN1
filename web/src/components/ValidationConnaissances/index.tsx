import React, { JSX, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import AncreActivite from "../Exercices/AncreActivite";
import { useProgression, VoileProgression } from "../Progression";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import CodeBlock from "@theme/CodeBlock";
import QuestionText from "../Quiz/QuestionText";
import type { Questionnaire, QuestionValidation, Variante } from "./types";
import {
  diagnostic,
  estCorrecte,
  formaterDuree,
  lireSauvegarde,
  nettoyerCode,
  MINIMUM_CIBLE,
  nouvelleTentative,
  totalQuestions,
  trouverVariante,
  type EntreeHistorique,
  type Sauvegarde,
  type Tentative,
} from "./correction";
import styles from "./styles.module.css";
import { premierDuMois } from "../../utils/premierDuMois";

const ENONCE_PAR_DEFAUT = "Qu'affiche ce code dans la console ?";

type Mode = "complet" | "ratees" | "cible";
/** Temps moyen estimé par question, pour annoncer la durée du questionnaire. */
const SECONDES_PAR_QUESTION = 40;

interface ItemResolu {
  numero: number;
  question: QuestionValidation;
  variante: Variante;
}

/**
 * Questionnaire d'auto-validation des connaissances.
 *
 * - Une variante différente de chaque question est tirée à chaque tentative.
 * - Aucune réponse n'est révélée avant la correction ; ensuite : résultat,
 *   explication de chaque bonne réponse, justification de la question et lien vers la matière.
 * - La tentative en cours, l'historique et les notions maîtrisées sont enregistrés dans le compte de l'étudiant
 *   (Firebase, voir src/components/Progression); sans session, le questionnaire est flouté sous une invitation
 *   à se connecter.
 *
 * Usage (MDX) :
 *   import r02 from "@site/src/data/validations/r02";
 *   <ValidationConnaissances questionnaire={r02} />
 */
export default function ValidationConnaissances({ questionnaire }: { questionnaire: Questionnaire }): JSX.Element {
  const analyser = useCallback((brut: string | null) => lireSauvegarde(questionnaire, brut), [questionnaire]);
  const { sauvegarde, mettreAJour, etat, erreur, enregistrement } = useProgression<Sauvegarde>({
    type: "questionnaires",
    id: questionnaire.id,
    analyser,
  });

  /** complet : tout le questionnaire ; ratees : reprise des notions ratées ; cible : notions choisies. */
  const demarrer = (questions: QuestionValidation[], mode: Mode) =>
    mettreAJour((s) => {
      const uniques = questions.filter((q, i) => questions.indexOf(q) === i);
      const { tentative, vues } = nouvelleTentative(uniques, s.vues, s.tentative, {
        partielle: mode !== "complet",
        cible: mode === "cible",
      });
      return { ...s, tentative, vues };
    });

  const modifierTentative = (modif: (t: Tentative) => Tentative) =>
    mettreAJour((s) => (s.tentative ? { ...s, tentative: modif(s.tentative) } : s));

  const corriger = () =>
    mettreAJour((s) => {
      if (!s.tentative) return s;
      const t = s.tentative;
      const fin = Date.now();
      // Une notion posée plusieurs fois n'est maîtrisée que si toutes ses variantes sont réussies.
      const resultats: Record<string, boolean> = {};
      let bonnes = 0;
      t.items.forEach((item, i) => {
        const trouve = trouverVariante(questionnaire, item);
        const ok = !!trouve && estCorrecte(t.reponses[i], trouve.variante);
        // Un défi combine plusieurs notions : il compte dans le score, pas dans la maîtrise.
        if (trouve && !trouve.question.defi) resultats[item.questionId] = (resultats[item.questionId] ?? true) && ok;
        if (ok) bonnes++;
      });
      const maitrise = { ...s.maitrise, ...resultats };
      const entree: EntreeHistorique = {
        date: fin,
        bonnes,
        total: t.items.length,
        dureeMs: fin - t.debut,
        partielle: t.partielle,
        cible: t.cible,
      };
      return { ...s, maitrise, tentative: { ...t, fin }, historique: [...s.historique, entree].slice(-30) };
    });

  const abandonner = () => mettreAJour((s) => ({ ...s, tentative: null }));

  // Sans session, seul l'exercice est flouté : l'en-tête de l'accueil (titre, consigne) reste lisible.
  const envelopper = (enfants: ReactNode) => (
    <VoileProgression etat={etat} erreur={erreur} enregistrement={enregistrement} nom="ce questionnaire">
      {enfants}
    </VoileProgression>
  );

  let contenu: ReactNode;
  if (!sauvegarde) {
    contenu = envelopper(<p className={styles.chargement}>Chargement du questionnaire…</p>);
  } else if (!sauvegarde.tentative) {
    contenu = (
      <Accueil
        questionnaire={questionnaire}
        sauvegarde={sauvegarde}
        onCommencer={() => demarrer(questionnaire.questions, "complet")}
        onEntrainer={(questions) => demarrer(questions, "cible")}
        envelopperSuite={envelopper}
      />
    );
  } else {
    const tentative = sauvegarde.tentative;
    const items = tentative.items
      .map((item) => trouverVariante(questionnaire, item))
      .filter((x): x is ItemResolu => x !== null);
    contenu = envelopper(
      tentative.fin ? (
        <Resultats
          questionnaire={questionnaire}
          tentative={tentative}
          items={items}
          historique={sauvegarde.historique}
          onRecommencer={() => demarrer(questionnaire.questions, "complet")}
          onReprendreRatees={(questions) => demarrer(questions, tentative.cible ? "cible" : "ratees")}
          onAccueil={abandonner}
        />
      ) : (
        <Passation
          questionnaire={questionnaire}
          tentative={tentative}
          items={items}
          onModifier={modifierTentative}
          onCorriger={corriger}
          onAbandonner={abandonner}
        />
      ),
    );
  }

  return (
    <section className={styles.conteneur}>
      <AncreActivite id={`questionnaire-${questionnaire.id}`} />
      {contenu}
    </section>
  );
}

/* ═══════════════════════════════════ Utilitaires ═══════════════════════════════════ */

function mouvementReduit(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Fait monter un nombre de 0 jusqu'à `cible` (animation de score). */
function useCompteur(cible: number, actif: boolean, duree = 1100): number {
  const [valeur, setValeur] = useState(actif ? 0 : cible);
  useEffect(() => {
    if (!actif || mouvementReduit()) {
      setValeur(cible);
      return;
    }
    let raf = 0;
    const debut = performance.now();
    const pas = (t: number) => {
      const p = Math.min(1, (t - debut) / duree);
      setValeur(Math.round(cible * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [cible, actif, duree]);
  return valeur;
}

/** Fait défiler jusqu'à l'élément si son haut est sorti de l'écran. */
function montrer(el: HTMLElement | null) {
  const rect = el?.getBoundingClientRect();
  if (rect && rect.top < 70) el!.scrollIntoView({ behavior: mouvementReduit() ? "auto" : "smooth", block: "start" });
}

function niveau(pct: number, seuil: number): { emoji: string; titre: string } {
  if (pct === 100) return { emoji: "🏆", titre: "Maîtrise totale!" };
  if (pct >= seuil) return { emoji: "🌟", titre: "Excellent!" };
  if (pct >= 70) return { emoji: "🔥", titre: "Presque là!" };
  if (pct >= 40) return { emoji: "💪", titre: "En progression" };
  return { emoji: "🌱", titre: "C'est un début" };
}

/**
 * Code commun à toutes les questions (ex. la fonction qui crée les données). S'il est accompagné
 * d'un tableau de données, le tableau est toujours visible et le code est replié dessous ;
 * sinon, seul le code est affiché, replié.
 */
function Preambule({ questionnaire }: { questionnaire: Questionnaire }): JSX.Element | null {
  const p = questionnaire.preambule;
  if (!p) return null;
  const code = (
    <CodeBlock language="python" showLineNumbers>
      {nettoyerCode(p.code)}
    </CodeBlock>
  );
  if (!p.tableau) {
    return (
      <details className={styles.preambule}>
        <summary>📊 {p.titre}</summary>
        {code}
      </details>
    );
  }
  const t = p.tableau;
  // Colonne numérique : alignée à droite, comme dans l'affichage de Pandas.
  const numeriques = t.colonnes.map((_, j) =>
    t.lignes.every((ligne) => ligne[j] === "NaN" || !Number.isNaN(Number(ligne[j]))),
  );
  return (
    <div className={styles.donnees}>
      <p className={styles.donneesTitre}>
        📊 {p.titre}{" "}
        <span className={styles.donneesTaille}>
          · {t.lignes.length} lignes × {t.colonnes.length} colonnes
        </span>
      </p>
      <div className={styles.donneesDefilement}>
        <table className={styles.donneesTableau}>
          <thead>
            <tr>
              <th className={styles.donneesIndex}>
                <span className={styles.srOnly}>Index</span>
              </th>
              {t.colonnes.map((c, j) => (
                <th key={c} className={clsx(numeriques[j] && styles.donneesNum)}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.lignes.map((ligne, i) => (
              <tr key={i}>
                <th scope="row" className={styles.donneesIndex}>
                  {i}
                </th>
                {ligne.map((v, j) => (
                  <td
                    key={j}
                    className={clsx(numeriques[j] && styles.donneesNum, v === "NaN" && styles.donneesNan)}
                  >
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className={styles.donneesCode}>
        <summary>Voir le code qui crée ces données</summary>
        {code}
      </details>
    </div>
  );
}

/** Étiquette de la notion évaluée (dorée pour un défi, qui combine plusieurs notions). */
function EtiquetteNotion({ question }: { question: QuestionValidation }): JSX.Element {
  return (
    <span className={clsx(styles.notion, question.defi && styles.notionDefi)}>
      {question.defi && "🏆 Défi · "}
      {question.notion}
    </span>
  );
}

function BadgeMode({ tentative }: { tentative: Tentative }): JSX.Element | null {
  if (tentative.cible) return <span className={styles.badge}>🎯 Entraînement ciblé</span>;
  if (tentative.partielle) return <span className={styles.badge}>🔁 Questions ratées</span>;
  return null;
}

/* ═══════════════════════════════════ Accueil ═══════════════════════════════════ */

function Accueil({
  questionnaire,
  sauvegarde,
  onCommencer,
  onEntrainer,
  envelopperSuite,
}: {
  questionnaire: Questionnaire;
  sauvegarde: Sauvegarde;
  onCommencer: () => void;
  onEntrainer: (questions: QuestionValidation[]) => void;
  /** Enveloppe tout ce qui suit l'en-tête (voile de connexion). */
  envelopperSuite: (enfants: ReactNode) => ReactNode;
}): JSX.Element {
  const questions = questionnaire.questions;
  const notions = questions.filter((q) => !q.defi);
  const nbDefis = questions.length - notions.length;
  const nbVariantes = questions.reduce((n, q) => n + q.variantes.length, 0);
  /** Vrai si au moins une question a plusieurs variantes (les tentatives diffèrent alors). */
  const avecVariantes = nbVariantes > questions.length;
  const nbQuestions = totalQuestions(questions);
  const minutes = Math.max(1, Math.round((nbQuestions * SECONDES_PAR_QUESTION) / 60));
  const completes = sauvegarde.historique.filter((h) => !h.partielle);
  const meilleur = completes.length ? Math.max(...completes.map((h) => Math.round((100 * h.bonnes) / h.total))) : null;
  const dejaFait = notions.some((q) => q.id in sauvegarde.maitrise);
  const maitrisees = notions.filter((q) => sauvegarde.maitrise[q.id]);
  const pctMaitrise = Math.round((100 * maitrisees.length) / notions.length);

  return (
    <div className={styles.apparition}>
      <div className={styles.hero}>
        <div className={styles.heroIcone} aria-hidden="true">
          🧠
        </div>
        <div className={styles.heroTexte}>
          <span className={styles.surtitre}>Auto-validation des connaissances</span>
          <h3 className={styles.heroTitre}>{questionnaire.titre}</h3>
          <p className={styles.heroSousTitre}>
            {dejaFait
              ? pctMaitrise === 100
                ? "Toutes les notions sont maîtrisées : refaites-le pour vous assurer que ce n'était pas de la chance!"
                : avecVariantes
                  ? "Chaque tentative propose de nouvelles variantes. Visez toutes les notions en vert!"
                  : "Lisez les explications des questions ratées, puis visez toutes les notions en vert!"
              : avecVariantes
                ? "Entraînez-vous dans les mêmes conditions qu'en classe. Les questions changent à chaque tentative."
                : "Entraînez-vous dans les mêmes conditions qu'en classe."}
          </p>
        </div>
      </div>

      {envelopperSuite(
        <>
          <div className={styles.stats}>
            <span className={styles.stat}>
              <span aria-hidden="true">📝</span> <strong>{nbQuestions}</strong> questions
            </span>
            {nbDefis > 0 && (
              <span className={styles.stat}>
                <span aria-hidden="true">🏆</span> dont <strong>{nbDefis}</strong> défi{nbDefis > 1 ? "s" : ""}
              </span>
            )}
            <span className={styles.stat}>
              <span aria-hidden="true">⏱️</span>{" "}
              {questionnaire.duree ? (
                <strong>{questionnaire.duree}</strong>
              ) : (
                <>
                  environ <strong>{minutes} min</strong>
                </>
              )}
            </span>
            {avecVariantes && (
              <span className={styles.stat}>
                <span aria-hidden="true">🎲</span> <strong>{nbVariantes}</strong> variantes
              </span>
            )}
            {meilleur !== null && (
              <span className={clsx(styles.stat, styles.statRecord)}>
                <span aria-hidden="true">🥇</span> record : <strong>{meilleur} %</strong>
              </span>
            )}
          </div>

          {dejaFait && (
            <div className={styles.maitrise}>
              <div className={styles.maitriseEntete}>
                <strong>Notions maîtrisées</strong>
                <span className={styles.maitriseCompte}>
                  {maitrisees.length} / {notions.length}
                </span>
              </div>
              <div className={styles.jauge} aria-hidden="true">
                <span style={{ width: `${pctMaitrise}%` }} />
              </div>
              <ul className={styles.puces}>
                {notions.map((q) => {
                  const etat = sauvegarde.maitrise[q.id];
                  return (
                    <li
                      key={q.id}
                      className={clsx(styles.puce, etat === true && styles.puceOk, etat === false && styles.puceKo)}
                      title={etat === undefined ? "Pas encore évaluée" : etat ? "Réussie à la dernière tentative" : "À revoir"}
                    >
                      <span aria-hidden="true">{etat === true ? "✓" : etat === false ? "✗" : "•"}</span> {q.notion}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <details className={styles.regles} open={!dejaFait}>
            <summary>📋 Règles du jeu</summary>
            {questionnaire.consignes && <QuestionText texte={questionnaire.consignes} />}
          </details>

          <div className={styles.ctaZone}>
            <button className={clsx("button button--primary button--lg", styles.cta)} onClick={onCommencer}>
              {sauvegarde.historique.length ? "Questionnaire complet 🎓" :"🚀 C'est parti!"}
            </button>
          </div>

          <EntrainementCible
            notions={notions}
            maitrise={sauvegarde.maitrise}
            debloque={completes.length > 0}
            onCommencer={onEntrainer}
          />

          <Historique historique={sauvegarde.historique} />
        </>,
      )}
    </div>
  );
}

/**
 * Entraînement ciblé (présentation en deux colonnes) : « À revoir » (cochées d'office) et
 * « Maîtrisées » (repliées). Chaque notion choisie est posée au moins MINIMUM_CIBLE fois.
 * Débloqué après une première tentative complète, qui sert de diagnostic.
 */
function EntrainementCible({
  notions,
  maitrise,
  debloque,
  onCommencer,
}: {
  notions: QuestionValidation[];
  maitrise: Record<string, boolean>;
  debloque: boolean;
  onCommencer: (questions: QuestionValidation[]) => void;
}): JSX.Element {
  const aRevoir = notions.filter((q) => maitrise[q.id] !== true);
  const maitrisees = notions.filter((q) => maitrise[q.id] === true);
  const [ouvert, setOuvert] = useState(false);
  const [toutVoir, setToutVoir] = useState(false);
  const [choix, setChoix] = useState<Set<string>>(() => new Set(aRevoir.map((q) => q.id)));
  const choisies = notions.filter((q) => choix.has(q.id));
  const nb = totalQuestions(choisies, MINIMUM_CIBLE);
  const nbMaitriseesChoisies = maitrisees.filter((q) => choix.has(q.id)).length;
  const APERCU = 3;
  const maitriseesVisibles = toutVoir || aRevoir.length === 0 ? maitrisees : maitrisees.slice(0, APERCU);

  const basculer = (id: string) =>
    setChoix((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  /** Coche ou décoche toutes les notions d'une colonne. */
  const basculerColonne = (liste: QuestionValidation[]) =>
    setChoix((c) => {
      const n = new Set(c);
      const toutes = liste.every((q) => n.has(q.id));
      liste.forEach((q) => (toutes ? n.delete(q.id) : n.add(q.id)));
      return n;
    });

  if (!debloque) {
    return (
      <div className={clsx(styles.cible, styles.cibleVerrouille)}>
        <div className={styles.cibleEntete}>
          <span className={styles.cibleIcone} aria-hidden="true">
            🔒
          </span>
          <div className={styles.cibleTexte}>
            <strong>Entraînement ciblé</strong>
            <p>
              Faites d'abord le questionnaire complet une fois : il servira de diagnostic pour vous proposer les notions
              à travailler.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const ligne = (q: QuestionValidation) => (
    <li key={q.id}>
      <label className={clsx(styles.colonneLigne, choix.has(q.id) && styles.colonneLigneCochee)}>
        <input type="checkbox" checked={choix.has(q.id)} onChange={() => basculer(q.id)} />
        <span>{q.notion}</span>
        {maitrise[q.id] === undefined && <span className={styles.nonEvaluee}>pas encore évaluée</span>}
      </label>
    </li>
  );

  const conseil =
    choisies.length === 0
      ? "Cochez au moins une notion."
      : choisies.length === 1
        ? "Une seule notion : ajoutez-en une autre pour mélanger les questions."
        : nbMaitriseesChoisies === 0 && maitrisees.length > 0
          ? "Astuce : ajoutez 1 ou 2 notions maîtrisées pour mélanger davantage."
          : `${choisies.length} notions, posées en alternance.`;

  return (
    <div className={styles.cible}>
      <div className={styles.cibleEntete}>
        <span className={styles.cibleIcone} aria-hidden="true">
          🎯
        </span>
        <div className={styles.cibleTexte}>
          <strong>Entraînement ciblé</strong>
          <p>
            Chaque notion choisie sera posée au moins {MINIMUM_CIBLE} fois, en alternance avec les autres. Ne compte pas
            dans votre record.
          </p>
        </div>
        {ouvert ? (
          <span className={styles.cibleCompte}>
            {maitrisees.length} / {notions.length} maîtrisées
          </span>
        ) : (
          <button type="button" className={clsx("button button--secondary button--lg", styles.boutonCible)} onClick={() => setOuvert(true)}>
            {aRevoir.length
              ? `🏋️ Travailler mes ${aRevoir.length} notion${aRevoir.length > 1 ? "s" : ""} à revoir`
              : "☑️ Choisir des notions"}
          </button>
        )}
      </div>

      {ouvert && (
        <div className={styles.apparition}>
          <div className={styles.colonnes}>
            <section className={clsx(styles.colonneCible, styles.colonneRevoir)} aria-label="Notions à revoir">
              <header className={styles.colonneTitre}>
                <span>À revoir ({aRevoir.length})</span>
                {aRevoir.length > 0 && (
                  <button type="button" className={styles.colonneAction} onClick={() => basculerColonne(aRevoir)}>
                    {aRevoir.every((q) => choix.has(q.id)) ? "Tout décocher" : "Tout cocher"}
                  </button>
                )}
              </header>
              {aRevoir.length ? (
                <ul className={styles.colonneListe}>{aRevoir.map(ligne)}</ul>
              ) : (
                <p className={styles.colonneVide}>🎉 Aucune notion à revoir : choisissez parmi les notions maîtrisées.</p>
              )}
            </section>

            <section className={clsx(styles.colonneCible, styles.colonneMaitrisee)} aria-label="Notions maîtrisées">
              <header className={styles.colonneTitre}>
                <span>Maîtrisées ({maitrisees.length})</span>
                {maitrisees.length > 0 && (
                  <button type="button" className={styles.colonneAction} onClick={() => basculerColonne(maitrisees)}>
                    {maitrisees.every((q) => choix.has(q.id)) ? "Tout décocher" : "Tout cocher"}
                  </button>
                )}
              </header>
              {maitrisees.length ? (
                <ul className={styles.colonneListe}>
                  {maitriseesVisibles.map(ligne)}
                  {maitriseesVisibles.length < maitrisees.length && (
                    <li>
                      <button type="button" className={styles.colonneVoirPlus} onClick={() => setToutVoir(true)}>
                        ▾ Voir les {maitrisees.length - maitriseesVisibles.length} autres
                      </button>
                    </li>
                  )}
                </ul>
              ) : (
                <p className={styles.colonneVide}>Aucune pour l'instant : elles apparaîtront ici au fil des réussites.</p>
              )}
            </section>
          </div>

          <div className={styles.ciblePied}>
            <span className={styles.note}>{conseil}</span>
            <span className={styles.liensPied}>
              <button type="button" className="button button--link" onClick={() => setOuvert(false)}>
                Annuler
              </button>
              <button
                type="button"
                className={clsx("button button--primary", styles.boutonPrincipal)}
                disabled={!choisies.length}
                onClick={() => onCommencer(choisies)}
              >
                🎯 Commencer ({nb} question{nb > 1 ? "s" : ""})
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function Historique({ historique }: { historique: EntreeHistorique[] }): JSX.Element | null {
  const completes = historique.filter((h) => !h.partielle).slice(-10);
  if (!completes.length) return null;
  return (
    <div className={styles.historique}>
      <strong>Ma progression</strong>
      <span className={styles.note}> — tentatives complètes</span>
      <div className={styles.graphique} role="list">
        {completes.map((h, i) => {
          const pct = Math.round((100 * h.bonnes) / h.total);
          const date = premierDuMois(new Date(h.date).toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" }));
          return (
            <div
              key={h.date}
              role="listitem"
              className={styles.colonne}
              title={`${date} — ${h.bonnes} / ${h.total} en ${formaterDuree(h.dureeMs)}`}
            >
              <span className={styles.colonneValeur}>{pct}%</span>
              <span className={styles.colonnePiste}>
                <span
                  className={clsx(styles.colonneBarre, pct >= 90 && styles.colonneBonne)}
                  style={{ height: `${Math.max(pct, 3)}%`, animationDelay: `${i * 60}ms` }}
                />
              </span>
              <span className={styles.colonneEtiquette}>#{historique.indexOf(h) + 1}</span>
            </div>
          );
        })}
      </div>
      <p className={styles.note}>Ces résultats sont enregistrés dans ton compte du cours.</p>
    </div>
  );
}

/* ═══════════════════════════════════ Passation ═══════════════════════════════════ */

function encouragement(repondues: number, total: number): string {
  if (repondues === 0) return "Bonne chance! 🍀";
  if (repondues === total) return "Tout est répondu! Prêt·e pour la correction? 🎯";
  if (total - repondues === 1) return "Plus qu'une! 🏁";
  if (repondues / total >= 0.5) return `Plus que ${total - repondues}, vous y êtes presque! 🔥`;
  return "Bon départ, continuez! 💪";
}

function Passation({
  questionnaire,
  tentative,
  items,
  onModifier,
  onCorriger,
  onAbandonner,
}: {
  questionnaire: Questionnaire;
  tentative: Tentative;
  items: ItemResolu[];
  onModifier: (modif: (t: Tentative) => Tentative) => void;
  onCorriger: () => void;
  onAbandonner: () => void;
}): JSX.Element {
  const [confirmation, setConfirmation] = useState<null | "terminer" | "abandonner">(null);
  const [sens, setSens] = useState<"avant" | "arriere">("avant");
  const champ = useRef<HTMLInputElement>(null);
  const haut = useRef<HTMLDivElement>(null);
  const premierRendu = useRef(true);

  const total = items.length;
  const position = Math.min(tentative.position, total - 1);
  const { question, variante, numero } = items[position];
  const reponse = tentative.reponses[position];
  const repondues = tentative.reponses.filter((r) => r.trim() !== "").length;
  const sansReponse = tentative.reponses.map((r, i) => (r.trim() ? -1 : i)).filter((i) => i >= 0);
  const derniere = position === total - 1;
  const pct = Math.round((100 * repondues) / total);

  // Au changement de question : focus sur le champ, et on garde le haut du questionnaire visible.
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      // Tentative qui vient d'être lancée (et non reprise au chargement de la page) : on montre son début.
      if (Date.now() - tentative.debut < 2000) montrer(haut.current);
      return;
    }
    champ.current?.focus({ preventScroll: true });
    montrer(haut.current);
  }, [position]);

  const allerA = (i: number) => {
    setConfirmation(null);
    setSens(i < position ? "arriere" : "avant");
    onModifier((t) => ({ ...t, position: Math.max(0, Math.min(total - 1, i)) }));
  };
  const repondre = (valeur: string) =>
    onModifier((t) => ({ ...t, reponses: t.reponses.map((r, i) => (i === position ? valeur : r)) }));
  const basculerRevoir = () =>
    onModifier((t) => ({ ...t, aRevoir: t.aRevoir.map((a, i) => (i === position ? !a : a)) }));
  const terminer = () => (sansReponse.length ? setConfirmation("terminer") : onCorriger());

  return (
    <div ref={haut} className={clsx(styles.passation, styles.apparition)}>
      <div className={styles.entete}>
        <span className={styles.titreCourt}>
          {questionnaire.titre}
          <BadgeMode tentative={tentative} />
        </span>
        <span className={styles.compteur} aria-live="polite">
          <strong>{repondues}</strong> / {total} répondue{repondues > 1 ? "s" : ""}
        </span>
      </div>
      <div
        className={styles.progression}
        role="progressbar"
        aria-label="Questions répondues"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={repondues}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className={styles.encouragement}>{encouragement(repondues, total)}</p>

      <nav className={styles.palette} aria-label="Aller à une question">
        {items.map((item, i) => {
          const repondue = tentative.reponses[i].trim() !== "";
          return (
            <button
              key={i}
              type="button"
              onClick={() => allerA(i)}
              className={clsx(
                styles.pastille,
                repondue && styles.pastilleRepondue,
                tentative.aRevoir[i] && styles.pastilleRevoir,
                i === position && styles.pastilleCourante,
              )}
              aria-current={i === position ? "step" : undefined}
              title={`Question ${i + 1}${repondue ? " (répondue)" : ""}${tentative.aRevoir[i] ? " — à revoir" : ""}`}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>

      <div
        key={position}
        className={clsx(
          styles.carte,
          question.defi && styles.carteDefi,
          sens === "avant" ? styles.entreeAvant : styles.entreeArriere,
        )}
      >
        {question.defi && (
          <p className={styles.defiBandeau}>
            🏆 <strong>Défi</strong> : cette question combine plusieurs notions. Prenez le temps de suivre le code ligne
            par ligne.
          </p>
        )}
        <div className={styles.enteteQuestion}>
          <h4 className={styles.numero}>
            <span className={styles.numeroBulle}>{position + 1}</span>
            <span className={styles.surTotal}>sur {total}</span>
            {tentative.partielle && !tentative.cible && <span className={styles.numeroOrigine}>(n° {numero})</span>}
          </h4>
          <EtiquetteNotion question={question} />
        </div>

        <Preambule questionnaire={questionnaire} />
        <div className={styles.enonce}>
          <QuestionText texte={variante.enonce ?? question.enonce ?? ENONCE_PAR_DEFAUT} />
        </div>
        {variante.code && (
          <CodeBlock language="python" showLineNumbers>
            {nettoyerCode(variante.code)}
          </CodeBlock>
        )}

        {variante.choix ? (
          <div className={styles.choix} role="radiogroup" aria-label="Choix de réponse">
            {variante.choix.map((choix) => (
              <button
                key={choix}
                type="button"
                role="radio"
                aria-checked={reponse === choix}
                className={clsx(styles.choixBouton, reponse === choix && styles.choixSelectionne)}
                onClick={() => repondre(reponse === choix ? "" : choix)}
              >
                <QuestionText texte={choix} compact />
              </button>
            ))}
          </div>
        ) : (
          <div className={clsx(styles.console, reponse.trim() && styles.consoleRemplie)}>
            <div className={styles.consoleBarre} aria-hidden="true">
              <span className={styles.consolePoints}>
                <i />
                <i />
                <i />
              </span>
              <span>Console — votre réponse</span>
            </div>
            <label className={styles.consoleLigne}>
              <span className={styles.srOnly}>Votre réponse : exactement ce qui s'affiche dans la console</span>
              <span className={styles.consoleInvite} aria-hidden="true">
                ›
              </span>
              <input
                ref={champ}
                type="text"
                value={reponse}
                onChange={(e) => repondre(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    derniere ? terminer() : allerA(position + 1);
                  }
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Écrivez exactement ce qui s'affiche…"
              />
            </label>
          </div>
        )}
        <p className={styles.astuce}>
          <kbd>Entrée</kbd> {derniere ? "pour terminer" : "pour passer à la suivante"}
        </p>

        <div className={styles.actions}>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => allerA(position - 1)}
            disabled={position === 0}
          >
            ← Précédente
          </button>
          <button
            type="button"
            className={clsx("button", styles.boutonRevoir, tentative.aRevoir[position] && styles.boutonRevoirActif)}
            onClick={basculerRevoir}
            aria-pressed={tentative.aRevoir[position]}
            title="Marquer cette question pour y revenir avant de terminer"
          >
            {tentative.aRevoir[position] ? "★ À revoir" : "☆ Marquer à revoir"}
          </button>
          {derniere ? (
            <button type="button" className={clsx("button button--primary", styles.boutonPrincipal)} onClick={terminer}>
              🎯 Terminer et corriger
            </button>
          ) : (
            <button
              type="button"
              className={clsx("button button--primary", styles.boutonPrincipal)}
              onClick={() => allerA(position + 1)}
            >
              Suivante →
            </button>
          )}
        </div>
      </div>

      {confirmation === "terminer" && (
        <div className={clsx(styles.confirmation, styles.apparition)} role="alertdialog" aria-label="Questions sans réponse">
          <span className={styles.confirmationIcone} aria-hidden="true">
            🤔
          </span>
          <div>
            <p>
              <strong>
                Encore {sansReponse.length} question{sansReponse.length > 1 ? "s" : ""} sans réponse
              </strong>{" "}
              ({sansReponse.map((i) => `n° ${i + 1}`).join(", ")}).{" "}
              {sansReponse.length > 1 ? "Elles seront comptées comme erronées." : "Elle sera comptée comme erronée."}
            </p>
            <div className={styles.actionsConfirmation}>
              <button type="button" className="button button--primary" onClick={() => allerA(sansReponse[0])}>
                Y répondre
              </button>
              <button type="button" className="button button--secondary" onClick={onCorriger}>
                Corriger quand même
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmation === "abandonner" && (
        <div className={clsx(styles.confirmation, styles.confirmationDanger, styles.apparition)} role="alertdialog" aria-label="Abandonner la tentative">
          <span className={styles.confirmationIcone} aria-hidden="true">
            ⚠️
          </span>
          <div>
            <p>
              <strong>Abandonner cette tentative?</strong>{" "}
              {repondues === 0
                ? "Elle ne sera pas comptée dans vos résultats."
                : `${repondues === 1 ? "Votre réponse sera perdue" : `Vos ${repondues} réponses seront perdues`} et cette tentative ne sera pas comptée.`}
            </p>
            <div className={styles.actionsConfirmation}>
              <button type="button" className="button button--primary" onClick={() => setConfirmation(null)}>
                Continuer le questionnaire
              </button>
              <button type="button" className="button button--danger" onClick={onAbandonner}>
                Abandonner
              </button>
            </div>
          </div>
        </div>
      )}
      {!confirmation && (
        <div className={styles.piedPassation}>
          {tentative.aRevoir.some(Boolean) && (
            <span className={styles.note}>
              ★ À revoir :{" "}
              {tentative.aRevoir
                .map((a, i) => (a ? i + 1 : 0))
                .filter(Boolean)
                .join(", ")}
            </span>
          )}
          <span className={styles.liensPied}>
            {!derniere && (
              <button type="button" className="button button--link" onClick={terminer}>
                Terminer maintenant
              </button>
            )}
            <button type="button" className={clsx("button button--link", styles.lienDiscret)} onClick={() => setConfirmation("abandonner")}>
              Abandonner
            </button>
          </span>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════ Résultats ═══════════════════════════════════ */

const COULEURS_CONFETTIS = ["#22c55e", "#3b82f6", "#f59e0b", "#ec4899", "#a855f7", "#14b8a6"];

function Confettis(): JSX.Element | null {
  const morceaux = useMemo(
    () =>
      Array.from({ length: 48 }, (_, i) => ({
        left: Math.random() * 100,
        delai: Math.random() * 0.6,
        duree: 1.8 + Math.random() * 1.4,
        couleur: COULEURS_CONFETTIS[i % COULEURS_CONFETTIS.length],
        rotation: Math.random() * 360,
        largeur: 6 + Math.random() * 6,
      })),
    [],
  );
  if (mouvementReduit()) return null;
  return (
    <div className={styles.confettis} aria-hidden="true">
      {morceaux.map((m, i) => (
        <span
          key={i}
          style={{
            left: `${m.left}%`,
            background: m.couleur,
            width: m.largeur,
            height: m.largeur * 0.45,
            animationDelay: `${m.delai}s`,
            animationDuration: `${m.duree}s`,
            transform: `rotate(${m.rotation}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function AnneauScore({ pct, reussi, anime }: { pct: number; reussi: boolean; anime: boolean }): JSX.Element {
  const valeur = useCompteur(pct, anime);
  const rayon = 52;
  const circonference = 2 * Math.PI * rayon;
  return (
    <div className={styles.anneau}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className={styles.anneauFond} cx="60" cy="60" r={rayon} />
        <circle
          className={clsx(styles.anneauValeur, reussi ? styles.anneauReussi : styles.anneauARevoir)}
          cx="60"
          cy="60"
          r={rayon}
          strokeDasharray={circonference}
          strokeDashoffset={circonference * (1 - valeur / 100)}
        />
      </svg>
      <span className={styles.anneauTexte}>{valeur}%</span>
    </div>
  );
}

function Resultats({
  questionnaire,
  tentative,
  items,
  historique,
  onRecommencer,
  onReprendreRatees,
  onAccueil,
}: {
  questionnaire: Questionnaire;
  tentative: Tentative;
  items: ItemResolu[];
  historique: EntreeHistorique[];
  onRecommencer: () => void;
  onReprendreRatees: (questions: QuestionValidation[]) => void;
  onAccueil: () => void;
}): JSX.Element {
  const [filtre, setFiltre] = useState<"toutes" | "erronees">("toutes");
  const haut = useRef<HTMLDivElement>(null);
  // Animations (confettis, compteur) seulement juste après la correction, pas au rechargement de la page.
  const [fraiche] = useState(() => Date.now() - (tentative.fin ?? 0) < 3000);

  const corrections = useMemo(
    () =>
      items.map((item, i) => ({
        ...item,
        index: i,
        reponse: tentative.reponses[i],
        correcte: estCorrecte(tentative.reponses[i], item.variante),
      })),
    [items, tentative.reponses],
  );
  const total = corrections.length;
  const bonnes = corrections.filter((c) => c.correcte).length;
  const pct = Math.round((100 * bonnes) / total);
  const seuil = questionnaire.seuilReussite ?? 90;
  const reussi = pct >= seuil;
  const ratees = corrections.filter((c) => !c.correcte);
  // Une notion ratée (même une seule de ses variantes) est reprise au complet, avec de nouvelles variantes.
  const notionsRatees = ratees.map((c) => c.question).filter((q, i, tab) => tab.indexOf(q) === i);
  const nbReprise = totalQuestions(notionsRatees, tentative.cible ? MINIMUM_CIBLE : 1);
  const { emoji, titre } = niveau(pct, seuil);

  // Comparaison avec la tentative précédente du même type (complète ou partielle).
  const precedente = historique
    .slice(0, -1)
    .reverse()
    .find((h) => h.partielle === tentative.partielle && !!h.cible === !!tentative.cible && h.total === total);
  const ecart = precedente ? bonnes - precedente.bonnes : null;

  /** Vrai si au moins une question de la tentative a plusieurs variantes. */
  const avecVariantes = items.some((item) => item.question.variantes.length > 1);
  const message =
    pct === 100
      ? tentative.cible
        ? "Toutes les notions travaillées sont réussies! Refaites le questionnaire complet pour confirmer votre maîtrise."
        : tentative.partielle
        ? "Toutes les questions ratées sont maintenant réussies! Faites une tentative complète pour confirmer."
        : avecVariantes
          ? "Vous maîtrisez les notions de cette rencontre. Refaites une tentative pour voir d'autres variantes et confirmer!"
          : "Vous maîtrisez les notions de cette rencontre. Bravo!"
      : reussi
        ? "Très bien! Lisez les explications des questions ratées avant le questionnaire en classe."
        : pct >= 60
          ? avecVariantes
            ? "Vous êtes sur la bonne voie. Lisez les explications, puis refaites les questions ratées avec de nouvelles variantes."
            : "Vous êtes sur la bonne voie. Lisez les explications, puis refaites les questions ratées."
          : avecVariantes
            ? "Plusieurs notions sont à revoir. Relisez la matière liée ci-dessous, puis retentez votre chance : les questions changeront!"
            : "Plusieurs notions sont à revoir. Relisez la matière liée ci-dessous, puis retentez votre chance.";

  useEffect(() => {
    montrer(haut.current);
  }, []);

  const visibles = filtre === "erronees" ? ratees : corrections;

  return (
    <div ref={haut} className={styles.apparition}>
      <div className={clsx(styles.bilan, reussi ? styles.bilanReussi : styles.bilanARevoir)}>
        {fraiche && reussi && <Confettis />}
        <AnneauScore pct={pct} reussi={reussi} anime={fraiche} />
        <div className={styles.bilanTexte}>
          <span className={styles.niveau}>
            <span className={styles.niveauEmoji} aria-hidden="true">
              {emoji}
            </span>{" "}
            {titre}
          </span>
          <span className={styles.scoreLigne}>
            <strong>{bonnes}</strong> bonne{bonnes > 1 ? "s" : ""} réponse{bonnes > 1 ? "s" : ""} sur {total}
            {tentative.cible ? " (entraînement ciblé)" : tentative.partielle && " (questions ratées)"}
          </span>
          <p className={styles.message}>{message}</p>
          <div className={styles.bilanPuces}>
            <span className={styles.bilanPuce}>⏱️ {formaterDuree((tentative.fin ?? 0) - tentative.debut)}</span>
            {ecart !== null && (
              <span className={clsx(styles.bilanPuce, ecart > 0 && styles.ecartPositif, ecart < 0 && styles.ecartNegatif)}>
                {ecart > 0 ? `📈 +${ecart}` : ecart === 0 ? "➡️ même score" : `📉 ${ecart}`} vs la dernière fois
              </span>
            )}
          </div>
        </div>
      </div>

      <div className={styles.actionsResultats}>
        {ratees.length > 0 && (
          <button
            className={clsx("button button--primary button--lg", styles.cta)}
            onClick={() => onReprendreRatees(notionsRatees)}
          >
            🎯 Refaire {notionsRatees.length > 1 ? `les ${notionsRatees.length} notions ratées` : "la notion ratée"}
            {nbReprise !== notionsRatees.length && ` (${nbReprise} questions)`}
          </button>
        )}
        <button
          className={clsx("button button--lg", ratees.length ? "button--secondary" : clsx("button--primary", styles.cta))}
          onClick={onRecommencer}
        >
          Nouvelle tentative complète 🎓
        </button>
      </div>
      {avecVariantes && <p className={styles.note}>Les deux options tirent de nouvelles variantes des questions.</p>}

      {ratees.length > 0 && (
        <div className={styles.notionsARevoir}>
          <strong>📚 Matière à revoir</strong>
          <ul className={styles.puces}>
            {ratees
              .filter((c, i, tab) => tab.findIndex((d) => d.question.id === c.question.id) === i)
              .map((c) =>
                c.question.lien ? (
                  <li key={c.question.id}>
                    <Link className={clsx(styles.puce, styles.puceLien)} to={c.question.lien} target="_blank" rel="noopener">
                      {c.question.notion} ↗
                    </Link>
                  </li>
                ) : (
                  <li key={c.question.id} className={styles.puce}>
                    {c.question.notion}
                  </li>
                ),
              )}
          </ul>
        </div>
      )}

      <h4 className={styles.titreSection}>Correction détaillée</h4>
      <div className={styles.barreCorrection}>
        <nav className={styles.palette} aria-label="Aller à la correction d'une question">
          {corrections.map((c) => {
            const id = `validation-${questionnaire.id}-${c.index + 1}`;
            return (
              <a
                key={c.index}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  if (c.correcte) setFiltre("toutes");
                  requestAnimationFrame(() =>
                    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }),
                  );
                }}
                className={clsx(styles.pastille, c.correcte ? styles.pastilleBonne : styles.pastilleMauvaise)}
                style={{ animationDelay: fraiche ? `${c.index * 40}ms` : undefined }}
                title={`Question ${c.index + 1} : ${c.correcte ? "bonne réponse" : "à revoir"}`}
              >
                {c.index + 1}
              </a>
            );
          })}
        </nav>
        <div className={styles.filtres} role="group" aria-label="Filtrer la correction">
          <button
            type="button"
            className={clsx(styles.filtre, filtre === "toutes" && styles.filtreActif)}
            onClick={() => setFiltre("toutes")}
          >
            Toutes ({total})
          </button>
          <button
            type="button"
            className={clsx(styles.filtre, filtre === "erronees" && styles.filtreActif)}
            onClick={() => setFiltre("erronees")}
            disabled={!ratees.length}
          >
            Erronées ({ratees.length})
          </button>
        </div>
      </div>

      {visibles.map((c) => (
        <CorrectionQuestion
          key={c.index}
          questionnaire={questionnaire}
          idAncre={`validation-${questionnaire.id}-${c.index + 1}`}
          {...c}
          rang={c.index + 1}
        />
      ))}

      <div className={styles.piedPassation}>
        <span />
        <button type="button" className="button button--link" onClick={onAccueil}>
          ← Retour à l'accueil du questionnaire
        </button>
      </div>
    </div>
  );
}

function CorrectionQuestion({
  questionnaire,
  idAncre,
  rang,
  question,
  variante,
  reponse,
  correcte,
}: ItemResolu & {
  questionnaire: Questionnaire;
  idAncre: string;
  rang: number;
  reponse: string;
  correcte: boolean;
}): JSX.Element {
  const indice = correcte ? null : diagnostic(reponse, variante);
  const vide = !reponse.trim();

  return (
    <article
      id={idAncre}
      className={clsx(
        styles.carte,
        styles.carteCorrection,
        question.defi && styles.carteDefi,
        correcte ? styles.carteBonne : styles.carteMauvaise,
      )}
    >
      <div className={styles.enteteQuestion}>
        <h4 className={styles.numero}>
          <span className={clsx(styles.numeroBulle, correcte ? styles.bulleBonne : styles.bulleMauvaise)} aria-hidden="true">
            {correcte ? "✓" : "✗"}
          </span>
          Question {rang}
          <span className={styles.srOnly}>{correcte ? " : bonne réponse" : " : réponse erronée"}</span>
        </h4>
        <EtiquetteNotion question={question} />
      </div>

      <Preambule questionnaire={questionnaire} />
      <div className={styles.enonce}>
        <QuestionText texte={variante.enonce ?? question.enonce ?? ENONCE_PAR_DEFAUT} />
      </div>
      {variante.code && (
        <CodeBlock language="python" showLineNumbers>
          {nettoyerCode(variante.code)}
        </CodeBlock>
      )}

      <div className={styles.comparaison}>
        <div className={clsx(styles.sortieBloc, correcte ? styles.sortieBlocBon : styles.sortieBlocMauvais)}>
          <span className={styles.sortieEtiquette}>Votre réponse</span>
          {vide ? <em className={styles.aucune}>(aucune réponse)</em> : <code className={styles.sortie}>{reponse.trim()}</code>}
        </div>
        {!correcte && (
          <div className={clsx(styles.sortieBloc, styles.sortieBlocBon)}>
            <span className={styles.sortieEtiquette}>Réponse attendue</span>
            <code className={styles.sortie}>{variante.reponse}</code>
          </div>
        )}
      </div>
      {indice && <p className={styles.indice}>💡 {indice}</p>}

      <details className={styles.explication} open={!correcte}>
        <summary>💬 Explication</summary>
        <QuestionText texte={variante.explication} />
      </details>
      <details className={styles.explication}>
        <summary>🎓 Pourquoi cette question?</summary>
        <QuestionText texte={question.justification} />
        {question.lien && (
          <p>
            <Link to={question.lien} target="_blank" rel="noopener">
              Revoir la matière : {question.notion} ↗
            </Link>
          </p>
        )}
      </details>
    </article>
  );
}
