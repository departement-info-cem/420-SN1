/**
 * Éditeur d'un questionnaire d'auto-évaluation, sur le modèle de l'éditeur d'évaluations (../Evaluations/Editeur.tsx) :
 * mêmes champs, même disposition, même enregistrement direct. En plus : chaque réponse modifiée est comparée à ce que
 * Python affiche, et l'enregistrement est bloqué tant qu'elles ne concordent pas (brouillon.ts, problemes).
 */
import React, { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useHistory } from "@docusaurus/router";
import { chargerServices } from "../Compte/CompteContext";
import ConsoleReponse from "../ConsoleReponse";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { ChampCode, ChampMarkdown } from "../Evaluations/Champs";
import styles from "../Evaluations/Evaluations.module.css";
import { NOTIONS } from "../../data/notions";
import { notionDe } from "../Notions/carte";
import { lienMatiere } from "../Notions/mesNotions";
import { TITRES } from "../Notions/rencontres";
import { idQuestionnaire, RENCONTRES_QUESTIONNAIRE } from "../Notions/sources";
import { questionsActives, variantesActives } from "../ValidationConnaissances/correction";
import { TableauDonnees } from "../ValidationConnaissances/Question";
import couleurs from "../ValidationConnaissances/styles.module.css";
import type { Questionnaire, QuestionValidation, Variante } from "../ValidationConnaissances/types";
import { retenirVersion, versionEnregistree } from "../ValidationConnaissances/version";
import Apercu from "./Apercu";
import {
  ajouterQuestion,
  ajouterVariante,
  ajouterVersion,
  avecTableaux,
  basculerQuestion,
  basculerVariante,
  basculerVersion,
  deplacerQuestion,
  dupliquerQuestion,
  etatDonnees,
  etatVariante,
  modifierQuestion,
  modifierVariante,
  modifierVersion,
  ouvrir,
  problemes,
  prochainProgramme,
  programme,
  programmeTableau,
  versionRetiree,
  type EtatVariante,
  type Probleme,
  type Sorties,
} from "./brouillon";
import { PAGE } from "./Liste";
import { usePython } from "./usePython";
import propres from "./AutoEvaluations.module.css";

const ABANDON = "Abandonner les modifications non enregistrées ?";
const LEGENDE: [EtatVariante, string][] = [
  ["verifiee", "vérifiée avec Python"],
  ["a-verifier", "vérification en cours"],
  ["differente", "à corriger"],
  ["retiree", "retirée : plus posée, mais garde son numéro"],
];
const NOMS_ETATS: Record<EtatVariante, string> = {
  verifiee: "vérifiée",
  "a-verifier": "vérification en cours",
  differente: "réponse différente de Python",
  erreur: "code en erreur",
  incomplete: "incomplète",
  retiree: "retirée",
};
const lignes = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
const pluriel = (n: number, nom: string) => `${n} ${nom}${n > 1 ? "s" : ""}`;

interface Props {
  rencontre: number;
  identifiant: string;
  questionDemandee: string | null;
  varianteDemandee: number;
}

