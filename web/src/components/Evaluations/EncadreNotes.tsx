/**
 * Blocage des notes de l'aide-mémoire (blocageNotes.ts), dans la page « Lancer une évaluation » : l'encadré affiché
 * pendant le blocage, la fenêtre pour le lever et celle qui avertit au lancement du premier examen.
 */
import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import { chargerServices } from "../Compte/CompteContext";
import { encadreVisible, groupesRestants, suiviGroupes, type BlocageNotes, type EtatGroupe } from "./blocageNotes";
import type { Session } from "./types";
import styles from "./Evaluations.module.css";

const ETATS: Record<EtatGroupe, string> = { "a-venir": "À venir", "en-cours": "En cours", termine: "Terminé" };
const CLASSES: Record<EtatGroupe, string> = { "a-venir": styles.discret, "en-cours": styles.groupeEnCours, termine: styles.groupeTermine };
const quand = (ms: number) => new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(ms));
const enumerer = (l: string[]) => new Intl.ListFormat("fr-CA").format(l);
const court = (identifiant: string) => identifiant.split("@")[0];

export default function EncadreNotes({ identifiant, sessions }: { identifiant: string; sessions: Session[] }): JSX.Element | null {
  const [blocage, setBlocage] = useState<BlocageNotes | null>(null);
  const [enseignants, setEnseignants] = useState<{ identifiant: string; nomComplet?: string; groupes: string[] }[] | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    let arreter: (() => void) | undefined;
    const signaler = () => !annule && setErreur("L'état du blocage des notes de l'aide-mémoire n'a pas pu être lu. Recharge la page.");
    void chargerServices()
      .then((s) => {
        if (!annule) arreter = s.ecouterBlocageNotes(setBlocage, signaler);
      })
      .catch(signaler);
    return () => {
      annule = true;
      arreter?.();
    };
  }, []);

  const actif = blocage?.actif === true;
  useEffect(() => {
    if (!actif) return;
    void chargerServices()
      .then((s) => s.lireEnseignants())
      .then(setEnseignants)
      .catch(() => setEnseignants([]));
  }, [actif]);

  const suivi = useMemo(() => (blocage && enseignants ? suiviGroupes(enseignants, sessions, blocage) : null), [blocage, enseignants, sessions]);
  const nomDe = (c: string) => (c === identifiant ? "toi" : (enseignants?.find((e) => e.identifiant === c)?.nomComplet ?? court(c)));

  if (!encadreVisible(blocage, Date.now())) {
    return erreur ? (
      <p className={styles.erreurBloc} role="alert">
        {erreur}
      </p>
    ) : null;
  }

  const restants = suivi ? groupesRestants(suivi) : [];
  const fini = suivi !== null && restants.length === 0;
  const lever = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      await (await chargerServices()).leverBlocageNotes(identifiant);
    } catch (e) {
      setErreur(`Le blocage n'a pas été levé : ${e instanceof Error ? e.message : String(e)}`);
    }
    setEnCours(false);
    setConfirmer(false);
  };

  return (
    <section className={clsx(styles.carte, styles.encadreNotes, actif && !fini && styles.encadreNotesBloquees)} aria-labelledby="notes-titre">
      <div className={styles.entete}>
        <div role="status">
          <h2 id="notes-titre">Notes de l'aide-mémoire</h2>
          {!actif ? (
            <p>
              <strong>Débloquées pour tous les groupes</strong>, {quand(blocage.leveLe!)}
              {blocage.levePar && ` (${blocage.levePar === identifiant ? "par toi" : `par ${court(blocage.levePar)}`})`}.
            </p>
          ) : fini ? (
            <p>
              <strong>Tous les groupes ont terminé.</strong> Tu peux lever le blocage, pour tout le monde en même temps.
            </p>
          ) : (
            <p>
              <strong>Bloquées pour tous les groupes</strong> depuis {quand(blocage.depuis)} ({blocage.titre}).
              {restants.length > 0 && ` Il reste ${restants.length} groupe${restants.length > 1 ? "s" : ""}.`}
            </p>
          )}
        </div>
        {actif && (
          <button type="button" className={clsx("button", fini ? "button--primary" : styles.boutonContour)} disabled={!suivi} onClick={() => setConfirmer(true)}>
            Lever le blocage…
          </button>
        )}
      </div>
      {actif && suivi && (
        <ul className={styles.groupesNotes}>
          {suivi.map((g) => (
            <li key={g.groupe}>
              <strong>{g.groupe}</strong> {g.enseignants.length > 0 && <span className={styles.discret}>{enumerer(g.enseignants.map(nomDe))}</span>}{" "}
              <span className={CLASSES[g.etat]}>{ETATS[g.etat]}</span>
            </li>
          ))}
        </ul>
      )}
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
      {confirmer && actif && (
        <div className={styles.fondModal} role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="lever-titre" className={clsx(styles.modal, styles.modalEtroit)}>
            <h2 id="lever-titre" className={styles.titreModalEtroit}>
              Débloquer les notes de l'aide-mémoire pour tous les groupes?
            </h2>
            {restants.length > 0 && (
              <p className={styles.erreurBloc}>
                L'examen n'est pas terminé pour {restants.length > 1 ? "les groupes" : "le groupe"} {enumerer(restants)}.
              </p>
            )}
            <p>Les étudiant·es pourront de nouveau modifier les notes de leur aide-mémoire, en même temps dans tous les groupes, y compris ceux de tes collègues.</p>
            <div className={styles.actionsModal}>
              <button type="button" className={clsx("button", styles.boutonContour)} onClick={() => setConfirmer(false)}>
                Garder le blocage
              </button>
              <button type="button" className={clsx("button", restants.length ? styles.boutonDanger : "button--primary")} disabled={enCours} onClick={() => void lever()}>
                Lever pour tous
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function ModaleLancerExamen({ titre, cible, enCours, annuler, lancer }: { titre: string; cible: string; enCours: boolean; annuler: () => void; lancer: () => void }): JSX.Element {
  return (
    <div className={styles.fondModal} role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="examen-titre" className={clsx(styles.modal, styles.modalEtroit)}>
        <h2 id="examen-titre" className={styles.titreModalEtroit}>
          Lancer l'examen?
        </h2>
        <p>
          {titre} · {cible}
        </p>
        <p className={styles.bandeauAttention}>
          <strong>Les étudiant·es ne pourront plus ajouter ni modifier de notes dans leur aide-mémoire.</strong> C'est le cas pour tous les groupes, y compris
          ceux de tes collègues.
        </p>
        <p>
          Les notes déjà écrites resteront visibles. Quand tous les groupes auront fait l'examen, clique sur « Lever le blocage » dans cette page.
        </p>
        <div className={styles.actionsModal}>
          <button type="button" className={clsx("button", styles.boutonContour)} disabled={enCours} onClick={annuler}>
            Annuler
          </button>
          <button type="button" className="button button--primary" disabled={enCours} onClick={lancer}>
            {enCours ? "Lancement…" : "Lancer et bloquer les notes de l'aide-mémoire"}
          </button>
        </div>
      </div>
    </div>
  );
}
