import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { useExercices } from "../Exercices/ExercicesContext";
import styles from "../Exercices/Exercices.module.css";

/** À mettre à jour à chaque modification du texte de consentement. */
const MISE_A_JOUR = "2 janvier 2027";
const PRINCIPES_IAG =
  "https://www.cegepmontpetit.ca/uploads/CEM_Le_Cegep/Reglements-et-politiques/Reussite-educative-et-pedagogique/CEM_IntegriteIntellectuelle_PrincipesBalises.pdf";

/**
 * Écran 7 — Consentement à l'utilisation de l'IAG, en fenêtre modale (maquette 7) affichée PAR-DESSUS la page
 * courante : ouverte par ouvrirConsentement() (useExercices), montée une seule fois dans src/theme/Root.tsx.
 * « Enregistrer mon choix » et « Retirer ma décision » enregistrent puis ferment la fenêtre : l'étudiant reprend ce
 * qu'il faisait. En cas d'erreur, la fenêtre reste ouverte avec le message.
 * Avec consentement : statut (Parfait, À améliorer, En erreur), lignes et verdicts des notions déterminés par l'IAG
 * locale, remarques affichées après validation de l'enseignant, solution possible pour Parfait et À améliorer.
 * Sans consentement : aucun code n'est soumis à l'IAG ni conservé; l'exercice est seulement « Remis », sans vérification.
 * Retirer un consentement donné efface les résultats (functions/enseignants.js, effacerResultatsIag) : confirmation demandée.
 * Le choix est conservé dans consentements/{uid}; « Retirer ma décision » l'efface (l'invitation réapparaît).
 * La case n'est jamais cochée d'avance : le consentement doit être un geste explicite.
 */
export default function FenetreConsentement(): JSX.Element | null {
  const { actif, consentementOuvert, fermerConsentement } = useExercices();
  // Confirmation brève affichée après la fermeture (la fenêtre se ferme dès que le choix est enregistré).
  const [annonce, setAnnonce] = useState<string | null>(null);
  useEffect(() => {
    if (!annonce) return;
    const minuterie = window.setTimeout(() => setAnnonce(null), 5000);
    return () => window.clearTimeout(minuterie);
  }, [annonce]);

  // Réservée aux étudiant·es connecté·es (le contexte des exercices n'est « actif » que pour elles et eux).
  if (!actif) return null;
  return (
    <>
      {consentementOuvert && (
        <Fenetre
          fermer={fermerConsentement}
          terminer={(texte) => {
            fermerConsentement();
            setAnnonce(texte);
          }}
        />
      )}
      <div className={clsx(styles.carte, styles.annonce, annonce && styles.annonceVisible)} role="status" aria-live="polite">
        {annonce}
      </div>
    </>
  );
}

