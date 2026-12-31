/**
 * Toutes les notions d'une rencontre sur une page : une ligne par notion, avec ses questions, ses traces et ses étiquettes
 * d'exercices. Un élément se glisse sur une autre ligne, ou se choisit (clic, Entrée) puis se place avec « Déplacer ici ».
 * Rien n'est en ligne avant « Enregistrer »; chaque changement s'annule. Calculs : rangement.ts.
 */
import React, { useEffect, useMemo, useRef, useState, type DragEvent, type JSX } from "react";
import clsx from "clsx";
import { useHistory, useLocation } from "@docusaurus/router";
import { ABANDON, Messages, pluriel, useAvertirAvantDeQuitter, type Message } from "../AutoEvaluations/commun";
import { useCatalogue } from "../EspaceEnseignant/useAValider";
import Entete from "../Evaluations/Entete";
import styles from "../Evaluations/Evaluations.module.css";
import { RENCONTRES, TITRES } from "../Notions/rencontres";
import {
  aClasser,
  aEnregistrer,
  ajouterNotion,
  aussiEn,
  bougerNotion,
  comptentAilleurs,
  contenuDe,
  deplacer,
  elementTrouve,
  enlever,
  notionNommee,
  notionsTrouvees,
  ouvrir,
  probleme,
  renommerNotion,
  retirerNotion,
  suggestions,
  type Choisi,
  type Contenus,
  type Element,
  type Notion,
  type Rangement,
  type Sorte,
} from "./rangement";
import propres from "./GestionNotions.module.css";
import { useContenus } from "./useContenus";

const COLONNES: { sorte: Sorte; titre: string; sans: string }[] = [
  { sorte: "question", titre: "Questions", sans: "Sans question" },
  { sorte: "trace", titre: "Traces", sans: "Sans trace" },
  { sorte: "exercice", titre: "Étiquettes des exercices", sans: "Sans exercice" },
];

interface Etape {
  avant: Rangement;
  texte: string;
  /** Changements de suite à regrouper (chaque lettre d'un nom). */
  suite?: string;
}

export default function Tableau({ identifiant }: { identifiant: string }): JSX.Element {
  const { contenus, erreur, recharger, enregistrer } = useContenus(identifiant);
  return (
    <div className={clsx(styles.page, propres.page)}>
      {erreur ? (
        <>
          <Entete surtitre="Contenu du cours" titre="Notions" />
          <p className={styles.erreurBloc} role="alert">
            {erreur}{" "}
            <button type="button" className="button button--sm button--secondary" onClick={recharger}>
              Réessayer
            </button>
          </p>
        </>
      ) : contenus ? (
        <Rangements contenus={contenus} enregistrer={enregistrer} />
      ) : (
        <p>Chargement…</p>
      )}
    </div>
  );
}

