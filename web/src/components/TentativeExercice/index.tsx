import React, { JSX, Suspense, lazy, useCallback, useRef, useState } from "react";
import clsx from "clsx";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useProgression, VoileProgression } from "../Progression";
import { PanneauCode } from "../TraceInteractive/partage";
import ts from "../TraceInteractive/styles.module.css";
import es from "../ExecutionPasAPas/styles.module.css";
import { TAILLE_MAX, desindenter, lireSauvegarde, normaliserTexte, type Sauvegarde } from "./donnees";
import styles from "./styles.module.css";

const ExecutionDirecte = lazy(() => import("../ExecutionPasAPas/ExecutionDirecte"));

/**
 * - programme : l'étudiant·e écrit un programme; après la soumission, il ou elle l'exécute et le corrige;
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

type Source = "soumise" | "corrigee" | "enonce";

const LIBELLES: Record<Genre, { saisie: string; consigne: string; nom: string }> = {
  programme: {
    saisie: "Votre programme",
    consigne:
      "Écrivez votre code comme sur papier : pas d'exécution, pas de coloration, pas d'autocomplétion. Soumettez-le, puis exécutez-le pour trouver vos erreurs.",
    nom: "cet exercice",
  },
  prediction: {
    saisie: "Ce que la console affichera",
    consigne: "Écrivez exactement ce qui s'affichera, une ligne par print(). Soumettez votre prédiction, puis exécutez le code pour la comparer.",
    nom: "cet exercice",
  },
  texte: {
    saisie: "Votre réponse",
    consigne: "Écrivez votre réponse comme sur papier, puis soumettez-la avant de consulter les réponses.",
    nom: "cet exercice",
  },
};

function dateLisible(ms: number): string {
  return new Date(ms).toLocaleString("fr-CA", { dateStyle: "long", timeStyle: "short" });
}

/**
 * Tentative d'un exercice « comme à l'examen » : l'étudiant·e écrit sa réponse dans une boîte de texte brut,
 * la soumet (elle est alors figée), puis peut la copier (pour PyCharm), l'exécuter à l'écran et la corriger
 * dans une copie. Enregistré dans progression/{uid}/tentatives/{id} (voir README.md).
 */
