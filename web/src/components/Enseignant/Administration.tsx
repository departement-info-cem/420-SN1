import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect, useLocation } from "@docusaurus/router";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import type { Enseignant, FicheGroupe } from "../Compte/services";
import { COURRIEL_CEGEP, dateVersMs, echeanceDestruction, estEchu, initiale, msVersDate, NUMERO_GROUPE, tousLesGroupes } from "./admin";
import { nomPropre } from "./etudiants";
import styles from "./Enseignant.module.css";
import { signalerErreur } from "../Erreurs/signalerErreur";

/**
 * Écrans 18 (enseignants et leurs groupes) et 19 (groupes, loi 25) : /mon-espace/administration?onglet=…
 * Administrateurs seulement (autorisation admin: true; firestore.rules le vérifie aussi pour chaque écriture).
 * Lectures : les enseignants (quelques documents), les fiches des groupes, et un COMPTE d'étudiants par groupe
 * (agrégation : une lecture par groupe, sans lire les documents des étudiants).
 */
export default function Administration(): JSX.Element {
  const { statut, role, admin, identifiant, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <p className={styles.page}>L'administration n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !identifiant) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant" || !admin) return <p className={styles.page}>Cette page est réservée aux administrateurs.</p>;
  return <Console moi={identifiant} />;
}

type Donnees = { enseignants: Enseignant[]; fiches: FicheGroupe[]; nbEtudiants: Record<string, number> };

function Console({ moi }: { moi: string }): JSX.Element {
  const { search } = useLocation();
  const demande = new URLSearchParams(search).get("onglet");
  const onglet = demande === "groupes" || demande === "erreurs" ? demande : "enseignants";
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const s = await chargerServices();
      const [enseignants, fiches] = await Promise.all([s.lireEnseignants(), s.lireGroupes()]);
      const groupes = tousLesGroupes(fiches, enseignants);
      const comptes = await Promise.all(groupes.map(async (g) => [g, await s.compterEtudiants(g)] as const));
      setDonnees({ enseignants, fiches, nbEtudiants: Object.fromEntries(comptes) });
    } catch (e) {
      console.error(e);
      setErreur("Les données de l'administration n'ont pas pu être lues.");
    }
  }, []);
  useEffect(() => void charger(), [charger]);
  useEffect(() => {
    if (!annonce) return;
    const t = window.setTimeout(() => setAnnonce(null), 5000);
    return () => window.clearTimeout(t);
  }, [annonce]);

  const maintenant = Date.now();
  const echus = donnees?.fiches.filter((f) => estEchu(f.finSession, maintenant)) ?? [];

  return (
    <div className={styles.page}>
      <nav className={styles.onglets} aria-label="Administration">
        <Link to="/mon-espace" className={styles.retour}>
          ← Mon espace
        </Link>
        <span className={styles.ongletTitre}>Administration</span>
        <Link to="/mon-espace/administration" className={clsx(styles.onglet, onglet === "enseignants" && styles.ongletActif)} aria-current={onglet === "enseignants" ? "page" : undefined}>
          Enseignants
        </Link>
        <Link
          to="/mon-espace/administration?onglet=groupes"
          className={clsx(styles.onglet, onglet === "groupes" && styles.ongletActif)}
          aria-current={onglet === "groupes" ? "page" : undefined}
        >
          Groupes
          {echus.length > 0 && (
            <span className={styles.compteurEchus} title={`${echus.length} groupe(s) à supprimer (loi 25)`}>
              {echus.length}
            </span>
          )}
        </Link>
        <Link
          to="/mon-espace/administration?onglet=erreurs"
          className={clsx(styles.onglet, onglet === "erreurs" && styles.ongletActif)}
          aria-current={onglet === "erreurs" ? "page" : undefined}
        >
          Erreurs récentes
        </Link>
        <span className={styles.espace} />
        <span className={styles.note}>🔒 Réservée aux administrateurs</span>
      </nav>

      {onglet === "erreurs" ? (
        <ErreursRecentes />
      ) : erreur ? (
        <p role="alert">
          {erreur}{" "}
          <button type="button" className="button button--sm button--secondary" onClick={() => void charger()}>
            Réessayer
          </button>
        </p>
      ) : !donnees ? (
        <p aria-live="polite">Chargement…</p>
      ) : onglet === "enseignants" ? (
        <Enseignants donnees={donnees} moi={moi} recharger={charger} annoncer={setAnnonce} />
      ) : (
        <Groupes donnees={donnees} echus={echus} recharger={charger} annoncer={setAnnonce} />
      )}

      <div className={clsx(styles.annonce, annonce && styles.annonceVisible)} role="status" aria-live="polite">
        {annonce}
      </div>
    </div>
  );
}

