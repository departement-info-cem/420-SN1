import React, { useEffect, useMemo, useRef, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import { chargerServices } from "../Compte/CompteContext";
import type { ModificationRegles } from "../Compte/services";
import styles from "./Exercices.module.css";
import { exercicesDeRencontre, rencontresDe } from "./calculs";
import { comparerNom } from "./groupe";
import { demanderCle } from "../Identites/demandeCle";
import { useCleDeverrouillee } from "../Identites/magasin";
import { useNomTexte } from "../MesGroupes/NomEtudiant";
import { useSuivi } from "./useSuivi";
import type { ExerciceCatalogue } from "./types";
import { premierDuMois } from "../../utils/premierDuMois";

/** Choix de départ (écran 15 : une rencontre et un groupe; écran 16 : un exercice et un·e étudiant·e). */
export interface ChoixRelance {
  /** Un groupe, ou « tous » (tous les groupes de l'enseignant·e). */
  groupe: string;
  rencontre: number | null;
  exercice: string | null;
  /** Un·e seul·e étudiant·e (uid), dans `groupe`. */
  uid: string | null;
}

// Date des règles : une seule lecture par chargement du site, partagée par toutes les fenêtres.
let infoRegles: Promise<ModificationRegles | null> | null = null;
function lireInfoRegles(): Promise<ModificationRegles | null> {
  infoRegles ??= chargerServices().then((s) => s.infoRegles());
  infoRegles.catch(() => (infoRegles = null));
  return infoRegles;
}

function dateLongue(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return premierDuMois(new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(iso)));
}

/** Valeur de la liste « Étudiants » : « tous », « g:<groupe> » ou « u:<groupe>:<uid> ». */
function valeurCible(c: ChoixRelance): string {
  if (c.uid) return `u:${c.groupe}:${c.uid}`;
  return c.groupe === "tous" ? "tous" : `g:${c.groupe}`;
}

function cibleDe(valeur: string): { groupe: string; uid: string | null } {
  if (valeur === "tous") return { groupe: "tous", uid: null };
  const [type, groupe, uid] = valeur.split(":");
  return type === "u" ? { groupe, uid } : { groupe, uid: null };
}

/**
 * Écrans 15 et 16 — Relancer la correction, en fenêtre modale par-dessus l'écran courant (suivi, règles). Utile après
 * une modification des règles : les exercices déjà corrigés sont corrigés de nouveau, avec les règles enregistrées.
 * Le nombre de corrections est calculé avec les données déjà chargées du suivi (aucune lecture); la fonction
 * relancerCorrection (functions/enseignants.js) refait le choix côté serveur (seulement les groupes de l'enseignant·e).
 */
