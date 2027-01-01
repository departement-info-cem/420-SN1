import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { NOTE_MAX, THEMES, THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import {
  CLE_LOCALE_ANCIENNE,
  aideMemoireVide,
  normaliser,
  nouvelId,
  type AideMemoire,
  type Element,
} from "./stockage";
import { avecNotes, memesNotes, normaliserNotes, notesAffichees, notesApres, notesDe, type Notes } from "./notes";
import type { BlocageNotes } from "../Evaluations/blocageNotes";

/**
 * État de l'enregistrement dans Firestore :
 * - inactif : rien à enregistrer depuis l'ouverture de la page
 * - enCours : modification en attente ou en cours d'envoi
 * - enregistre : dernière modification confirmée par le serveur
 * - erreur : l'envoi a échoué (nouvel essai automatique si l'erreur est passagère)
 */
export type EtatEnregistrement = "inactif" | "enCours" | "enregistre" | "erreur";

export interface ActionsAideMemoire {
  /** Une personne autorisée est connectée : l'aide-mémoire est offert (menu, boutons 📌, page). */
  disponible: boolean;
  /** La feuille de la personne connectée a été lue (faux sans session, pendant le chargement ou en cas d'erreur). */
  pret: boolean;
  /** La feuille n'a pas pu être lue : code de l'erreur Firestore (ex. « permission-denied »), sinon null. */
  erreurChargement: string | null;
  enregistrement: EtatEnregistrement;
  aideMemoire: AideMemoire;
  nombre: number;
  estEpingle(ref: string): boolean;
  /** Ajoute le bloc à la section « À classer », ou le retire s'il y est déjà. */
  basculer(ref: string): void;
  retirer(ref: string): void;
  deplacerElement(ref: string, sectionId: string, index: number): void;
  /** Les blocs de la section retournent dans « À classer ». */
  supprimerSection(sectionId: string): void;
  deplacerSection(sectionId: string, decalage: -1 | 1): void;
  /** Place la section à cette position parmi les sections thématiques (« À classer » reste en tête). */
  placerSection(sectionId: string, index: number): void;
  /** Trie les sections thématiques selon l'ordre de la matière (ordre de THEMES). */
  trierSections(): void;
  /** Range chaque bloc dans la section de son thème (créée au besoin, à la fin). */
  classer(paires: { ref: string; theme: string }[]): void;
  /** Remplace toutes les parties masquées du bloc. */
  definirMasques(ref: string, masques: string[]): void;
  definirNote(ref: string, note: string): void;
  /** Bascule entre pleine largeur et demi-largeur. */
  basculerLargeur(ref: string): void;
  vider(): void;
  /** Retire les sections thématiques vides (appelé à la fin d'un glisser-déposer). */
  retirerSectionsVides(): void;
  /**
   * Notes personnelles, enregistrées à part (notes.ts). « bloquees » : période d'examen, elles sont en lecture seule.
   * Elles ne sont lues qu'après `demanderNotes` (page « Mon aide-mémoire »), pas sur chaque page du site.
   */
  etatNotes: "chargement" | "modifiables" | "bloquees" | "erreur";
  demanderNotes(): void;
  /** Présent seulement dans l'essai guidé de la rencontre 2 (Essai/) : rien n'est enregistré. */
  essai?: SuiviEssai;
}

/** Ce que les composants de la feuille échangent avec l'essai guidé. */
export interface SuiviEssai {
  mode: "organiser" | "consulter";
  changerMode(mode: "organiser" | "consulter"): void;
  /** Panneau d'un bloc ouvert ou fermé (état local d'ElementFeuille). */
  surPanneau(ref: string, panneau: "masquage" | "note", ouvert: boolean): void;
  surRecherche(terme: string, nbResultats: number): void;
}

export const Contexte = createContext<ActionsAideMemoire | null>(null);

function modifierElement(a: AideMemoire, ref: string, f: (e: Element) => Element): AideMemoire {
  return {
    ...a,
    sections: a.sections.map((s) => ({ ...s, elements: s.elements.map((e) => (e.ref === ref ? f(e) : e)) })),
  };
}

function sansElement(a: AideMemoire, ref: string): AideMemoire {
  return { ...a, sections: a.sections.map((s) => ({ ...s, elements: s.elements.filter((e) => e.ref !== ref) })) };
}

type Modifier = (f: (a: AideMemoire) => AideMemoire, garderVides?: boolean) => void;

/** Résultat d'une modification : les sections thématiques vides sont retirées, sauf si `garderVides`. */
export function appliquer(a: AideMemoire, f: (a: AideMemoire) => AideMemoire, garderVides = false): AideMemoire {
  const modifie = f(a);
  return {
    ...modifie,
    sections: garderVides
      ? modifie.sections
      : modifie.sections.filter((s) => s.id === THEME_A_CLASSER || s.elements.length > 0),
    modifieLe: Date.now(),
  };
}

/** Lecture et modifications de la feuille, communes à la vraie feuille et à l'essai guidé (Essai/). */
export function creerActions(
  aideMemoire: AideMemoire,
  modifier: Modifier
): Omit<ActionsAideMemoire, "disponible" | "pret" | "erreurChargement" | "enregistrement" | "etatNotes" | "demanderNotes" | "essai"> {
  const refs = new Set(aideMemoire.sections.flatMap((s) => s.elements.map((e) => e.ref)));
  return {
    aideMemoire,
    nombre: refs.size,
    estEpingle: (ref) => refs.has(ref),
    basculer: (ref) =>
      modifier((a) => {
        if (a.sections.some((s) => s.elements.some((e) => e.ref === ref))) return sansElement(a, ref);
        return {
          ...a,
          sections: a.sections.map((s) =>
            s.id === THEME_A_CLASSER ? { ...s, elements: [...s.elements, { ref, masques: [], note: "", demi: false }] } : s
          ),
        };
      }),
    retirer: (ref) => modifier((a) => sansElement(a, ref)),
    deplacerElement: (ref, sectionId, index) =>
      modifier((a) => {
        const element = a.sections.flatMap((s) => s.elements).find((e) => e.ref === ref);
        if (!element) return a;
        const sans = sansElement(a, ref);
        return {
          ...sans,
          sections: sans.sections.map((s) => {
            if (s.id !== sectionId) return s;
            const elements = [...s.elements];
            elements.splice(Math.max(0, Math.min(index, elements.length)), 0, element);
            return { ...s, elements };
          }),
        };
      }, true),
    supprimerSection: (sectionId) =>
      modifier((a) => {
        if (sectionId === THEME_A_CLASSER) return a;
        const supprimee = a.sections.find((s) => s.id === sectionId);
        return {
          ...a,
          sections: a.sections
            .filter((s) => s.id !== sectionId)
            .map((s) => (s.id === THEME_A_CLASSER ? { ...s, elements: [...s.elements, ...(supprimee?.elements ?? [])] } : s)),
        };
      }),
    deplacerSection: (sectionId, decalage) =>
      modifier((a) => {
        // Parmi les sections thématiques : « À classer » reste en tête.
        const tete = a.sections.filter((s) => s.id === THEME_A_CLASSER);
        const autres = a.sections.filter((s) => s.id !== THEME_A_CLASSER);
        const i = autres.findIndex((s) => s.id === sectionId);
        const j = i + decalage;
        if (i < 0 || j < 0 || j >= autres.length) return a;
        [autres[i], autres[j]] = [autres[j], autres[i]];
        return { ...a, sections: [...tete, ...autres] };
      }),
    placerSection: (sectionId, index) =>
      modifier((a) => {
        const tete = a.sections.filter((s) => s.id === THEME_A_CLASSER);
        const autres = a.sections.filter((s) => s.id !== THEME_A_CLASSER);
        const i = autres.findIndex((s) => s.id === sectionId);
        if (i < 0) return a;
        const [section] = autres.splice(i, 1);
        autres.splice(Math.max(0, Math.min(index, autres.length)), 0, section);
        return { ...a, sections: [...tete, ...autres] };
      }),
    trierSections: () =>
      modifier((a) => {
        const rang = (theme: string) => {
          const i = THEMES.findIndex((t) => t.cle === theme);
          return i < 0 ? THEMES.length : i;
        };
        const tete = a.sections.filter((s) => s.id === THEME_A_CLASSER);
        const autres = a.sections.filter((s) => s.id !== THEME_A_CLASSER).sort((x, y) => rang(x.theme) - rang(y.theme));
        return { ...a, sections: [...tete, ...autres] };
      }),
    classer: (paires) =>
      modifier((a) => {
        let resultat = a;
        for (const { ref, theme } of paires) {
          const element = resultat.sections.flatMap((s) => s.elements).find((e) => e.ref === ref);
          if (!element || theme === THEME_A_CLASSER) continue;
          resultat = sansElement(resultat, ref);
          let cible = resultat.sections.find((s) => s.theme === theme && s.id !== THEME_A_CLASSER);
          if (!cible) {
            cible = { id: nouvelId(), theme, elements: [] };
            resultat = { ...resultat, sections: [...resultat.sections, cible] };
          }
          const id = cible.id;
          resultat = {
            ...resultat,
            sections: resultat.sections.map((s) => (s.id === id ? { ...s, elements: [...s.elements, element] } : s)),
          };
        }
        return resultat;
      }),
    definirMasques: (ref, masques) => modifier((a) => modifierElement(a, ref, (e) => ({ ...e, masques: [...new Set(masques)] }))),
    basculerLargeur: (ref) => modifier((a) => modifierElement(a, ref, (e) => ({ ...e, demi: !e.demi }))),
    definirNote: (ref, note) => modifier((a) => modifierElement(a, ref, (e) => ({ ...e, note: note.slice(0, NOTE_MAX) }))),
    vider: () => modifier(() => aideMemoireVide()),
    retirerSectionsVides: () => modifier((a) => a),
  };
}

/** Délai sans modification avant l'envoi : une rafale de changements (note tapée, glisser) = une seule écriture. */
const DELAI_ENVOI = 2000;
/** Nouvel essai après une erreur passagère (réseau). */
const DELAI_NOUVEL_ESSAI = 5000;
/** Erreurs qui ne se régleront pas d'elles-mêmes : pas de nouvel essai. */
const ERREURS_DEFINITIVES = new Set(["permission-denied", "unauthenticated", "invalid-argument", "failed-precondition"]);

/**
 * Feuille de la personne connectée, enregistrée dans Firestore (aideMemoires/{uid}, voir firestore.rules).
 * Sans session autorisée, rien n'est offert : la feuille est vide et `disponible` est faux.
 */
export function AideMemoireProvider({ children }: { children: ReactNode }) {
  const { statut, uid, identifiant } = useCompte();
  const disponible = statut === "connecte" && !!uid && !!identifiant;
  const [aideMemoire, setAideMemoire] = useState<AideMemoire>(aideMemoireVide);
  const [pret, setPret] = useState(false);
  const [erreurChargement, setErreurChargement] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState<EtatEnregistrement>("inactif");
  const courant = useRef(aideMemoire);
  courant.current = aideMemoire;
  const pretRef = useRef(pret);
  pretRef.current = pret;

  // Notes, enregistrées à part de la feuille. `courant` contient toujours les notes affichées.
  const [notesDemandees, setNotesDemandees] = useState(false);
  const demanderNotes = useCallback(() => setNotesDemandees(true), []);
  const [etatNotes, setEtatNotes] = useState<ActionsAideMemoire["etatNotes"]>("chargement");
  const etatNotesRef = useRef(etatNotes);
  const notes = useRef<Notes>({});
  /** Dernières notes lues sur le serveur (null : aucun document; undefined : pas encore lues). */
  const notesServeur = useRef<Notes | null | undefined>(undefined);
  const blocage = useRef<BlocageNotes | null | undefined>(undefined);
  /** Notes encore dans la feuille (avant leur séparation) : gardées telles quelles jusqu'à leur déplacement. */
  const heritees = useRef<Notes>({});
  const feuilleMajLe = useRef(0);
  const versionNotes = useRef(0);
  const notesEnvoyees = useRef(0);

  // Envoi différé : `version` compte les modifications, `envoyee` la dernière confirmée par le serveur.
  const uidActif = useRef<string | null>(null);
  const courrielActif = useRef<string | null>(null);
  const version = useRef(0);
  const envoyee = useRef(0);
  const minuterie = useRef<number | undefined>(undefined);
  const enVol = useRef(false);

  const envoyer = useCallback(async () => {
    window.clearTimeout(minuterie.current);
    minuterie.current = undefined;
    const proprietaire = uidActif.current;
    const adresse = courrielActif.current;
    if (!proprietaire || !adresse || enVol.current || (version.current === envoyee.current && versionNotes.current === notesEnvoyees.current)) return;
    enVol.current = true;
    try {
      const services = await chargerServices();
      if (versionNotes.current !== notesEnvoyees.current) {
        const v = versionNotes.current;
        const envoi = notes.current;
        try {
          await services.enregistrerNotesAideMemoire(proprietaire, adresse, envoi);
          if (uidActif.current !== proprietaire) return;
          notesEnvoyees.current = v;
          notesServeur.current = envoi;
          heritees.current = {}; // déplacées : l'envoi de la feuille les retire
        } catch (erreur) {
          if (uidActif.current !== proprietaire) return;
          if ((erreur as { code?: string })?.code !== "permission-denied") throw erreur;
          // Le blocage vient de commencer : retour aux notes du serveur, le reste s'enregistre normalement.
          notesEnvoyees.current = versionNotes.current;
          recalculerNotes.current();
        }
      }
      if (version.current !== envoyee.current) {
        const versionEnvoyee = version.current;
        await services.enregistrerAideMemoire(proprietaire, adresse, avecNotes(courant.current, heritees.current));
        if (uidActif.current !== proprietaire) return;
        envoyee.current = Math.max(envoyee.current, versionEnvoyee);
      }
      setEnregistrement(version.current === envoyee.current && versionNotes.current === notesEnvoyees.current ? "enregistre" : "enCours");
    } catch (erreur) {
      if (uidActif.current !== proprietaire) return;
      console.error("Aide-mémoire non enregistré :", erreur);
      setEnregistrement("erreur");
      const code = (erreur as { code?: string })?.code ?? "";
      if (!ERREURS_DEFINITIVES.has(code)) {
        minuterie.current = window.setTimeout(() => void envoyer(), DELAI_NOUVEL_ESSAI);
      }
      return;
    } finally {
      enVol.current = false;
    }
    // Modifications faites pendant l'envoi.
    if (version.current !== envoyee.current || versionNotes.current !== notesEnvoyees.current) {
      minuterie.current = window.setTimeout(() => void envoyer(), DELAI_ENVOI);
    }
  }, []);

  const planifierEnvoi = useCallback(() => {
    setEnregistrement("enCours");
    window.clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(() => void envoyer(), DELAI_ENVOI);
  }, [envoyer]);

  /** Recalcule les notes affichées après une lecture (feuille, notes ou blocage), et déplace les notes héritées. */
  const recalculerNotes = useRef(() => {});
  recalculerNotes.current = () => {
    if (!pretRef.current || notesServeur.current === undefined || blocage.current === undefined) return;
    const actif = blocage.current?.actif === true;
    // Notes modifiées ici et pas encore envoyées : gardées, sauf si le blocage a commencé.
    if (actif) notesEnvoyees.current = versionNotes.current;
    if (versionNotes.current === notesEnvoyees.current) {
      notes.current = notesAffichees({
        serveur: notesServeur.current,
        heritees: heritees.current,
        feuilleMajLe: feuilleMajLe.current,
        bloqueDepuis: actif ? blocage.current!.depuis : null,
      });
      if (!actif && Object.keys(heritees.current).length > 0) {
        versionNotes.current += 1;
        version.current += 1;
        planifierEnvoi();
      }
    }
    courant.current = avecNotes(courant.current, notes.current);
    setAideMemoire(courant.current);
    etatNotesRef.current = actif ? "bloquees" : "modifiables";
    setEtatNotes(etatNotesRef.current);
  };

  // Notes et blocage : lus seulement quand la page « Mon aide-mémoire » les demande.
  useEffect(() => {
    if (!notesDemandees || !disponible || !uid) return undefined;
    let annule = false;
    const arrets: (() => void)[] = [];
    const erreur = (e: unknown) => {
      if (annule) return;
      console.error("Notes de l'aide-mémoire illisibles :", e);
      etatNotesRef.current = "erreur";
      setEtatNotes("erreur");
      notes.current = { ...heritees.current, ...notes.current };
      courant.current = avecNotes(courant.current, notes.current);
      setAideMemoire(courant.current);
    };
    void chargerServices()
      .then((services) => {
        if (annule) return;
        arrets.push(
          services.ecouterBlocageNotes((b) => {
            if (annule) return;
            blocage.current = b;
            recalculerNotes.current();
          }, erreur),
          services.ecouterNotesAideMemoire(
            uid,
            (n) => {
              if (annule) return;
              notesServeur.current = n === null ? null : normaliserNotes(n);
              recalculerNotes.current();
            },
            erreur,
          ),
        );
      })
      .catch(erreur);
    return () => {
      annule = true;
      arrets.forEach((a) => a());
      notes.current = {};
      notesServeur.current = undefined;
      blocage.current = undefined;
      etatNotesRef.current = "chargement";
      setEtatNotes("chargement");
    };
  }, [notesDemandees, disponible, uid]);
  // La feuille peut arriver après les notes.
  useEffect(() => {
    if (pret) recalculerNotes.current();
  }, [pret]);

  // Lecture et suivi de la feuille de la personne connectée.
  useEffect(() => {
    if (!disponible || !uid || !identifiant) {
      uidActif.current = null;
      courrielActif.current = null;
      window.clearTimeout(minuterie.current);
      setAideMemoire(aideMemoireVide());
      setPret(false);
      setErreurChargement(null);
      setEnregistrement("inactif");
      return undefined;
    }
    uidActif.current = uid;
    courrielActif.current = identifiant;
    version.current = 0;
    envoyee.current = 0;
    versionNotes.current = 0;
    notesEnvoyees.current = 0;
    heritees.current = {};
    setPret(false);
    setErreurChargement(null);
    // Ancienne copie locale (avant Firestore) : retirée du navigateur.
    try {
      window.localStorage.removeItem(CLE_LOCALE_ANCIENNE);
    } catch {
      // stockage inaccessible : rien à retirer
    }
    let annule = false;
    let desabonner: (() => void) | undefined;
    void chargerServices().then((services) => {
      if (annule) return;
      let premiere = true;
      desabonner = services.ecouterAideMemoire(
        uid,
        (donnees, enAttente) => {
          // Écoute arrêtée (changement de compte, déconnexion) : la réponse concerne l'ancien compte.
          if (annule) return;
          // Écho d'une écriture de cet onglet : déjà affichée.
          if (enAttente) return;
          const lue = donnees ? normaliser(donnees) : aideMemoireVide();
          const distante = avecNotes(lue, notes.current);
          const noterHeritees = () => {
            heritees.current = notesDe(lue);
            const majLe = (donnees as { majLe?: { toMillis?: () => number } } | null)?.majLe;
            feuilleMajLe.current = majLe?.toMillis?.() ?? Date.now();
          };
          if (premiere) {
            premiere = false;
            noterHeritees();
            courant.current = distante;
            setAideMemoire(distante);
            setPret(true);
            return;
          }
          // Modification faite ailleurs (autre onglet ou appareil), seulement si rien n'attend d'être envoyé ici.
          if (version.current !== envoyee.current) return;
          // Même sans autre changement : un autre onglet a pu déplacer les notes héritées.
          noterHeritees();
          if (distante.modifieLe > courant.current.modifieLe) {
            courant.current = distante;
            setAideMemoire(distante);
            recalculerNotes.current();
          }
        },
        (erreur) => {
          // Au changement de compte, l'écoute de l'ancien compte peut être refusée (permission-denied) après
          // son arrêt : sans ce garde, le message « accès refusé » s'affichait pour le nouveau compte.
          if (annule) return;
          console.error("Aide-mémoire illisible :", erreur);
          setErreurChargement((erreur as { code?: string })?.code || "inconnue");
          setPret(false);
        },
      );
    });
    return () => {
      annule = true;
      desabonner?.();
    };
  }, [disponible, uid, identifiant]);

  // Page quittée ou onglet masqué : envoyer tout de suite ce qui attend.
  useEffect(() => {
    const vider = () => {
      if (minuterie.current !== undefined && !enVol.current) void envoyer();
    };
    const surVisibilite = () => {
      if (document.visibilityState === "hidden") vider();
    };
    document.addEventListener("visibilitychange", surVisibilite);
    window.addEventListener("pagehide", vider);
    return () => {
      document.removeEventListener("visibilitychange", surVisibilite);
      window.removeEventListener("pagehide", vider);
    };
  }, [envoyer]);

  /**
   * Applique une modification et planifie son enregistrement. Les sections thématiques vides sont retirées
   * (« À classer » reste toujours), sauf pendant un glisser-déposer : le bloc glissé peut quitter
   * puis réintégrer sa section, qui ne doit pas disparaître en route.
   */
  const modifier = useCallback(
    (f: (a: AideMemoire) => AideMemoire, garderVides = false) => {
      // Sans feuille chargée (pas de session, chargement, erreur), aucune modification : rien ne serait enregistré.
      if (!uidActif.current || !pretRef.current) return;
      const suivant = appliquer(courant.current, f, garderVides);
      if (etatNotesRef.current === "modifiables") {
        const apres = notesApres(notes.current, courant.current, suivant);
        if (!memesNotes(apres, notes.current)) {
          notes.current = apres;
          versionNotes.current += 1;
        }
      }
      // Bloquées ou pas lues : les notes ne changent pas (celle d'un bloc retiré revient s'il est épinglé de nouveau).
      courant.current = avecNotes(suivant, notes.current);
      setAideMemoire(courant.current);
      version.current += 1;
      planifierEnvoi();
    },
    [planifierEnvoi]
  );
  const valeur = useMemo<ActionsAideMemoire>(() => {
    return { disponible, pret, erreurChargement, enregistrement, etatNotes, demanderNotes, ...creerActions(aideMemoire, modifier) };
  }, [aideMemoire, disponible, pret, erreurChargement, enregistrement, etatNotes, demanderNotes, modifier]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useAideMemoire(): ActionsAideMemoire {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error("useAideMemoire doit être utilisé sous <AideMemoireProvider> (src/theme/Root.tsx).");
  return valeur;
}
