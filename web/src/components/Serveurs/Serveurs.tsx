import React, { Fragment, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import { signalerErreur } from "../Erreurs/signalerErreur";
import commun from "../Enseignant/Enseignant.module.css";
import ex from "../Exercices/Exercices.module.css";
import { ilYA } from "../Validation/validation";
import { enLigne, parMachine, resumeMachine, versionsDifferentes, type EtatInstance, type Ligne, type MachineServeur } from "./etat";
import { useServeurs, type EtatServeurs } from "./useServeurs";
import styles from "./Serveurs.module.css";
import { premierDuMois } from "../../utils/premierDuMois";

const LIBELLES: Record<EtatInstance, { nom: string; aide: string }> = {
  corrige: { nom: "Corrige", aide: "Un exercice était en correction au dernier signe." },
  attente: { nom: "En attente de travail", aide: "Prête à corriger la prochaine remise." },
  "sans-ia": { nom: "En ligne, sans IA", aide: "Avec consentement, les remises restent « En correction » jusqu'au retour de l'IA." },
  muette: { nom: "Ne répond pas", aide: "Aucune réponse après 15 secondes : panne, machine éteinte ou réseau coupé." },
  arretee: { nom: "Arrêtée normalement", aide: "Quelqu'un a arrêté le correcteur." },
  verification: { nom: "Vérification…", aide: "" },
};

const DESSINS: Record<EtatInstance, ReactNode> = {
  corrige: (
    <>
      <circle cx="8" cy="8" r="7" fill="var(--ex-correction)" />
      <path d="M6.3 4.800l5 3.200-5 3.200z" fill="var(--ex-fond)" />
    </>
  ),
  attente: (
    <>
      <circle cx="8" cy="8" r="7" fill="var(--ex-parfait)" />
      <path d="M4.500 8.300l2.300 2.300 4.700-4.900" stroke="var(--ex-fond)" />
    </>
  ),
  "sans-ia": (
    <>
      <path d="M8 1.500l7 12.500H1z" fill="var(--ex-revoir-icone)" />
      <path d="M8 6v4M8 11.600v.4" stroke="#1b1b1d" />
    </>
  ),
  muette: (
    <>
      <rect x="1.500" y="1.500" width="13" height="13" rx="3" fill="var(--ex-erreur)" />
      <path d="M5.200 5.200l5.600 5.600M10.800 5.200l-5.600 5.600" stroke="var(--ex-fond)" />
    </>
  ),
  arretee: (
    <>
      <circle cx="8" cy="8" r="6.500" stroke="var(--ex-neutre)" />
      <path d="M5.500 8h5" stroke="var(--ex-neutre)" />
    </>
  ),
  verification: <circle cx="8" cy="8" r="6.500" stroke="var(--ex-neutre)" strokeDasharray="3 2.500" />,
};

export const Pictogramme = ({ etat, taille = 16 }: { etat: EtatInstance; taille?: number }): JSX.Element => (
  <svg className={styles.picto} width={taille} height={taille} viewBox="0 0 16 16" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {DESSINS[etat]}
  </svg>
);

const heure = new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });
const complet = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });
const quand = (ms: number): string => (ms ? premierDuMois(complet.format(new Date(ms))) : "—");
const depuis = (ms: number): string => (!ms ? "—" : Date.now() - ms < 60_000 ? "À l'instant" : `Il y a ${ilYA(ms, Date.now())}`);

/** Écran 28 : Administration → « Serveurs de correction ». */
export default function Serveurs(): JSX.Element {
  return <VueServeurs {...useServeurs()} />;
}

