import React, { useEffect, useMemo, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useHistory, useLocation } from "@docusaurus/router";
import sidebarDocs from "../MainDocsGrid/sidebarDocs";
import CarteProfil from "../Compte/CarteProfil";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import { delai } from "../EspaceEtudiant/accueil";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import { signalerErreur } from "../Erreurs/signalerErreur";
import ex from "../Exercices/Exercices.module.css";
import { estCompteTest } from "../Exercices/groupe";
import { useExclureTests } from "../MesGroupes/useExclureTests";
import { useSuivi } from "../Exercices/useSuivi";
import { formaterDateLongue } from "../MonGroupe";
import { dateDuJour } from "../NavigationRapide/navigationRapide";
import { RENCONTRES } from "../Notions/rencontres";
import LienSolutions from "../SolutionsGuidees/LienSolutions";
import AvisServeurs from "../Serveurs/AvisServeurs";
import { ilYA } from "../Validation/validation";
import CarteEvaluations from "./CarteEvaluations";
import ComparerGroupes from "./ComparerGroupes";
import PreparerCours from "./PreparerCours";
import { enumerer, rencontreCommune, situationsDe } from "./apercu";
import { useAValider, useCatalogue } from "./useAValider";
import styles from "./Apercu.module.css";

const majuscule = (t: string): string => t.replace(/^./, (l) => l.toUpperCase());

/** Accueil de l'espace enseignant (/mon-espace) : préparer le prochain cours, puis ce qui attend une action. */
export default function AccueilEnseignant(): JSX.Element {
  const { uid, identifiant, groupes, rafraichirAutorisation } = useCompte();
  // Groupes assignés aujourd'hui (écran 18) : vus sans se déconnecter.
  useEffect(() => rafraichirAutorisation(), [rafraichirAutorisation]);
  // Lien « solutions guidées » d'une rencontre; autrement, elles sont dans le menu latéral (l'encadré s'adresse aux étudiant·es).
  const [versSolutions] = useState(() => new URLSearchParams(window.location.search).has("solutions-rencontre"));
  const aujourdhui = majuscule(formaterDateLongue(dateDuJour()));
  return (
    <div className={clsx(ex.carte, styles.page)}>
      {groupes?.length ? (
        <Apercu prof={uid!} identifiant={identifiant!} groupes={groupes} aujourdhui={aujourdhui} />
      ) : (
        <>
          <CarteProfil accueil={aujourdhui} />
          <section className={styles.bloc}>
            <h2>Aucun groupe pour l'instant</h2>
            <p>Aucun groupe n'est associé à ton autorisation. Un·e administrateur·trice peut t'en assigner.</p>
          </section>
        </>
      )}
      {versSolutions && <LienSolutions />}
    </div>
  );
}

function Apercu({ prof, identifiant, groupes, aujourdhui }: { prof: string; identifiant: string; groupes: string[]; aujourdhui: string }): JSX.Element {
  const jour = dateDuJour();
  const { search, pathname } = useLocation();
  const history = useHistory();
  const catalogue = useCatalogue();
  const { etats, reessayer } = useSuivi(prof, groupes);
  const [exclureTests] = useExclureTests();
  const parGroupe = useMemo(
    () => new Map(groupes.map((g) => [g, (etats[g]?.etudiants ?? []).filter((e) => !exclureTests || !estCompteTest(e))])),
    [etats, groupes, exclureTests],
  );
  const situations = useMemo(() => situationsDe(sidebarDocs, groupes, (g) => parGroupe.get(g) ?? [], RENCONTRES, jour), [groupes, parGroupe, jour]);
  const demande = new URLSearchParams(search).get("groupe");
  const choisie = situations.find((s) => s.groupe === demande) ?? situations[0];
  const commune = rencontreCommune(situations);
  const pret = groupes.every((g) => etats[g]?.pret);
  const prochaine = situations[0].prochaine;
  const ordre = useMemo(() => [...groupes].sort(), [groupes]);
  const etudiantsOrdonnes = useMemo(() => ordre.map((g) => parGroupe.get(g) ?? []), [ordre, parGroupe]);

  return (
    <>
      <CarteProfil accueil={`${aujourdhui}. ${prochaine?.date ? `Ton prochain cours est ${delai(prochaine.date, jour)}.` : ""}`} />
      <BandeauSynchro etats={etats} groupes={groupes} reessayer={reessayer} />
      <PreparerCours
        // Dans l'adresse : revenir d'une autre page retrouve le même groupe.
        choisir={(g) => history.replace(`${pathname}?groupe=${encodeURIComponent(g)}`)}
        situations={situations}
        choisie={choisie}
        etudiants={parGroupe.get(choisie.groupe) ?? []}
        pret={!!etats[choisie.groupe]?.pret}
        catalogue={catalogue}
      />
      <div className={styles.rangee}>
        <Attente prof={prof} groupes={groupes} jamais={pret ? ordre.map((g) => [g, (parGroupe.get(g) ?? []).filter((e) => !e.uid).length] as const) : null} />
        <CarteEvaluations identifiant={identifiant} situations={situations} />
      </div>
      {commune && <ComparerGroupes rencontre={commune} groupes={ordre} etudiants={etudiantsOrdonnes} pret={pret} catalogue={catalogue} />}
    </>
  );
}

