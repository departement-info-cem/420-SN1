import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import Markdown from "markdown-to-jsx";
import { Highlight } from "prism-react-renderer";
import { usePrismTheme } from "@docusaurus/theme-common";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import type { ModificationRegles, Regles } from "../Compte/services";
import FenetreRelance from "../Exercices/FenetreRelance";
import OngletsEnseignant from "./OngletsEnseignant";
import { debutDeLigne, ligneDe, sectionDe, titresDe } from "./regles";
import styles from "./Enseignant.module.css";

/** « 28 oct. 2026, 14:12 » (heure de Montréal). */
export function dateCourte(iso: string | null | undefined): string {
  if (!iso) return "date inconnue";
  return new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(iso));
}

/**
 * Écran 14 — Règles de correction (/mon-espace/regles-correction) : un seul fichier Markdown, regles-correction.md, dans
 * le dépôt privé des enseignants. Le correcteur le relit avant chaque correction. Lu et enregistré par la fonction
 * reglesCorrection (functions/enseignants.js) : le jeton GitHub n'est jamais dans le navigateur. Navigation par titres
 * (#, ##, ###), édition avec numéros de ligne, aperçu, historique (commits Git), et « Enregistrer et relancer… »
 * (écran 15).
 */
export default function ReglesCorrection(): JSX.Element {
  const { statut, role, uid, groupes, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <p className={styles.page}>Les règles de correction ne sont pas disponibles dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.page}>Cette page est réservée aux enseignant·es.</p>;
  return <Editeur prof={uid} groupes={groupes ?? []} />;
}

type Etat =
  | { type: "chargement" }
  | { type: "erreur"; message: string }
  | { type: "pret"; regles: Regles };

