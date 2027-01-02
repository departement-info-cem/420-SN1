import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useCompte } from "../Compte/CompteContext";
import { SESSION, TOUS } from "../MesGroupes/choix";
import EntetePage from "../MesGroupes/EntetePage";
import { AucuneLigne, ChoixGroupeProgression, ChoixRencontre, Outils, TitreTableau } from "../MesGroupes/Filtres";
import NomEtudiant from "../MesGroupes/NomEtudiant";
import { OptionsTests } from "../MesGroupes/Options";
import { EnTeteTri, useOrdre, type Ordre } from "../MesGroupes/tri";
import { useChoix } from "../MesGroupes/useChoix";
import { useRecherche } from "../MesGroupes/useRecherche";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import Comparaison from "../Exercices/Comparaison";
import PanneauEvaluation from "../Exercices/PanneauEvaluation";
import { useExclureTests } from "../MesGroupes/useExclureTests";
import { comptesVides, lectureNotions, type Comptes } from "../Exercices/calculs";
import { correspond, estCompteTest, iagEtudiant, libelleSuivi, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue } from "../Exercices/types";
import { useSuivi } from "../Exercices/useSuivi";
import ex from "../Exercices/Exercices.module.css";
import CommentCalcule from "./CommentCalcule";
import IconeCarte from "./IconeCarte";
import PanneauCase from "./PanneauCase";
import PanneauNotion from "./PanneauNotion";
import styles from "./Notions.module.css";
import { calculerCarte, colonnesDe, compterEtats, LIBELLES_CARTE, rencontreParDefaut, type ColonneCalculee, type EtatCarte, type LigneCarte, type Sources, type TriCarte } from "./carte";
import { RENCONTRES, TITRES } from "./rencontres";
import { useNotions } from "./useNotions";
import { useQuestionnaires } from "./useQuestionnaires";

const SOURCES: Record<string, { nom: string; sources: Sources }> = {
  toutes: { nom: "Questionnaires et exercices", sources: { questionnaires: true, exercices: true } },
  questionnaires: { nom: "Questionnaires", sources: { questionnaires: true, exercices: false } },
  exercices: { nom: "Exercices", sources: { questionnaires: false, exercices: true } },
};

/** Mêmes couleurs que les icônes de la carte : maîtrisée (vert), fragile (jaune), à retravailler (rouge); le reste, pas encore vue. */
const decrireNotions = (c: Comptes): string =>
  c.total
    ? `Notions : ${[[c.parfait, "maîtrisées"], [c["a-ameliorer"], "fragiles"], [c.erreur, "à retravailler"], [c["non-commence"], "pas encore vues"]]
        .map(([n, nom]) => `${Math.round((100 * (n as number)) / c.total)} % ${nom}`)
        .join(", ")}`
    : "Aucune notion à montrer";

type Ouvert =
  | { type: "case"; identifiant: string; notion: string }
  | { type: "notion"; notion: string }
  /** Ouverts depuis une case : les fermer y ramène. */
  | { type: "code" | "modifier"; identifiant: string; notion: string; exercice: string };