export default function Editeur({ rencontre, identifiant, questionDemandee, varianteDemandee }: Props): JSX.Element {
  const history = useHistory();
  const [q, setQ] = useState<Questionnaire | null>(null);
  const [original, setOriginal] = useState<Questionnaire | null>(null);
  /** Heure de la version modifiée (null : pas encore lue), pour reconnaître l'enregistrement d'un·e collègue. */
  const [base, setBase] = useState<number | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [v, setV] = useState(0);
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [apercu, setApercu] = useState(false);

  useEffect(() => {
    let annule = false;
    versionEnregistree(idQuestionnaire(rencontre), true).then(
        ({ questionnaire, majLe }) => {
          if (annule) return;
          const ouvert = ouvrir(questionnaire);
          const question = ouvert.questions.find((x) => x.id === questionDemandee) ?? ouvert.questions[0];
          setQ(ouvert);
          setOriginal(ouvert);
          setBase(majLe);
          setChoisie(question?.id ?? null);
          setV(question?.variantes[varianteDemandee] ? varianteDemandee : 0);
        },
        (e) => !annule && setMessage({ type: "erreur", texte: signalerErreur("autoevaluations.ouvrir", e, { annonce: false }) }),
      );
    return () => {
      annule = true;
    };
  }, [rencontre]); // eslint-disable-line react-hooks/exhaustive-deps

  const { sorties, panne, reessayer } = usePython(useCallback((s: Sorties) => (q && original ? prochainProgramme(q, original, s, choisie) : null), [q, original, choisie]));

  const complet = useMemo(() => q && avecTableaux(q, sorties), [q, sorties]);
  const modifie = useMemo(() => !!q && JSON.stringify(q) !== JSON.stringify(original), [q, original]);
  const bloque = useMemo(() => (q && original && modifie ? problemes(q, original, sorties, NOTIONS[rencontre]) : []), [q, original, sorties, modifie, rencontre]);
  useEffect(() => {
    if (!modifie) return undefined;
    const avertir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const exporter = () => {
    if (!complet) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(complet, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `auto-evaluation-${complet.id}.json` }).click();
    URL.revokeObjectURL(url);
  };

  const enregistrer = async () => {
    if (!complet || bloque.length) return;
    setMessage(null);
    setEnCours(true);
    try {
      const services = await chargerServices();
      const r = await services.enregistrerQuestionnaire(complet.id, JSON.stringify(complet), identifiant, base);
      if ("conflit" in r) {
        setMessage({
          type: "erreur",
          texte: `${r.conflit?.majPar ?? "Un·e collègue"} a enregistré ce questionnaire pendant que tu le modifiais : rien n'a été enregistré. Exporte tes modifications en JSON pour les garder, puis recharge la page pour partir de sa version.`,
        });
        return;
      }
      setQ((actuel) => (actuel === q ? complet : actuel));
      setOriginal(complet);
      setBase(r.enregistre.majLe);
      retenirVersion({ questionnaire: complet, majLe: r.enregistre.majLe, majPar: r.enregistre.majPar });
      setMessage({ type: "ok", texte: "Questionnaire enregistré : il est en ligne pour tous les groupes." });
    } catch (e) {
      setMessage({ type: "erreur", texte: signalerErreur("autoevaluations.enregistrer", e, { annonce: false }) });
    } finally {
      setEnCours(false);
    }
  };

  const choisir = (id: string | null, variante = 0) => {
    setChoisie(id);
    // Questionnaire à versions : la version affichée reste la même d'une question à l'autre.
    if (!q?.versions || variante) setV(variante);
  };
  const voir = (p: Probleme) => {
    if (p.version !== undefined) setV(p.version);
    if (p.questionId) {
      setChoisie(p.questionId);
      if (p.variante !== undefined) setV(p.variante);
    }
    window.setTimeout(() => document.getElementById(p.questionId ? "edition-titre" : p.version !== undefined ? "donnees-titre" : "config-titre")?.scrollIntoView({ block: "center" }), 0);
  };

  const question = q?.questions.find((x) => x.id === choisie) ?? null;
  const questionsPosees = q ? questionsActives(q) : [];

  return (
    <div className={styles.pile}>
      <div className={styles.barreOutils}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Questionnaire à modifier</span>
          <select
            value={rencontre}
            onChange={(e) => {
              if (!modifie || window.confirm(ABANDON)) history.push({ search: `?rencontre=${e.target.value}` });
            }}
          >
            {RENCONTRES_QUESTIONNAIRE.map((r) => (
              <option key={r} value={r}>
                Rencontre {r} · {TITRES[r]}
              </option>
            ))}
          </select>
        </label>
        <Link className="button button--secondary" to={PAGE} onClick={(e) => modifie && !window.confirm(ABANDON) && e.preventDefault()}>
          Tous les questionnaires
        </Link>
        <button type="button" className="button button--secondary" onClick={exporter} disabled={!q}>
          Exporter en JSON
        </button>
        <button type="button" className="button button--secondary" onClick={() => setApercu(true)} disabled={!questionsPosees.length}>
          Aperçu étudiant·e
        </button>
      </div>
      {message && (
        <p className={message.type === "ok" ? styles.succesBloc : styles.erreurBloc} role={message.type === "ok" ? "status" : "alert"}>
          {message.texte}
        </p>
      )}
      {panne && (
        <p className={styles.erreurBloc} role="alert">
          {panne} Sans Python, les réponses modifiées ne peuvent pas être vérifiées ni enregistrées.{" "}
          <button type="button" className="button button--sm button--secondary" onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}
      {!q || !original || !complet ? (
        !message && <p>Chargement…</p>
      ) : (
        <>
          <Configuration q={q} onChange={setQ} />
          {q.versions && <DonneesCommunes q={q} complet={complet} original={original} sorties={sorties} v={v} setV={setV} onChange={setQ} />}
          <div className={styles.dispositionEditeur}>
            <section className={styles.carte} aria-labelledby="questions-titre">
              <div className={styles.entete}>
                <h2 id="questions-titre">Questions</h2>
                <span>
                  <strong>{questionsPosees.reduce((n, x) => n + variantesActives(x).length, 0)}</strong> variantes
                </span>
              </div>
              <ol className={styles.listeElements}>
                {q.questions.map((x, i) => (
                  <li key={x.id} className={clsx(x.id === choisie && styles.elementChoisi)}>
                    <button type="button" className={styles.boutonElement} onClick={() => choisir(x.id)} aria-current={x.id === choisie}>
                      <strong className={clsx(x.retiree && propres.retiree)}>
                        {i + 1} · {x.notion || "Nouvelle question"}
                      </strong>
                      <span className={styles.discret}>
                        {x.retiree ? "Retirée · " : ""}
                        {x.defi ? "Défi · " : ""}
                        {pluriel(variantesActives(x).length, "variante")}
                        {(x.nombre ?? 1) > 1 ? ` · ${x.nombre} par tentative` : ""}
                      </span>
                    </button>
                    <span className={styles.ordre}>
                      <button type="button" className={styles.mini} aria-label={`Monter la question ${i + 1}`} onClick={() => setQ(deplacerQuestion(q, i, -1))} disabled={i === 0}>
                        ↑
                      </button>
                      <button type="button" className={styles.mini} aria-label={`Descendre la question ${i + 1}`} onClick={() => setQ(deplacerQuestion(q, i, 1))} disabled={i === q.questions.length - 1}>
                        ↓
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
              <div className={styles.surtitre}>Ajouter</div>
              <div className={propres.ajoutDouble}>
                {[false, true].map((defi) => (
                  <button
                    key={String(defi)}
                    type="button"
                    className="button button--sm button--secondary"
                    title={defi ? "Question qui combine plusieurs notions, posée à la fin" : undefined}
                    onClick={() => {
                      const r = ajouterQuestion(q, defi);
                      setQ(r.questionnaire);
                      choisir(r.id);
                    }}
                  >
                    ＋ {defi ? "Défi" : "Question"}
                  </button>
                ))}
              </div>
            </section>
            {question ? (
              <EditionQuestion
                key={question.id}
                q={q}
                question={question}
                original={original}
                sorties={sorties}
                rencontre={rencontre}
                v={Math.min(v, question.variantes.length - 1)}
                setV={setV}
                onChange={setQ}
                onDupliquer={() => {
                  const r = dupliquerQuestion(q, question.id);
                  setQ(r.questionnaire);
                  choisir(r.id);
                }}
              />
            ) : (
              <section className={styles.carte}>
                <p className={styles.discret}>Choisis une question dans la liste, ou ajoutes-en une.</p>
              </section>
            )}
          </div>
          <div className={styles.barreEnregistrer}>
            <span className={modifie ? styles.nonEnregistre : styles.discret} role="status">
              {!modifie
                ? "Enregistré"
                : bloque.length
                  ? `● Enregistrement bloqué : ${bloque[0].texte}${bloque.length > 1 ? ` (et ${pluriel(bloque.length - 1, "autre")})` : ""}`
                  : "● Modifications non enregistrées"}
            </span>
            <span className={styles.espace} />
            {bloque.length > 0 && (
              <button type="button" className="button button--sm button--secondary" onClick={() => voir(bloque[0])}>
                Voir
              </button>
            )}
            <button type="button" className="button button--primary" disabled={enCours || !modifie || bloque.length > 0} onClick={() => void enregistrer()}>
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </>
      )}
      {apercu && complet && <Apercu questionnaire={complet} rencontre={rencontre} depart={question ? { question: question.id, variante: v } : null} onFermer={() => setApercu(false)} />}
    </div>
  );
}

function Configuration({ q, onChange }: { q: Questionnaire; onChange: (q: Questionnaire) => void }): JSX.Element {
  const [seuil, setSeuil] = useState(String(q.seuilReussite ?? 90));
  return (
    <details className={styles.carte} style={{ display: "block" }}>
      <summary id="config-titre" className={propres.titreRepli}>
        Configuration
      </summary>
      <div className={propres.corpsRepli}>
        <div className={styles.grilleConfig}>
          <label className={clsx(styles.champ, styles.large)}>
            <span className={styles.libelle}>Titre</span>
            <input value={q.titre} onChange={(e) => onChange({ ...q, titre: e.target.value })} />
          </label>
          <label className={styles.champ}>
            <span className={styles.libelle}>Seuil de réussite (%)</span>
            <input
              type="number"
              min={1}
              max={100}
              value={seuil}
              onChange={(e) => {
                setSeuil(e.target.value);
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1 && n <= 100) onChange({ ...q, seuilReussite: n });
              }}
              // Saisie vide ou hors limites : on réaffiche la valeur conservée.
              onBlur={() => setSeuil(String(q.seuilReussite ?? 90))}
            />
          </label>
          <label className={styles.champ}>
            <span className={styles.libelle}>Durée annoncée (optionnelle)</span>
            <input value={q.duree ?? ""} placeholder="calculée d'après les questions" onChange={(e) => onChange({ ...q, duree: e.target.value || undefined })} />
          </label>
        </div>
        <ChampMarkdown libelle="Consignes (markdown)" valeur={q.consignes ?? ""} onChange={(consignes) => onChange({ ...q, consignes: consignes || undefined })} />
      </div>
    </details>
  );
}

/** Questionnaire à versions (R11) : les données sur lesquelles portent toutes les questions d'une tentative. */
function DonneesCommunes({
  q,
  complet,
  original,
  sorties,
  v,
  setV,
  onChange,
}: {
  q: Questionnaire;
  complet: Questionnaire;
  original: Questionnaire;
  sorties: Sorties;
  v: number;
  setV: (v: number) => void;
  onChange: (q: Questionnaire) => void;
}): JSX.Element {
  const p = q.versions![v] ?? q.versions![0];
  const etat = etatDonnees(q, v, original, sorties);
  const tableau = complet.versions![v]?.tableau;
  const retiree = versionRetiree(q, v);
  const restantes = q.versions!.filter((_, i) => !versionRetiree(q, i)).length;
  return (
    <section className={styles.carte} aria-labelledby="donnees-titre">
      <h2 id="donnees-titre">Données communes</h2>
      <div className={styles.actionsLigne}>
        <span className={styles.libelle}>Versions</span>
        {q.versions!.map((_, i) => (
          <button key={i} type="button" aria-pressed={v === i} className={clsx(styles.pastille, v === i && styles.pastilleActive)} onClick={() => setV(i)}>
            <span className={clsx(versionRetiree(q, i) && propres.retiree)}>Version {i + 1}</span>
          </button>
        ))}
        <button
          type="button"
          className="button button--sm button--secondary"
          onClick={() => {
            onChange(ajouterVersion(q, v));
            setV(q.versions!.length);
          }}
        >
          ＋ Ajouter une version
        </button>
        {(retiree || restantes > 1) && (
          <button
            type="button"
            className={clsx("button button--sm", retiree ? "button--secondary" : "button--outline button--danger")}
            onClick={() => {
              const suivant = basculerVersion(q, v, original);
              onChange(suivant);
              if (v >= suivant.versions!.length) setV(suivant.versions!.length - 1);
            }}
          >
            {retiree ? "Remettre" : "Retirer"} la version {v + 1}
          </button>
        )}
      </div>
      <p className={styles.discret}>Une tentative utilise les mêmes données du début à la fin : chaque version a sa variante de chaque question. Une nouvelle version est une copie de celle affichée, à modifier.</p>
      <label className={styles.champ}>
        <span className={styles.libelle}>Titre des données (version {v + 1})</span>
        <input value={p.titre} onChange={(e) => onChange(modifierVersion(q, v, { titre: e.target.value }))} />
      </label>
      <ChampCode key={`donnees-${v}`} libelle={`Code Python qui crée les données (version ${v + 1})`} valeur={p.code} onChange={(code) => onChange(modifierVersion(q, v, { code }))} />
      {tableau && (
        <div className={couleurs.couleurs}>
          {etat === "erreur" ? (
            <p className={styles.erreurBloc} role="alert">
              Impossible de créer le tableau avec {p.tableau!.expression} : {sorties.get(programmeTableau(p))?.texte}
            </p>
          ) : (
            <>
              <TableauDonnees titre={p.titre} tableau={tableau} />
              <p className={styles.discret} role="status">
                {etat === "a-verifier" ? "Calcul en cours avec Pandas… (le premier charge Python)" : "Tableau montré aux étudiant·es, calculé avec Pandas à partir du code."}
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function EditionQuestion({
  q,
  question,
  original,
  sorties,
  rencontre,
  v,
  setV,
  onChange,
  onDupliquer,
}: {
  q: Questionnaire;
  question: QuestionValidation;
  original: Questionnaire;
  sorties: Sorties;
  rencontre: number;
  v: number;
  setV: (v: number) => void;
  onChange: (q: Questionnaire) => void;
  onDupliquer: () => void;
}): JSX.Element {
  const variante = question.variantes[v] as Variante | undefined;
  const actives = variantesActives(question).length;
  const [nombre, setNombre] = useState(String(question.nombre ?? 1));
  const notions = NOTIONS[rencontre];
  const mot = question.parVersion ? "version" : "variante";
  // Liens déjà utilisés dans ce questionnaire, proposés à la saisie.
  const liens = [...new Set(q.questions.flatMap((x) => (x.lien ? [x.lien] : [])))].sort();
  const maj = (c: Partial<QuestionValidation>) => onChange(modifierQuestion(q, question.id, c));

  return (
    <section className={styles.carte} aria-labelledby="edition-titre">
      <div className={styles.entete}>
        <h2 id="edition-titre">
          Question {q.questions.indexOf(question) + 1}
          {question.defi ? " · Défi" : ""}
          {question.notion ? ` · ${question.notion}` : ""}
        </h2>
        <span className={styles.actionsLigne}>
          <button type="button" className="button button--sm button--secondary" onClick={onDupliquer}>
            Dupliquer
          </button>
          <button
            type="button"
            className={clsx("button button--sm", question.retiree ? "button--secondary" : "button--outline button--danger")}
            onClick={() => onChange(basculerQuestion(q, question.id, original))}
          >
            {question.retiree ? "Remettre" : "Retirer"}
          </button>
        </span>
      </div>
      {question.retiree && <p className={styles.bandeauAttention}>Question retirée : elle n'est plus posée. Une tentative déjà commencée peut encore la contenir.</p>}
      <div className={styles.grilleConfig}>
        <label className={clsx(styles.champ, styles.large)}>
          <span className={styles.libelle}>Notion évaluée</span>
          <input value={question.notion} onChange={(e) => maj({ notion: e.target.value })} />
        </label>
        {!question.defi && (
          <label className={styles.champ}>
            <span className={styles.libelle}>Compte dans la notion</span>
            <select
              value={notionDe(notions, question) ?? ""}
              onChange={(e) => maj({ notionCarte: e.target.value })}
            >
              {!notionDe(notions, question) && (
                <option value="" disabled>
                  Choisir une notion…
                </option>
              )}
              {notions.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.nom}
                </option>
              ))}
            </select>
            <span className={styles.aide}>Dans la carte des notions</span>
          </label>
        )}
        <div className={styles.champ}>
          <label className={styles.libelle} htmlFor="lien-matiere">
            Matière à revoir (lien)
          </label>
          <input id="lien-matiere" list="liens-matiere" value={question.lien ?? ""} placeholder="ex. ?onglet=if" onChange={(e) => maj({ lien: e.target.value.trim() || undefined })} />
          <datalist id="liens-matiere">
            {liens.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          {question.lien && (
            <Link className={styles.aide} to={lienMatiere(rencontre, question.lien)} target="_blank" rel="noopener">
              Ouvrir la page ↗
            </Link>
          )}
        </div>
        {!question.parVersion && (
          <label className={styles.champ}>
            <span className={styles.libelle}>Posée par tentative</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, actives)}
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1) maj({ nombre: n === 1 ? undefined : n });
              }}
              onBlur={() => setNombre(String(question.nombre ?? 1))}
            />
          </label>
        )}
      </div>
      <ChampMarkdown libelle="Pourquoi cette question ? (markdown)" valeur={question.justification} onChange={(justification) => maj({ justification })} />
      <div className={styles.actionsLigne}>
        <span className={styles.libelle}>{question.parVersion ? "Versions" : "Variantes"}</span>
        {question.variantes.map((x, i) => {
          const etat = etatVariante(q, question, i, original, sorties);
          return (
            <button key={i} type="button" aria-pressed={v === i} aria-label={`${mot} ${i + 1}, ${NOMS_ETATS[etat]}`} className={clsx(styles.pastille, propres.avecPoint, v === i && styles.pastilleActive)} onClick={() => setV(i)}>
              <span className={clsx(x.retiree && propres.retiree)}>{i + 1}</span>
              <span className={clsx(propres.point, propres[`point_${etat}`])} />
            </button>
          );
        })}
        {!question.parVersion && (
          <>
            <button
              type="button"
              className="button button--sm button--secondary"
              onClick={() => {
                onChange(ajouterVariante(q, question.id, v));
                setV(question.variantes.length);
              }}
            >
              ＋ Ajouter une variante
            </button>
            {variante && (variante.retiree || actives > 1) && (
              <button
                type="button"
                className={clsx("button button--sm", variante.retiree ? "button--secondary" : "button--outline button--danger")}
                onClick={() => {
                  const suivant = basculerVariante(q, question.id, v, original);
                  onChange(suivant);
                  setV(Math.min(v, suivant.questions.find((x) => x.id === question.id)!.variantes.length - 1));
                }}
              >
                {variante.retiree ? "Remettre" : "Retirer"} la variante {v + 1}
              </button>
            )}
          </>
        )}
      </div>
      <div className={clsx(styles.discret, propres.legende)}>
        {LEGENDE.map(([etat, texte]) => (
          <span key={etat} className={propres.avecPoint}>
            <span className={clsx(propres.point, propres[`point_${etat}`])} />
            {texte}
          </span>
        ))}
      </div>
      {variante && <EditionVariante key={v} q={q} question={question} variante={variante} v={v} original={original} sorties={sorties} onChange={(c) => onChange(modifierVariante(q, question.id, v, c))} />}
    </section>
  );
}

function EditionVariante({
  q,
  question,
  variante,
  v,
  original,
  sorties,
  onChange,
}: {
  q: Questionnaire;
  question: QuestionValidation;
  variante: Variante;
  v: number;
  original: Questionnaire;
  sorties: Sorties;
  onChange: (c: Partial<Variante>) => void;
}): JSX.Element {
  const [acceptees, setAcceptees] = useState((variante.acceptees ?? []).join("\n"));
  const nom = `${question.parVersion ? "version" : "variante"} ${v + 1}`;
  return (
    <>
      <ChampCode libelle={`Code Python (${nom})`} valeur={variante.code ?? ""} onChange={(code) => onChange({ code })} />
      <div className={styles.deuxColonnes}>
        <label className={styles.champ}>
          <span className={styles.libelle}>Réponse attendue</span>
          <textarea className={styles.zoneCode} rows={Math.max(2, variante.reponse.split("\n").length)} value={variante.reponse} onChange={(e) => onChange({ reponse: e.target.value })} />
        </label>
        <label className={styles.champ}>
          <span className={styles.libelle}>Autres réponses acceptées (une par ligne)</span>
          <textarea
            className={styles.zoneCode}
            rows={2}
            value={acceptees}
            onChange={(e) => {
              setAcceptees(e.target.value);
              const liste = lignes(e.target.value);
              onChange({ acceptees: liste.length ? liste : undefined });
            }}
          />
        </label>
      </div>
      <Verification etat={etatVariante(q, question, v, original, sorties)} sortie={sorties.get(programme(q, variante, v))?.texte ?? ""} onPrendre={(reponse) => onChange({ reponse })} />
      <label className={styles.caseLigne}>
        <input type="checkbox" checked={!!variante.casse} onChange={(e) => onChange({ casse: e.target.checked || undefined })} />
        Les majuscules et les minuscules comptent
      </label>
      <ChampMarkdown libelle="Explication (markdown, montrée après la correction)" valeur={variante.explication} onChange={(explication) => onChange({ explication })} />
    </>
  );
}

/** Réponse comparée à ce que Python affiche. */
function Verification({ etat, sortie, onPrendre }: { etat: EtatVariante; sortie: string; onPrendre: (reponse: string) => void }): JSX.Element | null {
  if (etat === "retiree") return null;
  if (etat === "verifiee") return <p className={styles.texteSucces} role="status">✓ Vérifiée : Python affiche la même chose.</p>;
  if (etat === "a-verifier") return <p className={styles.discret} role="status">Vérification avec Python… (la première charge Python, environ 10 Mo)</p>;
  if (etat === "incomplete") return <p className={styles.erreurTexte} role="status">Écris le code et la réponse attendue.</p>;
  if (etat === "erreur") {
    return (
      <p className={styles.erreurBloc} role="alert">
        Python n'a pas pu exécuter ce code. {sortie}
      </p>
    );
  }
  const reponse = sortie.replace(/\s+$/, "");
  return (
    <div className={clsx(styles.erreurBloc, propres.verification)} role="alert">
      <div>
        <strong>Python affiche autre chose :</strong>
        <ConsoleReponse valeur={reponse} titre="Console — sortie de Python" libelle="Ce que Python affiche" placeholder="(rien)" lecture />
      </div>
      <button type="button" className="button button--sm button--secondary" onClick={() => onPrendre(reponse)} disabled={!reponse}>
        Prendre la sortie de Python
      </button>
    </div>
  );
}
