import React, { JSX, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Highlight } from "prism-react-renderer";
import { usePrismTheme } from "@docusaurus/theme-common";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useProgression, VoileProgression } from "../Progression";
import { PanneauCode } from "../TraceInteractive/partage";
import ts from "../TraceInteractive/styles.module.css";
import es from "../ExecutionPasAPas/styles.module.css";
import { collerNettoye, nettoyerFrappe } from "../ExecutionPasAPas/collage";
import {
  TAILLE_MAX,
  desindenter,
  lireSauvegarde,
  normaliserTexte,
  peutSoumettre,
  soumettre,
  type Sauvegarde,
  type Version,
} from "./donnees";
import styles from "./styles.module.css";
import { premierDuMois } from "../../utils/premierDuMois";

const ExecutionDirecte = lazy(() => import("../ExecutionPasAPas/ExecutionDirecte"));

// useLayoutEffect côté navigateur seulement (rendu statique de Docusaurus).
const useEffetMiseEnPage = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * - programme : l'étudiant·e écrit un programme; après la soumission, il ou elle l'exécute et peut en écrire une nouvelle version;
 * - prediction : l'étudiant·e écrit ce que la console affichera; après la soumission, on exécute le code de l'énoncé;
 * - texte : réponse libre (ex. une ligne de code et sa justification), sans exécution.
 */
export type Genre = "programme" | "prediction" | "texte";

interface Props {
  /** Identifiant stable (lettres, chiffres, - et _), ex. « r02_vitesse_impact » : nom du document Firestore. */
  id: string;
  genre?: Genre;
  /** prediction : le code de l'énoncé, exécuté après la soumission pour comparer. */
  code?: string;
  /** programme : début du programme donné dans l'énoncé (placé d'office dans la boîte de saisie). */
  depart?: string;
}

/** Ce qu'on exécute : une version soumise (son index) ou le code de l'énoncé. */
type Source = number | "enonce";

const LIBELLES: Record<Genre, { saisie: string; consigne: React.ReactNode; consigneVersion: string; nom: string }> = {
  programme: {
    saisie: "Votre programme",
    consigne: (
      <>
        Écrivez votre code comme sur papier : pas d'exécution, pas de coloration, pas d'autocomplétion.{" "}
        <strong>
          Avant de soumettre, relisez-le comme votre copie d'examen : à l'examen, vous n'aurez qu'une seule remise, et vous ne pourrez
          pas exécuter votre code, ni avant ni après.
        </strong>{" "}
        Ici, vous pourrez ensuite l'exécuter pour trouver vos erreurs.
      </>
    ),
    consigneVersion:
      "Pas d'exécution avant la soumission, comme à l'examen. Relisez votre code ligne par ligne et déroulez-le dans votre tête, puis soumettez-le.",
    nom: "cet exercice",
  },
  prediction: {
    saisie: "Ce que la console affichera",
    consigne: "Écrivez exactement ce qui s'affichera, une ligne par print(). Soumettez votre prédiction, puis exécutez le code pour la comparer.",
    consigneVersion: "Écrivez de nouveau ce que la console affichera, sans exécuter le code. Soumettez votre prédiction, puis comparez.",
    nom: "cet exercice",
  },
  texte: {
    saisie: "Votre réponse",
    consigne: "Écrivez votre réponse comme sur papier, puis soumettez-la avant de consulter les réponses.",
    consigneVersion: "Réécrivez votre réponse comme sur papier, puis soumettez-la.",
    nom: "cet exercice",
  },
};

function dateLisible(ms: number): string {
  return premierDuMois(new Date(ms).toLocaleString("fr-CA", { dateStyle: "long", timeStyle: "short" }));
}

/** « Tentative initiale » pour la première version, « Version 2 », « Version 3 »… pour les suivantes. */
function nomVersion(index: number): string {
  return index === 0 ? "Tentative initiale" : `Version ${index + 1}`;
}

function nomFichier(index: number): string {
  return index === 0 ? "tentative.py" : `version_${index + 1}.py`;
}

