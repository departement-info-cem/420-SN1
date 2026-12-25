import React, { useState, type JSX } from "react";
import type { AccesGroupe } from "../Compte/services";
import Fenetre from "../Cle/Fenetre";
import cle from "../Cle/Cle.module.css";

/** Fiches ajoutées avant la création de ma clé : un·e collègue qui les lit doit saisir la sienne. */
export default function ModaleAcces({ acces, fermer }: { acces: AccesGroupe[]; fermer: () => void }): JSX.Element {
  const [copie, setCopie] = useState<string | null>(null);
  const copier = (groupe: string) =>
    void navigator.clipboard
      .writeText(`Salut, peux-tu ouvrir « Gestion des étudiants » sur le site du cours et y coller ta clé? Ça me donnera accès aux noms du groupe ${groupe}. Merci!`)
      .then(() => setCopie(groupe));
  return (
    <Fenetre titreId="acces-titre" fermer={fermer}>
      <h2 id="acces-titre">Des noms ne te sont pas encore accessibles</h2>
      <p>Ces étudiants ont été ajoutés avant que tu crées ta clé.</p>
      {acces.map(({ groupe, collegues }) => (
        <div key={groupe} className={cle.carte}>
          <strong>Groupe {groupe}</strong>
          {collegues.length > 0 ? (
            <>
              <ol className={cle.liste}>
                <li>
                  Demande à <strong>{collegues.join(" ou ")}</strong> d'ouvrir « Gestion des étudiants » et d'y coller sa clé. Le partage se fait tout seul.
                </li>
                <li>Quand c'est fait, recharge la page et colle ta clé.</li>
              </ol>
              <div>
                <button type="button" className="button button--sm button--primary" onClick={() => copier(groupe)}>
                  {copie === groupe ? "Message copié" : "Copier le message à envoyer"}
                </button>
              </div>
            </>
          ) : (
            <p>
              Aucun collègue ne peut les lire. Si tu as une ancienne clé, clique sur « Masquer » et colle-la. Sinon, il faut supprimer ces étudiants puis
              les ajouter de nouveau, ce qui efface leur progression.
            </p>
          )}
        </div>
      ))}
      <div className={cle.pied}>
        <button type="button" className="button button--secondary" onClick={fermer}>
          Fermer
        </button>
        <button type="button" className="button button--secondary" onClick={() => window.location.reload()}>
          Recharger la page
        </button>
      </div>
    </Fenetre>
  );
}
