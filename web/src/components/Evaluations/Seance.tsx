/**
 * Page « Lancer une évaluation », en deux écrans. Avant : le groupe, l'évaluation, « Lancer ». Pendant : projeter le code,
 * suivre les machines connectées et les soumissions, faire quitter une machine, clôturer, puis fermer la séance.
 * Fonctionne sur le site public comme sur un serveur local (contexte.ts).
 */
import Link from "@docusaurus/Link";
import Chiffre from "../Identites/Chiffre";
import { CHIFFRE } from "../Identites/numeros";
import { identiteDe, useVersionIdentites } from "../Identites/magasin";
import React, { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { chiffrementDisponible } from "./chiffrement";
import { estEnClasse } from "./contexte";
import Entete from "./Entete";
import { chargerServices } from "../Compte/CompteContext";
import { concerneLesNotes, groupesAuBlocage, type BlocageNotes } from "./blocageNotes";
import EncadreNotes, { ModaleLancerExamen } from "./EncadreNotes";
import type { PropsOnglet } from "./PageEnseignant";
import { adresseInconnue } from "./seances";
import { INACTIVE_APRES } from "./suivi";
import { NATURES, matriculeDe, totalPoints, trierEvaluations, type ContenuEvaluation, type Machine, type Session, type Soumission } from "./types";
import styles from "./Evaluations.module.css";

const heure = (ms: number) => new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit" }).format(new Date(ms));
const majuscule = (t: string) => t.replace(/^./, (l) => l.toUpperCase());
/** « 18 min », « 1 h 05 ». */
const duree = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`);
/** « 1 trace », « 2 traces » (0 et 1 au singulier, comme en français). */
const nombre = (n: number, singulier: string, pluriel = `${singulier}s`) => `${n} ${n >= 2 ? pluriel : singulier}`;

const TITRE = "Lancer une évaluation";

export default function OngletSeance(props: PropsOnglet & { hote: string }): JSX.Element {
  const { services, identifiant, hote } = props;
  const [sessions, setSessions] = useState<Session[] | undefined>(undefined);
  useEffect(() => services.ecouterSessions(setSessions, () => setSessions([])), [services]);

  if (sessions === undefined) {
    return (
      <>
        <Entete titre={TITRE} />
        <p>Chargement…</p>
      </>
    );
  }
  const session = sessions.find((s) => s.par === identifiant);
  const encadre = <EncadreNotes identifiant={identifiant} sessions={sessions} />;
  if (session) return <SeanceEnCours {...props} session={session} encadre={encadre} />;
  return <Lancement {...props} autres={sessions} encadre={encadre} />;
}

/** « groupe 1010 », « groupes 1010 et 1020 » ou « rattrapage ». */
const libelleGroupes = (g: string[]) => (g.length ? `groupe${g.length > 1 ? "s" : ""} ${new Intl.ListFormat("fr-CA").format(g)}` : "rattrapage");

/** « Noté · 10 éléments · 20 points · 30 min ». */
const detailDe = (c: ContenuEvaluation) =>
  [c.nature === "sommative" ? "Noté" : NATURES.formative, nombre(c.elements.length, "élément"), nombre(totalPoints(c.elements), "point"), c.dureeMin && `${c.dureeMin} min`]
    .filter(Boolean)
    .join(" · ");

function Lancement({ services, identifiant, groupes: mesGroupes, admin, hote, autres, encadre }: PropsOnglet & { hote: string; autres: Session[]; encadre: ReactNode }): JSX.Element {
  // Un seul groupe : déjà choisi. Sinon, un choix est demandé (jamais tous les groupes par oubli).
  const [groupesVises, setGroupesVises] = useState<string[]>(mesGroupes.length === 1 ? mesGroupes : []);
  const [rattrapage, setRattrapage] = useState(false);
  const [aFermer, setAFermer] = useState<Session | null>(null);
  const visee = rattrapage || groupesVises.length > 0;
  /** Rappel après un clic sur « Lancer » trop tôt. */
  const [manque, setManque] = useState(false);
  const [liste, setListe] = useState<{ id: string; contenu: ContenuEvaluation }[] | null>(null);
  const [comptes, setComptes] = useState<Map<string, number>>(new Map());
  const [choix, setChoix] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    void services
      .listerContenus()
      .then(async (l) => {
        const n = await services.compterSoumissions(identifiant, l.map((x) => x.id));
        setComptes(n);
        setListe(trierEvaluations(l, n));
      })
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, [services, identifiant]);

  const choisie = liste?.find((x) => x.id === choix);
  /** Premier examen de la période : confirmer, car les notes de l'aide-mémoire se bloquent pour tout le monde. */
  const [aConfirmer, setAConfirmer] = useState(false);
  const lancer = async (confirme = false) => {
    if (!choix || !visee) {
      setManque(true);
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      let notes: Parameters<typeof services.lancerSeance>[4];
      if (choisie && concerneLesNotes(choisie.contenu, rattrapage)) {
        // Relu au dernier moment : un·e collègue a pu lancer son examen entre-temps.
        const blocage: BlocageNotes | null = await (await chargerServices()).lireBlocageNotes();
        if (blocage?.actif) notes = { action: "ajouter" };
        else if (confirme) notes = { action: "bloquer", titre: choisie.contenu.titre, groupes: groupesAuBlocage(blocage, choix, groupesVises, Date.now()) };
        else {
          setAConfirmer(true);
          setEnCours(false);
          return;
        }
      }
      await services.lancerSeance(identifiant, choix, rattrapage ? [] : groupesVises, hote, notes);
    } catch (e) {
      setAConfirmer(false);
      setErreur(services.estRefus(e) ? "Lancement refusé : tu as peut-être déjà une séance en cours, ou un groupe choisi n'est plus dans ta liste." : e instanceof Error ? e.message : String(e));
      setEnCours(false);
    }
  };

  const alertes = [
    !chiffrementDisponible() && <>Le chiffrement est indisponible : ouvre le site en HTTPS.</>,
    adresseInconnue(hote) && (
      <>
        Tu es sur <code>{hote}</code> : lance plutôt la séance depuis le site en ligne, sinon les postes ne pourront pas ouvrir l'adresse affichée.
      </>
    ),
  ].filter(Boolean);
  const cible = rattrapage ? "rattrapage" : groupesVises.length ? libelleGroupes(groupesVises) : null;
  const n = choisie ? (comptes.get(choisie.id) ?? 0) : 0;
  const boutonGroupe = (actif: boolean) => clsx(styles.boutonGroupe, actif && styles.boutonGroupeActif);

  return (
    <>
      <Entete titre={TITRE}>
        {alertes.length === 0 ? (
          <span className={styles.pret}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="m8.5 12.5 2.5 2.5 4.5-5" />
            </svg>
            Prêt à lancer
          </span>
        ) : (
          <span className={styles.pastilleContexte}>
            <span aria-hidden className={styles.pointContexte} />À vérifier · {window.location.origin}
          </span>
        )}
      </Entete>
      <div className={styles.pile}>
        {encadre}
        {alertes.map((a, i) => (
          <p key={i} className={styles.bandeauAttention}>
            {a}
          </p>
        ))}
        <div role="group" aria-labelledby="choix-groupe">
          <h2 id="choix-groupe" className={styles.titreEtape}>
            1. Pour qui?
          </h2>
          <div className={styles.pastilles}>
            {[...mesGroupes].sort().map((g) => {
              const actif = !rattrapage && groupesVises.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={actif}
                  className={boutonGroupe(actif)}
                  onClick={() => {
                    setManque(false);
                    setRattrapage(false);
                    setGroupesVises((v) => (actif ? v.filter((x) => x !== g) : [...(rattrapage ? [] : v), g].sort()));
                  }}
                >
                  {g}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={rattrapage}
              className={boutonGroupe(rattrapage)}
              onClick={() => {
                setManque(false);
                setRattrapage(!rattrapage);
                setGroupesVises([]);
              }}
            >
              Rattrapage
            </button>
          </div>
        </div>
        <div role="radiogroup" aria-labelledby="choix-evaluation">
          <h2 id="choix-evaluation" className={styles.titreEtape}>
            2. Quelle évaluation?
          </h2>
          {liste === null ? (
            !erreur && <span className={styles.discret}>Chargement…</span>
          ) : liste.length === 0 ? (
            <span className={styles.discret}>
              Aucune évaluation pour l'instant : <Link to="/mon-espace/evaluations?onglet=editeur">importe-les dans l'Éditeur</Link>.
            </span>
          ) : (
            <div className={styles.listeEvaluations}>
              {liste.map(({ id, contenu }) => {
                const soumises = comptes.get(id) ?? 0;
                return (
                  <label key={id} className={clsx(styles.optionEval, choix === id && styles.optionEvalChoisie)}>
                    <input
                      type="radio"
                      name="evaluation"
                      checked={choix === id}
                      onChange={() => {
                        setManque(false);
                        setChoix(id);
                      }}
                    />
                    <span>
                      <strong>{contenu.titre}</strong>
                      <span className={styles.detailEval}>{detailDe(contenu)}</span>
                    </span>
                    <span className={styles.discret}>{soumises ? `${soumises} soumis` : "Jamais lancé"}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
        <div className={styles.barreLancement}>
          <div aria-live="polite">
            <strong>
              {choisie && cible
                ? `${choisie.contenu.titre} · ${cible}`
                : choisie
                  ? `${choisie.contenu.titre} · choisis un groupe`
                  : cible
                    ? `Choisis une évaluation · ${cible}`
                    : "Choisis un groupe et une évaluation"}
            </strong>
            {n > 0 && !rattrapage && <div className={styles.rattrapage}>Déjà {n} soumis : ce sera un rattrapage ou un autre groupe.</div>}
            <div className={styles.discret}>
              {rattrapage
                ? "Aucun groupe n'est dérangé : l'étudiant·e ouvre l'adresse affichée au lancement et tape le code."
                : "Un code s'affichera, à projeter au tableau. C'est toi qui clôtures."}
            </div>
          </div>
          <button type="button" className={clsx("button button--lg", styles.boutonLancer, choix && visee ? "button--primary" : styles.boutonContour)} disabled={enCours} onClick={() => void lancer()}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 4v16l13-8z" />
            </svg>
            {enCours ? "Lancement…" : "Lancer"}
          </button>
        </div>
        {manque && (
          <p className={styles.erreurBloc} role="alert">
            {!visee && !choix ? "Choisis d'abord un groupe et une évaluation." : !visee ? "Choisis d'abord un groupe, ou « Rattrapage »." : "Choisis d'abord une évaluation."}
          </p>
        )}
        {erreur && (
          <p className={styles.erreurBloc} role="alert">
            {erreur}
          </p>
        )}
        <div className={styles.replis}>
          <details className={styles.repli}>
            <summary>Comment ça se passe?</summary>
            <ol className={styles.listeEtapes}>
              <li>Tu lances : un code à 5 caractères s'affiche, à projeter au tableau.</li>
              <li>L'étudiant·e se connecte avec GitHub : les groupes visés tombent sur l'évaluation. Chaque personne tape le code.</li>
              <li>Tu suis les machines connectées et les soumissions en direct.</li>
              <li>Tu clôtures : ce qui a été saisi est soumis et tout le monde revient au cours.</li>
            </ol>
            <p className={styles.discret}>Les étudiant·es des autres groupes ne sont pas dérangé·es. Une personne d'un autre groupe peut quand même entrer avec le code.</p>
          </details>
          {autres.length > 0 && (
            <details className={styles.repli}>
              <summary>{autres.length > 1 ? `${autres.length} séances de tes collègues en cours` : "1 séance d'un·e collègue en cours"}</summary>
              <p className={styles.discret}>{autres.length > 1 ? "Elles ne t'empêchent" : "Elle ne t'empêche"} pas de lancer la tienne.</p>
              {autres.map((s) => (
                <div key={s.par} className={styles.entete}>
                  <span>
                    <strong>{s.par.split("@")[0]}</strong> · {libelleGroupes(s.groupes)} · {s.statut === "cloture" ? "clôture en cours" : `depuis ${heure(s.lanceLe)}`}
                  </span>
                  {admin && (
                    <button type="button" className="button button--sm button--outline button--danger" onClick={() => setAFermer(s)}>
                      Fermer…
                    </button>
                  )}
                </div>
              ))}
            </details>
          )}
        </div>
      </div>
      {aConfirmer && choisie && (
        <ModaleLancerExamen
          titre={choisie.contenu.titre}
          cible={libelleGroupes(groupesVises)}
          enCours={enCours}
          annuler={() => setAConfirmer(false)}
          lancer={() => void lancer(true)}
        />
      )}
      {aFermer && (
        <div className={styles.fondModal} role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="fermer-titre" className={clsx(styles.modal, styles.modalEtroit)}>
            <h2 id="fermer-titre" className={styles.titreModalEtroit}>Fermer la séance de {aFermer.par.split("@")[0]} ?</h2>
            <p>
              À utiliser seulement pour une séance oubliée ({libelleGroupes(aFermer.groupes)}, lancée à {heure(aFermer.lanceLe)}). Les réponses qui n'ont
              pas été soumises <strong>ne le seront pas</strong>.
            </p>
            <div className={styles.actionsModal}>
              <button type="button" className={clsx("button", styles.boutonContour)} onClick={() => setAFermer(null)}>
                Annuler
              </button>
              <button
                type="button"
                className={clsx("button", styles.boutonDanger)}
                onClick={() => {
                  const s = aFermer;
                  setAFermer(null);
                  services.terminerSeance(s).catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
                }}
              >
                Fermer cette séance
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

type Filtre = "toutes" | "en-cours" | "attente-code" | "soumis" | "exclues";

function SeanceEnCours({ services, identifiant, session, encadre }: PropsOnglet & { session: Session; encadre: ReactNode }): JSX.Element {
  const [code, setCode] = useState<string | null>(null);
  // Site public ou rattrapage : une machine sans compte connecté n'est pas redirigée, l'adresse mène donc
  // directement à la page d'évaluation.
  const pageEval = useBaseUrl("/evaluation");
  const adresse = window.location.origin + (session.groupes.length && estEnClasse(window.location.hostname) ? "" : pageEval);
  const [contenu, setContenu] = useState<ContenuEvaluation | null>(null);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [soumissions, setSoumissions] = useState<Soumission[]>([]);
  const [identites, setIdentites] = useState<Map<string, { nom?: string; prenom?: string; groupe?: string }>>(new Map());
  const [filtre, setFiltre] = useState<Filtre>("toutes");
  const [projection, setProjection] = useState(false);
  const [aQuitter, setAQuitter] = useState<Machine | null>(null);
  const [cloture, setCloture] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [maintenant, setMaintenant] = useState(Date.now());

  useEffect(() => {
    void services.lireCode(session.par).then(setCode);
    void services.lireContenu(session.evaluation).then(setContenu);
    const a = services.ecouterMachines(session.id, setMachines, (e) => setErreur(String(e)));
    const b = services.ecouterSoumissionsSeance(identifiant, session.id, setSoumissions);
    const t = window.setInterval(() => setMaintenant(Date.now()), 30_000);
    return () => {
      a();
      b();
      window.clearInterval(t);
    };
  }, [services, session.id, session.par, session.evaluation, identifiant]);

  // Rend de nouveau l'écran quand les noms sont déchiffrés.
  useVersionIdentites();
  const nomsDemandes = useRef(new Set<string>());
  const courriels = useMemo(() => [...new Set(machines.map((m) => m.identifiant))].sort().join(","), [machines]);
  useEffect(() => {
    // Seulement les noms pas encore demandés : la liste change à chaque nouvelle machine.
    const nouveaux = courriels.split(",").filter((c) => c && !nomsDemandes.current.has(c));
    if (!nouveaux.length) return;
    nouveaux.forEach((c) => nomsDemandes.current.add(c));
    void services.lireIdentites(nouveaux).then((lues) => {
      nouveaux.filter((c) => !lues.has(c)).forEach((c) => nomsDemandes.current.delete(c)); // échec : redemandé plus tard
      setIdentites((avant) => new Map([...avant, ...lues]));
    });
  }, [services, courriels]);

  const soumisPar = new Set(soumissions.map((s) => s.identifiant));
  const etatDe = (m: Machine): Filtre => (m.exclue ? "exclues" : soumisPar.has(m.identifiant) || m.etat === "soumis" ? "soumis" : m.etat === "en-cours" ? "en-cours" : "attente-code");
  const compte = (f: Filtre) => machines.filter((m) => etatDe(m) === f).length;
  /** « Nom, Prénom », sinon le matricule, sinon « 🔒 chiffré » (sans la clé). */
  const nomDe = (c: string) => {
    const i = identiteDe(c) ?? identites.get(c);
    return i?.nom ? [i.nom, i.prenom].filter(Boolean).join(", ") : matriculeDe(c);
  };
  const visibles = machines
    .filter((m) => filtre === "toutes" || etatDe(m) === filtre)
    .sort((a, b) => nomDe(a.identifiant).localeCompare(nomDe(b.identifiant), "fr") || a.identifiant.localeCompare(b.identifiant));
  const enCours = compte("en-cours");
  const enAttente = compte("attente-code");
  const exclues = compte("exclues");
  const enCloture = session.statut === "cloture";
  const ecoule = Math.max(0, Math.floor((maintenant - session.lanceLe) / 60_000));
  const depasse = !!contenu?.dureeMin && ecoule > contenu.dureeMin;

  const action = async (f: () => Promise<void>) => {
    setErreur(null);
    try {
      await f();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className={styles.pile}>
      <Entete titre={contenu?.titre ?? session.evaluation} sousTitre={`${majuscule(libelleGroupes(session.groupes))} · lancée à ${heure(session.lanceLe)}`}>
        {enCloture ? (
          <button type="button" className="button button--primary" onClick={() => void action(() => services.terminerSeance(session))}>
            Terminer la séance{enCours ? ` (${enCours} sans réponse reçue)` : ""}
          </button>
        ) : (
          <button type="button" className={clsx("button", styles.boutonDanger)} onClick={() => setCloture(true)}>
            Clôturer l'évaluation…
          </button>
        )}
      </Entete>
      {encadre}
      {enCloture && (
        <div className={clsx(styles.bandeauSeance, styles.bandeauCloture)} role="status">
          <span className={styles.pointActif} aria-hidden />
          Clôture en cours · {enCours ? `${nombre(enCours, "machine")} encore en train de soumettre` : "toutes les saisies sont reçues"}
        </div>
      )}
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
      <div className={styles.deuxColonnesLarge}>
        <section className={clsx(styles.carte, styles.carteCode)} aria-labelledby="code-titre">
          <h2 id="code-titre" className={styles.surtitre}>
            Code de connexion
          </h2>
          <div className={styles.codeGeant}>{code ?? "·····"}</div>
          <div>
            À taper sur <strong>{adresse}</strong>
          </div>
          <div className={styles.actionsLigne}>
            <button type="button" className="button button--primary" onClick={() => setProjection(true)}>
              Projeter en plein écran
            </button>
            <button type="button" className="button button--secondary" onClick={() => code && void navigator.clipboard.writeText(code)}>
              Copier le code
            </button>
          </div>
        </section>
        <section className={styles.carte} aria-labelledby="avancement-titre">
          <h2 id="avancement-titre" className={styles.surtitre}>
            Temps écoulé
          </h2>
          <div>
            <span className={styles.tempsEcoule}>{duree(ecoule)}</span>
            {!!contenu?.dureeMin && <span className={styles.discret}> sur {duree(contenu.dureeMin)} prévues</span>}
            {depasse && !enCloture && <div className={styles.rattrapage}>Durée prévue écoulée : c'est toi qui clôtures.</div>}
          </div>
          <div className={styles.barreEtats} aria-hidden="true">
            <span className={styles.barre_vert} style={{ flexGrow: soumissions.length }} />
            <span className={styles.barre_bleu} style={{ flexGrow: enCours }} />
            <span className={styles.barre_jaune} style={{ flexGrow: enAttente }} />
          </div>
          <ul className={styles.legendeEtats}>
            <li className={styles.chiffre_vert}>
              <strong>{soumissions.length}</strong> soumis
            </li>
            <li className={styles.chiffre_bleu}>
              <strong>{enCours}</strong> en cours
            </li>
            <li className={styles.chiffre_jaune}>
              <strong>{enAttente}</strong> sans code
            </li>
          </ul>
        </section>
      </div>
      <section className={styles.carte} aria-labelledby="machines-titre">
        <div className={styles.entete}>
          <h2 id="machines-titre">{machines.length ? nombre(machines.length, "machine") : "Machines"}</h2>
          <div className={styles.pastilles} role="group" aria-label="Filtrer par état">
            {(
              [
                ["toutes", "Toutes"],
                ["en-cours", `En cours (${enCours})`],
                ["attente-code", `Sans code (${enAttente})`],
                ["soumis", `Soumis (${compte("soumis")})`],
                ["exclues", `Exclues (${exclues})`],
              ] as const
            )
              .filter(([f]) => f !== "exclues" || exclues > 0 || filtre === "exclues")
              .map(([f, libelle]) => (
                <button key={f} type="button" aria-pressed={filtre === f} className={clsx(styles.pastille, filtre === f && styles.pastilleActive)} onClick={() => setFiltre(f)}>
                  {libelle}
                </button>
              ))}
          </div>
        </div>
        <p className={styles.discret}>Une machine apparaît dès que l'étudiant·e s'est connecté·e avec GitHub.</p>
        <div className={styles.tableauDefilant}>
          <table className={styles.tableau}>
            <thead>
              <tr>
                <th>Étudiant·e</th>
                <th>Groupe</th>
                <th>État</th>
                <th>Progression</th>
                <th>Dernière activité</th>
                <th>
                  <span className={styles.invisible}>Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((m) => {
                const e = etatDe(m);
                const inactive = e === "en-cours" && maintenant - m.vuLe > INACTIVE_APRES;
                return (
                  <tr key={m.id}>
                    <td>
                      <Personne nom={nomDe(m.identifiant)} matricule={matriculeDe(m.identifiant)} />
                    </td>
                    <td>{identites.get(m.identifiant)?.groupe ?? ""}</td>
                    <td>
                      <EtatMachine etat={e} />
                    </td>
                    <td>{m.total ? `${m.repondus} / ${m.total} éléments` : "·"}</td>
                    <td className={inactive ? styles.texteAttention : undefined}>
                      {heure(m.vuLe)}
                      {inactive ? " · inactive" : ""}
                    </td>
                    <td className={styles.droite}>
                      {e === "exclues" ? (
                        <button type="button" className="button button--sm button--link" onClick={() => void action(() => services.exclureMachine(m.id, false))}>
                          Réintégrer
                        </button>
                      ) : e !== "soumis" && !enCloture ? (
                        <button type="button" className="button button--sm button--secondary" onClick={() => setAQuitter(m)}>
                          Faire quitter
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {!visibles.length && (
                <tr>
                  <td colSpan={6} className={styles.discret}>
                    Aucune machine{filtre === "toutes" ? " pour l'instant" : " dans cet état"}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {projection && (
        <div className={styles.projection} role="dialog" aria-modal="true" aria-label="Code de connexion" onClick={() => setProjection(false)}>
          <div className={styles.surtitre}>Code de connexion</div>
          <div className={styles.codeProjete}>{code}</div>
          <div className={styles.adresseProjetee}>{adresse}</div>
          <button type="button" className="button button--secondary" onClick={() => setProjection(false)}>
            Fermer
          </button>
        </div>
      )}
      {aQuitter && (
        <div className={styles.fondModal} role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="quitter-titre" className={clsx(styles.modal, styles.modalEtroit)}>
            <h2 id="quitter-titre" className={styles.titreModalEtroit}>Faire quitter cette machine du mode évaluation ?</h2>
            <p>
              Machine de <strong>{nomDe(aQuitter.identifiant)}</strong>
              {identites.get(aQuitter.identifiant)?.groupe && `, groupe ${identites.get(aQuitter.identifiant)?.groupe}`}
              {aQuitter.total ? `, ${aQuitter.repondus} / ${aQuitter.total} éléments` : ""}. Elle revient au cours et{" "}
              <strong>ne sera plus redirigée</strong> vers l'évaluation pendant cette séance, même avec le code.
            </p>
            <p className={styles.discret}>Utile pour une machine qui ne passe pas l'évaluation : poste de démonstration, étudiant·e d'un autre cours, machine en panne. Tu peux la réintégrer depuis la liste.</p>
            <div className={styles.actionsModal}>
              <button type="button" className={clsx("button", styles.boutonContour)} onClick={() => setAQuitter(null)}>
                Annuler
              </button>
              <button
                type="button"
                className={clsx("button", styles.boutonNeutre)}
                onClick={() => {
                  const m = aQuitter;
                  setAQuitter(null);
                  void action(() => services.exclureMachine(m.id, true));
                }}
              >
                Faire quitter
              </button>
            </div>
          </div>
        </div>
      )}
      {cloture && (
        <div className={styles.fondModal} role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="cloture-titre" className={styles.modal}>
            <h2 id="cloture-titre">Clôturer « {contenu?.titre ?? session.evaluation} » ?</h2>
            <p>Ta séance ({libelleGroupes(session.groupes)}) se termine pour tout le monde, tout de suite. Les séances de tes collègues continuent.</p>
            <ul className={styles.listeCloture}>
              <LigneCloture valeur={enCours} ton="bleu">
                {enCours >= 2 ? (
                  <>
                    saisies <strong>en cours</strong> seront soumises telles quelles, même incomplètes.
                  </>
                ) : (
                  <>
                    saisie <strong>en cours</strong> sera soumise telle quelle, même incomplète.
                  </>
                )}
              </LigneCloture>
              <LigneCloture valeur={soumissions.length} ton="vert">
                {soumissions.length >= 2 ? "soumissions déjà reçues restent inchangées." : "soumission déjà reçue reste inchangée."}
              </LigneCloture>
              <LigneCloture valeur={enAttente} ton="jaune">
                {enAttente >= 2 ? "machines sans code saisi reviendront" : "machine sans code saisi reviendra"} au cours, sans soumission.
              </LigneCloture>
            </ul>
            <p className={styles.discret}>Le code <strong className={styles.mono}>{code}</strong> cessera de fonctionner. Pour un rattrapage, relance l'évaluation : un nouveau code sera généré.</p>
            <div className={styles.actionsModal}>
              <button type="button" className={clsx("button", styles.boutonContour)} onClick={() => setCloture(false)}>
                Continuer la séance
              </button>
              <button
                type="button"
                className={clsx("button", styles.boutonDanger)}
                onClick={() => {
                  setCloture(false);
                  void action(() => services.cloturerSeance(session.par));
                }}
              >
                {enCours ? `Clôturer et soumettre ${nombre(enCours, "saisie")}` : "Clôturer l'évaluation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Ligne du résumé de clôture : grand chiffre de la couleur de l'état, puis ce qui arrive. */
function LigneCloture({ valeur, ton, children }: { valeur: number; ton: "vert" | "bleu" | "jaune"; children: React.ReactNode }): JSX.Element {
  return (
    <li>
      <strong className={clsx(styles.chiffreCloture, styles[`chiffre_${ton}`])}>{valeur}</strong>
      <span>{children}</span>
    </li>
  );
}

/** Nom, puis matricule en petit; sans la clé, « 🔒 chiffré », qui la demande. */
function Personne({ nom, matricule }: { nom: string; matricule: string }): JSX.Element {
  if (nom === CHIFFRE) return <Chiffre />;
  return (
    <>
      {nom}
      {matricule !== nom && matricule !== CHIFFRE && <div className={clsx(styles.discret, styles.mono)}>{matricule}</div>}
    </>
  );
}

function EtatMachine({ etat }: { etat: Filtre }): JSX.Element {
  const libelle = { "en-cours": "En cours", "attente-code": "Sans code", soumis: "Soumis", exclues: "Exclue du mode évaluation", toutes: "" }[etat];
  return <span className={clsx(styles.etat, styles[`etat_${etat.replace("-", "_")}`])}>{libelle}</span>;
}
