/**
 * Espace enseignant · Évaluations (/mon-espace/evaluations) : ?onglet=…, choisi dans le menu latéral
 * (maquettes 1 à 5 et 11 à 14).
 *  - Lancer une évaluation : groupe, évaluation, puis code, machines, clôture (en classe seulement);
 *  - Éditeur : contenu des évaluations (import et export JSON);
 *  - Résultats : déchiffrement, correction, export pour LÉA.
 * À la première visite, l'enseignant·e crée sa clé de chiffrement (../Cle/ModaleCle.tsx).
 */
import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { Redirect, useLocation } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { useCompte } from "../Compte/CompteContext";
import { useClePubliee } from "../Cle/clePubliee";
import ModaleCle from "../Cle/ModaleCle";
import { contexteCourant } from "./contexte";
import { chargerEvaluations } from "./local";
import Entete from "./Entete";
import OngletSeance from "./Seance";
import OngletEditeur from "./Editeur";
import OngletResultats from "./Resultats";
import type { ClePublique } from "./services";
import styles from "./Evaluations.module.css";

type Services = Awaited<ReturnType<typeof chargerEvaluations>>;
type Onglet = "seance" | "editeur" | "resultats";
/** Mêmes noms que dans le menu latéral (../EspaceEnseignant/liens.ts). */
const TITRES: Record<Onglet, string> = { seance: "Lancer une évaluation", editeur: "Éditeur", resultats: "Résultats" };

export interface PropsOnglet {
  services: Services;
  identifiant: string;
  groupes: string[];
  admin: boolean;
  cle: ClePublique;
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
  const demande = new URLSearchParams(search).get("onglet") as Onglet;
  const onglet: Onglet = Object.keys(TITRES).includes(demande) ? demande : "seance";
  const [services, setServices] = useState<Services | null>(null);
  const cle = useClePubliee(identifiant);
  // Première visite : la fenêtre de création s'ouvre d'elle-même, et peut être fermée.
  const [plusTard, setPlusTard] = useState(false);
  const [dialogue, setDialogue] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [{ enClasse, hote }] = useState(contexteCourant);

  useEffect(() => {
    void chargerEvaluations()
      .then(setServices)
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div className={styles.page}>
      {/* La page « Lancer une évaluation » a son propre en-tête : il change pendant la séance. */}
      {!(onglet === "seance" && services && cle) && (
        <Entete titre={TITRES[onglet]}>
          <span className={clsx(styles.pastilleContexte, enClasse && styles.pastilleEnClasse)}>
            <span aria-hidden className={styles.pointContexte} />
            {enClasse ? `En classe · ${window.location.origin}` : "Site public"}
          </span>
        </Entete>
      )}
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
      {services && cle ? (
        onglet === "editeur" ? (
          <OngletEditeur services={services} identifiant={identifiant} groupes={groupes} admin={admin} cle={cle} />
        ) : onglet === "resultats" ? (
          <OngletResultats services={services} identifiant={identifiant} groupes={groupes} admin={admin} cle={cle} />
        ) : (
          <OngletSeance services={services} identifiant={identifiant} groupes={groupes} admin={admin} cle={cle} enClasse={enClasse} hote={hote} />
        )
      ) : (
        !erreur && cle !== null && <p>Chargement…</p>
      )}
      {cle === null && plusTard && !dialogue && (
        <p>
          Il te faut une clé de chiffrement avant d'utiliser les évaluations.{" "}
          <button type="button" className="button button--sm button--primary" onClick={() => setDialogue(true)}>
            Créer ma clé
          </button>
        </p>
      )}
      {(dialogue || (cle === null && !plusTard)) && (
        <ModaleCle
          fermer={() => {
            setDialogue(false);
            setPlusTard(true);
          }}
        />
      )}
    </div>
  );
}