export default function FenetreRelance({
  prof,
  groupes,
  initial,
  fermer,
}: {
  prof: string;
  groupes: string[];
  initial: ChoixRelance;
  fermer: () => void;
}): JSX.Element {
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const rencontres = useMemo(() => rencontresDe(catalogue), [catalogue]);
  const { etats } = useSuivi(prof, groupes);

  const [choix, setChoix] = useState<ChoixRelance>(initial);
  const [regles, setRegles] = useState<ModificationRegles | null | undefined>(undefined);
  const [envoi, setEnvoi] = useState<"pret" | "envoi" | { corrections: number } | { erreur: string }>("pret");
  const titre = useRef<HTMLHeadingElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const cle = useCleDeverrouillee();
  const nomDe = useNomTexte();
  // La page parente passe une nouvelle fonction à chaque rendu : on garde la dernière sans relancer la mise en place.
  const fermerRef = useRef(fermer);
  fermerRef.current = fermer;

  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    titre.current?.focus();
    // Échap dans la fenêtre de la clé, ouverte par-dessus : ne ferme pas celle-ci.
    const ailleurs = () => document.activeElement !== document.body && !boite.current?.contains(document.activeElement);
    const touche = (e: KeyboardEvent) => e.key === "Escape" && !ailleurs() && fermerRef.current();
    document.addEventListener("keydown", touche);
    document.body.style.overflow = "hidden";
    lireInfoRegles().then(setRegles, () => setRegles(null));
    return () => {
      document.removeEventListener("keydown", touche);
      document.body.style.overflow = "";
      precedent?.focus?.();
    };
  }, []);

  const exercicesRencontre = choix.rencontre ? exercicesDeRencontre(catalogue, choix.rencontre) : catalogue;
  const exercicesVises = choix.exercice ? exercicesRencontre.filter((e) => e.id === choix.exercice) : exercicesRencontre;
  const groupesVises = choix.groupe === "tous" ? groupes : [choix.groupe];
  const etudiantsVises = groupesVises
    .flatMap((g) => etats[g]?.etudiants ?? [])
    .filter((e) => e.uid && (!choix.uid || e.uid === choix.uid));
  // Seulement les exercices déjà corrigés au moins une fois (un exercice jamais remis n'a rien à relancer).
  const corrections = etudiantsVises.reduce((n, e) => n + exercicesVises.filter((x) => e.exercices.get(x.id)?.corrige).length, 0);
  const pret = groupesVises.every((g) => etats[g]?.pret);
  const nomEtudiant = choix.uid ? etudiantsVises[0] && nomDe(etudiantsVises[0]) : null;

  const resume = !pret
    ? "Calcul du nombre de corrections…"
    : corrections === 0
      ? "Aucune correction à relancer : aucun de ces exercices n'a encore été remis et corrigé."
      : choix.uid
        ? `${corrections} correction${corrections > 1 ? "s seront relancées" : " sera relancée"} (${nomEtudiant}${choix.exercice ? ` · ${choix.exercice}` : ""}).`
        : `${corrections} correction${corrections > 1 ? "s seront relancées" : " sera relancée"} (${etudiantsVises.length} étudiant·e${etudiantsVises.length > 1 ? "s" : ""} × ${exercicesVises.length} exercice${exercicesVises.length > 1 ? "s" : ""}, seulement ceux déjà remis).`;

  async function relancer() {
    setEnvoi("envoi");
    const s = await chargerServices();
    try {
      const r = await s.relancerCorrection({
        groupes: choix.groupe === "tous" ? "tous" : [choix.groupe],
        rencontre: choix.exercice ? null : choix.rencontre,
        exercice: choix.exercice,
        uid: choix.uid,
      });
      setEnvoi({ corrections: r.corrections });
    } catch (e) {
      setEnvoi({ erreur: s.messageFonction(e) });
    }
  }

  const fini = typeof envoi === "object" && "corrections" in envoi;
  return (
    <div className={`${styles.carte} ${styles.fondRelance}`} onClick={fermer}>
      <div ref={boite} className={styles.dialogueRelance} role="dialog" aria-modal="true" aria-labelledby="titre-relance" onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogueEntete}>
          <h2 id="titre-relance" ref={titre} tabIndex={-1}>
            Relancer la correction
          </h2>
          <button type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer">
            ×
          </button>
        </div>
        <p className={styles.note}>
          Utile après avoir modifié les règles de correction.
          <br />
          Les corrections sont refaites avec les règles enregistrées
          {regles === undefined ? "…" : regles ? <> le <strong>{dateLongue(regles.date)}</strong></> : ""} (
          <Link to="/mon-espace/regles-correction">voir les règles</Link>).
        </p>

        <div className={styles.choixRelance}>
          <label>
            <span>Rencontre</span>
            <select
              value={choix.rencontre ?? ""}
              disabled={envoi === "envoi" || fini}
              onChange={(e) => setChoix({ ...choix, rencontre: e.target.value ? Number(e.target.value) : null, exercice: null })}
            >
              <option value="">Toutes les rencontres</option>
              {rencontres.map((r) => (
                <option key={r} value={r}>
                  Rencontre {r}
                </option>
              ))}
            </select>
            <small>« Toutes les rencontres » est aussi proposé.</small>
          </label>
          <label>
            <span>Exercice</span>
            <select
              value={choix.exercice ?? ""}
              disabled={!choix.rencontre || envoi === "envoi" || fini}
              onChange={(e) => setChoix({ ...choix, exercice: e.target.value || null })}
            >
              <option value="">Tous les exercices ({exercicesRencontre.length})</option>
              {choix.rencontre &&
                exercicesRencontre.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.id}
                  </option>
                ))}
            </select>
            <small>Limité aux exercices de la rencontre choisie.</small>
          </label>
          <label>
            <span>Étudiants</span>
            <select value={valeurCible(choix)} disabled={envoi === "envoi" || fini} onChange={(e) => setChoix({ ...choix, ...cibleDe(e.target.value) })}>
              {groupes.length > 1 && <option value="tous">Tous mes groupes ({groupes.length} groupes)</option>}
              {/* Un bloc par groupe : le groupe entier, puis ses étudiant·es. Sans connexion au site, rien à relancer : grisé. */}
              {groupes.map((g) => {
                const liste = [...(etats[g]?.etudiants ?? [])].sort(comparerNom);
                return (
                  <optgroup key={g} label={`Groupe ${g}`}>
                    <option value={`g:${g}`}>
                      Tout le groupe {g} ({liste.length} étudiant·e{liste.length > 1 ? "s" : ""})
                    </option>
                    {liste.map((e) =>
                      e.uid ? (
                        <option key={e.uid} value={`u:${g}:${e.uid}`}>
                          {"\u00a0\u00a0"}
                          {nomDe(e)}
                        </option>
                      ) : (
                        <option key={e.identifiant} disabled>
                          {"\u00a0\u00a0"}
                          {nomDe(e)} (jamais connecté·e)
                        </option>
                      ),
                    )}
                  </optgroup>
                );
              })}
            </select>
            <small>
              Seuls tes groupes sont proposés.
              {!cle && (
                <>
                  {" "}
                  <button type="button" className={styles.lien} onClick={() => demanderCle("afficher les noms des étudiant·es")}>
                    🔒 Afficher les noms
                  </button>
                </>
              )}
            </small>
          </label>
        </div>

        <div className={styles.resumeRelance} role="status">
          {fini ? (
            <>
              <strong>
                {(envoi as { corrections: number }).corrections} correction{(envoi as { corrections: number }).corrections > 1 ? "s relancées" : " relancée"}.
              </strong>{" "}
              Les exercices passent « En correction » tout de suite; leur statut sera mis à jour dès que les serveurs de correction les auront
              traités.
            </>
          ) : (
            <>
              <strong>{resume}</strong>
              <br />
              Les statuts sont mis à jour. Les nouvelles rétroactions de l'IAG attendront la validation d'un·e enseignant·e. Sans consentement à la
              rétroaction par IAG, un exercice reste « Remis ». Les statuts et les notions modifiés par un·e enseignant·e ne changent pas.
            </>
          )}
        </div>
        {typeof envoi === "object" && "erreur" in envoi && (
          <p className={styles.erreurRelance} role="alert">
            {envoi.erreur}
          </p>
        )}

        <div className={styles.actionsConsentement}>
          {fini ? (
            <button type="button" className="button button--primary" onClick={fermer}>
              Fermer
            </button>
          ) : (
            <>
              <button type="button" className="button button--primary" disabled={!pret || corrections === 0 || envoi === "envoi"} onClick={() => void relancer()}>
                {envoi === "envoi" ? "Relance…" : `Relancer ${corrections} correction${corrections > 1 ? "s" : ""}`}
              </button>
              <button type="button" className="button button--secondary" onClick={fermer}>
                Annuler
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
