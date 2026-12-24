import React, { useEffect, useRef, useState, type JSX } from "react";
import clsx from "clsx";
import { chargerServices } from "../Compte/CompteContext";
import type { Suivi } from "../Exercices/suiviDonnees";
import { analyserTableau,
  numerosDuTableau, courrielDe, versTableau, type AnalyseImport, type EtudiantExistant, type LigneImport } from "./etudiants";
import { lireXlsx, telechargerXlsx } from "./xlsx";
import styles from "./Enseignant.module.css";
import { signalerErreur } from "../Erreurs/signalerErreur";

/** Lignes montrées dans l'aperçu : erreurs, puis modifications, puis ajouts (les inchangées sont seulement comptées). */
const APERCU = 15;
/** Écritures en parallèle pendant l'importation. */
const PARALLELE = 10;

const LIBELLE: Record<LigneImport["action"], string> = { ajout: "Ajout", modification: "Modification", inchange: "Inchangé", erreur: "Erreur" };

/** « Lemieux → Lemieux-Roy » pour un champ modifié; la valeur seule sinon. */
function Valeur({ avant, apres }: { avant?: string; apres: string }): JSX.Element {
  if (avant === undefined || avant === apres) return <>{apres}</>;
  return (
    <span className={styles.changement}>
      <del>{avant || "(vide)"}</del> → <ins>{apres}</ins>
    </span>
  );
}

/**
 * Écran 11 — Importer des étudiants, en fenêtre modale par-dessus l'écran 10. Classeur Excel (.xlsx, première feuille);
 * colonnes nom, prenom, no_etudiant, login_github (facultative), groupe (première ligne, ordre libre). Une ligne avec
 * login_github et sans N° est un compte de test : créé par la fonction creerCompteTest (alias zz-test-…). Le fichier exporté par l'écran 10 se
 * modifie puis se réimporte tel quel :
 * - N° absent de tes groupes : AJOUT; N° présent avec un nom ou un prénom différent : MODIFICATION (avant → après);
 * - groupe différent du groupe actuel : ERREUR (le groupe ne se modifie pas);
 * - un étudiant absent du fichier n'est JAMAIS retiré (un fichier filtré ou une ligne effacée par erreur ne retire
 *   personne) : les retraits se font un à un, avec confirmation, dans « Modifier ».
 * L'aperçu ne lit rien dans Firebase (liste déjà chargée); firestore.rules refuse un étudiant d'un autre groupe.
 */
