/**
 * Porte d'évaluation (PLAN-EVALUATIONS.md § 5), montée sur toutes les pages (src/theme/Root.tsx).
 *
 * Pendant une séance active, une machine qui ouvre le site est envoyée vers la page d'évaluation (/evaluation).
 * Plusieurs séances peuvent être en cours (seances.ts).
 *  - Site public : seul·e un·e étudiant·e connecté·e est envoyé·e, vers la séance de son groupe. Un visiteur sans
 *    compte ne charge pas Firebase et ne lit rien.
 *  - Serveur local (localhost ou adresse IP : contexte.ts) : avant la connexion aussi, la machine suit la séance
 *    lancée depuis la même adresse.
 * Exceptions :
 *  - un·e enseignant·e;
 *  - une machine exclue par l'enseignant·e (« faire quitter »);
 *  - un·e étudiant·e qui a déjà soumis cette évaluation.
 */
import { useEffect, useState } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { useHistory, useLocation } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import { contexteCourant } from "./contexte";
import { chargerEvaluations, idMachine, lireSeanceChoisie, lireSortie } from "./local";
import { seanceDuLocal, seancePourEtudiant } from "./seances";
import type { Session } from "./types";

export default function PorteEvaluation(): null {
  const compte = useCompte();
  const { pathname } = useLocation();
  const history = useHistory();
  const page = useBaseUrl("/evaluation");
  const [{ enClasse, hote }] = useState(contexteCourant);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [exclue, setExclue] = useState(false);
  const [soumis, setSoumis] = useState(false);
  const [sortie, setSortie] = useState(0);

  const etudiant = compte.statut === "connecte" && compte.role === "etudiant";
  // Sur le site public, on n'écoute que pour un·e étudiant·e connecté·e.
  const ecouter = !compte.horsLigne && (enClasse || etudiant);

  // Charge Firebase et écoute la séance.
  useEffect(() => {
    if (!ecouter) return undefined;
    if (enClasse) compte.demarrer();
    let arreter: (() => void) | undefined;
    let annule = false;
    void chargerEvaluations().then((s) => {
      if (!annule) arreter = s.ecouterSessions(setSessions, () => setSessions([]));
    });
    const relire = () => setSortie((n) => n + 1);
    window.addEventListener("sn1-eval-sortie", relire);
    return () => {
      annule = true;
      arreter?.();
      window.removeEventListener("sn1-eval-sortie", relire);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ecouter]);

  const session = etudiant ? seancePourEtudiant(sessions, compte.groupe, lireSeanceChoisie(compte.uid)) : enClasse ? seanceDuLocal(sessions, hote) : null;

  // Machine exclue ?
  useEffect(() => {
    setExclue(false);
    if (!session || !etudiant) return undefined;
    let arreter: (() => void) | undefined;
    void chargerEvaluations().then((s) => {
      arreter = s.ecouterMachine(idMachine(), (m) => setExclue(!!m && m.session === session.id && m.exclue));
    });
    return () => arreter?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, etudiant]);

  // Déjà soumis ?
  useEffect(() => {
    setSoumis(false);
    if (!session || !etudiant || !compte.uid) return;
    void chargerEvaluations()
      .then((s) => s.dejaSoumis(session.evaluation, compte.uid!))
      .then(setSoumis)
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, etudiant, compte.uid, sortie]);

  useEffect(() => {
    if (!session || session.statut !== "active") return;
    if (compte.statut === "inactif" || compte.statut === "chargement") return;
    if (compte.role === "enseignant") return;
    if (exclue || soumis || lireSortie(session.id)) return;
    if (pathname === page || pathname.startsWith(`${page}/`)) return;
    history.replace(page);
  }, [session, compte.statut, compte.role, exclue, soumis, sortie, pathname, page, history]);

  return null;
}
