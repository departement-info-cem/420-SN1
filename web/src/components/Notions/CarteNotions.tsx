import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import useBaseUrl, { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import { Redirect, useHistory, useLocation } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useCompte } from "../Compte/CompteContext";
import OngletsEnseignant from "../Enseignant/OngletsEnseignant";
import { telechargerXlsx } from "../Enseignant/xlsx";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import Comparaison from "../Exercices/Comparaison";
import PanneauEvaluation from "../Exercices/PanneauEvaluation";
import { BadgeTest, TOUS, useExclureTests } from "../Exercices/SuiviGroupe";
import { lectureNotions } from "../Exercices/calculs";
import { estCompteTest, iagEtudiant, libelleEtudiant, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue } from "../Exercices/types";
import { useSuivi } from "../Exercices/useSuivi";
import ex from "../Exercices/Exercices.module.css";
import { NOTIONS } from "../../data/notions";
import CommentCalcule from "./CommentCalcule";
import IconeCarte from "./IconeCarte";
import PanneauCase from "./PanneauCase";
import PanneauNotion from "./PanneauNotion";
import styles from "./Notions.module.css";
import { calculerCarte, colonnesDe, LIBELLES_CARTE, rencontreParDefaut, type EtatCarte, type Maitrises, type Sources, type TriCarte } from "./carte";
import { useQuestionnaires } from "./useQuestionnaires";

const RENCONTRES = Object.keys(NOTIONS)
  .map(Number)
  .sort((a, b) => a - b);
/** Valeur du paramètre « rencontre » pour toutes les rencontres. */
const SESSION = "session";
/** Sujets des rencontres (mêmes que les titres des questionnaires, src/data/validations). */
const TITRES: Record<number, string> = {
  1: "Variables, types et affichage",
  2: "Scripts, listes et f-strings",
  3: "Fonctions, portée, tuples et set",
  4: "Conditions, while et raise",
  5: "For, zip, dict et try/except",
  9: "Fichiers et graphiques",
  10: "NumPy et simulation",
  11: "Pandas",
};
/** Colonnes affichées avant « Toutes les notions ». */
const APERCU = 12;

const court = (r: number): string => `R${String(r).padStart(2, "0")}`;

type Ouvert =
  | { type: "case"; identifiant: string; notion: string }
  | { type: "notion"; notion: string }
  /** Ouverts depuis une case : les fermer y ramène. */
  | { type: "code" | "modifier"; identifiant: string; notion: string; exercice: string };

