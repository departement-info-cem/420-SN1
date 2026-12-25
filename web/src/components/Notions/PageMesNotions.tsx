import React, { useEffect, useMemo, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect, useHistory, useLocation } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import LienConsentement from "../Consentement/LienConsentement";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { IconeNotion } from "../Exercices/Comparaison";
import { iagAutoriseDe } from "../Exercices/calculs";
import { useExercices } from "../Exercices/ExercicesContext";
import type { EtudiantSuivi } from "../Exercices/groupe";
import ex from "../Exercices/Exercices.module.css";
import { NOTIONS } from "../../data/notions";
import { raisonDe, rencontreParDefaut, type EtatCarte } from "./carte";
import IconeCarte from "./IconeCarte";
import {
  LIBELLES_ETUDIANT,
  lienExercice,
  lienMatiere,
  lienQuestionnaire,
  mesNotions,
  type MaNotion,
  type MesNotions,
  type Resultat,
} from "./mesNotions";
import { RENCONTRES, SESSION, TITRES } from "./rencontres";
import { questionsDe, type InfoQuestion } from "./sources";
import { useQuestionnaires } from "./useQuestionnaires";
import styles from "./PageMesNotions.module.css";

const SOURCES: Record<Resultat["source"], string> = {
  ia: "Vérifié par l'IA",
  enseignant: "Révisé par ton enseignant·e",
  questionnaire: "Questionnaire",
};
const REGLES: [EtatCarte, string][] = [
  ["maitrisee", "Au moins un résultat réussi, aucun à revoir."],
  ["fragile", "Un résultat à revoir, ou des résultats partagés."],
  ["a-retravailler", "Au moins deux résultats à revoir, aucun réussi."],
  ["pas-vue", "Aucun résultat pour l'instant."],
];
type Questions = ReadonlyMap<string, InfoQuestion>;

function useQuestions(rencontres: readonly number[]): Questions {
  const [questions, setQuestions] = useState<Questions>(new Map());
  useEffect(() => {
    let annule = false;
    questionsDe(rencontres).then(
      (q) => !annule && setQuestions(q),
      (e) => signalerErreur("notions.questions", e, { annonce: false }),
    );
    return () => {
      annule = true;
    };
  }, [rencontres]);
  return questions;
}

/** Au plus trois actions : l'exercice et le questionnaire à reprendre, puis la section du cours. */
function actionsDe(n: MaNotion, questions: Questions): { texte: string; vers: string }[] {
  const rates = n.resultats.filter((r) => !r.reussi);
  const exo = rates.find((r) => r.exo)?.exo;
  const question = rates.find((r) => r.question)?.question;
  const matiere = [...(question ? [question] : []), ...n.cellule.questions]
    .map((q) => ({ q, lien: questions.get(`${q.rencontre}/${q.id}`)?.lien }))
    .find((x) => x.lien);
  return [
    ...(exo ? [{ texte: "Reprendre l'exercice", vers: lienExercice(exo) }] : []),
    ...(question ? [{ texte: "Refaire le questionnaire", vers: lienQuestionnaire(question.rencontre) }] : []),
    ...(matiere?.lien ? [{ texte: "Relire la section du cours", vers: lienMatiere(matiere.q.rencontre, matiere.lien) }] : []),
  ];
}

