import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect, useLocation } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useCompte } from "../Compte/CompteContext";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import PanneauEvaluation from "../Exercices/PanneauEvaluation";
import { IconeStatut } from "../Exercices/SuiviGroupe";
import { TOUS } from "../MesGroupes/choix";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import Options from "../MesGroupes/Options";
import { exercicesDeRencontre, LIBELLES, rencontresDe } from "../Exercices/calculs";
import { libelleSuivi, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue, ExerciceDoc, StatutIag } from "../Exercices/types";
import { useSuivi } from "../Exercices/useSuivi";
import ex from "../Exercices/Exercices.module.css";
import DetailRemarque from "./DetailRemarque";
import styles from "./Validation.module.css";
import { filtrer, ilYA, itemsDe, suivante, type EtatValidation, type Filtres, type Item, type Ordre } from "./validation";

/** Remarques montrées avant « Voir plus ». */
const PAR_PAGE = 40;
const ETATS: Record<EtatValidation, string> = { "en-attente": "À valider", validee: "Publiées", "non-publiee": "Non publiées" };
/** « 3 sur 36 à valider ». */
const RESTE: Record<EtatValidation, string> = { "en-attente": "à valider", validee: "publiées", "non-publiee": "non publiées" };
const ORDRES: Record<Ordre, string> = { exercice: "Par exercice", recentes: "Récentes d'abord", anciennes: "Anciennes d'abord" };
const SANS_FILTRE: Filtres = { etat: "en-attente", rencontre: null, exercice: null, statut: null, ordre: "exercice" };
const STATUTS: StatutIag[] = ["parfait", "a-ameliorer", "erreur"];