export default function TentativeExercice({ id, genre = "programme", code, depart = "" }: Props): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  const executionPossible = !siteConfig.customFields?.horsLigne;
  const departNormalise = desindenter(depart);
  const codeEnonce = code ? desindenter(code) : undefined;
  const analyser = useCallback((brut: string | null) => lireSauvegarde(brut, departNormalise ? departNormalise + "\n\n" : ""), [departNormalise]);
  const { sauvegarde, mettreAJour, etat, erreur, enregistrement } = useProgression<Sauvegarde>({
    type: "tentatives",
    id,
    analyser,
  });
  const libelles = LIBELLES[genre];

  const [confirmer, setConfirmer] = useState(false);
  // Panneau d'exécution ouvert : quelle version, et une clé pour relancer (nouveau montage) à chaque clic.
  const [execution, setExecution] = useState<{ source: Source; code: string; cle: number } | null>(null);
  const executer = (source: Source, texte: string) =>
    setExecution((e) => ({ source, code: normaliserTexte(texte), cle: (e?.cle ?? 0) + 1 }));

  const panneau = (source: Source) =>
    execution?.source === source && (
      <Suspense fallback={<p className={styles.note}>Chargement…</p>}>
        <ExecutionDirecte
          key={execution.cle}
          code={execution.code}
          modifiable={false}
          marquerErreur={source !== "enonce"}
          titre={source === "soumise" ? "Exécution de votre tentative" : source === "corrigee" ? "Exécution de votre version corrigée" : "Exécution du code de l'énoncé"}
          onFermer={() => setExecution(null)}
        />
      </Suspense>
    );

  const contenu = () => {
    if (!sauvegarde) return <p className={styles.note}>Chargement…</p>;
    const { soumise, corrigee, brouillon } = sauvegarde;

    if (!soumise) {
      const vide = brouillon.trim() === "" || normaliserTexte(brouillon) === departNormalise;
      return (
        <>
          <Pourquoi />
          <p className={styles.consigne}>{libelles.consigne}</p>
          <Editeur
            titre={genre === "programme" ? "tentative.py" : "tentative.txt"}
            valeur={brouillon}
            onChange={(texte) => mettreAJour((s) => ({ ...s, brouillon: texte }))}
            etiquette={libelles.saisie}
            numeros={genre !== "texte"}
          />
          {confirmer ? (
            <div className={clsx(ts.confirmation, styles.confirmation)} role="alertdialog" aria-label="Soumettre la tentative">
              <p>
                Une fois soumise, votre tentative <strong>ne pourra plus être modifiée</strong> : c'est voulu, elle montre où vous en êtes
                aujourd'hui. Elle n'est <strong>pas notée</strong>, et une tentative incomplète ou avec des erreurs est tout aussi utile qu'une
                réponse parfaite. Vous pourrez ensuite l'exécuter, trouver vos erreurs et la corriger dans une copie.
              </p>
              <div className={styles.boutons}>
                <button
                  type="button"
                  className={es.boutonPrincipal}
                  onClick={() => {
                    setConfirmer(false);
                    mettreAJour((s) => ({ ...s, soumise: { texte: normaliserTexte(s.brouillon), le: Date.now() } }));
                  }}
                >
                  📨 Soumettre
                </button>
                <button type="button" className={es.boutonSecondaire} onClick={() => setConfirmer(false)}>
                  Continuer à écrire
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.boutons}>
              <button type="button" className={es.boutonPrincipal} disabled={vide} onClick={() => setConfirmer(true)}>
                📨 Soumettre ma tentative
              </button>
              <span className={styles.note}>
                {vide
                  ? "Écrivez ce que vous savez, même si c'est incomplet."
                  : "Votre brouillon est enregistré automatiquement. Pas certain·e? Soumettez quand même : c'est le but."}
              </span>
            </div>
          )}
        </>
      );
    }

    return (
      <>
        <div className={styles.entete}>
          <span className={styles.pastille}>📌 Tentative soumise</span>
          <span className={styles.note}>le {dateLisible(soumise.le)} · ne peut plus être modifiée</span>
        </div>
        {!corrigee && (
          <p className={styles.consigne}>
            {genre === "programme"
              ? "👍 Tentative enregistrée. Maintenant, exécutez-la (ou collez-la dans PyCharm) : chaque erreur repérée est une notion de mieux maîtrisée pour l'examen."
              : genre === "prediction"
                ? "👍 Prédiction enregistrée. Exécutez maintenant le code et comparez ligne par ligne : chaque différence vous indique une notion à revoir."
                : "👍 Réponse enregistrée. Comparez-la maintenant avec les réponses ci-dessous : chaque différence vous indique une notion à revoir."}
          </p>
        )}
        <Lecture texte={soumise.texte} python={genre === "programme"} />
        <div className={styles.boutons}>
          <BoutonCopier texte={soumise.texte} />
          {executionPossible && genre === "programme" && (
            <button type="button" className={es.boutonPrincipal} onClick={() => executer("soumise", soumise.texte)}>
              ▶ Exécuter ma tentative
            </button>
          )}
          {executionPossible && genre === "prediction" && codeEnonce && (
            <button type="button" className={es.boutonPrincipal} onClick={() => executer("enonce", codeEnonce)}>
              ▶ Exécuter le code de l'énoncé pour comparer
            </button>
          )}
          {!corrigee && (
            <button
              type="button"
              className={es.boutonSecondaire}
              onClick={() => mettreAJour((s) => ({ ...s, corrigee: { texte: soumise.texte, le: Date.now() } }))}
            >
              ✏️ Corriger dans une copie
            </button>
          )}
        </div>
        {genre === "programme" && (
          <p className={styles.note}>
            📋 Vous pouvez aussi coller votre code dans PyCharm pour l'exécuter et repérer vos erreurs.
          </p>
        )}
        {panneau(genre === "prediction" ? "enonce" : "soumise")}

        {corrigee && (
          <div className={styles.corrigee}>
            <div className={styles.entete}>
              <span className={clsx(styles.pastille, styles.pastilleCorrigee)}>🛠️ Version corrigée</span>
              <span className={styles.note}>modifiée le {dateLisible(corrigee.le)} · votre tentative soumise reste intacte</span>
            </div>
            <Editeur
              titre={genre === "programme" ? "corrigee.py" : "corrigee.txt"}
              valeur={corrigee.texte}
              onChange={(texte) => mettreAJour((s) => ({ ...s, corrigee: { texte, le: Date.now() } }))}
              etiquette="Version corrigée"
              numeros={genre !== "texte"}
              onExecuter={executionPossible && genre === "programme" ? () => executer("corrigee", corrigee.texte) : undefined}
            />
            <div className={styles.boutons}>
              <BoutonCopier texte={normaliserTexte(corrigee.texte)} />
              {executionPossible && genre === "programme" && (
                <button type="button" className={es.boutonPrincipal} onClick={() => executer("corrigee", corrigee.texte)}>
                  ▶ Exécuter la version corrigée
                </button>
              )}
              {normaliserTexte(corrigee.texte) !== soumise.texte && (
                <button
                  type="button"
                  className={es.boutonSecondaire}
                  onClick={() => mettreAJour((s) => ({ ...s, corrigee: { texte: soumise.texte, le: Date.now() } }))}
                >
                  ↺ Repartir de ma tentative
                </button>
              )}
            </div>
            {panneau("corrigee")}
          </div>
        )}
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
function Editeur({
  titre,
  valeur,
  onChange,
  etiquette,
  numeros,
  onExecuter,
}: {
  titre: string;
  valeur: string;
  onChange: (texte: string) => void;
  etiquette: string;
  numeros: boolean;
  onExecuter?: () => void;
}): JSX.Element {
  const zone = useRef<HTMLTextAreaElement>(null);
  const lignes = valeur.split("\n").length;
  const changer = (texte: string) => onChange(texte.slice(0, TAILLE_MAX));

  /** Tab insère 4 espaces (Maj+Tab retire une indentation), Ctrl+Entrée exécute. Échap puis Tab quitte la zone. */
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
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && onExecuter) {
      e.preventDefault();
      onExecuter();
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
      <div className={es.editeur} onClick={() => zone.current?.focus()}>
        {numeros && (
          <div className={es.numeros} aria-hidden>
            {Array.from({ length: Math.max(lignes, 6) }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        )}
        <textarea
          ref={zone}
          className={clsx(es.zoneTexte, styles.zoneTexte)}
          value={valeur}
          onChange={(e) => changer(e.target.value)}
          onKeyDown={touche}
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
      <div className={es.barreEdition}>
        <span className={es.astuce}>
          <kbd>Tab</kbd> indenter · <kbd>Maj</kbd>+<kbd>Tab</kbd> désindenter · <kbd>Échap</kbd> puis <kbd>Tab</kbd> quitter
          {onExecuter && (
            <>
              {" "}
              · <kbd>Ctrl</kbd>+<kbd>Entrée</kbd> exécuter
            </>
          )}
        </span>
      </div>
    </div>
  );
}

/** Tentative soumise, en lecture seule. */
function Lecture({ texte, python }: { texte: string; python: boolean }): JSX.Element {
  if (python) return <PanneauCode code={texte || " "} ligneCourante={null} lignePrecedente={null} ligneErreur={null} />;
  return (
    <div className={ts.code}>
      <div className={ts.fenetreBarre}>
        <span className={ts.fenetrePoints} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className={ts.fenetreTitre}>tentative.txt</span>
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
