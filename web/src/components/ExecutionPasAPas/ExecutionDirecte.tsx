import React, { JSX, useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { PanneauCode } from "../TraceInteractive/partage";
import ts from "../TraceInteractive/styles.module.css";
import { executerDirect, pyodideCharge, type ResultatDirect } from "./moteur";
import { collerNettoye, nettoyerCollage, nettoyerFrappe } from "./collage";
import styles from "./styles.module.css";

type Etat = "chargement" | "paquets" | "execution" | "pret" | "echec";

/**
 * Exécution directe d'un exemple de code du site : le programme s'exécute d'un coup, **sans trace**,
 * avec Python dans le navigateur (Pyodide). On voit les **graphiques Matplotlib** (s'il y en a), puis la console.
 * C'est le mode à utiliser pour les simulations, les calculs NumPy et les graphiques : la trace pas à pas
 * serait trop longue (des milliers de tours) et ne montre pas les figures.
 *
 * Dans un fichier .md ou .mdx : ajouter `executable direct` au bloc de code (voir src/theme/CodeBlock).
 *   ```python showLineNumbers executable direct
 */
export default function ExecutionDirecte({
  code,
  entrees: entreesInitiales = [],
  fichiers = [],
  onFermer,
  modifiable = true,
  marquerErreur = false,
  titre = "Exécution",
}: {
  code: string;
  /** Valeurs données d'avance aux `input()` (sinon, elles sont demandées dans la console). */
  entrees?: string[];
  /** Fichiers du site (ex. « /ressources/csv/elements.csv ») copiés à côté du programme avant l'exécution. */
  fichiers?: string[];
  onFermer?: () => void;
  /** Bouton « ✏️ Modifier » (faux : le code s'exécute tel quel, ex. la tentative d'un·e étudiant·e). */
  modifiable?: boolean;
  /** En cas d'erreur, afficher le code avec la ligne fautive marquée (utile quand le code n'est pas affiché juste au-dessus). */
  marquerErreur?: boolean;
  /** Titre du panneau. */
  titre?: string;
}): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  const [etat, setEtat] = useState<Etat>(pyodideCharge() ? "paquets" : "chargement");
  const [messageEchec, setMessageEchec] = useState("");
  const [resultat, setResultat] = useState<ResultatDirect | null>(null);
  const [entrees, setEntrees] = useState<string[]>(entreesInitiales);
  const [saisie, setSaisie] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const zoneConsole = useRef<HTMLDivElement>(null);

  // « ✏️ Modifier » : l'étudiant·e change le code (ex. un paramètre de la simulation) et l'exécute de nouveau.
  const [codeCourant, setCodeCourant] = useState(code);
  const [edition, setEdition] = useState(false);
  const [brouillon, setBrouillon] = useState(code);
  const editeur = useRef<HTMLTextAreaElement>(null);
  const modifie = codeCourant !== code;

  const executer = useCallback(
    async (valeurs: string[], source: string) => {
      try {
        const donnees = await Promise.all(
          fichiers.map(async (chemin) => {
            const reponse = await fetch(siteConfig.baseUrl.replace(/\/$/, "") + "/" + chemin.replace(/^\//, ""));
            if (!reponse.ok) throw new Error(`Le fichier ${chemin} n'a pas pu être téléchargé.`);
            return { nom: chemin.split("/").pop() as string, donnees: await reponse.arrayBuffer() };
          }),
        );
        const r = await executerDirect({ code: source, entrees: valeurs, fichiers: donnees }, (e) => setEtat(e));
        setResultat(r);
        setEtat("pret");
      } catch (err) {
        setMessageEchec(err instanceof Error ? err.message : String(err));
        setEtat("echec");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    executer(entreesInitiales, code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const attendEntree = etat === "pret" && resultat?.entreeManquante != null;
  useEffect(() => {
    if (attendEntree) champ.current?.focus({ preventScroll: true });
    zoneConsole.current?.scrollTo({ top: zoneConsole.current.scrollHeight });
  }, [attendEntree, resultat]);
  useEffect(() => {
    if (edition) editeur.current?.focus({ preventScroll: true });
  }, [edition]);

  const relancer = (source: string = codeCourant, valeurs: string[] = entreesInitiales) => {
    setEntrees(valeurs);
    setResultat(null);
    setEtat(pyodideCharge() ? "paquets" : "chargement");
    executer(valeurs, source);
  };
  const envoyerEntree = (e: React.FormEvent) => {
    e.preventDefault();
    const valeurs = [...entrees, saisie];
    setSaisie("");
    relancer(codeCourant, valeurs);
  };
  const executerBrouillon = () => {
    const source = nettoyerCollage(brouillon).replace(/\n+$/, "");
    setCodeCourant(source);
    setEdition(false);
    relancer(source);
  };
  const codeOriginal = () => {
    setBrouillon(code);
    setCodeCourant(code);
    setEdition(false);
    relancer(code);
  };
  /** Éditeur : Tab insère 4 espaces (indentation Python), Ctrl+Entrée exécute, Échap annule. */
  const toucheEditeur = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const zone = e.currentTarget;
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const { selectionStart: d, selectionEnd: f } = zone;
      setBrouillon(brouillon.slice(0, d) + "    " + brouillon.slice(f));
      requestAnimationFrame(() => zone.setSelectionRange(d + 4, d + 4));
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      executerBrouillon();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setEdition(false);
    }
  };

  const enCours = etat === "chargement" || etat === "paquets" || etat === "execution";
  const figures = resultat?.figures ?? [];

  return (
    <section className={clsx(ts.conteneur, styles.panneau)} aria-label="Exécution du code">
      <header className={styles.entete}>
        <span className={styles.titre}>
          <span aria-hidden>🐍</span> {titre}
        </span>
        <span className={styles.boutonsEntete}>
          {modifiable && !edition && !enCours && (
            <button
              type="button"
              className={styles.boutonModifier}
              onClick={() => (setBrouillon(codeCourant), setEdition(true))}
              title="Modifier le code (ex. un paramètre), puis l'exécuter de nouveau"
            >
              ✏️ Modifier
            </button>
          )}
          {modifie && !edition && !enCours && (
            <button type="button" onClick={codeOriginal} title="Revenir au code original de l'exemple">
              ↺<span className={ts.srOnly}>Revenir au code original</span>
            </button>
          )}
          {!enCours && (
            <button type="button" onClick={() => relancer()} title="Exécuter de nouveau (les valeurs aléatoires changent)">
              ↻<span className={ts.srOnly}>Exécuter de nouveau</span>
            </button>
          )}
          {onFermer && (
            <button type="button" onClick={onFermer} title="Fermer">
              ✕<span className={ts.srOnly}>Fermer l'exécution</span>
            </button>
          )}
        </span>
      </header>

      {edition ? (
        <div className={clsx(ts.code, styles.edition)}>
          <div className={ts.fenetreBarre}>
            <span className={ts.fenetrePoints} aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className={ts.fenetreTitre}>programme.py — modification</span>
          </div>
          <div className={styles.editeur}>
            <div className={styles.numeros} aria-hidden>
              {brouillon.split("\n").map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={editeur}
              className={styles.zoneTexte}
              value={brouillon}
              onChange={(e) => setBrouillon(nettoyerFrappe(e.target.value))}
              onKeyDown={toucheEditeur}
              onPaste={(e) => collerNettoye(e, brouillon, setBrouillon)}
              rows={Math.max(4, brouillon.split("\n").length + 1)}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              wrap="off"
              aria-label="Code Python à modifier"
            />
          </div>
          <div className={styles.barreEdition}>
            <button type="button" className={styles.boutonPrincipal} onClick={executerBrouillon}>
              ▶ Exécuter
            </button>
            <button type="button" className={styles.boutonSecondaire} onClick={() => setEdition(false)}>
              Annuler
            </button>
            {brouillon !== code && (
              <button type="button" className={styles.boutonSecondaire} onClick={codeOriginal}>
                ↺ Code original
              </button>
            )}
            <span className={styles.astuce}>
              <kbd>Ctrl</kbd>+<kbd>Entrée</kbd> exécuter · <kbd>Tab</kbd> indenter
            </span>
          </div>
        </div>
      ) : !modifie && marquerErreur && !enCours && resultat?.erreur?.ligne != null ? (
        <div className={styles.directCode}>
          <PanneauCode code={codeCourant} ligneCourante={null} lignePrecedente={null} ligneErreur={resultat.erreur.ligne} />
        </div>
      ) : (
        modifie && (
          <div className={styles.directCode}>
            <PanneauCode code={codeCourant} ligneCourante={null} lignePrecedente={null} ligneErreur={resultat?.erreur?.ligne ?? null} />
            <p className={styles.noteModifie}>
              ✏️ Code modifié : l'exécution montre <strong>votre version</strong>.{" "}
              <button type="button" className={styles.lien} onClick={codeOriginal}>
                Revenir au code original
              </button>
            </p>
          </div>
        )
      )}

      {enCours ? (
        <div className={styles.chargement} role="status">
          <span className={styles.roue} aria-hidden />
          {etat === "chargement" ? (
            <span>
              Chargement de Python dans votre navigateur… <small>(seulement la première fois, quelques secondes)</small>
            </span>
          ) : etat === "paquets" ? (
            <span>
              Préparation des bibliothèques… <small>(NumPy et Matplotlib : plus long la première fois)</small>
            </span>
          ) : (
            <span>Exécution du programme…</span>
          )}
        </div>
      ) : etat === "echec" ? (
        <div className={styles.echec} role="alert">
          <p>⚠️ {messageEchec}</p>
          <button type="button" className={styles.boutonPrincipal} onClick={() => relancer()}>
            ↻ Réessayer
          </button>
        </div>
      ) : (
        resultat && (
          <div className={styles.directResultat}>
            {figures.length > 0 && (
              <div className={styles.directFigures}>
                <div className={ts.petitTitre}>
                  📊 {figures.length > 1 ? `Graphiques (${figures.length})` : "Graphique"}
                </div>
                {figures.map((f, i) => (
                  <img key={i} src={`data:image/png;base64,${f}`} alt={`Graphique ${i + 1} produit par le programme`} />
                ))}
              </div>
            )}

            <div className={clsx(ts.console, styles.directConsole)}>
              <div className={ts.fenetreBarre}>
                <span className={ts.fenetrePoints} aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span className={ts.fenetreTitre}>Console</span>
              </div>
              <div className={clsx(ts.consoleSortie, styles.directSortie)} ref={zoneConsole}>
                {resultat.importsAjoutes?.length > 0 && (
                  <div className={styles.directNote}>
                    ℹ️ Ajouté d'office, comme dans les exemples précédents : {resultat.importsAjoutes.join(" · ")}
                  </div>
                )}
                {resultat.sortie && <div className={styles.directTexte}>{resultat.sortie}</div>}
                {resultat.tronquee && <div className={styles.consoleErreur}>… (affichage tronqué : le programme affiche beaucoup trop de texte)</div>}
                {attendEntree ? (
                  <form className={styles.formEntree} onSubmit={envoyerEntree}>
                    <input
                      ref={champ}
                      className={styles.champEntree}
                      value={saisie}
                      onChange={(e) => setSaisie(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      aria-label={`Valeur à donner au programme : ${resultat.entreeManquante?.invite ?? ""}`}
                    />
                    <button type="submit" className={styles.boutonEntree} title="Envoyer la valeur (Entrée)">
                      ⏎
                    </button>
                  </form>
                ) : resultat.erreur ? (
                  <div className={styles.consoleErreur}>
                    Traceback (most recent call last):
                    {"\n"}  File "programme.py", line {resultat.erreur.ligne ?? "?"}
                    {"\n"}
                    {resultat.erreur.type}: {resultat.erreur.message}
                    <div className={ts.consoleFin}>Process finished with exit code 1</div>
                  </div>
                ) : (
                  <div className={ts.consoleFin}>Process finished with exit code 0</div>
                )}
              </div>
            </div>

          </div>
        )
      )}
    </section>
  );
}