export default function ImportEtudiants({
  suivi,
  groupes,
  existants,
  exporter,
  libelleExport,
  fermer,
  annoncer,
}: {
  suivi: Suivi;
  groupes: string[];
  existants: ReadonlyMap<string, EtudiantExistant>;
  exporter: () => void;
  libelleExport: string;
  fermer: () => void;
  annoncer: (texte: string) => void;
}): JSX.Element {
  const [fichier, setFichier] = useState<{ nom: string; detail: string } | null>(null);
  const [analyse, setAnalyse] = useState<AnalyseImport | null>(null);
  const [erreurLecture, setErreurLecture] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<"pret" | "envoi" | { appliquees: number; refusees: LigneImport[] }>("pret");
  const entree = useRef<HTMLInputElement>(null);
  // Glisser-déposer : compteur, car dragenter/dragleave se déclenchent aussi sur les éléments enfants de la zone.
  const [survol, setSurvol] = useState(0);
  const titre = useRef<HTMLHeadingElement>(null);
  const fermerRef = useRef(fermer);
  fermerRef.current = fermer;

  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    titre.current?.focus();
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermerRef.current();
    document.addEventListener("keydown", touche);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", touche);
      document.body.style.overflow = "";
      precedent?.focus?.();
    };
  }, []);

  async function lire(f: File) {
    setErreurLecture(null);
    setEnvoi("pret");
    try {
      const octets = await f.arrayBuffer();
      if (/\.xlsx$/i.test(f.name)) {
        const tableau = await lireXlsx(octets);
        const adresses = numerosDuTableau(tableau).map(courrielDe);
        const connus = adresses.length ? await (await chargerServices()).pseudonymes(adresses) : {};
        const a = analyserTableau(tableau, groupes, existants, (no) => connus[courrielDe(no)] ?? courrielDe(no));
        setFichier({ nom: f.name, detail: `${a.lignes.length} lignes lues · classeur Excel (première feuille)` });
        setAnalyse(a);
      } else if (/\.xls$/i.test(f.name)) {
        setFichier({ nom: f.name, detail: "ancien format Excel (.xls)" });
        setAnalyse(null);
        setErreurLecture("L'ancien format .xls n'est pas lu : dans Excel, « Enregistrer sous » → Classeur Excel (.xlsx), puis réessaie.");
      } else {
        setFichier({ nom: f.name, detail: "" });
        setAnalyse(null);
        setErreurLecture("Choisis un classeur Excel (.xlsx).");
      }
    } catch (e) {
      setFichier({ nom: f.name, detail: "" });
      setAnalyse(null);
      setErreurLecture(e instanceof Error ? e.message : "Ce fichier n'a pas pu être lu.");
    }
  }

  const par = (action: LigneImport["action"]) => analyse?.lignes.filter((l) => l.action === action) ?? [];
  const ajouts = par("ajout");
  const modifications = par("modification");
  const inchangees = par("inchange");
  const erreurs = par("erreur");
  const aAppliquer = [...ajouts, ...modifications];

  async function appliquer() {
    setEnvoi("envoi");
    const s = await chargerServices();
    const refusees: LigneImport[] = [];
    let appliquees = 0;
    let premiereErreur: unknown = null;
    for (let i = 0; i < aAppliquer.length; i += PARALLELE) {
      await Promise.all(
        aAppliquer.slice(i, i + PARALLELE).map(async (l) => {
          const fiche = { nom: l.nom, prenom: l.prenom, groupe: l.groupe, matricule: l.noEtudiant };
          try {
            if (l.loginGithub && !l.courriel) {
              // Nouveau compte de test : le serveur vérifie le compte GitHub et choisit l'alias (creerCompteTest).
              const r = await s.creerCompteTest({ login: l.loginGithub, ...fiche });
              suivi.appliquerEtudiant({ courriel: r.courriel, groupe: l.groupe, identite: r.identite, loginGithub: r.login });
            } else {
              const courriel = l.courriel!;
              const avecLogin = { ...fiche, ...(l.loginGithub ? { loginGithub: l.loginGithub } : {}) };
              const identite = await s.enregistrerEtudiant(courriel, avecLogin);
              suivi.appliquerEtudiant({ courriel, groupe: l.groupe, identite, ...(l.loginGithub ? { loginGithub: l.loginGithub } : {}) });
            }
            appliquees += 1;
          } catch (erreur) {
            premiereErreur ??= erreur;
            // Compte de test : message du serveur (compte GitHub introuvable, déjà un compte de test…).
            // Étudiant réel : refus des règles, en pratique déjà inscrit dans le groupe d'un·e collègue.
            refusees.push({
              ...l,
              action: "erreur",
              erreur: l.loginGithub && !l.courriel ? `Refusé : ${s.messageFonction(erreur)}` : "Refusé : déjà inscrit dans un autre groupe, ou adresse d'un·e enseignant·e",
            });
          }
        }),
      );
    }
    // Les lignes refusées sont détaillées dans la fenêtre; le journal des erreurs garde la cause technique.
    if (premiereErreur) signalerErreur("etudiants.import", premiereErreur, { annonce: false });
    setEnvoi({ appliquees, refusees });
    if (appliquees) annoncer(`${appliquees} étudiant·e${appliquees > 1 ? "s" : ""} ajouté·e${appliquees > 1 ? "s" : ""} ou modifié·e${appliquees > 1 ? "s" : ""}.`);
  }

  const fini = typeof envoi === "object";
  const refusees = fini ? envoi.refusees : [];
  const lignesErreur = [...erreurs, ...refusees];
  const refuse = (l: LigneImport) => refusees.some((r) => r.ligne === l.ligne);
  const apercu = [...lignesErreur, ...modifications.filter((l) => !refuse(l)), ...ajouts.filter((l) => !refuse(l))].slice(0, APERCU);
  const resume = `${ajouts.length} ajout${ajouts.length > 1 ? "s" : ""} et ${modifications.length} modification${modifications.length > 1 ? "s" : ""}`;

  return (
    <div
      className={styles.fondModal}
      onClick={fermer}
      // Un fichier lâché à côté de la zone ne doit pas être ouvert par le navigateur (on quitterait la page).
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className={clsx(styles.modal, styles.modalLarge)} role="dialog" aria-modal="true" aria-labelledby="titre-import" onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalEntete}>
          <h2 id="titre-import" ref={titre} tabIndex={-1}>
            Importer des étudiants (Excel)
          </h2>
          <button type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer">
            ×
          </button>
        </div>

        <div className={styles.importHaut}>
          <div
            className={clsx(styles.zoneFichier, survol > 0 && styles.zoneFichierSurvol)}
            onDragEnter={(e) => {
              if (!e.dataTransfer.types.includes("Files") || envoi === "envoi") return;
              e.preventDefault();
              setSurvol((n) => n + 1);
            }}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("Files") || envoi === "envoi") return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={() => setSurvol((n) => Math.max(0, n - 1))}
            onDrop={(e) => {
              e.preventDefault();
              setSurvol(0);
              const f = e.dataTransfer.files?.[0];
              if (f && envoi !== "envoi") void lire(f);
            }}
          >
            <span aria-hidden="true" className={styles.iconeFichier}>
              🗎
            </span>
            <div>
              {fichier ? (
                <>
                  <strong>{fichier.nom}</strong>
                  <div className={styles.note}>{fichier.detail}</div>
                </>
              ) : (
                <span className={styles.note}>{survol > 0 ? "Lâche le fichier ici." : "Glisse un classeur Excel (.xlsx) ici, ou choisis-le."}</span>
              )}
            </div>
            <span className={styles.espace} />
            <input
              ref={entree}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void lire(f);
                e.target.value = "";
              }}
            />
            <button type="button" className="button button--secondary button--sm" disabled={envoi === "envoi"} onClick={() => entree.current?.click()}>
              {fichier ? "Choisir un autre fichier" : "Choisir un fichier"}
            </button>
          </div>
          <div className={styles.aideImport}>
            <strong>Colonnes attendues (première ligne)</strong>
            <code>nom · prenom · no_etudiant · login_github · groupe</code>
            <p className={styles.note}>
              Pour modifier la liste : télécharge-la, corrige les noms ou prénoms dans Excel, puis réimporte le fichier. Les nouveaux N° sont ajoutés.
              Le groupe ne se modifie pas, et un étudiant absent du fichier n'est jamais retiré. Pour un compte de test, laisse le N° vide et
              remplis login_github : le compte est créé avec un alias zz-test-….
            </p>
            <p className={styles.note}>
              <button type="button" className={styles.lienBouton} onClick={exporter} title={libelleExport}>
                Télécharger la liste actuelle pour la modifier
              </button>
              {" · "}
              <button
                type="button"
                className={styles.lienBouton}
                onClick={() =>
                  telechargerXlsx(
                    "modele-etudiants.xlsx",
                    "Étudiants",
                    versTableau(
                      [
                        { nom: "Béland", prenom: "Camille", noEtudiant: "2493743", loginGithub: "", groupe: groupes[0] },
                        { nom: "Tesla", prenom: "Nikola", noEtudiant: "", loginGithub: "login-github-du-compte-de-test", groupe: groupes[0] },
                      ],
                      false,
                    ),
                  )
                }
              >
                Télécharger un modèle vide
              </button>
            </p>
          </div>
        </div>

        {(erreurLecture || analyse?.erreurFichier) && (
          <p className={styles.erreur} role="alert">
            {erreurLecture ?? analyse?.erreurFichier}
          </p>
        )}

        {analyse && !analyse.erreurFichier && (
          <>
            <div className={styles.compteImport}>
              {fini ? (
                <span>
                  <span className={styles.consentementOui}>✓ {envoi.appliquees}</span> enregistré{envoi.appliquees > 1 ? "s" : ""}{" · "}
                  <span className={styles.consentementNon}>✕ {lignesErreur.length}</span> erreur{lignesErreur.length > 1 ? "s" : ""} (lignes ignorées)
                </span>
              ) : (
                <span>
                  <span className={styles.consentementOui}>+ {ajouts.length}</span> ajout{ajouts.length > 1 ? "s" : ""}{" · "}
                  <span className={styles.actionModification}>✎ {modifications.length}</span> modification{modifications.length > 1 ? "s" : ""}{" · "}
                  <span className={styles.consentementNeutre}>= {inchangees.length}</span> inchangé{inchangees.length > 1 ? "s" : ""}{" · "}
                  <span className={styles.consentementNon}>✕ {erreurs.length}</span> erreur{erreurs.length > 1 ? "s" : ""} (ignorées)
                </span>
              )}
              <span className={styles.espace} />
              {apercu.length > 0 && (
                <span className={styles.note}>
                  Aperçu : {apercu.length} ligne{apercu.length > 1 ? "s" : ""} sur {lignesErreur.length + modifications.length + ajouts.length - refusees.length}
                </span>
              )}
            </div>
            {apercu.length === 0 ? (
              <p className={styles.note}>Rien à changer : toutes les lignes correspondent déjà à la liste.</p>
            ) : (
              <div className={styles.tableau}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Action</th>
                      <th scope="col">Nom</th>
                      <th scope="col">Prénom</th>
                      <th scope="col">N° étudiant ou GitHub</th>
                      <th scope="col">Groupe</th>
                      <th scope="col">Remarque</th>
                    </tr>
                  </thead>
                  <tbody>
                    {apercu.map((l) => (
                      <tr key={l.ligne} className={clsx(l.action === "erreur" && styles.ligneErreur)}>
                        <td>
                          <span
                            className={
                              l.action === "erreur" ? styles.consentementNon : l.action === "modification" ? styles.actionModification : styles.consentementOui
                            }
                          >
                            {l.action === "erreur" ? "✕" : l.action === "modification" ? "✎" : "+"} {fini && l.action !== "erreur" ? "Fait" : LIBELLE[l.action]}
                          </span>
                        </td>
                        <th scope="row">
                          <Valeur avant={l.avant?.nom} apres={l.nom} />
                        </th>
                        <td>
                          <Valeur avant={l.avant?.prenom} apres={l.prenom} />
                        </td>
                        <td className={styles.numero}>
                          {l.loginGithub ? (
                            <>
                              <span className={styles.loginGithub}>GitHub {l.loginGithub}</span>
                              <span className={styles.badgeTest}>Test</span>
                            </>
                          ) : (
                            l.noEtudiant
                          )}
                        </td>
                        <td>{l.groupe}</td>
                        <td className={styles.remarque}>{l.erreur ? `Ligne ${l.ligne} : ${l.erreur}` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <div className={styles.actions}>
          {fini ? (
            <button type="button" className="button button--primary" onClick={fermer}>
              Fermer
            </button>
          ) : (
            <button type="button" className="button button--primary" disabled={!aAppliquer.length || envoi === "envoi"} onClick={() => void appliquer()}>
              {envoi === "envoi" ? "Enregistrement…" : aAppliquer.length ? `Appliquer : ${resume}` : "Rien à appliquer"}
            </button>
          )}
          {!fini && (
            <button type="button" className="button button--secondary" onClick={fermer}>
              Annuler
            </button>
          )}
          <span className={styles.espace} />
          {lignesErreur.length > 0 && (
            <button type="button" className={styles.lienBouton} onClick={() => telechargerXlsx("etudiants-en-erreur.xlsx", "Erreurs", versTableau(lignesErreur, true))}>
              Télécharger les {lignesErreur.length} lignes en erreur
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
