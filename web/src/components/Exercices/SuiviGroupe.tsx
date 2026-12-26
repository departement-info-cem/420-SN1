import React, { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl, { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import { Redirect, useHistory, useLocation } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useCompte } from "../Compte/CompteContext";
import styles from "./Exercices.module.css";
import { BarreProgression } from "./BarreProgression";
import Comparaison from "./Comparaison";
import PanneauEvaluation from "./PanneauEvaluation";
import FenetreRelance, { type ChoixRelance } from "./FenetreRelance";
import { dateLisible, estRevise, LIBELLES, libelleExecution, lectureNotions, pourcentParfaits, rencontresDe, exercicesDeRencontre } from "./calculs";
import {
  comptesEtudiants,
  correspond,
  depotCourt,
  urlDepot,
  estCompteTest,
  iagEtudiant,
  estChiffre,
  libelleSuivi,
  reperesAvecGroupe,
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
import Chiffre from "../Identites/Chiffre";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import type { ExerciceCatalogue, ExerciceDoc, Statut } from "./types";

/** Valeur du paramètre « groupe » pour la carte « Tous mes groupes ». */
export const TOUS = "tous";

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

/** Badge jaune « Test » d'un compte de test (faux étudiant). */
export function BadgeTest({ e }: { e: EtudiantSuivi }): JSX.Element | null {
  return estCompteTest(e) ? <span className={styles.badgeTest}>Test</span> : null;
}

function lien(groupe: string, rencontre?: number): string {
  return `/mon-espace/suivi-exercices?groupe=${encodeURIComponent(groupe)}${rencontre ? `&rencontre=${rencontre}` : ""}`;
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

export function IconeStatut({ statut, taille = 16 }: { statut: Statut; taille?: number }): JSX.Element {
  const commun = { width: taille, height: taille, viewBox: "0 0 16 16", "aria-hidden": true, className: styles.iconeStatut } as const;
  switch (statut) {
    case "parfait":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="7" fill="var(--ex-parfait)" />
          <path d="M4.6 8.3l2.2 2.2 4.6-4.8" fill="none" stroke="var(--ex-fond)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "a-ameliorer":
      return (
        <svg {...commun}>
          <path d="M8 1.3l7.2 13H.8z" fill="var(--ex-revoir-icone)" strokeLinejoin="round" />
          <path d="M8 5.8v4M8 11.7v.3" stroke="#1b1b1d" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "erreur":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="7" fill="var(--ex-erreur)" />
          <path d="M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2" stroke="var(--ex-fond)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "en-correction":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke="var(--ex-correction)" strokeWidth="1.6" />
          <path d="M8 4.6V8l2.3 1.6" fill="none" stroke="var(--ex-correction)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "remis":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="7" fill="var(--ex-remis)" />
          <path d="M8 11.5V5M5.3 7.6L8 4.9l2.7 2.7" fill="none" stroke="var(--ex-fond)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="6.2" fill="none" stroke="var(--ex-neutre)" strokeWidth="1.5" strokeDasharray="2.6 2.2" />
        </svg>
      );
  }
}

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
function LegendeIcones({ presents, aValider, nouvelles = false }: { presents: Set<Statut>; aValider: boolean; nouvelles?: boolean }): JSX.Element {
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
  const etudiants = groupes.flatMap((g) => etats[g]?.etudiants ?? []);
  return groupes.length > 1 ? reperesAvecGroupe(etudiants) : etudiants;
}

// ── Écran 8 : sommaire d'un groupe ──

function CarteGroupe({
  titre,
  etudiants,
  catalogue,
  choisi,
  vers,
  chargement,
}: {
  titre: string;
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  choisi: boolean;
  vers: string;
  chargement: boolean;
}): JSX.Element {
  const comptes = useMemo(() => comptesEtudiants(catalogue, etudiants), [catalogue, etudiants]);
  const pct = pourcentParfaits(comptes);
  return (
    <Link
      to={vers}
      className={clsx(styles.carteGroupe, choisi && styles.carteGroupeChoisie)}
      aria-current={choisi ? "page" : undefined}
      aria-label={`${titre}, ${chargement ? "chargement" : `${pct} % parfaits`}`}
    >
      <span className={styles.carteGroupeTitre}>{titre}</span>
      <BarreProgression comptes={comptes} fine />
      <span className={styles.carteGroupePct}>{chargement ? "…" : <><strong>{pct} %</strong> parfaits</>}</span>
    </Link>
  );
}

function Sommaire({
  etudiants,
  catalogue,
  titreGroupe,
  groupeParam,
}: {
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  titreGroupe: string;
  groupeParam: string;
}): JSX.Element {
  const [recherche, setRecherche] = useState("");
  const [tri, setTri] = useState<Tri>("nom");
  const rencontres = useMemo(() => rencontresDe(catalogue), [catalogue]);
  const nbParRencontre = useMemo(() => Object.fromEntries(rencontres.map((r) => [r, exercicesDeRencontre(catalogue, r).length])), [catalogue, rencontres]);
  const lignes = useMemo(() => lignesGroupe(catalogue, etudiants.filter((e) => correspond(e, recherche)), tri), [catalogue, etudiants, recherche, tri]);
  const presents = useMemo(() => {
    const p = new Set<Statut>();
    for (const l of lignes) for (const s of ["en-correction", "remis"] as Statut[]) if (l.global[s] > 0) p.add(s);
    return p;
  }, [lignes]);

  return (
    <>
      <div className={styles.outilsSuivi}>
        <input
          type="search"
          className={styles.rechercheSuivi}
          placeholder="Surnom, numéro ou dépôt GitHub"
          aria-label="Rechercher un·e étudiant·e (surnom, numéro ou dépôt GitHub)"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <label className={styles.triSuivi}>
          <span className="sr-only">Trier par</span>
          <select value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
            <option value="nom">Trier par : nom</option>
            <option value="parfaits">Trier par : % parfaits (croissant)</option>
            <option value="erreurs">Trier par : erreurs (décroissant)</option>
          </select>
        </label>
        <span className={styles.espace} />
        <LegendeIcones presents={presents} aValider={false} />
      </div>

      <h2 className={styles.titreTableau}>
        {titreGroupe}
        <span className={styles.soustitreTableau}>
          {" "}
          · {etudiants.length} étudiant·es · clique sur une rencontre pour voir le détail par exercice
        </span>
      </h2>

      {lignes.length === 0 ? (
        <p className={styles.note}>{etudiants.length === 0 ? "Aucun·e étudiant·e n'est inscrit·e à ce groupe." : "Aucun·e étudiant·e ne correspond à la recherche."}</p>
      ) : (
        <div className={styles.tableauSuivi}>
          <table>
            <caption className="sr-only">Exercices parfaits par étudiant·e et par rencontre, {titreGroupe}</caption>
            <thead>
              <tr>
                <th scope="col" aria-sort={tri === "nom" ? "ascending" : undefined}>Étudiant·e</th>
                <th scope="col">Dépôt</th>
                {rencontres.map((r) => (
                  <th scope="col" key={r} className={styles.colRencontre}>
                    <Link to={lien(groupeParam, r)} aria-label={`Rencontre ${r} : détail par exercice`}>R{r}</Link>
                    <span className={styles.nbExercices}>{nbParRencontre[r]} ex.</span>
                  </th>
                ))}
                <th scope="col" className={styles.colRencontre}>Total</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ etudiant, global, parRencontre }) => (
                <tr key={etudiant.identifiant}>
                  <th scope="row">
                    <span className={styles.nomEtudiant}>
                      {estChiffre(etudiant) ? <Chiffre /> : libelleSuivi(etudiant)}
                      <BadgeTest e={etudiant} />
                      {global.erreur > 0 && (
                        <span className={styles.compteErreurs} title={`${global.erreur} exercice${global.erreur > 1 ? "s" : ""} en erreur`}>
                          <IconeStatut statut="erreur" taille={12} />
                          <span className="sr-only">en erreur : </span>
                          {global.erreur}
                        </span>
                      )}
                    </span>
                    <span className={styles.depotEtudiant}>
                      {[
                        estChiffre(etudiant) && libelleSuivi(etudiant),
                        !etudiant.uid ? "jamais connecté·e" : !etudiant.depot && !etudiant.depotChiffre && !etudiant.exercices.size && "aucun exercice remis",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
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
      <p className={styles.note}>
        Chaque case : exercices « Parfait » sur le nombre d'exercices de la rencontre. Un statut n'est compté que si l'étudiant·e a accepté la
        rétroaction par IAG; sans consentement, ses exercices sont seulement « Remis », sans vérification.
      </p>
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
  const boite = useRef<HTMLDivElement>(null);
  const history = useHistory();
  const { withBaseUrl } = useBaseUrlUtils();
  useEffect(() => {
    boite.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    const clic = (e: MouseEvent) => !boite.current?.contains(e.target as Node) && fermer();
    // Position fixe (sous la case) : la fenêtre se ferme si la page ou le tableau défile.
    const defilement = (e: Event) => !boite.current?.contains(e.target as Node) && fermer();
    document.addEventListener("keydown", touche);
    document.addEventListener("mousedown", clic);
    window.addEventListener("scroll", defilement, true);
    return () => {
      document.removeEventListener("keydown", touche);
      document.removeEventListener("mousedown", clic);
      window.removeEventListener("scroll", defilement, true);
    };
  }, [fermer]);
  const doc = cellule.doc;
  const execution = libelleExecution(doc);
  const date = dateLisible(doc?.retroactionLe ?? 0);
  const largeur = 300;
  const gauche = Math.max(8, Math.min(ancre.left + ancre.width / 2 - largeur / 2, window.innerWidth - largeur - 8));
  return (
    <div
      ref={boite}
      className={styles.fenetreCellule}
      role="dialog"
      aria-label={`${libelleSuivi(etudiant)}, ${exo.titre}`}
      tabIndex={-1}
      style={{ top: Math.min(ancre.bottom + 6, window.innerHeight - 220), left: gauche, width: largeur }}
    >
      <div className={styles.fenetreCelluleNom}>{libelleSuivi(etudiant)}</div>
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
      {cellule.enAttente && etudiant.uid && (
        <button
          type="button"
          className={clsx("button button--sm button--primary", styles.boutonFenetre)}
          onClick={() => history.push(withBaseUrl("/mon-espace/remarques-a-valider"), { uid: etudiant.uid, exercice: exo.id })}
        >
          Valider la rétroaction
        </button>
      )}
      {modifier && (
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
    </div>
  );
}

function DetailRencontre({
  etudiants,
  catalogue,
  rencontre,
  ouvrirRelance,
  exclureTests,
}: {
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  rencontre: number;
  ouvrirRelance: (choix: Partial<ChoixRelance>) => void;
  exclureTests: boolean;
}): JSX.Element {
  const { exercices, lignes } = useMemo(() => matriceRencontre(catalogue, etudiants, rencontre), [catalogue, etudiants, rencontre]);
  const pourcents = useMemo(
    () => pourcentsParExercice(exclureTests ? lignes.filter((l) => !estCompteTest(l.etudiant)) : lignes, exercices.length),
    [lignes, exercices.length, exclureTests],
  );
  const [ouverte, setOuverte] = useState<{ ligne: number; colonne: number; ancre: DOMRect } | null>(null);
  const [comparaison, setComparaison] = useState<{ etudiant: EtudiantSuivi; exo: ExerciceCatalogue; doc: ExerciceDoc } | null>(null);
  // Écran 26 : par identifiants, pour que le panneau suive les données en temps réel.
  const [modifie, setModifie] = useState<{ identifiant: string; exercice: string } | null>(null);
  const presents = useMemo(() => new Set(lignes.flatMap((l) => l.cellules.map((c) => c.statut))), [lignes]);
  const aValider = lignes.some((l) => l.cellules.some((c) => c.enAttente));
  const nouvelles = lignes.some((l) => l.cellules.some((c) => c.nouvelleVersion));
  const fermer = useMemo(() => () => setOuverte(null), []);

  if (exercices.length === 0) return <p className={styles.note}>Aucun exercice de programmation dans cette rencontre.</p>;

  const cellule = ouverte ? lignes[ouverte.ligne]?.cellules[ouverte.colonne] : undefined;
  const etudiantModifie = modifie ? lignes.find((l) => l.etudiant.identifiant === modifie.identifiant)?.etudiant : undefined;
  const exoModifie = modifie ? exercices.find((e) => e.id === modifie.exercice) : undefined;
  const docModifie = exoModifie && etudiantModifie?.exercices.get(exoModifie.id);
  return (
    <>
      <div className={styles.outilsSuivi}>
        <span className={styles.espace} />
        <LegendeIcones presents={presents} aValider={aValider} nouvelles={nouvelles} />
      </div>
      {lignes.length === 0 ? (
        <p className={styles.note}>Aucun·e étudiant·e n'est inscrit·e à ce groupe.</p>
      ) : (
        <div className={styles.tableauSuivi}>
          <table className={styles.matrice}>
            <caption className="sr-only">Statut de chaque exercice de la rencontre {rencontre} par étudiant·e</caption>
            <thead>
              <tr>
                <th scope="col">Étudiant·e</th>
                {exercices.map((e) => (
                  <th scope="col" key={e.id} title={e.titre} className={styles.colExercice}>
                    <span className={styles.nomColonne}>{nomCourtExercice(e.id)}</span>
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
                <th scope="col">Rencontre</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ etudiant, cellules, comptes }, i) => (
                <tr key={etudiant.identifiant}>
                  <th scope="row">
                    {estChiffre(etudiant) ? <Chiffre /> : libelleSuivi(etudiant)}
                    <BadgeTest e={etudiant} />
                    {estChiffre(etudiant) && <span className={styles.depotEtudiant}>{libelleSuivi(etudiant)}</span>}
                  </th>
                  {cellules.map((c, j) => (
                    <td key={exercices[j].id} className={styles.celluleStatut}>
                      <button
                        type="button"
                        className={styles.boutonCellule}
                        aria-haspopup="dialog"
                        aria-expanded={ouverte?.ligne === i && ouverte?.colonne === j}
                        onClick={(ev) => {
                          const ancre = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                          setOuverte(ouverte?.ligne === i && ouverte?.colonne === j ? null : { ligne: i, colonne: j, ancre });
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
                  <td className={styles.celluleTotal}>
                    <BarreProgression comptes={comptes} fine iag={iagEtudiant(etudiant)} />
                    <span className={styles.ratio}>
                      {comptes.parfait}/{comptes.total}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">% parfaits (groupe)</th>
                {pourcents.map((p, j) => (
                  <td key={exercices[j].id} className={clsx(styles.celluleStatut, p < SEUIL_A_REVOIR && styles.aRevoir)}>
                    {p} %{p < SEUIL_A_REVOIR && <span className={styles.aRevoirMention}>à revoir</span>}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {ouverte && cellule && (
        <FenetreCellule
          etudiant={lignes[ouverte.ligne].etudiant}
          exo={exercices[ouverte.colonne]}
          cellule={cellule}
          ancre={ouverte.ancre}
          fermer={fermer}
          ouvrirCode={() => {
            if (cellule.doc) setComparaison({ etudiant: lignes[ouverte.ligne].etudiant, exo: exercices[ouverte.colonne], doc: cellule.doc });
            setOuverte(null);
          }}
          modifier={
            lignes[ouverte.ligne].etudiant.uid && peutModifierEvaluation(lignes[ouverte.ligne].etudiant, cellule.doc)
              ? () => {
                  setModifie({ identifiant: lignes[ouverte.ligne].etudiant.identifiant, exercice: exercices[ouverte.colonne].id });
                  setOuverte(null);
                }
              : undefined
          }
          relancer={() => {
            const e = lignes[ouverte.ligne].etudiant;
            setOuverte(null);
            if (e.uid && e.groupe) ouvrirRelance({ groupe: e.groupe, uid: e.uid, rencontre, exercice: exercices[ouverte.colonne].id });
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
      <p className={styles.note}>
        Clique sur une case pour le détail. « à revoir » : moins de {SEUIL_A_REVOIR} % du groupe a réussi l'exercice (statut « Parfait »).
      </p>
    </>
  );
}

// ── Page ──

/**
 * Écrans 8 (sommaire d'un groupe) et 9 (détail d'une rencontre) : /mon-espace/suivi-exercices?groupe=…[&rencontre=N].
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
        <h1>Suivi des exercices</h1>
        <p className={styles.note}>Aucun groupe n'est associé à ton autorisation.</p>
      </div>
    );
  }
  return <PageSuivi prof={uid} groupes={groupes} />;
}

function PageSuivi({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const { search } = useLocation();
  const history = useHistory();
  // history.push n'ajoute pas le préfixe du site (/420-SN1/), contrairement à <Link> : on l'ajoute nous-mêmes.
  const { withBaseUrl } = useBaseUrlUtils();
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const rencontres = useMemo(() => rencontresDe(catalogue), [catalogue]);
  const { etats, toutRecharger, reessayer } = useSuivi(prof, groupes);
  const [relance, setRelance] = useState<ChoixRelance | null>(null);
  const [exclureTests, setExclureTests] = useExclureTests();
  const sansTests = (liste: EtudiantSuivi[]) => (exclureTests ? liste.filter((e) => !estCompteTest(e)) : liste);

  const params = new URLSearchParams(search);
  const demande = params.get("groupe");
  const choix = demande === TOUS && groupes.length > 1 ? TOUS : demande && groupes.includes(demande) ? demande : groupes[0];
  const groupesChoisis = choix === TOUS ? groupes : [choix];
  const n = Number(params.get("rencontre"));
  const rencontre = Number.isInteger(n) && rencontres.includes(n) ? n : null;

  const etudiants = useMemo(() => etudiantsDe(etats, groupesChoisis), [etats, groupesChoisis.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const nbTests = etudiants.filter(estCompteTest).length;
  const tousLesEtudiants = useMemo(() => etudiantsDe(etats, groupes), [etats, groupes]);
  const pret = groupesChoisis.every((g) => etats[g]?.pret);
  const synchro = Math.max(0, ...groupesChoisis.map((g) => etats[g]?.synchroLe ?? 0));
  const sansIndex = groupesChoisis.some((g) => etats[g]?.sansIndex);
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

  const entete = (
    <div className={styles.enteteSuivi}>
      <div>
        {rencontre === null ? (
          <h1>Suivi des exercices</h1>
        ) : (
          <>
            <nav aria-label="Fil d'Ariane" className={styles.filAriane}>
              <Link to={lien(choix)}>Suivi des exercices</Link> › <Link to={lien(choix)}>{titreGroupe}</Link> › Rencontre {rencontre}
            </nav>
            <h1>
              {titreGroupe} · Rencontre {rencontre}
              <span className={styles.soustitreTableau}> · {exercicesDeRencontre(catalogue, rencontre).length} exercices</span>
            </h1>
          </>
        )}
        {rencontre === null && <p className={styles.note}>Vois où en est chaque étudiant·e et repère les exercices à retravailler.</p>}
        <p className={styles.note}>
          {sansIndex ? "Mise à jour en temps réel indisponible" : "Mis à jour en temps réel"}
          {synchro > 0 && <> - Dernière synchronisation : {new Date(synchro).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}</>}
          {/* Sans temps réel seulement : c'est alors la seule façon de voir les nouvelles remises. */}
          {sansIndex && (
            <>
              {" "}
              <button type="button" className="button button--sm button--secondary" onClick={toutRecharger}>
                Recharger
              </button>
            </>
          )}
        </p>
      </div>
      <div className={styles.actionsSuivi}>
        {rencontre !== null && groupes.length > 1 && (
          <label>
            <span className="sr-only">Groupe</span>
            <select value={choix} onChange={(e) => history.push(withBaseUrl(lien(e.target.value, rencontre)))}>
              <option value={TOUS}>Tous mes groupes</option>
              {groupes.map((g) => (
                <option key={g} value={g}>
                  Groupe {g}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="button button--sm button--secondary"
          onClick={() => ouvrirRelance({ rencontre })}
        >
          ↻ {rencontre === null ? "Relancer la correction…" : `Relancer la rencontre ${rencontre}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className={clsx(styles.carte, styles.pageSuivi)}>
      {entete}

      {rencontre === null ? (
        <nav aria-label="Choisir un groupe" className={styles.cartesGroupes}>
          {groupes.length > 1 && (
            <CarteGroupe
              titre="Tous mes groupes"
              etudiants={sansTests(tousLesEtudiants)}
              catalogue={catalogue}
              choisi={choix === TOUS}
              vers={lien(TOUS)}
              chargement={!groupes.every((g) => etats[g]?.pret)}
            />
          )}
          {groupes.map((g) => (
            <CarteGroupe
              key={g}
              titre={g}
              etudiants={sansTests(etats[g]?.etudiants ?? [])}
              catalogue={catalogue}
              choisi={choix === g}
              vers={lien(g)}
              chargement={!etats[g]?.pret}
            />
          ))}
        </nav>
      ) : (
        <nav aria-label="Choisir une rencontre" className={styles.pastillesRencontres}>
          {rencontres.map((r) => (
            <Link key={r} to={lien(choix, r)} className={clsx(styles.pastilleRencontre, r === rencontre && styles.pastilleRencontreChoisie)} aria-current={r === rencontre ? "page" : undefined}>
              R{r}
            </Link>
          ))}
        </nav>
      )}

      {nbTests > 0 && (
        <div className={styles.ligneTests}>
          <label className={styles.bascule} title="Les comptes de test restent toujours affichés; ce réglage décide seulement s'ils comptent dans les pourcentages.">
            <input
              type="checkbox"
              role="switch"
              checked={!exclureTests}
              onChange={(e) => setExclureTests(!e.target.checked)}
            />
            <span className={styles.basculeRail} aria-hidden="true" />
            Compter {nbTests > 1 ? `les ${nbTests} comptes` : "le compte"} de test dans les %
          </label>
        </div>
      )}
      <BandeauSynchro etats={etats} groupes={groupesChoisis} reessayer={reessayer} />
      {etat ??
        (rencontre === null ? (
          <Sommaire etudiants={etudiants} catalogue={catalogue} titreGroupe={titreGroupe} groupeParam={choix} />
        ) : (
          <DetailRencontre etudiants={etudiants} catalogue={catalogue} rencontre={rencontre} ouvrirRelance={ouvrirRelance} exclureTests={exclureTests} />
        ))}
      {relance && <FenetreRelance prof={prof} groupes={groupes} initial={relance} fermer={() => setRelance(null)} />}
    </div>
  );
}
