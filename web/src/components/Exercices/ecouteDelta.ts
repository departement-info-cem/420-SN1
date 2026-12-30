/**
 * Écoute des exercices de l'étudiant·e avec le moins de lectures Firestore possible : les exercices déjà lus viennent
 * du cache IndexedDB (aucune lecture), et on n'écoute que ceux modifiés depuis la dernière date vue (majLe > date).
 * Sans cela, toute la sous-collection est refacturée dès que l'absence dépasse 30 minutes.
 *
 * Une copie locale (localStorage) retient les identifiants vus et la plus grande date majLe. Lecture complète si elle
 * manque, si le cache n'a plus tous les documents (déconnexion, éviction) ou après DUREE_COPIE : la requête delta ne
 * voit pas les documents supprimés. Toute écriture d'un exercice doit donc mettre majLe à jour.
 * `compter` (facultatif) le vérifie à chaque visite : s'il n'y a pas le même nombre de documents sur le serveur, tout est relu.
 *
 * Sert aussi aux questionnaires (carte des notions) et aux rétroactions vues par les enseignant·es.
 * Module sans dépendance à Firebase (voir ecouterExercices, ../Compte/services.ts), pour être testé seul.
 */

/** Au-delà, tout est relu. */
export const DUREE_COPIE = 7 * 24 * 3600 * 1000;

export interface CopieExercices {
  ids: string[];
  /** Plus grande date majLe vue (ms) : point de départ du prochain delta. */
  vu: number;
  /** Date de la dernière lecture complète (ms). */
  completeLe: number;
}

export interface DocLu {
  id: string;
  data: () => Record<string, unknown>;
}

export interface Changement {
  type: "added" | "modified" | "removed";
  doc: DocLu;
}

export interface SourceExercices {
  lireCopie: () => CopieExercices | null;
  ecrireCopie: (copie: CopieExercices) => void;
  lireCache: () => Promise<DocLu[]>;
  /** depuis null : toute la sous-collection. duServeur : la réponse est confirmée par le serveur. */
  ecouter: (
    depuis: number | null,
    rappel: (changements: Changement[], duServeur: boolean) => void,
    erreur: (erreur: unknown) => void,
  ) => () => void;
  maintenant: () => number;
  /** Date de la dernière écriture d'un document (« majLe » par défaut). */
  champDate?: string;
  /** Nombre de documents sur le serveur (une lecture par tranche de 1000). */
  compter?: () => Promise<number>;
}

function millisDe(valeur: unknown): number {
  const v = valeur as { toMillis?: () => number } | null | undefined;
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
}

export function ecouterDelta<T>(
  source: SourceExercices,
  normaliser: (donnees: unknown) => T | null,
  rappel: (exercices: Map<string, T>) => void,
  erreur: (erreur: unknown) => void,
): () => void {
  const exercices = new Map<string, T>();
  const ids = new Set<string>();
  let vu = 0;
  let arrete = false;
  let arreter = () => {};

  const placer = (d: DocLu) => {
    const donnees = d.data();
    ids.add(d.id);
    vu = Math.max(vu, millisDe(donnees[source.champDate ?? "majLe"]));
    const exercice = normaliser(donnees);
    if (exercice) exercices.set(d.id, exercice);
    else exercices.delete(d.id); // non conforme : affiché comme non commencé
  };

  const demarrer = async () => {
    let copie = source.lireCopie();
    if (copie && source.maintenant() - copie.completeLe >= DUREE_COPIE) copie = null;
    if (copie) {
      const cache = await source.lireCache().catch(() => [] as DocLu[]);
      const presents = new Set(cache.map((d) => d.id));
      if (copie.ids.every((id) => presents.has(id))) {
        cache.forEach(placer);
        vu = Math.max(vu, copie.vu);
      } else copie = null;
    }
    if (arrete) return;

    // Aucune date connue : la requête delta manquerait des documents, on écoute tout.
    const depuis = copie && vu > 0 ? vu : null;
    if (depuis !== null) rappel(new Map(exercices));
    ecouter(depuis, depuis === null ? source.maintenant() : copie!.completeLe);
  };

  const ecouter = (depuis: number | null, completeLe: number) => {
    let affiche = depuis !== null;
    let verifie = depuis === null || !source.compter;
    arreter = source.ecouter(
      depuis,
      (changements, duServeur) => {
        for (const c of changements) {
          if (c.type === "removed") {
            ids.delete(c.doc.id);
            exercices.delete(c.doc.id);
          } else placer(c.doc);
        }
        // Une réponse partielle du cache ne doit jamais passer pour une copie complète.
        if (duServeur) source.ecrireCopie({ ids: [...ids], vu, completeLe });
        if (!affiche || changements.length > 0) {
          affiche = true;
          rappel(new Map(exercices));
        }
        if (duServeur && !verifie) {
          verifie = true;
          source.compter!().then(
            (n) => {
              if (arrete || n === ids.size) return;
              // Des documents ont été supprimés : on repart de zéro (l'affichage reste jusqu'à la réponse).
              arreter();
              exercices.clear();
              ids.clear();
              vu = 0;
              ecouter(null, source.maintenant());
            },
            () => {}, // vérifié à la prochaine visite
          );
        }
      },
      erreur,
    );
  };

  demarrer().catch((e) => !arrete && erreur(e));
  return () => {
    arrete = true;
    arreter();
  };
}
