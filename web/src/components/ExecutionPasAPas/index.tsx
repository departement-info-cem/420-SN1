import React, { JSX, useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Changements, PanneauCode, VITESSES, md, mouvementReduit, nomPortee, useDecalageCollant } from "../TraceInteractive/partage";
import ts from "../TraceInteractive/styles.module.css";
import { MAX_ETAPES, executerPython, pyodideCharge } from "./moteur";
import { construireTrace, type TraceDemo } from "./trace";
import { collerNettoye, nettoyerCollage, nettoyerFrappe } from "./collage";
import styles from "./styles.module.css";

/**
 * Exécution pas à pas d'un exemple de code du site, avec Python dans le navigateur (Pyodide).
 *
 * Le programme est réellement exécuté, puis rejoué ligne par ligne : la ligne courante est surlignée,
 * le tableau de trace se remplit (mêmes conventions que les exercices de trace), la console affiche
 * les `print` et une bulle explique chaque étape.
 *
 * Usage le plus simple, dans un fichier .md ou .mdx : ajouter `executable` au bloc de code
 *   ```python showLineNumbers executable
 * Un bouton « ▶ Exécuter pas à pas » apparaît au survol du code (voir src/theme/CodeBlock).
 */
export default function ExecutionPasAPas({
  code,
  entrees: entreesInitiales = [],
  retourAppelsSeuls = false,
  prealable,
  sansPile = false,
  onFermer,
}: {
  code: string;
  /** Valeurs données d'avance aux `input()` du programme (sinon, elles sont demandées dans la console). */
  entrees?: string[];
  retourAppelsSeuls?: boolean;
  /** Code exécuté avant le programme, sans être montré ni tracé (ex. données communes d'un contrôle). */
  prealable?: string;
  /** Ne montre pas la pile d'appels : la console prend toute la largeur (évaluations). */
  sansPile?: boolean;
  onFermer?: () => void;
}): JSX.Element {
  const [etat, setEtat] = useState<"chargement" | "execution" | "pret" | "echec">(pyodideCharge() ? "execution" : "chargement");
  const [messageEchec, setMessageEchec] = useState("");
  const [trace, setTrace] = useState<TraceDemo | null>(null);
  const [invite, setInvite] = useState<string | null>(null);
  const [entrees, setEntrees] = useState<string[]>(entreesInitiales);
  const [etape, setEtape] = useState(-1);
  const [lecture, setLecture] = useState(false);
  const [vitesse, setVitesse] = useState(1); // « Normal » par défaut
  const [pleinEcran, setPleinEcran] = useState(false);
  const [saisie, setSaisie] = useState("");
  const zoneConsole = useRef<HTMLDivElement>(null);
  const tableau = useRef<HTMLDivElement>(null);
  const racine = useRef<HTMLElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const decalage = useDecalageCollant();

  // Mode « ✏️ Modifier et relancer » : l'étudiant·e peut changer le code (ex. `age = 15`) et l'exécuter de nouveau.
  const [codeCourant, setCodeCourant] = useState(code);
  const [edition, setEdition] = useState(false);
  const [brouillon, setBrouillon] = useState(code);
  const editeur = useRef<HTMLTextAreaElement>(null);
  const modifie = codeCourant !== code;

  const executer = useCallback(
    async (valeurs: string[], reprendre: boolean, source: string = code) => {
      try {
        const brut = await executerPython({ code: source, entrees: valeurs, retourAppelsSeuls, prealable }, (e) => setEtat(e));
        const t = construireTrace(brut, source);
        setTrace(t);
        setInvite(brut.entreeManquante ? brut.entreeManquante.invite : null);
        setEtat("pret");
        if (!reprendre) {
          setEtape(-1);
          setLecture(t.etapes.length > 0);
        } else setLecture(true);
      } catch (err) {
        setMessageEchec(err instanceof Error ? err.message : String(err));
        setEtat("echec");
      }
    },
    [code, retourAppelsSeuls, prealable],
  );

  useEffect(() => {
    executer(entreesInitiales, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [executer]);

  const total = trace?.etapes.length ?? 0;

  useEffect(() => {
    if (!lecture) return;
    if (etape >= total - 1) {
      setLecture(false);
      return;
    }
    const t = setTimeout(() => setEtape((e) => e + 1), etape === -1 ? 500 : VITESSES[vitesse].ms);
    return () => clearTimeout(t);
  }, [lecture, etape, vitesse, total]);

  // La ligne courante du tableau et la fin de la console restent visibles.
  useEffect(() => {
    const ligne = tableau.current?.querySelector<HTMLElement>(`[data-etape="${etape}"]`);
    const conteneur = tableau.current;
    if (ligne && conteneur && conteneur.scrollHeight > conteneur.clientHeight) {
      conteneur.scrollTo({ top: ligne.offsetTop - conteneur.clientHeight / 2, behavior: mouvementReduit() ? "auto" : "smooth" });
    }
    zoneConsole.current?.scrollTo({ top: zoneConsole.current.scrollHeight });
  }, [etape, invite]);

  // Plein écran : Échap pour quitter, la page derrière ne défile plus.
  useEffect(() => {
    if (!pleinEcran) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const touche = (e: KeyboardEvent) => e.key === "Escape" && setPleinEcran(false);
    window.addEventListener("keydown", touche);
    return () => {
      document.body.style.overflow = avant;
      window.removeEventListener("keydown", touche);
    };
  }, [pleinEcran]);

  const fini = total > 0 && etape >= total - 1;
  const attendEntree = invite !== null && (fini || total === 0);

  // Le programme attend une valeur : le champ de la console prend le focus.
  useEffect(() => {
    if (attendEntree) champ.current?.focus({ preventScroll: true });
  }, [attendEntree]);

  const allerA = (e: number) => setEtape(Math.max(-1, Math.min(total - 1, e)));
  const basculerLecture = () => {
    if (lecture) setLecture(false);
    else {
      if (fini) setEtape(-1);
      setLecture(true);
    }
  };
  const envoyerEntree = (e: React.FormEvent) => {
    e.preventDefault();
    const valeurs = [...entrees, saisie];
    setEntrees(valeurs);
    setSaisie("");
    setInvite(null);
    executer(valeurs, true, codeCourant);
  };
  const relancer = (source: string = codeCourant) => {
    setEntrees(entreesInitiales);
    setInvite(null);
    setEtat(pyodideCharge() ? "execution" : "chargement");
    executer(entreesInitiales, false, source);
  };
  const ouvrirEdition = () => {
    setLecture(false);
    setBrouillon(codeCourant);
    setEdition(true);
  };
  // L'éditeur prend le focus dès qu'il s'ouvre.
  useEffect(() => {
    if (edition) editeur.current?.focus({ preventScroll: true });
  }, [edition]);
  const executerBrouillon = () => {
    const source = nettoyerCollage(brouillon).replace(/\n+$/, "");
    setCodeCourant(source);
    setEdition(false);
    relancer(source);
  };
  const codeOriginal = () => {
    setBrouillon(code);
    if (!edition) {
      setCodeCourant(code);
      relancer(code);
    }
  };
  /** Éditeur : Tab insère 4 espaces (indentation Python), Ctrl+Entrée exécute, Échap annule. */
  const toucheEditeur = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const zone = e.currentTarget;
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const { selectionStart: d, selectionEnd: f } = zone;
      const texte = brouillon.slice(0, d) + "    " + brouillon.slice(f);
      setBrouillon(texte);
      requestAnimationFrame(() => zone.setSelectionRange(d + 4, d + 4));
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      executerBrouillon();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setEdition(false);
    }
  };

  const touche = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, select, textarea")) return;
    const actions: Record<string, () => void> = {
      " ": basculerLecture,
      k: basculerLecture,
      ArrowRight: () => (setLecture(false), allerA(etape + 1)),
      ArrowLeft: () => (setLecture(false), allerA(etape - 1)),
      Home: () => (setLecture(false), allerA(-1)),
      End: () => (setLecture(false), allerA(total - 1)),
    };
    const action = actions[e.key];
    if (!action) return;
    if (e.key === " " && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    action();
  };

  const courante = trace && etape >= 0 ? trace.etapes[etape] : null;
  const precedente = trace && etape > 0 ? trace.etapes[etape - 1] : null;
  const erreurSyntaxe = trace && total === 0 && trace.erreur ? trace.erreur : null;
  const ligneErreur = erreurSyntaxe?.ligne ?? (courante?.erreur ? courante.ligne : null);
  const pile = courante?.pile ?? ["globale"];
  const sorties = (trace?.etapes ?? [])
    .slice(0, etape + 1)
    .map((s, k) => ({ k, texte: s.affichage }))
    .filter((s) => s.texte);

  return (
    <section
      ref={racine}
      className={clsx(ts.conteneur, styles.panneau, pleinEcran && ts.pleinEcran)}
      aria-label="Exécution pas à pas du code"
      onKeyDown={touche}
      tabIndex={-1}
      style={{ "--tr-collant": `${decalage}px` } as React.CSSProperties}
    >
      <header className={styles.entete}>
        <span className={styles.titre}>
          <span aria-hidden>🐍</span> Exécution pas à pas
        </span>
        <span className={styles.boutonsEntete}>
          {trace && !edition && (
            <button type="button" className={styles.boutonModifier} onClick={ouvrirEdition} title="Modifier le code, puis l'exécuter de nouveau">
              ✏️ Modifier
            </button>
          )}
          {modifie && !edition && (
            <button type="button" onClick={codeOriginal} title="Revenir au code original de l'exemple">
              ↺<span className={ts.srOnly}>Revenir au code original</span>
            </button>
          )}
          {trace && (
            <button type="button" onClick={() => relancer()} title="Exécuter de nouveau le programme (nouvelles valeurs pour input())">
              ↻<span className={ts.srOnly}>Exécuter de nouveau</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPleinEcran((p) => !p)}
            title={pleinEcran ? "Quitter le plein écran (Échap)" : "Plein écran"}
            aria-pressed={pleinEcran}
          >
            {pleinEcran ? "🗗" : "⛶"}
            <span className={ts.srOnly}>{pleinEcran ? "Quitter le plein écran" : "Plein écran"}</span>
          </button>
          {onFermer && (
            <button type="button" onClick={onFermer} title="Fermer">
              ✕<span className={ts.srOnly}>Fermer l'exécution pas à pas</span>
            </button>
          )}
        </span>
      </header>

      {etat === "chargement" || etat === "execution" ? (
        <div className={styles.chargement} role="status">
          <span className={styles.roue} aria-hidden />
          {etat === "chargement" ? (
            <span>
              Chargement de Python dans votre navigateur… <small>(seulement la première fois, quelques secondes)</small>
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
        trace && (
          <div className={ts.lecteur}>
            {/* Commandes (inutiles si rien ne s'exécute, ex. erreur de syntaxe) */}
            <div className={clsx(ts.commandes, styles.commandes)} style={total === 0 ? { display: "none" } : undefined}>
              <div className={ts.boutonsLecture}>
                <button type="button" onClick={() => (setLecture(false), allerA(-1))} disabled={!total} title="Début (Origine)" aria-label="Revenir au début">
                  ⏮
                </button>
                <button type="button" onClick={() => (setLecture(false), allerA(etape - 1))} disabled={etape < 0} title="Étape précédente (←)" aria-label="Étape précédente">
                  ◀
                </button>
                <button type="button" className={ts.boutonLecture} onClick={basculerLecture} disabled={!total} title="Lecture / pause (Espace)">
                  {lecture ? "⏸ Pause" : fini ? "↻ Rejouer" : etape < 0 ? "▶ Lancer" : "▶ Reprendre"}
                </button>
                <button type="button" onClick={() => (setLecture(false), allerA(etape + 1))} disabled={fini || !total} title="Étape suivante (→)" aria-label="Étape suivante">
                  ▶
                </button>
                <button type="button" onClick={() => (setLecture(false), allerA(total - 1))} disabled={fini || !total} title="Fin (Fin)" aria-label="Aller à la fin">
                  ⏭
                </button>
              </div>
              <div className={ts.vitesses} role="radiogroup" aria-label="Vitesse d'exécution">
                {VITESSES.map((v, i) => (
                  <button
                    key={v.nom}
                    type="button"
                    role="radio"
                    aria-checked={vitesse === i}
                    className={clsx(ts.vitesse, vitesse === i && ts.vitesseActive)}
                    onClick={() => setVitesse(i)}
                    title={v.nom}
                  >
                    <span aria-hidden>{v.icone}</span> {v.nom}
                  </button>
                ))}
              </div>
              {total > 0 && (
                <div className={ts.frise} aria-label="Étapes de l'exécution">
                  {trace.etapes.map((s, k) => (
                    <button
                      key={k}
                      type="button"
                      className={clsx(ts.segment, k <= etape && (s.erreur ? ts.segment_erreurs : ts.segment_parfaite), k === etape && ts.segmentCourant)}
                      onClick={() => (setLecture(false), allerA(k))}
                      title={`Étape ${k + 1} : ligne ${s.ligne}`}
                      aria-label={`Aller à l'étape ${k + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className={ts.dispositionLecteur}>
              <div className={ts.colonneGauche}>
                <div className={ts.zoneCode}>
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
                  ) : (
                  <PanneauCode code={codeCourant} ligneCourante={courante && !courante.erreur ? courante.ligne : null} lignePrecedente={precedente?.ligne ?? null} ligneErreur={ligneErreur} />
                  )}
                  {modifie && !edition && (
                    <p className={styles.noteModifie}>
                      ✏️ Code modifié : l'exécution montre <strong>votre version</strong>.{" "}
                      <button type="button" className={styles.lien} onClick={codeOriginal}>
                        Revenir au code original
                      </button>
                    </p>
                  )}
                </div>
                <div className={ts.zoneBulle}>
                  <div className={ts.bulle} aria-live="polite" key={etape}>
                    {erreurSyntaxe ? (
                      <>
                        <div className={ts.bulleEntete}>
                          <span className={clsx(ts.verdict, ts.verdict_erreurs)}>💥 {erreurSyntaxe.type}</span>
                          {erreurSyntaxe.ligne && <span className={ts.etiquetteLigne}>Ligne {erreurSyntaxe.ligne}</span>}
                        </div>
                        <p>
                          Python n'a même pas commencé l'exécution : le code contient une <strong>erreur de syntaxe</strong>{" "}
                          (il n'est pas écrit correctement). Aucune ligne n'est exécutée.
                        </p>
                      </>
                    ) : etape < 0 ? (
                      <>
                        <div className={ts.bulleEntete}>
                          <span className={ts.etiquetteEtape}>Prêt</span>
                        </div>
                        <p>
                          {total === 0 && invite !== null ? (
                            <>Le programme commence par demander une valeur : tapez-la dans la console.</>
                          ) : (
                            <>
                              Appuyez sur <strong>▶ Lancer</strong> : le programme s'exécute ligne par ligne et le tableau de
                              trace se remplit. Utilisez <kbd>←</kbd> <kbd>→</kbd> pour avancer à votre rythme.
                            </>
                          )}
                        </p>
                      </>
                    ) : (
                      courante && (
                        <>
                          <div className={ts.bulleEntete}>
                            <span className={ts.etiquetteEtape}>
                              Étape {etape + 1} / {total}
                            </span>
                            <span className={ts.etiquetteLigne}>Ligne {courante.ligne}</span>
                            {courante.evenement === "appel" && (
                              <span className={clsx(ts.evenement, ts.evenementAppel)}>📞 Appel de {courante.contexte}</span>
                            )}
                            {courante.evenement === "retour" && (
                              <span className={clsx(ts.evenement, ts.evenementRetour)}>↩️ Retour dans {courante.contexte}</span>
                            )}
                          </div>
                          <p>{md(courante.explication)}</p>
                          <Changements
                            colonnes={trace.colonnes}
                            valeurs={courante.valeurs.map((v) => v ?? "")}
                            indices={courante.changees}
                            affichage={courante.affichage}
                          />
                        </>
                      )
                    )}
                    {fini && attendEntree && (
                      <p className={ts.finExecution}>⌨️ Le programme attend une valeur : tapez-la dans la console.</p>
                    )}
                    {fini && !attendEntree && trace.erreur && (
                      <p className={clsx(ts.finExecution, styles.finErreur)}>
                        💥 Le programme s'arrête sur une erreur <strong>{trace.erreur.type}</strong>
                        {trace.erreur.ligne ? <> à la ligne {trace.erreur.ligne}</> : null}.
                      </p>
                    )}
                    {fini && !attendEntree && trace.limiteAtteinte && (
                      <p className={clsx(ts.finExecution, styles.finErreur)}>
                        ⚠️ Exécution arrêtée après {MAX_ETAPES} étapes : le programme semble ne jamais se terminer (boucle infinie?).
                      </p>
                    )}
                    {fini && !attendEntree && !trace.erreur && !trace.limiteAtteinte && (
                      <p className={ts.finExecution}>🏁 Fin du programme ({total} étape{total > 1 ? "s" : ""}).</p>
                    )}
                  </div>
                </div>
              </div>

              <div className={ts.colonneDroite}>
                <div className={clsx(ts.zoneBas, ts.infosBas, styles.infosBas)}>
                  {!sansPile && (
                    <div className={ts.pile}>
                      <div className={ts.petitTitre}>Pile d'appels</div>
                      <ol className={ts.pileListe}>
                        {[...pile].reverse().map((cadre, i) => (
                          <li key={pile.length - i} className={clsx(ts.cadre, i === 0 && ts.cadreSommet)}>
                            {cadre === "globale" ? "globale (<module>)" : `${cadre}()`}
                            {i === 0 && <span className={ts.cadreEtiquette}>contexte</span>}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  <div className={ts.console}>
                    <div className={ts.fenetreBarre}>
                      <span className={ts.fenetrePoints} aria-hidden>
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className={ts.fenetreTitre}>Console</span>
                    </div>
                    <div className={ts.consoleSortie} ref={zoneConsole}>
                      {sorties.map((s) => (
                        <div key={s.k} className={clsx(ts.consoleLigne, s.k === etape && ts.consoleNouvelle)}>
                          {s.texte}
                        </div>
                      ))}
                      {attendEntree ? (
                        <form className={styles.formEntree} onSubmit={envoyerEntree}>
                          <label className={styles.invite} htmlFor={`entree-${code.length}`}>
                            {invite}
                          </label>
                          <input
                            id={`entree-${code.length}`}
                            ref={champ}
                            className={styles.champEntree}
                            value={saisie}
                            onChange={(e) => setSaisie(e.target.value)}
                            autoComplete="off"
                            spellCheck={false}
                            aria-label="Valeur à donner au programme (Entrée pour envoyer)"
                          />
                          <button type="submit" className={styles.boutonEntree} title="Envoyer la valeur (Entrée)">
                            ⏎
                          </button>
                        </form>
                      ) : fini || erreurSyntaxe ? (
                        trace.erreur ? (
                          <div className={styles.consoleErreur}>
                            Traceback (most recent call last):
                            {"\n"}  File "programme.py", line {trace.erreur.ligne ?? "?"}
                            {"\n"}
                            {trace.erreur.type}: {trace.erreur.message}
                            <div className={ts.consoleFin}>Process finished with exit code 1</div>
                          </div>
                        ) : trace.limiteAtteinte ? (
                          <div className={styles.consoleErreur}>⛔ Programme arrêté (trop d'étapes)</div>
                        ) : (
                          <div className={ts.consoleFin}>Process finished with exit code 0</div>
                        )
                      ) : (
                        <span className={ts.curseur} aria-hidden />
                      )}
                    </div>
                  </div>
                </div>

                {trace.colonnes.length > 0 || total > 0 ? (
                  <div className={ts.zoneTableau}>
                    <div className={clsx(ts.defilementTableau, ts.defilementLecteur)} ref={tableau}>
                      <table className={clsx(ts.tableau, ts.tableauCorrection)}>
                        <EnteteDemo trace={trace} />
                        <tbody>
                          {trace.etapes.slice(0, etape + 1).map((s, k) => (
                            <tr key={k} data-etape={k} className={clsx(k === etape && ts.ligneCourante, s.erreur && styles.ligneErreur)}>
                              <td className={ts.colIndex}>{k + 1}</td>
                              <td className={ts.colLigne}>{s.ligne}</td>
                              <td className={ts.colContexte}>{s.contexte}</td>
                              {trace.colonnes.map((c, i) => (
                                <td
                                  key={i}
                                  className={clsx(
                                    ts.colVariable,
                                    c.debutPortee && ts.debutPortee,
                                    s.valeurs[i] === null && ts.cBarree,
                                    s.changees.has(i) && ts.cChange,
                                    s.changees.has(i) && ts.cCompte,
                                    k === etape && ts.cRetourne,
                                  )}
                                  style={{ "--i": i } as React.CSSProperties}
                                >
                                  {s.valeurs[i]}
                                </td>
                              ))}
                              {!trace.colonnes.length && <td className={ts.cBarree} />}
                              <td className={ts.colAffichage}>{s.affichage}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className={ts.legende}>
                      <span>
                        <i className={ts.legendeBarre} /> variable inexistante ou inaccessible
                      </span>
                      <span>
                        <i className={ts.legendeChange} /> valeur créée ou modifiée par la ligne
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )
      )}
    </section>
  );
}

function EnteteDemo({ trace }: { trace: TraceDemo }): JSX.Element {
  const groupes: { portee: string; taille: number }[] = [];
  trace.colonnes.forEach((c) => {
    if (c.debutPortee || !groupes.length) groupes.push({ portee: c.portee, taille: 0 });
    groupes[groupes.length - 1].taille++;
  });
  return (
    <thead>
      <tr>
        <th rowSpan={3} className={ts.colIndex} aria-label="Numéro de l'étape" />
        <th rowSpan={3} className={ts.colLigne}>
          # ligne
        </th>
        <th rowSpan={3} className={ts.colContexte}>
          contexte
        </th>
        <th colSpan={Math.max(1, trace.colonnes.length)} className={ts.enteteGroupe}>
          Portées et variables
        </th>
        <th rowSpan={3} className={ts.colAffichage}>
          affichage
        </th>
      </tr>
      <tr>
        {groupes.map((g, i) => (
          <th key={i} colSpan={g.taille} className={clsx(ts.entetePortee, ts.debutPortee)}>
            {nomPortee(g.portee)}
          </th>
        ))}
        {!groupes.length && <th />}
      </tr>
      <tr>
        {trace.colonnes.map((c, i) => (
          <th key={i} className={clsx(ts.enteteVariable, c.debutPortee && ts.debutPortee)}>
            {c.variable}
          </th>
        ))}
        {!trace.colonnes.length && <th />}
      </tr>
    </thead>
  );
}
