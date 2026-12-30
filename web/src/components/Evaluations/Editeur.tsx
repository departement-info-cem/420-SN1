/**
 * Onglet « Éditeur » (maquette 11) : contenu des évaluations, commun à tous les groupes.
 * Import et export d'un fichier JSON (format dans importation.ts), modification de la configuration et de chaque
 * élément. À l'enregistrement, le contenu (sans réponses) et le corrigé sont écrits séparément.
 */
import React, { useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import Apercu from "./Apercu";
import { ecrireEvaluation, lireEvaluation, type EvaluationComplete } from "./importation";
import type { PropsOnglet } from "./PageEnseignant";
import { libelleGenre, texteMd } from "./Saisie";
import { memeSolution, solutionDepuis } from "./traceAuto";
import { executerPython } from "../ExecutionPasAPas/moteur";
import { nettoyerCode } from "../TraceInteractive/correction";
import { Editeur as EditeurCode } from "../TentativeExercice";
import { EtiquetteNature } from "./Entete";
import {
  CATEGORIES,
  ID_EVALUATION,
  NATURES,
  trierEvaluations,
  totalPoints,
  type Categorie,
  type ContenuEvaluation,
  type CorrigeCode,
  type CorrigeElement,
  type CorrigeQuestion,
  type CorrigeTrace,
  type Element,
  type Nature,
} from "./types";
import styles from "./Evaluations.module.css";

const lignes = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

function nouvelle(): EvaluationComplete {
  return {
    id: "",
    contenu: { titre: "", categorie: "controle", nature: "sommative", consignes: "", dureeMin: 15, revelerReponses: true, elements: [] },
    corrige: { elements: {} },
  };
}

function idLibre(elements: Element[], prefixe: string): string {
  for (let i = 1; ; i++) if (!elements.some((e) => e.id === `${prefixe}${i}`)) return `${prefixe}${i}`;
}

export default function OngletEditeur({ services, identifiant }: PropsOnglet): JSX.Element {
  const [liste, setListe] = useState<{ id: string; contenu: ContenuEvaluation }[]>([]);
  const [eval_, setEval] = useState<EvaluationComplete | null>(null);
  const [existante, setExistante] = useState(false);
  const [original, setOriginal] = useState("");
  const [choisi, setChoisi] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [supprimer, setSupprimer] = useState(false);
  const [apercu, setApercu] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);

  const rafraichir = () =>
    services
      .listerContenus()
      .then(async (l) => setListe(trierEvaluations(l, await services.compterSoumissions(identifiant, l.map((x) => x.id)))))
      .catch((e) => setMessage({ type: "erreur", texte: String(e) }));
  useEffect(() => void rafraichir(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const modifie = !!eval_ && ecrireEvaluation(eval_) !== original;
  useEffect(() => {
    if (!modifie) return undefined;
    const avertir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const ouvrir = (e: EvaluationComplete, dejaEnregistree: boolean) => {
    setEval(e);
    setExistante(dejaEnregistree);
    setOriginal(dejaEnregistree ? ecrireEvaluation(e) : "");
    setChoisi(e.contenu.elements[0]?.id ?? null);
    setMessage(null);
  };

  const charger = async (id: string) => {
    if (modifie && !window.confirm("Abandonner les modifications non enregistrées ?")) return;
    setMessage(null);
    const [contenu, corrige] = await Promise.all([services.lireContenu(id), services.lireCorrige(id)]);
    if (contenu) ouvrir({ id, contenu, corrige: corrige ?? { elements: {} } }, true);
  };

  const importer = async (f: File) => {
    try {
      const e = lireEvaluation(await f.text());
      const deja = liste.some((x) => x.id === e.id);
      ouvrir(e, false);
      setExistante(deja);
      setMessage({ type: "ok", texte: `« ${e.contenu.titre} » importée (${e.contenu.elements.length} éléments). ${deja ? "Elle remplacera l'évaluation existante du même identifiant à l'enregistrement." : "Vérifie, puis enregistre."}` });
    } catch (err) {
      setMessage({ type: "erreur", texte: err instanceof Error ? err.message : String(err) });
    }
  };

  const exporter = () => {
    if (!eval_) return;
    const url = URL.createObjectURL(new Blob([ecrireEvaluation(eval_)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `evaluation-${eval_.id || "nouvelle"}.json` }).click();
    URL.revokeObjectURL(url);
  };

  const enregistrer = async () => {
    if (!eval_) return;
    setMessage(null);
    let valide: EvaluationComplete;
    try {
      valide = lireEvaluation(ecrireEvaluation(eval_)); // mêmes vérifications que l'import
    } catch (e) {
      return setMessage({ type: "erreur", texte: e instanceof Error ? e.message : String(e) });
    }
    setEnCours(true);
    try {
      await services.enregistrerEvaluation(valide.id, valide.contenu, valide.corrige, identifiant);
      setOriginal(ecrireEvaluation(eval_));
      setExistante(true);
      setMessage({ type: "ok", texte: "Évaluation enregistrée." });
      await rafraichir();
    } catch (e) {
      setMessage({ type: "erreur", texte: e instanceof Error ? e.message : String(e) });
    } finally {
      setEnCours(false);
    }
  };

  const majContenu = (c: Partial<ContenuEvaluation>) => eval_ && setEval({ ...eval_, contenu: { ...eval_.contenu, ...c } });
  const elements = eval_?.contenu.elements ?? [];
  const element = elements.find((e) => e.id === choisi) ?? null;

  const ajouter = (type: Element["type"]) => {
    if (!eval_) return;
    const id = idLibre(elements, type === "question" ? "q" : type === "trace" ? "t" : "c");
    const e: Element =
      type === "question"
        ? { type, id, points: 1, enonce: "Qu'affiche ce code dans la console ?", code: "" }
        : type === "trace"
          ? { type, id, points: 2, code: "" }
          : { type, id, points: 5, enonce: "" };
    const corrige = (type === "question" ? { reponse: "" } : type === "trace" ? { portees: [{ nom: "globale", variables: [] }], etapes: [] } : {}) as CorrigeElement;
    setEval({ ...eval_, contenu: { ...eval_.contenu, elements: [...elements, e] }, corrige: { elements: { ...eval_.corrige.elements, [id]: corrige } } });
    setChoisi(id);
  };

  const majElement = (id: string, e: Partial<Element>, corrige?: object) => {
    if (!eval_) return;
    const nouvelId = (e.id ?? id) as string;
    const els = elements.map((x) => (x.id === id ? ({ ...x, ...e } as Element) : x));
    const cor = { ...eval_.corrige.elements };
    const ancien = cor[id];
    delete cor[id];
    cor[nouvelId] = { ...(ancien ?? {}), ...(corrige ?? {}) } as never;
    setEval({ ...eval_, contenu: { ...eval_.contenu, elements: els }, corrige: { elements: cor } });
    if (nouvelId !== id) setChoisi(nouvelId);
  };

  const deplacer = (i: number, d: -1 | 1) => {
    if (!eval_ || i + d < 0 || i + d >= elements.length) return;
    const els = [...elements];
    [els[i], els[i + d]] = [els[i + d], els[i]];
    majContenu({ elements: els });
  };

  const retirer = (id: string) => {
    if (!eval_) return;
    const cor = { ...eval_.corrige.elements };
    delete cor[id];
    setEval({ ...eval_, contenu: { ...eval_.contenu, elements: elements.filter((x) => x.id !== id) }, corrige: { elements: cor } });
    setChoisi(null);
  };

  const dupliquer = (id: string) => {
    if (!eval_) return;
    const e = elements.find((x) => x.id === id);
    if (!e) return;
    const nid = idLibre(elements, e.type === "question" ? "q" : e.type === "trace" ? "t" : "c");
    const i = elements.indexOf(e);
    const els = [...elements.slice(0, i + 1), { ...e, id: nid }, ...elements.slice(i + 1)];
    setEval({ ...eval_, contenu: { ...eval_.contenu, elements: els }, corrige: { elements: { ...eval_.corrige.elements, [nid]: JSON.parse(JSON.stringify(eval_.corrige.elements[id] ?? {})) } } });
    setChoisi(nid);
  };

  return (
    <div className={styles.pile}>
      <div className={styles.barreOutils}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Évaluation à modifier</span>
          <select value={existante && eval_ ? eval_.id : ""} onChange={(e) => e.target.value && void charger(e.target.value)}>
            <option value="">{liste.length ? "Choisis une évaluation…" : "Aucune évaluation enregistrée"}</option>
            {liste.map(({ id, contenu }) => (
              <option key={id} value={id}>
                {contenu.titre} ({id}) · {NATURES[contenu.nature]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => (!modifie || window.confirm("Abandonner les modifications non enregistrées ?")) && ouvrir(nouvelle(), false)}
        >
          ＋ Nouvelle évaluation
        </button>
        <button type="button" className="button button--secondary" onClick={() => fichier.current?.click()}>
          Importer un fichier JSON…
        </button>
        <input
          ref={fichier}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void importer(f);
          }}
        />
        <button type="button" className="button button--secondary" onClick={exporter} disabled={!eval_}>
          Exporter en JSON
        </button>
        <button type="button" className="button button--secondary" onClick={() => setApercu(true)} disabled={!eval_?.contenu.elements.length}>
          Aperçu étudiant·e
        </button>
      </div>
      {message && (
        <p className={message.type === "ok" ? styles.succesBloc : styles.erreurBloc} role={message.type === "ok" ? "status" : "alert"}>
          {message.texte}
        </p>
      )}
      {!eval_ ? (
        <p className={styles.discret}>Choisis une évaluation, crée-en une nouvelle ou importe un fichier JSON (une évaluation complète, réponses comprises).</p>
      ) : (
        <>
          <section className={styles.carte} aria-labelledby="config-titre">
            <h2 id="config-titre">Configuration</h2>
            <div className={styles.grilleConfig}>
              <label className={styles.champ}>
                <span className={styles.libelle}>Identifiant</span>
                <input
                  value={eval_.id}
                  disabled={existante}
                  placeholder="ex. r04, intra"
                  onChange={(e) => setEval({ ...eval_, id: e.target.value.toLowerCase() })}
                  aria-invalid={!!eval_.id && !ID_EVALUATION.test(eval_.id)}
                />
              </label>
              <label className={clsx(styles.champ, styles.large)}>
                <span className={styles.libelle}>Titre</span>
                <input value={eval_.contenu.titre} onChange={(e) => majContenu({ titre: e.target.value })} />
              </label>
              <label className={styles.champ}>
                <span className={styles.libelle}>Catégorie</span>
                <select value={eval_.contenu.categorie} onChange={(e) => majContenu({ categorie: e.target.value as Categorie })}>
                  {Object.entries(CATEGORIES).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.champ}>
                <span className={styles.libelle}>Nature</span>
                <select value={eval_.contenu.nature} onChange={(e) => majContenu({ nature: e.target.value as Nature })}>
                  <option value="sommative">Sommative</option>
                  <option value="formative">Formative</option>
                </select>
              </label>
              <label className={styles.champ}>
                <span className={styles.libelle}>Durée prévue (min, optionnelle)</span>
                <input
                  inputMode="numeric"
                  value={eval_.contenu.dureeMin ?? ""}
                  onChange={(e) => majContenu({ dureeMin: e.target.value.trim() === "" ? null : Number(e.target.value.replace(/\D/g, "")) || null })}
                />
              </label>
            </div>
            <label className={styles.champ}>
              <span className={styles.libelle}>Consignes</span>
              <textarea rows={2} value={eval_.contenu.consignes} onChange={(e) => majContenu({ consignes: e.target.value })} />
            </label>
            <label className={styles.caseLigne}>
              <input type="checkbox" checked={eval_.contenu.revelerReponses} onChange={(e) => majContenu({ revelerReponses: e.target.checked })} />
              <span>
                Montrer les réponses attendues après la soumission
                <br />
                <span className={styles.discret}>Conseillé pour un contrôle ; décoché d'habitude pour l'intra et le final.</span>
              </span>
            </label>
            <p className={styles.discret}>
              La durée prévue est montrée aux étudiant·es comme repère. Aucune minuterie : c'est toi qui clôtures l'évaluation. <EtiquetteNature nature={eval_.contenu.nature} />
            </p>
          </section>
          <div className={styles.dispositionEditeur}>
            <section className={styles.carte} aria-labelledby="elements-titre">
              <div className={styles.entete}>
                <h2 id="elements-titre">Éléments</h2>
                <span>
                  <strong>{totalPoints(elements)}</strong> points
                </span>
              </div>
              <ol className={styles.listeElements}>
                {elements.map((e, i) => (
                  <li key={e.id} className={clsx(e.id === choisi && styles.elementChoisi)}>
                    <button type="button" className={styles.boutonElement} onClick={() => setChoisi(e.id)} aria-current={e.id === choisi}>
                      <strong>
                        {i + 1} · {e.id}
                      </strong>
                      <span className={styles.discret}>
                        {libelleGenre(e)} · {e.points} pt
                      </span>
                    </button>
                    <span className={styles.ordre}>
                      <button type="button" className={styles.mini} aria-label={`Monter ${e.id}`} onClick={() => deplacer(i, -1)} disabled={i === 0}>
                        ↑
                      </button>
                      <button type="button" className={styles.mini} aria-label={`Descendre ${e.id}`} onClick={() => deplacer(i, 1)} disabled={i === elements.length - 1}>
                        ↓
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
              <div className={styles.surtitre}>Ajouter</div>
              <div className={styles.grilleAjout}>
                <button type="button" className="button button--sm button--secondary" onClick={() => ajouter("question")}>
                  ＋ Question
                </button>
                <button type="button" className="button button--sm button--secondary" onClick={() => ajouter("trace")}>
                  ＋ Trace
                </button>
                <button type="button" className="button button--sm button--secondary" onClick={() => ajouter("code")}>
                  ＋ Code
                </button>
              </div>
            </section>
            {element ? (
              <EditionElement
                key={element.id}
                element={element}
                corrige={eval_.corrige.elements[element.id]}
                index={elements.indexOf(element)}
                onChange={(e, c) => majElement(element.id, e, c)}
                onDupliquer={() => dupliquer(element.id)}
                onRetirer={() => retirer(element.id)}
              />
            ) : (
              <section className={styles.carte}>
                <p className={styles.discret}>Choisis un élément dans la liste, ou ajoutes-en un.</p>
              </section>
            )}
          </div>
          <div className={styles.barreEnregistrer}>
            <span className={modifie ? styles.nonEnregistre : styles.discret}>{modifie ? "● Modifications non enregistrées" : existante ? "Enregistrée" : "Nouvelle évaluation"}</span>
            <span className={styles.espace} />
            {existante && (
              <button type="button" className="button button--outline button--danger" onClick={() => setSupprimer(true)}>
                Supprimer…
              </button>
            )}
            <button type="button" className="button button--primary" disabled={enCours || (!modifie && existante)} onClick={() => void enregistrer()}>
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </>
      )}
      {apercu && eval_ && <Apercu contenu={eval_.contenu} corrige={eval_.corrige} onFermer={() => setApercu(false)} />}
      {supprimer && eval_ && (
        <div className={styles.fondModal} role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="suppr-titre" className={styles.modal}>
            <h2 id="suppr-titre">Supprimer « {eval_.contenu.titre} » ?</h2>
            <p>Le contenu et le corrigé seront supprimés. Les soumissions déjà reçues restent (elles contiennent une copie du contenu).</p>
            <p className={styles.discret}>Exporte-la d'abord en JSON si tu veux pouvoir la réimporter.</p>
            <div className={styles.actionsModal}>
              <button type="button" className="button button--secondary" onClick={() => setSupprimer(false)}>
                Annuler
              </button>
              <button
                type="button"
                className="button button--danger"
                onClick={() => {
                  setSupprimer(false);
                  void services
                    .supprimerEvaluation(eval_.id)
                    .then(() => {
                      setEval(null);
                      setMessage({ type: "ok", texte: "Évaluation supprimée." });
                      return rafraichir();
                    })
                    .catch((e) => setMessage({ type: "erreur", texte: String(e) }));
                }}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Code Python : la même fenêtre que les exercices (numéros de ligne, Tab = 4 espaces). */
function ChampCode({ libelle, valeur, onChange }: { libelle: string; valeur: string; onChange: (texte: string) => void }): JSX.Element {
  return (
    // Pas .champ : ses styles de textarea décaleraient le texte par rapport aux numéros de ligne.
    <div className={styles.champEditeur}>
      <span className={styles.libelle}>{libelle}</span>
      <EditeurCode titre="Python" etiquette={libelle} valeur={valeur} onChange={onChange} numeros colore />
    </div>
  );
}

/** Texte en Markdown, avec bascule vers le rendu que verra l'étudiant·e. */
function ChampMarkdown({ libelle, valeur, onChange }: { libelle: string; valeur: string; onChange: (texte: string) => void }): JSX.Element {
  const [apercu, setApercu] = useState(false);
  return (
    <div className={styles.champ}>
      <span className={styles.actionsLigne}>
        <span className={styles.libelle}>{libelle}</span>
        <button type="button" className="button button--sm button--secondary" aria-pressed={apercu} onClick={() => setApercu(!apercu)}>
          {apercu ? "Modifier" : "Aperçu"}
        </button>
      </span>
      {apercu ? (
        <div className={styles.enonce}>{valeur.trim() ? texteMd(valeur) : <span className={styles.discret}>Rien à afficher.</span>}</div>
      ) : (
        <textarea aria-label={libelle} rows={3} value={valeur} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

function EditionElement({
  element,
  corrige,
  index,
  onChange,
  onDupliquer,
  onRetirer,
}: {
  element: Element;
  corrige: unknown;
  index: number;
  onChange: (e: Partial<Element>, corrige?: object) => void;
  onDupliquer: () => void;
  onRetirer: () => void;
}): JSX.Element {
  const [id, setId] = useState(element.id);
  const [points, setPoints] = useState(String(element.points));
  return (
    <section className={styles.carte} aria-labelledby="edition-titre">
      <div className={styles.entete}>
        <h2 id="edition-titre">
          Élément {index + 1} · {libelleGenre(element)}
        </h2>
        <span className={styles.actionsLigne}>
          <button type="button" className="button button--sm button--secondary" onClick={onDupliquer}>
            Dupliquer
          </button>
          <button type="button" className="button button--sm button--outline button--danger" onClick={onRetirer}>
            Retirer
          </button>
        </span>
      </div>
      <div className={styles.grilleConfig}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Identifiant</span>
          <input
            value={id}
            onChange={(e) => setId(e.target.value.toLowerCase())}
            onBlur={() => /^[a-z0-9-]{1,40}$/.test(id) ? onChange({ id }) : setId(element.id)}
          />
        </label>
        <label className={styles.champ}>
          <span className={styles.libelle}>Points</span>
          <input
            type="number"
            min={0.25}
            max={100}
            step={0.25}
            value={points}
            onChange={(e) => {
              setPoints(e.target.value);
              const n = Number(e.target.value);
              if (n > 0 && n <= 100) onChange({ points: n });
            }}
            // Saisie vide ou hors limites : on réaffiche la valeur conservée.
            onBlur={() => setPoints(String(element.points))}
          />
        </label>
        {element.type === "trace" && (
          <label className={clsx(styles.champ, styles.large)}>
            <span className={styles.libelle}>Titre (optionnel)</span>
            <input value={element.titre ?? ""} onChange={(e) => onChange({ titre: e.target.value || undefined })} />
          </label>
        )}
      </div>
      <ChampMarkdown libelle={`Énoncé (markdown)${element.type === "code" ? "" : " · optionnel"}`} valeur={element.enonce ?? ""} onChange={(enonce) => onChange({ enonce })} />
      {element.type === "question" && <EditionQuestion element={element} corrige={(corrige ?? { reponse: "" }) as CorrigeQuestion} onChange={onChange} />}
      {element.type === "trace" && <EditionTraceVersions element={element} corrige={(corrige ?? { portees: [], etapes: [] }) as CorrigeTrace} onChange={onChange} />}
      {element.type === "code" && (
        <ChampCode libelle="Code de départ (optionnel, déjà inscrit dans la zone de l'étudiant·e)" valeur={element.depart ?? ""} onChange={(depart) => onChange({ depart: depart || undefined })} />
      )}
      {element.type === "code" && <EditionCode corrige={(corrige ?? {}) as CorrigeCode} onChange={onChange} />}
    </section>
  );
}

function EditionQuestion({ element, corrige, onChange }: { element: Extract<Element, { type: "question" }>; corrige: CorrigeQuestion; onChange: (e: Partial<Element>, c?: object) => void }): JSX.Element {
  // Versions : une question peut avoir plusieurs variantes (même notion, code différent). Sans variantes, une seule
  // « version » qui vit directement dans l'élément et le corrigé.
  const versions = element.variantes?.length ?? 0;
  const [v, setV] = useState(0);
  const vue = versions ? element.variantes![v] ?? {} : element;
  const cor = (versions ? corrige.variantes?.[v] : corrige) ?? { reponse: "" };
  const [acceptees, setAcceptees] = useState((cor.acceptees ?? []).join("\n"));
  useEffect(() => {
    setAcceptees((cor.acceptees ?? []).join("\n"));
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps

  const majVue = (x: { code?: string }) => {
    if (!versions) return onChange(x);
    onChange({ variantes: element.variantes!.map((y, i) => (i === v ? { ...y, ...x } : y)) });
  };
  const majCor = (x: { reponse?: string; acceptees?: string[]; explication?: string }) => {
    if (!versions) return onChange({}, x);
    const liste = Array.from({ length: versions }, (_, i) => corrige.variantes?.[i] ?? { reponse: "" });
    liste[v] = { ...liste[v], ...x };
    onChange({}, { variantes: liste, reponse: liste[0].reponse });
  };
  const ajouterVersion = () => {
    const vues = versions ? element.variantes! : [{ ...(element.code ? { code: element.code } : {}) }];
    const cors = versions ? Array.from({ length: versions }, (_, i) => corrige.variantes?.[i] ?? { reponse: "" }) : [{ reponse: corrige.reponse, acceptees: corrige.acceptees, explication: corrige.explication }];
    onChange({ variantes: [...vues, { ...vues[vues.length - 1] }], code: undefined }, { variantes: [...cors, { ...cors[cors.length - 1] }] });
    setV(vues.length);
  };
  const retirerVersion = () => {
    if (versions < 2) return;
    onChange({ variantes: element.variantes!.filter((_, i) => i !== v) }, { variantes: (corrige.variantes ?? []).filter((_, i) => i !== v) });
    setV(0);
  };

  return (
    <>
      <div className={styles.actionsLigne}>
        <span className={styles.libelle}>Versions</span>
        {versions ? (
          Array.from({ length: versions }, (_, i) => (
            <button key={i} type="button" aria-pressed={v === i} className={clsx(styles.pastille, v === i && styles.pastilleActive)} onClick={() => setV(i)}>
              Version {i + 1}
            </button>
          ))
        ) : (
          <span className={styles.discret}>une seule</span>
        )}
        <button type="button" className="button button--sm button--secondary" onClick={ajouterVersion}>
          ＋ Ajouter une version
        </button>
        {versions > 1 && (
          <button type="button" className="button button--sm button--outline button--danger" onClick={retirerVersion}>
            Retirer la version {v + 1}
          </button>
        )}
      </div>
      {versions > 0 && <p className={styles.discret}>Chaque étudiant·e reçoit une version (la même pour toutes les questions), tirée de son compte.</p>}
      <ChampCode key={`code-${v}`} libelle={`Code Python ${versions ? `(version ${v + 1})` : "(optionnel)"}`} valeur={vue.code ?? ""} onChange={(code) => majVue({ code })} />
      <ChampCode
        libelle="Code exécuté avant, sans être affiché (optionnel) : données déjà présentées dans les consignes, nécessaires au pas à pas"
        valeur={element.prealable ?? ""}
        onChange={(prealable) => onChange({ prealable: prealable || undefined })}
      />
      <div className={styles.deuxColonnes}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Réponse attendue</span>
          <textarea className={styles.zoneCode} rows={2} value={cor.reponse} onChange={(e) => majCor({ reponse: e.target.value })} />
        </label>
        <label className={styles.champ}>
          <span className={styles.libelle}>Autres réponses acceptées (une par ligne)</span>
          <textarea
            className={styles.zoneCode}
            rows={2}
            value={acceptees}
            onChange={(e) => {
              setAcceptees(e.target.value);
              majCor({ acceptees: lignes(e.target.value) });
            }}
          />
        </label>
      </div>
      <label className={styles.champ}>
        <span className={styles.libelle}>Explication (montrée après la soumission si l'option est cochée)</span>
        <textarea rows={6} value={cor.explication ?? ""} onChange={(e) => majCor({ explication: e.target.value })} />
      </label>
    </>
  );
}

/** Choix de la version d'une trace qui en a plusieurs : on édite une version à la fois. */
function EditionTraceVersions({ element, corrige, onChange }: { element: Extract<Element, { type: "trace" }>; corrige: CorrigeTrace; onChange: (e: Partial<Element>, c?: object) => void }): JSX.Element {
  const [v, setV] = useState(0);
  const versions = element.variantes;
  if (!versions?.length) return <EditionTrace element={element} corrige={corrige} onChange={onChange} />;
  const solutions = versions.map((_, i) => corrige.variantes?.[i] ?? { portees: [], etapes: [] });
  const changer = (e: Partial<Element>, c?: object) => {
    const code = (e as { code?: string }).code;
    const vues = code === undefined ? undefined : versions.map((x, i) => (i === v ? { ...x, code } : x));
    const liste = c && solutions.map((x, i) => (i === v ? { ...x, ...c } : x));
    // Les champs hors versions restent ceux de la version 1.
    onChange(vues ? { variantes: vues, code: vues[0].code ?? element.code } : {}, liste && { ...liste[0], variantes: liste });
  };
  return (
    <>
      <div className={styles.actionsLigne}>
        <span className={styles.libelle}>Versions</span>
        {versions.map((_, i) => (
          <button key={i} type="button" aria-pressed={v === i} className={clsx(styles.pastille, v === i && styles.pastilleActive)} onClick={() => setV(i)}>
            Version {i + 1}
          </button>
        ))}
      </div>
      <EditionTrace key={v} element={{ ...element, code: versions[v].code ?? element.code }} corrige={solutions[v]} onChange={changer} />
    </>
  );
}

function EditionTrace({ element, corrige, onChange }: { element: Extract<Element, { type: "trace" }>; corrige: CorrigeTrace; onChange: (e: Partial<Element>, c?: object) => void }): JSX.Element {
  const [etat, setEtat] = useState<"calcul" | "pret" | "erreur">("pret");
  const [erreur, setErreur] = useState("");
  // Valeurs du dernier rendu : le calcul se termine après d'autres modifications (points, explication…).
  const actuel = useRef({ corrige, onChange });
  actuel.current = { corrige, onChange };

  // La solution suit le code : recalculée après une courte pause dans la frappe, et à l'ouverture de l'élément.
  useEffect(() => {
    const code = nettoyerCode(element.code);
    if (!code.trim()) return setEtat("pret");
    let annule = false;
    setEtat("calcul");
    const minuterie = window.setTimeout(() => {
      const echouer = (e: unknown) => {
        setErreur(e instanceof Error ? e.message : String(e));
        setEtat("erreur");
      };
      executerPython({ code }).then(
        (brut) => {
          if (annule) return;
          try {
            const solution = solutionDepuis(brut, code);
            if (!memeSolution(solution, actuel.current.corrige)) actuel.current.onChange({}, solution);
            setEtat("pret");
          } catch (e) {
            // Programme en erreur : aucune solution ne vaut pour ce code.
            actuel.current.onChange({}, { portees: [], etapes: [] });
            echouer(e);
          }
        },
        // Python indisponible (hors ligne…) : la solution déjà enregistrée reste.
        (e) => !annule && echouer(e),
      );
    }, 800);
    return () => {
      annule = true;
      window.clearTimeout(minuterie);
    };
  }, [element.code]);

  const colonnes = corrige.portees.flatMap((p) => p.variables.map((v, i) => ({ portee: p.nom, variable: v, i })));
  return (
    <>
      {/* Code modifié : l'ancienne solution est retirée tout de suite, pour ne jamais être enregistrée avec lui. */}
      <ChampCode libelle="Code Python de la trace" valeur={element.code} onChange={(code) => onChange({ code }, { portees: [], etapes: [] })} />
      <div className={styles.champ}>
        <span className={styles.libelle}>Solution (calculée à partir du code)</span>
        <span role="status" className={etat === "erreur" ? styles.erreurTexte : styles.discret}>
          {etat === "calcul" ? "Calcul en cours… (le premier charge Python, environ 10 Mo)" : etat === "erreur" ? `Impossible de calculer la trace : ${erreur}` : ""}
        </span>
        {corrige.etapes.length > 0 && (
          <div className={styles.tableauDefilant}>
            <table className={styles.tableau}>
              <thead>
                <tr>
                  <th># ligne</th>
                  <th>contexte</th>
                  {colonnes.map((c) => (
                    <th key={`${c.portee}.${c.variable}`}>{c.portee === "globale" ? c.variable : `${c.portee} · ${c.variable}`}</th>
                  ))}
                  <th>affichage</th>
                </tr>
              </thead>
              <tbody>
                {corrige.etapes.map((e, k) => (
                  <tr key={k}>
                    <td>{e.ligne}</td>
                    <td>{e.contexte}</td>
                    {colonnes.map((c) => (
                      <td key={`${c.portee}.${c.variable}`}>
                        <code>{e.valeurs[c.portee]?.[c.i] ?? "/"}</code>
                      </td>
                    ))}
                    <td style={{ whiteSpace: "pre-wrap" }}>{e.affichage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <label className={styles.champ}>
        <span className={styles.libelle}>Explication (montrée après la soumission si l'option est cochée)</span>
        <textarea rows={2} value={corrige.explication ?? ""} onChange={(e) => onChange({}, { explication: e.target.value })} />
      </label>
    </>
  );
}

function EditionCode({ corrige, onChange }: { corrige: CorrigeCode; onChange: (e: Partial<Element>, c?: object) => void }): JSX.Element {
  return (
    <>
      <ChampCode libelle="Solution possible" valeur={corrige.solution ?? ""} onChange={(solution) => onChange({}, { solution })} />
      <label className={styles.champ}>
        <span className={styles.libelle}>Grille de correction (pour toi seulement)</span>
        <textarea rows={3} value={corrige.grille ?? ""} onChange={(e) => onChange({}, { grille: e.target.value })} />
      </label>
    </>
  );
}