const JOURS_AVIS = 7;

/** Avis des 7 derniers jours sur les pages du cours : un compte (une lecture), sans lire les avis. null : en lecture ou illisible. */
function useAvisRecents(): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let actif = true;
    void chargerServices()
      .then((s) => s.compterRetroactionsDepuis(Date.now() - JOURS_AVIS * 86_400_000))
      .then((c) => actif && setN(c))
      .catch((e) => signalerErreur("enseignant.avis", e, { annonce: false }));
    return () => {
      actif = false;
    };
  }, []);
  return n;
}

/** « Ça attend après toi ». `jamais` : personnes jamais connectées, par groupe; null tant que les groupes chargent. */
function Attente({ prof, groupes, jamais }: { prof: string; groupes: string[]; jamais: (readonly [string, number])[] | null }): JSX.Element {
  const valider = useAValider(prof, groupes);
  const avis = useAvisRecents();
  const absents = jamais?.filter(([, n]) => n > 0) ?? [];
  const nbAbsents = absents.reduce((t, [, n]) => t + n, 0);
  const ligne = (cle: string, n: number, titre: string, detail: string, action: ReactNode) => (
    <li key={cle}>
      <strong className={styles.nombre}>{n}</strong>
      <div className={styles.etire}>
        <strong>{titre}</strong>
        <div className={styles.discret}>{detail}</div>
      </div>
      {action}
    </li>
  );
  const taches = [
    !!valider?.n &&
      ligne(
        "valider",
        valider.n,
        `Rétroaction${valider.n > 1 ? "s" : ""} à valider`,
        valider.plusAncienne ? `La plus ancienne attend depuis ${ilYA(valider.plusAncienne, Date.now())}` : "L'étudiant·e les voit après ta validation",
        <Link className="button button--primary button--sm" to="/mon-espace/remarques-a-valider">
          Valider
        </Link>,
      ),
    !!avis &&
      ligne(
        "avis",
        avis,
        `Avis sur les pages du cours`,
        `Depuis ${JOURS_AVIS} jours, tous les groupes du cours`,
        <Link className="button button--secondary button--sm" to="/mon-espace/retroactions">
          Lire
        </Link>,
      ),
    nbAbsents > 0 &&
      ligne(
        "absents",
        nbAbsents,
        `Étudiant·e${nbAbsents > 1 ? "s" : ""} jamais connecté·e${nbAbsents > 1 ? "s" : ""}`,
        `${absents.length > 1 ? "Groupes" : "Groupe"} ${enumerer(absents.map(([g]) => g))}`,
        <Link className="button button--secondary button--sm" to="/mon-espace/gestion-etudiants">
          Voir
        </Link>,
      ),
  ].filter(Boolean);
  return (
    <section className={styles.bloc} aria-labelledby="h-attente">
      <h2 id="h-attente">Ça attend après toi</h2>
      <AvisServeurs />
      {taches.length > 0 && <ul className={styles.taches}>{taches}</ul>}
      {!valider || !jamais ? (
        <p className={styles.discret} role="status">
          Chargement de tes groupes…
        </p>
      ) : (
        taches.length === 0 && <p>Rien pour l'instant.</p>
      )}
    </section>
  );
}
