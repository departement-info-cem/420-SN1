import React, { useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import { messageLisible, signalerErreur } from "../Erreurs/signalerErreur";
import commun from "../Enseignant/Enseignant.module.css";
import ex from "../Exercices/Exercices.module.css";
import { ilYA } from "../Validation/validation";
import { enService, joignable, type EtatServeur, type Ligne } from "./etat";
import { useServeurs, type EtatServeurs } from "./useServeurs";
import styles from "./Serveurs.module.css";
import { premierDuMois } from "../../utils/premierDuMois";

const LIBELLES: Record<EtatServeur, { nom: string; aide: string }> = {
  corrige: { nom: "Corrige", aide: "" },
  attente: { nom: "Activé", aide: "Prêt à corriger la prochaine remise." },
  "sans-ia": { nom: "Activé, mais l'IA ne répond pas", aide: "Les remises restent « En correction » jusqu'à son retour." },
  desactive: { nom: "Désactivé", aide: "Ne prend aucune correction." },
  demarrage: { nom: "Démarrage…", aide: "Les corrections commencent dès que l'IA a chargé son modèle." },
  arret: { nom: "Arrêt…", aide: "La correction en cours se termine, puis les ressources sont libérées." },
  "mise-a-jour": { nom: "Mise à jour…", aide: "Ressources libérées, dernière version téléchargée et vérifiée, puis relance." },
  erreur: { nom: "Erreur", aide: "" },
  muet: { nom: "Ne répond pas", aide: "Panne, machine éteinte ou réseau coupé. À son retour, il reprendra son dernier état." },
  arrete: { nom: "Agent arrêté", aide: "Relance lancer-agent.sh sur la machine pour la piloter d'ici." },
  verification: { nom: "Vérification…", aide: "" },
};

const EN_COURS = <circle cx="8" cy="8" r="6.500" stroke="var(--ex-correction)" strokeDasharray="6 3" />;
const ARRETE = (
  <>
    <circle cx="8" cy="8" r="6.500" stroke="var(--ex-neutre)" />
    <path d="M5.500 8h5" stroke="var(--ex-neutre)" />
  </>
);

const DESSINS: Record<EtatServeur, ReactNode> = {
  corrige: (
    <>
      <circle cx="8" cy="8" r="7" fill="var(--ex-correction)" />
      <path d="M6.3 4.800l5 3.200-5 3.200z" fill="var(--ex-fond)" />
    </>
  ),
  attente: (
    <>
      <circle cx="8" cy="8" r="7" fill="var(--ex-parfait)" />
      <path d="M4.500 8.300l2.300 2.300 4.700-4.900" stroke="var(--ex-fond)" />
    </>
  ),
  "sans-ia": (
    <>
      <path d="M8 1.500l7 12.500H1z" fill="var(--ex-revoir-icone)" />
      <path d="M8 6v4M8 11.600v.4" stroke="#1b1b1d" />
    </>
  ),
  muet: (
    <>
      <rect x="1.500" y="1.500" width="13" height="13" rx="3" fill="var(--ex-erreur)" />
      <path d="M5.200 5.200l5.600 5.600M10.800 5.200l-5.600 5.600" stroke="var(--ex-fond)" />
    </>
  ),
  erreur: (
    <>
      <circle cx="8" cy="8" r="7" fill="var(--ex-erreur)" />
      <path d="M8 4.500v4.200M8 11.300v.2" stroke="var(--ex-fond)" />
    </>
  ),
  desactive: ARRETE,
  arrete: ARRETE,
  demarrage: EN_COURS,
  arret: EN_COURS,
  "mise-a-jour": EN_COURS,
  verification: <circle cx="8" cy="8" r="6.500" stroke="var(--ex-neutre)" strokeDasharray="3 2.500" />,
};

export const Pictogramme = ({ etat, taille = 16 }: { etat: EtatServeur; taille?: number }): JSX.Element => (
  <svg className={styles.picto} width={taille} height={taille} viewBox="0 0 16 16" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {DESSINS[etat]}
  </svg>
);

const complet = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });
const quand = (ms: number): string => premierDuMois(complet.format(new Date(ms)));

/** Écran 28 : Administration → « Serveurs de correction ». */
export default function Serveurs(): JSX.Element {
  return <VueServeurs {...useServeurs()} />;
}

