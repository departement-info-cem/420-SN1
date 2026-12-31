/** Morceaux partagés par les éditeurs de contenu : auto-évaluations (ce dossier) et traces (../EditeurTraces). */
import React, { useEffect, useState, type JSX } from "react";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import type { CollectionContenu } from "../Compte/services";
import type { Version } from "../Compte/contenuEnregistre";
import { Redirect } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { signalerErreur } from "../Erreurs/signalerErreur";
import styles from "../Evaluations/Evaluations.module.css";

export const ABANDON = "Abandonner les modifications non enregistrées ?";
export const pluriel = (n: number, nom: string): string => `${n} ${nom}${n > 1 ? "s" : ""}`;

/** Page réservée aux enseignant·es. `nom` : « L'éditeur des traces ». */
export function ReserveEnseignants({ nom, children }: { nom: string; children: (identifiant: string) => JSX.Element }): JSX.Element {
  const { statut, role, identifiant, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => rafraichirAutorisation(), [rafraichirAutorisation]);
  if (horsLigne) return <p className={styles.page}>{nom} n'est pas disponible dans la version hors ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !identifiant) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.page}>Cette page est réservée aux enseignant·es.</p>;
  return children(identifiant);
}

export function exporterJson(contenu: object, fichier: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: fichier }).click();
  URL.revokeObjectURL(url);
}

/** Le navigateur avertit avant de quitter la page avec des modifications non enregistrées. */
export function useAvertirAvantDeQuitter(modifie: boolean): void {
  useEffect(() => {
    if (!modifie) return undefined;
    const avertir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);
}

export interface Message {
  type: "ok" | "erreur";
  texte: string;
}

/**
 * Enregistrement direct, refusé si un·e collègue a enregistré depuis la lecture.
 * `base` : heure de la version modifiée (null : pas encore lue).
 */
export function useEnregistrement<T extends { id: string }>({
  collection,
  identifiant,
  retenir,
  source,
  cet,
  succes,
}: {
  collection: CollectionContenu;
  identifiant: string;
  retenir: (v: Version<T>) => void;
  /** Nom dans le journal des erreurs. */
  source: string;
  /** « ce questionnaire », « ces traces ». */
  cet: string;
  succes: string;
}): { message: Message | null; setMessage: (m: Message | null) => void; setBase: (n: number) => void; enCours: boolean; enregistrer: (contenu: T) => Promise<boolean> } {
  const [base, setBase] = useState<number | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [enCours, setEnCours] = useState(false);
  const enregistrer = async (contenu: T): Promise<boolean> => {
    setMessage(null);
    setEnCours(true);
    try {
      const r = await (await chargerServices()).enregistrerContenu(collection, contenu.id, JSON.stringify(contenu), identifiant, base);
      if ("conflit" in r) {
        setMessage({
          type: "erreur",
          texte: `${r.conflit?.majPar ?? "Un·e collègue"} a enregistré ${cet} pendant tes modifications : rien n'a été enregistré. Exporte tes modifications en JSON pour les garder, puis recharge la page pour partir de sa version.`,
        });
        return false;
      }
      setBase(r.enregistre.majLe);
      retenir({ contenu, majLe: r.enregistre.majLe, majPar: r.enregistre.majPar });
      setMessage({ type: "ok", texte: succes });
      return true;
    } catch (e) {
      setMessage({ type: "erreur", texte: signalerErreur(source, e, { annonce: false }) });
      return false;
    } finally {
      setEnCours(false);
    }
  };
  return { message, setMessage, setBase, enCours, enregistrer };
}

/** Résultat de l'enregistrement, et panne de Python s'il y a lieu. */
export function Messages({ message, panne, reessayer, consequence }: { message: Message | null; panne: string | null; reessayer: () => void; consequence: string }): JSX.Element {
  return (
    <>
      {message && (
        <p className={message.type === "ok" ? styles.succesBloc : styles.erreurBloc} role={message.type === "ok" ? "status" : "alert"}>
          {message.texte}
        </p>
      )}
      {panne && (
        <p className={styles.erreurBloc} role="alert">
          {panne} {consequence}{" "}
          <button type="button" className="button button--sm button--secondary" onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}
    </>
  );
}

/** Barre du bas : état, premier problème et bouton Enregistrer. `rappel` : à savoir, sans bloquer. */
export function BarreEnregistrer({
  modifie,
  problemes,
  rappel,
  enCours,
  onVoir,
  onEnregistrer,
}: {
  modifie: boolean;
  problemes: readonly { texte: string }[];
  rappel?: string;
  enCours: boolean;
  onVoir: () => void;
  onEnregistrer: () => void;
}): JSX.Element {
  const n = problemes.length;
  return (
    <div className={styles.barreEnregistrer}>
      <span className={modifie ? styles.nonEnregistre : styles.discret} role="status">
        {!modifie
          ? "Enregistré"
          : n
            ? `● Enregistrement bloqué : ${problemes[0].texte}${n > 1 ? ` (et ${pluriel(n - 1, "autre")})` : ""}`
            : `● Modifications non enregistrées${rappel ? ` · ${rappel}` : ""}`}
      </span>
      <span className={styles.espace} />
      {n > 0 && (
        <button type="button" className="button button--sm button--secondary" onClick={onVoir}>
          Voir
        </button>
      )}
      <button type="button" className="button button--primary" disabled={enCours || !modifie || n > 0} onClick={onEnregistrer}>
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </button>
    </div>
  );
}