/** Une remarque à la fois, en pleine largeur; la liste et les filtres s'ouvrent au besoin. Les données viennent de la page. */
export function VueValidation({
  etudiants,
  catalogue,
  ouvrir,
  groupes,
  groupe,
  choisirGroupe,
}: {
  etudiants: EtudiantSuivi[];
  catalogue: ExerciceCatalogue[];
  /** Remarque demandée depuis le suivi. */
  ouvrir?: { uid: string; exercice: string };
  groupes: string[];
  /** Un groupe, ou TOUS. */
  groupe: string;
  choisirGroupe: (g: string) => void;
}): JSX.Element {
  const [filtres, setFiltres] = useState<Filtres>(SANS_FILTRE);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [nb, setNb] = useState(PAR_PAGE);
  const [listeOuverte, setListeOuverte] = useState(false);
  const [annonce, setAnnonce] = useState("");
  const [evaluation, setEvaluation] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  /** État après une action, affiché tout de suite; oublié dès que Firestore envoie un nouveau document. */
  const [faits, setFaits] = useState<Map<string, { doc: ExerciceDoc; etat: EtatValidation }>>(new Map());
  /** Textes modifiés pas encore enregistrés : gardés en passant d'une remarque à l'autre. */
  const [textes, setTextes] = useState<Map<string, string>>(new Map());
  const barre = useRef<HTMLDivElement>(null);
  const remonter = useRef(false);
  const boutonListe = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const minuterie = window.setInterval(() => setMaintenant(Date.now()), 60_000);
    return () => window.clearInterval(minuterie);
  }, []);
  useEffect(() => {
    if (textes.size === 0) return undefined;
    const quitter = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", quitter);
    return () => window.removeEventListener("beforeunload", quitter);
  }, [textes.size]);

  const items = useMemo(
    () =>
      itemsDe(etudiants, catalogue).map((i) => {
        const fait = faits.get(i.cle);
        return fait?.doc === i.doc ? { ...i, etat: fait.etat } : i;
      }),
    [etudiants, catalogue, faits],
  );
  const sansStatut = useMemo(() => filtrer(items, filtres), [items, filtres]);
  const visibles = filtres.statut ? sansStatut.filter((i) => i.doc.statut === filtres.statut) : sansStatut;
  const compteEtat = (e: EtatValidation) => items.filter((i) => i.etat === e).length;
  const ouverte = visibles.find((i) => i.cle === choisie) ?? visibles[0];
  const cle = ouverte?.cle;
  // La première est ouverte d'office : on la retient, pour qu'une nouvelle remise en tête de liste ne la remplace pas.
  useEffect(() => {
    if (cle) setChoisie(cle);
    // Seulement après un choix ou une action : la remarque commence sous la barre, on y remonte si elle est sortie de l'écran.
    if (remonter.current) barre.current?.scrollIntoView({ block: "nearest" });
    remonter.current = false;
  }, [cle]);
  // Ouverture depuis le suivi : une seule fois, dès que la remarque est chargée. Doit rester APRÈS l'effet qui
  // retient la première : les deux s'exécutent au premier affichage, et le dernier choix l'emporte.
  const demandee = useRef(ouvrir);
  useEffect(() => {
    const d = demandee.current;
    const i = d && items.find((x) => x.uid === d.uid && x.exo.id === d.exercice);
    if (!i) return;
    demandee.current = undefined;
    setFiltres((f) => ({ ...f, etat: i.etat }));
    setChoisie(i.cle);
  }, [items]);
  const rencontres = rencontresDe(catalogue);
  const changer = (f: Partial<Filtres>) => {
    setFiltres({ ...filtres, ...f });
    setNb(PAR_PAGE);
    setAnnonce("");
  };
  const choisir = (i: Item) => {
    setChoisie(i.cle);
    setAnnonce("");
    remonter.current = true;
  };
  const position = visibles.findIndex((i) => i.cle === cle);
  const filtresActifs = [
    groupe !== TOUS && groupes.length > 1 && `groupe ${groupe}`,
    filtres.etat !== "en-attente" && ETATS[filtres.etat].toLowerCase(),
    filtres.exercice ?? (filtres.rencontre !== null && `rencontre ${filtres.rencontre}`),
    filtres.statut && LIBELLES[filtres.statut].toLowerCase(),
  ].filter(Boolean);
  const setTexte = useCallback((c: string, t: string | null) => {
    setTextes((m) => {
      const n = new Map(m);
      if (t === null) n.delete(c);
      else n.set(c, t);
      return n;
    });
  }, []);
  const traitee = (i: Item, etat: EtatValidation) => {
    const prochaine = suivante(visibles, i.cle);
    setFaits((m) => new Map(m).set(i.cle, { doc: i.doc, etat }));
    if (etat !== i.etat) {
      setChoisie(prochaine);
      remonter.current = true;
    }
    setAnnonce(`${libelleSuivi(i.etudiant)}, ${i.exo.id} : ${etat === "validee" ? "remarque publiée." : "remarque non publiée."}`);
  };

  return (
    <>
      <div ref={barre} className={styles.barre}>
        {ouverte ? (
          <>
            <button type="button" className={styles.bouton} disabled={position <= 0} onClick={() => choisir(visibles[position - 1])}>
              <span aria-hidden="true">‹</span> Précédente
            </button>
            <strong aria-live="polite">
              {position + 1} sur {visibles.length} {RESTE[filtres.etat]}
            </strong>
            <button type="button" className={styles.bouton} disabled={position >= visibles.length - 1} onClick={() => choisir(visibles[position + 1])}>
              Suivante <span aria-hidden="true">›</span>
            </button>
            <button ref={boutonListe} type="button" className={styles.bouton} aria-expanded={listeOuverte} aria-controls="liste-remarques" onClick={() => setListeOuverte(!listeOuverte)}>
              {listeOuverte ? "Fermer la liste" : "Voir la liste"}
            </button>
          </>
        ) : (
          <span className={ex.note}>
            {filtres.etat === "en-attente" ? (filtresActifs.length ? "Rien à valider avec ces filtres." : "Rien à valider.") : "Aucune remarque avec ces filtres."}
          </span>
        )}
        <Options nom="Filtres" actif={filtresActifs.length > 0 && filtresActifs.join(", ")}>
          <div className={clsx(ex.triSuivi, styles.filtres)}>
            {groupes.length > 1 && (
              <label>
                <span>Groupe</span>
                <select value={groupe} onChange={(e) => choisirGroupe(e.target.value)}>
                  <option value={TOUS}>Tous mes groupes</option>
                  {groupes.map((g) => (
                    <option key={g} value={g}>
                      Groupe {g}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <span>Rencontre</span>
              <select value={filtres.rencontre ?? ""} onChange={(e) => changer({ rencontre: e.target.value ? Number(e.target.value) : null, exercice: null })}>
                <option value="">Toutes les rencontres</option>
                {rencontres.map((r) => (
                  <option key={r} value={r}>
                    Rencontre {r}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Exercice</span>
              <select value={filtres.exercice ?? ""} onChange={(e) => changer({ exercice: e.target.value || null })}>
                <option value="">Tous les exercices</option>
                {(filtres.rencontre === null ? catalogue : exercicesDeRencontre(catalogue, filtres.rencontre)).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>État</span>
              <select value={filtres.etat} onChange={(e) => changer({ etat: e.target.value as EtatValidation })}>
                {(Object.keys(ETATS) as EtatValidation[]).map((e) => (
                  <option key={e} value={e}>
                    {ETATS[e]} ({compteEtat(e)})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Ordre</span>
              <select value={filtres.ordre} onChange={(e) => changer({ ordre: e.target.value as Ordre })}>
                {(Object.keys(ORDRES) as Ordre[]).map((o) => (
                  <option key={o} value={o}>
                    {ORDRES[o]}
                  </option>
                ))}
              </select>
            </label>
            <div role="group" aria-label="Statut de l'exercice" className={styles.pastilles}>
              {[null, ...STATUTS].map((s) => {
                const n = s ? sansStatut.filter((i) => i.doc.statut === s).length : sansStatut.length;
                return (
                  <button
                    key={s ?? "tous"}
                    type="button"
                    className={clsx(ex.pastilleRencontre, styles.pastille, filtres.statut === s && ex.pastilleRencontreChoisie)}
                    aria-pressed={filtres.statut === s}
                    aria-label={`${s ? LIBELLES[s] : "Tous les statuts"} : ${n}`}
                    title={s ? LIBELLES[s] : undefined}
                    onClick={() => changer({ statut: s })}
                  >
                    {s ? <IconeStatut statut={s} taille={13} /> : "Tous"} {n}
                  </button>
                );
              })}
            </div>
            {filtresActifs.length > 0 && (
              <button
                type="button"
                className={ex.lien}
                onClick={() => {
                  changer({ ...SANS_FILTRE, ordre: filtres.ordre });
                  choisirGroupe(TOUS);
                }}
              >
                Retirer les filtres
              </button>
            )}
          </div>
        </Options>
      </div>

      {listeOuverte && ouverte && (
        <div id="liste-remarques" className={styles.liste}>
          <ul>
            {visibles.slice(0, nb).map((i) => (
              <li key={i.cle}>
                <button
                  type="button"
                  className={clsx(styles.item, i.cle === cle && styles.itemChoisi)}
                  aria-current={i.cle === cle ? "true" : undefined}
                  onClick={() => {
                    choisir(i);
                    setListeOuverte(false);
                    boutonListe.current?.focus({ preventScroll: true });
                  }}
                >
                  {i.doc.statut && <IconeStatut statut={i.doc.statut} />}
                  <span className={styles.itemTexte}>
                    <strong>
                      <NomOuChiffre e={i.etudiant} bouton={false} />
                    </strong>
                    <span>
                      {i.exo.id} · {i.etudiant.groupe}
                      {textes.has(i.cle) && " · pas enregistrée"}
                    </span>
                    {i.doc.statut && <span className="sr-only">{LIBELLES[i.doc.statut]}</span>}
                  </span>
                  <span className={styles.itemDate}>{ilYA(i.doc.retroactionLe, maintenant)}</span>
                </button>
              </li>
            ))}
          </ul>
          {visibles.length > nb && (
            <button type="button" className={ex.lien} onClick={() => setNb(nb + PAR_PAGE)}>
              Voir plus ({visibles.length - nb})
            </button>
          )}
        </div>
      )}
      <p role="status" className={clsx(ex.note, styles.annonce)}>
        {annonce}
      </p>

      {ouverte && (
        <div className={styles.detail}>
          <DetailRemarque
            key={ouverte.cle}
            item={ouverte}
            texte={textes.get(ouverte.cle)}
            setTexte={setTexte}
            traitee={(etat) => traitee(ouverte, etat)}
            resteApres={visibles.length > 1}
            modifierStatut={() => setEvaluation(true)}
          />
        </div>
      )}
      {evaluation && ouverte && (
        <PanneauEvaluation uid={ouverte.uid} etudiant={ouverte.etudiant} exo={ouverte.exo} doc={ouverte.doc} fermer={() => setEvaluation(false)} />
      )}
    </>
  );
}

/**
 * Écran 13, remarques à valider : /mon-espace/remarques-a-valider. Réservée aux enseignant·es, limitée à leurs groupes
 * (firestore.rules et la fonction traiterRemarque). L'étudiant·e ne voit une remarque qu'une fois publiée.
 */
export default function PageValidation(): JSX.Element {
  const { statut, role, groupes, uid, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => {
    if (statut === "connecte") rafraichirAutorisation();
  }, [statut, rafraichirAutorisation]);

  if (horsLigne) return <p className={ex.note}>Cette page n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid) return <p className={clsx(ex.note, ex.pageSuivi)}>Chargement…</p>;
  if (role !== "enseignant") return <p className={clsx(ex.note, ex.pageSuivi)}>Cette page est réservée aux enseignant·es.</p>;
  if (!groupes?.length) {
    return (
      <div className={clsx(ex.carte, ex.pageSuivi)}>
        <h1>Rétroactions à valider</h1>
        <p className={ex.note}>Aucun groupe n'est associé à ton autorisation.</p>
      </div>
    );
  }
  return <PageGroupes prof={uid} groupes={groupes} />;
}

function PageGroupes({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const { state } = useLocation<{ uid?: string; exercice?: string } | undefined>();
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const { etats, reessayer } = useSuivi(prof, groupes);
  const [groupe, setGroupe] = useState(TOUS);
  const choisis = useMemo(() => (groupes.includes(groupe) ? [groupe] : groupes), [groupe, groupes]);
  const etudiants = useMemo(() => choisis.flatMap((g) => etats[g]?.etudiants ?? []), [etats, choisis]);
  const pret = choisis.every((g) => etats[g]?.pret);
  const [ouvrir] = useState(() => (state?.uid && state.exercice ? { uid: state.uid, exercice: state.exercice } : undefined));

  return (
    <div className={clsx(ex.carte, ex.pageSuivi)}>
      <div className={ex.enteteSuivi}>
        <div>
          <h1>Rétroactions à valider</h1>
          <p className={ex.note}>
            L'étudiant·e voit la remarque préparée par l'IA seulement après ta validation. Son statut et ses notions restent affichés automatiquement.
          </p>
        </div>
      </div>
      <BandeauSynchro etats={etats} groupes={choisis} reessayer={reessayer} />
      {pret ? (
        <VueValidation etudiants={etudiants} catalogue={catalogue} ouvrir={ouvrir} groupes={groupes} groupe={groupe} choisirGroupe={setGroupe} />
      ) : (
        <p className={ex.note} aria-live="polite">
          Chargement des exercices…
        </p>
      )}
    </div>
  );
}
