/**
 * Onglet « Séance en classe » (maquettes 1, 2, 4 et 5) : lancer une évaluation (le code est généré), projeter le
 * code, suivre les machines connectées et les soumissions, faire quitter une machine, clôturer, puis fermer la séance.
 * Visible seulement en classe (localhost ou adresse IP) : sur le site public, un message explique pourquoi.
 */
import BandeauIdentites from "../Identites/BandeauIdentites";
import { identiteDe, useVersionIdentites } from "../Identites/magasin";
import React, { useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { chiffrementDisponible } from "./chiffrement";
import type { PropsOnglet } from "./PageEnseignant";
import { adresseInconnue } from "./seances";
import { INACTIVE_APRES } from "./suivi";
import { CATEGORIES, NATURES, matriculeDe, totalPoints, type ContenuEvaluation, type Machine, type Session, type Soumission } from "./types";
import styles from "./Evaluations.module.css";

const heure = (ms: number) => new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit" }).format(new Date(ms));
/** « 1 trace », « 2 traces » (0 et 1 au singulier, comme en français). */
const nombre = (n: number, singulier: string, pluriel = `${singulier}s`) => `${n} ${n >= 2 ? pluriel : singulier}`;

export function EtiquetteNature({ nature }: { nature: ContenuEvaluation["nature"] }): JSX.Element {
  return <span className={nature === "sommative" ? styles.etiquetteSommatif : styles.etiquetteFormatif}>{NATURES[nature]}</span>;
}

export default function OngletSeance(props: PropsOnglet & { enClasse: boolean; hote: string }): JSX.Element {
  const { services, identifiant, enClasse, hote } = props;
  const [sessions, setSessions] = useState<Session[] | undefined>(undefined);
  useEffect(() => (enClasse ? services.ecouterSessions(setSessions, () => setSessions([])) : undefined), [services, enClasse]);

  if (!enClasse) {
    return (
      <section className={clsx(styles.carte, styles.carteAttention)} aria-labelledby="indispo-titre">
        <h2 id="indispo-titre">Le mode évaluation ne peut pas être activé à partir de ce domaine</h2>
        <p>
          Tu consultes le site public : <code>{hote}</code>. Le mode évaluation ne s'active qu'en classe, depuis le serveur du local.
        </p>
        <p>
          <strong>Pour lancer une évaluation</strong>, ouvre le site depuis le serveur du local, en HTTPS sur le port 3443 (par exemple{" "}
          <code>https://10.0.12.5:3443</code>), puis reviens dans cet onglet.
        </p>
        <p className={styles.discret}>Tu peux quand même préparer le contenu dans l'Éditeur et consulter les Résultats d'ici.</p>
      </section>
    );
  }
  if (sessions === undefined) return <p>Chargement…</p>;
  const session = sessions.find((s) => s.par === identifiant);
  if (session) return <SeanceEnCours {...props} session={session} />;
  return <Lancement {...props} autres={sessions} />;
}

/** « groupe 1010 », « groupes 1010 et 1020 » ou « rattrapage ». */
const libelleGroupes = (g: string[]) => (g.length ? `groupe${g.length > 1 ? "s" : ""} ${new Intl.ListFormat("fr-CA").format(g)}` : "rattrapage");

function Lancement({ services, identifiant, groupes: mesGroupes, admin, hote, cle, regenererCle, autres }: PropsOnglet & { hote: string; autres: Session[] }): JSX.Element {
  // Un seul groupe : déjà choisi. Sinon, un choix est demandé (jamais tous les groupes par oubli).
  const [groupesVises, setGroupesVises] = useState<string[]>(mesGroupes.length === 1 ? mesGroupes : []);
  const [rattrapage, setRattrapage] = useState(false);
  const [aFermer, setAFermer] = useState<Session | null>(null);
  const visee = rattrapage || groupesVises.length > 0;
  const [liste, setListe] = useState<{ id: string; contenu: ContenuEvaluation }[] | null>(null);
  const [comptes, setComptes] = useState<Map<string, number>>(new Map());
  const [choix, setChoix] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    void services
      .listerContenus()
      .then(async (l) => {
        const ordre = { controle: 0, intra: 1, final: 2 } as const;
        l.sort((a, b) => ordre[a.contenu.categorie] - ordre[b.contenu.categorie] || a.id.localeCompare(b.id, "fr", { numeric: true }));
        setListe(l);
        setComptes(await services.compterSoumissions(identifiant, l.map((x) => x.id)));
      })
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, [services, identifiant]);

  const choisie = liste?.find((x) => x.id === choix);
  const lancer = async () => {
    if (!choix || !visee) return;
    setEnCours(true);
    setErreur(null);
    try {
      await services.lancerSeance(identifiant, choix, rattrapage ? [] : groupesVises, hote);
    } catch (e) {
      setErreur(services.estRefus(e) ? "Lancement refusé : tu as peut-être déjà une séance en cours, ou un groupe choisi n'est plus dans ta liste." : e instanceof Error ? e.message : String(e));
      setEnCours(false);
    }
  };

  const groupes: [string, (c: ContenuEvaluation) => boolean][] = [
    ["Contrôles notés", (c) => c.categorie === "controle"],
    ["Intra et final · partie sans PyCharm", (c) => c.categorie !== "controle"],
  ];

  return (
    <div className={styles.deuxColonnesLarge}>
      <section className={styles.carte} aria-labelledby="choix-titre">
        <h2 id="choix-titre">Choisis l'évaluation à lancer</h2>
        <p className={styles.discret}>Un code de connexion sera généré. Les machines des groupes choisis passeront en mode évaluation.</p>
        {liste === null && !erreur && <p>Chargement…</p>}
        {liste?.length === 0 && <p>Aucune évaluation pour l'instant : importe-les dans l'onglet Éditeur.</p>}
        {liste &&
          groupes.map(([titre, filtre]) => {
            const items = liste.filter((x) => filtre(x.contenu));
            if (!items.length) return null;
            return (
              <fieldset key={titre} className={styles.groupeChoix}>
                <legend className={styles.surtitre}>{titre}</legend>
                {items.map(({ id, contenu }) => {
                  const n = comptes.get(id) ?? 0;
                  const types = ["question", "trace", "code"].map((t) => contenu.elements.filter((e) => e.type === t).length);
                  return (
                    <label key={id} className={clsx(styles.optionEval, choix === id && styles.optionEvalChoisie)}>
                      <input type="radio" name="evaluation" checked={choix === id} onChange={() => setChoix(id)} />
                      <span>
                        <strong>{contenu.titre}</strong> <EtiquetteNature nature={contenu.nature} />
                        <br />
                        <span className={styles.discret}>
                          {nombre(contenu.elements.length, "élément")} · {nombre(types[0], "question")}, {nombre(types[1], "trace")}, {nombre(types[2], "code", "codes")} à écrire · {nombre(totalPoints(contenu.elements), "point")}
                          {contenu.dureeMin ? ` · durée prévue ${contenu.dureeMin} min` : ""}
                        </span>
                      </span>
                      <span className={n ? styles.rattrapage : styles.discret}>{n ? `${n} soumis · rattrapage` : "Jamais lancée"}</span>
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
        <fieldset className={styles.groupeChoix}>
          <legend className={styles.surtitre}>Pour qui ?</legend>
          <div className={styles.pastilles}>
            {[...mesGroupes].sort().map((g) => {
              const actif = !rattrapage && groupesVises.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={actif}
                  className={clsx(styles.pastille, actif && styles.pastilleActive)}
                  onClick={() => {
                    setRattrapage(false);
                    setGroupesVises((v) => (actif ? v.filter((x) => x !== g) : [...(rattrapage ? [] : v), g].sort()));
                  }}
                >
                  Groupe {g}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={rattrapage}
              className={clsx(styles.pastille, rattrapage && styles.pastilleActive)}
              onClick={() => {
                setRattrapage(!rattrapage);
                setGroupesVises([]);
              }}
            >
              Rattrapage
            </button>
          </div>
          <p className={styles.discret}>
            {rattrapage
              ? "Aucun groupe n'est dérangé : l'étudiant·e ouvre l'adresse affichée au lancement et tape le code."
              : "Les étudiant·es des autres groupes ne sont pas dérangé·es. Une personne d'un autre groupe peut quand même entrer avec le code."}
          </p>
        </fieldset>
        {erreur && (
          <p className={styles.erreurBloc} role="alert">
            {erreur}
          </p>
        )}
        <div className={styles.piedCarte}>
          <span className={styles.discret}>Pas de minuterie : c'est toi qui clôtures, une fois la durée prévue écoulée.</span>
          <button type="button" className="button button--primary" disabled={!choix || !visee || enCours} onClick={() => void lancer()}>
            {enCours ? "Lancement…" : !choisie ? "Choisis une évaluation" : !visee ? "Choisis un groupe" : `Lancer « ${choisie.contenu.titre} » · ${libelleGroupes(rattrapage ? [] : groupesVises)}`}
          </button>
        </div>
      </section>
      <div className={styles.pile}>
        <section className={clsx(styles.carte, styles.carteAccent)}>
          <h2>Comment se déroule la séance</h2>
          <ol className={styles.listeEtapes}>
            <li>Tu lances : un code à 5 caractères s'affiche, à projeter au tableau.</li>
            <li>Les machines du local tombent sur l'évaluation. L'étudiant·e se connecte avec GitHub et tape le code.</li>
            <li>Tu suis les machines connectées et les soumissions en direct.</li>
            <li>Tu clôtures : ce qui a été saisi est soumis et tout le monde revient au cours.</li>
          </ol>
        </section>
        <section className={styles.carte}>
          <h2>Ta clé de chiffrement</h2>
          <p>✓ Clé publique publiée le {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(new Date(cle.creeLe))}</p>
          <p className={styles.discret}>
            Empreinte <code>{cle.empreinte}</code>
          </p>
          <p className={styles.discret}>Garde la clé privée dans ton gestionnaire de secrets : elle sert à lire les résultats.</p>
          <button type="button" className="button button--sm button--outline button--danger" onClick={regenererCle}>
            Régénérer la clé…
          </button>
        </section>
        <section className={styles.carte}>
          <h2>Vérifications</h2>
          <p>{chiffrementDisponible() ? "✓ Connexion sécurisée : chiffrement disponible" : "✗ Chiffrement indisponible : ouvre le site en HTTPS"}</p>
          {adresseInconnue(hote) ? (
            <p className={styles.texteAttention}>
              ⚠ Tu es sur <code>{hote}</code> : ouvre plutôt le site par son adresse IP avant de lancer, sinon les postes n'auront pas la bonne adresse et
              les machines d'un autre local pourraient être redirigées.
            </p>
          ) : (
            <p>✓ Adresse du local détectée ({hote})</p>
          )}
          <p>✓ Tu n'as aucune séance en cours</p>
        </section>
        {autres.length > 0 && (
          <section className={styles.carte}>
            <h2>Séances de tes collègues</h2>
            <p className={styles.discret}>Elles ne t'empêchent pas de lancer la tienne.</p>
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
          </section>
        )}
      </div>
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
    </div>
  );
}

type Filtre = "toutes" | "en-cours" | "attente-code" | "soumis" | "exclues";

function SeanceEnCours({ services, identifiant, session }: PropsOnglet & { session: Session }): JSX.Element {
  const [code, setCode] = useState<string | null>(null);
  // Rattrapage : aucun groupe n'est redirigé, l'adresse mène donc directement à la page d'évaluation.
  const pageEval = useBaseUrl("/evaluation");
  const adresse = window.location.origin + (session.groupes.length ? "" : pageEval);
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
  const visibles = machines
    .filter((m) => filtre === "toutes" || etatDe(m) === filtre)
    .sort((a, b) => matriculeDe(a.identifiant).localeCompare(matriculeDe(b.identifiant)));
  const nomDe = (c: string) => {
    const i = identiteDe(c) ?? identites.get(c);
    return i?.nom ? `${i.nom}, ${i.prenom ?? ""}` : "—";
  };
  const enCours = compte("en-cours");
  const enAttente = compte("attente-code");
  const enCloture = session.statut === "cloture";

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
      <BandeauIdentites />
      <div className={clsx(styles.bandeauSeance, enCloture && styles.bandeauCloture)} role="status">
        <span className={styles.pointActif} aria-hidden />
        {enCloture
          ? `Clôture en cours · ${contenu?.titre ?? session.evaluation} · ${enCours ? `${enCours} machine${enCours > 1 ? "s" : ""} encore en train de soumettre` : "toutes les saisies sont reçues"}`
          : `Mode évaluation actif · ${contenu?.titre ?? session.evaluation} · ${libelleGroupes(session.groupes)} · lancé à ${heure(session.lanceLe)}`}
      </div>
      <div className={styles.entete}>
        <h2 className={styles.titreSection}>{enCloture ? "Clôture de la séance" : "Séance en cours"}</h2>
        {enCloture ? (
          <button type="button" className="button button--primary" onClick={() => void action(() => services.terminerSeance(session))}>
            Terminer la séance{enCours ? ` (${enCours} sans réponse reçue)` : ""}
          </button>
        ) : (
          <button type="button" className={clsx("button", styles.boutonDanger)} onClick={() => setCloture(true)}>
            Clôturer l'évaluation…
          </button>
        )}
      </div>
      {erreur && (
        <p className={styles.erreurBloc} role="alert">
          {erreur}
        </p>
      )}
      <div className={styles.deuxColonnesLarge}>
        <section className={clsx(styles.carte, styles.carteCode)} aria-labelledby="code-titre">
          <h3 id="code-titre" className={styles.surtitre}>
            Code de connexion
          </h3>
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
        <div className={styles.grilleStats}>
          <Stat valeur={soumissions.length} titre="Soumis" detail="Soumission enregistrée" ton="vert" />
          <Stat valeur={enCours} titre="En cours" detail="Code accepté, réponses en cours" ton="bleu" />
          <Stat valeur={compte("attente-code")} titre="En attente du code" detail="Connectées, code non saisi" ton="jaune" />
          <Stat valeur={machines.length} titre="Machines" detail="Connectées depuis le lancement" />
        </div>
      </div>
      <section className={styles.carte} aria-labelledby="machines-titre">
        <div className={styles.entete}>
          <h3 id="machines-titre">Machines connectées</h3>
          <div className={styles.pastilles} role="group" aria-label="Filtrer par état">
            {(
              [
                ["toutes", `Toutes (${machines.length})`],
                ["en-cours", `En cours (${enCours})`],
                ["attente-code", `En attente (${compte("attente-code")})`],
                ["soumis", `Soumis (${compte("soumis")})`],
                ["exclues", `Exclues (${compte("exclues")})`],
              ] as const
            ).map(([f, libelle]) => (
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
                <th>N° étudiant</th>
                <th>Nom, prénom</th>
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
                    <td className={styles.mono}>{matriculeDe(m.identifiant)}</td>
                    <td>{nomDe(m.identifiant)}</td>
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
                  <td colSpan={7} className={styles.discret}>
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
              Machine de <strong>{nomDe(aQuitter.identifiant)}</strong> ({matriculeDe(aQuitter.identifiant)}). Elle revient au cours et{" "}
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

function Stat({ valeur, titre, detail, ton }: { valeur: number; titre: string; detail: string; ton?: "vert" | "bleu" | "jaune" }): JSX.Element {
  return (
    <div className={clsx(styles.stat, ton && styles[`stat_${ton}`])}>
      <div className={styles.statValeur}>{valeur}</div>
      <div className={styles.statTitre}>{titre}</div>
      <div className={styles.discret}>{detail}</div>
    </div>
  );
}

function EtatMachine({ etat }: { etat: Filtre }): JSX.Element {
  const libelle = { "en-cours": "En cours", "attente-code": "En attente du code", soumis: "Soumis", exclues: "Exclue du mode évaluation", toutes: "" }[etat];
  return <span className={clsx(styles.etat, styles[`etat_${etat.replace("-", "_")}`])}>{libelle}</span>;
}
