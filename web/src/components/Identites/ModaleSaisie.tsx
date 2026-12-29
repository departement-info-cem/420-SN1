import React, { useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import Fenetre from "../Cle/Fenetre";
import cle from "../Cle/Cle.module.css";
import { cleSembleEntiere } from "../Evaluations/chiffrement";
import { CleDifferente, ouvrirAvecCle } from "./deverrouillage";
import { verrouiller } from "./magasin";

/** Saisie de la clé privée, en fenêtre modale : bonne clé (se ferme), autre clé, ancienne clé (reprise des fiches). */
export default function ModaleSaisie({
  identifiant,
  groupes,
  raison,
  reussir,
  fermer,
}: {
  identifiant: string;
  groupes: string[];
  /** Action qui demande la clé (« modifier un étudiant »). */
  raison?: string;
  /** Bonne clé saisie. */
  reussir: () => void;
  fermer: () => void;
}): JSX.Element {
  const [saisie, setSaisie] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [autre, setAutre] = useState<CleDifferente | null>(null);
  const [reprises, setReprises] = useState<number | null>(null);
  const [enCours, setEnCours] = useState(false);

  const valider = async (texte: string, ancienne = false) => {
    setEnCours(true);
    setErreur(null);
    try {
      const r = await ouvrirAvecCle(texte, identifiant, groupes, ancienne);
      if (!ancienne) return reussir();
      setAutre(null);
      setReprises(r.reprises);
    } catch (e) {
      if (e instanceof CleDifferente) setAutre(e);
      else setErreur(e instanceof Error ? e.message : String(e));
    }
    setEnCours(false);
  };
  const recommencer = () => {
    setSaisie("");
    setAutre(null);
    setReprises(null);
  };

  const vue = reprises !== null ? "reprise" : autre ? "autre" : "saisie";
  return (
    <Fenetre titreId="saisie-titre" vue={vue} bloquee={enCours} etroite fermer={fermer}>
      {vue === "reprise" ? (
        <>
          <h2 id="saisie-titre">Ancienne clé acceptée</h2>
          <p role="status">
            {reprises! > 0
              ? `${reprises} fiche(s) reprise(s) : ta clé actuelle peut maintenant les lire.`
              : "Aucune fiche à reprendre : tes noms sont déjà liés à ta clé actuelle."}
          </p>
          <p className={cle.discret}>Garde l'ancienne clé ouverte seulement pour lire d'anciennes copies d'évaluations.</p>
          <div className={cle.pied}>
            <button type="button" className="button button--secondary" onClick={fermer}>
              Garder l'ancienne
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => {
                verrouiller();
                recommencer();
              }}
            >
              Coller ma clé actuelle
            </button>
          </div>
        </>
      ) : vue === "autre" ? (
        <>
          <h2 id="saisie-titre">Ce n'est pas ta clé actuelle</h2>
          <div className={clsx(cle.carte, cle.carteDanger)} role="alert">
            <span>
              Collée : <code>{autre!.collee}</code>
            </span>
            <span>
              Attendue : <code>{autre!.attendue}</code>
            </span>
          </div>
          <div className={cle.pied}>
            <button type="button" className="button button--secondary" disabled={enCours} onClick={() => void valider(saisie, true)}>
              {enCours ? "Reprise…" : "C'est mon ancienne clé"}
            </button>
            <button type="button" className="button button--primary" disabled={enCours} onClick={recommencer}>
              Réessayer
            </button>
          </div>
        </>
      ) : (
        <form
          className={cle.formulaire}
          onSubmit={(e) => {
            e.preventDefault();
            void valider(saisie);
          }}
        >
          <h2 id="saisie-titre">{raison ? "🔒 Ta clé est nécessaire" : "🔒 Afficher les informations sensibles"}</h2>
          <p>{raison ? `Pour ${raison}, colle ta clé privée.` : "Colle ta clé privée : l'affichage démarre tout seul."}</p>
          <label className={cle.champ}>
            Ta clé privée
            <input
              type="password"
              autoComplete="off"
              autoFocus
              value={saisie}
              onChange={(e) => {
                const v = e.target.value;
                setSaisie(v);
                setErreur(null);
                // Une clé entière (collée ou remplie par le gestionnaire) s'ouvre sans autre clic.
                if (cleSembleEntiere(v) && !enCours) void valider(v);
              }}
            />
          </label>
          <p className={cle.discret}>
            Elle est dans ton gestionnaire de mots de passe. Le site ne l'enregistre pas : il l'oublie au rechargement de la page.{" "}
            <Link to="/mon-espace/cle" onClick={fermer}>Clé perdue ?</Link>
          </p>
          <div className={cle.pied}>
            <button type="button" className="button button--secondary" onClick={fermer} disabled={enCours}>
              Annuler
            </button>
            <button type="submit" className="button button--primary" disabled={!saisie.trim() || enCours}>
              {enCours ? "Vérification…" : raison ? "Continuer" : "Afficher"}
            </button>
          </div>
        </form>
      )}
      {erreur && (
        <p className={cle.mauvais} role="alert">
          {erreur}
        </p>
      )}
    </Fenetre>
  );
}
