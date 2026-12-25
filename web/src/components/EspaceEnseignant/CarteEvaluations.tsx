import React, { useEffect, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { chargerEvaluations } from "../Evaluations/local";
import type { Session } from "../Evaluations/types";
import { formaterDateLongue } from "../MonGroupe";
import { aUnQuestionnaire } from "../Notions/sources";
import { enumerer, type SituationCours } from "./apercu";
import styles from "./Apercu.module.css";

/** Ma séance en cours (active ou clôturée, pas encore terminée) et son code. */
function useMaSeance(identifiant: string): { session: Session; code: string | null } | null {
  const [seance, setSeance] = useState<{ session: Session; code: string | null } | null>(null);
  useEffect(() => {
    let actif = true;
    let arreter: (() => void) | undefined;
    const echec = (e: unknown) => signalerErreur("enseignant.seance", e, { annonce: false });
    void chargerEvaluations()
      .then((s) => {
        if (!actif) return;
        arreter = s.ecouterSessions((sessions) => {
          const session = sessions.find((x) => x.par === identifiant);
          setSeance((avant) => (session ? { session, code: avant?.session.id === session.id ? avant.code : null } : null));
          if (session?.statut !== "active") return;
          void s
            .lireCode(identifiant)
            .then((code) => actif && setSeance((avant) => (avant?.session.id === session.id ? { ...avant, code } : avant)))
            .catch(echec);
        }, echec);
      })
      .catch(echec);
    return () => {
      actif = false;
      arreter?.();
    };
  }, [identifiant]);
  return seance;
}

/** Évaluations : la séance en cours, sinon le prochain contrôle; accès à l'éditeur et aux résultats. */
export default function CarteEvaluations({ identifiant, situations }: { identifiant: string; situations: readonly SituationCours[] }): JSX.Element {
  const seance = useMaSeance(identifiant);
  // Les situations sont triées par date : le premier contrôle trouvé est le prochain.
  const controles = situations.filter((s) => s.prochaine?.date && aUnQuestionnaire(s.prochaine.rencontre));
  const premier = controles[0]?.prochaine;
  const memes = controles.filter((s) => s.prochaine?.date === premier?.date && s.prochaine?.rencontre === premier?.rencontre).map((s) => s.groupe);
  const page = "/mon-espace/evaluations";
  return (
    <section className={styles.bloc} aria-labelledby="h-eval">
      <h2 id="h-eval">Évaluations</h2>
      {seance ? (
        <>
          <p>
            <strong>{seance.session.statut === "active" ? "Séance en cours" : "Séance clôturée, à terminer"}</strong>
            <br />
            {seance.session.groupes.length > 1 ? "Groupes" : "Groupe"} {enumerer(seance.session.groupes)}
          </p>
          {seance.session.statut === "active" && seance.code && (
            <p>
              Code de connexion : <strong className={styles.code}>{seance.code}</strong>
            </p>
          )}
          <Link className="button button--primary" to={`${page}?onglet=seance`}>
            Ouvrir la séance
          </Link>
        </>
      ) : (
        <>
          {premier?.date ? (
            <p>
              <strong>Contrôle au début de la rencontre {premier.rencontre}</strong>
              <br />
              {formaterDateLongue(premier.date).replace(/^./, (l) => l.toUpperCase())}, {memes.length > 1 ? "groupes" : "groupe"} {enumerer(memes)}
            </p>
          ) : (
            <p>Aucun contrôle au prochain cours.</p>
          )}
          <p className={styles.discret}>La séance se lance en classe, depuis le serveur du local. Son code de connexion s'affichera ici.</p>
          <div className={styles.actions}>
            <Link className="button button--secondary" to={`${page}?onglet=editeur`}>
              Préparer une évaluation
            </Link>
            <Link to={`${page}?onglet=resultats`}>Voir les résultats</Link>
          </div>
        </>
      )}
    </section>
  );
}