function Editeur({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const [etat, setEtat] = useState<Etat>({ type: "chargement" });
  const [texte, setTexte] = useState("");
  const [mode, setMode] = useState<"edition" | "apercu">("edition");
  const [ligne, setLigne] = useState(1);
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [historique, setHistorique] = useState(false);
  const [consultation, setConsultation] = useState<{ version: ModificationRegles; texte: string } | null>(null);
  const [relance, setRelance] = useState(false);

  const charger = useCallback(async () => {
    setEtat({ type: "chargement" });
    try {
      const s = await chargerServices();
      const regles = await s.lireRegles();
      setEtat({ type: "pret", regles });
      setTexte(regles.texte);
    } catch (e) {
      const s = await chargerServices();
      setEtat({ type: "erreur", message: s.messageFonction(e) });
    }
  }, []);
  useEffect(() => void charger(), [charger]);

  const base = etat.type === "pret" ? etat.regles.texte : "";
  const modifie = etat.type === "pret" && texte !== base;

  // Quitter la page avec des modifications non enregistrées : le navigateur demande une confirmation.
  useEffect(() => {
    if (!modifie) return;
    const avertir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const titres = useMemo(() => titresDe(texte), [texte]);
  const nbLignes = useMemo(() => texte.split("\n").length, [texte]);
  const section = useMemo(() => sectionDe(titres, ligne, nbLignes), [titres, ligne, nbLignes]);

  const zone = useRef<HTMLTextAreaElement>(null);
  const allerA = (n: number) => {
    setMode("edition");
    requestAnimationFrame(() => {
      const t = zone.current;
      if (!t) return;
      const position = debutDeLigne(t.value, n);
      t.focus();
      t.setSelectionRange(position, position);
      const hauteur = parseFloat(getComputedStyle(t).lineHeight) || 20;
      t.scrollTop = Math.max(0, (n - 2) * hauteur);
      setLigne(n);
    });
  };

  async function enregistrer(): Promise<boolean> {
    if (etat.type !== "pret") return false;
    setEnregistrement(true);
    setMessage(null);
    const s = await chargerServices();
    try {
      const r = await s.enregistrerRegles(texte, etat.regles.sha);
      setEtat({ type: "pret", regles: { ...etat.regles, texte, sha: r.sha, derniere: r.derniere ?? etat.regles.derniere } });
      setMessage({ type: "ok", texte: "Règles enregistrées : elles s'appliquent dès la prochaine correction." });
      return true;
    } catch (e) {
      setMessage({ type: "erreur", texte: s.messageFonction(e) });
      return false;
    } finally {
      setEnregistrement(false);
    }
  }

  if (etat.type === "chargement") {
    return (
      <div className={styles.page}>
        <OngletsEnseignant actif="regles" />
        <p aria-live="polite">Chargement des règles de correction…</p>
      </div>
    );
  }
  if (etat.type === "erreur") {
    return (
      <div className={styles.page}>
        <OngletsEnseignant actif="regles" />
        <h1>Règles de correction</h1>
        <p role="alert">{etat.message}</p>
        <button type="button" className="button button--secondary button--sm" onClick={() => void charger()}>
          Réessayer
        </button>
      </div>
    );
  }

  const { regles } = etat;
  const affiche = consultation?.texte ?? texte;
  return (
    <div className={styles.page}>
      <OngletsEnseignant actif="regles" />
      <div className={styles.entete}>
        <div>
          <h1>Règles de correction</h1>
          <p className={styles.note}>
            Un seul fichier Markdown : <code>regles-correction.md</code>. Il contient les règles générales et, au besoin, des règles propres à
            chaque rencontre ou à chaque exercice (une section <code>### id_de_l_exercice</code>).
          </p>
        </div>
        <button type="button" className="button button--secondary" onClick={() => setHistorique(true)}>
          Historique
        </button>
      </div>

      <div className={styles.disposition}>
        <nav className={styles.navigation} aria-label="Sections du fichier">
          <div className={styles.navigationTitre}>Navigation</div>
          {titres.length === 0 ? (
            <p className={styles.note}>Aucun titre (#, ##, ###) dans le fichier.</p>
          ) : (
            <ul>
              {titres.map((t) => (
                <li key={`${t.ligne}-${t.texte}`}>
                  <button
                    type="button"
                    className={clsx(styles.lienTitre, styles[`niveau${t.niveau}`], section?.titre.ligne === t.ligne && styles.lienTitreActif)}
                    onClick={() => allerA(t.ligne)}
                    title={t.texte}
                  >
                    <span className={styles.lienTitreTexte}>{t.texte}</span>
                    <span className={styles.lienTitreLigne}>{t.ligne}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <section className={styles.panneau} aria-label="Fichier regles-correction.md">
          <div className={styles.barre}>
            <div className={styles.modes} role="tablist" aria-label="Mode">
              <button type="button" role="tab" aria-selected={mode === "edition" && !consultation} className={clsx(styles.mode, mode === "edition" && !consultation && styles.modeActif)} onClick={() => { setConsultation(null); setMode("edition"); }}>
                Édition
              </button>
              <button type="button" role="tab" aria-selected={mode === "apercu" || !!consultation} className={clsx(styles.mode, (mode === "apercu" || consultation) && styles.modeActif)} onClick={() => setMode("apercu")}>
                Aperçu
              </button>
            </div>
            <span className={styles.espace} />
            <span className={styles.note}>
              Dernière modification : {regles.derniere ? `${regles.derniere.auteur} · ${dateCourte(regles.derniere.date)}` : "aucune"}
            </span>
            {modifie && <span className={styles.nonEnregistre}>⚠ Modifications non enregistrées</span>}
          </div>

          {consultation && (
            <div className={styles.bandeau} role="status">
              Version du {dateCourte(consultation.version.date)} par {consultation.version.auteur} (lecture seule).
              <span className={styles.espace} />
              <button type="button" className="button button--sm button--primary" onClick={() => { setTexte(consultation.texte); setConsultation(null); setMode("edition"); }}>
                Reprendre cette version
              </button>
              <button type="button" className="button button--sm button--secondary" onClick={() => setConsultation(null)}>
                Revenir à la version actuelle
              </button>
            </div>
          )}

          {mode === "edition" && !consultation ? (
            <ZoneEdition
              zone={zone}
              texte={texte}
              section={section}
              onChange={setTexte}
              onLigne={setLigne}
            />
          ) : (
            <div className={styles.apercu}>
              <Markdown options={{ disableParsingRawHTML: true }}>{affiche || "*Fichier vide.*"}</Markdown>
            </div>
          )}

          <div className={styles.actions}>
            <button type="button" className="button button--primary" disabled={!modifie || enregistrement} onClick={() => void enregistrer()}>
              {enregistrement ? "Enregistrement…" : "Enregistrer"}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={enregistrement || groupes.length === 0}
              onClick={async () => {
                if (!modifie || (await enregistrer())) setRelance(true);
              }}
            >
              {modifie ? "Enregistrer et relancer…" : "Relancer la correction…"}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={!modifie || enregistrement}
              onClick={() => {
                if (window.confirm("Annuler toutes les modifications non enregistrées?")) setTexte(base);
              }}
            >
              Annuler les modifications
            </button>
          </div>
          {message && (
            <p className={message.type === "erreur" ? styles.erreur : styles.succes} role={message.type === "erreur" ? "alert" : "status"}>
              {message.texte}
            </p>
          )}
          <p className={styles.note}>
            Les règles enregistrées s'appliquent aux prochaines corrections. Pour les appliquer à des corrections déjà faites, utilise « Relancer la
            correction ».
          </p>
        </section>
      </div>

      {historique && (
        <Historique
          fermer={() => setHistorique(false)}
          voir={(version, t) => {
            setConsultation({ version, texte: t });
            setHistorique(false);
          }}
        />
      )}
      {relance && (
        <FenetreRelance
          prof={prof}
          groupes={groupes}
          initial={{ groupe: "tous", rencontre: null, exercice: null, uid: null }}
          fermer={() => setRelance(false)}
        />
      )}
    </div>
  );
}

/** Éditeur : numéros de ligne, coloration Markdown (thème du site) sous une zone de texte transparente. */
function ZoneEdition({
  zone,
  texte,
  section,
  onChange,
  onLigne,
}: {
  zone: React.RefObject<HTMLTextAreaElement>;
  texte: string;
  section: { debut: number; fin: number } | null;
  onChange: (t: string) => void;
  onLigne: (n: number) => void;
}): JSX.Element {
  const theme = usePrismTheme();
  const fond = useRef<HTMLPreElement>(null);
  const numeros = useRef<HTMLDivElement>(null);
  const lignes = texte.split("\n");
  const suivre = () => {
    const t = zone.current;
    if (!t) return;
    if (fond.current) {
      fond.current.scrollTop = t.scrollTop;
      fond.current.scrollLeft = t.scrollLeft;
    }
    if (numeros.current) numeros.current.scrollTop = t.scrollTop;
  };
  const position = () => {
    const t = zone.current;
    if (t) onLigne(ligneDe(t.value, t.selectionStart));
  };
  const dansSection = (n: number) => !!section && n >= section.debut && n <= section.fin;
  return (
    <div className={styles.editeur}>
      <div ref={numeros} className={styles.numeros} aria-hidden="true">
        {lignes.map((_, i) => (
          <div key={i} className={clsx(dansSection(i + 1) && styles.ligneSection)}>
            {i + 1}
          </div>
        ))}
      </div>
      <div className={styles.zone}>
        <Highlight theme={theme} code={texte} language="markdown">
          {({ tokens, getTokenProps }) => (
            <pre ref={fond} className={styles.fond} aria-hidden="true" style={{ color: theme.plain.color }}>
              {tokens.map((ligneTokens, i) => (
                <div key={i} className={clsx(dansSection(i + 1) && styles.ligneSection)}>
                  {ligneTokens.map((token, k) => (
                    <span key={k} {...getTokenProps({ token })} />
                  ))}
                </div>
              ))}
            </pre>
          )}
        </Highlight>
        <textarea
          ref={zone}
          className={styles.saisie}
          value={texte}
          spellCheck={false}
          wrap="off"
          aria-label="Contenu de regles-correction.md (Markdown)"
          onChange={(e) => {
            onChange(e.target.value);
            onLigne(ligneDe(e.target.value, e.target.selectionStart));
          }}
          onScroll={suivre}
          onSelect={position}
          onKeyUp={position}
          onClick={position}
        />
      </div>
    </div>
  );
}

function Historique({ fermer, voir }: { fermer: () => void; voir: (v: ModificationRegles, texte: string) => void }): JSX.Element {
  const [versions, setVersions] = useState<ModificationRegles[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouverture, setOuverture] = useState<string | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const fermerRef = useRef(fermer);
  fermerRef.current = fermer;
  useEffect(() => {
    titre.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermerRef.current();
    document.addEventListener("keydown", touche);
    void (async () => {
      const s = await chargerServices();
      try {
        setVersions(await s.historiqueRegles());
      } catch (e) {
        setErreur(s.messageFonction(e));
      }
    })();
    return () => document.removeEventListener("keydown", touche);
  }, []);
  return (
    <div className={styles.fondModal} onClick={fermer}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="titre-historique" onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalEntete}>
          <h2 id="titre-historique" ref={titre} tabIndex={-1}>
            Historique des règles
          </h2>
          <button type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer l'historique">
            ×
          </button>
        </div>
        <p className={styles.note}>Les 30 dernières versions du fichier (une par enregistrement). « Voir » l'ouvre en lecture seule; tu pourras la reprendre dans l'éditeur.</p>
        {erreur && <p role="alert">{erreur}</p>}
        {!versions && !erreur && <p aria-live="polite">Chargement…</p>}
        {versions && (
          <ul className={styles.versions}>
            {versions.map((v, i) => (
              <li key={v.sha}>
                <span>
                  <strong>{dateCourte(v.date)}</strong> · {v.auteur}
                  {i === 0 && <span className={styles.actuelle}> · version actuelle</span>}
                  <span className={styles.messageVersion}>{v.message}</span>
                </span>
                <button
                  type="button"
                  className="button button--sm button--secondary"
                  disabled={ouverture !== null}
                  onClick={async () => {
                    setOuverture(v.sha);
                    const s = await chargerServices();
                    try {
                      voir(v, await s.versionRegles(v.sha));
                    } catch (e) {
                      setErreur(s.messageFonction(e));
                    } finally {
                      setOuverture(null);
                    }
                  }}
                >
                  {ouverture === v.sha ? "Ouverture…" : "Voir"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