function Fenetre({ fermer, terminer }: { fermer: () => void; terminer: (annonce: string) => void }): JSX.Element {
  const { consentement, decider, retirerDecision } = useExercices();
  const politique = useBaseUrl("/confidentialite");
  const [accepte, setAccepte] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  // Décision qui efface des résultats, à confirmer : refuser après avoir accepté, ou retirer un accord.
  const [aConfirmer, setAConfirmer] = useState<"refuser" | "retirer" | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);

  // La case reflète le choix enregistré (décochée tant qu'aucun choix n'est fait).
  useEffect(() => {
    if (consentement !== undefined) setAccepte(consentement?.retroactionIag === true);
  }, [consentement]);

  // Nouvelle étape : le lecteur d'écran annonce son titre.
  useEffect(() => {
    if (aConfirmer) titre.current?.focus();
  }, [aConfirmer]);

  // Focus dans la fenêtre, page derrière immobile, Échap pour fermer; à la fermeture, le focus revient où il était.
  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    const defilement = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    titre.current?.focus();
    const surTouche = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    document.addEventListener("keydown", surTouche);
    return () => {
      document.removeEventListener("keydown", surTouche);
      document.body.style.overflow = defilement;
      precedent?.focus?.();
    };
  }, [fermer]);

  /** Enregistre, puis ferme la fenêtre avec une confirmation; en cas d'erreur, la fenêtre reste ouverte. */
  async function agir(action: () => Promise<void>, confirmation: string): Promise<void> {
    setOccupe(true);
    setMessage(null);
    try {
      await action();
      terminer(confirmation);
    } catch (erreur) {
      console.error("Consentement non enregistré :", erreur);
      setMessage({ texte: "Votre choix n'a pas pu être enregistré. Réessayez dans un instant.", erreur: true });
      setOccupe(false);
    }
  }

  const enregistrer = () =>
    agir(
      () => decider(accepte),
      accepte ? "Choix enregistré : vous acceptez la rétroaction par IAG." : "Choix enregistré : vous refusez la rétroaction par IAG.",
    );
  const retirer = () =>
    agir(retirerDecision, "Décision retirée : aucun exercice ne sera soumis à l'IAG tant que vous n'aurez pas fait de nouveau choix.");
  const aAccepte = consentement?.retroactionIag === true;

  const etat =
    consentement === undefined
      ? "Lecture de votre choix…"
      : consentement === null
        ? "Vous n'avez pas encore fait de choix."
        : consentement.retroactionIag
          ? "Choix enregistré : vous acceptez la rétroaction par IAG."
          : "Choix enregistré : vous refusez la rétroaction par IAG.";

  if (aConfirmer) {
    return (
      <div className={clsx(styles.carte, styles.fond)}>
        <div className={clsx(styles.dialogue, styles.dialogueRetrait)} role="alertdialog" aria-modal="true" aria-labelledby="titre-retrait" aria-describedby="texte-retrait">
          <h1 id="titre-retrait" ref={titre} tabIndex={-1} className={styles.titreConsentement}>
            Retirer votre consentement?
          </h1>
          <div id="texte-retrait">
            <p>L'IAG n'analysera plus vos exercices et ses résultats seront effacés.</p>
            <p>Votre note ne change pas.</p>
            <div className={styles.bilanRetrait}>
              <section>
                <h2>Effacé</h2>
                <ul>
                  <li>Le code enregistré sur le site</li>
                  <li>Les statuts et les notions</li>
                  <li>Les remarques de l'IAG</li>
                </ul>
              </section>
              <section>
                <h2>Conservé</h2>
                <ul>
                  <li>Vos exercices, affichés «&nbsp;Remis&nbsp;»</li>
                  <li>Vos questionnaires et vos traces</li>
                  <li>Vos dépôts GitHub</li>
                </ul>
              </section>
            </div>
          </div>
          {message?.erreur && (
            <p role="alert" className={clsx(styles.etatConsentement, styles.executionPlante)}>
              {message.texte}
            </p>
          )}
          <div className={styles.actionsRetrait}>
            <button
              type="button"
              className="button button--secondary"
              disabled={occupe}
              onClick={() => {
                setAConfirmer(null);
                setAccepte(true);
                setMessage(null);
              }}
            >
              Garder mon consentement
            </button>
            <button type="button" className="button button--danger" disabled={occupe} onClick={() => void (aConfirmer === "refuser" ? enregistrer() : retirer())}>
              {occupe ? "Retrait…" : "Retirer et effacer"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={clsx(styles.carte, styles.fond)} onClick={fermer}>
      <div
        className={clsx(styles.dialogue, styles.dialogueConsentement)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-consentement"
        onClick={(e) => e.stopPropagation()}
      >
        <h1 id="titre-consentement" ref={titre} tabIndex={-1} className={styles.titreConsentement}>
          Consentement à l'utilisation de l'intelligence artificielle générative (IAG)
        </h1>
        <p className={styles.sousTitreConsentement}>Cours 420-SN1 Programmation en sciences</p>
        <p>
          Dans ce cours, j'utilise un outil d'intelligence artificielle générative (IAG) pour corriger et commenter vos exercices
          à faire à la maison. Cet usage respecte les{" "}
          <a href={PRINCIPES_IAG} target="_blank" rel="noreferrer">
            <em>Principes et balises sur l'IAG</em> du cégep Édouard-Montpetit
          </a>
          , qui exigent votre consentement. <strong>Vous êtes libre d'accepter ou de refuser.</strong>
        </p>

        <h2>Si vous acceptez</h2>
        <p>Chaque fois que vous déposez un exercice dans votre dépôt GitHub, l'IAG analyse votre code et :</p>
        <ul className={styles.listeConsentement}>
          <li>
            lui attribue un <strong>statut</strong> : Parfait, À améliorer ou En erreur;
          </li>
          <li>
            signale les <strong>lignes à revoir</strong> et indique si chaque <strong>notion visée</strong> semble acquise, à
            revoir ou non démontrée;
          </li>
          <li>
            prépare des <strong>remarques</strong>, sans vous donner la solution.
          </li>
        </ul>
        <p>
          Le statut et les indications s'affichent dès l'analyse terminée. Les remarques s'affichent seulement après avoir été
          relues par votre enseignant. Pour un exercice Parfait ou À améliorer, vous pouvez aussi comparer votre code avec une
          solution possible. <strong>L'ouverture de cette comparaison ou de vos erreurs est notée dans votre journal du cours</strong>,
          que vous pouvez voir, et que votre enseignant peut consulter pour mieux vous accompagner.
        </p>
        <p>
          L'analyse est automatique : elle peut se tromper. Gardez un esprit critique et parlez-en à votre enseignant au besoin.
        </p>

        <h2>Si vous refusez</h2>
        <p>
          Votre code n'est jamais analysé par l'IAG, ni conservé par le site. Vos exercices déposés s'affichent simplement comme{" "}
          <strong>« Remis »</strong>, sans vérification. Vous pouvez regarder les vidéos des solutionnaires ou me demander une
          rétroaction personnelle.
        </p>

        <h2>Dans les deux cas</h2>
        <ul className={styles.listeConsentement}>
          <li>
            <strong>Aucun effet sur vos résultats</strong>
              <ul>
                <li>Ces exercices ne sont pas évalués, et votre choix ne change rien à
                  votre note ni à la façon dont vous êtes traité.e dans le cours.
                </li>
              </ul>
          </li>
          <li>
            <strong>Vous pouvez changer d'avis en tout temps</strong> sur cette page.
              <ul>
                <li>Si vous retirez votre consentement, plus
                  aucun exercice n'est analysé. Le code, les statuts et les remarques déjà enregistrés sont <strong>effacés</strong>, pour
                  vous et pour votre enseignant. Vos exercices s'affichent alors comme « Remis ». Une copie de sauvegarde peut les garder
                  jusqu'à 7 jours.
                </li>
                <li>
                  Si vous redonnez votre consentement, vos prochaines remises seront analysées. Les anciens résultats ne
                  reviennent pas, mais votre enseignant peut relancer l'analyse de vos exercices déjà remis.
                </li>
              </ul>
          </li>
        </ul>

        <h2>Protection de vos renseignements</h2>
        <ul className={styles.listeConsentement}>
          <li>
            <strong>Traitement local</strong> : l'IAG est installée sur les serveurs du Cégep, ou sur ceux des enseignants du cours
            en cas de panne. Votre code n'est transmis à aucune entreprise d'IA et ne sert pas à entraîner un modèle.
          </li>
          <li>
            <strong>Le minimum nécessaire</strong> : seuls le code et l'énoncé de l'exercice sont analysés. Votre nom, votre
            courriel et l'adresse de votre dépôt ne sont pas transmis.
          </li>
          <li>
            <strong>À faire de votre côté</strong> : n'écrivez aucun renseignement qui permet de vous identifier dans votre code,
            vos commentaires ou le nom de vos fichiers (nom, prénom, matricule, courriel ou nom GitHub). Si vous en trouvez,
            retirez-les avant de déposer votre exercice.
          </li>
          <li>
            <strong>Conservation</strong> (Loi 25) : les statuts et rétroactions sont conservés dans la base de données du site
            (Google Firebase, à Montréal), puis détruits un mois après la fin de la session. Seule la connexion au site passe
            par un service situé aux États-Unis (Firebase Authentication); votre code et vos statuts n'y sont pas envoyés.
          </li>
          <li>
            <strong>Accès</strong> : seuls les enseignants de votre groupe y ont accès dans le site. Les administrateurs techniques
            du site peuvent aussi y accéder, seulement pour la maintenance du système.
          </li>
        </ul>
        <p>
          Ce consentement porte uniquement sur mon utilisation de l'IAG. Les règles sur votre propre utilisation de l'IA sont
          précisées dans le plan de cours et dans les consignes de chaque évaluation. Pour toute question, contactez votre
          enseignant. Les autres renseignements recueillis par le site et vos droits sont décrits dans la{" "}
          <a href={politique} target="_blank" rel="noreferrer">
            politique de confidentialité
          </a>
          .
        </p>

        <label className={styles.caseConsentement}>
          <input type="checkbox" checked={accepte} disabled={occupe || consentement === undefined} onChange={(e) => setAccepte(e.target.checked)} />
          <span>J'accepte que mes exercices soient analysés par l'outil d'IAG du cours, selon les conditions ci-dessus.</span>
        </label>
        <p className={styles.note}>Dernière mise à jour : {MISE_A_JOUR}</p>

        <p aria-live="polite" className={clsx(styles.etatConsentement, message?.erreur && styles.executionPlante)}>
          {message ? message.texte : etat}
        </p>
        <div className={styles.actionsConsentement}>
          <button
            type="button"
            className="button button--primary"
            disabled={occupe || consentement === undefined}
            onClick={() => (aAccepte && !accepte ? setAConfirmer("refuser") : void enregistrer())}
          >
            Enregistrer mon choix
          </button>
          <button type="button" className="button button--secondary" onClick={fermer}>
            Plus tard
          </button>
          {consentement && (
            <button
              type="button"
              className="button button--link"
              disabled={occupe}
              onClick={() => (aAccepte ? setAConfirmer("retirer") : void retirer())}
            >
              {aAccepte ? "Retirer mon consentement" : "Retirer ma décision"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
