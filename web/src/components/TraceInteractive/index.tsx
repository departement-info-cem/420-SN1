import React, { JSX, useEffect, useId, useMemo, useRef, useState } from "react";
import { useProgression, VoileProgression } from "../Progression";
import { createPortal, flushSync } from "react-dom";
import clsx from "clsx";
import AncreActivite from "../Exercices/AncreActivite";
import type { TraceExercice } from "./types";
import {
  analyserPile,
  colonnesANommer,
  colonnesDe,
  colonnesSaisies,
  corriger,
  formaterPoints,
  ligneAttendue,
  lignesUtiles,
  ligneVide,
  lireSauvegarde,
  nettoyerCode,
  normContexte,
  normLigne,
  normValeur,
  nouvelId,
  porteeVide,
  sauvegardeNeuve,
  penalitesDe,
  porteeDuCode,
  valeurAttendue,
  valeurSaisie,
  variableExiste,
  type Colonne,
  type ColonneUnifiee,
  type Correction,
  type EtatCellule,
  type LigneAttendue,
  type LigneSaisie,
  type Paire,
  type PorteeSaisie,
  type Sauvegarde,
} from "./correction";
import { avecExplications } from "./explications";
import Guide, { BoutonGuide } from "./Guide";
import { guideOffert, prochaineEtape } from "./etapesGuide";
import { nomsDuCode } from "./noms";
import { Changements, PanneauCode, VITESSES, md, mouvementReduit, nomPortee, useDecalageCollant } from "./partage";
import styles from "./styles.module.css";

/**
 * Trace d'exécution interactive.
 *
 * 1. L'étudiant·e remplit le tableau de trace (# ligne, contexte, variables par portée, affichage).
 * 2. Il ou elle valide : score sur 2 (1 point pour la colonne « # ligne », 1 point réparti sur le reste),
 *    rappels ciblés selon les erreurs commises.
 * 3. Il ou elle « lance » le code : l'exécution avance pas à pas, la ligne exécutée est surlignée et le
 *    tableau est corrigé au fur et à mesure (sa réponse versus la bonne réponse), avec la pile d'appels,
 *    la console et une explication de chaque étape.
 *
 * Dans une page du cours : <TracesDuCours rencontre={3} /> (TracesDuCours.tsx).
 * `guide` : offre le guide pas à pas (Guide.tsx) pour apprendre à remplir le tableau.
 */
export default function TraceInteractive({ trace: brute, guide = false }: { trace: TraceExercice; guide?: boolean }): JSX.Element {
  const code = useMemo(() => nettoyerCode(brute.code), [brute]);
  const trace = useMemo(() => avecExplications(brute, code), [brute, code]);
  const [pleinEcran, setPleinEcran] = usePleinEcran();
  // Enregistrée dans le compte de l'étudiant (Firebase, voir src/components/Progression).
  const { sauvegarde, mettreAJour, etat, erreur, enregistrement } = useProgression<Sauvegarde>({
    type: "traces",
    id: trace.id,
    analyser: lireSauvegarde,
  });

  const correction = useMemo(
    () => (sauvegarde?.corrigee ? corriger(trace, sauvegarde.portees, lignesUtiles(sauvegarde.lignes)) : null),
    [trace, sauvegarde?.corrigee, sauvegarde?.lignes, sauvegarde?.portees],
  );

  const valider = () =>
    mettreAJour((s) => {
      const c = corriger(trace, s.portees, lignesUtiles(s.lignes));
      const entree = {
        date: Date.now(),
        total: c.total,
        pointsLigne: c.pointsLigne,
        pointsReste: c.pointsReste,
        indices: s.indices.length,
      };
      return { ...s, corrigee: true, historique: [...s.historique, entree].slice(-30) };
    });

  const recommencer = () =>
    mettreAJour((s) => ({ ...sauvegardeNeuve(s.historique), recopier: s.recopier }));

  return (
    <section
      className={clsx(styles.conteneur, pleinEcran && styles.pleinEcran)}
      aria-label={`Trace d'exécution interactive : ${trace.titre}`}
    >
      <AncreActivite id={`trace-${trace.id}`} />
      <Entete
        trace={trace}
        sauvegarde={sauvegarde}
        pleinEcran={pleinEcran}
        onPleinEcran={() => setPleinEcran((p) => !p)}
        avecPleinEcran={etat !== "connexion" && etat !== "refuse"}
      />
      {/* Sans session, seul l'exercice est flouté : l'en-tête (titre, notions) reste lisible. */}
      <VoileProgression etat={etat} erreur={erreur} enregistrement={enregistrement} nom="cette trace">
        {!sauvegarde ? (
          <p className={styles.note}>Chargement de la trace…</p>
        ) : correction ? (
          <VueCorrection
            trace={trace}
            code={code}
            sauvegarde={sauvegarde}
            correction={correction}
            onModifier={() => mettreAJour((s) => ({ ...s, corrigee: false }))}
            onRecommencer={recommencer}
            pleinEcran={pleinEcran}
            onPleinEcran={() => setPleinEcran(true)}
          />
        ) : (
          <Edition
            trace={trace}
            code={code}
            sauvegarde={sauvegarde}
            mettreAJour={mettreAJour}
            onValider={valider}
            onEffacer={recommencer}
            guide={guide}
          />
        )}
      </VoileProgression>
    </section>
  );
}

/* ═══════════════════════════════════ Utilitaires ═══════════════════════════════════ */

/** Plein écran : Échap pour quitter, la page derrière ne défile plus. */
export function usePleinEcran(): [boolean, React.Dispatch<React.SetStateAction<boolean>>] {
  const [pleinEcran, setPleinEcran] = useState(false);
  useEffect(() => {
    if (!pleinEcran) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Sur « document » : Échap ne ferme pas en plus la fenêtre qui contient la trace (écoutée sur « window »).
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setPleinEcran(false);
    };
    document.addEventListener("keydown", touche);
    return () => {
      document.body.style.overflow = avant;
      document.removeEventListener("keydown", touche);
    };
  }, [pleinEcran]);
  return [pleinEcran, setPleinEcran];
}

