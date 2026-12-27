import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { normaliser, type Retroaction } from "./donnees";
import { identiteDe, useCleDeverrouillee, useVersionIdentites } from "../Identites/magasin";
import { estAliasTest, estPseudonyme, numeroDe } from "../Identites/numeros";

const estChiffrable = (identifiant: string): boolean => estPseudonyme(identifiant) || estAliasTest(identifiant);

export interface EtatRetroactions {
  retroactions: Retroaction[];
  chargement: boolean;
  erreur: string | null;
  /** Heure de la dernière mise à jour reçue de Firestore. */
  synchro: number | null;
  /** Resynchronisation complète (bouton « Actualiser ») : vide la copie locale et relit tout. */
  actualiser: () => void;
}

/**
 * Charge la visionneuse enseignant·e : la copie locale (localStorage) est servie immédiatement,
 * puis une requête delta (rétroactions modifiées depuis la dernière visite) la complète. Plus d'écoute en
 * continu de toute la collection : chaque visite ne coûte qu'une petite requête delta, souvent vide.
 * Les rétroactions des enseignants (envoyées avant qu'elles leur soient interdites) sont écartées.
 */
export function useRetroactions(): EtatRetroactions {
  const [etat, setEtat] = useState<EtatRetroactions>({
    retroactions: [],
    chargement: true,
    erreur: null,
    synchro: null,
    actualiser: () => {},
  });
  const servicesRef = useRef<Awaited<ReturnType<typeof chargerServices>> | null>(null);
  const [rechargement, setRechargement] = useState(0);

  const actualiser = useCallback(() => {
    servicesRef.current?.effacerCopieVueRetroactions();
    setEtat((precedent) => ({ ...precedent, chargement: true }));
    setRechargement((n) => n + 1);
  }, []);

  useEffect(() => {
    let actif = true;
    let arreter: (() => void) | null = null;
    void chargerServices().then(async (services) => {
      servicesRef.current = services;
      const enseignants = await services.lireCourrielsEnseignants().catch(() => new Set<string>());
      if (!actif) return;
      arreter = services.chargerRetroactionsEnseignants(
        (documents) =>
          setEtat({
            retroactions: documents
              .map(normaliser)
              .filter((r): r is Retroaction => r !== null && !enseignants.has(r.identifiant)),
            chargement: false,
            erreur: null,
            synchro: Date.now(),
            actualiser,
          }),
        (erreur) => {
          console.error("Lecture des rétroactions impossible :", erreur);
          const code = (erreur as { code?: string })?.code;
          setEtat((precedent) => ({
            ...precedent,
            chargement: false,
            erreur:
              code === "permission-denied"
                ? "Accès refusé : les rétroactions sont réservées aux enseignant·es."
                : "Impossible de charger les rétroactions. Réessaie plus tard.",
          }));
        },
      );
    });
    return () => {
      actif = false;
      arreter?.();
    };
  }, [rechargement, actualiser]);

  // Auteur affiché : « Nom, Prénom (N°) » une fois la clé saisie, sinon « 🔒 chiffré », jamais l'identifiant. Les identités ne sont
  // lues qu'à ce moment (une lecture par auteur).
  const cle = useCleDeverrouillee();
  const version = useVersionIdentites();
  const pseudos = [...new Set(etat.retroactions.map((r) => r.identifiant).filter(estChiffrable))].sort().join(",");
  useEffect(() => {
    if (cle && pseudos) void chargerServices().then((s) => s.lireIdentitesEtudiants(pseudos.split(",")));
  }, [cle, pseudos]);
  const retroactions = useMemo(
    () =>
      etat.retroactions.map((r) => {
        if (!estChiffrable(r.identifiant)) return r;
        const i = identiteDe(r.identifiant);
        return { ...r, auteur: i ? `${i.nom}, ${i.prenom} (${numeroDe(r.identifiant)})` : numeroDe(r.identifiant) };
      }),
    [etat.retroactions, version],
  );

  return { ...etat, retroactions };
}