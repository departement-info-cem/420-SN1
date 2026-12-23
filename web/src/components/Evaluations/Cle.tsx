/**
 * Clé de chiffrement de l'enseignant·e (maquette 3) : première utilisation et « Régénérer la clé ».
 * Le couple est généré dans le navigateur; la clé publique n'est publiée qu'une fois que l'enseignant·e confirme
 * avoir conservé la clé privée (montrée une seule fois, jamais enregistrée par le site).
 */
import React, { useEffect, useState, type JSX } from "react";
import { genererCouple, type CoupleCles } from "./chiffrement";
import styles from "./Evaluations.module.css";

export default function DialogueCle({
  regeneration,
  onPublier,
  onAnnuler,
}: {
  regeneration: boolean;
  onPublier: (couple: CoupleCles) => Promise<void>;
  onAnnuler?: () => void;
}): JSX.Element {
  const [couple, setCouple] = useState<CoupleCles | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirme, setConfirme] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [copie, setCopie] = useState(false);

  useEffect(() => {
    genererCouple()
      .then(setCouple)
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, []);

  const telecharger = () => {
    if (!couple) return;
    const url = URL.createObjectURL(new Blob([couple.pemPrive], { type: "application/x-pem-file" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "cle-evaluations.pem" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const publier = async () => {
    if (!couple) return;
    setEnCours(true);
    setErreur(null);
    try {
      await onPublier(couple);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
      setEnCours(false);
    }
  };

  return (
    <div className={styles.fondModal} role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="cle-titre" className={`${styles.modal} ${styles.modalLarge}`}>
        <div className={styles.surtitre}>{regeneration ? "Régénérer la clé" : "Évaluations · Première utilisation"}</div>
        <h2 id="cle-titre">Conserve ta clé privée avant de poursuivre</h2>
        <p>
          Ton navigateur {regeneration ? "a créé une nouvelle" : "vient de créer ta"} paire de clés. La clé publique sera enregistrée sur le site pour
          chiffrer les réponses de tes étudiant·es. La clé privée, elle, n'est montrée <strong>qu'une seule fois</strong> : c'est la seule façon de lire
          leurs résultats.
        </p>
        {regeneration && (
          <p className={styles.bandeauAttention}>
            Les soumissions déjà chiffrées avec ton ancienne clé ne pourront plus être lues qu'avec l'ancienne clé privée. Garde-la aussi.
          </p>
        )}
        <label className={styles.champ}>
          <span className={styles.libelle}>Clé privée (PEM)</span>
          <textarea className={styles.zoneCle} readOnly rows={7} value={couple?.pemPrive ?? "Génération de la clé…"} onFocus={(e) => e.currentTarget.select()} />
        </label>
        <div className={styles.actionsLigne}>
          <button
            type="button"
            className="button button--sm button--secondary"
            disabled={!couple}
            onClick={() =>
              couple &&
              void navigator.clipboard.writeText(couple.pemPrive).then(
                () => setCopie(true),
                () => setCopie(false),
              )
            }
          >
            {copie ? "Copiée" : "Copier"}
          </button>
          <button type="button" className="button button--sm button--secondary" disabled={!couple} onClick={telecharger}>
            Télécharger cle-evaluations.pem
          </button>
          {couple && <span className={styles.discret}>Empreinte : {couple.empreinte}</span>}
        </div>
        <p className={styles.bandeauAttention}>
          Range-la dans ton gestionnaire de secrets (par exemple Bitwarden), puis efface le fichier téléchargé. Si tu la perds, les soumissions chiffrées
          avec cette clé deviendront <strong>illisibles</strong>, sans récupération possible.
        </p>
        <label className={styles.caseLigne}>
          <input type="checkbox" checked={confirme} onChange={(e) => setConfirme(e.target.checked)} disabled={!couple} />
          J'ai enregistré ma clé privée dans mon gestionnaire de secrets.
        </label>
        {erreur && (
          <p className={styles.erreurBloc} role="alert">
            {erreur}
          </p>
        )}
        <div className={styles.actionsModal}>
          {onAnnuler && (
            <button type="button" className="button button--secondary" onClick={onAnnuler} disabled={enCours}>
              Annuler
            </button>
          )}
          <button type="button" className="button button--primary" onClick={() => void publier()} disabled={!confirme || !couple || enCours}>
            {enCours ? "Enregistrement…" : regeneration ? "Remplacer ma clé" : "Continuer vers les évaluations"}
          </button>
        </div>
      </div>
    </div>
  );
}