/** Panneau de droite (même présentation que l'écran 10). */
function Panneau({ titre, fermer, children }: { titre: string; fermer: () => void; children: React.ReactNode }): JSX.Element {
  const ref = useRef<HTMLHeadingElement>(null);
  const fermerRef = useRef(fermer);
  fermerRef.current = fermer;
  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermerRef.current();
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("keydown", touche);
      precedent?.focus?.();
    };
  }, []);
  return (
    <aside className={styles.lateral} role="dialog" aria-labelledby="titre-panneau-admin">
      <div className={styles.lateralEntete}>
        <h2 id="titre-panneau-admin" ref={ref} tabIndex={-1}>
          {titre}
        </h2>
        <button type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer le panneau">
          ×
        </button>
      </div>
      {children}
    </aside>
  );
}

// ── Écran 18 : enseignants ──

function Enseignants({ donnees, moi, recharger, annoncer }: { donnees: Donnees; moi: string; recharger: () => Promise<void>; annoncer: (t: string) => void }): JSX.Element {
  const [panneau, setPanneau] = useState<{ enseignant?: Enseignant } | null>(null);
  const groupes = useMemo(() => tousLesGroupes(donnees.fiches, donnees.enseignants), [donnees]);
  const liste = useMemo(
    () => [...donnees.enseignants].sort((a, b) => (a.nomComplet ?? a.identifiant).localeCompare(b.nomComplet ?? b.identifiant, "fr")),
    [donnees.enseignants],
  );
  return (
    <>
      <div className={styles.entete}>
        <div>
          <h1>Enseignants</h1>
          <p className={styles.note}>
            Les enseignants se connectent avec leur compte GitHub, auquel leur adresse du Cégep est ajoutée. Ils ne voient que les groupes qui leur
            sont assignés.
          </p>
        </div>
        <button type="button" className="button button--primary" onClick={() => setPanneau({})}>
          + Ajouter un enseignant
        </button>
      </div>
      <p className={styles.encadre}>
        Le courriel doit être une adresse du Cégep (<strong>prenom.nom@cegepmontpetit.ca</strong>). Un enseignant sans groupe n'a accès à aucune donnée
        d'étudiant.
      </p>
      <div className={styles.tableau}>
        <table>
          <caption className="sr-only">Enseignants et leurs groupes</caption>
          <thead>
            <tr>
              <th scope="col">Nom</th>
              <th scope="col">Courriel du Cégep</th>
              <th scope="col">Accès</th>
              <th scope="col">Groupes</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {liste.map((e) => (
              <tr key={e.identifiant} className={clsx(panneau?.enseignant?.identifiant === e.identifiant && styles.ligneChoisie)}>
                <th scope="row">
                  {e.nomComplet ?? <span className={styles.aCompleter}>à compléter</span>}
                  {e.identifiant === moi && <span className={styles.badgeVous}>Vous</span>}
                </th>
                <td className={styles.loginGithub}>{e.identifiant}</td>
                <td>
                  Enseignant{e.admin && <span className={styles.badgeAdmin}>Admin</span>}
                </td>
                <td>
                  {e.groupes.length ? (
                    <span className={styles.puces}>
                      {e.groupes.map((g) => (
                        <span key={g} className={styles.puce}>
                          {g}
                        </span>
                      ))}
                    </span>
                  ) : e.admin ? (
                    <span className={styles.note}>Aucun groupe : pas d'accès aux données des étudiants</span>
                  ) : (
                    <span className={styles.aucunGroupe}>⚠ Aucun groupe</span>
                  )}
                </td>
                <td className={styles.actionsLigne}>
                  <button type="button" className="button button--sm button--secondary" onClick={() => setPanneau({ enseignant: e })}>
                    Modifier
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {panneau && (
        <PanneauEnseignant
          enseignant={panneau.enseignant}
          moi={moi}
          groupes={groupes}
          existants={new Set(donnees.enseignants.map((e) => e.identifiant))}
          fermer={() => setPanneau(null)}
          termine={async (t) => {
            setPanneau(null);
            annoncer(t);
            await recharger();
          }}
        />
      )}
    </>
  );
}

function PanneauEnseignant({
  enseignant,
  moi,
  groupes,
  existants,
  fermer,
  termine,
}: {
  enseignant?: Enseignant;
  moi: string;
  groupes: string[];
  existants: ReadonlySet<string>;
  fermer: () => void;
  termine: (texte: string) => Promise<void>;
}): JSX.Element {
  const modification = !!enseignant;
  const soiMeme = enseignant?.identifiant === moi;
  const [nomComplet, setNomComplet] = useState(enseignant?.nomComplet ?? "");
  const [identifiant, setCourriel] = useState(enseignant?.identifiant ?? "");
  const [estAdmin, setEstAdmin] = useState(enseignant?.admin ?? false);
  const [choisis, setChoisis] = useState<string[]>(enseignant?.groupes ?? []);
  const [erreurs, setErreurs] = useState<{ nom?: string; identifiant?: string }>({});
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [confirmer, setConfirmer] = useState(false);

  async function enregistrer() {
    const adresse = identifiant.trim().toLowerCase();
    const e: typeof erreurs = {};
    if (!nomPropre(nomComplet)) e.nom = "Lettres, espaces, apostrophes et traits d'union seulement (60 caractères au plus).";
    if (!modification && !COURRIEL_CEGEP.test(adresse)) e.identifiant = "Adresse du Cégep attendue (prenom.nom@cegepmontpetit.ca).";
    else if (!modification && existants.has(adresse)) e.identifiant = "Cet enseignant est déjà dans la liste.";
    setErreurs(e);
    if (Object.keys(e).length) return;
    setEnvoi(true);
    setMessage(null);
    const s = await chargerServices();
    try {
      if (!modification) {
        const ailleurs = await s.lireAutorisationDirecte(adresse);
        if (ailleurs) {
          setErreurs({ identifiant: ailleurs.role === "etudiant" ? `Cette adresse est celle d'un étudiant (groupe ${ailleurs.groupe}).` : "Cet enseignant est déjà dans la liste." });
          return;
        }
      }
      await s.enregistrerEnseignant(modification ? enseignant!.identifiant : adresse, { nomComplet: nomPropre(nomComplet)!, groupes: choisis, admin: soiMeme ? true : estAdmin });
      await termine(modification ? `${nomPropre(nomComplet)} : modifications enregistrées.` : `${nomPropre(nomComplet)} ajouté·e.`);
    } catch (erreur) {
      console.error(erreur);
      setMessage("L'enregistrement a été refusé. Réessaie.");
    } finally {
      setEnvoi(false);
    }
  }

  async function retirer() {
    if (!enseignant) return;
    setEnvoi(true);
    const s = await chargerServices();
    try {
      await s.retirerEnseignant(enseignant.identifiant);
      await termine(`${enseignant.nomComplet ?? enseignant.identifiant} retiré·e.`);
    } catch (erreur) {
      console.error(erreur);
      setMessage("Le retrait a été refusé. Réessaie.");
      setConfirmer(false);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Panneau titre={modification ? "Modifier l'enseignant" : "Ajouter un enseignant"} fermer={fermer}>
      <form
        className={styles.formulaire}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void enregistrer();
        }}
      >
        <label>
          <span>Nom complet</span>
          <input value={nomComplet} onChange={(e) => setNomComplet(e.target.value)} maxLength={60} autoComplete="off" aria-invalid={!!erreurs.nom || undefined} />
          {erreurs.nom && <small className={styles.erreur}>{erreurs.nom}</small>}
        </label>
        <label>
          <span>Courriel du Cégep{modification && " · non modifiable"}</span>
          {modification ? (
            <input value={enseignant!.identifiant} readOnly className={styles.verrouille} />
          ) : (
            <input value={identifiant} onChange={(e) => setCourriel(e.target.value)} placeholder="ex. prenom.nom@cegepmontpetit.ca" autoComplete="off" aria-invalid={!!erreurs.identifiant || undefined} />
          )}
          {erreurs.identifiant && <small className={styles.erreur}>{erreurs.identifiant}</small>}
          <small>
            {modification
              ? "Pour changer de courriel, retire l'enseignant puis ajoute-le de nouveau."
              : "L'enseignant ajoute cette adresse à son compte GitHub (Settings → Emails) pour se connecter."}
          </small>
        </label>
        <label className={styles.caseAdmin}>
          <input type="checkbox" checked={soiMeme ? true : estAdmin} disabled={soiMeme} onChange={(e) => setEstAdmin(e.target.checked)} />
          <span>
            <strong>Administrateur</strong>
            <small>
              Peut gérer les enseignants et les groupes. Un administrateur sans groupe n'a accès à aucune donnée d'étudiant.
              {soiMeme && " Tu ne peux pas te retirer ce rôle : il reste toujours au moins un administrateur."}
            </small>
          </span>
        </label>
        <fieldset className={styles.groupesCases}>
          <legend>Groupes assignés ({choisis.length})</legend>
          {groupes.length === 0 ? (
            <p className={styles.note}>Aucun groupe : crée-les dans l'onglet « Groupes ».</p>
          ) : (
            <div className={styles.grilleCases}>
              {groupes.map((g) => (
                <label key={g} className={clsx(styles.caseGroupe, choisis.includes(g) && styles.caseGroupeChoisie)}>
                  <input type="checkbox" checked={choisis.includes(g)} onChange={(e) => setChoisis(e.target.checked ? [...choisis, g] : choisis.filter((x) => x !== g))} />
                  {g}
                </label>
              ))}
            </div>
          )}
          <small className={styles.note}>Un groupe peut avoir plusieurs enseignants. Les groupes se créent et se suppriment dans l'onglet « Groupes ».</small>
        </fieldset>

        {modification && !soiMeme && (
          <div className={clsx(styles.zoneDanger, confirmer && styles.zoneDangerConfirmation)} role="group" aria-labelledby="titre-retrait-enseignant">
            <div className={styles.zoneDangerTexte}>
              <div id="titre-retrait-enseignant" className={styles.zoneDangerTitre}>
                Retirer cet enseignant
              </div>
              {confirmer ? (
                <div>
                  Retirer <strong>{enseignant?.nomComplet ?? enseignant?.identifiant}</strong>? Il perd l'accès à l'espace enseignant.
                </div>
              ) : (
                <div>Son accès à l'espace enseignant est retiré. Ses groupes et leurs étudiants ne sont pas supprimés : ils peuvent être réassignés.</div>
              )}
            </div>
            {confirmer ? (
              <div className={styles.zoneDangerBoutons}>
                <button type="button" className="button button--sm button--secondary" disabled={envoi} onClick={() => setConfirmer(false)}>
                  Annuler
                </button>
                <button type="button" className="button button--sm button--danger" disabled={envoi} onClick={() => void retirer()}>
                  {envoi ? "Retrait…" : "Retirer l'enseignant"}
                </button>
              </div>
            ) : (
              <button type="button" className="button button--sm button--outline button--danger" onClick={() => setConfirmer(true)}>
                Retirer…
              </button>
            )}
          </div>
        )}
        {message && (
          <p className={styles.erreur} role="alert">
            {message}
          </p>
        )}
        <div className={styles.barreBas}>
          <button type="submit" className="button button--primary" disabled={envoi}>
            {envoi ? "Enregistrement…" : modification ? "Enregistrer" : "Ajouter"}
          </button>
          <button type="button" className="button button--secondary" onClick={fermer}>
            Annuler
          </button>
        </div>
      </form>
    </Panneau>
  );
}

// ── Erreurs récentes (journal erreursSite, voir ../Erreurs/signalerErreur.ts) ──

function ErreursRecentes(): JSX.Element {
  const [liste, setListe] = useState<Awaited<ReturnType<Awaited<ReturnType<typeof chargerServices>>["lireErreurs"]>> | null>(null);
  const [probleme, setProbleme] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(async () => {
    setProbleme(null);
    const s = await chargerServices();
    try {
      setListe(await s.lireErreurs(50));
    } catch (e) {
      setProbleme(signalerErreur("admin.erreurs-lire", e, { annonce: false }));
    }
  }, []);
  useEffect(() => void charger(), [charger]);

  async function toutEffacer() {
    if (!liste) return;
    setEnvoi(true);
    const s = await chargerServices();
    try {
      await s.supprimerErreurs(liste.map((e) => e.id));
      setConfirmer(false);
      await charger();
    } catch (e) {
      setProbleme(signalerErreur("admin.erreurs-effacer", e, { annonce: false }));
    } finally {
      setEnvoi(false);
    }
  }

  const quand = (ms: number) =>
    ms ? new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(ms)) : "—";
  return (
    <>
      <div className={styles.entete}>
        <div>
          <h1>Erreurs récentes</h1>
          <p className={styles.note}>
            Les erreurs rencontrées par les utilisateurs du site (une entrée par sorte d'erreur et par visite), les plus récentes d'abord. Aucune
            donnée personnelle : seulement le rôle, la page et le message technique.
          </p>
        </div>
        <span className={styles.actionsEntete}>
          <button type="button" className="button button--secondary" onClick={() => void charger()}>
            Actualiser
          </button>
          {liste && liste.length > 0 &&
            (confirmer ? (
              <>
                <button type="button" className="button button--secondary" disabled={envoi} onClick={() => setConfirmer(false)}>
                  Annuler
                </button>
                <button type="button" className="button button--danger" disabled={envoi} onClick={() => void toutEffacer()}>
                  {envoi ? "Suppression…" : `Effacer les ${liste.length} erreurs`}
                </button>
              </>
            ) : (
              <button type="button" className="button button--outline button--danger" onClick={() => setConfirmer(true)}>
                Effacer…
              </button>
            ))}
        </span>
      </div>
      {probleme ? (
        <p role="alert">
          Le journal n'a pas pu être lu. {probleme}{" "}
          <button type="button" className="button button--sm button--secondary" onClick={() => void charger()}>
            Réessayer
          </button>
        </p>
      ) : !liste ? (
        <p aria-live="polite">Chargement…</p>
      ) : liste.length === 0 ? (
        <p className={styles.note}>Aucune erreur enregistrée.</p>
      ) : (
        <div className={styles.tableau}>
          <table>
            <caption className="sr-only">Erreurs récentes du site</caption>
            <thead>
              <tr>
                <th scope="col">Quand</th>
                <th scope="col">Où</th>
                <th scope="col">Code</th>
                <th scope="col">Message technique</th>
                <th scope="col">Page</th>
                <th scope="col">Rôle</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((e) => (
                <tr key={e.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{quand(e.quand)}</td>
                  <th scope="row" className={styles.loginGithub}>
                    {e.contexte}
                  </th>
                  <td className={styles.loginGithub}>{e.code}</td>
                  <td>{e.message}</td>
                  <td className={styles.loginGithub}>{e.page}</td>
                  <td>{e.role === "enseignant" ? "Enseignant" : "Étudiant"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ── Écran 19 : groupes ──

function dateFr(ms: number): string {
  if (!ms) return "—";
  return new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(new Date(ms));
}

function Groupes({
  donnees,
  echus,
  recharger,
  annoncer,
}: {
  donnees: Donnees;
  echus: FicheGroupe[];
  recharger: () => Promise<void>;
  annoncer: (t: string) => void;
}): JSX.Element {
  const [panneau, setPanneau] = useState<{ fiche?: FicheGroupe; numero?: string } | null>(null);
  const [suppression, setSuppression] = useState<string[] | null>(null);
  const maintenant = Date.now();
  const fiches = new Map(donnees.fiches.map((f) => [f.numero, f]));
  const groupes = tousLesGroupes(donnees.fiches, donnees.enseignants);
  const enseignantsDe = (g: string) => donnees.enseignants.filter((e) => e.groupes.includes(g));
  const sessionsEchues = [...new Set(echus.map((f) => f.session))].join(", ");
  return (
    <>
      <div className={styles.entete}>
        <div>
          <h1>Groupes</h1>
          <p className={styles.note}>
            Un groupe est un nombre à 4 chiffres. Les données d'un groupe (étudiants, avancement, remarques, consentements) sont détruites un mois après
            la fin de la session.
          </p>
        </div>
        <button type="button" className="button button--primary" onClick={() => setPanneau({})}>
          + Ajouter un groupe
        </button>
      </div>

      {echus.length > 0 && (
        <div className={styles.bandeauEchus} role="alert">
          <span>
            <strong>
              {echus.length} groupe{echus.length > 1 ? "s" : ""} ({sessionsEchues}) {echus.length > 1 ? "ont" : "a"} dépassé l'échéance de destruction.
            </strong>{" "}
            Un mois après la fin de la session, leurs données doivent être supprimées (loi 25).
          </span>
          <button type="button" className="button button--sm button--outline button--danger" onClick={() => setSuppression(echus.map((f) => f.numero))}>
            Supprimer les groupes échus…
          </button>
        </div>
      )}

      <div className={styles.tableau}>
        <table>
          <caption className="sr-only">Groupes, sessions et échéances de destruction</caption>
          <thead>
            <tr>
              <th scope="col">Groupe</th>
              <th scope="col">Session</th>
              <th scope="col">Enseignant</th>
              <th scope="col">Étudiants</th>
              <th scope="col">Fin de session</th>
              <th scope="col">Destruction prévue</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groupes.map((g) => {
              const f = fiches.get(g);
              const echu = !!f && estEchu(f.finSession, maintenant);
              const profs = enseignantsDe(g);
              return (
                <tr key={g} className={clsx(echu && styles.ligneErreur)}>
                  <th scope="row">{g}</th>
                  <td>{f?.session || <span className={styles.aCompleter}>à compléter</span>}</td>
                  <td>{profs.length ? profs.map((e) => initiale(e.nomComplet, e.identifiant)).join(", ") : <span className={styles.aucunGroupe}>⚠ Aucun</span>}</td>
                  <td className={styles.numero}>{donnees.nbEtudiants[g] ?? "…"}</td>
                  <td>{f ? dateFr(f.finSession) : "—"}</td>
                  <td>{echu ? <span className={styles.echu}>Échue : à supprimer</span> : f ? dateFr(echeanceDestruction(f.finSession)) : "—"}</td>
                  <td className={styles.actionsLigne}>
                    <button type="button" className="button button--sm button--secondary" onClick={() => setPanneau({ fiche: f, numero: g })}>
                      {f ? "Modifier" : "Compléter"}
                    </button>
                    <button type="button" className="button button--sm button--outline button--danger" onClick={() => setSuppression([g])}>
                      Supprimer…
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {panneau && (
        <PanneauGroupe
          numero={panneau.numero}
          fiche={panneau.fiche}
          existants={new Set(groupes)}
          fermer={() => setPanneau(null)}
          termine={async (t) => {
            setPanneau(null);
            annoncer(t);
            await recharger();
          }}
        />
      )}
      {suppression && (
        <FenetreSuppressionGroupes
          numeros={suppression}
          nbEtudiants={donnees.nbEtudiants}
          fermer={() => setSuppression(null)}
          termine={async (t) => {
            setSuppression(null);
            annoncer(t);
            await recharger();
          }}
        />
      )}
    </>
  );
}

function PanneauGroupe({
  numero,
  fiche,
  existants,
  fermer,
  termine,
}: {
  numero?: string;
  fiche?: FicheGroupe;
  existants: ReadonlySet<string>;
  fermer: () => void;
  termine: (texte: string) => Promise<void>;
}): JSX.Element {
  const nouveau = !numero;
  const [n, setN] = useState(numero ?? "");
  const [session, setSession] = useState(fiche?.session ?? "");
  const [fin, setFin] = useState(msVersDate(fiche?.finSession ?? 0));
  const [erreurs, setErreurs] = useState<{ numero?: string; session?: string; fin?: string }>({});
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function enregistrer() {
    const e: typeof erreurs = {};
    if (nouveau && !NUMERO_GROUPE.test(n.trim())) e.numero = "Un nombre à 4 chiffres (ex. 1010).";
    else if (nouveau && existants.has(n.trim())) e.numero = "Ce groupe existe déjà.";
    if (!session.trim() || session.trim().length > 40) e.session = "Ex. Automne 2026 (40 caractères au plus).";
    if (!dateVersMs(fin)) e.fin = "Choisis la date de fin de la session.";
    setErreurs(e);
    if (Object.keys(e).length) return;
    setEnvoi(true);
    setMessage(null);
    const s = await chargerServices();
    try {
      await s.enregistrerGroupe(n.trim(), { session: session.trim(), finSession: new Date(dateVersMs(fin)) });
      await termine(nouveau ? `Groupe ${n.trim()} créé.` : `Groupe ${n.trim()} : modifications enregistrées.`);
    } catch (erreur) {
      console.error(erreur);
      setMessage("L'enregistrement a été refusé. Réessaie.");
    } finally {
      setEnvoi(false);
    }
  }

  const destruction = dateVersMs(fin) ? dateFr(echeanceDestruction(dateVersMs(fin))) : null;
  return (
    <Panneau titre={nouveau ? "Ajouter un groupe" : `Groupe ${numero}`} fermer={fermer}>
      <form
        className={styles.formulaire}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void enregistrer();
        }}
      >
        <label>
          <span>Numéro du groupe{!nouveau && " · non modifiable"}</span>
          {nouveau ? (
            <input value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" maxLength={4} placeholder="ex. 1010" aria-invalid={!!erreurs.numero || undefined} />
          ) : (
            <input value={n} readOnly className={styles.verrouille} />
          )}
          {erreurs.numero && <small className={styles.erreur}>{erreurs.numero}</small>}
        </label>
        <label>
          <span>Session</span>
          <input value={session} onChange={(e) => setSession(e.target.value)} maxLength={40} placeholder="ex. Automne 2026" aria-invalid={!!erreurs.session || undefined} />
          {erreurs.session && <small className={styles.erreur}>{erreurs.session}</small>}
        </label>
        <label>
          <span>Fin de la session</span>
          <input type="date" value={fin} onChange={(e) => setFin(e.target.value)} aria-invalid={!!erreurs.fin || undefined} />
          {erreurs.fin && <small className={styles.erreur}>{erreurs.fin}</small>}
          <small>{destruction ? `Destruction prévue des données : ${destruction} (un mois après la fin).` : "La destruction des données est prévue un mois après cette date."}</small>
        </label>
        {message && (
          <p className={styles.erreur} role="alert">
            {message}
          </p>
        )}
        <div className={styles.barreBas}>
          <button type="submit" className="button button--primary" disabled={envoi}>
            {envoi ? "Enregistrement…" : nouveau ? "Créer le groupe" : "Enregistrer"}
          </button>
          <button type="button" className="button button--secondary" onClick={fermer}>
            Annuler
          </button>
        </div>
      </form>
    </Panneau>
  );
}

/** Suppression définitive d'un ou de plusieurs groupes (loi 25) : confirmation en tapant le numéro (ou « supprimer »). */
function FenetreSuppressionGroupes({
  numeros,
  nbEtudiants,
  fermer,
  termine,
}: {
  numeros: string[];
  nbEtudiants: Record<string, number>;
  fermer: () => void;
  termine: (texte: string) => Promise<void>;
}): JSX.Element {
  const un = numeros.length === 1;
  const attendu = un ? numeros[0] : "supprimer";
  const [saisie, setSaisie] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const fermerRef = useRef(fermer);
  fermerRef.current = fermer;
  useEffect(() => {
    titre.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && !envoi && fermerRef.current();
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, [envoi]);
  const total = numeros.reduce((n, g) => n + (nbEtudiants[g] ?? 0), 0);

  async function supprimer() {
    setEnvoi(true);
    setErreur(null);
    const s = await chargerServices();
    let faits = 0;
    for (const g of numeros) {
      try {
        await s.supprimerGroupe(g, g);
        faits += 1;
      } catch (e) {
        setErreur(`Le groupe ${g} n'a pas pu être supprimé : ${s.messageFonction(e)}`);
        break;
      }
    }
    setEnvoi(false);
    if (faits === numeros.length) await termine(un ? `Groupe ${numeros[0]} supprimé définitivement.` : `${faits} groupes supprimés définitivement.`);
  }

  return (
    <div className={styles.fondModal} onClick={() => !envoi && fermer()}>
      <div className={styles.modal} role="alertdialog" aria-modal="true" aria-labelledby="titre-suppression-groupe" onClick={(e) => e.stopPropagation()}>
        <h2 id="titre-suppression-groupe" ref={titre} tabIndex={-1} className={styles.titreDanger}>
          ⊗ {un ? `Supprimer le groupe ${numeros[0]}?` : `Supprimer ${numeros.length} groupes (${numeros.join(", ")})?`}
        </h2>
        <p>
          Seront supprimés <strong>définitivement</strong> :
        </p>
        <ul>
          <li>
            les <strong>{total} étudiant·e{total > 1 ? "s" : ""}</strong> {un ? "du groupe" : "de ces groupes"}, avec leur compte de connexion au suivi;
          </li>
          <li>leur avancement et leurs remarques d'IAG;</li>
          <li>leurs copies d'évaluations en classe;</li>
          <li>leurs consentements et l'historique de ces consentements.</li>
        </ul>
        <p className={styles.note}>Le site du cours reste public et les dépôts GitHub ne sont pas touchés. Cette action est irréversible.</p>
        <label className={styles.confirmationSaisie}>
          <span>{un ? "Pour confirmer, tape le numéro du groupe" : "Pour confirmer, tape « supprimer »"}</span>
          <input value={saisie} onChange={(e) => setSaisie(e.target.value)} autoComplete="off" disabled={envoi} />
        </label>
        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className="button button--danger" disabled={saisie.trim().toLowerCase() !== attendu || envoi} onClick={() => void supprimer()}>
            {envoi ? "Suppression…" : "Supprimer définitivement"}
          </button>
          <button type="button" className="button button--secondary" disabled={envoi} onClick={fermer}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
