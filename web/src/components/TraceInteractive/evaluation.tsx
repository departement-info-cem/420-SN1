/**
 * La trace interactive dans une évaluation (src/components/Evaluations) : même tableau et même correction que dans
 * les pages du cours, mais les réponses sont gérées par l'évaluation (pas de compte, d'historique ni de tentatives).
 *  - TraceASaisir : pendant l'évaluation. La solution n'est pas dans le navigateur : ni coup de pouce, ni validation.
 *  - TraceCorrigee : après la soumission (étudiant·e) et en correction (enseignant·e).
 * TraceConsultee : une trace du cours, telle que l'étudiant·e l'a laissée, en lecture seule (suivi des activités).
 */
import React, { useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import { corriger, lignesUtiles, nettoyerCode, sauvegardeNeuve, type LigneSaisie, type PorteeSaisie, type Sauvegarde } from "./correction";
import { BoutonPleinEcran, Edition, Lecteur, VueCorrection, usePleinEcran } from "./index";
import { avecExplications } from "./explications";
import type { TraceExercice } from "./types";
import { PanneauCode, nomPortee } from "./partage";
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

/** Tableau pas encore soumis : ce qui est rempli jusqu'ici, sans correction. */
function TableauEnCours({ code, portees, lignes }: Tableau & { code: string }): JSX.Element {
  return (
    <div className={styles.dispositionEdition}>
      <div className={styles.zoneCode}>
        <PanneauCode code={code} />
      </div>
      <div className={styles.zoneTableau}>
        <div className={styles.defilementTableau}>
          <table className={styles.tableau}>
            <thead>
              <tr>
                <th rowSpan={2} className={styles.colLigne}>
                  # ligne
                </th>
                <th rowSpan={2} className={styles.colContexte}>
                  contexte
                </th>
                {portees.map((p) => (
                  <th key={p.id} colSpan={Math.max(1, p.variables.length)} className={clsx(styles.entetePortee, styles.debutPortee)}>
                    {p.nom.trim() ? nomPortee(p.nom) : "?"}
                  </th>
                ))}
                <th rowSpan={2} className={styles.colAffichage}>
                  affichage
                </th>
              </tr>
              <tr>
                {portees.flatMap((p) =>
                  p.variables.length
                    ? p.variables.map((v, i) => (
                        <th key={v.id} className={clsx(styles.enteteVariable, i === 0 && styles.debutPortee)}>
                          {v.nom.trim() || "?"}
                        </th>
                      ))
                    : [<th key={p.id} />],
                )}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i}>
                  <td>{l.ligne}</td>
                  <td>{l.contexte}</td>
                  {portees.flatMap((p) =>
                    p.variables.length
                      ? p.variables.map((v) => <td key={v.id}>{l.valeurs[v.id]}</td>)
                      : [<td key={p.id} />],
                  )}
                  <td>{l.affichage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** Trace du cours remplie par un·e étudiant·e : même correction que dans son compte, sans pouvoir la modifier. */
export function TraceConsultee({ trace: brute, sauvegarde }: { trace: TraceExercice; sauvegarde: Sauvegarde }): JSX.Element {
  const [pleinEcran, setPleinEcran] = usePleinEcran();
  const { trace, code, lignes, correction } = useMemo(() => {
    const c = nettoyerCode(brute.code);
    const t = avecExplications(brute, c);
    const utiles = lignesUtiles(sauvegarde.lignes);
    return { trace: t, code: c, lignes: utiles, correction: sauvegarde.corrigee ? corriger(t, sauvegarde.portees, utiles) : null };
  }, [brute, sauvegarde]);
  return (
    <Cadre titre={brute.titre} pleinEcran={pleinEcran} onPleinEcran={() => setPleinEcran((p) => !p)}>
      {correction ? (
        <VueCorrection trace={trace} code={code} sauvegarde={sauvegarde} correction={correction} pleinEcran={pleinEcran} onPleinEcran={() => setPleinEcran(true)} />
      ) : (
        <TableauEnCours code={code} portees={sauvegarde.portees} lignes={lignes} />
      )}
    </Cadre>
  );
}
