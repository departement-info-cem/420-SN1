import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import { Contexte, appliquer, creerActions, type ActionsAideMemoire, type SuiviEssai } from "../AideMemoireContext";
import BlocRendu from "../BlocRendu";
import BlocEpinglable from "../BoutonEpingler";
import Feuille from "../Feuille";
import { blocs, urlSource } from "../registre";
import { aideMemoireVide } from "../stockage";
import guide from "../../TraceInteractive/guide.module.css";
import Guide from "./Guide";
import { BLOC_CONVERSION, BLOC_PLUS, gesteFait, prochaineEtape, type CleEtape } from "./etapes";
import styles from "./essai.module.css";

const trouver = (motif: RegExp) => Object.keys(blocs).find((ref) => motif.test(ref));

const RESUME: [ReactNode, string][] = [
  ["📌", "Ajouter un bloc à l'aide-mémoire (dans une rencontre, passez la souris sur le bloc)"],
  ["📂", "Ranger un bloc dans une section, ou le changer de section"],
  ["✂️", "Cacher les parties inutiles d'un bloc"],
  ["📝", "Écrire une note personnelle sous un bloc"],
  ["◧", "Placer deux blocs côte à côte"],
  ["⠿", "Glisser un bloc ou une section pour changer l'ordre"],
  ["🗑️", "Retirer un bloc de l'aide-mémoire (il reste dans la rencontre)"],
  ["↗", "Revoir le bloc dans la rencontre d'où il vient"],
  ["🔎", "Chercher un mot dans tout l'aide-mémoire"],
  ["⛶", "Afficher l'aide-mémoire en plein écran"],
];

/**
 * Essai de l'aide-mémoire : les vrais composants (boutons 📌, feuille), mais avec une feuille gardée en mémoire seulement.
 * Rien n'est lu ni écrit dans le compte, et aucune connexion n'est nécessaire.
 */
