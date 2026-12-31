import React, { useEffect, useId, useState } from "react";
import type { JSX, ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import { CLE_SESSION } from "../Compte/config";
import { LIEN_JOURNAL } from "../EspaceEtudiant/liens";
import type { Evenement, ResultatPrediction } from "../Journal/journal";
import { useDansQuestion } from "./Question";
import styles from "./styles.module.css";

/** Garder synchronisé avec evenementValide (firestore.rules, type « consultation-reponse »). */
const FORMAT_ACTIVITE = /^r[0-9]{2}-[a-z0-9-]{1,60}$/;

interface Props {
  /**
   * Identifiant fixe de l'activité « À vous de prédire » : rNN-onglet-sujet (ex. « r09-texte-predire »).
   * Les deux chiffres donnent la rencontre. Ne jamais le changer une fois publié : le journal s'en sert.
   */
  activite: string;
  /** Numéro de la question (1 à 20) : la paire activite + numero identifie la réponse. */
  numero: number;
  children: ReactNode;
}

const RESULTATS: [ResultatPrediction, string][] = [
  ["reussie", "Oui"],
  ["ratee", "Pas tout à fait"],
];

type Acces = "libre" | "connexion" | "refuse" | "chargement" | "connecte";

/** Mémorise, par navigateur, les réponses déjà ouvertes (une seule journalisation par réponse et par personne). */
function cleOuverture(uid: string, activite: string, numero: number): string {
  return `sn1-reponse-${uid}-${activite}-${numero}`;
}

function lireOuverte(cle: string): boolean {
  try {
    return window.localStorage.getItem(cle) !== null;
  } catch {
    return false;
  }
}

function marquerOuverte(cle: string): void {
  try {
    window.localStorage.setItem(cle, "1");
  } catch {
    /* localStorage indisponible : la réponse sera journalisée de nouveau, pas grave */
  }
}

/**
 * « Avais-tu bien prédit? », sous une réponse ouverte. Facultatif : rien n'est noté sans clic. Le choix est journalisé
 * (type « prediction ») et peut être changé : le dernier compte.
 */
function AvaisTuBienPredit({ cle, choisir }: { cle: string; choisir: (r: ResultatPrediction) => void }): JSX.Element {
  const [choix, setChoix] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(cle);
    } catch {
      return null;
    }
  });
  return (
    <div className={styles.prediction} role="group" aria-label="Avais-tu bien prédit? (facultatif)">
      <span>
        Avais-tu bien prédit? <span className={styles.facultatif}>(facultatif)</span>
      </span>
      {RESULTATS.map(([valeur, libelle]) => (
        <button
          key={valeur}
          type="button"
          className={clsx("button button--sm", choix === valeur ? "button--primary" : "button--secondary")}
          aria-pressed={choix === valeur}
          onClick={() => {
            if (choix === valeur) return;
            setChoix(valeur);
            try {
              window.localStorage.setItem(cle, valeur);
            } catch {
              /* localStorage indisponible : le choix est noté, mais ne sera pas remontré */
            }
            choisir(valeur);
          }}
        >
          {libelle}
        </button>
      ))}
    </div>
  );
}

/**
 * Réponse d'une question d'une activité « ✍️ À vous de prédire » (ou « À vous de deviner / jouer »).
 *
 * - Personne connectée : une carte « Réponse N » avec un bouton « Voir la réponse ». La **première** ouverture de
 *   chaque réponse par un·e étudiant·e est journalisée (journalisation/{auto}, type « consultation-reponse »),
 *   lisible par les enseignant·es de son groupe. Les ouvertures des enseignant·es ne sont jamais journalisées.
 * - Sans session (ou compte non inscrit) : la question reste visible; la carte invite à se connecter et le contenu
 *   de la réponse n'est pas rendu (il n'est donc pas dans le HTML de la page).
 * - Version hors ligne du site : la réponse est accessible, sans journalisation.
 *
 * Utilisation dans un MDX :
 *
 *     <Reponse activite="r09-texte-predire" numero={1}>
 *
 *     `B` seulement : la 2e ouverture en mode `"w"` efface le `A`.
 *
 *     </Reponse>
 */