/** La carte et ses panneaux; les données viennent de la page. */
export function VueCarte({
  etudiants,
  catalogue,
  maitrises,
  rencontres,
  titre,
  periode,
  exclureTests,
  sources,
  setSources,
  nomFichier,
}: {
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  maitrises: Maitrises;
  rencontres: number[];
  titre: string;
  periode: string;
  exclureTests: boolean;
  sources: Sources;
  setSources: (s: Sources) => void;
  nomFichier: string;
}): JSX.Element {
  const [tri, setTri] = useState<TriCarte>("difficulte");
  const [toutes, setToutes] = useState(false);
  const [ouvert, setOuvert] = useState<Ouvert | null>(null);

  const colonnesBase = useMemo(() => colonnesDe(NOTIONS, rencontres, catalogue, sources), [rencontres, catalogue, sources]);
  const { colonnes, lignes } = useMemo(
    () => calculerCarte(etudiants, colonnesBase, maitrises, sources, tri, libelleEtudiant, (e) => !exclureTests || !estCompteTest(e)),
    [etudiants, colonnesBase, maitrises, sources, tri, exclureTests],
  );
  const visibles = toutes ? colonnes : colonnes.slice(0, APERCU);

  const basculer = (s: keyof Sources) => {
    const suivant = { ...sources, [s]: !sources[s] };
    if (suivant.exercices || suivant.questionnaires) setSources(suivant); // au moins une source
  };
  const exporter = () =>
    telechargerXlsx(
      nomFichier,
      "Carte des notions",
      [
        ["Étudiant·e", "Groupe", "Notions à revoir", ...colonnes.map((c) => c.colonne.nom)],
        ...lignes.map((l) => [libelleEtudiant(l.etudiant), l.etudiant.groupe ?? "", String(l.aRevoir), ...l.cellules.map((c) => LIBELLES_CARTE[c.etat])]),
        ["Fragile ou à retravailler (%)", "", "", ...colonnes.map((c) => (c.pourcent === null ? "" : String(c.pourcent)))],
      ],
      [2, ...colonnes.map((_, i) => i + 3)],
    );

  // Retrouvés par identifiant à chaque rendu : les panneaux suivent les données en temps réel.
  const indice = ouvert ? colonnes.findIndex((c) => c.colonne.id === ouvert.notion) : -1;
  const calculee = colonnes[indice];
  const ligne = ouvert && ouvert.type !== "notion" ? lignes.find((l) => l.etudiant.identifiant === ouvert.identifiant) : undefined;
  const exo = ouvert && "exercice" in ouvert ? catalogue.find((e) => e.id === ouvert.exercice) : undefined;
  const doc = exo && ligne?.etudiant.exercices.get(exo.id);
  const revenir = () => ouvert && "exercice" in ouvert && setOuvert({ type: "case", identifiant: ouvert.identifiant, notion: ouvert.notion });

  return (
    <>
      <div className={styles.filtres}>
        <div role="group" aria-label="Sources" className={styles.groupeFiltre}>
          <span>Sources</span>
          {(["questionnaires", "exercices"] as const).map((s) => (
            <button key={s} type="button" className={clsx(ex.pastilleRencontre, styles.pastille, sources[s] && ex.pastilleRencontreChoisie)} aria-pressed={sources[s]} onClick={() => basculer(s)}>
              {s === "exercices" ? "Exercices" : "Questionnaires"}
            </button>
          ))}
        </div>
        <label className={clsx(ex.triSuivi, styles.groupeFiltre)}>
          <span>Tri</span>
          <select value={tri} onChange={(e) => setTri(e.target.value as TriCarte)}>
            <option value="difficulte">Plus de notions à revoir</option>
            <option value="nom">Nom</option>
          </select>
        </label>
        <span className={ex.espace} />
        <button type="button" className="button button--sm button--secondary" onClick={exporter} disabled={lignes.length === 0 || colonnes.length === 0}>
          Exporter (Excel)
        </button>
      </div>

      <div className={styles.enteteCarte}>
        <h2 className={ex.titreTableau}>{titre}</h2>
        {colonnes.length > APERCU && (
          <div role="group" aria-label="Notions affichées" className={styles.groupeFiltre}>
            {[false, true].map((v) => (
              <button key={String(v)} type="button" className={clsx(ex.pastilleRencontre, styles.pastille, toutes === v && ex.pastilleRencontreChoisie)} aria-pressed={toutes === v} onClick={() => setToutes(v)}>
                {v ? `Toutes les notions (${colonnes.length})` : `Les ${APERCU} plus difficiles`}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className={styles.consigne}>Clique sur une case pour voir la cause du statut, ou sur le nom d'une notion pour voir les exercices qui la travaillent.</p>

      {lignes.length === 0 || colonnes.length === 0 ? (
        <p className={ex.note}>{lignes.length === 0 ? "Aucun·e étudiant·e n'est inscrit·e à ce groupe." : "Aucune notion pour ces sources dans cette rencontre."}</p>
      ) : (
        <div className={clsx(ex.tableauSuivi, styles.tableau)} tabIndex={0} role="region" aria-label="Carte des notions">
          <table>
            <caption className="sr-only">Statut de chaque notion par étudiant·e, {titre}</caption>
            <thead>
              <tr>
                <th scope="col">Étudiant·e</th>
                {visibles.map(({ colonne }) => (
                  <th scope="col" key={colonne.id}>
                    <button type="button" className={styles.boutonNotion} aria-haspopup="dialog" onClick={() => setOuvert({ type: "notion", notion: colonne.id })}>
                      {colonne.nom}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.etudiant.identifiant}>
                  <th scope="row">
                    {libelleEtudiant(l.etudiant)}
                    <BadgeTest e={l.etudiant} />
                    <span className={ex.depotEtudiant}>{l.aRevoir === 0 ? "Aucune notion à revoir" : `${l.aRevoir} notion${l.aRevoir > 1 ? "s" : ""} à revoir`}</span>
                  </th>
                  {visibles.map(({ colonne }, i) => (
                    <td key={colonne.id} className={ex.celluleStatut}>
                      <button
                        type="button"
                        className={ex.boutonCellule}
                        aria-haspopup="dialog"
                        title={LIBELLES_CARTE[l.cellules[i].etat]}
                        onClick={() => setOuvert({ type: "case", identifiant: l.etudiant.identifiant, notion: colonne.id })}
                      >
                        <IconeCarte etat={l.cellules[i].etat} />
                        <span className="sr-only">
                          {libelleEtudiant(l.etudiant)}, {colonne.nom} : {LIBELLES_CARTE[l.cellules[i].etat]}
                        </span>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Fragile ou à retravailler</th>
                {visibles.map((c) => (
                  <td key={c.colonne.id} className={ex.celluleStatut}>
                    {c.pourcent === null ? <span aria-label="Aucun résultat">—</span> : `${c.pourcent} %`}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <ul className={ex.legendeIcones} aria-label="Légende">
        {(Object.keys(LIBELLES_CARTE) as EtatCarte[]).map((e) => (
          <li key={e}>
            <IconeCarte etat={e} taille={14} />
            {LIBELLES_CARTE[e]}
          </li>
        ))}
      </ul>
      <CommentCalcule />
      <p className={ex.note}>
        Les états sont calculés automatiquement à partir des réponses des étudiant·es. Ils servent à repérer qui accompagner, pas à évaluer. Les verdicts
        des exercices comptent seulement pour les étudiant·es qui acceptent la rétroaction par IA. Seuls les enseignant·es du groupe voient cette page.
      </p>

      {ouvert?.type === "case" && calculee && ligne && (
        <PanneauCase
          key={`${ouvert.identifiant}/${ouvert.notion}`}
          etudiant={ligne.etudiant}
          colonne={calculee.colonne}
          cellule={ligne.cellules[indice]}
          periode={periode}
          fermer={() => setOuvert(null)}
          voirCode={(e) => setOuvert({ ...ouvert, type: "code", exercice: e.id })}
          modifier={(e) => setOuvert({ ...ouvert, type: "modifier", exercice: e.id })}
        />
      )}
      {ouvert?.type === "notion" && calculee && (
        <PanneauNotion
          calculee={calculee}
          lignes={lignes.filter((l) => !exclureTests || !estCompteTest(l.etudiant)).map((l) => ({ etudiant: l.etudiant, cellule: l.cellules[indice] }))}
          periode={periode}
          avecExercices={sources.exercices}
          fermer={() => setOuvert(null)}
          ouvrirCase={(identifiant) => setOuvert({ type: "case", identifiant, notion: ouvert.notion })}
        />
      )}
      {ouvert?.type === "modifier" && ligne?.etudiant.uid && exo && doc && (
        <PanneauEvaluation
          uid={ligne.etudiant.uid}
          etudiant={ligne.etudiant}
          exo={exo}
          doc={doc}
          fermer={revenir}
          ouvrirCode={doc.codeEtudiant ? () => setOuvert({ ...ouvert, type: "code" }) : undefined}
        />
      )}
      {ouvert?.type === "code" && ligne && exo && doc && (
        <Comparaison
          exo={exo}
          doc={doc}
          notions={lectureNotions(exo, doc)}
          iag={iagEtudiant(ligne.etudiant)}
          enseignant={{ nom: libelleEtudiant(ligne.etudiant) }}
          onClose={revenir}
        />
      )}
    </>
  );
}

/**
 * Écran 23, carte des notions : /mon-espace/carte-notions?groupe=…&rencontre=N (ou « session »). Réservée aux
 * enseignant·es, limitée à leurs groupes (firestore.rules). Exercices : mêmes données que le suivi (temps réel);
 * questionnaires : lus à la demande; traces : à l'ouverture d'une case.
 */
export default function CarteNotions(): JSX.Element {
  const { statut, role, groupes, uid, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => {
    if (statut === "connecte") rafraichirAutorisation();
  }, [statut, rafraichirAutorisation]);

  if (horsLigne) return <p className={ex.note}>La carte des notions n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid) return <p className={clsx(ex.note, ex.pageSuivi)}>Chargement…</p>;
  if (role !== "enseignant") return <p className={clsx(ex.note, ex.pageSuivi)}>Cette page est réservée aux enseignant·es.</p>;
  if (!groupes?.length) {
    return (
      <div className={clsx(ex.carte, ex.pageSuivi)}>
        <h1>Carte des notions</h1>
        <p className={ex.note}>Aucun groupe n'est associé à ton autorisation.</p>
      </div>
    );
  }
  return <PageCarte prof={uid} groupes={groupes} />;
}

function PageCarte({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const { search } = useLocation();
  const history = useHistory();
  const { withBaseUrl } = useBaseUrlUtils();
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const { etats, reessayer } = useSuivi(prof, groupes);
  const [exclureTests, setExclureTests] = useExclureTests();
  const [sources, setSources] = useState<Sources>({ exercices: true, questionnaires: true });

  const params = new URLSearchParams(search);
  const demande = params.get("groupe");
  const choix = demande === TOUS && groupes.length > 1 ? TOUS : demande && groupes.includes(demande) ? demande : groupes[0];
  const cleGroupes = (choix === TOUS ? groupes : [choix]).join(",");
  const groupesChoisis = useMemo(() => cleGroupes.split(","), [cleGroupes]);
  const etudiants = useMemo(() => groupesChoisis.flatMap((g) => etats[g]?.etudiants ?? []), [etats, groupesChoisis]);
  const pret = groupesChoisis.every((g) => etats[g]?.pret);
  const nbTests = etudiants.filter(estCompteTest).length;

  const voulue = params.get("rencontre");
  const defaut = useMemo(() => rencontreParDefaut(etudiants, RENCONTRES), [etudiants]);
  const rencontre = voulue === SESSION ? SESSION : RENCONTRES.includes(Number(voulue)) ? Number(voulue) : defaut;
  const rencontres = useMemo(() => (rencontre === SESSION ? RENCONTRES : [rencontre as number]), [rencontre]);
  const { maitrises, chargement, echecs, actualiser } = useQuestionnaires(prof, etudiants, rencontres, pret && sources.questionnaires);

  const aller = (groupe: string, r: number | string) =>
    history.push(withBaseUrl(`/mon-espace/carte-notions?groupe=${encodeURIComponent(groupe)}&rencontre=${r}`));
  const periode = rencontre === SESSION ? "Toute la session" : court(rencontre as number);
  const titreGroupe = choix === TOUS ? "Tous mes groupes" : `Groupe ${choix}`;

  return (
    <div className={clsx(ex.carte, ex.pageSuivi)}>
      <OngletsEnseignant actif="notions" />
      <div className={ex.enteteSuivi}>
        <div>
          <h1>Carte des notions</h1>
          <p className={ex.note}>
            {titreGroupe} · {etudiants.length} étudiant·es. Exercices mis à jour en temps réel; questionnaires lus à l'ouverture.
          </p>
        </div>
        {sources.questionnaires && (
          <button type="button" className="button button--sm button--secondary" onClick={actualiser} disabled={chargement || !pret}>
            Actualiser les questionnaires
          </button>
        )}
      </div>

      {groupes.length > 1 && (
        <Pastilles
          nom="Groupe"
          choix={[...groupes.map((g) => ({ valeur: g, libelle: g })), { valeur: TOUS, libelle: "Tous mes groupes" }]}
          valeur={choix}
          choisir={(g) => aller(g, rencontre)}
        />
      )}
      <Pastilles
        nom="Rencontre"
        choix={[...RENCONTRES.map((r) => ({ valeur: String(r), libelle: court(r) })), { valeur: SESSION, libelle: "Toute la session" }]}
        valeur={String(rencontre)}
        choisir={(r) => aller(choix, r)}
      />

      {nbTests > 0 && (
        <div className={ex.ligneTests}>
          <label className={ex.bascule} title="Les comptes de test restent toujours affichés; ce réglage décide seulement s'ils comptent dans les pourcentages.">
            <input type="checkbox" role="switch" checked={!exclureTests} onChange={(e) => setExclureTests(!e.target.checked)} />
            <span className={ex.basculeRail} aria-hidden="true" />
            Compter {nbTests > 1 ? `les ${nbTests} comptes` : "le compte"} de test dans les %
          </label>
        </div>
      )}
      <BandeauSynchro etats={etats} groupes={groupesChoisis} reessayer={reessayer} />
      {echecs > 0 && (
        <p className={ex.alerteEvaluation} role="alert">
          {echecs} questionnaire{echecs > 1 ? "s" : ""} n'{echecs > 1 ? "ont" : "a"} pas pu être lu{echecs > 1 ? "s" : ""} : des statuts peuvent être incomplets. Utilise
          « Actualiser les questionnaires » pour réessayer.
        </p>
      )}
      {!pret || chargement ? (
        <p className={ex.note} aria-live="polite">
          {pret ? "Lecture des questionnaires…" : `Chargement de ${titreGroupe.toLowerCase()}…`}
        </p>
      ) : (
        <VueCarte
          etudiants={etudiants}
          catalogue={catalogue}
          maitrises={maitrises}
          rencontres={rencontres}
          titre={rencontre === SESSION ? periode : `${[periode, TITRES[rencontre as number]].filter(Boolean).join(" · ")}`}
          periode={periode}
          exclureTests={exclureTests}
          sources={sources}
          setSources={setSources}
          nomFichier={`carte-notions-${choix === TOUS ? "tous-mes-groupes" : choix}-${rencontre === SESSION ? "session" : periode}.xlsx`}
        />
      )}
    </div>
  );
}

function Pastilles({ nom, choix, valeur, choisir }: { nom: string; choix: { valeur: string; libelle: string }[]; valeur: string; choisir: (v: string) => void }): JSX.Element {
  return (
    <div role="group" aria-label={nom} className={clsx(styles.groupeFiltre, styles.rangeePastilles)}>
      <span>{nom}</span>
      {choix.map((c) => (
        <button key={c.valeur} type="button" className={clsx(ex.pastilleRencontre, styles.pastille, c.valeur === valeur && ex.pastilleRencontreChoisie)} aria-pressed={c.valeur === valeur} onClick={() => choisir(c.valeur)}>
          {c.libelle}
        </button>
      ))}
    </div>
  );
}