/**
 * Tentative d'un exercice « comme à l'examen ». Chaque version est un essai unique, comme à l'examen :
 * l'étudiant·e l'écrit dans une boîte de texte brut sans pouvoir l'exécuter, la soumet (elle est alors figée),
 * puis peut l'exécuter, la copier (pour PyCharm) et écrire une nouvelle version
 * (à partir de zéro ou d'une copie). La dernière version s'affiche; les précédentes sont repliées dessous.
 * Enregistré dans progression/{uid}/tentatives/{id} (voir README.md).
 */
export default function TentativeExercice({ id, genre = "programme", code, depart = "" }: Props): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  const executionPossible = !siteConfig.customFields?.horsLigne;
  const departNormalise = desindenter(depart);
  const pageBlanche = departNormalise ? departNormalise + "\n\n" : "";
  const codeEnonce = code ? desindenter(code) : undefined;
  const analyser = useCallback((brut: string | null) => lireSauvegarde(brut, pageBlanche), [pageBlanche]);
  const { sauvegarde, mettreAJour, etat, erreur, enregistrement } = useProgression<Sauvegarde>({
    type: "tentatives",
    id,
    analyser,
  });
  const libelles = LIBELLES[genre];

  const [confirmer, setConfirmer] = useState<"abandonner" | null>(null);
  const [choisirDepart, setChoisirDepart] = useState(false);
  // Panneau d'exécution ouvert : quelle version, et une clé pour relancer (nouveau montage) à chaque clic.
  const [execution, setExecution] = useState<{ source: Source; code: string; cle: number } | null>(null);
  const executer = (source: Source, texte: string) => {
    setExecution((e) => ({ source, code: normaliserTexte(texte), cle: (e?.cle ?? 0) + 1 }));
  };

  const panneau = (source: Source) =>
    execution?.source === source && (
      <Suspense fallback={<p className={styles.note}>Chargement…</p>}>
        <ExecutionDirecte
          key={execution.cle}
          code={execution.code}
          modifiable={false}
          marquerErreur={source !== "enonce"}
          titre={
            source === "enonce"
              ? "Exécution du code de l'énoncé"
              : source === 0
                ? "Exécution de votre tentative initiale"
                : `Exécution de votre version ${source + 1}`
          }
          onFermer={() => setExecution(null)}
        />
      </Suspense>
    );

  const boutonExecuter = (index: number, v: Version, principal: boolean) =>
    executionPossible &&
    genre === "programme" && (
      <button type="button" className={principal ? es.boutonPrincipal : es.boutonSecondaire} onClick={() => executer(index, v.texte)}>
        ▶ Exécuter {index === 0 ? "ma tentative initiale" : `la version ${index + 1}`}
      </button>
    );

  const boutonEnonce = executionPossible && genre === "prediction" && codeEnonce && (
    <button type="button" className={es.boutonPrincipal} onClick={() => executer("enonce", codeEnonce)}>
      ▶ Exécuter le code de l'énoncé pour comparer
    </button>
  );

  /** Versions soumises précédentes (les `nombre` premières), repliées, de la plus récente à la plus ancienne. */
  /** Contenu d'une version soumise : le code, puis Copier / Exécuter. */
  const detailVersion = (v: Version, i: number) => (
    <>
      <Lecture texte={v.texte} python={genre === "programme"} titre={nomFichier(i)} />
      <div className={styles.boutons}>
        <BoutonCopier texte={v.texte} />
        {boutonExecuter(i, v, false)}
      </div>
      {panneau(i)}
    </>
  );

  /**
   * Versions soumises précédentes (les `nombre` premières), repliées. Une seule : son contenu directement.
   * Plusieurs : une liste (de la plus récente à la plus ancienne) où chaque version se déplie séparément.
   */
  const historique = (versions: Version[], nombre: number) =>
    nombre > 0 && (
      <details className={styles.historique}>
        <summary>
          {nombre === 1 ? "📌 Revoir ma tentative initiale" : `🗂️ Revoir mes versions précédentes (${nombre})`}
        </summary>
        <div className={styles.historiqueContenu}>
          {nombre === 1 ? (
            <>
              <span className={styles.note}>soumise le {dateLisible(versions[0].le)}</span>
              {detailVersion(versions[0], 0)}
            </>
          ) : (
            <ul className={styles.listeVersions}>
              {versions
                .slice(0, nombre)
                .map((v, i) => ({ v, i }))
                .reverse()
                .map(({ v, i }) => (
                  <li key={i}>
                    <details className={styles.versionHistorique}>
                      <summary>
                        <span className={styles.pastille}>📌 {nomVersion(i)}</span>
                        <span className={styles.note}>soumise le {dateLisible(v.le)}</span>
                      </summary>
                      <div className={styles.versionContenu}>{detailVersion(v, i)}</div>
                    </details>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </details>
    );

  const contenu = () => {
    if (!sauvegarde) return <p className={styles.note}>Chargement…</p>;
    const { versions, brouillon } = sauvegarde;
    const n = versions.length;

    // Écriture d'une version (la tentative initiale si n = 0) : sans exécution, comme à l'examen.
    if (brouillon !== null) {
      const vide = brouillon.trim() === "" || normaliserTexte(brouillon) === departNormalise;
      const place = peutSoumettre(sauvegarde);
      return (
        <>
          {n === 0 ? (
            <Pourquoi />
          ) : (
            <div className={styles.entete}>
              <span className={clsx(styles.pastille, styles.pastilleEnCours)}>✏️ Version {n + 1} en cours</span>
              <span className={styles.note}>pas d'exécution avant la soumission, comme à l'examen</span>
            </div>
          )}
          <p className={styles.consigne}>{n === 0 ? libelles.consigne : libelles.consigneVersion}</p>
          <Editeur
            titre={nomFichier(n)}
            valeur={brouillon}
            onChange={(texte) => mettreAJour((s) => ({ ...s, brouillon: texte }))}
            etiquette={n === 0 ? libelles.saisie : `${libelles.saisie} (version ${n + 1})`}
            numeros={genre !== "texte"}
          />
          {confirmer === "abandonner" ? (
            <div className={clsx(ts.confirmation, styles.confirmation)} role="alertdialog" aria-label="Abandonner la version">
              <p>
                Abandonner la version {n + 1}? Ce que vous y avez écrit sera <strong>effacé</strong>. Vos versions soumises ne changent pas.
              </p>
              <div className={styles.boutons}>
                <button
                  type="button"
                  className={es.boutonSecondaire}
                  onClick={() => {
                    setConfirmer(null);
                    mettreAJour((s) => (s.versions.length > 0 ? { ...s, brouillon: null } : s));
                  }}
                >
                  🗑️ Abandonner cette version
                </button>
                <button type="button" className={es.boutonPrincipal} onClick={() => setConfirmer(null)}>
                  Continuer à écrire
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.boutons}>
              <button type="button" className={es.boutonPrincipal} disabled={vide || !place} onClick={() => {
                  // Soumise directement, sans confirmation (on peut toujours écrire une nouvelle version).
                  setExecution(null);
                  mettreAJour((s) => soumettre(s, Date.now()));
                }}
              >
                📨 {n === 0 ? "Soumettre ma tentative" : `Soumettre la version ${n + 1}`}
              </button>
              {n > 0 && (
                <button type="button" className={es.boutonSecondaire} onClick={() => setConfirmer("abandonner")}>
                  Abandonner
                </button>
              )}
              <span className={styles.note}>
                {!place
                  ? "Il n'y a plus de place pour enregistrer une autre version de cet exercice."
                  : vide
                    ? "Écrivez ce que vous savez, même si c'est incomplet."
                    : n === 0
                      ? "Votre brouillon est enregistré automatiquement. Une fois soumise, votre tentative est conservée telle quelle. Pas certain·e? Soumettez quand même : c'est le but."
                      : "Votre brouillon est enregistré automatiquement."}
              </span>
            </div>
          )}
          {historique(versions, n)}
        </>
      );
    }

    // Dernière version soumise, puis les précédentes repliées.
    const i = n - 1;
    const derniere = versions[i];
    const nom = i === 0 ? "Tentative" : `Version ${n}`;
    return (
      <>
        <div className={styles.entete}>
          <span className={styles.pastille}>📌 {i === 0 ? "Tentative initiale soumise" : `Version ${n} soumise`}</span>
          <span className={styles.note}>le {dateLisible(derniere.le)}</span>
        </div>
        <p className={styles.consigne}>
          {genre === "programme"
            ? `👍 ${nom} enregistrée. Maintenant, exécutez-la (ou collez-la dans PyCharm) : chaque erreur repérée est une notion de mieux maîtrisée pour l'examen.`
            : genre === "prediction"
              ? "👍 Prédiction enregistrée. Exécutez maintenant le code et comparez ligne par ligne : chaque différence vous indique une notion à revoir."
              : "👍 Réponse enregistrée. Comparez-la maintenant avec les réponses ci-dessous : chaque différence vous indique une notion à revoir."}
        </p>
        <Lecture texte={derniere.texte} python={genre === "programme"} titre={nomFichier(i)} />
        <div className={styles.boutons}>
          <BoutonCopier texte={derniere.texte} />
          {boutonExecuter(i, derniere, true)}
          {boutonEnonce}
          {!choisirDepart && (
            <button type="button" className={es.boutonSecondaire} onClick={() => setChoisirDepart(true)}>
              ✏️ Écrire une nouvelle version
            </button>
          )}
        </div>
        {choisirDepart && (
          <div className={clsx(ts.confirmation, styles.confirmation)} role="dialog" aria-label="Point de départ de la nouvelle version">
            <p>
              <strong>Repartir de zéro est le meilleur entraînement</strong>, idéalement quelques jours plus tard : à l'examen, vous écrirez tout
              le programme vous-même. Partir d'une copie vous fait seulement retoucher les lignes fautives.
            </p>
            <div className={styles.boutons}>
              <button
                type="button"
                className={es.boutonPrincipal}
                onClick={() => {
                  setChoisirDepart(false);
                  setExecution(null);
                  mettreAJour((s) => ({ ...s, brouillon: pageBlanche }));
                }}
              >
                🧹 Repartir de zéro (recommandé)
              </button>
              <button
                type="button"
                className={es.boutonSecondaire}
                onClick={() => {
                  setChoisirDepart(false);
                  setExecution(null);
                  mettreAJour((s) => ({ ...s, brouillon: s.versions[s.versions.length - 1]?.texte ?? pageBlanche }));
                }}
              >
                📄 Partir d'une copie {i === 0 ? "de ma tentative initiale" : `de la version ${n}`}
              </button>
              <button type="button" className={es.boutonSecondaire} onClick={() => setChoisirDepart(false)}>
                Annuler
              </button>
            </div>
          </div>
        )}
        {genre === "programme" && (
          <p className={styles.note}>📋 Vous pouvez aussi coller votre code dans PyCharm pour l'exécuter et repérer vos erreurs.</p>
        )}
        {panneau(genre === "prediction" ? "enonce" : i)}
        {historique(versions, n - 1)}
      </>
    );
  };

  return (
    <VoileProgression etat={etat} erreur={erreur} enregistrement={enregistrement} nom={libelles.nom}>
      <section className={clsx(ts.conteneur, styles.conteneur)} aria-label="Votre tentative">
        <div className={styles.titre}>
          ✍️ Votre tentative <span className={styles.note}>(sans documentation, comme à l'examen)</span>
        </div>
        {contenu()}
      </section>
    </VoileProgression>
  );
}

/** Pourquoi soumettre sa propre tentative, même imparfaite (sinon on cherche la bonne réponse pour la soumettre). */
function Pourquoi(): JSX.Element {
  return (
    <div className={styles.pourquoi}>
      <p className={styles.pourquoiTitre}>🎯 Pourquoi soumettre une tentative, même imparfaite?</p>
      <ul>
        <li>
          <strong>Ce n'est pas noté.</strong> Votre enseignant·e consulte les tentatives pour voir ce qui accroche et ajuster le cours, pas pour
          vous évaluer.
        </li>
        <li>
          <strong>C'est une répétition de l'examen</strong> : sans PyCharm ni documentation. Votre tentative vous montre ce que vous savez
          vraiment écrire seul·e, et ce qu'il reste à travailler.
        </li>
        <li>
          <strong>Vos erreurs sont le plus important.</strong> Une erreur trouvée en exécutant <em>votre</em> code s'apprend bien mieux qu'une
          bonne réponse recopiée. Chercher la solution ailleurs avant de soumettre, c'est vous priver de l'exercice.
        </li>
      </ul>
    </div>
  );
}

/** Boîte de saisie en texte brut : police à chasse fixe, numéros de ligne, Tab = 4 espaces. */
export function Editeur({
  titre,
  valeur,
  onChange,
  etiquette,
  numeros,
  colore,
}: {
  titre: string;
  valeur: string;
  onChange: (texte: string) => void;
  etiquette: string;
  numeros: boolean;
  /** Coloration syntaxique Python (éditeur des enseignant·es; les exercices restent en texte brut, comme sur papier). */
  colore?: boolean;
}): JSX.Element {
  const theme = usePrismTheme();
  const couche = useRef<HTMLPreElement>(null);
  const zone = useRef<HTMLTextAreaElement>(null);
  const lignes = nettoyerFrappe(valeur).split("\n").length;
  const changer = (texte: string) => onChange(nettoyerFrappe(texte).slice(0, TAILLE_MAX));
  const coller = (e: React.ClipboardEvent<HTMLTextAreaElement>) => collerNettoye(e, valeur, changer);

  // La zone grandit avec le texte (jamais de défilement interne) : les numéros de ligne restent alignés,
  // et tout le programme est visible, comme sur papier. La hauteur inclut l'éventuelle barre de défilement horizontale.
  // Dans un onglet ou un bloc replié (caché), la hauteur mesurée serait 0 : on attend qu'il soit affiché.
  const ajusterHauteur = useCallback(() => {
    const z = zone.current;
    if (!z || z.getClientRects().length === 0) return;
    z.style.height = "auto";
    z.style.height = `${z.scrollHeight + z.offsetHeight - z.clientHeight}px`;
    z.scrollTop = 0;
  }, []);
  useEffetMiseEnPage(ajusterHauteur, [valeur, ajusterHauteur]);
  // Recalcul quand la boîte devient visible (onglet ouvert) ou change de largeur (barre de défilement horizontale).
  useEffect(() => {
    const parent = zone.current?.parentElement;
    if (!parent || typeof ResizeObserver === "undefined") return;
    let largeur = -1;
    let image = 0;
    const observateur = new ResizeObserver(([entree]) => {
      if (entree.contentRect.width === largeur) return; // Seulement la hauteur a changé : c'est nous.
      largeur = entree.contentRect.width;
      // À l'image suivante : changer la hauteur pendant l'observation crée une boucle
      // (« ResizeObserver loop completed with undelivered notifications »).
      cancelAnimationFrame(image);
      image = requestAnimationFrame(ajusterHauteur);
    });
    observateur.observe(parent);
    return () => {
      cancelAnimationFrame(image);
      observateur.disconnect();
    };
  }, [ajusterHauteur]);

  /** Tab insère 4 espaces (Maj+Tab retire une indentation). Échap puis Tab quitte la zone. */
  const touche = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const z = e.currentTarget;
    const { selectionStart: d, selectionEnd: f } = z;
    if (e.key === "Tab" && !z.dataset.sortie) {
      e.preventDefault();
      if (e.shiftKey) {
        const debutLigne = valeur.lastIndexOf("\n", d - 1) + 1;
        const retrait = valeur.slice(debutLigne, debutLigne + 4).match(/^ */)?.[0].length ?? 0;
        if (retrait === 0) return;
        changer(valeur.slice(0, debutLigne) + valeur.slice(debutLigne + retrait));
        requestAnimationFrame(() => z.setSelectionRange(Math.max(debutLigne, d - retrait), Math.max(debutLigne, f - retrait)));
      } else {
        changer(valeur.slice(0, d) + "    " + valeur.slice(f));
        requestAnimationFrame(() => z.setSelectionRange(d + 4, d + 4));
      }
    } else if (e.key === "Escape") {
      // La prochaine touche Tab quitte la zone (accessibilité au clavier).
      z.dataset.sortie = "1";
    } else {
      delete z.dataset.sortie;
    }
  };

  return (
    <div className={clsx(ts.code, es.edition, styles.editeur)}>
      <div className={ts.fenetreBarre}>
        <span className={ts.fenetrePoints} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className={ts.fenetreTitre}>{titre}</span>
      </div>
      <div className={clsx(es.editeur, styles.corpsEditeur)} onClick={() => zone.current?.focus()}>
        {numeros && (
          <div className={es.numeros} aria-hidden>
            {Array.from({ length: Math.max(lignes, 6) }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        )}
        <div className={styles.pile}>
          {colore && (
            <Highlight theme={theme} code={valeur} language="python">
              {({ tokens, getTokenProps }) => (
                <pre ref={couche} className={styles.couche} aria-hidden style={{ color: theme.plain.color }}>
                  {tokens.map((jetons, i) => (
                    <div key={i}>
                      {jetons.map((token, k) => (
                        <span key={k} {...getTokenProps({ token })} />
                      ))}
                                          </div>
                  ))}
                </pre>
              )}
            </Highlight>
          )}
          <textarea
            ref={zone}
            className={clsx(es.zoneTexte, styles.zoneTexte, colore && styles.zoneColoree)}
            onScroll={(e) => couche.current && (couche.current.scrollLeft = e.currentTarget.scrollLeft)}
            value={valeur}
            onChange={(e) => changer(e.target.value)}
            onKeyDown={touche}
            onPaste={coller}
            onBlur={(e) => delete e.currentTarget.dataset.sortie}
            rows={Math.max(6, lignes + 1)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            aria-label={etiquette}
          />
        </div>
      </div>
      <div className={es.barreEdition}>
        <span className={es.astuce}>
          <kbd>Tab</kbd> indenter · <kbd>Maj</kbd>+<kbd>Tab</kbd> désindenter · <kbd>Échap</kbd> puis <kbd>Tab</kbd> quitter
        </span>
      </div>
    </div>
  );
}

/** Version soumise, en lecture seule. */
function Lecture({ texte, python, titre }: { texte: string; python: boolean; titre: string }): JSX.Element {
  if (python) return <PanneauCode code={texte || " "} titre={titre} ligneCourante={null} lignePrecedente={null} ligneErreur={null} />;
  return (
    <div className={ts.code}>
      <div className={ts.fenetreBarre}>
        <span className={ts.fenetrePoints} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className={ts.fenetreTitre}>{titre}</span>
      </div>
      <pre className={styles.lecture}>{texte}</pre>
    </div>
  );
}

function BoutonCopier({ texte }: { texte: string }): JSX.Element {
  const [copie, setCopie] = useState<"non" | "oui" | "echec">("non");
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie("oui");
    } catch {
      setCopie("echec");
    }
    setTimeout(() => setCopie("non"), 2000);
  };
  return (
    <button type="button" className={es.boutonSecondaire} onClick={copier} aria-live="polite">
      {copie === "oui" ? "✓ Copié!" : copie === "echec" ? "⚠️ Copie impossible (sélectionnez le texte)" : "📋 Copier"}
    </button>
  );
}
