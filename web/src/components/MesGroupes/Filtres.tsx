import React, { useEffect, useRef, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import ex from "../Exercices/Exercices.module.css";
import { BarreProgression } from "../Exercices/BarreProgression";
import { comptesVides, pourcentParfaits, type Comptes } from "../Exercices/calculs";
import { demanderCle } from "../Identites/demandeCle";
import { useCleDeverrouillee } from "../Identites/magasin";
import { SESSION, TOUS, type Rencontre } from "./choix";
import styles from "./MesGroupes.module.css";

export interface Pastille {
  valeur: string;
  libelle: ReactNode;
  titre?: string;
}

export function Pastilles({ nom, choix, valeur, choisir }: { nom: string; choix: readonly Pastille[]; valeur: string; choisir: (v: string) => void }): JSX.Element {
  return (
    <div role="group" aria-label={nom} className={styles.rangee}>
      <span className={styles.nomRangee}>{nom}</span>
      {choix.map((c) => (
        <button key={c.valeur} type="button" title={c.titre} className={clsx(styles.pastille, c.valeur === valeur && styles.pastilleChoisie)} aria-pressed={c.valeur === valeur} onClick={() => choisir(c.valeur)}>
          {c.libelle}
        </button>
      ))}
    </div>
  );
}

/** « Tous mes groupes », puis chaque groupe. Rien pour un seul groupe. */
export function ChoixGroupe({ groupes, valeur, choisir }: { groupes: readonly string[]; valeur: string; choisir: (g: string) => void }): JSX.Element | null {
  if (groupes.length < 2) return null;
  return <Pastilles nom="Groupe" valeur={valeur} choisir={choisir} choix={[TOUS, ...groupes].map((g) => ({ valeur: g, libelle: nomGroupe(g) }))} />;
}

const nomGroupe = (g: string) => (g === TOUS ? "Tous mes groupes" : g);

/** Même choix, avec la progression en couleur de chaque groupe, pour les comparer d'un coup d'œil.
 * `comptes` : null pendant le chargement. `decrire` : texte de la barre, si ce ne sont pas des exercices. */
export function ChoixGroupeProgression({ groupes, valeur, choisir, comptes, periode, decrire }: {
  groupes: readonly string[];
  valeur: string;
  choisir: (g: string) => void;
  comptes: (groupe: string) => Comptes | null;
  periode: string;
  decrire?: (c: Comptes) => string;
}): JSX.Element {
  return (
    <div role="group" aria-label={`Groupe, progression pour ${periode}`} className={styles.rangeeGroupes}>
      <span className={styles.nomRangee}>Groupe</span>
      {(groupes.length > 1 ? [TOUS, ...groupes] : groupes).map((g) => {
        const c = comptes(g);
        return (
          <button key={g} type="button" className={clsx(styles.pastilleGroupe, g === valeur && styles.pastilleGroupeChoisie)} aria-pressed={g === valeur} onClick={() => choisir(g)}>
            <span className={styles.lignePastille}>
              {g === TOUS ? (
                <span>
                  Tous<span className={styles.siPlace}> mes groupes</span>
                </span>
              ) : (
                g
              )}
              <span className={styles.pourcent}>{c ? `${pourcentParfaits(c)} %` : "…"}</span>
            </span>
            <BarreProgression comptes={c ?? comptesVides()} description={c ? decrire?.(c) : "Chargement…"} />
          </button>
        );
      })}
    </div>
  );
}

export function ChoixRencontre({ rencontres, valeur, choisir }: { rencontres: readonly number[]; valeur: Rencontre; choisir: (r: Rencontre) => void }): JSX.Element {
  return (
    <Pastilles
      nom="Rencontre"
      valeur={String(valeur)}
      choisir={(v) => choisir(v === SESSION ? SESSION : Number(v))}
      choix={[{ valeur: SESSION, libelle: "Toute la session" }, ...rencontres.map((r) => ({ valeur: String(r), libelle: `R${r}` }))]}
    />
  );
}

/** Recherche (avec la clé seulement), puis les réglages propres à la page (`children`). Le tri se fait dans les en-têtes du tableau (tri.tsx). */
export function Outils({ recherche, chercher, children }: { recherche: string; chercher: (v: string) => void; children?: ReactNode }): JSX.Element {
  const cle = useCleDeverrouillee();
  // Clé saisie depuis ce bouton : le curseur va dans le champ qui le remplace.
  const champ = useRef<HTMLInputElement>(null);
  const [demandee, setDemandee] = useState(false);
  useEffect(() => {
    if (!cle || !demandee) return;
    champ.current?.focus();
    setDemandee(false);
  }, [cle, demandee]);
  return (
    <div className={ex.outilsSuivi}>
      {cle ? (
        <input
          ref={champ}
          type="search"
          className={ex.rechercheSuivi}
          placeholder="Nom ou matricule"
          aria-label="Rechercher un·e étudiant·e par nom, matricule ou compte GitHub"
          value={recherche}
          onChange={(e) => chercher(e.target.value)}
        />
      ) : (
        <button type="button" className={clsx(ex.rechercheSuivi, styles.rechercheVerrouillee)} title="Demande ta clé" onClick={() => demanderCle("rechercher par nom ou par matricule", () => setDemandee(true))}>
          <span aria-hidden="true">🔒 </span>Rechercher par nom
        </button>
      )}
      {children}
    </div>
  );
}

/** Tableau vide : groupe sans étudiant·e, ou recherche sans résultat. */
export function AucuneLigne({ recherche }: { recherche: string }): JSX.Element {
  return <p className={ex.note}>{recherche.trim() ? "Aucun·e étudiant·e ne correspond à la recherche." : "Aucun·e étudiant·e n'est inscrit·e à ce groupe."}</p>;
}

/** Titre du tableau et légende (absente si le tableau est vide), sur une même ligne; `children` : choix propre à la page, juste après le titre. */
export function TitreTableau({ titre, detail, legende }: { titre: string; detail?: string; legende?: ReactNode }): JSX.Element {
  return (
    <div className={styles.titre}>
      <h2 className={ex.titreTableau}>
        {titre}
        {detail && <span className={ex.soustitreTableau}> · {detail}</span>}
      </h2>
      {legende}
    </div>
  );
}
