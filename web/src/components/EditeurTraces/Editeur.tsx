/**
 * Éditeur des traces d'une rencontre, sur le modèle de l'éditeur des auto-évaluations (../AutoEvaluations/Editeur.tsx).
 * L'enseignant·e écrit le code; Python calcule la solution (brouillon.ts). Il reste à écrire l'explication de chaque étape :
 * sans texte, l'étudiant·e voit l'explication automatique, la même que pour les exemples du cours.
 */
import React, { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useHistory } from "@docusaurus/router";
import { ABANDON, BarreEnregistrer, exporterJson, Messages, pluriel, useAvertirAvantDeQuitter, useEnregistrement } from "../AutoEvaluations/commun";
import { usePython } from "../AutoEvaluations/usePython";
import propres from "../AutoEvaluations/AutoEvaluations.module.css";
import type { NotionCours } from "../Notions/types";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { ChampCode, ChampMarkdown } from "../Evaluations/Champs";
import styles from "../Evaluations/Evaluations.module.css";
import TableauSolution from "../Evaluations/TableauSolution";
import { solutionDepuis } from "../Evaluations/traceAuto";
import { executerPython } from "../ExecutionPasAPas/moteur";
import { useNotionsRencontre } from "../Notions/notionsCours";
import { TITRES } from "../Notions/rencontres";
import { idQuestionnaire, RENCONTRES_TRACES } from "../Notions/sources";
import { PENALITES_PAR_DEFAUT, SEUIL_PAR_DEFAUT } from "../TraceInteractive/correction";
import type { TracesRencontre } from "../TraceInteractive/cours";
import { avecExplications } from "../TraceInteractive/explications";
import { md, PanneauCode } from "../TraceInteractive/partage";
import { retenirTraces, tracesEnregistrees } from "../TraceInteractive/version";
import Apercu from "./Apercu";
import {
  aEnregistrer,
  ajouterTrace,
  avecSolutions,
  basculerTrace,
  deplacerTrace,
  dupliquerTrace,
  etatTrace,
  expliquer,
  lireProgramme,
  modifierTrace,
  nombreARelire,
  ouvrir,
  problemes,
  prochainProgramme,
  programme,
  type Brouillon,
  type EtapeBrouillon,
  type Solution,
  type Solutions,
  type TraceBrouillon,
} from "./brouillon";
import { PAGE, titreCourt } from "./Liste";

/** Une erreur du programme est un résultat (message affiché sous le code); un rejet est une panne de Python. */
async function resoudre(p: string): Promise<Solution> {
  const demande = lireProgramme(p);
  const brut = await executerPython(demande);
  try {
    return { ok: true, texte: "", solution: solutionDepuis(brut, demande.code) };
  } catch (e) {
    return { ok: false, texte: e instanceof Error ? e.message : String(e) };
  }
}

interface Props {
  rencontre: number;
  identifiant: string;
  traceDemandee: string | null;
  etapeDemandee: number;
}