function Rangements({ contenus, enregistrer }: { contenus: Contenus; enregistrer: ReturnType<typeof useContenus>["enregistrer"] }): JSX.Element {
  const catalogue = useCatalogue();
  const history = useHistory();
  const { pathname, search } = useLocation();
  const demandee = Number(new URLSearchParams(search).get("rencontre"));
  const r = RENCONTRES.includes(demandee) ? demandee : RENCONTRES[0];

  const { elements, rangement: enLigne } = useMemo(() => ouvrir(contenus, catalogue, RENCONTRES), [contenus, catalogue]);
  const [modifie, setModifie] = useState<Rangement | null>(null);
  const g = modifie ?? enLigne;
  const [etapes, setEtapes] = useState<Etape[]>([]);
  const [voir, setVoir] = useState(false);
  const [choisis, setChoisis] = useState<Choisi[]>([]);
  const [texte, setTexte] = useState("");
  const [filtre, setFiltre] = useState<Sorte | null>(null);
  const [neuf, setNeuf] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [survol, setSurvol] = useState<string | null>(null);
  const prise = useRef<Choisi[]>([]);

  const nb = etapes.length;
  const bloque = nb ? probleme(g) : null;
  useAvertirAvantDeQuitter(nb > 0);
  // Changer de page dans le site; changer de rencontre reste permis.
  useEffect(() => (nb ? history.block((l) => (l.pathname === pathname ? undefined : ABANDON)) : undefined), [nb > 0, history, pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setChoisis([]);
    setMenu(null);
    setFiltre(null);
  }, [r]);

  const changer = (suivant: Rangement, quoi: string, suite?: string) => {
    if (enCours || suivant === g) return;
    setModifie(suivant);
    setEtapes((l) => {
      const derniere = l[l.length - 1];
      return suite && derniere?.suite === suite ? [...l.slice(0, -1), { ...derniere, texte: quoi }] : [...l, { avant: g, texte: quoi, suite }];
    });
    setChoisis([]);
    setMessage(null);
  };
  const defaire = () => {
    const derniere = etapes[etapes.length - 1];
    if (!derniere || enCours) return;
    setModifie(derniere.avant);
    setEtapes(etapes.slice(0, -1));
    setChoisis([]);
  };
  const surEnregistrer = async () => {
    setEnCours(true);
    const resultat = await enregistrer(aEnregistrer(contenus, enLigne, g, elements));
    setEnCours(false);
    if ("erreur" in resultat) {
      setMessage({ type: "erreur", texte: resultat.erreur });
      return;
    }
    setModifie(null);
    setEtapes([]);
    setVoir(false);
    setMessage({ type: "ok", texte: "Notions enregistrées : elles sont en ligne pour tous les groupes." });
  };

  const elementDe = (c: Choisi): Element | undefined => elements[r].find((e) => e.cle === c.cle);
  const nommer = (l: readonly Choisi[]): string => (l.length > 2 ? pluriel(l.length, "élément") : l.map((c) => `« ${elementDe(c)?.libelle} »`).join(" et "));
  const placer = (l: readonly Choisi[], n: Notion, garder = false) => {
    const dehors = l.filter((c) => c.de !== n.id);
    if (dehors.length) changer(deplacer(g, r, dehors, n.id, garder), `R${r} : ${nommer(dehors)} ${garder ? "compte aussi dans" : "→"} « ${n.nom} »`);
  };
  const creer = (nom: string, avec: readonly Choisi[] = []) => {
    const propre = nom.trim();
    if (!propre) return;
    const deja = notionNommee(g, propre);
    if (deja && g.notions[r].some((n) => n.id === deja.id)) {
      // Déjà dans la rencontre : on y range les éléments choisis, ou on la montre.
      if (avec.length) placer(avec, deja);
      else setTexte(deja.nom);
    } else {
      const reserves = [
        ...Object.values(enLigne.notions).flatMap((l) => l.map((n) => n.id)),
        ...[...contenus.questionnaires.values()].flatMap((q) => q.questions.flatMap((x) => x.notionCarte ?? [])),
        ...[...contenus.traces.values()].flatMap((t) => t.traces.flatMap((x) => x.notionsCarte ?? [])),
      ];
      const { rangement, notion } = ajouterNotion(g, r, propre, reserves);
      changer(avec.length ? deplacer(rangement, r, avec, notion.id) : rangement, `R${r} : nouvelle notion « ${notion.nom} »${avec.length ? ` avec ${nommer(avec)}` : ""}`);
      setTexte("");
      setFiltre(null);
    }
    setNeuf("");
  };

  const contenu = new Map(g.notions[r].map((n) => [n.id, contenuDe(g, elements, r, n.id)]));
  const sans = (sorte: Sorte) => g.notions[r].filter((n) => !contenu.get(n.id)!.some((e) => e.sorte === sorte));
  const filtres = COLONNES.map((c) => ({ ...c, n: sans(c.sorte).length })).filter((c) => c.n > 0 && elements[r].some((e) => e.sorte === c.sorte));
  const actif = filtres.some((f) => f.sorte === filtre) ? filtre : null;
  const cherche = texte.trim();
  const trouvees = cherche ? notionsTrouvees(g, elements, r, cherche) : g.notions[r];
  const visibles = actif ? trouvees.filter((n) => sans(actif).includes(n)) : trouvees;
  const bac = aClasser(g, elements, r);
  const aCopier = choisis.length > 0 && choisis.every((c) => c.de !== null && elementDe(c)?.sorte === "trace");
  const proposees = suggestions(g, r, neuf);

  const jetons = (liste: readonly Element[], de: string | null, sorte: Sorte) => (
    <div className={propres.jetons}>
      {liste
        .filter((e) => e.sorte === sorte)
        .map((e) => {
          const moi = (c: Choisi) => c.cle === e.cle && c.de === de;
          const choisi = choisis.some(moi);
          const basculer = () => setChoisis((l) => (l.some(moi) ? l.filter((c) => !moi(c)) : [...l, { cle: e.cle, de }]));
          return (
            // Pas un <button> : Firefox ne permet pas de le glisser.
            <span
              key={e.cle}
              role="button"
              tabIndex={0}
              draggable
              title={`${e.source[0].toUpperCase()}${e.source.slice(1)}`}
              aria-pressed={choisi}
              className={clsx(propres.jeton, sorte !== "exercice" && propres.maison, choisi && propres.choisi, elementTrouve(e, cherche) && propres.trouve)}
              onClick={basculer}
              onKeyDown={(ev) => {
                if (ev.key !== "Enter" && ev.key !== " ") return;
                ev.preventDefault();
                basculer();
              }}
              onDragStart={(ev) => {
                prise.current = choisi ? choisis : [{ cle: e.cle, de }];
                ev.dataTransfer.effectAllowed = "move";
                ev.dataTransfer.setData("text/plain", e.libelle);
              }}
              onDragEnd={() => {
                prise.current = [];
                setSurvol(null);
              }}
            >
              {e.libelle}
            </span>
          );
        })}
    </div>
  );
  const depot = (n: Notion) => ({
    onDragOver: (ev: DragEvent) => {
      if (!prise.current.length) return;
      ev.preventDefault();
      if (survol !== n.id) setSurvol(n.id);
    },
    onDrop: (ev: DragEvent) => {
      if (!prise.current.length) return;
      ev.preventDefault();
      const l = prise.current;
      prise.current = [];
      setSurvol(null);
      placer(l, n);
    },
  });

  return (
    <div className={styles.pile}>
      <Entete surtitre="Contenu du cours" titre="Notions" sousTitre="Ce qui compte dans chaque notion. Glisse un élément sur une autre ligne, ou clique dessus.">
        <label className={clsx(styles.champ, propres.recherche)}>
          <span className={styles.libelle}>Chercher</span>
          <input type="search" value={texte} placeholder="zip, dictionnaire, statistiques…" onChange={(e) => setTexte(e.target.value)} />
        </label>
      </Entete>

      <div className={styles.pastilles} role="group" aria-label="Rencontre">
        {RENCONTRES.map((x) => {
          const reste = aClasser(g, elements, x).length;
          return (
            <button key={x} type="button" title={TITRES[x]} aria-pressed={x === r} className={clsx(styles.pastille, x === r && styles.pastilleActive)} onClick={() => history.replace(`${pathname}?rencontre=${x}`)}>
              R{x}
              {cherche ? ` (${notionsTrouvees(g, elements, x, cherche).length})` : reste ? ` · ${reste} à classer` : ""}
            </button>
          );
        })}
      </div>
      <div className={styles.entete}>
        <h2>
          R{r} · {TITRES[r]}
        </h2>
        <div className={styles.pastilles} role="group" aria-label="Montrer">
          {[{ sorte: null, sans: "Toutes", n: g.notions[r].length }, ...filtres].map((f) => (
            <button key={f.sans} type="button" aria-pressed={actif === f.sorte} className={clsx(styles.pastille, actif === f.sorte && styles.pastilleActive)} onClick={() => setFiltre(f.sorte)}>
              {f.sans} ({f.n})
            </button>
          ))}
        </div>
      </div>

      <div className={clsx(propres.barre, choisis.length ? propres.barreChoix : nb > 0 && propres.barreModifiee)}>
        <div className={propres.etat} role="status">
          {choisis.length ? (
            <>
              <strong>
                {nommer(choisis)} {choisis.length > 1 ? "choisis" : "choisi"}.
              </strong>{" "}
              {choisis.length === 1 && elementDe(choisis[0])?.sorte !== "trace" && `Vient de : ${elementDe(choisis[0])?.source}. `}Clique sur « Déplacer ici » dans la bonne notion.
            </>
          ) : bloque ? (
            <strong>● Enregistrement bloqué : {bloque}</strong>
          ) : nb ? (
            <>
              <strong>
                ● {pluriel(nb, "changement")} non {nb > 1 ? "enregistrés" : "enregistré"}
              </strong>{" "}
              Les étudiant·es voient encore l'ancienne version.
            </>
          ) : (
            <>
              <strong>Enregistré</strong> En ligne pour tous les groupes.
            </>
          )}
        </div>
        {choisis.length ? (
          <>
            {comptentAilleurs(g, r, choisis) && (
              <button type="button" className="button button--sm button--secondary" onClick={() => changer(enlever(g, r, choisis), `R${r} : ${nommer(choisis)} ne compte plus dans « ${[...new Set(choisis.map((c) => g.notions[r].find((n) => n.id === c.de)?.nom))].join(" » ni « ")} »`)}>
                Enlever d'ici
              </button>
            )}
            <button type="button" className="button button--sm button--secondary" onClick={() => creer(elementDe(choisis[0])?.libelle ?? "", choisis)}>
              + En faire une notion
            </button>
            <button type="button" className="button button--sm button--secondary" onClick={() => setChoisis([])}>
              Ne rien déplacer
            </button>
          </>
        ) : (
          <>
            {nb > 0 && (
              <>
                <button type="button" className={styles.lienBouton} aria-expanded={voir} onClick={() => setVoir(!voir)}>
                  {voir ? "Cacher" : "Voir"}
                </button>
                <button type="button" className="button button--sm button--secondary" disabled={enCours} onClick={defaire}>
                  ↶ Annuler le dernier
                </button>
              </>
            )}
            <button type="button" className="button button--primary" disabled={enCours || !nb || !!bloque} onClick={() => void surEnregistrer()}>
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </button>
          </>
        )}
        {voir && nb > 0 && !choisis.length && (
          <ol className={propres.journal}>
            {etapes.map((e, i) => (
              <li key={i}>{e.texte}</li>
            ))}
          </ol>
        )}
        {message && (
          <div className={propres.message}>
            <Messages message={message} panne={null} reessayer={() => undefined} consequence="" />
          </div>
        )}
      </div>

      <form
        className={propres.ajout}
        onSubmit={(e) => {
          e.preventDefault();
          creer(neuf);
        }}
      >
        <input aria-label="Nom de la nouvelle notion" value={neuf} placeholder="+ Nouvelle notion…" onChange={(e) => setNeuf(e.target.value)} />
        {neuf.trim() && (
          <button type="submit" className="button button--primary">
            Créer
          </button>
        )}
        {proposees.length > 0 && (
          <div className={clsx(styles.pastilles, propres.proposees)}>
            <span className={styles.discret}>Déjà dans une autre rencontre :</span>
            {proposees.map((n) => (
              <button key={n.id} type="button" className={styles.pastille} onClick={() => creer(n.nom)}>
                {n.nom}
              </button>
            ))}
          </div>
        )}
      </form>

      <div className={propres.defilant}>
        <table className={propres.tableau}>
          {/* Largeurs : l'en-tête à deux étages ne peut pas les donner. */}
          <colgroup>
            <col className={propres.colNotion} />
            {COLONNES.map((c) => (
              <col key={c.sorte} className={propres[`col_${c.sorte}`]} />
            ))}
            <col className={propres.colActions} />
          </colgroup>
          <thead>
            <tr>
              <td />
              <th colSpan={2} scope="colgroup" className={clsx(propres.bande, propres.bandeMaison)}>
                À faire à la maison
              </th>
              <th colSpan={2} scope="colgroup" className={propres.bande}>
                À faire en classe
              </th>
            </tr>
            <tr>
              <th scope="col">Notion</th>
              {COLONNES.map((c) => (
                <th key={c.sorte} scope="col">
                  {c.titre}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {bac.length > 0 && (
              <tr className={propres.bac}>
                <th scope="row">
                  <span className={propres.titreBac}>À classer ({bac.length})</span>
                  <span className={propres.aussi}>Ne compte nulle part pour l'instant</span>
                </th>
                {COLONNES.map((c) => (
                  <td key={c.sorte}>{jetons(bac, null, c.sorte)}</td>
                ))}
                <td />
              </tr>
            )}
            {visibles.map((n) => {
              const i = g.notions[r].indexOf(n);
              const ailleurs = aussiEn(g, r, n.id);
              const ici = contenu.get(n.id)!;
              const ouvert = menu === n.id;
              const cible = choisis.some((c) => c.de !== n.id);
              const ordre = (pas: -1 | 1) => changer(bougerNotion(g, r, n.id, pas), `R${r} : « ${n.nom} » ${pas < 0 ? "montée" : "descendue"}`, `ordre-${r}-${n.id}`);
              return (
                <tr key={n.id} className={clsx(survol === n.id && propres.survol)} {...depot(n)}>
                  <th scope="row">
                    <textarea
                      className={propres.nom}
                      rows={1}
                      aria-label={`Nom de la notion ${n.nom}`}
                      value={n.nom}
                      onChange={(e) => {
                        const nom = e.target.value.replace(/\n/g, " ");
                        changer(renommerNotion(g, n.id, nom), `« ${nom} » : notion renommée${ailleurs.length ? `, aussi en ${ailleurs.map((x) => `R${x}`).join(", ")}` : ""}`, `nom-${n.id}`);
                      }}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
                    />
                    {ailleurs.length > 0 && <span className={propres.aussi}>Aussi en {ailleurs.map((x) => `R${x}`).join(", ")}</span>}
                  </th>
                  {COLONNES.map((c) => (
                    <td key={c.sorte}>{jetons(ici, n.id, c.sorte)}</td>
                  ))}
                  <td className={propres.actions}>
                    {cible ? (
                      <>
                        <button type="button" className="button button--sm button--primary" aria-label={`Déplacer dans ${n.nom}`} onClick={() => placer(choisis, n)}>
                          Déplacer ici
                        </button>
                        {aCopier && (
                          <button type="button" className="button button--sm button--secondary" aria-label={`Compte aussi dans ${n.nom}`} onClick={() => placer(choisis, n, true)}>
                            Ici aussi
                          </button>
                        )}
                      </>
                    ) : (
                      !choisis.length && (
                        <>
                          <button type="button" className={propres.points} aria-label={`Actions pour ${n.nom}`} aria-expanded={ouvert} onClick={() => setMenu(ouvert ? null : n.id)}>
                            ⋯
                          </button>
                          {ouvert && (
                            <>
                              <button type="button" className="button button--sm button--secondary" disabled={i === 0} onClick={() => ordre(-1)}>
                                ↑ Monter
                              </button>
                              <button type="button" className="button button--sm button--secondary" disabled={i === g.notions[r].length - 1} onClick={() => ordre(1)}>
                                ↓ Descendre
                              </button>
                              <button
                                type="button"
                                className="button button--sm button--outline button--danger"
                                onClick={() => changer(retirerNotion(g, r, n.id), `« ${n.nom} » retirée de R${r}${ici.length ? ", ce qu'elle seule contenait est à classer" : ""}`)}
                              >
                                Retirer
                              </button>
                            </>
                          )}
                        </>
                      )
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!visibles.length && <p className={styles.discret}>{cherche || actif ? "Aucune notion ici avec ce filtre ou cette recherche." : "Aucune notion dans cette rencontre."}</p>}
    </div>
  );
}
