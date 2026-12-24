/**
 * Espace enseignant · Évaluations (/mon-espace/evaluations) : trois onglets (maquettes 1 à 5 et 11 à 14).
 *  - Séance en classe : lancer une évaluation, code, machines, clôture (en classe seulement);
 *  - Éditeur : contenu des évaluations (import et export JSON);
 *  - Résultats : déchiffrement, correction, export pour LÉA.
 * À la première visite, l'enseignant·e crée sa clé de chiffrement (Cle.tsx).
 */
import React, { useCallback, useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { Redirect, useHistory, useLocation } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { useCompte } from "../Compte/CompteContext";
import OngletsEnseignant from "../Enseignant/OngletsEnseignant";
import DialogueCle from "./Cle";
import { contexteCourant } from "./contexte";
import { chargerEvaluations } from "./local";
import OngletSeance from "./Seance";
import OngletEditeur from "./Editeur";
import OngletResultats from "./Resultats";
import type { ClePublique } from "./services";
import styles from "./Evaluations.module.css";

type Services = Awaited<ReturnType<typeof chargerEvaluations>>;
type Onglet = "seance" | "editeur" | "resultats";

export interface PropsOnglet {
  services: Services;
  identifiant: string;
  groupes: string[];
  admin: boolean;
  cle: ClePublique;
  regenererCle: () => void;
}

export default function PageEnseignant(): JSX.Element {
  const { statut, role, identifiant, groupes, admin, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => rafraichirAutorisation(), [rafraichirAutorisation]);

  if (horsLigne) return <p className={styles.page}>Les évaluations ne sont pas disponibles dans la version hors ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !identifiant) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.page}>Cette page est réservée aux enseignant·es.</p>;
  return <Evaluations identifiant={identifiant} groupes={groupes ?? []} admin={!!admin} />;
}

function Evaluations({ identifiant, groupes, admin }: { identifiant: string; groupes: string[]; admin: boolean }): JSX.Element {
  const { search } = useLocation();
  const history = useHistory();
  const onglet = ((new URLSearchParams(search).get("onglet") as Onglet | null) ?? "seance") as Onglet;
  const [services, setServices] = useState<Services | null>(null);
  const [cle, setCle] = useState<ClePublique | null | undefined>(undefined);
  const [dialogue, setDialogue] = useState<"premiere" | "regeneration" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [{ enClasse, hote }] = useState(contexteCourant);

  useEffect(() => {
    void chargerEvaluations()
      .then(async (s) => {
        setServices(s);
        const c = await s.lireCle(identifiant);
        setCle(c);
        if (!c) setDialogue("premiere");
      })
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, [identifiant]);

  const changer = useCallback((o: Onglet) => history.replace({ search: `?onglet=${o}` }), [history]);

  const regenererCle = useCallback(() => setDialogue("regeneration"), []);

  return (
    <div className={styles.page}>
      <OngletsEnseignant actif="evaluations" />
      <div className={styles.entete}>
        <div>
          <div className={styles.surtitre}>Mon espace · Enseignant</div>
          <h1>Évaluations</h1>
        </div>
        <span className={clsx(styles.pastilleContexte, enClasse && styles.pastilleEnClasse)}>
          <span aria-hidden className={styles.pointContexte} />
          {enClasse ? `En classe · ${window.location.origin}` : "Site public"}
        </span>
      </div>
      <div role="tablist" aria-label="Évaluations" className={styles.sousOnglets}>
        {(
          [
            ["seance", "Séance en classe"],
            ["editeur", "Éditeur"],
            ["resultats", "Résultats"],
          ] as const
        ).map(([cleOnglet, libelle]) => (
          <button
            key={cleOnglet}
            type="button"
            role="tab"
            aria-selected={onglet === cleOnglet}
            className={clsx(styles.sousOnglet, onglet === cleOnglet && styles.sousOngletActif)}
            onClick={() => changer(cleOnglet)}
          >
            {libelle}
          </button>
        ))}
      </div>
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
      {services && cle ? (
        onglet === "editeur" ? (
          <OngletEditeur services={services} identifiant={identifiant} groupes={groupes} admin={admin} cle={cle} regenererCle={regenererCle} />
        ) : onglet === "resultats" ? (
          <OngletResultats services={services} identifiant={identifiant} groupes={groupes} admin={admin} cle={cle} regenererCle={regenererCle} />
        ) : (
          <OngletSeance services={services} identifiant={identifiant} groupes={groupes} admin={admin} cle={cle} regenererCle={regenererCle} enClasse={enClasse} hote={hote} />
        )
      ) : (
        !erreur && cle !== null && <p>Chargement…</p>
      )}
      {cle === null && !dialogue && (
        <p>
          Il te faut une clé de chiffrement avant d'utiliser les évaluations.{" "}
          <button type="button" className="button button--sm button--primary" onClick={() => setDialogue("premiere")}>
            Créer ma clé
          </button>
        </p>
      )}
      {dialogue && services && (
        <DialogueCle
          regeneration={dialogue === "regeneration"}
          onAnnuler={dialogue === "regeneration" ? () => setDialogue(null) : undefined}
          onPublier={async (couple) => {
            await services.publierCle(identifiant, couple.jwkPublique, couple.empreinte);
            setCle({ jwk: couple.jwkPublique, empreinte: couple.empreinte, creeLe: Date.now() });
            setDialogue(null);
          }}
        />
      )}
    </div>
  );
}