/** Fait monter un nombre de 0 jusqu'à `cible` (animation de score). */
function useCompteur(cible: number, duree = 1100): number {
  const [valeur, setValeur] = useState(0);
  useEffect(() => {
    if (mouvementReduit()) {
      setValeur(cible);
      return;
    }
    let raf = 0;
    const debut = performance.now();
    const pas = (t: number) => {
      const p = Math.min(1, (t - debut) / duree);
      setValeur(cible * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [cible, duree]);
  return valeur;
}

/** Type d'une ligne acceptée sans pénalité (non notée dans la solution). */
function typeDefinition(lignesCode: string[], numero: string): "def" | "import" {
  const texte = lignesCode[Number(normLigne(numero)) - 1] ?? "";
  return /^\s*(import|from)\s/.test(texte) ? "import" : "def";
}

function niveau(total: number): { emoji: string; titre: string } {
  if (total >= 2) return { emoji: "🏆", titre: "Trace parfaite!" };
  if (total >= 1.8) return { emoji: "🌟", titre: "Excellent!" };
  if (total >= 1.4) return { emoji: "🔥", titre: "Presque là!" };
  if (total >= 0.8) return { emoji: "💪", titre: "En progression" };
  return { emoji: "🌱", titre: "C'est un début" };
}

/* ═══════════════════════════════════ En-tête ═══════════════════════════════════ */

function Entete({
  trace,
  sauvegarde,
  pleinEcran,
  onPleinEcran,
  avecPleinEcran,
}: {
  trace: TraceExercice;
  sauvegarde: Sauvegarde | null;
  pleinEcran: boolean;
  onPleinEcran: () => void;
  /** Faux sous le voile de connexion : rien à agrandir. */
  avecPleinEcran: boolean;
}): JSX.Element {
  const historique = sauvegarde?.historique ?? [];
  const record = historique.length ? Math.max(...historique.map((h) => h.total)) : null;
  return (
    <header className={styles.hero}>
      <div className={styles.heroIcone} aria-hidden>
        🕵️
      </div>
      <div className={styles.heroTexte}>
        <div className={styles.surtitre}>Trace d'exécution interactive</div>
        <h3 className={styles.heroTitre}>{trace.titre}</h3>
        {historique.length > 0 && (
          <div className={styles.stats}>
            {record !== null && (
              <span className={clsx(styles.stat, styles.statRecord)}>
                🏅 Record : {formaterPoints(record)} / 2
              </span>
            )}
            <span className={styles.stat}>
              📈 {historique.length} tentative{historique.length > 1 ? "s" : ""}
            </span>
          </div>
        )}
        {trace.notions?.length ? (
          <ul className={styles.notions} aria-label="Notions visées">
            {trace.notions.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
      </div>
      {avecPleinEcran && (
        <BoutonPleinEcran actif={pleinEcran} onClick={onPleinEcran} />
      )}
    </header>
  );
}

export function BoutonPleinEcran({ actif, onClick }: { actif: boolean; onClick: () => void }): JSX.Element {
  return (
    <button
      type="button"
      className={styles.boutonPleinEcran}
      onClick={onClick}
      title={actif ? "Quitter le plein écran (Échap)" : "Plein écran : le code et le tableau côte à côte"}
      aria-pressed={actif}
    >
      {actif ? "✕" : "⛶"}
      <span className={styles.srOnly}>{actif ? "Quitter le plein écran" : "Plein écran"}</span>
    </button>
  );
}

/* ═══════════════════════════════════ Code ═══════════════════════════════════ */

/* ═══════════════════════════════════ Édition ═══════════════════════════════════ */

/**
 * Tableau à remplir. `trace` et `onValider` sont absents pendant une évaluation (voir evaluation.tsx) : la solution
 * n'est pas connue du navigateur, donc aucun coup de pouce ni validation.
 */
export function Edition({
  trace,
  code,
  sauvegarde,
  mettreAJour,
  onValider,
  onEffacer,
  guide = false,
}: {
  trace?: TraceExercice;
  code: string;
  sauvegarde: Sauvegarde;
  mettreAJour: (modif: (s: Sauvegarde) => Sauvegarde) => void;
  onValider?: () => void;
  onEffacer: () => void;
  /** Offre le guide pas à pas (sans effet sans `trace` : il a besoin de la solution). */
  guide?: boolean;
}): JSX.Element {
  const portees = sauvegarde.portees;
  const colonnes = useMemo(() => colonnesSaisies(portees), [portees]);
  const n = colonnes.length;
  const derniere = n + 2; // indice de la colonne « affichage »
  const lignes = sauvegarde.lignes;
  const [active, setActive] = useState(0);
  const [survol, setSurvol] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState<null | "valider" | "effacer">(null);
  /** Curseur dans un nom de variable : l'aide des raccourcis change. */
  const [nommeVariable, setNommeVariable] = useState(false);
  /** En-tête (portée ou variable) à nommer : l'étudiant·e a cliqué sur une case de cette colonne. */
  const [aNommer, setANommer] = useState<string | null>(null);
  const tableau = useRef<HTMLTableElement>(null);
  // Choix tirés du code seulement (ses fonctions et leurs variables) : la solution n'est pas toujours connue.
  const noms = useMemo(() => nomsDuCode(code), [code]);
  const contextes = noms.map((p) => p.nom);
  const racine = useRef<HTMLDivElement>(null);
  const [guideOuvert, setGuideOuvert] = useState(false);
  const etapeGuide = useMemo(
    () => (guideOuvert && trace ? prochaineEtape(trace, code, portees, sauvegarde.lignes) : null),
    [guideOuvert, trace, code, portees, sauvegarde.lignes],
  );

  // Les modifications qui créent une case à atteindre sont appliquées avec flushSync : la case existe
  // donc déjà au moment du focus, même si l'étudiant·e tape très vite.
  const focus = (r: number, c: number, sansDefilement = false) =>
    tableau.current
      ?.querySelector<HTMLInputElement>(`[data-r="${r}"][data-c="${c}"]`)
      ?.focus({ preventScroll: sansDefilement });
  const focusEntete = (id: string) => tableau.current?.querySelector<HTMLInputElement>(`[data-entete="${id}"]`)?.focus();

  const modifierLignes = (f: (l: LigneSaisie[]) => LigneSaisie[]) => mettreAJour((s) => ({ ...s, lignes: f(s.lignes) }));

  /* ─── Colonnes (portées et variables) ─── */

  const modifierPortees = (f: (p: PorteeSaisie[]) => PorteeSaisie[]) => mettreAJour((s) => ({ ...s, portees: f(s.portees) }));

  const renommerPortee = (id: string, nom: string) =>
    modifierPortees((ps) => ps.map((p) => (p.id === id ? { ...p, nom } : p)));

  const renommerVariable = (pid: string, vid: string, nom: string) =>
    modifierPortees((ps) =>
      ps.map((p) => (p.id === pid ? { ...p, variables: p.variables.map((v) => (v.id === vid ? { ...v, nom } : v)) } : p)),
    );

  const ajouterVariable = (pid: string, apres?: string) => {
    const v = { id: nouvelId(), nom: "" };
    flushSync(() =>
      modifierPortees((ps) =>
      ps.map((p) => {
        if (p.id !== pid) return p;
        const i = apres ? p.variables.findIndex((x) => x.id === apres) + 1 : p.variables.length;
        return { ...p, variables: [...p.variables.slice(0, i), v, ...p.variables.slice(i)] };
      }),
      ),
    );
    focusEntete(v.id);
  };

  const ajouterPortee = () => {
    const p = porteeVide();
    flushSync(() => modifierPortees((ps) => [...ps, p]));
    focusEntete(p.id);
  };

  const contientValeurs = (ids: string[]) => lignes.some((l) => ids.some((id) => (l.valeurs[id] ?? "").trim()));

  /** Retire des colonnes et les valeurs qui y étaient écrites (après confirmation s'il y en a). */
  const retirerColonnes = (ids: string[], message: string, f: (p: PorteeSaisie[]) => PorteeSaisie[]) => {
    if (contientValeurs(ids) && !window.confirm(message)) return;
    mettreAJour((s) => ({
      ...s,
      portees: f(s.portees),
      lignes: s.lignes.map((l) => {
        const valeurs = { ...l.valeurs };
        ids.forEach((id) => delete valeurs[id]);
        return { ...l, valeurs };
      }),
    }));
  };

  const supprimerVariable = (p: PorteeSaisie, vid: string) => {
    const nom = p.variables.find((v) => v.id === vid)?.nom || "sans nom";
    retirerColonnes([vid], `Supprimer la colonne « ${nom} » et les valeurs qu'elle contient?`, (ps) =>
      ps.map((x) => (x.id === p.id ? { ...x, variables: x.variables.filter((v) => v.id !== vid) } : x)),
    );
  };

  const supprimerPortee = (p: PorteeSaisie) =>
    retirerColonnes(
      p.variables.map((v) => v.id),
      `Supprimer la portée « ${p.nom || "sans nom"} », ses colonnes et leurs valeurs?`,
      (ps) => ps.filter((x) => x.id !== p.id),
    );

  const toucheEntete = (e: React.KeyboardEvent<HTMLInputElement>, p: PorteeSaisie, vid?: string) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!vid) focusEntete(p.variables[0].id);
    // Entrée sur un nom de variable : nouvelle colonne juste après, s'il reste des variables dans la portée.
    else if (!variableExiste(noms, p.nom, p.variables.find((v) => v.id === vid)?.nom ?? "")) setANommer(vid);
    else if (peutAjouterVariable(p)) ajouterVariable(p.id, vid);
  };

  /**
   * Une valeur sans nom de variable ne peut pas être corrigée : les cases d'une colonne restent verrouillées tant
   * que sa portée et sa variable ne sont pas choisies (ou si elles n'existent pas dans le code). Retourne l'en-tête à remplir (null : colonne ouverte).
   */
  const enteteManquant = (vid: string): string | null => {
    const p = portees.find((x) => x.variables.some((v) => v.id === vid));
    if (!p) return null;
    if (!porteeDuCode(noms, p.nom)) return p.id;
    return variableExiste(noms, p.nom, p.variables.find((v) => v.id === vid)!.nom) ? null : vid;
  };
  const sansNom = colonnesANommer(noms, portees, lignes);
  /** Message sous un en-tête à corriger (null : rien à signaler). Un nom inconnu vient d'un changement de portée ou d'une ancienne sauvegarde. */
  const alerteEntete = (id: string, nom: string, existe: boolean): string | null => {
    if (existe) return null;
    if (nom.trim()) return "N'existe pas ici";
    return id === aNommer || sansNom.some((vid) => enteteManquant(vid) === id) ? "Nom requis" : null;
  };

  /* ─── Lignes ─── */

  const nouvelle = (precedente?: LigneSaisie): LigneSaisie =>
    sauvegarde.recopier && precedente
      ? { ...ligneVide(), contexte: precedente.contexte, valeurs: { ...precedente.valeurs } }
      : ligneVide();

  const inserer = (index: number, ligne?: LigneSaisie) =>
    flushSync(() => modifierLignes((l) => [...l.slice(0, index), ligne ?? nouvelle(l[index - 1]), ...l.slice(index)]));

  const supprimer = (index: number) => {
    modifierLignes((l) => (l.length === 1 ? [ligneVide()] : l.filter((_, i) => i !== index)));
    setActive((a) => Math.max(0, Math.min(a, lignes.length - 2)));
  };

  const changer = (r: number, c: number, v: string) =>
    modifierLignes((l) =>
      l.map((x, i) => {
        if (i !== r) return x;
        if (c === 0) return { ...x, ligne: v };
        if (c === 1) return { ...x, contexte: v };
        if (c === derniere) return { ...x, affichage: v };
        return { ...x, valeurs: { ...x.valeurs, [colonnes[c - 2].id]: v } };
      }),
    );

  /** Clic sur une ligne du code : remplit « # ligne » de la ligne active, ou en ajoute une nouvelle. */
  const clicCode = (numero: number) => {
    // Avec le guide, le numéro va dans la ligne du tableau dont il parle, même si une autre est active.
    const r = etapeGuide?.cible.type === "code" ? etapeGuide.cible.r : Math.min(active, lignes.length - 1);
    if (!lignes[r].ligne.trim()) {
      changer(r, 0, String(numero));
      focus(r, 1, true);
    } else {
      inserer(r + 1, { ...nouvelle(lignes[r]), ligne: String(numero) });
      setActive(r + 1);
      focus(r + 1, 1, true);
    }
  };

  /** Recopie le contexte et les variables de la ligne du dessus. */
  const recopierDessus = (r: number) =>
    r > 0 &&
    modifierLignes((l) =>
      l.map((x, i) => (i === r ? { ...x, contexte: l[r - 1].contexte, valeurs: { ...l[r - 1].valeurs } } : x)),
    );

  const touche = (e: React.KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      if (r > 0) focus(r - 1, c);
    } else if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      if (r === lignes.length - 1) {
        if (e.key === "ArrowDown") return;
        inserer(r + 1);
      }
      focus(r + 1, c);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (r > 0) focus(r - 1, c);
    }
  };

  const comptes = useMemo(() => {
    const m = new Map<number, number>();
    lignes.forEach((l) => {
      const k = Number(normLigne(l.ligne));
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    });
    return m;
  }, [lignes]);

  const ligneMiseEnValeur = Number(normLigne(lignes[survol ?? active]?.ligne ?? "")) || null;
  /** Choix de noms pour une portée : on retire ceux qu'une AUTRE portée utilise déjà. */
  const choixPortee = (p: PorteeSaisie) =>
    contextes.filter(
      (nom) => !portees.some((q) => q.id !== p.id && q.nom.trim() && normContexte(q.nom) === normContexte(nom)),
    );

  /** Choix de noms pour une variable : celles de la portée qui n'ont pas déjà une AUTRE colonne. */
  const choixVariable = (p: PorteeSaisie, vid: string) =>
    (porteeDuCode(noms, p.nom)?.variables ?? []).filter((nom) => !p.variables.some((v) => v.id !== vid && v.nom.trim() === nom));
  const messageSansVariable = (p: PorteeSaisie) => {
    const connue = porteeDuCode(noms, p.nom);
    if (!connue) return "Choisir d'abord la portée";
    return connue.variables.length ? "Toutes les variables ont déjà une colonne" : "Aucune variable dans cette portée";
  };

  /** Toutes les portées (ou les variables d'une portée) du code sont là : plus rien à ajouter. */
  const peutAjouterPortee = portees.length < noms.length;
  const peutAjouterVariable = (p: PorteeSaisie) => {
    const connue = porteeDuCode(noms, p.nom);
    return !!connue && p.variables.length < connue.variables.length;
  };

  const colonnesSansNom = sansNom.length;
  const porteesSansNom = portees.filter((p) => !porteeDuCode(noms, p.nom)).length;

  const demanderValidation = () => {
    const utiles = lignesUtiles(lignes);
    if (!utiles.length || utiles.some((l) => !normLigne(l.ligne)) || colonnesSansNom || porteesSansNom) setConfirmation("valider");
    else onValider?.();
  };

  const indice = (cle: string) =>
    mettreAJour((s) => (s.indices.includes(cle) ? s : { ...s, indices: [...s.indices, cle] }));
  const problemes = [
    !lignesUtiles(lignes).length && "Votre tableau est vide.",
    lignesUtiles(lignes).some((l) => !normLigne(l.ligne)) && "Certaines lignes n'ont pas de numéro de ligne.",
    porteesSansNom > 0 && "Certaines portées n'ont pas de nom valide.",
    colonnesSansNom > 0 && "Certaines colonnes contiennent des valeurs mais n'ont pas de nom de variable valide.",
  ].filter(Boolean);

  return (
    <div ref={racine} className={styles.apparition}>
      {guide && trace && guideOffert(trace) && <BoutonGuide ouvert={guideOuvert} vierge={!lignesUtiles(lignes).length && colonnes.every((c) => !c.variable.trim())} onClick={() => setGuideOuvert((o) => !o)} />}
      {trace ? <Regles trace={trace} /> : <ReglesEvaluation />}

      <div className={styles.dispositionEdition}>
        <div className={styles.zoneCode}>
          <PanneauCode code={code} ligneSurvol={ligneMiseEnValeur} comptes={comptes} onClic={clicCode} />
          {trace && <CoupDePouce trace={trace} consultes={sauvegarde.indices} onConsulter={indice} />}
        </div>

        <div className={styles.zoneTableau}>
          <div className={styles.defilementTableau}>
            <table ref={tableau} className={clsx(styles.tableau, styles.tableauEdition)}>
              <thead>
                <tr>
                  <th rowSpan={3} className={styles.colIndex} aria-label="Numéro de la ligne du tableau" />
                  <th rowSpan={3} className={styles.colLigne}>
                    # ligne
                  </th>
                  <th rowSpan={3} className={styles.colContexte}>
                    contexte
                  </th>
                  <th colSpan={n} className={styles.enteteGroupe}>
                    <span className={styles.enteteGroupeContenu}>
                      Portées et variables
                      {peutAjouterPortee && (
                        <button
                          type="button"
                          data-guide="portee"
                          className={styles.boutonPortee}
                          onClick={ajouterPortee}
                          title="Ajouter une portée (une fonction)"
                        >
                          ＋ Portée
                        </button>
                      )}
                    </span>
                  </th>
                  <th rowSpan={3} className={styles.colAffichage}>
                    affichage
                  </th>
                  <th rowSpan={3} className={styles.colActions} aria-label="Actions" />
                </tr>
                <tr>
                  {portees.map((p) => {
                    const alerte = alerteEntete(p.id, p.nom, !!porteeDuCode(noms, p.nom));
                    return (
                    <th
                      key={p.id}
                      colSpan={p.variables.length}
                      className={clsx(styles.entetePortee, styles.debutPortee, alerte && styles.enteteRequis)}
                    >
                      <span className={styles.enteteModifiable}>
                        <span className={styles.genreEntete} aria-hidden>
                          portée
                        </span>
                        <ChampChoix
                          valeur={p.nom}
                          options={choixPortee(p)}
                          largeur={7}
                          onChange={(v) => renommerPortee(p.id, v)}
                          onKeyDown={(e) => toucheEntete(e, p)}
                          proprietes={{
                            "data-entete": p.id,
                            placeholder: "nom",
                            "aria-label": "Nom de la portée",
                            className: styles.saisieEntete,
                          }}
                        />
                        {portees.length > 1 && (
                          <button
                            type="button"
                            className={clsx(styles.boutonEntete, styles.boutonSupprimer)}
                            onClick={() => supprimerPortee(p)}
                            title="Supprimer cette portée"
                            aria-label={`Supprimer la portée ${p.nom || "sans nom"}`}
                          >
                            ✕
                          </button>
                        )}
                      </span>
                      {alerte && (
                        <span className={styles.etiquetteColonne} role="status">
                          {alerte}
                        </span>
                      )}
                    </th>
                    );
                  })}
                </tr>
                <tr>
                  {portees.flatMap((p) =>
                    p.variables.map((v, i) => {
                      const alerte = alerteEntete(v.id, v.nom, variableExiste(noms, p.nom, v.nom));
                      return (
                      <th key={v.id} className={clsx(styles.enteteVariable, i === 0 && styles.debutPortee, alerte && styles.enteteRequis)}>
                        <span className={styles.enteteModifiable}>
                          <ChampChoix
                            valeur={v.nom}
                            options={choixVariable(p, v.id)}
                            messageVide={messageSansVariable(p)}
                            largeur={3}
                            onChange={(nom) => renommerVariable(p.id, v.id, nom)}
                            onKeyDown={(e) => toucheEntete(e, p, v.id)}
                            proprietes={{
                              "data-entete": v.id,
                              onFocus: () => setNommeVariable(true),
                              onBlur: () => setNommeVariable(false),
                              placeholder: "var",
                              "aria-label": `Nom de la variable (portée ${p.nom || "sans nom"})`,
                              className: styles.saisieEntete,
                            }}
                          />
                          {p.variables.length > 1 && (
                            <button
                              type="button"
                              className={clsx(styles.boutonEntete, styles.boutonSupprimer, styles.boutonDiscret)}
                              onClick={() => supprimerVariable(p, v.id)}
                              title="Supprimer cette colonne"
                              aria-label={`Supprimer la colonne ${v.nom || "sans nom"}`}
                            >
                              ✕
                            </button>
                          )}
                          {/* Au bout des variables de la portée : là où la nouvelle colonne apparaît. */}
                          {i === p.variables.length - 1 && peutAjouterVariable(p) && (
                            <button
                              type="button"
                              data-guide={`variable-${p.id}`}
                              className={clsx(styles.boutonPortee, styles.boutonVariable)}
                              onClick={() => ajouterVariable(p.id)}
                              title={`Ajouter une variable (colonne) à la portée ${p.nom || "sans nom"}`}
                              aria-label={`Ajouter une variable à la portée ${p.nom || "sans nom"}`}
                            >
                              ＋ var
                            </button>
                          )}
                        </span>
                        {alerte && (
                          <span className={styles.etiquetteColonne} role="status">
                            {alerte}
                          </span>
                        )}
                      </th>
                      );
                    }),
                  )}
                </tr>
              </thead>
              <tbody>
                {lignes.map((l, r) => {
                  const prec = lignes[r - 1];
                  const cellule = (c: number, valeur: string, etiquette: string, extra?: string) => (
                    <input
                      data-r={r}
                      data-c={c}
                      value={valeur}
                      onChange={(e) => changer(r, c, e.target.value)}
                      onKeyDown={(e) => touche(e, r, c)}
                      onFocus={() => setActive(r)}
                      aria-label={`Ligne ${r + 1} du tableau, ${etiquette}`}
                      placeholder=" "
                      spellCheck={false}
                      autoComplete="off"
                      className={extra}
                    />
                  );
                  return (
                    <tr
                      key={r}
                      className={clsx(r === active && styles.ligneActive)}
                      onMouseEnter={() => setSurvol(r)}
                      onMouseLeave={() => setSurvol(null)}
                    >
                      <td className={styles.colIndex}>{r + 1}</td>
                      <td className={styles.colLigne}>
                        <input
                          data-r={r}
                          data-c={0}
                          value={l.ligne}
                          onChange={(e) => changer(r, 0, e.target.value.replace(/[^\d]/g, ""))}
                          onKeyDown={(e) => touche(e, r, 0)}
                          onFocus={() => setActive(r)}
                          aria-label={`Ligne ${r + 1} du tableau, numéro de la ligne exécutée`}
                          inputMode="numeric"
                          autoComplete="off"
                          className={styles.saisieLigne}
                        />
                      </td>
                      <td className={styles.colContexte}>
                        <ChampChoix
                          valeur={l.contexte}
                          options={contextes}
                          onChange={(v) => changer(r, 1, v)}
                          onKeyDown={(e) => touche(e, r, 1)}
                          proprietes={{
                            "data-r": r,
                            "data-c": 1,
                            onFocus: () => setActive(r),
                            "aria-label": `Ligne ${r + 1} du tableau, contexte`,
                          }}
                        />
                      </td>
                      {colonnes.map((c, k) => {
                        const v = l.valeurs[c.id] ?? "";
                        const manquant = enteteManquant(c.id);
                        if (manquant) {
                          return (
                            <td key={c.id} className={clsx(styles.colVariable, c.debutPortee && styles.debutPortee)}>
                              <input
                                readOnly
                                tabIndex={-1}
                                value={v}
                                placeholder=" "
                                aria-disabled
                                aria-label={`Ligne ${r + 1} du tableau, colonne à nommer d'abord`}
                                title="Choisir d'abord la variable (et sa portée) dans l'en-tête"
                                className={clsx(styles.saisieVariable, styles.saisieVerrouillee)}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setANommer(manquant);
                                  focusEntete(manquant);
                                }}
                              />
                            </td>
                          );
                        }
                        const change =
                          normValeur(v) !== "" && (!prec || normValeur(v) !== normValeur(prec.valeurs[c.id] ?? ""));
                        return (
                          <td key={c.id} className={clsx(styles.colVariable, c.debutPortee && styles.debutPortee)}>
                            {cellule(
                              k + 2,
                              v,
                              `variable ${c.variable || "sans nom"} (portée ${c.portee || "sans nom"})`,
                              clsx(styles.saisieVariable, change && styles.valeurChangee),
                            )}
                          </td>
                        );
                      })}
                      <td className={styles.colAffichage}>{cellule(derniere, l.affichage, "affichage", styles.saisieAffichage)}</td>
                      <td className={styles.colActions}>
                        <button
                          type="button"
                          className={styles.boutonLigne}
                          onClick={() => recopierDessus(r)}
                          disabled={r === 0}
                          title="Recopier le contexte et les variables de la ligne du dessus"
                          aria-label={`Recopier la ligne ${r} dans la ligne ${r + 1}`}
                        >
                          ⇣
                        </button>
                        <button
                          type="button"
                          className={styles.boutonLigne}
                          onClick={() => inserer(r)}
                          title="Insérer une ligne au-dessus"
                          aria-label={`Insérer une ligne au-dessus de la ligne ${r + 1}`}
                        >
                          ⤒
                        </button>
                        <button
                          type="button"
                          data-guide={`supprimer-${r}`}
                          className={clsx(styles.boutonLigne, styles.boutonSupprimer)}
                          onClick={() => supprimer(r)}
                          title="Supprimer cette ligne"
                          aria-label={`Supprimer la ligne ${r + 1}`}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.outilsTableau}>
            <button
              type="button"
              className={styles.boutonAjouter}
              onClick={() => {
                inserer(lignes.length);
                setActive(lignes.length);
                focus(lignes.length, 0);
              }}
            >
              ＋ Ajouter une ligne
            </button>
            <label className={styles.interrupteur}>
              <input
                type="checkbox"
                checked={sauvegarde.recopier}
                onChange={(e) => mettreAJour((s) => ({ ...s, recopier: e.target.checked }))}
              />
              <span aria-hidden className={styles.interrupteurPiste} />
              Recopier la ligne précédente
            </label>
            <span className={styles.raccourcis}>
              {nommeVariable ? (
                <>
                  <kbd>Entrée</kbd> ajouter une autre variable
                </>
              ) : (
                <>
                  <kbd>Entrée</kbd> ligne suivante · <kbd>↑</kbd> <kbd>↓</kbd> naviguer
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {confirmation && (
        <div className={clsx(styles.confirmation, confirmation === "effacer" && styles.confirmationDanger)} role="alertdialog">
          <span className={styles.confirmationIcone} aria-hidden>
            {confirmation === "effacer" ? "🗑️" : "🤔"}
          </span>
          <p>
            {confirmation === "effacer"
              ? "Effacer tout le tableau (colonnes et lignes)? Cette action est irréversible."
              : `${problemes.join(" ")} Valider quand même?`}
          </p>
          <div className={styles.actionsConfirmation}>
            <button type="button" className="button button--secondary button--sm" onClick={() => setConfirmation(null)}>
              Annuler
            </button>
            <button
              type="button"
              className={clsx("button button--sm", confirmation === "effacer" ? "button--danger" : "button--primary")}
              onClick={() => {
                setConfirmation(null);
                if (confirmation === "effacer") {
                  onEffacer();
                  setActive(0);
                } else onValider?.();
              }}
            >
              {confirmation === "effacer" ? "Effacer" : "Valider"}
            </button>
          </div>
        </div>
      )}

      {etapeGuide && trace && (
        <Guide
          etape={etapeGuide}
          nbEtapes={trace.etapes.length}
          racine={racine}
          consultes={sauvegarde.indices}
          onReponse={indice}
          onFermer={() => setGuideOuvert(false)}
        />
      )}

      <div className={styles.piedEdition}>
        <button type="button" className={styles.lienDiscret} onClick={() => setConfirmation("effacer")}>
          🗑️ Effacer le tableau
        </button>
        <span className={styles.note}>
          {n} colonne{n > 1 ? "s" : ""} de variables · {lignesUtiles(lignes).length} ligne
          {lignesUtiles(lignes).length > 1 ? "s" : ""} remplie{lignesUtiles(lignes).length > 1 ? "s" : ""} · sauvegarde
          automatique
        </span>
        {onValider && (
          <button type="button" data-guide="valider" className={clsx("button button--primary button--lg", styles.cta)} onClick={demanderValidation}>
            ✅ Valider ma trace
          </button>
        )}
      </div>
    </div>
  );
}

function CoupDePouce({
  trace,
  consultes,
  onConsulter,
}: {
  trace: TraceExercice;
  consultes: string[];
  onConsulter: (cle: string) => void;
}): JSX.Element {
  const sortieAttendue = trace.etapes
    .map((e) => e.affichage)
    .filter((a) => a)
    .join("\n");
  const nbColonnesAttendues = trace.portees.reduce((t, p) => t + p.variables.length, 0);
  return (
    <details className={styles.coupDePouce}>
      <summary>💡 Coup de pouce</summary>
      <p className={styles.note}>Chaque indice consulté est noté dans votre résultat.</p>
      <div className={styles.indices}>
        {consultes.includes("colonnes") ? (
          <p>
            Le tableau compte <strong>{nbColonnesAttendues} colonnes de variables</strong> en tout.
          </p>
        ) : (
          <button type="button" className={styles.boutonIndice} onClick={() => onConsulter("colonnes")}>
            Combien de colonnes de variables?
          </button>
        )}
        {consultes.includes("lignes") ? (
          <p>
            La trace complète compte <strong>{trace.etapes.length} lignes</strong>.
          </p>
        ) : (
          <button type="button" className={styles.boutonIndice} onClick={() => onConsulter("lignes")}>
            Combien de lignes compte la trace?
          </button>
        )}
        {consultes.includes("sortie") ? (
          <div>
            <p>Le programme affiche :</p>
            <pre className={styles.consoleMini}>{sortieAttendue || "(rien)"}</pre>
          </div>
        ) : (
          <button type="button" className={styles.boutonIndice} onClick={() => onConsulter("sortie")}>
            Qu'affiche le programme au complet?
          </button>
        )}
      </div>
    </details>
  );
}

function Regles({ trace }: { trace: TraceExercice }): JSX.Element {
  return (
    <details className={styles.regles}>
      <summary>📋 Comment remplir le tableau</summary>
      <ul>
        <li>
          <strong>Construisez vos colonnes</strong> : choisissez chaque <strong>portée</strong> (
          <code>globale</code> ou le nom d'une fonction) et, en dessous, <strong>une colonne par variable</strong>{" "}
          (paramètres compris). Ajoutez une variable avec <span className={styles.exempleBouton}>＋ var</span> (ou{" "}
          <kbd>Entrée</kbd> dans un nom de variable) et une portée avec{" "}
          <span className={styles.exempleBouton}>＋ Portée</span> (offert seulement si le code contient une fonction).
          Seuls les noms qui existent dans le code sont acceptés.
        </li>
        <li>
          <strong>Nommez chaque colonne avant de la remplir</strong> : ses cases sont verrouillées tant que la portée et
          la variable n'ont pas de nom.
        </li>
        <li>
          <strong>Une ligne du tableau par ligne exécutée</strong>, dans l'ordre du débogueur. Astuce : cliquez sur
          une ligne du code pour l'ajouter à la trace.
        </li>
        <li>
          <strong>Contexte</strong> : <code>globale</code>, ou le nom de la fonction en cours d'exécution.
        </li>
        <li>
          <strong>Variables</strong> : leur valeur <em>après</em> l'exécution de la ligne. Recopiez les valeurs qui
          n'ont pas changé (la case « Recopier » le fait pour vous à chaque nouvelle ligne).
        </li>
        <li>
          <strong>Laissez vide</strong> une variable qui n'existe pas encore ou qui n'est pas accessible : la case
          apparaît <span className={styles.exempleBarre}>barrée</span>, comme dans les exemples de trace.
        </li>
        <li>
          Pour une chaîne, les guillemets sont facultatifs. <code>4</code> et <code>4.0</code> sont acceptés tous
          les deux.
        </li>
        <li>
          <strong>Affichage</strong> : exactement ce qui apparaît dans la console, sans guillemets.
        </li>
        <li>
          <strong>Barème sur 2 points</strong>
          <ul>
            <li>
              <em># ligne</em> (1 point) :{" "}
              {penalitesDe(trace).oubliee === penalitesDe(trace).enTrop
                ? `−${formaterPoints(penalitesDe(trace).oubliee)} par ligne oubliée ou en trop`
                : `−${formaterPoints(penalitesDe(trace).oubliee)} par ligne oubliée, −${formaterPoints(penalitesDe(trace).enTrop)} par ligne en trop`}
              , −{formaterPoints(penalitesDe(trace).malPlacee)} par ligne au mauvais endroit.
            </li>
            <li>
              <em>Le reste</em> (1 point) : on corrige ce qui <strong>change</strong> sur chaque ligne et vos colonnes.
              <br />
              Une valeur mal recopiée coûte, mais une erreur n'est jamais comptée deux fois.
            </li>
          </ul>
        </li>
        <li>Vos réponses sont sauvegardées automatiquement dans votre compte du cours.</li>
      </ul>
    </details>
  );
}

/** Mêmes règles pendant une évaluation : au tutoiement, comme le reste de l'évaluation, sans barème détaillé. */
function ReglesEvaluation(): JSX.Element {
  return (
    <details className={styles.regles}>
      <summary>📋 Comment remplir le tableau</summary>
      <ul>
        <li>
          <strong>Construis tes colonnes</strong> : choisis chaque <strong>portée</strong> (<code>globale</code> ou le
          nom d'une fonction) et, en dessous, <strong>une colonne par variable</strong> (paramètres compris). Ajoute une
          variable avec <span className={styles.exempleBouton}>＋ var</span> (ou <kbd>Entrée</kbd> dans un nom de variable) et une
          portée avec <span className={styles.exempleBouton}>＋ Portée</span> (offert seulement si le code contient une fonction).
          Seuls les noms qui existent dans le code sont acceptés.
        </li>
        <li>
          <strong>Nomme chaque colonne avant de la remplir</strong> : ses cases sont verrouillées tant que la portée et la
          variable n'ont pas de nom.
        </li>
        <li>
          <strong>Une ligne du tableau par ligne exécutée</strong>, dans l'ordre du débogueur. Astuce : clique sur une ligne du
          code pour l'ajouter à la trace.
        </li>
        <li>
          <strong>Contexte</strong> : <code>globale</code>, ou le nom de la fonction en cours d'exécution.
        </li>
        <li>
          <strong>Variables</strong> : leur valeur <em>après</em> l'exécution de la ligne. Recopie les valeurs qui n'ont pas
          changé (l'option « Recopier la ligne précédente » le fait pour toi à chaque nouvelle ligne).
        </li>
        <li>
          <strong>Laisse vide</strong> une variable qui n'existe pas encore ou qui n'est pas accessible : la case apparaît{" "}
          <span className={styles.exempleBarre}>barrée</span>.
        </li>
        <li>
          Pour une chaîne, les guillemets sont facultatifs. <code>4</code> et <code>4.0</code> sont acceptés tous les deux.
        </li>
        <li>
          <strong>Affichage</strong> : exactement ce qui apparaît dans la console, sans guillemets.
        </li>
        <li>
          <strong>Barème</strong> : la moitié des points pour <em># ligne</em>, l'autre moitié pour le reste du tableau.
        </li>
      </ul>
    </details>
  );
}

/**
 * Case à choix fermé : on choisit dans la liste, ou on tape pour la filtrer. Un caractère qui ne mène à aucun choix
 * est refusé, et un nom incomplet est complété (un seul choix possible) ou annulé quand on quitte la case : `onChange`
 * ne reçoit donc que des choix de la liste, ou "" quand on vide la case.
 * La liste affiche TOUS les choix quand on l'ouvre (clic, ▾ ou Alt+↓) et ne filtre que pendant la frappe.
 * ↑ ↓ pour choisir, Entrée pour valider, Échap pour annuler.
 */
function ChampChoix({
  valeur,
  options,
  onChange,
  onKeyDown,
  messageVide = "Aucun choix",
  largeur,
  proprietes,
}: {
  valeur: string;
  options: string[];
  onChange: (v: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  /** Affiché à la place de la liste quand il n'y a rien à choisir. */
  messageVide?: string;
  /** Largeur ajustée au texte, avec ce minimum (en caractères). */
  largeur?: number;
  proprietes: React.InputHTMLAttributes<HTMLInputElement> & { [cle: `data-${string}`]: string | number };
}): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  /** Texte en cours de frappe (null : la case montre `valeur`). */
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const [refus, setRefus] = useState(false);
  const [surligne, setSurligne] = useState(-1);
  const [position, setPosition] = useState<React.CSSProperties>({});
  const champ = useRef<HTMLInputElement>(null);
  /** Valeur au début de la frappe : rétablie si la frappe ne donne aucun choix. */
  const depart = useRef(valeur);
  const idListe = useId();
  const texte = brouillon ?? valeur;
  const filtrees = (t: string) => options.filter((o) => o.toLowerCase().includes(t.trim().toLowerCase()));
  const liste = brouillon?.trim() ? filtrees(brouillon) : options;

  /** Position fixe : la liste n'est pas coupée par le défilement horizontal du tableau. */
  const placer = () => {
    const r = champ.current?.getBoundingClientRect();
    if (!r) return false;
    if (r.bottom < 0 || r.top > window.innerHeight) return false;
    setPosition({ top: r.bottom + 4, left: Math.max(4, r.left), minWidth: Math.max(r.width, 160) });
    return true;
  };
  const ouvrir = () => {
    placer();
    setSurligne(Math.max(0, liste.indexOf(texte.trim())));
    setOuvert(true);
  };
  const choisir = (o: string) => {
    if (o !== valeur) onChange(o);
    setBrouillon(null);
    setOuvert(false);
  };
  const annuler = () => {
    if (brouillon !== null && valeur !== depart.current) onChange(depart.current);
    setBrouillon(null);
    setOuvert(false);
  };
  /** On quitte la case : le nom tapé est gardé s'il désigne un seul choix. */
  const terminer = () => {
    const t = brouillon?.trim();
    if (!t) choisir(brouillon === null ? valeur : "");
    else if (options.includes(t)) choisir(t);
    else if (filtrees(t).length === 1) choisir(filtrees(t)[0]);
    else annuler();
  };

  const taper = (t: string, composition: boolean) => {
    if (!composition && t.trim() && !filtrees(t).length) {
      setRefus(true);
      // Fin d'une composition (accent, clavier mobile) refusée : on revient au dernier texte valable.
      if (brouillon !== null && !filtrees(brouillon).length) setBrouillon(null);
      if (!ouvert) ouvrir();
      return;
    }
    if (brouillon === null) depart.current = valeur;
    setRefus(false);
    setBrouillon(t);
    const nom = t.trim();
    // Un nom complet compte tout de suite, sans attendre qu'on quitte la case.
    if ((!nom || options.includes(nom)) && nom !== valeur) onChange(nom);
    const l = filtrees(t);
    const exact = l.indexOf(nom);
    setSurligne(exact >= 0 ? exact : Math.max(0, l.findIndex((o) => o.toLowerCase().startsWith(nom.toLowerCase()))));
    if (!ouvert) {
      placer();
      setOuvert(true);
    }
  };

  // Le signal de refus s'efface de lui-même.
  useEffect(() => {
    if (!refus) return;
    const minuterie = setTimeout(() => setRefus(false), 600);
    return () => clearTimeout(minuterie);
  }, [refus]);

  // Si la page ou le tableau défile, la liste suit la case (elle se ferme si la case sort de l'écran).
  useEffect(() => {
    if (!ouvert) return;
    const suivre = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(`.${styles.listeSuggestions}`)) return;
      if (!placer()) setOuvert(false);
    };
    window.addEventListener("scroll", suivre, true);
    window.addEventListener("resize", suivre);
    return () => {
      window.removeEventListener("scroll", suivre, true);
      window.removeEventListener("resize", suivre);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  return (
    <span className={clsx(styles.champSuggestions, refus && styles.saisieRefusee)}>
      <input
        {...proprietes}
        ref={champ}
        value={texte}
        style={largeur ? { width: `calc(${Math.max(largeur, texte.length) + 1}ch + 1rem)` } : undefined}
        role="combobox"
        aria-expanded={ouvert}
        aria-controls={idListe}
        aria-autocomplete="list"
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => taper(e.target.value, (e.nativeEvent as InputEvent).isComposing)}
        onCompositionEnd={(e) => taper(e.currentTarget.value, false)}
        onClick={() => (ouvert ? setOuvert(false) : ouvrir())}
        onBlur={(e) => {
          terminer();
          proprietes.onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (ouvert && liste.length) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const pas = e.key === "ArrowDown" ? 1 : -1;
              setSurligne((i) => (i + pas + liste.length) % liste.length);
              return;
            }
            if (e.key === "Enter" && surligne >= 0 && surligne < liste.length) {
              const dejaTape = brouillon !== null && liste[surligne] === valeur;
              choisir(liste[surligne]);
              // Nom tapé au complet : Entrée passe tout de suite à la suite.
              if (!dejaTape) {
                e.preventDefault();
                return;
              }
            }
          }
          if (ouvert && e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            annuler();
            return;
          }
          if (e.altKey && e.key === "ArrowDown") {
            e.preventDefault();
            ouvrir();
            return;
          }
          onKeyDown?.(e);
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        className={styles.boutonSuggestions}
        aria-label="Afficher les choix"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          champ.current?.focus();
          if (ouvert) setOuvert(false);
          else ouvrir();
        }}
      >
        ▾
      </button>
      {ouvert &&
        // Portail dans <body> : le conteneur (requête de conteneur) serait sinon la référence de « position: fixed ».
        createPortal(
          <ul id={idListe} role="listbox" className={styles.listeSuggestions} style={position}>
            {!liste.length && (
              <li className={styles.suggestionVide} role="option" aria-disabled aria-selected={false} onMouseDown={(e) => e.preventDefault()}>
                {messageVide}
              </li>
            )}
            {liste.map((o, i) => (
              <li
                key={o}
                role="option"
                aria-selected={i === surligne}
                className={clsx(i === surligne && styles.suggestionSurlignee, o === valeur.trim() && styles.suggestionChoisie)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choisir(o);
                }}
                onMouseEnter={() => setSurligne(i)}
              >
                {o}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </span>
  );
}

/** En-tête du tableau corrigé : colonnes oubliées (sauf si seule la solution est affichée) et en trop signalées. */
function EnteteCorrection({ colonnes, trace, solutionSeule }: { colonnes: ColonneUnifiee[]; trace: TraceExercice; solutionSeule: boolean }): JSX.Element {
  // Groupes de colonnes consécutives d'une même portée.
  const groupes: { portee: string; taille: number; inconnue: boolean }[] = [];
  colonnes.forEach((c) => {
    if (c.debutPortee || !groupes.length) {
      groupes.push({ portee: c.portee, taille: 0, inconnue: !trace.portees.some((p) => p.nom === c.portee) });
    }
    groupes[groupes.length - 1].taille++;
  });
  return (
    <thead>
      <tr>
        <th rowSpan={3} className={styles.colIndex} aria-label="Numéro de la ligne du tableau" />
        <th rowSpan={3} className={styles.colLigne}>
          # ligne
        </th>
        <th rowSpan={3} className={styles.colContexte}>
          contexte
        </th>
        <th colSpan={Math.max(1, colonnes.length)} className={styles.enteteGroupe}>
          Portées et variables
        </th>
        <th rowSpan={3} className={styles.colAffichage}>
          affichage
        </th>
      </tr>
      <tr>
        {groupes.map((g, i) => (
          <th
            key={i}
            colSpan={g.taille}
            className={clsx(styles.entetePortee, styles.debutPortee, g.inconnue && styles.enteteEnTrop)}
            title={g.inconnue ? "Cette portée n'existe pas dans l'exécution" : undefined}
          >
            {g.inconnue ? <s>{g.portee}</s> : nomPortee(g.portee)}
          </th>
        ))}
        {!colonnes.length && <th />}
      </tr>
      <tr>
        {colonnes.map((c, i) => (
          <th
            key={i}
            className={clsx(
              styles.enteteVariable,
              c.debutPortee && styles.debutPortee,
              c.saisie === null && !solutionSeule && styles.enteteOubliee,
              c.attendu === null && styles.enteteEnTrop,
            )}
            title={
              c.saisie === null && !solutionSeule
                ? "Colonne oubliée dans votre tableau"
                : c.attendu === null
                  ? "Colonne en trop : cette variable n'existe pas dans cette portée"
                  : undefined
            }
          >
            {c.attendu === null ? <s>{c.variable || "?"}</s> : c.variable}
            {c.saisie === null && !solutionSeule && <span className={styles.etiquetteColonne}>oubliée</span>}
            {c.attendu === null && <span className={styles.etiquetteColonne}>en trop</span>}
          </th>
        ))}
        {!colonnes.length && <th />}
      </tr>
    </thead>
  );
}

/* ═══════════════════════════════════ Correction ═══════════════════════════════════ */

/** `points` : trace d'une évaluation, notée sur ce nombre de points (pas de nouvelle tentative, ni de pile d'appels). */
export function VueCorrection({
  trace,
  code,
  sauvegarde,
  correction,
  onModifier,
  onRecommencer,
  pleinEcran,
  onPleinEcran,
  points,
}: {
  trace: TraceExercice;
  code: string;
  sauvegarde: Sauvegarde;
  correction: Correction;
  onModifier?: () => void;
  onRecommencer?: () => void;
  pleinEcran: boolean;
  onPleinEcran: () => void;
  points?: number;
}): JSX.Element {
  const saisies = useMemo(() => lignesUtiles(sauvegarde.lignes), [sauvegarde.lignes]);
  const lecteur = useRef<HTMLDivElement>(null);
  const [declencheur, setDeclencheur] = useState(0);
  const lancer = () => {
    // Sur un grand écran, le plein écran montre le code, les explications et le tableau en même temps.
    const passerPleinEcran = !pleinEcran && window.innerWidth >= 1100;
    if (passerPleinEcran) onPleinEcran();
    setDeclencheur((d) => d + 1);
  };
  // Après le rendu (et le passage éventuel en plein écran), on amène le lecteur en haut de l'écran.
  useEffect(() => {
    if (!declencheur) return;
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() =>
        lecteur.current?.scrollIntoView({ behavior: mouvementReduit() || pleinEcran ? "auto" : "smooth", block: "start" }),
      );
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [declencheur]);
  return (
    <div className={styles.apparition}>
      <Bilan
        correction={correction}
        sauvegarde={sauvegarde}
        nbEtapes={trace.etapes.length}
        onLancer={lancer}
        onModifier={onModifier}
        onRecommencer={onRecommencer}
        max={points}
      />
      <div ref={lecteur} className={styles.ancreLecteur}>
        <Lecteur
          trace={trace}
          code={code}
          saisies={saisies}
          correction={correction}
          declencheur={declencheur}
          sansPile={points !== undefined}
        />
      </div>
    </div>
  );
}

function Bilan({
  correction,
  sauvegarde,
  nbEtapes,
  onLancer,
  onModifier,
  onRecommencer,
  max = 2,
}: {
  correction: Correction;
  sauvegarde: Sauvegarde;
  nbEtapes: number;
  onLancer: () => void;
  onModifier?: () => void;
  onRecommencer?: () => void;
  /** Points de la trace : la note sur 2 y est ramenée. */
  max?: number;
}): JSX.Element {
  const [confirmer, setConfirmer] = useState(false);
  const total = useCompteur(correction.total);
  const { emoji, titre } = niveau(correction.total);
  const parfait = correction.total >= 2 - 1e-9;
  const historique = sauvegarde.historique;
  const precedente = historique.length >= 2 ? historique[historique.length - 2] : null;
  const ecart = precedente ? correction.total - precedente.total : 0;
  const pct = (total / 2) * 100;
  const rayon = 52;
  const circonference = 2 * Math.PI * rayon;
  /** Valeur d'une moitié de la note (« # ligne » ou le reste) : 1 point sur une note de 2. */
  const moitie = max / 2;
  const enPoints = (x: number) => formaterPoints(x * moitie);
  const pen = correction.penalites;
  const nbReportees = correction.paires.reduce((t, p) => t + p.cellules.filter((e) => e === "reportee").length, 0);
  const pluriel = (n: number, mot: string) => `${n} ligne${n > 1 ? "s" : ""} ${mot}${n > 1 ? "s" : ""}`;
  const erreursLignes = [
    correction.nbOubliees && `${pluriel(correction.nbOubliees, "oubliée")} (−${enPoints(correction.nbOubliees * pen.oubliee)})`,
    correction.nbEnTrop && `${correction.nbEnTrop} ligne${correction.nbEnTrop > 1 ? "s" : ""} en trop (−${enPoints(correction.nbEnTrop * pen.enTrop)})`,
    correction.nbMalPlacees &&
      `${pluriel(correction.nbMalPlacees, "mal placée")} (−${enPoints(correction.nbMalPlacees * pen.malPlacee)})`,
  ].filter(Boolean);
  const detailLignes =
    (erreursLignes.length ? erreursLignes.join(" · ") : "Toutes les lignes sont au bon endroit") +
    (correction.nbDef ? ` · ${pluriel(correction.nbDef, "def ou import acceptée")}` : "");

  return (
    <div className={clsx(styles.bilan, parfait ? styles.bilanReussi : styles.bilanARevoir)}>
      {parfait && !mouvementReduit() && (
        <div className={styles.confettis} aria-hidden>
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
      )}
      <div className={styles.bilanHaut}>
        <div className={styles.anneau} role="img" aria-label={`Score : ${enPoints(correction.total)} sur ${formaterPoints(max)}`}>
          <svg viewBox="0 0 120 120">
            <circle className={styles.anneauFond} cx="60" cy="60" r={rayon} />
            <circle
              className={styles.anneauValeur}
              cx="60"
              cy="60"
              r={rayon}
              strokeDasharray={circonference}
              strokeDashoffset={circonference * (1 - pct / 100)}
            />
          </svg>
          <div className={styles.anneauTexte}>
            <strong>{enPoints(total)}</strong>
            <span>/ {formaterPoints(max)}</span>
          </div>
        </div>
        <div className={styles.bilanTexte}>
          <div className={styles.niveau}>
            <span className={styles.niveauEmoji} aria-hidden>
              {emoji}
            </span>
            {titre}
          </div>
          {precedente && Math.abs(ecart) > 1e-9 && (
            <span className={clsx(styles.ecart, ecart > 0 ? styles.ecartPositif : styles.ecartNegatif)}>
              {ecart > 0 ? "▲ +" : "▼ "}
              {formaterPoints(ecart)} depuis la tentative précédente
            </span>
          )}
          <div className={styles.barres}>
            <BarrePoints
              titre="# ligne"
              points={correction.pointsLigne}
              max={moitie}
              detail={detailLignes}
              aide={`Barème : ${enPoints(1)} point, moins ${enPoints(pen.oubliee)} par ligne oubliée, ${enPoints(pen.enTrop)} par ligne en trop et ${enPoints(pen.malPlacee)} par ligne mal placée (minimum 0). Les lignes def et import sont acceptées.`}
            />
            <BarrePoints
              titre="Contexte, variables et affichage"
              points={correction.pointsReste}
              max={moitie}
              detail={`${correction.nbCellulesOk} information${correction.nbCellulesOk > 1 ? "s" : ""} exacte${correction.nbCellulesOk > 1 ? "s" : ""} sur ${correction.nbCellules} (${Math.round(correction.proportionReste * 100)} %)${
                nbReportees ? ` · ${nbReportees} erreur${nbReportees > 1 ? "s" : ""} reportée${nbReportees > 1 ? "s" : ""} non recomptée${nbReportees > 1 ? "s" : ""}` : ""
              }`}
              aide={
                correction.seuil > 0
                  ? `Seules les informations nouvelles (valeur créée ou modifiée, variable qui disparaît, contexte qui change, affichage) rapportent des points; une valeur mal recopiée en fait perdre. Barème : ${Math.round(correction.seuil * 100)} % ou moins = 0 point, 100 % = ${enPoints(1)} point (proportionnel entre les deux).`
                  : undefined
              }
            />
          </div>
          <ul className={styles.puces} aria-label="Résultat par colonne">
            {correction.categories.map((c) => (
              <li
                key={c.nom}
                className={clsx(styles.puce, c.ok === c.total ? styles.puceOk : c.ok / c.total >= 0.7 ? styles.puceMoyen : styles.puceKo)}
              >
                {c.ok === c.total ? "✓" : "✗"} {c.nom} · {c.ok}/{c.total}
              </li>
            ))}
            {sauvegarde.indices.length > 0 && (
              <li className={clsx(styles.puce, styles.puceIndice)}>
                💡 {sauvegarde.indices.length} indice{sauvegarde.indices.length > 1 ? "s" : ""}
              </li>
            )}
          </ul>
        </div>
      </div>

      {correction.diagnostics.length > 0 && (
        <div className={styles.diagnostics}>
          <h4 className={styles.titreSection}>🔎 Ce qu'il faut revoir</h4>
          <ul>
            {correction.diagnostics.map((d) => (
              <li key={d.titre}>
                <span className={styles.diagnosticIcone} aria-hidden>
                  {d.icone}
                </span>
                <div>
                  <strong>{d.titre}</strong>
                  <p>{md(d.texte)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {parfait && (
        <p className={styles.messageParfait}>
          Toutes les {nbEtapes} lignes sont exactes : vous faites le travail du débogueur dans votre tête. Lancez
          quand même l'exécution pour revoir chaque étape!
        </p>
      )}

      {historique.length > 1 && <GraphiqueTentatives historique={historique} />}

      <div className={styles.actionsBilan}>
        <button type="button" className={clsx("button button--primary button--lg", styles.cta, styles.ctaLancer)} onClick={onLancer}>
          ▶ Lancer le code pas à pas
        </button>
        {onModifier && (
          <button type="button" className="button button--secondary button--lg" onClick={onModifier}>
            ✏️ Modifier ma trace
          </button>
        )}
        {!onRecommencer ? null : confirmer ? (
          <span className={styles.confirmationEnLigne}>
            Tout effacer?
            <button type="button" className="button button--danger button--sm" onClick={onRecommencer}>
              Oui, recommencer
            </button>
            <button type="button" className="button button--secondary button--sm" onClick={() => setConfirmer(false)}>
              Non
            </button>
          </span>
        ) : (
          <button type="button" className={styles.lienDiscret} onClick={() => setConfirmer(true)}>
            🔄 Recommencer à zéro
          </button>
        )}
      </div>
    </div>
  );
}

/** Historique des tentatives en mini graphique à barres (style de l'historique du questionnaire d'auto-validation). */
function GraphiqueTentatives({ historique }: { historique: Sauvegarde["historique"] }): JSX.Element {
  const MAX = 10;
  const debut = Math.max(0, historique.length - MAX);
  const affichees = historique.slice(debut);
  return (
    <div className={styles.historique}>
      <div className={styles.historiqueEntete}>
        <span className={styles.petitTitre}>Vos tentatives</span>
        {historique.length > MAX && <span className={styles.note}>{MAX} dernières sur {historique.length}</span>}
      </div>
      <div className={styles.graphique} role="list" aria-label="Score de chaque tentative, sur 2">
        {affichees.map((h, i) => {
          const derniere = i === affichees.length - 1;
          return (
            <div
              key={h.date}
              className={styles.colonne}
              role="listitem"
              aria-label={`Tentative ${debut + i + 1} : ${formaterPoints(h.total)} sur 2`}
            >
              <span className={styles.colonneValeur}>{formaterPoints(h.total)}</span>
              <div className={styles.colonnePiste}>
                <div
                  className={clsx(
                    styles.colonneBarre,
                    h.total >= 1.8 - 1e-9 && styles.colonneBonne,
                    derniere && styles.colonneDerniere,
                  )}
                  style={{ height: `${Math.max(3, (h.total / 2) * 100)}%`, animationDelay: `${i * 0.05}s` }}
                />
              </div>
              <span className={styles.colonneEtiquette}>{derniere ? "dernière" : `#${debut + i + 1}`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BarrePoints({
  titre,
  points,
  max = 1,
  detail,
  aide,
}: {
  titre: string;
  /** Proportion obtenue (0 à 1). */
  points: number;
  /** Points que vaut cette partie. */
  max?: number;
  detail: string;
  aide?: string;
}): JSX.Element {
  return (
    <div className={styles.barrePoints}>
      <div className={styles.barrePointsEntete}>
        <span>{titre}</span>
        <strong>
          {formaterPoints(points * max)} / {formaterPoints(max)}
        </strong>
      </div>
      <div className={styles.jauge}>
        <span style={{ width: `${points * 100}%` }} className={points >= 1 - 1e-9 ? styles.jaugePleine : undefined} />
      </div>
      <div className={styles.note}>{detail}</div>
      {aide && <div className={clsx(styles.note, styles.aideBareme)}>{aide}</div>}
    </div>
  );
}

/* ═══════════════════════════════════ Exécution pas à pas ═══════════════════════════════════ */

type Verdict = "parfaite" | "erreurs" | "manquante" | "entrop" | "deplacee" | "acceptee";

function verdictDe(p: Paire): Verdict {
  if (p.def) return "acceptee";
  if (p.deplacee) return "deplacee";
  if (p.saisie === null) return "manquante";
  if (p.attendu === null) return "entrop";
  return p.ligneOk && p.cellules.every((c) => c !== "ko" && c !== "reportee") ? "parfaite" : "erreurs";
}

export function Lecteur({
  trace,
  code,
  saisies,
  correction,
  declencheur,
  sansPile = false,
  solutionInitiale = false,
}: {
  trace: TraceExercice;
  code: string;
  saisies: LigneSaisie[];
  correction: Correction;
  declencheur: number;
  /** Sans la pile d'appels : la console prend toute la largeur (évaluations). */
  sansPile?: boolean;
  /** Montre d'abord la solution seule (aucune trace remise). */
  solutionInitiale?: boolean;
}): JSX.Element {
  const lignesCode = useMemo(() => code.split("\n"), [code]);
  /** Colonnes de la solution (explications); le tableau utilise les colonnes unifiées de la correction. */
  const colonnes = useMemo(() => colonnesDe(trace), [trace]);
  const paires = correction.paires;
  const total = paires.length;
  const infos = useMemo(() => analyserPile(trace.etapes), [trace]);
  const attendues = useMemo(() => trace.etapes.map((e) => ligneAttendue(trace, e)), [trace]);
  // Dès la validation, le tableau est entièrement corrigé (aperçu); « Lancer » rejoue l'exécution pas à pas.
  const [etape, setEtape] = useState(total - 1);
  const [apercu, setApercu] = useState(true);
  const [lecture, setLecture] = useState(false);
  const [vitesse, setVitesse] = useState(1); // « Normal » par défaut
  const [solutionSeule, setSolutionSeule] = useState(solutionInitiale);
  const zoneConsole = useRef<HTMLDivElement>(null);
  const tableau = useRef<HTMLDivElement>(null);
  const decalage = useDecalageCollant();

  // « Lancer le code » depuis le bilan : on repart du début.
  useEffect(() => {
    if (!declencheur) return;
    setApercu(false);
    setEtape(-1);
    setLecture(true);
  }, [declencheur]);

  useEffect(() => {
    if (!lecture) return;
    if (etape >= total - 1) {
      setLecture(false);
      return;
    }
    const t = setTimeout(() => setEtape((e) => e + 1), etape === -1 ? 700 : VITESSES[vitesse].ms);
    return () => clearTimeout(t);
  }, [lecture, etape, vitesse, total]);

  // La ligne courante du tableau et la console restent visibles.
  useEffect(() => {
    const ligne = tableau.current?.querySelector<HTMLElement>(`[data-paire="${etape}"]`);
    const conteneur = tableau.current;
    if (ligne && conteneur && conteneur.scrollHeight > conteneur.clientHeight) {
      conteneur.scrollTo({ top: ligne.offsetTop - conteneur.clientHeight / 2, behavior: mouvementReduit() ? "auto" : "smooth" });
    }
    zoneConsole.current?.scrollTo({ top: zoneConsole.current.scrollHeight });
  }, [etape]);

  /** « Tout corriger » : retour à la trace entièrement corrigée, sans ligne en cours (comme après la validation). */
  const toutCorriger = () => {
    setLecture(false);
    setApercu(true);
    setEtape(total - 1);
  };
  const allerA = (e: number) => {
    setApercu(false);
    setEtape(Math.max(-1, Math.min(total - 1, e)));
  };
  const basculerLecture = () => {
    if (apercu) {
      setApercu(false);
      setEtape(-1);
      setLecture(true);
    } else if (lecture) setLecture(false);
    else {
      if (etape >= total - 1) setEtape(-1);
      setLecture(true);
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
      End: toutCorriger,
    };
    const action = actions[e.key];
    if (!action) return;
    // Espace sur un bouton : on laisse le bouton réagir normalement.
    if (e.key === " " && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    action();
  };

  // État de l'exécution à l'étape courante.
  const paire = !apercu && etape >= 0 ? paires[etape] : null;
  let dernierAttendu = -1;
  let avantDernierAttendu = -1;
  for (let k = 0; k <= etape; k++) {
    if (paires[k].attendu !== null) {
      avantDernierAttendu = dernierAttendu;
      dernierAttendu = paires[k].attendu!;
    }
  }
  const info = dernierAttendu >= 0 ? infos[dernierAttendu] : { pile: ["globale"], evenement: null };
  const etapeCourante = paire?.attendu != null ? trace.etapes[paire.attendu] : null;
  const ligneSaisie = paire && paire.saisie !== null ? Number(normLigne(saisies[paire.saisie].ligne)) || null : null;
  const ligneCourante = etapeCourante?.ligne ?? (paire?.def ? ligneSaisie : null);
  // Une ligne def acceptée est surlignée normalement; une ligne en trop ou déplacée, en rouge.
  const ligneErreur = paire && paire.attendu === null && !paire.def ? ligneSaisie : null;
  const lignePrecedente = paire?.attendu != null && avantDernierAttendu >= 0 ? trace.etapes[avantDernierAttendu].ligne : null;
  const sorties = paires
    .slice(0, etape + 1)
    .map((p, k) => ({ k, texte: p.attendu !== null ? trace.etapes[p.attendu].affichage : undefined }))
    .filter((s): s is { k: number; texte: string } => !!s.texte);

  /** Variables modifiées par l'étape j de la solution (en vert, comme sur le solutionnaire). */
  const changees = (j: number): Set<number> => {
    const res = new Set<number>();
    const a = attendues[j];
    const p = j > 0 ? attendues[j - 1] : null;
    colonnes.forEach((c, k) => {
      if (!a.valeurs[k]) return;
      // Au retour d'une fonction, les variables de l'appelant réapparaissent sans avoir changé.
      if (c.portee !== "globale" && infos[j].evenement === "retour") return;
      if (a.valeurs[k] !== (p?.valeurs[k] ?? "")) res.add(k);
    });
    return res;
  };

  const verdicts = paires.map(verdictDe);
  const fini = !apercu && etape === total - 1;
  const nbParfaites = verdicts.filter((v) => v === "parfaite").length;
  const nbNotees = verdicts.filter((v) => v !== "acceptee").length;

  return (
    <div
      className={styles.lecteur}
      onKeyDown={touche}
      tabIndex={-1}
      style={{ "--tr-collant": `${decalage}px` } as React.CSSProperties}
    >
      <div className={styles.lecteurEntete}>
        <h4 className={styles.titreSection}>▶ Exécution pas à pas</h4>
        <label className={styles.interrupteur}>
          <input type="checkbox" checked={solutionSeule} onChange={(e) => setSolutionSeule(e.target.checked)} />
          <span aria-hidden className={styles.interrupteurPiste} />
          Afficher seulement la solution
        </label>
      </div>

      {/* Commandes */}
      <div className={styles.commandes}>
        <div className={styles.boutonsLecture}>
          <button type="button" onClick={() => (setLecture(false), allerA(-1))} title="Début (Origine)" aria-label="Revenir au début">
            ⏮
          </button>
          <button type="button" onClick={() => (setLecture(false), allerA(etape - 1))} disabled={etape < 0} title="Étape précédente (←)" aria-label="Étape précédente">
            ◀
          </button>
          <button type="button" className={styles.boutonLecture} onClick={basculerLecture} title="Lecture / pause (Espace)">
            {lecture ? "⏸ Pause" : fini ? "↻ Rejouer" : apercu || etape < 0 ? "▶ Lancer" : "▶ Reprendre"}
          </button>
          <button type="button" onClick={() => (setLecture(false), allerA(etape + 1))} disabled={fini} title="Étape suivante (→)" aria-label="Étape suivante">
            ▶
          </button>
          <button type="button" onClick={toutCorriger} disabled={apercu} title="Tout corriger (Fin)" aria-label="Aller à la fin">
            ⏭
          </button>
        </div>
        <div className={styles.vitesses} role="radiogroup" aria-label="Vitesse d'exécution">
          {VITESSES.map((v, i) => (
            <button
              key={v.nom}
              type="button"
              role="radio"
              aria-checked={vitesse === i}
              className={clsx(styles.vitesse, vitesse === i && styles.vitesseActive)}
              onClick={() => setVitesse(i)}
              title={v.nom}
            >
              <span aria-hidden>{v.icone}</span> {v.nom}
            </button>
          ))}
        </div>
        <div className={styles.frise} aria-label="Étapes de l'exécution">
          {paires.map((p, k) => (
            <button
              key={k}
              type="button"
              className={clsx(
                styles.segment,
                // Solution seule : simple progression, sans verdict sur la réponse.
                k <= etape && (solutionSeule ? styles.segmentVu : styles[`segment_${verdicts[k]}`]),
                k === etape && !apercu && styles.segmentCourant,
              )}
              onClick={() => (setLecture(false), allerA(k))}
              title={`Étape ${k + 1}${k <= etape && !solutionSeule ? ` : ${libelleVerdict(verdicts[k])}` : ""}`}
              aria-label={`Aller à l'étape ${k + 1}`}
            />
          ))}
        </div>
      </div>

      <div className={styles.dispositionLecteur}>
        <div className={styles.colonneGauche}>
          <div className={styles.zoneCode}>
            <PanneauCode code={code} ligneCourante={ligneCourante} lignePrecedente={lignePrecedente} ligneErreur={ligneErreur} />
          </div>

          <div className={styles.zoneBulle}>
            {/* Bulle d'explication */}
            <div className={styles.bulle} aria-live="polite" key={apercu ? "apercu" : etape}>
              {apercu ? (
                <>
                  <div className={styles.bulleEntete}>
                    <span className={styles.etiquetteEtape}>Trace corrigée</span>
                    {!solutionSeule && (
                      <span className={clsx(styles.verdict, nbParfaites === nbNotees ? styles.verdict_parfaite : styles.verdict_erreurs)}>
                        {nbParfaites} / {nbNotees} ligne{nbNotees > 1 ? "s" : ""} exacte{nbNotees > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <p>
                    Le tableau compare vos réponses à la solution : <strong>en vert</strong> ce qui est exact,{" "}
                    <strong>en rouge</strong> vos erreurs (votre réponse barrée, puis la bonne).
                  </p>
                  <p>
                    Appuyez sur <strong>▶ Lancer</strong> pour revoir l'exécution ligne par ligne, avec une explication de
                    chaque étape. Utilisez <kbd>←</kbd> <kbd>→</kbd> pour avancer à votre rythme.
                  </p>
                </>
              ) : etape < 0 ? (
                <>
                  <div className={styles.bulleEntete}>
                    <span className={styles.etiquetteEtape}>Prêt</span>
                  </div>
                  <p>
                    Appuyez sur <strong>▶ Lancer</strong> : le programme s'exécute ligne par ligne et votre tableau est
                    corrigé au fur et à mesure. Utilisez <kbd>←</kbd> <kbd>→</kbd> pour avancer à votre rythme.
                  </p>
                </>
              ) : (
                <>
                  <div className={styles.bulleEntete}>
                    <span className={styles.etiquetteEtape}>
                      Étape {etape + 1} / {total}
                    </span>
                    {ligneCourante && <span className={styles.etiquetteLigne}>Ligne {ligneCourante}</span>}
                    {paire?.attendu != null && info.evenement === "appel" && (
                      <span className={clsx(styles.evenement, styles.evenementAppel)}>📞 Appel de {etapeCourante!.contexte}</span>
                    )}
                    {paire?.attendu != null && info.evenement === "retour" && (
                      <span className={clsx(styles.evenement, styles.evenementRetour)}>↩️ Retour dans {etapeCourante!.contexte}</span>
                    )}
                    {paire && !solutionSeule && (
                      <span className={clsx(styles.verdict, styles[`verdict_${verdicts[etape]}`])}>{libelleVerdict(verdicts[etape])}</span>
                    )}
                  </div>
                  {etapeCourante ? (
                    <>
                      {etapeCourante.explication && <p>{md(etapeCourante.explication)}</p>}
                      <Changements colonnes={colonnes} valeurs={attendues[paire!.attendu!].valeurs} indices={changees(paire!.attendu!)} affichage={etapeCourante.affichage} />
                    </>
                  ) : paire!.def && typeDefinition(lignesCode, saisies[paire!.saisie!].ligne) === "import" ? (
                    <p>
                      La ligne <strong>{saisies[paire!.saisie!].ligne}</strong> <strong>importe un module</strong> : elle
                      rend ses fonctions disponibles, mais ne crée aucune variable de la trace. Elle n'est pas nécessaire
                      dans la trace, mais elle est <strong>acceptée sans pénalité</strong>. Elle n'est pas corrigée.
                    </p>
                  ) : paire!.def ? (
                    <p>
                      La ligne <strong>{saisies[paire!.saisie!].ligne}</strong> ne fait que <strong>définir</strong> une
                      fonction : son code ne s'exécute qu'à l'appel. Elle n'est pas nécessaire dans la trace, mais elle est{" "}
                      <strong>acceptée sans pénalité</strong> (Python l'exécute bien au démarrage du programme). Elle n'est
                      pas corrigée.
                    </p>
                  ) : paire!.deplacee ? (
                    <p>
                      La ligne <strong>{saisies[paire!.saisie!].ligne}</strong> est bien exécutée, mais{" "}
                      <strong>pas à ce moment-ci</strong> : dans votre tableau, elle est au mauvais endroit. Elle apparaît à sa
                      vraie place plus haut ou plus bas (étiquette « déplacée »).
                    </p>
                  ) : (
                    <p>
                      Votre tableau contient ici une ligne <strong>{saisies[paire!.saisie!].ligne || "sans numéro"}</strong> qui ne
                      correspond à aucune étape de l'exécution réelle.
                    </p>
                  )}
                </>
              )}
              {fini && (
                <p className={styles.finExecution}>
                  🏁 Fin de l'exécution
                  {solutionSeule ? "." : ` : ${nbParfaites} ligne${nbParfaites > 1 ? "s" : ""} parfaite${nbParfaites > 1 ? "s" : ""} sur ${nbNotees}.`}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className={styles.colonneDroite}>
          <div className={clsx(styles.zoneBas, styles.infosBas)}>
            {!sansPile && (
              <div className={styles.pile}>
                <div className={styles.petitTitre}>Pile d'appels</div>
                <ol className={styles.pileListe}>
                  {[...info.pile].reverse().map((cadre, i) => (
                    <li key={info.pile.length - i} className={clsx(styles.cadre, i === 0 && styles.cadreSommet)}>
                      {cadre === "globale" ? "globale (<module>)" : `${cadre}()`}
                      {i === 0 && <span className={styles.cadreEtiquette}>contexte</span>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <div className={styles.console}>
              <div className={styles.fenetreBarre}>
                <span className={styles.fenetrePoints} aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span className={styles.fenetreTitre}>Console</span>
              </div>
              <div className={styles.consoleSortie} ref={zoneConsole}>
                {sorties.map((s) => (
                  <div key={s.k} className={clsx(styles.consoleLigne, s.k === etape && styles.consoleNouvelle)}>
                    {s.texte}
                  </div>
                ))}
                {lecture || etape < total - 1 ? <span className={styles.curseur} aria-hidden /> : <div className={styles.consoleFin}>Process finished with exit code 0</div>}
              </div>
            </div>
          </div>

          <div className={styles.zoneTableau}>
            <div className={clsx(styles.defilementTableau, styles.defilementLecteur)} ref={tableau}>
              <table className={clsx(styles.tableau, styles.tableauCorrection)}>
                <EnteteCorrection trace={trace} colonnes={correction.colonnes} solutionSeule={solutionSeule} />
                <tbody>
                  {paires.map((p, k) => (
                    <LigneCorrigee
                      // Lignes recréées quand on bascule « Afficher seulement la solution » : aucun style de la
                      // correction (fonds verts, rouges, orange) ne peut subsister en mode solution.
                      key={`${k}-${solutionSeule ? "solution" : "correction"}`}
                      index={k}
                      paire={p}
                      saisie={p.saisie !== null ? saisies[p.saisie] : null}
                      attendue={
                      p.attendu !== null ? attendues[p.attendu] : p.etapeDeplacee !== undefined ? attendues[p.etapeDeplacee] : null
                    }
                      colonnes={correction.colonnes}
                      revelee={k <= etape}
                      courante={k === etape && !apercu && !(fini && !lecture)}
                      solutionSeule={solutionSeule}
                      changees={p.attendu !== null ? changees(p.attendu) : new Set()}
                      typeAcceptee={p.def ? typeDefinition(lignesCode, saisies[p.saisie!].ligne) : undefined}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.legende}>
              <span>
                <i className={styles.legendeOk} /> exact (compté)
              </span>
              <span>
                <i className={styles.legendeKo} /> <s>votre réponse</s> → bonne réponse
              </span>
              <span>
                <i className={styles.legendeBarre} /> variable inexistante ou inaccessible
              </span>
              <span>
                <i className={styles.legendeChange} /> valeur modifiée par la ligne · <span className={styles.legendeCompte}>plus grand</span> = compte dans le score
              </span>
              <span>
                <i className={styles.legendeRecopie} /> exacte, recopiée (sans point)
              </span>
              <span>
                <i className={styles.legendeReportee} /> erreur reportée (déjà comptée)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function libelleVerdict(v: Verdict): string {
  return {
    parfaite: "✓ Ligne exacte",
    erreurs: "✗ À corriger",
    manquante: "⚠ Ligne oubliée",
    entrop: "✗ Ligne en trop",
    deplacee: "↕ Ligne déplacée",
    acceptee: "✓ Ligne acceptée",
  }[v];
}

function LigneCorrigee({
  index,
  paire,
  saisie,
  attendue,
  colonnes,
  revelee,
  courante,
  solutionSeule,
  changees,
  typeAcceptee,
}: {
  index: number;
  paire: Paire;
  saisie: LigneSaisie | null;
  attendue: LigneAttendue | null;
  colonnes: ColonneUnifiee[];
  revelee: boolean;
  courante: boolean;
  solutionSeule: boolean;
  changees: Set<number>;
  /** Pour une ligne acceptée sans pénalité : « def » ou « import ». */
  typeAcceptee?: "def" | "import";
}): JSX.Element | null {
  // Une ligne oubliée n'apparaît qu'une fois atteinte : elle ne doit pas révéler la suite.
  if (!revelee && paire.saisie === null) return null;
  if (solutionSeule && paire.attendu === null) return null;
  const verdict = verdictDe(paire);
  const s = saisie ?? ligneVide();
  const a = attendue;
  const n = colonnes.length;
  /**
   * `oubliee` : colonne absente du tableau de l'étudiant·e (seule la bonne réponse s'affiche);
   * `enTrop` : colonne qui n'existe pas dans la solution (seule la réponse barrée s'affiche).
   */
  const cellule = (
    k: number,
    vs: string,
    va: string,
    etat: EtatCellule,
    classe?: string,
    { change = false, oubliee = false, enTrop = false } = {},
  ) => {
    let contenu: React.ReactNode;
    let etatClasse: string | undefined;
    if (paire.def) {
      // Ligne def acceptée : affichée telle quelle, sans correction.
      contenu = vs.trim() ? vs : null;
      etatClasse = vs.trim() ? styles.cDef : styles.cBarree;
    } else if (k === 0 && revelee && paire.deplacee && paire.saisie !== null && !solutionSeule) {
      // Numéro d'une ligne déplacée : le bon numéro, mais au mauvais endroit.
      contenu = vs;
      etatClasse = styles.cDeplace;
    } else if (revelee && paire.saisie === null && !solutionSeule && (paire.deplacee || etat === "neutre")) {
      // Repère, sans pénalité : vraie place d'une ligne déplacée (déjà corrigée sur la ligne déplacée), ou
      // valeur simplement recopiée sur une ligne oubliée (seules les cases qui changent sont comptées).
      contenu = va || null;
      etatClasse = va ? styles.cRepere : styles.cBarree;
    } else if (!revelee) {
      contenu = vs.trim() ? vs : null;
      etatClasse = oubliee ? styles.cColonneOubliee : !vs.trim() ? styles.cBarree : undefined;
    } else if (solutionSeule) {
      contenu = va || null;
      etatClasse = va ? undefined : styles.cBarree;
    } else if (etat === "neutre") {
      if (vs.trim() && !enTrop) {
        // Valeur exacte simplement recopiée : correcte, mais ne rapporte pas de point.
        contenu = vs;
        etatClasse = styles.cRecopie;
      } else if (oubliee && va) {
        contenu = va;
        etatClasse = clsx(styles.cRepere, styles.cColonneOubliee);
      } else {
        etatClasse = styles.cBarree;
      }
    } else if (etat === "ok") {
      contenu = vs;
      etatClasse = styles.cOk;
    } else if (etat === "reportee") {
      // Erreur recopiée telle quelle de la ligne précédente : déjà comptée, ne coûte pas.
      etatClasse = styles.cReportee;
      contenu = (
        <span title="Erreur reportée : vous avez recopié votre valeur de la ligne précédente. Elle n'est comptée qu'une fois.">
          <s className={styles.cSaisieReportee}>{vs}</s>
          {va ? <span className={styles.cAttendu}>{va}</span> : <span className={clsx(styles.cAttendu, styles.cAttenduBarre)}>barrée</span>}
        </span>
      );
    } else {
      etatClasse = clsx(styles.cKo, oubliee && styles.cColonneOubliee);
      const avecSaisie = paire.saisie !== null && !oubliee;
      const avecAttendu = (paire.attendu !== null || paire.etapeDeplacee !== undefined) && !enTrop;
      contenu = (
        <>
          {avecSaisie && <s className={styles.cSaisie}>{vs.trim() ? vs : "vide"}</s>}
          {avecAttendu &&
            (va ? <span className={styles.cAttendu}>{va}</span> : <span className={clsx(styles.cAttendu, styles.cAttenduBarre)}>barrée</span>)}
        </>
      );
    }
    return (
      <td
        key={k}
        className={clsx(
          classe,
          etatClasse,
          revelee && change && (etat !== "ko" || solutionSeule) && styles.cChange,
          // Case qui compte dans le score (information nouvelle exacte ou erreur) : un peu plus grande,
          // pour la relier aux résultats du bilan (ex. « Portée globale · 4/5 »).
          revelee && k > 0 && !paire.def && (solutionSeule ? change : etat === "ok" || etat === "ko") && styles.cCompte,
          courante && styles.cRetourne,
        )}
        title={revelee && !solutionSeule && k > 0 && !paire.def && (etat === "ok" || etat === "ko") ? "Case évaluée : compte dans le score" : undefined}
        style={{ "--i": k } as React.CSSProperties}
      >
        {contenu}
      </td>
    );
  };
  const etatLigne: EtatCellule = paire.ligneOk ? "ok" : "ko";
  return (
    <tr
      data-paire={index}
      className={clsx(
        !revelee && styles.ligneAVenir,
        courante && styles.ligneCourante,
        revelee && !solutionSeule && verdict === "manquante" && styles.ligneManquante,
        revelee && !solutionSeule && verdict === "entrop" && styles.ligneEnTrop,
        revelee && !solutionSeule && verdict === "deplacee" && styles.ligneDeplacee,
        verdict === "acceptee" && styles.ligneDef,
      )}
    >
      <td className={styles.colIndex}>
        {/* Solution seule : numéro de l'étape de la solution; correction : numéro de la ligne de l'étudiant·e. */}
        {solutionSeule ? paire.attendu! + 1 : paire.saisie !== null ? paire.saisie + 1 : "—"}
        {revelee && !solutionSeule && verdict === "manquante" && <span className={styles.etiquetteManquante}>oubliée</span>}
        {revelee && !solutionSeule && verdict === "entrop" && <span className={styles.etiquetteEnTrop}>en trop</span>}
        {revelee && !solutionSeule && verdict === "deplacee" && <span className={styles.etiquetteDeplacee}>déplacée</span>}
        {verdict === "acceptee" && <span className={styles.etiquetteDef}>{typeAcceptee ?? "def"} ✓</span>}
      </td>
      {cellule(0, s.ligne, a?.ligne ?? "", s.ligne.trim() || a?.ligne ? etatLigne : "neutre", styles.colLigne)}
      {cellule(1, s.contexte, a?.contexte ?? "", paire.cellules[0], styles.colContexte)}
      {colonnes.map((c, k) =>
        cellule(
          k + 2,
          valeurSaisie(saisie, c),
          valeurAttendue(a, c),
          paire.cellules[k + 1],
          clsx(styles.colVariable, c.debutPortee && styles.debutPortee),
          {
            change: c.attendu !== null && changees.has(c.attendu),
            oubliee: c.saisie === null,
            enTrop: c.attendu === null,
          },
        ),
      )}
      {cellule(n + 2, s.affichage, a?.affichage ?? "", paire.cellules[n + 1], styles.colAffichage)}
    </tr>
  );
}