export function VueServeurs({ lignes, verification, verifieLe, erreur, verifier, retirer, reessayer }: EtatServeurs): JSX.Element {
  const actives = lignes?.filter((l) => enLigne(l.etat)) ?? [];
  const machinesActives = new Set(actives.map((l) => l.machine)).size;
  const sansIa = actives.filter((l) => l.etat === "sans-ia").length;
  const muettes = lignes?.filter((l) => l.etat === "muette").length ?? 0;
  const versions = lignes && versionsDifferentes(lignes);
  return (
    <div className={ex.carte}>
      <div className={commun.entete}>
        <div>
          <h1>Serveurs de correction</h1>
          <p className={commun.note}>Les instances du correcteur, machine par machine. Une machine peut en exécuter plusieurs.</p>
        </div>
        <span className={commun.actionsEntete}>
          <span className={styles.discret} role="status">
            {verification ? "Vérification en cours…" : verifieLe ? `Vérifié à ${heure.format(new Date(verifieLe))}` : ""}
          </span>
          <button type="button" className="button button--primary" disabled={verification || !lignes} onClick={verifier}>
            Vérifier maintenant
          </button>
        </span>
      </div>

      {erreur && (
        <p role="alert">
          {erreur}{" "}
          <button type="button" className="button button--sm button--secondary" onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}

      {!lignes ? (
        !erreur && <p aria-live="polite">Chargement…</p>
      ) : lignes.length === 0 ? (
        <section className={styles.carte}>
          <p className={styles.vide}>
            <strong>Aucun serveur connu.</strong> Une instance apparaît ici dès qu'elle démarre avec la dernière version du correcteur.
          </p>
        </section>
      ) : (
        <>
          <div className={styles.comptes}>
            <Compte etat="attente" n={actives.length} texte={`instance${actives.length > 1 ? "s" : ""} en ligne, sur ${machinesActives} machine${machinesActives > 1 ? "s" : ""}`} />
            <Compte etat="sans-ia" n={sansIa} texte="parmi elles, sans IA" />
            <Compte etat="muette" n={muettes} texte={muettes > 1 ? "instances qui ne répondent pas" : "instance qui ne répond pas"} />
          </div>
          {versions && (
            <p className={styles.avertissement}>
              {versions.machines.length ? (
                <>
                  <strong>{versions.machines.length > 1 ? `Ces machines n'ont pas la même version que les autres : ${versions.machines.join(", ")}.` : `${versions.machines[0]} n'a pas la même version que les autres.`}</strong> Vérifie
                  laquelle est à jour, puis redémarre les instances à mettre à jour.
                </>
              ) : (
                <>
                  <strong>Les instances en ligne n'ont pas toutes la même version.</strong> Mets à jour celles qui sont en retard, puis redémarre-les.
                </>
              )}
            </p>
          )}
          {parMachine(lignes).map((m) => (
            <Machine key={m.nom} machine={m} majorite={versions ? versions.majorite : undefined} retirer={retirer} />
          ))}
        </>
      )}
      <Legende />
    </div>
  );
}

const Compte = ({ etat, n, texte }: { etat: EtatInstance; n: number; texte: string }): JSX.Element => (
  <div className={styles.compte}>
    <Pictogramme etat={n ? etat : "arretee"} taille={26} />
    <div>
      <strong>{n}</strong>
      <span>{texte}</span>
    </div>
  </div>
);

/** `majorite` : version la plus courante, null sans majorité; undefined si toutes les versions sont pareilles. */
function Machine({ machine, majorite, retirer }: { machine: MachineServeur; majorite?: string | null; retirer: (ids: string[]) => Promise<void> }): JSX.Element {
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [probleme, setProbleme] = useState<string | null>(null);
  const { nom, instances } = machine;
  const retirable = instances.every((i) => i.etat === "muette" || i.etat === "arretee");

  async function retirerMachine() {
    setEnvoi(true);
    setProbleme(null);
    try {
      await retirer(instances.map((i) => i.id));
    } catch (e) {
      setProbleme(signalerErreur("serveurs.retirer", e, { annonce: false }));
      setEnvoi(false);
    }
  }

  return (
    <section className={styles.carte} aria-label={nom}>
      <div className={styles.enteteMachine}>
        <h2>{nom}</h2>
        <span className={styles.discret}>{resumeMachine(machine)}</span>
        {retirable && (
          <button type="button" className={clsx("button button--sm button--secondary", styles.droite)} disabled={envoi} onClick={() => void retirerMachine()}>
            Retirer de la liste
          </button>
        )}
      </div>
      {probleme && (
        <p role="alert" className={styles.vide}>
          {probleme}
        </p>
      )}
      <div className={clsx(commun.tableau, styles.tableau)}>
        <table>
          <thead>
            <tr>
              <th scope="col">Instance</th>
              <th scope="col">État</th>
              <th scope="col">Dernier signe</th>
              <th scope="col">IA</th>
              <th scope="col">Corrections</th>
              <th scope="col">Version</th>
              <th scope="col">
                <span className="sr-only">Détail</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {instances.map((i) => (
              <Fragment key={i.id}>
                <tr>
                  <th scope="row">N° {i.numero}</th>
                  <td>
                    <span className={styles.etat}>
                      <Pictogramme etat={i.etat} />
                      <span>
                        {LIBELLES[i.etat].nom} {i.etat === "corrige" && <code>{i.enCours.join(", ")}</code>}
                      </span>
                    </span>
                  </td>
                  <td title={quand(i.vuLe)}>{depuis(i.vuLe)}</td>
                  <td>
                    {enLigne(i.etat) && i.ia !== null ? (
                      <span className={styles.ia}>
                        <Pictogramme etat={i.ia ? "attente" : "muette"} taille={14} />
                        {i.ia ? "Répond" : "Injoignable"}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{i.corrections}</td>
                  <td>
                    <code className={clsx(enLigne(i.etat) && majorite !== undefined && i.version !== majorite && styles.versionAutre)}>{i.version}</code>
                  </td>
                  <td>
                    <button type="button" className={styles.lien} aria-expanded={ouverte === i.id} aria-label={`Détail de l'instance ${i.numero} de ${nom}`} onClick={() => setOuverte(ouverte === i.id ? null : i.id)}>
                      {ouverte === i.id ? "Fermer" : "Détail"}
                    </button>
                  </td>
                </tr>
                {ouverte === i.id && (
                  <tr>
                    <td colSpan={7} className={styles.celluleDetail}>
                      <Detail instance={i} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const Detail = ({ instance: i }: { instance: Ligne }): JSX.Element => (
  <dl className={styles.detail}>
    <div>
      <dt>Démarrée</dt>
      <dd>{quand(i.demarreLe)}</dd>
    </div>
    <div>
      <dt>Dernière correction</dt>
      <dd>
        {i.derniereCorrection ? (
          <>
            <code>{i.derniereCorrection.exercice}</code>, {quand(i.derniereCorrection.le)}
          </>
        ) : (
          "Aucune depuis le démarrage"
        )}
      </dd>
    </div>
    <div>
      <dt>Remises traitées à la fois</dt>
      <dd>{i.paralleles}</dd>
    </div>
    <div className={styles.pleine}>
      <dt>Dernière erreur{i.derniereErreur && `, ${quand(i.derniereErreur.le)}`}</dt>
      <dd>{i.derniereErreur ? i.derniereErreur.message : "Aucune depuis le démarrage"}</dd>
    </div>
  </dl>
);

const Legende = (): JSX.Element => (
  <section className={clsx(styles.carte, styles.legende)} aria-labelledby="h-etats-serveurs">
    <h2 id="h-etats-serveurs">Comprendre les états</h2>
    <ul>
      {(["corrige", "attente", "sans-ia", "muette", "arretee"] as const).map((e) => (
        <li key={e}>
          <Pictogramme etat={e} />
          <strong>{LIBELLES[e].nom}</strong>
          <span>{LIBELLES[e].aide}</span>
        </li>
      ))}
    </ul>
    <p className={styles.discret}>
      Les instances se signalent à l'ouverture de cette page, au clic sur « Vérifier maintenant » et toutes les 30 minutes. Le nombre de corrections et les autres détails datent
      du dernier signe et repartent à zéro au démarrage de l'instance.
    </p>
  </section>
);