function CarteARevoir({ notion, questions, ouverteAuDepart }: { notion: MaNotion; questions: Questions; ouverteAuDepart: boolean }): JSX.Element {
  const [ouverte, setOuverte] = useState(ouverteAuDepart);
  const { etat } = notion.cellule;
  const id = `resultats-${notion.id}`;
  return (
    <article className={clsx(styles.notion, etat === "a-retravailler" && styles.aRetravailler)}>
      <div className={styles.enteteNotion}>
        <h3>{notion.nom}</h3>
        <span className={styles.statut}>
          <IconeCarte etat={etat} taille={16} />
          {LIBELLES_ETUDIANT[etat]}
        </span>
      </div>
      <p className={styles.cause}>
        <strong>Pourquoi :</strong> {raisonDe(notion.cellule)}{" "}
        <button type="button" className={ex.lien} aria-expanded={ouverte} aria-controls={id} onClick={() => setOuverte(!ouverte)}>
          {ouverte ? "Masquer les résultats" : "Voir les résultats"}
        </button>
      </p>
      <ul id={id} className={styles.resultats} hidden={!ouverte}>
        {notion.resultats.map((r) => (
          <li key={r.cle}>
            <IconeNotion etat={r.reussi ? "acquise" : "a-revoir"} />
            <span className={styles.nomResultat}>
              {r.exo ? (
                <>
                  <Link to={lienExercice(r.exo)}>{r.exo.titre}</Link> <span className={styles.discret}>{r.exo.id}</span>
                </>
              ) : (
                <>Question « {questions.get(r.cle)?.nom ?? r.question?.id} »</>
              )}{" "}
              : {!r.reussi ? "à revoir" : r.exo ? "réussi" : "réussie"}
              {r.nouvelleVersion && <span className={styles.discret}> · nouvelle version en correction</span>}
            </span>
            <span className={clsx(styles.source, r.source === "enseignant" && styles.sourceEnseignant)}>{SOURCES[r.source]}</span>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        {actionsDe(notion, questions).map((a, i) => (
          <Link key={a.texte} className={clsx("button button--sm", i === 0 ? "button--primary" : "button--secondary")} to={a.vers}>
            {a.texte}
          </Link>
        ))}
        {notion.resultats.some((r) => r.source === "ia") && (
          <span className={styles.desaccord}>Pas d'accord avec l'IA ? Parles-en à ton enseignant·e.</span>
        )}
      </div>
    </article>
  );
}

function Risque({ titre, children }: { titre: string; children: ReactNode }): JSX.Element {
  return (
    <div>
      <strong>{titre}</strong>
      <p>{children}</p>
    </div>
  );
}

const Puces = ({ notions }: { notions: { id: string; nom: string }[] }): JSX.Element => (
  <ul className={styles.puces}>
    {notions.map((n) => (
      <li key={n.id}>{n.nom}</li>
    ))}
  </ul>
);

const pluriel = (n: number, un: string, plusieurs: string): string => (n > 1 ? plusieurs : un);

/** Contenu de la page, sans lecture de données. `decision` : choix enregistré sur la vérification par l'IA (null : aucun). */
export function VueMesNotions({ donnees, questions, iag, decision, periode }: { donnees: MesNotions; questions: Questions; iag: boolean; decision: boolean | null; periode: string }): JSX.Element {
  const { aRevoir, reussies, pasVues, sansResultatPossible: sans } = donnees;
  const comptes: [EtatCarte, number, string][] = [
    ["fragile", aRevoir.length, `${pluriel(aRevoir.length, "notion", "notions")} à revoir`],
    ["maitrisee", reussies.length, `${pluriel(reussies.length, "notion réussie", "notions réussies")} jusqu'ici`],
    ["pas-vue", pasVues.length, `${pluriel(pasVues.length, "notion", "notions")} pas encore ${pluriel(pasVues.length, "vue", "vues")}`],
  ];
  return (
    <>
      {!iag && (
        <section className={styles.partielle} aria-labelledby="h-partielle">
          <div>
            <h2 id="h-partielle">Ta carte est partielle : tes exercices ne sont pas comptés</h2>
            <p>
              {decision === null ? "Tu n'as pas encore choisi si l'IA peut vérifier tes exercices." : "Tu n'as pas accepté que l'IA vérifie tes exercices."} C'est ton
              choix, et il n'a aucun effet sur ta note. Seuls tes questionnaires apparaissent ici.
            </p>
          </div>
          <LienConsentement>{decision === null ? "Faire mon choix" : "Revoir mon choix"}</LienConsentement>
        </section>
      )}

      <section className={styles.savoir} aria-labelledby="h-savoir">
        <h2 id="h-savoir">À savoir avant de lire ta carte</h2>
        <div className={styles.risques}>
          {iag ? (
            <Risque titre="L'IA peut se tromper">Elle vérifie tes exercices. Si un résultat te semble faux, parles-en à ton enseignant·e, qui peut le corriger.</Risque>
          ) : (
            <Risque titre="La carte ne voit pas tout">Elle ne tient pas compte de tes exercices. Au besoin, demande à ton enseignant·e de regarder ton code avec toi.</Risque>
          )}
          <Risque titre="« Réussie » n'est pas une garantie">Un seul bon résultat suffit. Continue de pratiquer avant l'examen.</Risque>
          <Risque titre="Ce n'est pas une note">Rien ici ne compte dans ton résultat final.</Risque>
        </div>
      </section>

      <ul className={styles.comptes} aria-label={`Résumé, ${periode}`}>
        {comptes.map(([etat, n, texte]) => (
          <li key={etat}>
            <IconeCarte etat={etat} taille={24} />
            <span>
              <strong>{n}</strong> {texte}
            </span>
          </li>
        ))}
      </ul>

      <section aria-labelledby="h-revoir" className={styles.liste}>
        <div>
          <h2 id="h-revoir">À revoir en premier</h2>
          <p className={styles.discret}>
            {aRevoir.length === 0
              ? reussies.length > 0
                ? "Rien à revoir pour l'instant. Continue avec les notions pas encore vues."
                : "Aucun résultat pour l'instant. Commence par un exercice ou par le questionnaire de la rencontre."
              : aRevoir.length > 1
                ? "Commence par la première : c'est celle qui a le plus besoin de pratique."
                : "C'est la seule notion à revoir."}
          </p>
        </div>
        {aRevoir.map((n, i) => (
          <CarteARevoir key={n.id} notion={n} questions={questions} ouverteAuDepart={i === 0} />
        ))}
      </section>

      <div className={styles.deuxColonnes}>
        <section className={styles.bloc} aria-labelledby="h-reussies">
          <h2 id="h-reussies">Réussies jusqu'ici · {reussies.length}</h2>
          {reussies.some((n) => n.cellule.reussis === 1) && <p className={styles.discret}>« 1 seul résultat » : à confirmer en pratiquant encore.</p>}
          {reussies.length === 0 ? (
            <p className={styles.discret}>Aucune pour l'instant.</p>
          ) : (
            <ul className={styles.reussies}>
              {reussies.map((n) => (
                <li key={n.id}>
                  <IconeCarte etat="maitrisee" taille={16} />
                  <span className={styles.nomResultat}>{n.nom}</span>
                  {n.cellule.reussis === 1 ? <span className={styles.unSeul}>1 seul résultat</span> : <span className={styles.source}>{n.cellule.reussis} résultats</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={styles.bloc} aria-labelledby="h-pasvues">
          <h2 id="h-pasvues">Pas encore vues · {pasVues.length}</h2>
          <p className={styles.discret}>{pasVues.length === 0 ? "Aucune." : "Aucun résultat pour l'instant."}</p>
          <Puces notions={pasVues} />
          {sans.length > 0 && (
            <>
              <h2 className={styles.titreSans}>Sans résultat possible · {sans.length}</h2>
              <p className={styles.discret}>Aucune question sur ces notions : pratique-les dans les exercices.</p>
              <Puces notions={sans} />
            </>
          )}
        </section>
      </div>

      <section className={clsx(styles.bloc, styles.deuxColonnes)}>
        <div>
          <h2>Comment c'est calculé ?</h2>
          <dl className={styles.regles}>
            {REGLES.map(([etat, regle]) => (
              <div key={etat}>
                <dt>
                  <IconeCarte etat={etat} taille={16} />
                  {LIBELLES_ETUDIANT[etat]}
                </dt>
                <dd>{regle}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.discret}>
            {iag ? "On compte la dernière version corrigée de chaque exercice et ta dernière réponse à chaque question." : "On compte ta dernière réponse à chaque question."}
          </p>
        </div>
        <div>
          <h2>Qui voit ces résultats ?</h2>
          <p>Toi, et les enseignant·es de ton groupe, pour t'aider. Les autres étudiant·es ne les voient pas, et tu n'es comparé·e à personne.</p>
        </div>
      </section>
    </>
  );
}

/** Écran 27, « Mes notions » : /mon-espace/mes-notions?rencontre=N (ou « session »). L'étudiant·e lit seulement ses propres résultats. */
export default function PageMesNotions(): JSX.Element {
  const { statut, role, uid, identifiant, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <p className={clsx(ex.note, ex.pageSuivi)}>Cette page n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid || !identifiant) return <p className={clsx(ex.note, ex.pageSuivi)}>Chargement…</p>;
  if (role !== "etudiant") {
    return (
      <p className={clsx(ex.note, ex.pageSuivi)}>
        Cette page est pour les étudiant·es. Pour voir les notions de tes groupes, ouvre la <Link to="/mon-espace/carte-notions">carte des notions</Link>.
      </p>
    );
  }
  return <PageEtudiant uid={uid} identifiant={identifiant} />;
}

function PageEtudiant({ uid, identifiant }: { uid: string; identifiant: string }): JSX.Element {
  const { search, pathname } = useLocation();
  const history = useHistory();
  const { catalogue, exercices, chargement, erreur, consentement } = useExercices();
  const iag = iagAutoriseDe(consentement);
  const moi = useMemo<EtudiantSuivi[]>(() => [{ identifiant, uid, iag, exercices }], [identifiant, uid, iag, exercices]);

  const voulue = new URLSearchParams(search).get("rencontre");
  const defaut = useMemo(() => rencontreParDefaut(moi, RENCONTRES), [moi]);
  const rencontre = voulue === SESSION ? SESSION : RENCONTRES.includes(Number(voulue)) ? Number(voulue) : defaut;
  const rencontres = useMemo(() => (rencontre === SESSION ? RENCONTRES : [rencontre as number]), [rencontre]);
  const pret = !chargement && consentement !== undefined;
  // Toujours relus à l'ouverture : l'étudiant·e revient souvent ici juste après avoir refait un questionnaire.
  const { maitrises, chargement: enLecture, echecs, actualiser } = useQuestionnaires(uid, moi, rencontres, pret, 0);
  const questions = useQuestions(rencontres);
  const donnees = useMemo(() => mesNotions(moi[0], NOTIONS, rencontres, catalogue, maitrises, iag), [moi, rencontres, catalogue, maitrises, iag]);

  return (
    <div className={clsx(ex.carte, ex.pageSuivi, styles.page)}>
      <div className={ex.enteteSuivi}>
        <div>
          <div className={ex.filAriane}>
            <Link to="/mon-espace">Mon espace</Link> › Mes notions
          </div>
          <h1>Mes notions</h1>
          <p className={ex.note}>Pour savoir quoi réviser, et par où commencer.</p>
        </div>
        <label className={clsx(ex.triSuivi, styles.choix)}>
          <span>Rencontre</span>
          <select value={String(rencontre)} onChange={(e) => history.replace(`${pathname}?rencontre=${e.target.value}`)}>
            {RENCONTRES.map((r) => (
              <option key={r} value={r}>
                Rencontre {r} · {TITRES[r]}
              </option>
            ))}
            <option value={SESSION}>Toute la session</option>
          </select>
        </label>
      </div>
      {(erreur || echecs > 0) && (
        <p className={styles.erreur} role="alert">
          {erreur ? "Tes exercices n'ont pas pu être lus : la carte est incomplète. Recharge la page pour réessayer." : "Un questionnaire n'a pas pu être lu : la carte est incomplète. "}
          {!erreur && (
            <button type="button" className={ex.lien} onClick={actualiser}>
              Réessayer
            </button>
          )}
        </p>
      )}
      {!pret || enLecture ? (
        <p className={ex.note} role="status">
          Chargement de tes résultats…
        </p>
      ) : (
        <VueMesNotions
          key={rencontre}
          donnees={donnees}
          questions={questions}
          iag={iag}
          decision={consentement?.retroactionIag ?? null}
          periode={rencontre === SESSION ? "toute la session" : `rencontre ${rencontre}`}
        />
      )}
    </div>
  );
}