/** La carte et ses panneaux; les données viennent de la page. */
function VueCarte({
  colonnes,
  lignes,
  recherche,
  ordre,
  catalogue,
  titre,
  periode,
  exclureTests,
  sources,
}: {
  colonnes: ColonneCalculee[];
  /** Tout le groupe : la recherche ne change que les lignes affichées, pas les pourcentages. */
  lignes: LigneCarte[];
  recherche: string;
  ordre: Ordre<TriCarte>;
  catalogue: ExerciceCatalogue[];
  titre: string;
  periode: string;
  exclureTests: boolean;
  sources: Sources;
}): JSX.Element {
  const [ouvert, setOuvert] = useState<Ouvert | null>(null);

  const affichees = useMemo(() => lignes.filter((l) => correspond(l.etudiant, recherche)), [lignes, recherche]);

  const vide = affichees.length === 0 || colonnes.length === 0;

  // Retrouvés par identifiant à chaque rendu : les panneaux suivent les données en temps réel.
  const indice = ouvert ? colonnes.findIndex((c) => c.colonne.id === ouvert.notion) : -1;
  const calculee = colonnes[indice];
  const ligne = ouvert && ouvert.type !== "notion" ? lignes.find((l) => l.etudiant.identifiant === ouvert.identifiant) : undefined;
  const exo = ouvert && "exercice" in ouvert ? catalogue.find((e) => e.id === ouvert.exercice) : undefined;
  const doc = exo && ligne?.etudiant.exercices.get(exo.id);
  const revenir = () => ouvert && "exercice" in ouvert && setOuvert({ type: "case", identifiant: ouvert.identifiant, notion: ouvert.notion });

  return (
    <>
      <TitreTableau
        titre={titre}
        legende={
          !vide && (
            <ul className={ex.legendeIcones} aria-label="Légende">
              {(Object.keys(LIBELLES_CARTE) as EtatCarte[]).map((e) => (
                <li key={e}>
                  <IconeCarte etat={e} taille={14} />
                  {LIBELLES_CARTE[e]}
                </li>
              ))}
            </ul>
          )
        }
      />

      {affichees.length === 0 ? (
        <AucuneLigne recherche={recherche} />
      ) : colonnes.length === 0 ? (
        <p className={ex.note}>Aucune notion pour ces sources dans cette rencontre.</p>
      ) : (
        <div className={clsx(ex.tableauSuivi, styles.tableau)} tabIndex={0} role="region" aria-label="Carte des notions">
          <table>
            <caption className="sr-only">Statut de chaque notion par étudiant·e, {titre}</caption>
            <thead>
              <tr>
                <EnTeteTri ordre={ordre} par="nom">Étudiant·e</EnTeteTri>
                {colonnes.map(({ colonne }) => (
                  <th scope="col" key={colonne.id}>
                    <button type="button" className={styles.boutonNotion} aria-haspopup="dialog" onClick={() => setOuvert({ type: "notion", notion: colonne.id })}>
                      {colonne.nom}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {affichees.map((l) => (
                <tr key={l.etudiant.identifiant}>
                  <th scope="row">
                    <NomEtudiant e={l.etudiant} details={[l.aRevoir === 0 ? "rien à revoir" : `${l.aRevoir} à revoir`]} />
                  </th>
                  {colonnes.map(({ colonne }, i) => (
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
                          {libelleSuivi(l.etudiant)}, {colonne.nom} : {LIBELLES_CARTE[l.cellules[i].etat]}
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
                {colonnes.map((c) => (
                  <td key={c.colonne.id} className={ex.celluleStatut}>
                    {c.pourcent === null ? <span aria-label="Aucun résultat">—</span> : `${c.pourcent} %`}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {!vide && <CommentCalcule />}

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
          enseignant={{ nom: libelleSuivi(ligne.etudiant) }}
          onClose={revenir}
        />
      )}
    </>
  );
}

/**
 * Écran 23, carte des notions : /mon-espace/carte-notions?groupe=…&rencontre=N (ou « session »). Réservée aux
 * enseignant·es, limitée à leurs groupes (firestore.rules). Exercices : mêmes données que le suivi (temps réel);
 * questionnaires : en temps réel; traces : à l'ouverture d'une case.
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
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const { etats, toutRecharger, reessayer } = useSuivi(prof, groupes);
  const [exclureTests, setExclureTests] = useExclureTests();
  const [source, setSource] = useState("toutes");
  const sources = SOURCES[source].sources;
  const [recherche, setRecherche] = useRecherche();
  const ordre = useOrdre<TriCarte>("nom");

  const { groupe: choix, rencontre: choisie, rencontreChoisie, choisirGroupe, choisirRencontre } = useChoix("carte-notions", groupes, RENCONTRES);
  const cleGroupes = (choix === TOUS ? groupes : [choix]).join(",");
  const groupesChoisis = useMemo(() => cleGroupes.split(","), [cleGroupes]);
  const etudiants = useMemo(() => groupesChoisis.flatMap((g) => etats[g]?.etudiants ?? []), [etats, groupesChoisis]);
  const pret = groupesChoisis.every((g) => etats[g]?.pret);
  const nbTests = etudiants.filter(estCompteTest).length;

  const defaut = useMemo(() => rencontreParDefaut(etudiants, RENCONTRES), [etudiants]);
  const rencontre = rencontreChoisie ? choisie : defaut;
  const rencontres = useMemo(() => (rencontre === SESSION ? RENCONTRES : [rencontre as number]), [rencontre]);
  // Tous les groupes, pas seulement celui choisi : les barres de couleur les comparent, et changer de groupe ne relit rien.
  const tousPrets = groupes.every((g) => etats[g]?.pret);
  const tous = useMemo(() => groupes.flatMap((g) => etats[g]?.etudiants ?? []), [etats, groupes]);
  const { maitrises, attendus, echecs: resultatsRates, reessayer: relireResultats } = useQuestionnaires(tous, rencontres, tousPrets && sources.questionnaires);
  const correspondance = useNotions(rencontres, true, sources.questionnaires);
  const { notions } = correspondance;
  const echecs = resultatsRates + correspondance.echecs;
  const relireQuestionnaires = () => {
    if (correspondance.echecs) correspondance.reessayer();
    if (resultatsRates) relireResultats();
  };
  const lus = (liste: readonly EtudiantSuivi[]) =>
    !correspondance.chargement && (!sources.questionnaires || (tousPrets && attendus !== null && !liste.some((e) => e.uid && attendus.has(e.uid))));

  const colonnesBase = useMemo(() => colonnesDe(notions, rencontres, catalogue, sources), [notions, rencontres, catalogue, sources]);
  const { colonnes, lignes: calculees } = useMemo(
    () => calculerCarte(etudiants, colonnesBase, maitrises, sources, ordre.tri, libelleSuivi, (e) => !exclureTests || !estCompteTest(e)),
    [etudiants, colonnesBase, maitrises, sources, ordre.tri, exclureTests],
  );
  const lignes = useMemo(() => (ordre.inverse ? [...calculees].reverse() : calculees), [calculees, ordre.inverse]);

  const parGroupe = useMemo(
    () =>
      new Map(
        groupes.map((g) => [g, compterEtats((etats[g]?.etudiants ?? []).filter((e) => !exclureTests || !estCompteTest(e)), colonnesBase, maitrises, sources)]),
      ),
    [groupes, etats, exclureTests, colonnesBase, maitrises, sources],
  );
  const comptesDe = (g: string): Comptes | null => {
    const gs = g === TOUS ? groupes : [g];
    if (!gs.every((x) => etats[x]?.pret && lus(etats[x].etudiants))) return null;
    const total = comptesVides();
    for (const x of gs) {
      const c = parGroupe.get(x);
      if (!c) continue;
      total.parfait += c.maitrisee;
      total["a-ameliorer"] += c.fragile;
      total.erreur += c["a-retravailler"];
      total["non-commence"] += c["pas-vue"];
      total.total += c.total;
    }
    return total;
  };

  const periode = rencontre === SESSION ? "Toute la session" : `R${rencontre}`;
  const titreGroupe = choix === TOUS ? "Tous mes groupes" : `Groupe ${choix}`;
  const attente = !pret || !lus(etudiants);

  return (
    <div className={clsx(ex.carte, ex.pageSuivi)}>
      <EntetePage titre="Carte des notions" nb={etudiants.length} etats={etats} groupes={groupesChoisis} toutRecharger={toutRecharger} />
      <ChoixGroupeProgression
        groupes={groupes}
        valeur={choix}
        choisir={choisirGroupe}
        comptes={comptesDe}
        periode={rencontre === SESSION ? "toute la session" : `la rencontre ${rencontre}`}
        decrire={decrireNotions}
      />
      <ChoixRencontre rencontres={RENCONTRES} valeur={rencontre} choisir={choisirRencontre} />
      <Outils recherche={recherche} chercher={setRecherche}>
        <label className={ex.triSuivi}>
          <span className="sr-only">Sources</span>
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            {Object.entries(SOURCES).map(([v, s]) => (
              <option key={v} value={v}>
                {s.nom}
              </option>
            ))}
          </select>
        </label>
        <OptionsTests nb={nbTests} exclure={exclureTests} changer={setExclureTests} />
      </Outils>
      <BandeauSynchro etats={etats} groupes={groupesChoisis} reessayer={reessayer} />
      {echecs > 0 && (
        <p className={ex.alerteEvaluation} role="alert">
          {echecs} questionnaire{echecs > 1 ? "s" : ""} n'{echecs > 1 ? "ont" : "a"} pas pu être lu{echecs > 1 ? "s" : ""} : des statuts peuvent être incomplets.{" "}
          <button type="button" className={ex.lien} onClick={relireQuestionnaires}>
            Réessayer
          </button>
        </p>
      )}
      {attente ? (
        <p className={ex.note} aria-live="polite">
          {pret ? "Lecture des questionnaires…" : `Chargement de ${titreGroupe.toLowerCase()}…`}
        </p>
      ) : (
        <VueCarte
          colonnes={colonnes}
          lignes={lignes}
          recherche={recherche}
          ordre={ordre}
          catalogue={catalogue}
          titre={rencontre === SESSION ? periode : [periode, TITRES[rencontre as number]].filter(Boolean).join(" · ")}
          periode={periode}
          exclureTests={exclureTests}
          sources={sources}
        />
      )}
    </div>
  );
}