export function VueServeurs({ serveurs, direct, erreur, activer, mettreAJour, retirer, reessayer }: EtatServeurs): JSX.Element {
  return (
    <div className={ex.carte}>
      <div className={commun.entete}>
        <h1>Serveurs de correction</h1>
        <span className={clsx(styles.direct, direct && styles.directActif)} role="status">
          {direct ? "En direct" : "Connexion…"}
        </span>
      </div>
      {erreur && (
        <p role="alert">
          {erreur}{" "}
          <button type="button" className="button button--sm button--secondary" onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}
      {!serveurs ? (
        !erreur && <p aria-live="polite">Chargement…</p>
      ) : serveurs.length ? (
        serveurs.map((s) => <Carte key={s.machine} serveur={s} activer={activer} mettreAJour={mettreAJour} retirer={retirer} />)
      ) : (
        <p>
          <strong>Aucun serveur connu.</strong> Un serveur apparaît ici dès que son agent (<code>lancer-agent.sh</code>) démarre.
        </p>
      )}
    </div>
  );
}

/** Action en attente de confirmation. */
interface Question {
  texte: string;
  bouton: string;
  faire: () => void;
}

function Carte({ serveur: s, activer, mettreAJour, retirer }: { serveur: Ligne } & Pick<EtatServeurs, "activer" | "mettreAJour" | "retirer">): JSX.Element {
  const [envoi, setEnvoi] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const [probleme, setProbleme] = useState<string | null>(null);
  const etat = s.affiche;
  const bloque = envoi || s.demandee || !joignable(etat) || etat === "arret" || etat === "mise-a-jour";
  // En erreur, la consigne dit ce qui a échoué : l'activation (réessayer ou désactiver) ou l'arrêt (réessayer).
  const peutActiver = etat === "desactive" || (etat === "erreur" && s.voulu);

  async function executer(contexte: string, action: () => Promise<void>) {
    setQuestion(null);
    setEnvoi(true);
    setProbleme(null);
    try {
      await action();
    } catch (e) {
      setProbleme(signalerErreur(contexte, e, { annonce: false }) ?? messageLisible(e));
    } finally {
      setEnvoi(false);
    }
  }
  const basculer = (actif: boolean) => void executer("serveurs.activer", () => activer(s.machine, actif));

  return (
    <section className={styles.carte} aria-label={s.machine}>
      <div className={styles.entete}>
        <h2>{s.machine}</h2>
        <div className={styles.actions}>
          {(etat === "muet" || etat === "arrete") && (
            <button type="button" className="button button--sm button--secondary" disabled={envoi} onClick={() => void executer("serveurs.retirer", () => retirer(s.machine))}>
              Retirer de la liste
            </button>
          )}
          {joignable(etat) && (
            <>
              <button
                type="button"
                className="button button--sm button--secondary"
                disabled={bloque || etat === "demarrage"}
                onClick={() =>
                  setQuestion({
                    texte: `Mettre à jour ${s.machine}?${enService(etat) ? " La correction en cours se termine d'abord, puis le serveur se réactive tout seul." : ""}`,
                    bouton: "Mettre à jour",
                    faire: () => void executer("serveurs.miseAJour", () => mettreAJour(s.machine)),
                  })
                }
              >
                Mettre à jour
              </button>
              {peutActiver && (
                <button type="button" className="button button--sm button--primary" disabled={bloque} onClick={() => basculer(true)}>
                  {etat === "erreur" ? "Réessayer" : "Activer"}
                </button>
              )}
              {etat !== "desactive" && (
                <button
                  type="button"
                  className="button button--sm button--secondary"
                  disabled={bloque}
                  onClick={() =>
                    etat === "erreur"
                      ? basculer(false)
                      : setQuestion({ texte: `Désactiver ${s.machine}? La correction en cours se termine d'abord.`, bouton: "Désactiver", faire: () => basculer(false) })
                  }
                >
                  Désactiver
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {question && (
        <div className={styles.question} role="alertdialog" aria-label={question.bouton}>
          <span>{question.texte}</span>
          <button type="button" className="button button--sm button--primary" autoFocus onClick={question.faire}>
            {question.bouton}
          </button>
          <button type="button" className="button button--sm button--secondary" onClick={() => setQuestion(null)}>
            Annuler
          </button>
        </div>
      )}
      {probleme && (
        <p role="alert" className={styles.alerte}>
          {probleme}
        </p>
      )}

      <div className={styles.etat} role="status">
        <Pictogramme etat={etat} taille={24} />
        <div>
          <strong>
            {s.demandee ? (s.voulu ? "Activation demandée…" : "Désactivation demandée…") : LIBELLES[etat].nom} {etat === "corrige" && <code>{s.enCours.join(", ")}</code>}
          </strong>
          {etat === "erreur" ? <p className={styles.raison}>{s.message}</p> : LIBELLES[etat].aide && !s.demandee && <p>{LIBELLES[etat].aide}</p>}
          {etat === "muet" && <p>Dernier signe de vie il y a {ilYA(s.vuLe, Date.now())}.</p>}
        </div>
      </div>

      {enService(etat) && (
        <p className={styles.discret}>
          {s.corrections} correction{s.corrections > 1 ? "s" : ""} depuis l'activation
          {s.derniereCorrection && (
            <>
              ; dernière : <code>{s.derniereCorrection.exercice}</code>, {quand(s.derniereCorrection.le)}
            </>
          )}
        </p>
      )}
      {enService(etat) && s.derniereErreur && (
        <p className={styles.discret}>
          Dernier problème, {quand(s.derniereErreur.le)} : {s.derniereErreur.message}
        </p>
      )}
      {s.derniereMaj && !s.derniereMaj.ok && etat !== "mise-a-jour" && (
        <p className={styles.alerte}>
          <strong>Mise à jour ratée, {quand(s.derniereMaj.le)}.</strong> {s.derniereMaj.message}
        </p>
      )}
      <p className={styles.discret}>
        Version <code>{s.version}</code>
        {s.versionLe > 0 && ` du ${quand(s.versionLe)}`}
      </p>
    </section>
  );
}
