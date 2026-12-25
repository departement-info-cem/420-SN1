import React, { useEffect, useMemo, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import type { LigneHistoriqueConsentement } from "../Compte/services";
import { correspond, estCompteTest, type EtudiantSuivi } from "../Exercices/groupe";
import { useSuivi } from "../Exercices/useSuivi";
import type { Suivi } from "../Exercices/suiviDonnees";
import ImportEtudiants from "./ImportEtudiants";
import OngletsEnseignant from "./OngletsEnseignant";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import { demanderCle } from "../Identites/demandeCle";
import { useCleDeverrouillee } from "../Identites/magasin";
import { CHIFFRE, matricules } from "../Identites/numeros";
import { signalerErreur } from "../Erreurs/signalerErreur";
import {
  courrielDe,
  LOGIN_GITHUB_REGEX,
  nomFichierExport,
  noEtudiantDe,
  nomPropre,
  validerFiche,
  versTableau,
  type ErreursFiche,
  type EtudiantExistant,
} from "./etudiants";
import { telechargerXlsx } from "./xlsx";
import styles from "./Enseignant.module.css";

/**
 * Écran 10 — Gestion des étudiants (/mon-espace/gestion-etudiants) : la liste des étudiant·es des groupes de
 * l'enseignant·e (autorisations), avec nom, prénom, N° étudiant, groupe et consentement IAG. Ajouter, modifier, retirer
 * (panneau de droite), exporter et importer un classeur Excel (écran 11), consulter les consentements (écran 12).
 * Les données viennent du cache du suivi (suiviDonnees.ts) : aucune relecture en arrivant sur la page, et chaque
 * changement fait ici est appliqué tout de suite au suivi des exercices.
 */
export default function GestionEtudiants(): JSX.Element {
  const { statut, role, uid, groupes, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  // Groupes assignés aujourd'hui (écran 18) : vus sans se déconnecter.
  useEffect(() => {
    if (statut === "connecte") rafraichirAutorisation();
  }, [statut, rafraichirAutorisation]);

  if (horsLigne) return <p className={styles.page}>La gestion des étudiants n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.page}>Cette page est réservée aux enseignant·es.</p>;
  if (!groupes?.length) {
    return (
      <div className={styles.page}>
        <OngletsEnseignant actif="etudiants" />
        <h1>Gestion des étudiants</h1>
        <p>Aucun groupe n'est associé à ton autorisation.</p>
      </div>
    );
  }
  return <Liste prof={uid} groupes={groupes} />;
}

type Panneau = { type: "ajout" } | { type: "modifier"; etudiant: EtudiantSuivi } | { type: "consentements"; etudiant: EtudiantSuivi } | null;

function Consentement({ e }: { e: EtudiantSuivi }): JSX.Element {
  if (!e.uid) return <span className={styles.consentementNeutre}>Jamais connecté·e</span>;
  if (e.iag === true) return <span className={styles.consentementOui}>✓ Accepté</span>;
  if (e.iag === false) return <span className={styles.consentementNon}>⊖ Refusé</span>;
  if (e.iag === null) return <span className={styles.consentementNeutre}>◌ Pas encore répondu</span>;
  return <span className={styles.consentementNeutre}>…</span>;
}

function Liste({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const { etats, suivi, reessayer } = useSuivi(prof, groupes);
  const [filtre, setFiltre] = useState<string>("tous");
  const [recherche, setRecherche] = useState("");
  const [panneau, setPanneau] = useState<Panneau>(null);
  const [importer, setImporter] = useState(false);
  const [annonce, setAnnonce] = useState<string | null>(null);
  // Modifier, importer et exporter ont besoin des noms : sans la clé, le clic la demande (🔒), puis l'action reprend.
  const cle = useCleDeverrouillee();

  const pret = groupes.every((g) => etats[g]?.pret);
  // Consentement de tous les étudiants (cache journalier : au plus une lecture par étudiant par jour).
  const cleGroupes = groupes.join(",");
  useEffect(() => {
    if (pret) suivi.chargerConsentements(groupes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret, suivi, cleGroupes]);

  useEffect(() => {
    if (!annonce) return;
    const t = window.setTimeout(() => setAnnonce(null), 5000);
    return () => window.clearTimeout(t);
  }, [annonce]);

  const tous = useMemo(() => groupes.flatMap((g) => etats[g]?.etudiants ?? []), [etats, groupes]);
  const affiches = useMemo(
    () =>
      (filtre === "tous" ? tous : filtre === "test" ? tous.filter(estCompteTest) : tous.filter((e) => e.groupe === filtre))
        .filter((e) => correspond(e, recherche))
        .sort(
          (a, b) =>
            (a.nom ?? "\uffff").localeCompare(b.nom ?? "\uffff", "fr") ||
            (a.prenom ?? "").localeCompare(b.prenom ?? "", "fr") ||
            a.identifiant.localeCompare(b.identifiant),
        ),
    [tous, filtre, recherche],
  );
  const existants = useMemo(() => new Set(tous.map((e) => e.identifiant)), [tous]);
  const fiches = useMemo(
    () =>
      new Map<string, EtudiantExistant>(
        tous.map((e) => [e.identifiant, { nom: e.nom, prenom: e.prenom, groupe: e.groupe ?? "", ...(e.loginGithub ? { loginGithub: e.loginGithub } : {}) }]),
      ),
    [tous],
  );
  /**
   * Export de la liste AFFICHÉE (groupe choisi; la recherche n'est pas appliquée, pour ne pas exporter une liste
   * incomplète par mégarde) en classeur Excel, au format de l'import : il se modifie puis se réimporte tel quel.
   * Aucune lecture Firebase (liste déjà en mémoire).
   */
  const aExporter = filtre === "tous" ? tous : filtre === "test" ? tous.filter(estCompteTest) : tous.filter((e) => e.groupe === filtre);
  const comptesTest = useMemo(() => tous.filter(estCompteTest), [tous]);
  const exporter = () =>
    telechargerXlsx(
      nomFichierExport(filtre === "tous" ? null : filtre === "test" ? "comptes-de-test" : filtre, new Date()),
      filtre === "tous" ? "Étudiants" : filtre === "test" ? "Comptes de test" : `Groupe ${filtre}`,
      versTableau(
        [...aExporter]
          .sort((a, b) => (a.groupe ?? "").localeCompare(b.groupe ?? "") || (a.nom ?? "").localeCompare(b.nom ?? "", "fr") || (a.prenom ?? "").localeCompare(b.prenom ?? "", "fr"))
          // Compte de test : N° vide et login GitHub; étudiant réel : N° et login vide (format de l'import).
          .map((e) => ({
            nom: e.nom ?? "",
            prenom: e.prenom ?? "",
            noEtudiant: estCompteTest(e) ? "" : noEtudiantDe(e.identifiant),
            // Étudiant réel : nom GitHub à titre d'information (copié à sa connexion, ignoré à la réimportation).
            loginGithub: e.loginGithub ?? "",
            groupe: e.groupe ?? "",
          })),
        false,
      ),
    );
  // Après la saisie de la clé, l'action reprend avec les noms déchiffrés, pas avec ceux du moment du clic.
  const courant = useRef({ tous, exporter });
  courant.current = { tous, exporter };
  const modifier = (identifiant: string) =>
    demanderCle("modifier un étudiant", () => {
      const etudiant = courant.current.tous.find((e) => e.identifiant === identifiant);
      if (etudiant) setPanneau({ type: "modifier", etudiant });
    });
  const cadenas = cle ? null : <span aria-hidden="true">🔒 </span>;
  const libelleExport = `Exporter les ${aExporter.length} ${filtre === "test" ? "comptes de test" : `étudiant·es ${filtre === "tous" ? "de tous mes groupes" : `du groupe ${filtre}`}`} (Excel, réimportable après modification)`;

  return (
    <div className={styles.page}>
      <OngletsEnseignant actif="etudiants" />
      <div className={styles.entete}>
        <div>
          <h1>Gestion des étudiants</h1>
          <p className={styles.note}>
            Tout changement est répercuté sans délai dans le suivi des exercices. Tu vois seulement tes groupes (
            {groupes.join(" · ")}).
          </p>
        </div>
        <div className={styles.actionsEntete}>
          <button type="button" className="button button--sm button--secondary" onClick={() => demanderCle("exporter la liste", () => courant.current.exporter())} disabled={!pret || aExporter.length === 0} title={cle ? libelleExport : "Demande ta clé"} aria-label={cle ? libelleExport : `${libelleExport}, demande ta clé`}>
            {cadenas}Exporter (Excel)
          </button>
          <button type="button" className="button button--sm button--secondary" onClick={() => demanderCle("importer une liste (elle est comparée aux noms existants)", () => setImporter(true))} title={cle ? undefined : "Demande ta clé"}>
            {cadenas}Importer (Excel)
          </button>
          <button type="button" className="button button--sm button--primary" onClick={() => setPanneau({ type: "ajout" })}>
            + Ajouter un étudiant
          </button>
        </div>
      </div>

      <div className={styles.filtres}>
        <nav aria-label="Filtrer par groupe" className={styles.pastilles}>
          {[...(groupes.length > 1 ? ["tous"] : []), ...groupes].map((g) => (
            <button key={g} type="button" className={clsx(styles.pastille, filtre === g && styles.pastilleActive)} aria-pressed={filtre === g} onClick={() => setFiltre(g)}>
              {g === "tous" ? "Tous mes groupes" : g}
            </button>
          ))}
          {comptesTest.length > 0 && (
            <button type="button" className={clsx(styles.pastille, styles.pastilleTest, filtre === "test" && styles.pastilleTestActive)} aria-pressed={filtre === "test"} onClick={() => setFiltre("test")}>
              Comptes de test ({comptesTest.length})
            </button>
          )}

        </nav>
        <input
          type="search"
          className={styles.recherche}
          placeholder="Nom, prénom, matricule ou identifiant"
          aria-label="Rechercher un·e étudiant·e (nom, prénom, matricule ou identifiant)"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      </div>

      <BandeauSynchro etats={etats} groupes={groupes} reessayer={reessayer} />
      {!pret ? (
        <p aria-live="polite">Chargement de la liste…</p>
      ) : affiches.length === 0 && groupes.some((g) => etats[g]?.erreur) ? null : affiches.length === 0 ? (
        <p className={styles.note}>
          {tous.length === 0 ? "Aucun·e étudiant·e dans tes groupes. Ajoute-les un à un ou importe un classeur Excel." : "Aucun·e étudiant·e ne correspond à la recherche."}
          {tous.length > 0 && !cle && recherche.trim() && (
            <>
              {" "}Sans ta clé, les noms et les matricules ne sont pas cherchés.{" "}
              <button type="button" className="button button--sm button--secondary" onClick={() => demanderCle("chercher par nom ou par matricule")}>
                🔒 Coller ma clé
              </button>
            </>
          )}
        </p>
      ) : (
        <div className={styles.tableau}>
          <table>
            <caption className="sr-only">Étudiant·es de mes groupes</caption>
            <thead>
              <tr>
                <th scope="col">Nom</th>
                <th scope="col">Prénom</th>
                <th scope="col">Matricule</th>
                <th scope="col">Identifiant</th>
                <th scope="col">Nom GitHub</th>
                <th scope="col">Groupe</th>
                <th scope="col">Consentement IAG</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {affiches.map((e) => (
                <tr key={e.identifiant} className={clsx(panneau && "etudiant" in panneau && panneau.etudiant.identifiant === e.identifiant && styles.ligneChoisie)}>
                  <th scope="row">
                    {e.nom ?? (e.identite ? <Chiffre /> : <span className={styles.aCompleter}>à compléter</span>)}
                    {estCompteTest(e) && <span className={styles.badgeTest}>Test</span>}
                  </th>
                  <td>{e.prenom ?? (e.identite ? <Chiffre /> : "")}</td>
                  <td className={styles.numero}>{estCompteTest(e) ? <span className={styles.vide} title="Un compte de test n'a pas de matricule">—</span> : matricules.has(e.identifiant) ? noEtudiantDe(e.identifiant) : <Chiffre />}</td>
                  <td>
                    <Identifiant valeur={e.identifiant} />
                  </td>
                  <td>
                    {e.loginGithub ? (
                      <span className={styles.loginGithub}>{e.loginGithub}</span>
                    ) : e.github ? (
                      <Chiffre />
                    ) : (
                      <span className={styles.vide} title="Connu à sa première connexion au site">—</span>
                    )}
                  </td>
                  <td>{e.groupe}</td>
                  <td>
                    <Consentement e={e} />
                  </td>
                  <td className={styles.actionsLigne}>
                    <button type="button" className="button button--sm button--secondary" onClick={() => setPanneau({ type: "consentements", etudiant: e })}>
                      Consentements
                    </button>
                    <button type="button" className="button button--sm button--secondary" title={cle ? undefined : "Demande ta clé"} onClick={() => modifier(e.identifiant)}>
                      {cadenas}Modifier
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className={styles.note}>
        Les informations sensibles (noms, matricules, comptes GitHub) sont chiffrées : seul·es les enseignant·es du groupe peuvent les lire. L'identifiant
        est le seul repère enregistré en clair. Le surnom choisi par l'étudiant·e et ses données de progression ne sont pas touchés ici.
      </p>

      {panneau?.type === "ajout" && (
        <PanneauFiche suivi={suivi} groupes={groupes} groupeParDefaut={groupes.includes(filtre) ? filtre : groupes[0]} existants={existants} fermer={() => setPanneau(null)} annoncer={setAnnonce} />
      )}
      {panneau?.type === "modifier" && (
        <PanneauFiche suivi={suivi} groupes={groupes} etudiant={panneau.etudiant} existants={existants} fermer={() => setPanneau(null)} annoncer={setAnnonce} />
      )}
      {panneau?.type === "consentements" && <PanneauConsentements etudiant={panneau.etudiant} fermer={() => setPanneau(null)} />}
      {importer && <ImportEtudiants suivi={suivi} groupes={groupes} existants={fiches} exporter={exporter} libelleExport={libelleExport} fermer={() => setImporter(false)} annoncer={setAnnonce} />}

      <div className={clsx(styles.annonce, annonce && styles.annonceVisible)} role="status" aria-live="polite">
        {annonce}
      </div>
    </div>
  );
}

/** Identifiant enregistré dans la base (pseudonyme ou alias de test), abrégé; au complet au survol. */
function Identifiant({ valeur }: { valeur: string }): JSX.Element {
  return (
    <span className={styles.identifiant} title={valeur}>
      {valeur.length > 18 ? `${valeur.slice(0, 10)}…` : valeur}
    </span>
  );
}

/**
 * Valeur chiffrée : un clic demande la clé. Hors du parcours au clavier (plusieurs par ligne) : le bouton de la barre
 * d'onglets fait la même chose. Encore chiffrée avec la clé saisie : fiche ajoutée avant la création de cette clé.
 */
function Chiffre(): JSX.Element {
  if (useCleDeverrouillee()) {
    return (
      <span className={styles.vide} title="Pas encore accessible avec ta clé">
        {CHIFFRE}
      </span>
    );
  }
  return (
    <button type="button" tabIndex={-1} className={styles.chiffre} title="Cliquer pour afficher (demande ta clé)" onClick={() => demanderCle("afficher les noms, les matricules et les comptes GitHub")}>
      {CHIFFRE}
    </button>
  );
}

/** Panneau de droite (maquettes 10 et 12) : se ferme avec Échap ou la croix; garde le focus à l'intérieur à l'ouverture. */
function PanneauLateral({ titre, sousTitre, fermer, children }: { titre: string; sousTitre?: string; fermer: () => void; children: React.ReactNode }): JSX.Element {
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
    <aside className={styles.lateral} role="dialog" aria-labelledby="titre-lateral">
      <div className={styles.lateralEntete}>
        <div>
          <h2 id="titre-lateral" ref={ref} tabIndex={-1}>
            {titre}
          </h2>
          {sousTitre && <p className={styles.note}>{sousTitre}</p>}
        </div>
        <button type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer le panneau">
          ×
        </button>
      </div>
      {children}
    </aside>
  );
}

function PanneauFiche({
  suivi,
  groupes,
  etudiant,
  groupeParDefaut,
  existants,
  fermer,
  annoncer,
}: {
  suivi: Suivi;
  groupes: string[];
  etudiant?: EtudiantSuivi;
  groupeParDefaut?: string;
  existants: ReadonlySet<string>;
  fermer: () => void;
  annoncer: (texte: string) => void;
}): JSX.Element {
  const modification = !!etudiant;
  const compteTestExistant = !!etudiant && estCompteTest(etudiant);
  // Ajout : étudiant réel (N° étudiant) ou compte de test (login GitHub, voir creerCompteTest).
  const [type, setType] = useState<"reel" | "test">(compteTestExistant ? "test" : "reel");
  const test = type === "test";
  const [fiche, setFiche] = useState({
    nom: etudiant?.nom ?? "",
    prenom: etudiant?.prenom ?? "",
    noEtudiant: etudiant && !compteTestExistant ? noEtudiantDe(etudiant.identifiant) : "",
    loginGithub: etudiant?.loginGithub ?? "",
    groupe: etudiant?.groupe ?? groupeParDefaut ?? groupes[0],
  });
  const [erreurs, setErreurs] = useState<ErreursFiche & { loginGithub?: string }>({});
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [confirmerRetrait, setConfirmerRetrait] = useState(false);
  // Vérification du login GitHub (API publique de GitHub, sans jeton) dès qu'on quitte le champ.
  const [verification, setVerification] = useState<{
    login: string;
    etat: "verification" | "trouve" | "introuvable" | "erreur";
    id?: number;
    nomAffiche?: string;
    avatar?: string;
  } | null>(null);
  // Vérification pendant la frappe, une demi-seconde après la dernière touche (API publique de GitHub, sans jeton).
  useEffect(() => {
    if (!test || modification) return;
    const login = fiche.loginGithub.trim();
    if (!login) return setVerification(null);
    const t = window.setTimeout(() => void verifierLogin(login), 500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fiche.loginGithub, test, modification]);

  const champ = (cle: keyof typeof fiche) => ({
    value: fiche[cle],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFiche({ ...fiche, [cle]: e.target.value }),
    "aria-invalid": !!erreurs[cle] || undefined,
    "aria-describedby": erreurs[cle] ? `erreur-${cle}` : undefined,
  });

  async function verifierLogin(login: string) {
    if (!LOGIN_GITHUB_REGEX.test(login)) return setVerification({ login, etat: "introuvable" });
    setVerification((v) => (v?.login === login && v.etat !== "verification" ? v : { login, etat: "verification" }));
    try {
      const r = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, { headers: { Accept: "application/vnd.github+json" } });
      if (r.status === 404) return setVerification({ login, etat: "introuvable" });
      const p = (await r.json()) as { id?: number; name?: string | null; avatar_url?: string };
      setVerification(
        typeof p.id === "number"
          ? { login, etat: "trouve", id: p.id, ...(p.name ? { nomAffiche: p.name } : {}), ...(p.avatar_url ? { avatar: `${p.avatar_url}&s=48` } : {}) }
          : { login, etat: "erreur" },
      );
    } catch {
      // GitHub injoignable ou limite de requêtes atteinte : le serveur vérifiera le compte à la création.
      setVerification({ login, etat: "erreur" });
    }
  }

  async function enregistrer() {
    const e: ErreursFiche & { loginGithub?: string } = validerFiche({ ...fiche, noEtudiant: test ? "0000000" : fiche.noEtudiant }, groupes);
    if (test && !compteTestExistant) {
      const login = fiche.loginGithub.trim();
      if (!LOGIN_GITHUB_REGEX.test(login)) e.loginGithub = "Nom d'utilisateur GitHub invalide (lettres, chiffres et traits d'union).";
      else if (verification?.login === login && verification.etat === "introuvable") e.loginGithub = "Ce compte GitHub n'existe pas : vérifie l'orthographe.";
    }
    setErreurs(e);
    setMessage(null);
    if (Object.keys(e).length) return;
    const s = await chargerServices();
    const propre = { nom: nomPropre(fiche.nom)!, prenom: nomPropre(fiche.prenom)!, groupe: fiche.groupe };
    setEnvoi(true);
    try {
      if (test && !modification) {
        // Nouveau compte de test : le serveur vérifie le compte GitHub et choisit l'alias.
        const r = await s.creerCompteTest({ login: fiche.loginGithub.trim(), ...propre });
        suivi.appliquerEtudiant({ identifiant: r.identifiant, groupe: propre.groupe, identite: r.identite, github: r.github });
        annoncer(`Compte de test ${propre.prenom} ${propre.nom} créé (${r.identifiant}).`);
        fermer();
        return;
      }
      const adresse = courrielDe(fiche.noEtudiant);
      // L'adresse du Cégep n'est jamais enregistrée : la base ne connaît que son pseudonyme.
      const identifiant = modification ? etudiant!.identifiant : (await s.pseudonymes([adresse]))[adresse];
      if (!modification) {
        if (existants.has(identifiant)) {
          setErreurs({ noEtudiant: "Cet étudiant est déjà dans la liste : utilise « Modifier »." });
          return;
        }
        // Inscrit ailleurs (autre groupe, enseignant·e) : refusé avant d'essayer d'écrire.
        const ailleurs = await s.lireAutorisationDirecte(identifiant);
        if (ailleurs) {
          setErreurs({
            noEtudiant:
              ailleurs.role === "etudiant"
                ? `Déjà inscrit au groupe ${ailleurs.groupe} : demande à son enseignant·e de le retirer d'abord.`
                : "Ce matricule correspond à un·e enseignant·e.",
          });
          return;
        }
      }
      const identite = await s.enregistrerEtudiant(identifiant, { ...propre, matricule: compteTestExistant ? "" : fiche.noEtudiant.trim() }, modification);
      suivi.appliquerEtudiant({ identifiant, groupe: propre.groupe, identite, ...(etudiant?.github ? { github: etudiant.github } : {}) });
      annoncer(modification ? `${propre.prenom} ${propre.nom} : modifications enregistrées.` : `${propre.prenom} ${propre.nom} ajouté·e au groupe ${propre.groupe}.`);
      fermer();
    } catch (erreur) {
      // Message dans le panneau (pas d'annonce en double), détail dans la console et le journal des erreurs.
      setMessage(signalerErreur(test ? "etudiants.creer-compte-test" : "etudiants.enregistrer", erreur, { annonce: false }));
    } finally {
      setEnvoi(false);
    }
  }

  async function supprimer() {
    if (!etudiant) return;
    const s = await chargerServices();
    setEnvoi(true);
    try {
      await s.supprimerEtudiant(etudiant.identifiant);
      suivi.oublierEtudiant(etudiant.identifiant);
      annoncer(`${[etudiant.prenom, etudiant.nom].filter(Boolean).join(" ") || noEtudiantDe(etudiant.identifiant)} : étudiant·e supprimé·e.`);
      fermer();
    } catch (erreur) {
      setMessage(signalerErreur("etudiants.supprimer", erreur, { annonce: false }));
      setConfirmerRetrait(false);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <PanneauLateral titre={modification ? (compteTestExistant ? "Modifier le compte de test" : "Modifier l'étudiant") : "Ajouter un étudiant"} fermer={fermer}>
      <form
        className={styles.formulaire}
        onSubmit={(e) => {
          e.preventDefault();
          void enregistrer();
        }}
        noValidate
      >
        {!modification && (
          <div className={styles.typeCompte} role="radiogroup" aria-label="Type de compte">
            <button type="button" role="radio" aria-checked={!test} className={clsx(styles.typeChoix, !test && styles.typeChoixActif)} onClick={() => setType("reel")}>
              Étudiant réel
            </button>
            <button type="button" role="radio" aria-checked={test} className={clsx(styles.typeChoix, test && styles.typeChoixTest)} onClick={() => setType("test")}>
              Compte de test
            </button>
          </div>
        )}
        <fieldset className={styles.secret}>
          <legend>
            <span aria-hidden="true">🔒</span> Informations sensibles
          </legend>
          <p className={styles.secretExplication}>
            Tout ce qui est dans cet encadré est <strong>chiffré avant d'être enregistré</strong>.
          </p>
          {test && (
            <label>
              <span>Nom d'utilisateur GitHub{modification && " · non modifiable"}</span>
              {modification ? (
                <input value={fiche.loginGithub || "(inconnu)"} readOnly className={styles.verrouille} />
              ) : (
                <input {...champ("loginGithub")} autoComplete="off" spellCheck={false} maxLength={39} placeholder="ex. kevvix" />
              )}
              {erreurs.loginGithub && <small id="erreur-loginGithub" className={styles.erreur}>{erreurs.loginGithub}</small>}
              {!modification && verification?.login === fiche.loginGithub.trim() ? (
                verification.etat === "trouve" ? (
                  <span className={styles.compteTrouve} role="status">
                    {verification.avatar && <img src={verification.avatar} alt="" width={24} height={24} />}
                    <span>
                      ✓ Compte trouvé : <strong>{verification.nomAffiche ?? verification.login}</strong>
                      <small> · identifiant numérique {verification.id}</small>
                    </span>
                  </span>
                ) : (
                  <small className={verification.etat === "verification" ? undefined : styles.erreur} role="status">
                    {verification.etat === "verification"
                      ? "Vérification sur GitHub…"
                      : verification.etat === "introuvable"
                        ? "✕ Ce compte GitHub n'existe pas."
                        : "GitHub ne répond pas pour l'instant : le compte sera vérifié à la création."}
                  </small>
                )
              ) : (
                !modification && <small>
                  Le nom affiché dans l'adresse de son profil :
                  <br />
                  github.com/<strong>kevvix</strong> → kevvix
                </small>
              )}
            </label>
          )}
          <div className={styles.deuxColonnes}>
            <label>
              <span>Nom</span>
              <input {...champ("nom")} autoComplete="off" maxLength={60} />
              {erreurs.nom && <small id="erreur-nom" className={styles.erreur}>{erreurs.nom}</small>}
            </label>
            <label>
              <span>Prénom</span>
              <input {...champ("prenom")} autoComplete="off" maxLength={60} />
              {erreurs.prenom && <small id="erreur-prenom" className={styles.erreur}>{erreurs.prenom}</small>}
            </label>
          </div>
          {!test && (
            <label>
              <span>Matricule{modification && " · non modifiable"}</span>
              {modification ? (
                <input value={fiche.noEtudiant} readOnly className={styles.verrouille} />
              ) : (
                <input {...champ("noEtudiant")} inputMode="numeric" autoComplete="off" maxLength={9} />
              )}
              {erreurs.noEtudiant && <small id="erreur-noEtudiant" className={styles.erreur}>{erreurs.noEtudiant}</small>}
              <small>
                {modification
                  ? "Pour le corriger, supprime l'étudiant puis ajoute-le de nouveau."
                  : "Sert à reconnaître l'étudiant·e à sa connexion avec GitHub."}
              </small>
            </label>
          )}
          {modification && !test && (
            <label>
              <span>Nom GitHub · non modifiable</span>
              <input value={etudiant?.loginGithub ?? "(connu à sa première connexion au site)"} readOnly className={styles.verrouille} />
              <small>Copié de son compte GitHub à chaque connexion au site.</small>
            </label>
          )}
          <ul className={styles.secretQui}>
            <li>
              <span aria-hidden="true">👁️</span> Lisibles par les profs du {fiche.groupe} avec leur clé.
            </li>
            <li>
              <span aria-hidden="true">🗄️</span> La base ne garde en clair qu'un identifiant {test ? "de test" : "anonyme"}.
            </li>
          </ul>
        </fieldset>
        <label>
          <span>Groupe{modification && " · non modifiable"}</span>
          {modification ? (
            <input value={fiche.groupe} readOnly className={styles.verrouille} />
          ) : (
            <select {...champ("groupe")}>
              {groupes.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}
          {erreurs.groupe && <small id="erreur-groupe" className={styles.erreur}>{erreurs.groupe}</small>}
          <small>
            {modification ? "Pour changer de groupe : supprime l'étudiant puis ajoute-le de nouveau dans l'autre groupe." : "Seuls tes groupes sont proposés."}
          </small>
        </label>
        {test && (
          <p className={styles.encadreTest}>
            Le compte GitHub peut avoir n'importe quelle adresse (ex. Gmail). Il se connecte au site comme un étudiant du groupe {fiche.groupe}.
          </p>
        )}
        {modification && (
          <div className={clsx(styles.zoneDanger, confirmerRetrait && styles.zoneDangerConfirmation)} role="group" aria-labelledby="titre-suppression">
            <div className={styles.zoneDangerTexte}>
              <div id="titre-suppression" className={styles.zoneDangerTitre}>
                Supprimer cet étudiant
              </div>
              {confirmerRetrait ? (
                <div>
                  Supprimer définitivement <strong>{[etudiant?.prenom, etudiant?.nom].filter(Boolean).join(" ") || noEtudiantDe(etudiant!.identifiant)}</strong> et
                  toutes ses données? Cette action ne peut pas être annulée.
                </div>
              ) : (
                <div>
                  Action définitive, avec confirmation. Son avancement, ses remarques, ses consentements (et leur historique), ses copies d'évaluations en classe ainsi que son compte
                  de connexion au suivi sont supprimés. Le site du cours reste public et son dépôt GitHub n'est pas touché.
                </div>
              )}
            </div>
            {confirmerRetrait ? (
              <div className={styles.zoneDangerBoutons}>
                <button type="button" className="button button--sm button--secondary" disabled={envoi} onClick={() => setConfirmerRetrait(false)}>
                  Annuler
                </button>
                <button type="button" className="button button--sm button--danger" disabled={envoi} onClick={() => void supprimer()}>
                  {envoi ? "Suppression…" : "Supprimer définitivement"}
                </button>
              </div>
            ) : (
              <button type="button" className="button button--sm button--outline button--danger" onClick={() => setConfirmerRetrait(true)}>
                Supprimer…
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
    </PanneauLateral>
  );
}

const LIBELLE_DECISION: Record<LigneHistoriqueConsentement["decision"], string> = { accorde: "Accordé", refuse: "Refusé", retire: "Retiré" };

function dateHeure(ms: number): string {
  if (!ms) return "date inconnue";
  return new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(ms));
}

/** Écran 12 — Consentements IAG d'un étudiant (lecture seule) : état actuel et historique des décisions. */
function PanneauConsentements({ etudiant, fermer }: { etudiant: EtudiantSuivi; fermer: () => void }): JSX.Element {
  const [donnees, setDonnees] = useState<Awaited<ReturnType<Awaited<ReturnType<typeof chargerServices>>["lireConsentementsEtudiant"]>> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    if (!etudiant.uid) return;
    let actif = true;
    void (async () => {
      const s = await chargerServices();
      try {
        const d = await s.lireConsentementsEtudiant(etudiant.uid!, etudiant.identifiant);
        if (actif) setDonnees(d);
      } catch (e) {
        const message = signalerErreur("etudiants.consentements", e, { annonce: false });
        if (actif) setErreur(`Les consentements n'ont pas pu être lus. ${message}`);
      }
    })();
    return () => {
      actif = false;
    };
  }, [etudiant.uid, etudiant.identifiant]);

  // Sans nom ni prénom, le N° n'est affiché qu'une fois.
  const identite = [etudiant.nom && etudiant.prenom ? `${etudiant.nom}, ${etudiant.prenom}` : null, noEtudiantDe(etudiant.identifiant), `groupe ${etudiant.groupe}`]
    .filter(Boolean)
    .join(" · ");
  // Une décision prise avant la mise en place de l'historique n'a pas de ligne : on la montre à partir de l'état actuel.
  const lignes: (LigneHistoriqueConsentement & { deduite?: boolean })[] =
    donnees && donnees.historique.length === 0 && donnees.actuel
      ? [{ id: "actuelle", decision: donnees.actuel.retroactionIag ? "accorde" : "refuse", version: donnees.actuel.version, le: donnees.actuel.decideLe, deduite: true }]
      : (donnees?.historique ?? []);
  return (
    <PanneauLateral titre="Consentements IAG" sousTitre={identite} fermer={fermer}>
      <p className={styles.encadre}>Lecture seule. Seul·e l'étudiant·e peut accorder ou retirer son consentement, depuis son compte sur le site.</p>
      {!etudiant.uid ? (
        <p className={styles.note}>Cet·te étudiant·e ne s'est jamais connecté·e au site : aucun consentement.</p>
      ) : erreur ? (
        <p className={styles.erreur} role="alert">
          {erreur}
        </p>
      ) : !donnees ? (
        <p aria-live="polite">Chargement…</p>
      ) : (
        <>
          <h3 className={styles.sousTitreLateral}>État actuel</h3>
          <div className={styles.etatActuel}>
            <div>
              <strong>Rétroaction par IAG sur les exercices</strong>
              <div className={styles.note}>
                {donnees.actuel
                  ? `${donnees.actuel.retroactionIag ? "Accordé" : "Refusé"} le ${dateHeure(donnees.actuel.decideLe)} (texte v${donnees.actuel.version})`
                  : "Aucune décision (jamais répondu, ou décision retirée)"}
              </div>
            </div>
            {donnees.actuel ? (
              donnees.actuel.retroactionIag ? (
                <span className={styles.consentementOui}>✓ Accepté</span>
              ) : (
                <span className={styles.consentementNon}>⊖ Refusé</span>
              )
            ) : (
              <span className={styles.consentementNeutre}>◌ Pas de décision</span>
            )}
          </div>
          <h3 className={styles.sousTitreLateral}>Historique</h3>
          {lignes.length === 0 ? (
            <p className={styles.note}>Aucune décision pour l'instant : l'étudiant·e n'a pas encore répondu à la demande de consentement.</p>
          ) : (
            <ul className={styles.historique}>
              {lignes.map((l) => (
                <li key={l.id}>
                  <span className={l.decision === "accorde" ? styles.consentementOui : l.decision === "refuse" ? styles.consentementNon : styles.consentementNeutre}>
                    {l.decision === "accorde" ? "✓" : "⊖"}
                  </span>
                  <span>
                    <strong>{LIBELLE_DECISION[l.decision]}</strong> · Rétroaction sur les exercices
                    <span className={styles.note}>
                      {dateHeure(l.le)} · texte du consentement v{l.version} · fait par l'étudiant·e
                      {l.deduite && " (décision actuelle; les décisions plus anciennes n'ont pas été conservées)"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </PanneauLateral>
  );
}
