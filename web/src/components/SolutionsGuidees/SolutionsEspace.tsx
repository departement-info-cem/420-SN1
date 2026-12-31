import React, { type JSX, useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import { LIEN_JOURNAL } from "../EspaceEtudiant/liens";
import { ancreRencontre } from "./ancre";
import { solutionsGuidees, type Solution } from "./donnees";
import styles from "./styles.module.css";

/**
 * Solutions guidées de la page /mon-espace/solutions (lien depuis /mon-espace) : seul accès aux solutions des exercices.
 * Chaque ouverture d'une solution par un étudiant est journalisée (journalisation/{auto}, type
 * « consultation-solution »), lisible par les enseignants de son groupe. Les consultations des enseignants
 * ne sont pas journalisées.
 *
 * L'ancre #solutions-rNN (voir ancre.ts, lien du message des rencontres) ouvre la liste de cette rencontre.
 */
export default function SolutionsEspace(): JSX.Element {
  const { uid, identifiant, role } = useCompte();
  const enseignant = role === "enseignant";
  // PDF du site (/pdf/…) : préfixe du site (baseUrl), comme les liens Markdown des pages.
  const { withBaseUrl } = useBaseUrlUtils();
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [consultees, setConsultees] = useState<Set<string>>(() => new Set());

  // Arrivée par le lien d'une rencontre : on ouvre sa liste et on la montre.
  useEffect(() => {
    const lire = () => {
      const ancre = decodeURIComponent(window.location.hash.slice(1));
      if (!solutionsGuidees.some((r) => ancreRencontre(r.rencontre) === ancre)) return;
      setOuverte(ancre);
      requestAnimationFrame(() => document.getElementById(ancre)?.scrollIntoView({ block: "start" }));
    };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, []);

  const consulter = (rencontre: number, solution: Solution) => {
    setConsultees((avant) => new Set(avant).add(solution.id));
    if (enseignant || !uid || !identifiant) return;
    // Le lien s'ouvre sans attendre : Firestore envoie l'événement en arrière-plan (et réessaie au besoin).
    void chargerServices()
      .then((services) =>
        services.journaliser(uid, identifiant, {
          type: "consultation-solution",
          details: { rencontre, solution: solution.id },
        }),
      )
      .catch(() => {
        // Journal indisponible (réseau) : la consultation n'est pas bloquée.
      });
  };

  return (
    <section className={styles.espace} aria-labelledby="solutions-guidees">
      <h1 id="solutions-guidees" className={styles.espaceTitre}>
        <span aria-hidden="true">📺</span> Solutions guidées pas à pas
      </h1>
      <p>
        Chaque solution reprend un exercice étape par étape et récapitule la matière et les concepts de la rencontre.
        Ouvre-la <strong>après avoir vraiment tenté l'exercice</strong> : pour valider ta démarche, ou pour repartir
        après être resté bloqué un bon moment. Et n'oublie pas que ton enseignant·e est là pour t'aider : une question
        posée en classe, pendant ses disponibilités ou par Teams vaut souvent mieux qu'une solution.
      </p>
      <p className={styles.transparence}>
        {enseignant ? (
          <>
            <span aria-hidden="true">ℹ️</span> Les étudiant·es voient la même liste. Chacune de leurs consultations est
            journalisée; les tiennes ne le sont pas.
          </>
        ) : (
          <>
            <span aria-hidden="true">ℹ️</span> Chaque solution que tu ouvres est notée dans ton <Link to={LIEN_JOURNAL}>journal du cours</Link>, que
            ton enseignant·e peut consulter pour mieux t'accompagner.
          </>
        )}
      </p>

      {solutionsGuidees.map((r) => {
        const ancre = ancreRencontre(r.rencontre);
        const nombre = r.sections.reduce((n, s) => n + s.solutions.filter((x) => x.url).length, 0);
        return (
          <details
            key={r.rencontre}
            id={ancre}
            className={styles.rencontre}
            open={ouverte === ancre}
            onToggle={(e) => {
              const ouvert = (e.currentTarget as HTMLDetailsElement).open;
              setOuverte((avant) => (ouvert ? ancre : avant === ancre ? null : avant));
            }}
          >
            <summary>
              <span className={styles.rencontreTitre}>
                Rencontre {r.rencontre} · {r.titre}
              </span>
              <span className={styles.rencontreNombre}>
                {nombre} solution{nombre > 1 ? "s" : ""}
              </span>
            </summary>
            {r.sections.map((section) => (
              <div key={section.titre} className={styles.section}>
                <h3 className={styles.sectionTitre}>
                  <span aria-hidden="true">{section.icone}</span> {section.titre}
                </h3>
                <ul className={styles.liste}>
                  {section.solutions.map((s) => (
                    <li key={s.id}>
                      {s.url ? (
                        <a
                          href={s.url.startsWith("/") ? withBaseUrl(s.url) : s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => consulter(r.rencontre, s)}
                          // Clic du milieu (nouvel onglet) : c'est aussi une consultation.
                          onAuxClick={(e) => e.button === 1 && consulter(r.rencontre, s)}
                        >
                          <span aria-hidden="true">{s.format === "pdf" ? "📄" : "▶️"}</span> {s.titre}
                          {s.format === "pdf" && <span className={styles.format}> (PDF)</span>}
                          <span className={styles.srOnly}> (s'ouvre dans un nouvel onglet)</span>
                        </a>
                      ) : (
                        <span className={styles.aVenir}>
                          <span aria-hidden="true">⏳</span> {s.titre} <em>(à venir)</em>
                        </span>
                      )}
                      {consultees.has(s.id) && <span className={styles.consultee}> · ouverte</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        );
      })}
    </section>
  );
}
