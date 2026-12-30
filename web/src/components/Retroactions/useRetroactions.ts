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
 * Rétroactions de la visionneuse enseignant·e, en temps réel : le cache est affiché tout de suite, puis seules celles
 * modifiées depuis la dernière visite sont écoutées (ecouterRetroactions, ../Compte/services.ts).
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
      arreter = services.ecouterRetroactions(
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
  // lues qu'à ce moment (une lecture par auteur, même si d'autres rétroactions arrivent ensuite).
  const demandees = useRef<{ cle: unknown; pseudos: Set<string> }>({ cle: null, pseudos: new Set() });
  const cle = useCleDeverrouillee();
  const version = useVersionIdentites();
  const pseudos = [...new Set(etat.retroactions.map((r) => r.identifiant).filter(estChiffrable))].sort().join(",");
  useEffect(() => {
    if (!cle || !pseudos) return;
    if (demandees.current.cle !== cle) demandees.current = { cle, pseudos: new Set() };
    const deja = demandees.current.pseudos;
    const nouveaux = pseudos.split(",").filter((p) => !deja.has(p));
    nouveaux.forEach((p) => deja.add(p));
    if (nouveaux.length) void chargerServices().then((s) => s.lireIdentitesEtudiants(nouveaux));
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