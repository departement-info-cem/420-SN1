import React, { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect, useLocation } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import styles from "./Exercices.module.css";
import { BarreProgression, LegendeStatuts, TitrePourcent } from "./BarreProgression";
import { LIBELLES, pourcentParfaits, rencontresDe } from "./calculs";
import { libelleEtudiant, lignesGroupe, matriceRencontre, totalGroupe, totalRencontre, type EtudiantSuivi } from "./groupe";
import type { ExerciceCatalogue, ExerciceDoc, Statut } from "./types";

const SYMBOLE: Record<Statut, string> = {
  parfait: "✓",
  "a-ameliorer": "!",
  erreur: "✕",
  "en-correction": "⏳",
  remis: "↥",
  "non-commence": "○",
};
const CLASSE: Record<Statut, string> = {
  parfait: styles.badgeParfait,
  "a-ameliorer": styles.badgeAmeliorer,
  erreur: styles.badgeErreur,
  "en-correction": styles.badgeCorrection,
  remis: styles.badgeRemis,
  "non-commence": styles.badgeNeutre,
};

function useSuivi(groupe: string | undefined): { etudiants: EtudiantSuivi[]; chargement: boolean; erreur: boolean } {
  const [etat, setEtat] = useState<{ etudiants: EtudiantSuivi[]; chargement: boolean; erreur: boolean }>({ etudiants: [], chargement: true, erreur: false });
  useEffect(() => {
    if (!groupe) return;
    let annule = false;
    setEtat({ etudiants: [], chargement: true, erreur: false });
    void (async () => {
      try {
        const services = await chargerServices();
        const liste = await services.lireEtudiantsDesGroupes([groupe]);
        const etudiants = await Promise.all(
          liste.map(async (e): Promise<EtudiantSuivi> => {
            if (!e.uid) return { courriel: e.courriel, surnom: e.surnom, exercices: new Map<string, ExerciceDoc>() };
            const [exercices, consentement] = await Promise.allSettled([services.lireExercicesEtudiant(e.uid), services.lireConsentement(e.uid)]);
            return {
              courriel: e.courriel,
              uid: e.uid,
              surnom: e.surnom,
              exercices: exercices.status === "fulfilled" ? exercices.value : new Map<string, ExerciceDoc>(),
              iag: consentement.status === "fulfilled" ? (consentement.value ? consentement.value.retroactionIag : null) : undefined,
            };
          }),
        );
        if (!annule) setEtat({ etudiants, chargement: false, erreur: false });
      } catch {
        if (!annule) setEtat({ etudiants: [], chargement: false, erreur: true });
      }
    })();
    return () => {
      annule = true;
    };
  }, [groupe]);
  return etat;
}

function lien(groupe: string, rencontre?: number): string {
  return `/mon-espace/suivi-exercices?groupe=${encodeURIComponent(groupe)}${rencontre ? `&rencontre=${rencontre}` : ""}`;
}

function Contenu({ groupe, rencontre, catalogue }: { groupe: string; rencontre: number | null; catalogue: ExerciceCatalogue[] }): JSX.Element {
  const { etudiants, chargement, erreur } = useSuivi(groupe);
  const lignes = useMemo(() => lignesGroupe(catalogue, etudiants), [catalogue, etudiants]);
  const rencontres = useMemo(() => rencontresDe(catalogue), [catalogue]);

  if (erreur) return <p className={styles.note} role="alert">Le suivi n'a pas pu être chargé. Vérifie ta connexion et réessaie.</p>;
  if (chargement) return <p className={styles.note} aria-live="polite">Chargement du groupe {groupe}…</p>;
  if (etudiants.length === 0) return <p className={styles.note}>Aucun·e étudiant·e n'est inscrit·e au groupe {groupe} dans la liste des autorisations.</p>;

  if (rencontre !== null && rencontres.includes(rencontre)) return <DetailRencontre groupe={groupe} rencontre={rencontre} catalogue={catalogue} etudiants={etudiants} />;

  const total = totalGroupe(lignes);
  const connectes = etudiants.filter((e) => e.uid).length;
  const avecIag = etudiants.filter((e) => e.iag === true).length;
  return (
    <>
      <section className={styles.resume} aria-label={`Sommaire du groupe ${groupe}`}>
        <div className={styles.resumeEntete}>
          <TitrePourcent comptes={total} />
          <span className={styles.note}>
            {etudiants.length} étudiant·es · {connectes} déjà connecté·es · {avecIag} avec rétroaction IAG
          </span>
        </div>
        <BarreProgression comptes={total} />
        <LegendeStatuts comptes={total} />
      </section>

      <div className={styles.tableau}>
        <table>
          <caption className="sr-only">Exercices par étudiant et par rencontre, groupe {groupe}</caption>
          <thead>
            <tr>
              <th scope="col">Étudiant·e</th>
              <th scope="col">Global</th>
              {rencontres.map((r) => (
                <th scope="col" key={r}>
                  <Link to={lien(groupe, r)} aria-label={`Détail de la rencontre ${r}`}>R{r}</Link>
                </th>
              ))}
              <th scope="col">IAG</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ etudiant, global, parRencontre }) => (
              <tr key={etudiant.courriel}>
                <th scope="row">
                  {libelleEtudiant(etudiant)}
                  {!etudiant.uid && <span className={styles.note}> · jamais connecté·e</span>}
                </th>
                <td>
                  <BarreProgression comptes={global} fine />
                  <span className={styles.note}>{pourcentParfaits(global)} %</span>
                </td>
                {rencontres.map((r) => {
                  const c = parRencontre[r];
                  return (
                    <td key={r} title={`${c.parfait} parfaits, ${c["a-ameliorer"]} à améliorer, ${c.erreur} en erreur sur ${c.total}`}>
                      {c.parfait}/{c.total}
                      {c.erreur > 0 && <span className={styles.marqueErreur} aria-label={`${c.erreur} en erreur`}> ✕</span>}
                    </td>
                  );
                })}
                <td>{etudiant.iag === true ? "Oui" : etudiant.iag === false ? "Non" : etudiant.uid ? "—" : ""}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Groupe</th>
              <td>{pourcentParfaits(total)} %</td>
              {rencontres.map((r) => {
                const c = totalRencontre(lignes, r);
                return <td key={r}>{pourcentParfaits(c)} %</td>;
              })}
              <td>{avecIag}/{etudiants.length}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={styles.note}>
        Chaque case indique les exercices parfaits sur le total de la rencontre. Seuls les statuts issus des tests sont comptés; les notions et les
        remarques IAG se consultent dans le détail d'une rencontre.
      </p>
    </>
  );
}