export default function Reponse({ activite, numero, children }: Props): JSX.Element {
  const { statut, uid, identifiant, role, horsLigne } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  const idContenu = useId();
  const [acces, setAcces] = useState<Acces>("chargement");
  const [ouverte, setOuverte] = useState(false);
  const [dejaVue, setDejaVue] = useState(false);
  const integree = useDansQuestion();

  if (!FORMAT_ACTIVITE.test(activite) || !Number.isInteger(numero) || numero < 1 || numero > 20) {
    throw new Error(`<Reponse> : identifiant invalide (activite="${activite}", numero=${numero}).`);
  }
  const rencontre = Number(activite.slice(1, 3));
  const enseignant = role === "enseignant";

  useEffect(() => {
    if (horsLigne) return setAcces("libre");
    let sessionAttendue = false;
    try {
      sessionAttendue = !!window.localStorage.getItem(CLE_SESSION);
    } catch {
      // Stockage indisponible : on se fie au statut.
    }
    if (statut === "anonyme" || (statut === "inactif" && !sessionAttendue)) return setAcces("connexion");
    if (statut === "refuse") return setAcces("refuse");
    if (statut === "connecte" && uid && identifiant) return setAcces("connecte");
    return setAcces("chargement");
  }, [horsLigne, statut, uid, identifiant]);

  // Réponse déjà consultée sur ce navigateur : on l'indique (étudiant·e connecté·e seulement).
  useEffect(() => {
    if (acces === "connecte" && uid && !enseignant) setDejaVue(lireOuverte(cleOuverture(uid, activite, numero)));
  }, [acces, uid, enseignant, activite, numero]);

  const noter = (evenement: Evenement) => {
    if (!uid || !identifiant) return;
    void chargerServices()
      .then((s) => s.journaliser(uid, identifiant, evenement))
      .catch(() => {
        // Journal indisponible (réseau) : la consultation n'est pas bloquée.
      });
  };

  const basculer = () => {
    const ouvrir = !ouverte;
    setOuverte(ouvrir);
    if (!ouvrir || acces !== "connecte" || enseignant || !uid || !identifiant) return;
    const cle = cleOuverture(uid, activite, numero);
    if (lireOuverte(cle)) return;
    marquerOuverte(cle);
    setDejaVue(true);
    // La réponse s'affiche sans attendre : Firestore envoie l'événement en arrière-plan (et réessaie au besoin).
    noter({ type: "consultation-reponse", details: { rencontre, activite, numero } });
  };

  const disponible = acces === "libre" || acces === "connecte";

  let icone = "💡";
  let sousTitre: ReactNode = "Fais ta prédiction avant de regarder.";
  if (acces === "connexion" || acces === "refuse") icone = "🔒";
  if (acces === "connexion") sousTitre = "Connecte-toi pour voir la réponse et son explication.";
  if (acces === "refuse") sousTitre = "Réservée aux personnes inscrites au cours.";
  if (acces === "chargement") sousTitre = "Vérification de ta connexion…";
  if (disponible && ouverte) {
    icone = "✅";
    sousTitre = "Compare avec ta prédiction.";
  }

  return (
    <div className={clsx(styles.carte, integree && styles.integree, ouverte && styles.ouverte, !disponible && styles.verrouillee)}>
      <div className={styles.entete}>
        <span className={styles.icone} aria-hidden="true">
          {icone}
        </span>
        <div className={styles.textes}>
          <span className={styles.titre}>
            {integree ? "Réponse" : `Réponse ${numero}`}
            {dejaVue && !ouverte && <span className={styles.pastille}>Déjà consultée</span>}
          </span>
          <span className={styles.sousTitre}>{sousTitre}</span>
        </div>

        {disponible && (
          <button
            type="button"
            className={clsx("button", ouverte ? "button--secondary" : "button--primary", styles.bouton, !ouverte && styles.cta)}
            aria-expanded={ouverte}
            aria-controls={idContenu}
            onClick={basculer}
          >
            {ouverte ? "Masquer" : "Voir la réponse"}
          </button>
        )}
        {acces === "connexion" && (
          <Link className={clsx("button button--primary", styles.bouton, styles.cta)} to={urlConnexion}>
            Se connecter
          </Link>
        )}
        {acces === "chargement" && <span className={styles.squelette} aria-hidden="true" />}
      </div>

      {disponible && ouverte && (
        <div id={idContenu} className={styles.contenu}>
          {children}
          {acces === "connecte" && !enseignant && uid && (
            <AvaisTuBienPredit
              cle={`sn1-prediction-${uid}-${activite}-${numero}`}
              choisir={(resultat) => noter({ type: "prediction", details: { rencontre, activite, numero, resultat } })}
            />
          )}
          {acces === "connecte" && (
            <p className={styles.journal}>
              {enseignant ? (
                "Mode enseignant·e : tes ouvertures ne sont pas journalisées."
              ) : (
                <>
                  La première ouverture de cette réponse, et ton choix si tu en fais un, sont notés dans ton <Link to={LIEN_JOURNAL}>journal du cours</Link>.
                </>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
