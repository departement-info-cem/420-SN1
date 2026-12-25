/** Espace enseignant · Ma clé (/mon-espace/cle) : état, empreinte, essai et remplacement de la clé. */
import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { Redirect } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import OngletsEnseignant from "../Enseignant/OngletsEnseignant";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { empreinteClePrivee, importerClePrivee } from "../Evaluations/chiffrement";
import { useCleDeverrouillee } from "../Identites/magasin";
import type { AccesGroupe } from "../Compte/services";
import { useClePubliee } from "./clePubliee";
import ModaleCle from "./ModaleCle";
import styles from "./Cle.module.css";

export default function PageCle(): JSX.Element {
  const { statut, role, identifiant, groupes, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => rafraichirAutorisation(), [rafraichirAutorisation]);

  if (horsLigne) return <p className={styles.page}>La clé n'est pas disponible dans la version hors ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !identifiant) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.page}>Cette page est réservée aux enseignant·es.</p>;
  return <MaCle identifiant={identifiant} groupes={groupes ?? []} />;
}

function MaCle({ identifiant, groupes }: { identifiant: string; groupes: string[] }): JSX.Element {
  const publiee = useClePubliee(identifiant);
  const deverrouillee = useCleDeverrouillee();
  const [acces, setAcces] = useState<AccesGroupe[] | null>(null);
  const [essai, setEssai] = useState<string | null>(null);
  // Fermé par défaut : un seul champ de clé à la fois pour le gestionnaire de mots de passe.
  const [tester, setTester] = useState(false);
  const [garde, setGarde] = useState(false);
  const [modale, setModale] = useState<"premiere" | "regeneration" | null>(null);
  const empreinte = publiee?.empreinte;
  const listeGroupes = groupes.join(",");

  useEffect(() => {
    if (!empreinte) return setAcces(null);
    let actif = true;
    void chargerServices()
      .then((s) => s.accesAuxNoms(identifiant, empreinte, listeGroupes ? listeGroupes.split(",") : []))
      .then((a) => actif && setAcces(a))
      .catch((e) => signalerErreur("cle.acces", e, { annonce: false }));
    return () => {
      actif = false;
    };
  }, [identifiant, empreinte, listeGroupes, deverrouillee]);

  const essayer = async (texte: string) => {
    if (!texte.trim()) return setEssai(null);
    try {
      const e = await empreinteClePrivee(await importerClePrivee(texte));
      setEssai(e === empreinte ? "ok" : `✕ Ce n'est pas ta clé actuelle (empreinte ${e}).`);
    } catch (e) {
      setEssai(`✕ ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const partages = acces?.filter((a) => a.illisibles === 0).map((a) => a.groupe) ?? [];
  const seuls = acces?.filter((a) => a.seul).map((a) => a.groupe) ?? [];

  return (
    <div className={styles.page}>
      <OngletsEnseignant actif="cle" />
      <h1>Ma clé</h1>
      {publiee === null && (
        <div className={styles.carte}>
          <strong>Tu n'as pas encore de clé.</strong>
          <p>Elle est nécessaire pour ajouter des étudiants et lire leurs informations.</p>
          <div>
            <button type="button" className="button button--primary" onClick={() => setModale("premiere")}>
              Créer ma clé
            </button>
          </div>
        </div>
      )}
      {publiee === undefined && <p>Chargement…</p>}
      {publiee && (
        <>
          <div className={styles.carte}>
            <dl className={styles.fiche}>
              <div>
                <dt>État</dt>
                <dd className={styles.bon}>● Active</dd>
              </div>
              <div>
                <dt>Empreinte</dt>
                <dd>
                  <code>{publiee.empreinte}</code>
                </dd>
              </div>
              <div>
                <dt>Créée le</dt>
                <dd>{new Intl.DateTimeFormat("fr-CA", { dateStyle: "long" }).format(new Date(publiee.creeLe))}</dd>
              </div>
              <div>
                <dt>Noms accessibles pour les groupes</dt>
                <dd>{acces ? partages.join(" · ") || "aucun" : "…"}</dd>
              </div>
            </dl>
            <div>
              <button
                type="button"
                className="button button--sm button--secondary"
                aria-expanded={tester}
                onClick={() => {
                  setTester(!tester);
                  setEssai(null);
                }}
              >
                Tester ma clé
              </button>
            </div>
            {tester && (
            <form className={styles.formulaire} onSubmit={(e) => e.preventDefault()}>
              <label className={styles.champ}>
                Ta clé privée (rien n'est affiché ni enregistré)
                <input type="password" autoComplete="off" onChange={(e) => void essayer(e.target.value)} />
              </label>
              <span role="status">
                {essai === "ok" ? <strong className={styles.bon}>✓ C'est la bonne clé.</strong> : essai && <strong className={styles.mauvais}>{essai}</strong>}
              </span>
            </form>
            )}
          </div>
          <div className={clsx(styles.carte, styles.carteDanger)}>
            <h2>Remplacer ma clé</h2>
            <p>À faire seulement si ta clé est perdue ou exposée.</p>
            <p>
              <strong>Noms et comptes GitHub :</strong> repris en collant ton ancienne clé une fois, ou par un collègue.
              <br />
              <strong>Copies d'évaluations déjà remises :</strong> lisibles avec l'ancienne clé seulement.
            </p>
            {seuls.length > 0 && (
              <p className={styles.attention}>
                Aucun collègue avec une clé pour le groupe {seuls.join(", ")} : sans ton ancienne clé, ses noms seraient perdus.
              </p>
            )}
            <label className={styles.case}>
              <input type="checkbox" checked={garde} onChange={(e) => setGarde(e.target.checked)} />
              Je garde mon ancienne clé dans mon gestionnaire de mots de passe.
            </label>
            <div>
              <button type="button" className="button button--outline button--danger" disabled={!garde} onClick={() => setModale("regeneration")}>
                Remplacer ma clé…
              </button>
            </div>
          </div>
        </>
      )}
      {modale && (
        <ModaleCle
          regeneration={modale === "regeneration"}
          fermer={() => {
            setModale(null);
            setGarde(false);
          }}
        />
      )}
    </div>
  );
}
