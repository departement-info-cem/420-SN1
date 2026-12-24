/**
 * La trace interactive dans une évaluation (src/components/Evaluations) : même tableau et même correction que dans
 * les pages du cours, mais les réponses sont gérées par l'évaluation (pas de compte, d'historique ni de tentatives).
 *  - TraceASaisir : pendant l'évaluation. La solution n'est pas dans le navigateur : ni coup de pouce, ni validation.
 *  - TraceCorrigee : après la soumission (étudiant·e) et en correction (enseignant·e).
 */
import React, { useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import { construireTrace } from "../ExecutionPasAPas/trace";
import { corriger, lignesUtiles, nettoyerCode, sauvegardeNeuve, type LigneSaisie, type PorteeSaisie, type Sauvegarde } from "./correction";
import { BoutonPleinEcran, Edition, Lecteur, VueCorrection, usePleinEcran } from "./index";
import type { TraceExercice } from "./types";
import styles from "./styles.module.css";

interface Tableau {
  portees: PorteeSaisie[];
  lignes: LigneSaisie[];
}

function Cadre({
  titre,
  pleinEcran,
  onPleinEcran,
  children,
}: {
  titre: string;
  pleinEcran: boolean;
  onPleinEcran: () => void;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <div className={clsx(styles.conteneur, styles.integree, pleinEcran && styles.pleinEcran)}>
      <div className={styles.barreIntegree}>
        {pleinEcran && <h3>{titre}</h3>}
        <BoutonPleinEcran actif={pleinEcran} onClick={onPleinEcran} />
      </div>
      {children}
    </div>
  );
}

export function TraceASaisir({
  titre,
  code: brut,
  reponse,
  onChange,
}: {
  titre: string;
  code: string;
  reponse: Tableau | undefined;
  onChange: (portees: PorteeSaisie[], lignes: LigneSaisie[]) => void;
}): JSX.Element {
  const code = useMemo(() => nettoyerCode(brut), [brut]);
  const [pleinEcran, setPleinEcran] = usePleinEcran();
  // Tableau de départ, gardé tel quel (ses colonnes ont un identifiant) jusqu'à la première modification.
  const [base, setBase] = useState<Sauvegarde>(() => sauvegardeNeuve());
  const sauvegarde: Sauvegarde = { ...base, ...(reponse && { portees: reponse.portees, lignes: reponse.lignes }) };
  // Deux modifications dans le même événement s'enchaînent, comme avec un état React.
  const courante = useRef(sauvegarde);
  courante.current = sauvegarde;
  const mettreAJour = (modif: (s: Sauvegarde) => Sauvegarde) => {
    const avant = courante.current;
    const apres = modif(avant);
    courante.current = apres;
    if (apres.recopier !== avant.recopier) setBase((b) => ({ ...b, recopier: apres.recopier }));
    if (apres.portees !== avant.portees || apres.lignes !== avant.lignes) onChange(apres.portees, apres.lignes);
  };
  return (
    <Cadre titre={titre} pleinEcran={pleinEcran} onPleinEcran={() => setPleinEcran((p) => !p)}>
      <Edition
        code={code}
        sauvegarde={sauvegarde}
        mettreAJour={mettreAJour}
        onEffacer={() => mettreAJour((s) => ({ ...sauvegardeNeuve(), recopier: s.recopier }))}
      />
    </Cadre>
  );
}

/**
 * Les corrigés des évaluations n'ont pas toujours une explication par étape : on produit alors celles de l'exécution
 * pas à pas des exemples du cours (condition vraie ou fausse, tour de boucle, appel…), à partir de la solution.
 */
function avecExplications(trace: TraceExercice, code: string): TraceExercice {
  if (trace.etapes.every((e) => e.explication)) return trace;
  const { etapes } = construireTrace(
    {
      portees: trace.portees,
      lignes: trace.etapes.map((e) => ({
        ligne: e.ligne,
        contexte: e.contexte,
        affichage: e.affichage ?? "",
        valeurs: Object.fromEntries(
          trace.portees.map((p) => [
            p.nom,
            Object.fromEntries(p.variables.flatMap((v, i) => (e.valeurs[p.nom]?.[i] != null ? [[v, e.valeurs[p.nom][i] as string]] : []))),
          ]),
        ),
      })),
      sortie: "",
      erreur: null,
      entreeManquante: null,
      limiteAtteinte: false,
    },
    code,
  );
  return { ...trace, etapes: trace.etapes.map((e, i) => ({ ...e, explication: e.explication ?? etapes[i].explication })) };
}

export function TraceCorrigee({
  trace: brute,
  reponse,
  points,
}: {
  trace: TraceExercice;
  reponse: Tableau | undefined;
  /** Points de l'élément dans l'évaluation. */
  points: number;
}): JSX.Element {
  const [pleinEcran, setPleinEcran] = usePleinEcran();
  // Le parent recrée ces objets à chaque rendu : on compare leur contenu pour ne pas tout recalculer.
  const cle = JSON.stringify([brute, reponse]);
  const { trace, code, sauvegarde, correction, vide } = useMemo(() => {
    const c = nettoyerCode(brute.code);
    const t = avecExplications(brute, c);
    const s: Sauvegarde = { ...sauvegardeNeuve(), ...(reponse && { portees: reponse.portees, lignes: reponse.lignes }) };
    const utiles = lignesUtiles(s.lignes);
    return { trace: t, code: c, sauvegarde: s, correction: corriger(t, s.portees, utiles), vide: utiles.length === 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  return (
    <Cadre titre={brute.titre} pleinEcran={pleinEcran} onPleinEcran={() => setPleinEcran((p) => !p)}>
      {vide ? (
        <>
          <p className={styles.note}>Aucune réponse : voici la solution.</p>
          <Lecteur trace={trace} code={code} saisies={[]} correction={correction} declencheur={0} sansPile solutionInitiale />
        </>
      ) : (
        <VueCorrection
          trace={trace}
          code={code}
          sauvegarde={sauvegarde}
          correction={correction}
          points={points}
          pleinEcran={pleinEcran}
          onPleinEcran={() => setPleinEcran(true)}
        />
      )}
    </Cadre>
  );
}