function DetailRencontre({
  groupe,
  rencontre,
  catalogue,
  etudiants,
}: {
  groupe: string;
  rencontre: number;
  catalogue: ExerciceCatalogue[];
  etudiants: EtudiantSuivi[];
}): JSX.Element {
  const { exercices, lignes } = useMemo(() => matriceRencontre(catalogue, etudiants, rencontre), [catalogue, etudiants, rencontre]);
  const sommaire = useMemo(() => totalRencontre(lignesGroupe(catalogue, etudiants), rencontre), [catalogue, etudiants, rencontre]);
  const enAttente = lignes.reduce((n, l) => n + l.cellules.filter((c) => c.enAttente).length, 0);
  return (
    <>
      <Link to={lien(groupe)}>← Sommaire du groupe {groupe}</Link>
      <h2>Rencontre {rencontre} — groupe {groupe}</h2>
      <section className={styles.resume}>
        <div className={styles.resumeEntete}>
          <TitrePourcent comptes={sommaire} />
          {enAttente > 0 && <span className={styles.note}>{enAttente} remarque{enAttente > 1 ? "s" : ""} en attente de validation</span>}
        </div>
        <BarreProgression comptes={sommaire} />
        <LegendeStatuts comptes={sommaire} />
      </section>
      <div className={styles.tableau}>
        <table>
          <caption className="sr-only">Statut de chaque exercice de la rencontre {rencontre} par étudiant, groupe {groupe}</caption>
          <thead>
            <tr>
              <th scope="col">Étudiant·e</th>
              {exercices.map((e) => (
                <th scope="col" key={e.id} title={e.titre}>
                  <span className={styles.enteteExercice}>{e.titre}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ etudiant, cellules }) => (
              <tr key={etudiant.courriel}>
                <th scope="row">{libelleEtudiant(etudiant)}</th>
                {cellules.map((c, i) => (
                  <td key={exercices[i].id}>
                    <span className={clsx(styles.badge, CLASSE[c.statut])} title={LIBELLES[c.statut]}>
                      <span aria-hidden="true">{SYMBOLE[c.statut]}</span>
                      <span className="sr-only">{LIBELLES[c.statut]}</span>
                    </span>
                    {c.enAttente && <span className={styles.marqueAttente} title="Remarque en attente de validation" aria-label="Remarque en attente de validation"> ●</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>● : une remarque rédigée par l'IAG attend ta validation; l'étudiant·e ne la voit pas avant.</p>
    </>
  );
}

/**
 * Écrans 8 (sommaire d'un groupe) et 9 (détail d'une rencontre) : /mon-espace/suivi-exercices?groupe=…[&rencontre=N].
 * Réservée aux enseignant·es; firestore.rules limite aussi la lecture aux enseignants du groupe de chaque étudiant.
 */
export default function SuiviGroupe(): JSX.Element {
  const { statut, role, groupes, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  const { search } = useLocation();
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);

  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <p className={styles.note}>Le suivi n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte") return <p className={styles.note}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.note}>Cette page est réservée aux enseignant·es.</p>;

  const params = new URLSearchParams(search);
  const demande = params.get("groupe");
  const groupe = demande && groupes?.includes(demande) ? demande : groupes?.[0];
  const n = Number(params.get("rencontre"));
  const rencontre = Number.isInteger(n) && n > 0 ? n : null;

  return (
    <div className={clsx(styles.carte, styles.pageSuivi)}>
      <Link to="/mon-espace">← Mon espace</Link>
      <h1>Suivi des exercices</h1>
      {!groupe ? (
        <p className={styles.note}>Aucun groupe n'est associé à ton autorisation.</p>
      ) : (
        <>
          {groupes && groupes.length > 1 && (
            <nav aria-label="Groupes" className={styles.choix}>
              {groupes.map((g) => (
                <Link key={g} to={lien(g)} className={clsx("button button--sm", g === groupe ? "button--primary" : "button--secondary")}>
                  Groupe {g}
                </Link>
              ))}
            </nav>
          )}
          <Contenu groupe={groupe} rencontre={rencontre} catalogue={catalogue} />
        </>
      )}
    </div>
  );
}
