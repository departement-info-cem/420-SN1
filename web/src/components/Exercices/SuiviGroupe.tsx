import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl, { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import { Redirect, useHistory } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useCompte } from "../Compte/CompteContext";
import styles from "./Exercices.module.css";
import { BarreProgression } from "./BarreProgression";
import Comparaison from "./Comparaison";
import PanneauEvaluation from "./PanneauEvaluation";
import FenetreAncree from "./FenetreAncree";
import FenetreRelance, { type ChoixRelance } from "./FenetreRelance";
import { IconeStatut } from "./IconeStatut";
import { CelluleTravail, FenetreTravail, IconeCommence, PiedTravail } from "./ColonnesPreparation";
import { estLue, faitsPourcent } from "./preparation";
import FenetreReponses from "./FenetreReponses";
import { usePreparation } from "./usePreparation";
import { dateLisible, estRevise, LIBELLES, libelleExecution, lectureNotions, rencontresDe, exercicesDeRencontre } from "./calculs";
import {
  comptesEtudiants,
  correspond,
  depotCourt,
  urlDepot,
  estCompteTest,
  iagEtudiant,
  libelleSuivi,
  peutModifierEvaluation,
  lignesGroupe,
  matriceRencontre,
  nomCourtExercice,
  pourcentsParExercice,
  SEUIL_A_REVOIR,
  type CelluleExercice,
  type EtudiantSuivi,
  type Tri,
} from "./groupe";
import type { EtatGroupe } from "./suiviDonnees";
import { useSuivi } from "./useSuivi";
import { useTableauSerre } from "./useTableauSerre";
import Chiffre from "../Identites/Chiffre";
import { adresseChoix, SESSION, TOUS } from "../MesGroupes/choix";
import EntetePage from "../MesGroupes/EntetePage";
import { AucuneLigne, ChoixGroupeProgression, ChoixRencontre, Outils, TitreTableau } from "../MesGroupes/Filtres";
import NomEtudiant, { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import { OptionsTests } from "../MesGroupes/Options";
import { EnTeteTri, useOrdre, type Ordre } from "../MesGroupes/tri";
import { useChoix } from "../MesGroupes/useChoix";
import { useRecherche } from "../MesGroupes/useRecherche";
import { TITRES } from "../Notions/rencontres";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import type { ExerciceCatalogue, ExerciceDoc, Statut } from "./types";

/** Préférence de ce poste : comptes de test exclus des pourcentages du suivi (par défaut : oui). */
const CLE_EXCLURE_TESTS = "sn1-suivi-exclure-tests";
export function useExclureTests(): [boolean, (v: boolean) => void] {
  const [valeur, setValeur] = useState(() => {
    try {
      return window.localStorage.getItem(CLE_EXCLURE_TESTS) !== "non";
    } catch {
      return true;
    }
  });
  const changer = (v: boolean) => {
    setValeur(v);
    try {
      window.localStorage.setItem(CLE_EXCLURE_TESTS, v ? "oui" : "non");
    } catch {
      /* préférence non gardée : sans conséquence */
    }
  };
  return [valeur, changer];
}

const CLASSE_BADGE: Record<Statut, string> = {
  parfait: styles.badgeParfait,
  "a-ameliorer": styles.badgeAmeliorer,
  erreur: styles.badgeErreur,
  "en-correction": styles.badgeCorrection,
  remis: styles.badgeRemis,
  "non-commence": styles.badgeNeutre,
};

// ── Pictogrammes (maquettes 8 et 9) : décoratifs, l'état est toujours aussi écrit pour les lecteurs d'écran ──

/** Rétroaction rédigée par l'IAG qui attend la validation d'un·e enseignant·e (horloge bleue de la maquette 9). */
function IconeAValider({ taille = 11 }: { taille?: number }): JSX.Element {
  return (
    <svg width={taille} height={taille} viewBox="0 0 16 16" aria-hidden className={styles.iconeAValider}>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 4.5V8l2.4 1.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Nouvelle version reçue d'un exercice déjà corrigé (flèches circulaires bleues) : distincte de « à valider » (horloge). */
function IconeNouvelleVersion({ taille = 11 }: { taille?: number }): JSX.Element {
  return (
    <svg width={taille} height={taille} viewBox="0 0 16 16" aria-hidden className={styles.iconeAValider}>
      <path d="M13 8a5 5 0 0 1-8.6 3.5M3 8a5 5 0 0 1 8.6-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11.9 1.8v2.9H9M4.1 14.2v-2.9H7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Légende des pictogrammes : les statuts de base, plus « En correction », « Remis », « à valider » et « nouvelle version » s'il y en a. */
function LegendeIcones({ presents, aValider, nouvelles = false, commences = false }: { presents: Set<Statut>; aValider: boolean; nouvelles?: boolean; commences?: boolean }): JSX.Element {
  const statuts: Statut[] = ["parfait", "a-ameliorer", "erreur", "en-correction", "remis", "non-commence"].filter(
    (s) => !["en-correction", "remis"].includes(s) || presents.has(s as Statut),
  ) as Statut[];
  return (
    <ul className={styles.legendeIcones} aria-label="Légende">
      {statuts.map((s) => (
        <li key={s}>
          <IconeStatut statut={s} taille={14} />
          {s === "remis" ? "Remis (sans vérification)" : LIBELLES[s]}
        </li>
      ))}
      {commences && (
        <li>
          <IconeCommence taille={14} />
          Commencé, pas soumis
        </li>
      )}
      {nouvelles && (
        <li>
          <IconeNouvelleVersion taille={14} />
          Nouvelle version en correction
        </li>
      )}
      {aValider && (
        <li>
          <IconeAValider taille={14} />
          Rétroaction à valider
        </li>
      )}
    </ul>
  );
}

// ── Données ──

function etudiantsDe(etats: Record<string, EtatGroupe>, groupes: string[]): EtudiantSuivi[] {
  return groupes.flatMap((g) => etats[g]?.etudiants ?? []);
}

// ── Écran 8 : sommaire d'un groupe ──

const enOrdre = <L,>(lignes: L[], { inverse }: Ordre<Tri>): L[] => (inverse ? [...lignes].reverse() : lignes);

const enErreur = (n: number) => n > 0 && <span className={styles.compteErreurs}>{n} en erreur</span>;

function Sommaire({
  etudiants,
  catalogue,
  titreGroupe,
  groupeParam,
  recherche,
  ordre,
}: {
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  titreGroupe: string;
  /** Absent : aucun groupe choisi (valeur par défaut). */
  groupeParam?: string;
  recherche: string;
  ordre: Ordre<Tri>;
}): JSX.Element {
  const rencontres = useMemo(() => rencontresDe(catalogue), [catalogue]);
  const nbParRencontre = useMemo(() => Object.fromEntries(rencontres.map((r) => [r, exercicesDeRencontre(catalogue, r).length])), [catalogue, rencontres]);
  const lignes = useMemo(() => enOrdre(lignesGroupe(catalogue, etudiants.filter((e) => correspond(e, recherche)), ordre.tri), ordre), [catalogue, etudiants, recherche, ordre.tri, ordre.inverse]);
  const presents = useMemo(() => {
    const p = new Set<Statut>();
    for (const l of lignes) for (const s of ["en-correction", "remis"] as Statut[]) if (l.global[s] > 0) p.add(s);
    return p;
  }, [lignes]);

  return (
    <>
      <TitreTableau
        titre="Toute la session"
        detail={`${catalogue.length} exercices`}
        legende={lignes.length > 0 && <LegendeIcones presents={presents} aValider={false} />}
      />
      {lignes.length === 0 ? (
        <AucuneLigne recherche={recherche} />
      ) : (
        <div className={styles.tableauSuivi}>
          <table>
            <caption className="sr-only">Exercices parfaits par étudiant·e et par rencontre, {titreGroupe}</caption>
            <thead>
              <tr>
                <EnTeteTri ordre={ordre} par="nom">Étudiant·e</EnTeteTri>
                <th scope="col">Dépôt</th>
                {rencontres.map((r) => (
                  <th scope="col" key={r} className={styles.colRencontre}>
                    <Link to={adresseChoix("suivi-exercices", groupeParam, r)} aria-label={`Rencontre ${r} : détail par exercice`}>R{r}</Link>
                    <span className={styles.nbExercices}>{nbParRencontre[r]} ex.</span>
                  </th>
                ))}
                <EnTeteTri ordre={ordre} par="parfaits" className={styles.colRencontre}>Total</EnTeteTri>
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ etudiant, global, parRencontre }) => (
                <tr key={etudiant.identifiant}>
                  <th scope="row">
                    <NomEtudiant
                      e={etudiant}
                      details={[
                        enErreur(global.erreur),
                        !etudiant.uid ? "jamais connecté·e" : !etudiant.depot && !etudiant.depotChiffre && !etudiant.exercices.size && "aucun exercice remis",
                      ]}
                    />
                  </th>
                  <td className={styles.celluleDepot}>
                    <LienDepot etudiant={etudiant} />
                  </td>
                  {rencontres.map((r) => {
                    const c = parRencontre[r];
                    return (
                      <td key={r} className={styles.celluleRencontre}>
                        <BarreProgression comptes={c} fine iag={iagEtudiant(etudiant)} />
                        <span className={styles.ratio}>
                          {c.parfait}/{c.total}
                        </span>
                      </td>
                    );
                  })}
                  <td className={styles.celluleRencontre}>
                    <BarreProgression comptes={global} fine iag={iagEtudiant(etudiant)} />
                    <span className={styles.ratio}>
                      <strong>{global.parfait}</strong>/{global.total}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lignes.length > 0 && (
        <p className={styles.note}>
          Chaque case : exercices « Parfait » sur le nombre d'exercices de la rencontre. Un statut n'est compté que si l'étudiant·e a accepté la
          rétroaction par IAG; sans consentement, ses exercices sont seulement « Remis », sans vérification.
        </p>
      )}
    </>
  );
}

/** Dépôt GitHub des exercices : lien une fois déchiffré, « 🔒 chiffré » sans la clé, tiret si rien n'a été remis. */
function LienDepot({ etudiant }: { etudiant: EtudiantSuivi }): JSX.Element {
  const url = urlDepot(etudiant.depot);
  if (url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" title={`Ouvrir ${etudiant.depot} dans GitHub`}>
        Lien
        <span className="sr-only"> vers le dépôt GitHub de {libelleSuivi(etudiant)} (nouvel onglet)</span>
      </a>
    );
  }
  if (etudiant.depotChiffre) return <Chiffre />;
  return <span title="Connu à la première remise d'un exercice">—</span>;
}

// ── Écran 9 : détail d'une rencontre ──

/** Une rétroaction déjà traitée reste modifiable (écran de validation). */
const BOUTON_RETROACTION = {
  "en-attente": "Valider la rétroaction",
  validee: "Modifier la rétroaction publiée",
  "non-publiee": "Revoir la rétroaction non publiée",
} as const;

function FenetreCellule({
  etudiant,
  exo,
  cellule,
  ancre,
  fermer,
  ouvrirCode,
  modifier,
  relancer,
}: {
  etudiant: EtudiantSuivi;
  exo: ExerciceCatalogue;
  cellule: CelluleExercice;
  ancre: DOMRect;
  fermer: () => void;
  ouvrirCode: () => void;
  /** Absent : exercice non corrigé, ou étudiant·e sans consentement à la rétroaction IAG. */
  modifier?: () => void;
  relancer: () => void;
}): JSX.Element {
  const history = useHistory();
  const { withBaseUrl } = useBaseUrlUtils();
  const doc = cellule.doc;
  // Mêmes conditions que la liste de l'écran de validation (itemsDe), qui l'ouvre dans l'état où elle est.
  const retroaction = etudiant.uid && iagEtudiant(etudiant) && doc?.commitSha && doc.remarqueEtat !== "aucune" ? doc.remarqueEtat : null;
  const execution = libelleExecution(doc);
  const date = dateLisible(doc?.retroactionLe ?? 0);
  return (
    <FenetreAncree ancre={ancre} fermer={fermer} nom={`${libelleSuivi(etudiant)}, ${exo.titre}`}>
      <div className={styles.fenetreCelluleNom}><NomOuChiffre e={etudiant} /></div>
      <div className={styles.fenetreCelluleSous}>
        {[depotCourt(etudiant.depot), exo.id].filter(Boolean).join(" · ")}
      </div>
      <div className={styles.fenetreCelluleMeta}>
        <span className={clsx(styles.badge, CLASSE_BADGE[cellule.statut])}>
          <IconeStatut statut={cellule.statut} taille={12} />
          {LIBELLES[cellule.statut]}
        </span>
        {iagEtudiant(etudiant) && estRevise(doc) && <span className={styles.badgeRevise}>Révisé</span>}
        {cellule.nouvelleVersion && (
          <span className={styles.chipAValider}>
            <IconeNouvelleVersion /> Nouvelle version en correction
          </span>
        )}
        {cellule.enAttente && (
          <span className={styles.chipAValider}>
            <IconeAValider /> Rétroaction à valider
          </span>
        )}
      </div>
      {(execution || date) && (
        <p className={styles.note}>
          {execution && <>Exécution : {execution}. </>}
          {date && <>Dernière correction : {date}.</>}
        </p>
      )}
      {cellule.statut === "remis" && !doc?.codeEtudiant && (
        <p className={styles.note}>Sans consentement à la rétroaction par IAG : remis, sans vérification ni code conservé.</p>
      )}
      {retroaction && (
        <button
          type="button"
          className={clsx("button button--sm", retroaction === "non-publiee" ? "button--secondary" : "button--primary", styles.boutonFenetre)}
          onClick={() => history.push(withBaseUrl("/mon-espace/remarques-a-valider"), { uid: etudiant.uid, exercice: exo.id })}
        >
          {BOUTON_RETROACTION[retroaction]}
        </button>
      )}
      {/* Avec une rétroaction, le statut et les notions se modifient dans l'écran de validation (bouton précédent). */}
      {modifier && !retroaction && (
        <button type="button" className={clsx("button button--sm button--secondary", styles.boutonFenetre)} onClick={modifier}>
          Modifier le statut et les notions
        </button>
      )}
      {doc?.codeEtudiant && (
        <button type="button" className={clsx("button button--sm button--secondary", styles.boutonFenetre)} onClick={ouvrirCode}>
          {doc.solutionPossible ? "Voir son code et la solution possible" : "Voir son code"}
        </button>
      )}
      {doc?.corrige && (
        <button type="button" className={clsx("button button--sm button--secondary", styles.boutonFenetre)} onClick={relancer}>
          ↻ Relancer la correction de cet exercice
        </button>
      )}
    </FenetreAncree>
  );
}

function DetailRencontre({
  etudiants,
  catalogue,
  rencontre,
  recherche,
  ordre,
  ouvrirRelance,
  exclureTests,
}: {
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  rencontre: number;
  recherche: string;
  ordre: Ordre<Tri>;
  ouvrirRelance: (choix: Partial<ChoixRelance>) => void;
  exclureTests: boolean;
}): JSX.Element {
  const { exercices, lignes: toutes } = useMemo(() => matriceRencontre(catalogue, etudiants, rencontre, ordre.tri), [catalogue, etudiants, rencontre, ordre.tri]);
  // La recherche ne change pas les pourcentages : ce sont ceux du groupe.
  const pourcents = useMemo(
    () => pourcentsParExercice(exclureTests ? toutes.filter((l) => !estCompteTest(l.etudiant)) : toutes, exercices.length),
    [toutes, exercices.length, exclureTests],
  );
  const lignes = useMemo(() => enOrdre(toutes.filter((l) => correspond(l.etudiant, recherche)), ordre), [toutes, recherche, ordre.inverse]);
  // Par identifiants : une ligne peut changer de place (tri par résultats, données en temps réel) pendant que la fenêtre est ouverte.
  const [ouverte, setOuverte] = useState<{ identifiant: string; exercice: string; ancre: DOMRect } | null>(null);
  const [comparaison, setComparaison] = useState<{ etudiant: EtudiantSuivi; exo: ExerciceCatalogue; doc: ExerciceDoc } | null>(null);
  // Écran 26 : par identifiants, pour que le panneau suive les données en temps réel.
  const [modifie, setModifie] = useState<{ identifiant: string; exercice: string } | null>(null);
  // Préparation à la maison : questionnaire et traces de la rencontre.
  const prep = usePreparation(etudiants, rencontre);
  // Trop de colonnes pour la largeur : les noms des exercices sont penchés, et les colonnes plus étroites.
  const zoneTableau = useRef<HTMLDivElement>(null);
  const serre = useTableauSerre(zoneTableau, `${prep.travaux.length}/${lignes.length > 0}`);
  const [travailOuvert, setTravailOuvert] = useState<{ identifiant: string; travail: string; ancre: DOMRect } | null>(null);
  const fermerTravail = useCallback(() => setTravailOuvert(null), []);
  // Réponses ou trace ouvertes en grand, par identifiants comme les autres fenêtres.
  const [consulte, setConsulte] = useState<{ identifiant: string; travail: string } | null>(null);
  const fermerConsulte = useCallback(() => setConsulte(null), []);
  const comptabilises = useMemo(() => (exclureTests ? toutes.filter((l) => !estCompteTest(l.etudiant)) : toutes).map((l) => l.etudiant), [toutes, exclureTests]);
  const presents = useMemo(() => new Set(lignes.flatMap((l) => l.cellules.map((c) => c.statut))), [lignes]);
  const aValider = lignes.some((l) => l.cellules.some((c) => c.enAttente));
  const nouvelles = lignes.some((l) => l.cellules.some((c) => c.nouvelleVersion));
  const fermer = useMemo(() => () => setOuverte(null), []);

  if (exercices.length === 0) return <p className={styles.note}>Aucun exercice de programmation dans cette rencontre.</p>;

  const ligneOuverte = ouverte ? lignes.find((l) => l.etudiant.identifiant === ouverte.identifiant) : undefined;
  const colonneOuverte = ouverte ? exercices.findIndex((e) => e.id === ouverte.exercice) : -1;
  const cellule = ligneOuverte?.cellules[colonneOuverte];
  const etudiantTravail = travailOuvert ? lignes.find((l) => l.etudiant.identifiant === travailOuvert.identifiant)?.etudiant : undefined;
  const travail = travailOuvert ? prep.travaux.find((t) => t.cle === travailOuvert.travail) : undefined;
  const lectureTravail = etudiantTravail && travail ? prep.lecture(etudiantTravail, travail) : null;
  // Dans `toutes` : la fenêtre reste ouverte même si la recherche change.
  const etudiantConsulte = consulte ? toutes.find((l) => l.etudiant.identifiant === consulte.identifiant)?.etudiant : undefined;
  const travailConsulte = consulte ? prep.travaux.find((t) => t.cle === consulte.travail) : undefined;
  const lectureConsulte = etudiantConsulte && travailConsulte ? prep.lecture(etudiantConsulte, travailConsulte) : null;
  const commences = lignes.some((l) => prep.travaux.some((t) => {
    const r = prep.lecture(l.etudiant, t);
    return estLue(r) && r.etat === "commence";
  }));
  const etudiantModifie = modifie ? lignes.find((l) => l.etudiant.identifiant === modifie.identifiant)?.etudiant : undefined;
  const exoModifie = modifie ? exercices.find((e) => e.id === modifie.exercice) : undefined;
  const docModifie = exoModifie && etudiantModifie?.exercices.get(exoModifie.id);
  return (
    <>
      <TitreTableau
        titre={[`R${rencontre}`, TITRES[rencontre]].filter(Boolean).join(" · ")}
        detail={[...prep.resume, `${exercices.length} exercice${exercices.length > 1 ? "s" : ""}`].join(" · ")}
        legende={lignes.length > 0 && <LegendeIcones presents={presents} aValider={aValider} nouvelles={nouvelles} commences={commences} />}
      />
      {prep.echec && (
        <p className={styles.alerteEvaluation} role="alert">
          Des auto-évaluations ou des traces n'ont pas pu être lues : les colonnes de la préparation peuvent être incomplètes.{" "}
          <button type="button" className={styles.lien} onClick={prep.reessayer}>
            Réessayer
          </button>
        </p>
      )}
      {lignes.length === 0 ? (
        <AucuneLigne recherche={recherche} />
      ) : (
        <div ref={zoneTableau} className={clsx(styles.tableauSuivi, serre && styles.tableauSerre)}>
          <table className={styles.matrice}>
            <caption className="sr-only">Statut de chaque activité de la rencontre {rencontre} par étudiant·e</caption>
            <thead>
              {prep.travaux.length > 0 && (
                <tr>
                  <td className={styles.bandeVide} />
                  <th scope="colgroup" colSpan={prep.travaux.length} className={clsx(styles.bande, styles.bandeMaison)}>
                    À faire à la maison
                  </th>
                  <th scope="colgroup" colSpan={exercices.length + 1} className={styles.bande}>
                    À faire en classe
                  </th>
                </tr>
              )}
              <tr>
                <EnTeteTri ordre={ordre} par="nom">Étudiant·e</EnTeteTri>
                {prep.travaux.map((x) => (
                  <th scope="col" key={x.cle} title={x.titre} className={clsx(styles.colExercice, styles.colPreparation)}>
                    <span className={styles.nomColonne}>{x.titre}</span>
                  </th>
                ))}
                <EnTeteTri ordre={ordre} par="parfaits" className={styles.colRencontre}>Total</EnTeteTri>
                {exercices.map((e) => (
                  <th scope="col" key={e.id} title={e.titre} className={styles.colExercice}>
                    <span className={styles.nomColonne}>
                      <span>{nomCourtExercice(e.id)}</span>
                    </span>
                    <button
                      type="button"
                      className={styles.boutonRelanceColonne}
                      onClick={() => ouvrirRelance({ rencontre, exercice: e.id })}
                      aria-label={`Relancer la correction de ${e.id}`}
                      title={`Relancer la correction de ${e.id}`}
                    >
                      ↻
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ etudiant, cellules, comptes }) => (
                <tr key={etudiant.identifiant}>
                  <th scope="row">
                    <NomEtudiant e={etudiant} details={[enErreur(comptes.erreur), !etudiant.uid && "jamais connecté·e"]} />
                  </th>
                  {prep.travaux.map((x) => {
                    const ouvert = travailOuvert?.identifiant === etudiant.identifiant && travailOuvert.travail === x.cle;
                    return (
                      <td key={x.cle} className={clsx(styles.celluleStatut, styles.cellulePreparation)}>
                        <CelluleTravail
                          etudiant={etudiant}
                          travail={x}
                          lecture={prep.lecture(etudiant, x)}
                          ouvert={ouvert}
                          ouvrir={(ancre) => setTravailOuvert(ouvert ? null : { identifiant: etudiant.identifiant, travail: x.cle, ancre })}
                        />
                      </td>
                    );
                  })}
                  <td className={styles.celluleRencontre}>
                    <BarreProgression comptes={comptes} fine iag={iagEtudiant(etudiant)} />
                    <span className={styles.ratio}>
                      <strong>{comptes.parfait}</strong>/{comptes.total}
                    </span>
                  </td>
                  {cellules.map((c, j) => (
                    <td key={exercices[j].id} className={styles.celluleStatut}>
                      <button
                        type="button"
                        className={styles.boutonCellule}
                        aria-haspopup="dialog"
                        aria-expanded={ligneOuverte?.etudiant === etudiant && colonneOuverte === j}
                        onClick={(ev) => {
                          const ancre = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                          setOuverte(ligneOuverte?.etudiant === etudiant && colonneOuverte === j ? null : { identifiant: etudiant.identifiant, exercice: exercices[j].id, ancre });
                        }}
                      >
                        <IconeStatut statut={c.statut} />
                        {c.nouvelleVersion && <IconeNouvelleVersion />}
                        {c.enAttente && <IconeAValider />}
                        <span className="sr-only">
                          {libelleSuivi(etudiant)}, {exercices[j].titre} : {LIBELLES[c.statut]}
                          {c.nouvelleVersion ? ", nouvelle version en correction" : ""}
                          {c.enAttente ? ", rétroaction à valider" : ""}
                        </span>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{prep.travaux.length > 0 ? "Groupe" : "% parfaits (groupe)"}</th>
                {prep.travaux.map((x) => (
                  <td key={x.cle} className={clsx(styles.celluleStatut, styles.cellulePreparation)}>
                    <PiedTravail pourcent={faitsPourcent(comptabilises.map((e) => prep.lecture(e, x)))} />
                  </td>
                ))}
                <td />
                {pourcents.map((p, j) => (
                  <td key={exercices[j].id} className={clsx(styles.celluleStatut, p < SEUIL_A_REVOIR && styles.aRevoir)}>
                    {p} %{p < SEUIL_A_REVOIR ? <span className={styles.aRevoirMention}>à revoir</span> : prep.travaux.length > 0 && <span className={styles.aRevoirMention}>parfaits</span>}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {travailOuvert && etudiantTravail && travail && estLue(lectureTravail) && (
        <FenetreTravail etudiant={etudiantTravail} rencontre={rencontre} travail={travail} resultat={lectureTravail} ancre={travailOuvert.ancre} fermer={fermerTravail} consulter={() => {
          setConsulte({ identifiant: travailOuvert.identifiant, travail: travailOuvert.travail });
          setTravailOuvert(null);
        }} />
      )}
      {etudiantConsulte && travailConsulte && estLue(lectureConsulte) && (
        <FenetreReponses
          etudiant={etudiantConsulte}
          rencontre={rencontre}
          travail={travailConsulte}
          resultat={lectureConsulte}
          donnees={prep.donnees(etudiantConsulte, travailConsulte)}
          fermer={fermerConsulte}
        />
      )}
      {ouverte && ligneOuverte && cellule && (
        <FenetreCellule
          etudiant={ligneOuverte.etudiant}
          exo={exercices[colonneOuverte]}
          cellule={cellule}
          ancre={ouverte.ancre}
          fermer={fermer}
          ouvrirCode={() => {
            if (cellule.doc) setComparaison({ etudiant: ligneOuverte.etudiant, exo: exercices[colonneOuverte], doc: cellule.doc });
            setOuverte(null);
          }}
          modifier={
            ligneOuverte.etudiant.uid && peutModifierEvaluation(ligneOuverte.etudiant, cellule.doc)
              ? () => {
                  setModifie({ identifiant: ligneOuverte.etudiant.identifiant, exercice: exercices[colonneOuverte].id });
                  setOuverte(null);
                }
              : undefined
          }
          relancer={() => {
            const e = ligneOuverte.etudiant;
            setOuverte(null);
            if (e.uid && e.groupe) ouvrirRelance({ groupe: e.groupe, uid: e.uid, rencontre, exercice: exercices[colonneOuverte].id });
          }}
        />
      )}
      {etudiantModifie?.uid && exoModifie && docModifie && (
        <PanneauEvaluation
          key={`${etudiantModifie.uid}/${exoModifie.id}`}
          uid={etudiantModifie.uid}
          etudiant={etudiantModifie}
          exo={exoModifie}
          doc={docModifie}
          fermer={() => setModifie(null)}
          ouvrirCode={
            docModifie.codeEtudiant
              ? () => {
                  setModifie(null);
                  setComparaison({ etudiant: etudiantModifie, exo: exoModifie, doc: docModifie });
                }
              : undefined
          }
        />
      )}
      {comparaison && (
        <Comparaison
          exo={comparaison.exo}
          doc={comparaison.doc}
          notions={lectureNotions(comparaison.exo, comparaison.doc)}
          iag={iagEtudiant(comparaison.etudiant)}
          enseignant={{ nom: libelleSuivi(comparaison.etudiant) }}
          onClose={() => setComparaison(null)}
        />
      )}
      {lignes.length > 0 && (
        <p className={styles.note}>
          {prep.travaux.length > 0 && (
            <>
              À la maison : résultat de la dernière tentative complète. Ces activités ne comptent pas dans le total. Une case
              ouvre les détails.{" "}
            </>
          )}
          « à revoir » : moins de {SEUIL_A_REVOIR} % du groupe a réussi l'exercice (statut « Parfait »).
        </p>
      )}
    </>
  );
}

// ── Page ──

/**
 * Écrans 8 (sommaire d'un groupe) et 9 (détail d'une rencontre) : /mon-espace/suivi-exercices?groupe=…[&rencontre=N|session].
 * Réservée aux enseignant·es; firestore.rules limite aussi la lecture aux enseignants du groupe de chaque étudiant.
 * Les données viennent de suiviDonnees.ts : cache local, puis seulement le delta des changements.
 */
export default function SuiviGroupe(): JSX.Element {
  const { statut, role, groupes, uid, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");

  useEffect(() => demarrer(), [demarrer]);
  // Groupes assignés aujourd'hui (écran 18) : vus sans se déconnecter.
  useEffect(() => {
    if (statut === "connecte") rafraichirAutorisation();
  }, [statut, rafraichirAutorisation]);

  if (horsLigne) return <p className={styles.note}>Le suivi n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid) return <p className={clsx(styles.note, styles.pageSuivi)}>Chargement…</p>;
  if (role !== "enseignant") return <p className={clsx(styles.note, styles.pageSuivi)}>Cette page est réservée aux enseignant·es.</p>;
  if (!groupes?.length) {
    return (
      <div className={clsx(styles.carte, styles.pageSuivi)}>
        <h1>Suivi des activités</h1>
        <p className={styles.note}>Aucun groupe n'est associé à ton autorisation.</p>
      </div>
    );
  }
  return <PageSuivi prof={uid} groupes={groupes} />;
}

function PageSuivi({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const rencontres = useMemo(() => rencontresDe(catalogue), [catalogue]);
  const { etats, toutRecharger, reessayer } = useSuivi(prof, groupes);
  const [relance, setRelance] = useState<ChoixRelance | null>(null);
  const [exclureTests, setExclureTests] = useExclureTests();

  const [recherche, setRecherche] = useRecherche();
  const ordre = useOrdre<Tri>("nom");
  const { groupe: choix, groupeChoisi, rencontre, choisirGroupe, choisirRencontre } = useChoix("suivi-exercices", groupes, rencontres);
  const groupesChoisis = choix === TOUS ? groupes : [choix];

  const etudiants = useMemo(() => etudiantsDe(etats, groupesChoisis), [etats, groupesChoisis.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const nbTests = etudiants.filter(estCompteTest).length;
  const pret = groupesChoisis.every((g) => etats[g]?.pret);
  // Progression de chaque groupe, pour la rencontre choisie ou toute la session.
  const progressions = useMemo(() => {
    const choisis = rencontre === SESSION ? catalogue : exercicesDeRencontre(catalogue, rencontre);
    const comptes = (gs: string[]) =>
      gs.every((g) => etats[g]?.pret) ? comptesEtudiants(choisis, gs.flatMap((g) => etats[g].etudiants).filter((e) => !exclureTests || !estCompteTest(e))) : null;
    return new Map([[TOUS, comptes(groupes)], ...groupes.map((g) => [g, comptes([g])] as const)]);
  }, [etats, groupes, catalogue, rencontre, exclureTests]);
  const titreGroupe = choix === TOUS ? "Tous mes groupes" : `Groupe ${choix}`;

  // Une erreur n'efface plus le contenu : BandeauSynchro l'explique au-dessus des données gardées.
  const etat = !pret ? (
    <p className={styles.note} aria-live="polite">
      Chargement de {titreGroupe.toLowerCase()}… (la première visite sur ce poste lit tout une fois; les suivantes, seulement les changements)
    </p>
  ) : null;

  /** Écrans 15 et 16 : la fenêtre part du groupe affiché; un choix plus précis (rencontre, exercice, étudiant) la complète. */
  const ouvrirRelance = (c: Partial<ChoixRelance>) =>
    setRelance({ groupe: choix === TOUS ? "tous" : choix, rencontre: null, exercice: null, uid: null, ...c });

  return (
    <div className={clsx(styles.carte, styles.pageSuivi, styles.pageLarge)}>
      <EntetePage titre="Suivi des activités" nb={etudiants.length} etats={etats} groupes={groupesChoisis} toutRecharger={toutRecharger}>
        <button type="button" className="button button--sm button--secondary" onClick={() => ouvrirRelance({ rencontre: rencontre === SESSION ? null : rencontre })}>
          ↻ Relancer la correction…
        </button>
      </EntetePage>
      <ChoixGroupeProgression
        groupes={groupes}
        valeur={choix}
        choisir={choisirGroupe}
        comptes={(g) => progressions.get(g) ?? null}
        periode={rencontre === SESSION ? "toute la session" : `la rencontre ${rencontre}`}
      />
      <ChoixRencontre rencontres={rencontres} valeur={rencontre} choisir={choisirRencontre} />
      <Outils recherche={recherche} chercher={setRecherche}>
        <OptionsTests nb={nbTests} exclure={exclureTests} changer={setExclureTests} />
      </Outils>
      <BandeauSynchro etats={etats} groupes={groupesChoisis} reessayer={reessayer} />
      {etat ??
        (rencontre === SESSION ? (
          <Sommaire etudiants={etudiants} catalogue={catalogue} titreGroupe={titreGroupe} groupeParam={groupeChoisi ? choix : undefined} recherche={recherche} ordre={ordre} />
        ) : (
          <DetailRencontre
            key={rencontre}
            etudiants={etudiants}
            catalogue={catalogue}
            rencontre={rencontre}
            recherche={recherche}
            ordre={ordre}
            ouvrirRelance={ouvrirRelance}
            exclureTests={exclureTests}
          />
        ))}
      {relance && <FenetreRelance prof={prof} groupes={groupes} initial={relance} fermer={() => setRelance(null)} />}
    </div>
  );
}