export default function Atelier({ onRecommencer, onFermer }: { onRecommencer: () => void; onFermer: () => void }): JSX.Element | null {
  const [aideMemoire, setAideMemoire] = useState(aideMemoireVide);
  const [ecran, setEcran] = useState<"rencontre" | "feuille">("rencontre");
  const [mode, setMode] = useState<"organiser" | "consulter">("organiser");
  const [panneaux, setPanneaux] = useState<Record<string, boolean>>({});
  const [recherche, setRecherche] = useState({ terme: "", nb: 0 });
  const [deplace, setDeplace] = useState(false);
  const [faites, setFaites] = useState<ReadonlySet<CleEtape>>(() => new Set());
  const [guideOuvert, setGuideOuvert] = useState(true);
  const [etroit] = useState(() => window.matchMedia("(max-width: 700px)").matches);
  const racine = useRef<HTMLDivElement>(null);
  const fin = useRef<HTMLDivElement>(null);
  const [a, b] = useMemo(() => [trouver(BLOC_CONVERSION), trouver(BLOC_PLUS)], []);

  const surPanneau = useCallback<SuiviEssai["surPanneau"]>(
    (ref, panneau, ouvert) => setPanneaux((p) => (!!p[`${panneau}:${ref}`] === ouvert ? p : { ...p, [`${panneau}:${ref}`]: ouvert })),
    [],
  );
  const surRecherche = useCallback<SuiviEssai["surRecherche"]>((terme, nb) => setRecherche({ terme, nb }), []);

  const valeur = useMemo<ActionsAideMemoire>(() => {
    const actions = creerActions(aideMemoire, (f, garderVides) => setAideMemoire((avant) => appliquer(avant, f, garderVides)));
    return {
      ...actions,
      deplacerElement: (...args) => {
        actions.deplacerElement(...args);
        setDeplace(true);
      },
      disponible: true,
      pret: true,
      erreurChargement: null,
      enregistrement: "inactif",
      etatNotes: "modifiables",
      demanderNotes: () => {},
      essai: { mode, changerMode: setMode, surPanneau, surRecherche },
    };
  }, [aideMemoire, mode, surPanneau, surRecherche]);

  const etat = {
    ecran,
    mode,
    aideMemoire,
    masquageOuvert: !!panneaux[`masquage:${a}`],
    noteOuverte: !!panneaux[`note:${a}`],
    deplace,
    recherche,
    faites,
    etroit,
  };
  const etape = a && b ? prochaineEtape(etat, a, b) : null;
  const terminer = (cle: CleEtape) => setFaites((f) => new Set(f).add(cle));
  const vientDeFinir = etape && gesteFait(etape.etape, etat, a!, b!) ? etape.etape : null;
  useEffect(() => {
    if (vientDeFinir) terminer(vientDeFinir);
  }, [vientDeFinir]);

  const termine = !etape;
  useEffect(() => {
    if (termine) fin.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [termine]);

  // Blocs renommés ou retirés de la rencontre 1 (voir etapes.test.mjs).
  if (!a || !b) return null;

  const nbAClasser = aideMemoire.sections.find((s) => s.id === THEME_A_CLASSER)?.elements.length ?? 0;
  const onglet = (cle: "rencontre" | "feuille", contenu: ReactNode) => (
    <button
      type="button"
      data-guide={`onglet-${cle}`}
      className={clsx(styles.onglet, ecran === cle && styles.ongletActif)}
      aria-pressed={ecran === cle}
      onClick={() => setEcran(cle)}
    >
      {contenu}
    </button>
  );

  return (
    <Contexte.Provider value={valeur}>
      {termine && (
        <div ref={fin} className={styles.fin}>
          <strong className={styles.finTitre}>🎉 Bravo! Vous savez utiliser l'aide-mémoire.</strong>
          <p>À vous maintenant, avec le vrai :</p>
          <ol>
            <li>
              <Link to="/connexion">Connectez-vous au site</Link> avec votre compte GitHub, si ce n'est pas déjà fait. Sans connexion, les punaises 📌
              n'apparaissent pas.
            </li>
            <li>
              Ouvrez <Link to={urlSource(blocs[a], a)!}>le bloc « Changement de type » de la rencontre 1</Link>, passez la souris dessus et cliquez sur 📌.
            </li>
            <li>
              Ouvrez {/* Déjà sur cette page : fermer l'essai montre la vraie feuille. */}{" "}
              <Link to="/aidememoire/mon-aide-memoire" onClick={onFermer}>
                Mon aide-mémoire
              </Link> et rangez votre bloc. Tout est enregistré automatiquement.
            </li>
          </ol>
          <details open>
            <summary>Tous les boutons, en un coup d'œil</summary>
            <ul className={styles.resume}>
              {RESUME.map(([icone, role]) => (
                <li key={role}>
                  <span aria-hidden>{icone}</span> {role}
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
      <div ref={racine} className={clsx("am-essai", styles.atelier)}>
        <div className={styles.barre}>
          <span className={styles.etiquette}>🧪 Essai : rien n'est enregistré</span>
          <span className={styles.commandes}>
            {!termine && !guideOuvert && (
              <button type="button" className={guide.boutonGuide} onClick={() => setGuideOuvert(true)}>
                🧭 Reprendre le guide
              </button>
            )}
            <button type="button" className={styles.commande} onClick={onRecommencer}>
              ↺ Recommencer
            </button>
            <button type="button" className={styles.commande} onClick={onFermer}>
              ✕ Fermer l'essai
            </button>
          </span>
        </div>
        <div className={styles.onglets}>
          {onglet("rencontre", "📖 Rencontre 1")}
          {onglet(
            "feuille",
            <>
              📌 Mon aide-mémoire
              {nbAClasser > 0 && (
                <span className={styles.badge} aria-label={`${nbAClasser} à classer`}>
                  {nbAClasser}
                </span>
              )}
            </>,
          )}
        </div>
        <div className={styles.ecran}>
          {ecran === "rencontre" ? (
            <>
              <p className={styles.extrait}>Extrait de l'onglet « Types » de la rencontre 1</p>
              {[a, b].map((ref) => (
                <BlocEpinglable key={ref} amId={ref} type="admonition">
                  <BlocRendu refBloc={ref} masques={[]} masquageActif={false} onChangerMasques={() => undefined} />
                </BlocEpinglable>
              ))}
            </>
          ) : (
            <Feuille />
          )}
        </div>
      </div>
      {etape && guideOuvert && (
        <Guide etape={etape} racine={racine} onSuite={() => terminer(etape.etape)} onFermer={() => setGuideOuvert(false)} />
      )}
    </Contexte.Provider>
  );
}