export default function Editeur({ rencontre, identifiant, traceDemandee, etapeDemandee }: Props): JSX.Element {
  const history = useHistory();
  const [saisi, setSaisi] = useState<Brouillon | null>(null);
  const [original, setOriginal] = useState<Brouillon | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [apercu, setApercu] = useState(false);
  const { message, setMessage, setBase, enCours, enregistrer } = useEnregistrement<TracesRencontre>({
    collection: "tracesCours",
    identifiant,
    retenir: retenirTraces,
    source: "traces.enregistrer",
    cet: "ces traces",
    succes: "Traces enregistrées : elles sont en ligne pour tous les groupes.",
  });

  useEffect(() => {
    let annule = false;
    tracesEnregistrees(idQuestionnaire(rencontre), true).then(
      ({ contenu, majLe }) => {
        if (annule) return;
        const ouvert = ouvrir(contenu);
        setSaisi(ouvert);
        setOriginal(ouvert);
        setBase(majLe);
        setChoisie((ouvert.traces.find((t) => t.id === traceDemandee) ?? ouvert.traces[0])?.id ?? null);
      },
      (e) => !annule && setMessage({ type: "erreur", texte: signalerErreur("traces.ouvrir", e, { annonce: false }) }),
    );
    return () => {
      annule = true;
    };
  }, [rencontre]); // eslint-disable-line react-hooks/exhaustive-deps

  const { sorties, panne, reessayer } = usePython<Solution>(
    useCallback((s: Solutions) => (saisi && original ? prochainProgramme(saisi, original, s, choisie) : null), [saisi, original, choisie]),
    resoudre,
  );
  const notions = useNotionsRencontre(rencontre);
  // Ce qui est affiché, modifié et enregistré : les solutions déjà calculées y sont reportées.
  const b = useMemo(() => saisi && original && avecSolutions(saisi, original, sorties), [saisi, original, sorties]);
  const contenu = useMemo(() => b && aEnregistrer(b), [b]);
  const enLigne = useMemo(() => original && JSON.stringify(aEnregistrer(original)), [original]);
  const modifie = !!contenu && JSON.stringify(contenu) !== enLigne;
  const bloque = useMemo(() => (b && modifie && notions ? problemes(b, sorties, notions) : []), [b, sorties, modifie, notions]);
  useAvertirAvantDeQuitter(modifie);

  const surEnregistrer = async () => {
    if (!b || !contenu || !notions || bloque.length) return;
    if (await enregistrer(contenu)) setOriginal(b);
  };
  const voir = () => {
    setChoisie(bloque[0].traceId);
    window.setTimeout(() => document.getElementById("edition-titre")?.scrollIntoView({ block: "center" }), 0);
  };

  const trace = b?.traces.find((t) => t.id === choisie) ?? null;
  const montrables = b?.traces.filter((t) => !t.retiree) ?? [];
  const aRelire = b?.traces.reduce((n, t) => n + nombreARelire(t), 0) ?? 0;

  return (
    <div className={styles.pile}>
      <div className={styles.barreOutils}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Rencontre</span>
          <select
            value={rencontre}
            onChange={(e) => {
              if (!modifie || window.confirm(ABANDON)) history.push({ search: `?rencontre=${e.target.value}` });
            }}
          >
            {RENCONTRES_TRACES.map((r) => (
              <option key={r} value={r}>
                Rencontre {r} · {TITRES[r]}
              </option>
            ))}
          </select>
        </label>
        <Link className="button button--secondary" to={PAGE} onClick={(e) => modifie && !window.confirm(ABANDON) && e.preventDefault()}>
          Toutes les traces
        </Link>
        <button type="button" className="button button--secondary" onClick={() => contenu && exporterJson(contenu, `traces-${contenu.id}.json`)} disabled={!contenu}>
          Exporter en JSON
        </button>
        <button type="button" className="button button--secondary" onClick={() => setApercu(true)} disabled={!montrables.length}>
          Aperçu étudiant·e
        </button>
      </div>
      <Messages message={message} panne={panne} reessayer={reessayer} consequence="Sans Python, la solution d'un code modifié ne peut pas être calculée ni enregistrée." />
      {!b || !original ? (
        !message && <p>Chargement…</p>
      ) : (
        <>
          <div className={styles.dispositionEditeur}>
            <section className={styles.carte} aria-labelledby="traces-titre">
              <div className={styles.entete}>
                <h2 id="traces-titre">Traces</h2>
              </div>
              <ol className={styles.listeElements}>
                {b.traces.map((t, i) => (
                  <li key={t.id} className={clsx(t.id === choisie && styles.elementChoisi)}>
                    <button type="button" className={styles.boutonElement} onClick={() => setChoisie(t.id)} aria-current={t.id === choisie}>
                      <strong className={clsx(t.retiree && propres.retiree)}>
                        {i + 1} · {titreCourt(t.titre) || "Nouvelle trace"}
                      </strong>
                      <span className={styles.discret}>
                        {t.retiree ? "Retirée · " : ""}
                        {t.page ? "Dans la matière · " : ""}
                        {pluriel(t.etapes.length, "étape")}
                        {nombreARelire(t) > 0 ? ` · ${nombreARelire(t)} à relire` : ""}
                      </span>
                    </button>
                    <span className={styles.ordre}>
                      <button type="button" className={styles.mini} aria-label={`Monter la trace ${i + 1}`} onClick={() => setSaisi(deplacerTrace(b, i, -1))} disabled={i === 0}>
                        ↑
                      </button>
                      <button type="button" className={styles.mini} aria-label={`Descendre la trace ${i + 1}`} onClick={() => setSaisi(deplacerTrace(b, i, 1))} disabled={i === b.traces.length - 1}>
                        ↓
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                className="button button--sm button--secondary"
                onClick={() => {
                  const r = ajouterTrace(b);
                  setSaisi(r.brouillon);
                  setChoisie(r.id);
                }}
              >
                ＋ Ajouter une trace
              </button>
            </section>
            {trace ? (
              <EditionTrace
                key={trace.id}
                b={b}
                trace={trace}
                original={original}
                solutions={sorties}
                rencontre={rencontre}
                notionsCours={notions ?? []}
                etapeDepart={trace.id === traceDemandee ? etapeDemandee : 0}
                onChange={setSaisi}
                onDupliquer={() => {
                  const r = dupliquerTrace(b, trace.id);
                  setSaisi(r.brouillon);
                  setChoisie(r.id);
                }}
              />
            ) : (
              <section className={styles.carte}>
                <p className={styles.discret}>Choisis une trace dans la liste, ou ajoutes-en une.</p>
              </section>
            )}
          </div>
          <BarreEnregistrer
            modifie={modifie}
            problemes={bloque}
            rappel={aRelire ? `${pluriel(aRelire, "explication")} à relire` : undefined}
            enCours={enCours}
            onVoir={voir}
            onEnregistrer={() => void surEnregistrer()}
          />
        </>
      )}
      {apercu && contenu && <Apercu contenu={contenu} titre={`Rencontre ${rencontre}`} depart={choisie} onFermer={() => setApercu(false)} />}
    </div>
  );
}

function EditionTrace({
  b,
  trace,
  original,
  solutions,
  rencontre,
  notionsCours,
  etapeDepart,
  onChange,
  onDupliquer,
}: {
  b: Brouillon;
  trace: TraceBrouillon;
  original: Brouillon;
  solutions: Solutions;
  rencontre: number;
  /** Celles de la rencontre, dans la carte des notions. */
  notionsCours: readonly NotionCours[];
  etapeDepart: number;
  onChange: (b: Brouillon) => void;
  onDupliquer: () => void;
}): JSX.Element {
  const [notions, setNotions] = useState((trace.notions ?? []).join(", "));
  const maj = (c: Partial<TraceBrouillon>) => onChange(modifierTrace(b, trace.id, c));
  const enregistree = original.traces.find((t) => t.id === trace.id);
  const etat = etatTrace(trace, solutions);
  const cochees = trace.notionsCarte ?? [];
  return (
    <section className={styles.carte} aria-labelledby="edition-titre">
      <div className={styles.entete}>
        <h2 id="edition-titre">
          Trace {b.traces.indexOf(trace) + 1}
          {trace.titre ? ` · ${titreCourt(trace.titre)}` : ""}
        </h2>
        <span className={styles.actionsLigne}>
          <button type="button" className="button button--sm button--secondary" onClick={onDupliquer}>
            Dupliquer
          </button>
          {!trace.page && (
            <button
              type="button"
              className={clsx("button button--sm", trace.retiree ? "button--secondary" : "button--outline button--danger")}
              onClick={() => onChange(basculerTrace(b, trace.id, original))}
            >
              {trace.retiree ? "Remettre" : "Retirer"}
            </button>
          )}
        </span>
      </div>
      {trace.retiree && <p className={styles.bandeauAttention}>Trace retirée : elle n'est plus montrée. Le travail déjà fait par les étudiant·es est conservé.</p>}
      {trace.page && <p className={styles.discret}>Cette trace est placée dans la matière de la rencontre, pas dans les activités à faire à la maison. Sa place se change dans la page du cours.</p>}
      <label className={styles.champ}>
        <span className={styles.libelle}>Titre</span>
        <input value={trace.titre} placeholder="ex. Exercice - Trace avec une boucle for" onChange={(e) => maj({ titre: e.target.value })} />
      </label>
      <label className={styles.champ}>
        <span className={styles.libelle}>Notions visées (séparées par des virgules)</span>
        <input
          value={notions}
          onChange={(e) => {
            setNotions(e.target.value);
            maj({ notions: e.target.value.split(",").map((n) => n.trim()).filter(Boolean) });
          }}
        />
        <span className={styles.aide}>Étiquettes montrées sous le titre</span>
      </label>
      <fieldset className={styles.champ} style={{ border: 0, margin: 0, padding: 0 }}>
        <legend className={styles.libelle}>Compte comme indice dans (carte des notions)</legend>
        <div className={styles.pastilles}>
          {notionsCours.map((n) => {
            const coche = cochees.includes(n.id);
            return (
              <button
                key={n.id}
                type="button"
                aria-pressed={coche}
                className={clsx(styles.pastille, coche && styles.pastilleActive)}
                onClick={() => maj({ notionsCarte: notionsCours.map((x) => x.id).filter((id) => (id === n.id ? !coche : cochees.includes(id))) })}
              >
                {coche ? "✓ " : ""}
                {n.nom}
              </button>
            );
          })}
        </div>
        <Link className={styles.aide} to={`/mon-espace/notions?rencontre=${rencontre}`} target="_blank">
          Gérer les notions ↗
        </Link>
      </fieldset>
      <ChampMarkdown libelle="Introduction (markdown, optionnelle, montrée au-dessus de la trace)" valeur={trace.introduction ?? ""} onChange={(introduction) => maj({ introduction: introduction || undefined })} />
      <ChampCode libelle="Code Python de la trace" valeur={trace.code} onChange={(code) => maj({ code })} />
      {enregistree && programme(enregistree) !== programme(trace) && (
        <p className={styles.bandeauAttention}>Une trace déjà commencée ou validée par un·e étudiant·e sera corrigée avec ce nouveau code. Pour un exercice différent, retire plutôt cette trace et ajoutes-en une.</p>
      )}
      <label className={styles.caseLigne}>
        <input type="checkbox" checked={!!trace.retourApresAppelSeul} onChange={(e) => maj({ retourApresAppelSeul: e.target.checked || undefined })} />
        Noter de nouveau la ligne d'un appel seul au retour de la fonction, comme le débogueur
      </label>
      <EtapesSolution trace={trace} etat={etat} erreur={solutions.get(programme(trace))?.texte ?? ""} etapeDepart={etapeDepart} onExpliquer={(i, texte) => onChange(expliquer(b, trace.id, i, texte))} />
      <Bareme trace={trace} onChange={maj} />
    </section>
  );
}

const etatExplication = (e: EtapeBrouillon): { nom: string; point: string } =>
  e.aRelire ? { nom: "à relire", point: "point_a-verifier" } : e.explication?.trim() ? { nom: "écrite", point: "point_verifiee" } : { nom: "automatique", point: "" };

/** Tableau de la solution; on choisit une étape pour écrire son explication. */
function EtapesSolution({
  trace,
  etat,
  erreur,
  etapeDepart,
  onExpliquer,
}: {
  trace: TraceBrouillon;
  etat: ReturnType<typeof etatTrace>;
  erreur: string;
  etapeDepart: number;
  onExpliquer: (etape: number, texte: string | undefined) => void;
}): JSX.Element {
  const [demandee, setEtape] = useState(etapeDepart);
  const { code } = lireProgramme(trace.resolu);
  const automatiques = useMemo(
    () => (trace.etapes.length ? avecExplications({ ...trace, etapes: trace.etapes.map((e) => ({ ...e, explication: undefined })) }, code).etapes : []),
    [trace, code],
  );
  const montrer = trace.etapes.length > 0 && etat !== "erreur" && etat !== "incomplete";
  const i = Math.min(Math.max(0, demandee || 0), trace.etapes.length - 1);
  const etape = trace.etapes[i];
  return (
    <>
      <div className={styles.champ}>
        <span className={styles.libelle}>Solution (calculée à partir du code)</span>
        {etat === "a-verifier" && (
          <span role="status" className={styles.discret}>
            Calcul en cours… (le premier charge Python, environ 10 Mo)
          </span>
        )}
        {etat === "erreur" && (
          <span role="alert" className={styles.erreurTexte}>
            Impossible de calculer la trace : {erreur}
          </span>
        )}
        {etat === "incomplete" && <span className={styles.discret}>Écris le code : le tableau se remplit tout seul.</span>}
        {montrer && (
          <TableauSolution
            corrige={trace}
            colonne={{
              titre: "Étape",
              choisie: i,
              cellule: (k) => {
                const { nom, point } = etatExplication(trace.etapes[k]);
                return (
                  <button type="button" aria-pressed={k === i} aria-label={`Étape ${k + 1}, explication ${nom}`} className={clsx(styles.pastille, propres.avecPoint, k === i && styles.pastilleActive)} onClick={() => setEtape(k)}>
                    {k + 1}
                    <span className={clsx(propres.point, propres[point])} />
                  </button>
                );
              },
            }}
          />
        )}
      </div>
      {montrer && etape && (
        <>
          <div className={clsx(styles.discret, propres.legende)}>
            {[
              ["point_verifiee", "explication écrite"],
              ["point_a-verifier", "à relire : l'étape a changé"],
              ["", "explication automatique"],
            ].map(([point, texte]) => (
              <span key={texte} className={propres.avecPoint}>
                <span className={clsx(propres.point, propres[point])} />
                {texte}
              </span>
            ))}
          </div>
          <div className={styles.entete}>
            <h3 style={{ margin: 0 }}>
              Étape {i + 1} de {trace.etapes.length}
            </h3>
            <span className={styles.actionsLigne}>
              <button type="button" className="button button--sm button--secondary" onClick={() => setEtape(i - 1)} disabled={i === 0}>
                ← Précédente
              </button>
              <button type="button" className="button button--sm button--secondary" onClick={() => setEtape(i + 1)} disabled={i === trace.etapes.length - 1}>
                Suivante →
              </button>
            </span>
          </div>
          <PanneauCode code={code} ligneCourante={etape.ligne} lignePrecedente={trace.etapes[i - 1]?.ligne} titre={`Étape ${i + 1} · ligne ${etape.ligne}`} />
          <ChampMarkdown key={i} libelle={`Explication de l'étape ${i + 1} (markdown)`} valeur={etape.explication ?? ""} onChange={(texte) => onExpliquer(i, texte || undefined)} />
          {etape.aRelire && (
            <p className={clsx(styles.bandeauAttention, propres.verification)}>
              <span>Le code a changé : cette explication parle peut-être d'anciennes valeurs ou d'un ancien numéro de ligne.</span>
              <button type="button" className="button button--sm button--secondary" onClick={() => onExpliquer(i, etape.explication)}>
                Elle est encore bonne
              </button>
            </p>
          )}
          {!etape.explication?.trim() && (
            <p className={styles.discret}>
              Sans texte, l'étudiant·e voit l'explication automatique : {md(automatiques[i]?.explication ?? "")}
            </p>
          )}
        </>
      )}
    </>
  );
}

function Nombre({ libelle, valeur, defaut, max, pas, onChange }: { libelle: string; valeur: number | undefined; defaut: number; max: number; pas: number; onChange: (n: number | undefined) => void }): JSX.Element {
  const [texte, setTexte] = useState(String(valeur ?? defaut));
  return (
    <label className={styles.champ}>
      <span className={styles.libelle}>{libelle}</span>
      <input
        type="number"
        min={0}
        max={max}
        step={pas}
        value={texte}
        onChange={(e) => {
          setTexte(e.target.value);
          const n = e.target.valueAsNumber;
          if (n >= 0 && n <= max) onChange(n === defaut ? undefined : n);
        }}
        // Saisie vide ou hors limites : on réaffiche la valeur conservée.
        onBlur={() => setTexte(String(valeur ?? defaut))}
      />
    </label>
  );
}

function Bareme({ trace, onChange }: { trace: TraceBrouillon; onChange: (c: Partial<TraceBrouillon>) => void }): JSX.Element {
  const penalite = (cle: keyof typeof PENALITES_PAR_DEFAUT, libelle: string) => (
    <Nombre
      libelle={libelle}
      valeur={trace.penalites?.[cle]}
      defaut={PENALITES_PAR_DEFAUT[cle]}
      max={1}
      pas={0.1}
      onChange={(n) => {
        const penalites = { ...trace.penalites, [cle]: n };
        onChange({ penalites: Object.values(penalites).some((x) => x !== undefined) ? penalites : undefined });
      }}
    />
  );
  return (
    <details>
      <summary className={propres.titreRepli} style={{ fontSize: "1rem" }}>
        Barème
      </summary>
      <div className={propres.corpsRepli}>
        <p className={styles.discret}>Un point pour la colonne « # ligne », moins une pénalité par erreur. Un point pour le reste : aucun sous le seuil, le point complet à 100 %.</p>
        <div className={styles.grilleConfig}>
          {penalite("oubliee", "Ligne oubliée (−)")}
          {penalite("enTrop", "Ligne en trop (−)")}
          {penalite("malPlacee", "Ligne mal placée (−)")}
          <Nombre libelle="Seuil du reste (%)" valeur={trace.seuil} defaut={SEUIL_PAR_DEFAUT} max={99} pas={5} onChange={(seuil) => onChange({ seuil })} />
        </div>
      </div>
    </details>
  );
}
