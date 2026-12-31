/**
 * Données du suivi des activités (écrans enseignant 8 et 9), avec le moins de lectures Firestore possible.
 *
 * Principe (voir aussi serveur-correction/correcteur.py, signaler_suivi) :
 *  1. Le serveur tient un petit index par groupe, suiviGroupes/{groupe} : pour chaque étudiant, la date de son dernier
 *     exercice écrit. Le site écoute ce SEUL document (1 lecture à l'ouverture, puis 1 par changement).
 *  2. Les exercices déjà lus restent dans le cache IndexedDB de Firestore : en revenant sur la page (même après avoir
 *     fermé le navigateur), ils sont relus du disque, sans aucune lecture facturée.
 *  3. Seuls les étudiants dont la date de l'index a changé sont relus, et seulement leurs exercices modifiés depuis la
 *     dernière date vue (requête majLe > date) : le delta, pas tout.
 *  4. Une copie locale (localStorage) garde la liste des étudiants de chaque groupe et, par étudiant, les identifiants
 *     des documents vus et les dates : elle permet de vérifier que le cache IndexedDB est complet (sinon : relecture).
 *  5. La liste des étudiants de chaque groupe est complétée par un delta (autorisations modifiées depuis la dernière
 *     lecture, champ ajouteLe) à chaque visite, puis dès qu'un·e collègue ajoute ou modifie quelqu'un (ecouterListeGroupe).
 *     Elle est relue en entier quand l'index signale une suppression (retraitLe) ou contient un étudiant inconnu (première
 *     connexion) et, comme tout le reste, une fois par semaine (DUREE_COPIE). Les changements faits sur ce poste
 *     (écran 10) sont appliqués tout de suite.
 * Le consentement n'est lu que pour les étudiants qui ont au moins un statut IAG (cache journalier, services.ts).
 * La copie locale est effacée à la déconnexion (CompteContext), avec le cache IndexedDB.
 *
 * Erreurs (AUCUN plantage silencieux, voir ../Erreurs/signalerErreur.ts) :
 *  - un étudiant illisible n'empêche pas d'afficher les autres : il est listé dans `echecs` (bandeau + « Réessayer »);
 *  - un groupe qui ne se synchronise pas GARDE ses données déjà affichées (`erreur` + `messageErreur`, données périmées),
 *    au lieu d'afficher une liste vide;
 *  - attendu, donc pas une erreur : un étudiant connecté sans fiche de progression (rien remis) : lecture refusée par
 *    les règles tant que la fiche n'existe pas, il est affiché sans exercice.
 */
import { chargerServices } from "../Compte/CompteContext";
import { codeDe, signalerErreur } from "../Erreurs/signalerErreur";
import type { EntreeSuivi, EtudiantDuGroupe, LotExercices } from "../Compte/services";
import type { EtudiantSuivi } from "./groupe";
import type { ExerciceDoc } from "./types";

type Services = Awaited<ReturnType<typeof chargerServices>>;

/** Au-delà, la copie locale est jetée et tout est relu (suppressions, étudiants retirés, surnoms changés). */
export const DUREE_COPIE = 7 * 24 * 3600 * 1000;
/** L'horloge du poste peut différer de l'heure du serveur. */
const MARGE_HORLOGE = 10 * 60 * 1000;
/** Lectures d'étudiants en parallèle (première visite). */
const PARALLELE = 8;

interface CopieEtudiant {
  /** Identifiants des documents vus : le cache IndexedDB doit tous les contenir. */
  ids: string[];
  /** Plus grande date majLe vue dans ses exercices (ms) : point de départ du prochain delta. */
  vu: number;
  /** Date de l'index vue lors de la dernière synchronisation (ms). */
  idx: number;
}

interface Copie {
  version: 1;
  creeLe: number;
  /** retraitVu : dernière suppression (retraitLe de l'index) déjà prise en compte. */
  listes: Record<string, { chargeLe: number; retraitVu?: number; etudiants: EtudiantDuGroupe[] }>;
  etudiants: Record<string, CopieEtudiant>;
}

export interface EtatGroupe {
  etudiants: EtudiantSuivi[];
  /** Première synchronisation terminée. */
  pret: boolean;
  erreur: boolean;
  /** Dernière synchronisation terminée (ms), 0 si aucune. */
  synchroLe: number;
  /** La dernière synchronisation a échoué : les données affichées sont celles de synchroLe (périmées). */
  messageErreur?: string;
  /** Étudiants dont les exercices n'ont pas pu être lus à la dernière synchronisation : identifiants, remplacés par les noms affichés dans useSuivi. */
  echecs: string[];
  /** Avertissement sans perte de données (ex. derniers ajouts de la liste pas encore vérifiés). */
  avertissement?: string;
  /**
   * L'index du groupe n'a pas pu être écouté (règles pas encore déployées, réseau) : les données affichées viennent du
   * cache et d'une lecture complète, sans mise à jour en temps réel.
   */
  sansIndex?: boolean;
}

const ETAT_VIDE: EtatGroupe = { etudiants: [], pret: false, erreur: false, synchroLe: 0, echecs: [] };

function copieNeuve(): Copie {
  return { version: 1, creeLe: Date.now(), listes: {}, etudiants: {} };
}

class Suivi {
  private copie: Copie;
  readonly cle: string;
  private readonly memoire = new Map<string, Map<string, ExerciceDoc>>();
  private readonly index = new Map<string, Map<string, EntreeSuivi>>();
  private readonly retraits = new Map<string, number>();
  /** Décisions reçues en direct par l'index; elles remplacent celles lues une fois (consentements). */
  private readonly decisions = new Map<string, boolean | null>();
  private readonly consentements = new Map<string, boolean | null | undefined>();
  private readonly etats = new Map<string, EtatGroupe>();
  private readonly ecoutes = new Map<string, () => void>();
  /** Nombre d'écrans qui suivent chaque groupe (voir suivre). */
  private readonly utilisateurs = new Map<string, number>();
  private readonly filesEtudiants = new Map<string, Promise<void>>();
  private readonly filesGroupes = new Map<string, Promise<void>>();
  private readonly listesRafraichies = new Set<string>();
  private readonly listesAJour = new Set<string>();
  private readonly avertissements = new Map<string, string>();
  private readonly abonnes = new Set<() => void>();
  private services: Promise<Services> | null = null;
  private instantane: Record<string, EtatGroupe> = {};

  constructor(prof: string) {
    this.cle = `sn1-suivi-v5-${prof}`;
    // Les anciennes versions gardaient des noms, puis les noms GitHub et des dépôts, en clair, ou l'ancien préfixe des comptes de test : leur copie est effacée.
    if (typeof window !== "undefined") for (const v of [1, 2, 3, 4]) window.localStorage.removeItem(`sn1-suivi-v${v}-${prof}`);
    this.copie = this.lireCopie();
  }

  // ── Copie locale ──

  private lireCopie(): Copie {
    try {
      const brut = window.localStorage.getItem(this.cle);
      const copie = brut ? (JSON.parse(brut) as Copie) : null;
      if (copie?.version === 1 && Date.now() - copie.creeLe < DUREE_COPIE && copie.listes && copie.etudiants) return copie;
    } catch {
      /* copie illisible : on repart de zéro */
    }
    return copieNeuve();
  }

  private ecrireCopie(): void {
    try {
      window.localStorage.setItem(this.cle, JSON.stringify(this.copie));
    } catch {
      /* localStorage plein : la synchronisation reste correcte, mais refera une lecture complète à la prochaine visite */
    }
  }

  // ── Abonnement React ──

  abonner(rappel: () => void): () => void {
    this.abonnes.add(rappel);
    return () => this.abonnes.delete(rappel);
  }

  lire(): Record<string, EtatGroupe> {
    return this.instantane;
  }

  private publier(): void {
    this.instantane = Object.fromEntries(this.etats);
    this.abonnes.forEach((r) => r());
  }

  private svc(): Promise<Services> {
    this.services ??= chargerServices();
    return this.services;
  }

  // ── Écoute des index ──

  /**
   * Écoute l'index de ces groupes; retourne la fonction d'arrêt. Plusieurs écrans peuvent suivre le même groupe en même
   * temps (ex. l'écran 9 et la fenêtre de relance) : un compteur par groupe garde UNE écoute tant qu'au moins un écran
   * l'utilise. Sans lui, fermer la fenêtre coupait l'écoute de la page (plus de temps réel), et chaque visite recréait
   * des écoutes : ce va-et-vient fragilise le cache IndexedDB de Firestore.
   */
  suivre(groupes: string[]): () => void {
    const uniques = [...new Set(groupes)];
    for (const g of uniques) {
      this.utilisateurs.set(g, (this.utilisateurs.get(g) ?? 0) + 1);
      if (!this.etats.has(g)) this.etats.set(g, { ...ETAT_VIDE });
    }
    void this.svc().then((s) => {
      for (const g of uniques) {
        // Déjà écouté, ou plus personne ne le veut (l'écran a été quitté pendant le chargement de Firebase).
        if (this.ecoutes.has(g) || !this.utilisateurs.get(g)) continue;
        const arret = s.ecouterSuiviGroupe(
          g,
          (index, retraitLe, consentements) => {
            this.index.set(g, index);
            consentements.forEach((iag, uid) => this.decisions.set(uid, iag));
            this.retraits.set(g, retraitLe);
            this.planifier(g);
          },
          (erreur) => {
            // Sans index, on affiche quand même le groupe : cache, puis lecture complète des étudiants jamais lus.
            signalerErreur("suivi.index", erreur, { annonce: false });
            this.ecoutes.get(g)?.();
            this.ecoutes.delete(g);
            this.index.set(g, new Map());
            this.majEtat(g, { sansIndex: true });
            this.planifier(g);
          },
        );
        const arretListe = s.ecouterListeGroupe(
          g,
          Date.now() - MARGE_HORLOGE,
          () => {
            this.listesAJour.delete(g);
            this.planifier(g);
          },
          // Sans cette écoute, la liste reste vérifiée à chaque visite.
          (erreur) => signalerErreur("suivi.liste-ecoute", erreur, { annonce: false }),
        );
        this.ecoutes.set(g, () => {
          arret();
          arretListe();
        });
      }
      this.publier();
    });
    let arrete = false;
    return () => {
      if (arrete) return;
      arrete = true;
      for (const g of uniques) {
        const reste = (this.utilisateurs.get(g) ?? 1) - 1;
        if (reste > 0) {
          this.utilisateurs.set(g, reste);
          continue;
        }
        this.utilisateurs.delete(g);
        this.ecoutes.get(g)?.();
        this.ecoutes.delete(g);
      }
    };
  }

  /** Une synchronisation à la fois par groupe; les changements reçus pendant ce temps sont traités ensuite. */
  private planifier(g: string): void {
    const precedente = this.filesGroupes.get(g) ?? Promise.resolve();
    const suivante = precedente.then(() => this.synchroniserGroupe(g)).catch((erreur) => {
      // Les données déjà affichées restent (majEtat ne touche pas à `etudiants`) : jamais de liste vidée par une erreur.
      const message = signalerErreur(`suivi.groupe`, erreur);
      this.majEtat(g, { erreur: true, pret: true, messageErreur: message });
    });
    this.filesGroupes.set(g, suivante);
  }

  private majEtat(g: string, changements: Partial<EtatGroupe>): void {
    this.etats.set(g, { ...(this.etats.get(g) ?? ETAT_VIDE), ...changements });
    this.publier();
  }

  // ── Synchronisation ──

  private async listeDe(g: string, forcer: boolean): Promise<EtudiantDuGroupe[]> {
    const copie = this.copie.listes[g];
    if (copie && !forcer) {
      // Delta à chaque visite et à chaque changement signalé : ajouts et modifications depuis la dernière lecture.
      if (!this.listesAJour.has(g)) {
        this.listesAJour.add(g);
        try {
          const s = await this.svc();
          const depuis = copie.chargeLe - MARGE_HORLOGE;
          const debut = Date.now();
          const delta = await s.lireEtudiantsDesGroupes([g], depuis);
          for (const e of delta) this.placer(e);
          copie.chargeLe = debut;
          this.ecrireCopie();
        } catch (erreur) {
          // La liste en cache reste affichée; elle sera revérifiée au prochain essai (« Réessayer », prochaine visite).
          this.listesAJour.delete(g);
          signalerErreur("suivi.liste-delta", erreur, { annonce: false });
          this.avertissements.set(g, "Les derniers ajouts ou changements de la liste n'ont pas pu être vérifiés : elle peut être incomplète.");
        }
      }
      return this.copie.listes[g].etudiants;
    }
    const s = await this.svc();
    const retraitVu = this.retraits.get(g) ?? 0; // avant la lecture : une suppression faite pendant la fera refaire
    const etudiants = await s.lireEtudiantsDesGroupes([g]);
    this.copie.listes[g] = { chargeLe: Date.now(), retraitVu, etudiants };
    this.ecrireCopie();
    return etudiants;
  }

  private async synchroniserGroupe(g: string): Promise<void> {
    this.avertissements.delete(g);
    const index = this.index.get(g) ?? new Map<string, EntreeSuivi>();
    // Étudiant supprimé, par un·e collègue ou ici, depuis la dernière lecture complète : le delta ne le montre pas.
    // Copie sans retraitVu (d'avant ce champ) : relue une fois, elle peut contenir des étudiants supprimés.
    const vu = this.copie.listes[g]?.retraitVu;
    let liste = await this.listeDe(g, vu === undefined || (this.retraits.get(g) ?? 0) > vu);
    // Un étudiant de l'index absent de la liste : il s'est connecté depuis (uid), ou a été ajouté. Une relecture par visite.
    const connus = new Set(liste.map((e) => e.uid).filter(Boolean));
    if ([...index.keys()].some((uid) => !connus.has(uid)) && !this.listesRafraichies.has(g)) {
      this.listesRafraichies.add(g);
      liste = await this.listeDe(g, true);
    }

    const avecUid = liste.filter((e): e is EtudiantDuGroupe & { uid: string } => !!e.uid);
    // Chaque étudiant pour lui-même : un échec n'empêche pas d'afficher les autres (allSettled, pas all).
    const echecs: string[] = [];
    let premiereErreur: unknown = null;
    for (let i = 0; i < avecUid.length; i += PARALLELE) {
      const lot = avecUid.slice(i, i + PARALLELE);
      const resultats = await Promise.allSettled(lot.map((e) => this.synchroniserEtudiant(e.uid, index.get(e.uid))));
      resultats.forEach((r, j) => {
        if (r.status === "fulfilled") return;
        const e = lot[j];
        echecs.push(e.identifiant);
        premiereErreur ??= r.reason;
      });
    }
    if (premiereErreur) signalerErreur("suivi.etudiant", premiereErreur, { annonce: false });
    await this.lireConsentements(avecUid.map((e) => e.uid));

    const etudiants: EtudiantSuivi[] = liste.map((e) => ({
      identifiant: e.identifiant,
      groupe: g,
      ...(e.uid ? { uid: e.uid } : {}),
      ...(e.surnom ? { surnom: e.surnom } : {}),
      ...(e.identite ? { identite: e.identite } : {}),
      ...(e.github ? { github: e.github } : {}),
      ...(e.uid && index.get(e.uid)?.depotChiffre ? { depotChiffre: index.get(e.uid)?.depotChiffre } : {}),
      exercices: (e.uid && this.memoire.get(e.uid)) || new Map<string, ExerciceDoc>(),
      iag: e.uid ? (this.decisions.has(e.uid) ? this.decisions.get(e.uid) : this.consentements.get(e.uid)) : undefined,
    }));
    this.majEtat(g, { etudiants, pret: true, erreur: false, messageErreur: undefined, synchroLe: Date.now(), echecs, avertissement: this.avertissements.get(g) });
  }

  /** Une opération à la fois par étudiant (deux groupes, ou deux changements rapprochés, ne lisent pas deux fois). */
  private synchroniserEtudiant(uid: string, entree: EntreeSuivi | undefined): Promise<void> {
    const precedente = this.filesEtudiants.get(uid) ?? Promise.resolve();
    const suivante = precedente.then(() => this.synchroniserEtudiantMaintenant(uid, entree));
    this.filesEtudiants.set(uid, suivante.catch(() => {}));
    return suivante;
  }

  private async synchroniserEtudiantMaintenant(uid: string, entree: EntreeSuivi | undefined): Promise<void> {
    try {
      await this.lireEtudiant(uid, entree);
    } catch (erreur) {
      // Attendu : étudiant connecté au site mais sans fiche de progression (rien remis) : les règles refusent la
      // lecture tant que la fiche n'existe pas. Il est affiché sans exercice; il sera relu dès qu'il remettra.
      if (codeDe(erreur) === "permission-denied" && !this.copie.etudiants[uid]) {
        if (!this.memoire.has(uid)) this.memoire.set(uid, new Map());
        return;
      }
      throw erreur;
    }
  }

  private async lireEtudiant(uid: string, entree: EntreeSuivi | undefined): Promise<void> {
    const s = await this.svc();
    const vue = this.copie.etudiants[uid];
    const complete = async () => {
      const lot = await s.lireExercicesSuivi(uid, null);
      this.memoire.set(uid, lot.exercices);
      this.copie.etudiants[uid] = { ids: lot.ids, vu: lot.vu, idx: entree?.majLe ?? 0 };
      this.ecrireCopie();
    };

    // Jamais lu sur ce poste (ou copie expirée) : lecture complète, une seule fois.
    if (!vue) return complete();

    // Page rouverte : les exercices viennent du cache IndexedDB (aucune lecture), s'il est complet.
    if (!this.memoire.has(uid)) {
      const cache = await s.lireExercicesEnCache(uid);
      const presents = new Set(cache?.ids ?? []);
      if (!cache || vue.ids.some((id) => !presents.has(id))) return complete();
      this.memoire.set(uid, cache.exercices);
      vue.vu = Math.max(vue.vu, cache.vu);
    }

    // Changement signalé par l'index : seulement les exercices modifiés depuis la dernière date vue.
    if (entree && entree.majLe > vue.idx) {
      const delta: LotExercices = await s.lireExercicesSuivi(uid, vue.vu);
      const exercices = new Map(this.memoire.get(uid));
      const valides = new Set(delta.exercices.keys());
      for (const id of delta.ids) {
        const doc = delta.exercices.get(id);
        if (valides.has(id) && doc) exercices.set(id, doc);
        else exercices.delete(id); // devenu non conforme : affiché comme non commencé
      }
      this.memoire.set(uid, exercices);
      this.copie.etudiants[uid] = {
        ids: [...new Set([...vue.ids, ...delta.ids])],
        vu: Math.max(vue.vu, delta.vu),
        idx: entree.majLe,
      };
      this.ecrireCopie();
    }
  }

  /** Consentement absent de l'index (aucune décision depuis que le serveur l'y recopie), cache journalier : seulement pour qui a un statut IAG, sinon il ne change rien à l'affichage. */
  private async lireConsentements(uids: string[], tous = false): Promise<void> {
    const s = await this.svc();
    const aLire = uids.filter((uid) => {
      if (this.consentements.has(uid) || this.decisions.has(uid)) return false;
      return tous || [...(this.memoire.get(uid)?.values() ?? [])].some((d) => d.statut || d.iagEnAttente);
    });
    await Promise.all(
      aLire.map(async (uid) => {
        try {
          const c = await s.lireConsentement(uid);
          this.consentements.set(uid, c ? c.retroactionIag : null);
        } catch (erreur) {
          // Refus des règles : aucun document, donc aucune décision. Autre erreur : inconnu.
          this.consentements.set(uid, codeDe(erreur) === "permission-denied" ? null : undefined);
        }
      }),
    );
  }

  /** Place un étudiant dans la liste de son groupe (et le retire de tout autre groupe), sans relecture. */
  private placer(e: EtudiantDuGroupe): void {
    let precedent: EtudiantDuGroupe | undefined;
    for (const liste of Object.values(this.copie.listes)) {
      const i = liste.etudiants.findIndex((x) => x.identifiant === e.identifiant);
      if (i >= 0) precedent ??= liste.etudiants.splice(i, 1)[0];
    }
    const cible = this.copie.listes[e.groupe];
    if (!cible) return; // groupe pas encore lu : il le sera en entier
    cible.etudiants.push({ ...precedent, ...e, uid: e.uid ?? precedent?.uid, surnom: e.surnom ?? precedent?.surnom });
  }

  /** Écran 10 : un ajout ou une modification faite sur ce poste est visible tout de suite (aucune relecture). */
  appliquerEtudiant(e: EtudiantDuGroupe): void {
    const avant = Object.entries(this.copie.listes).find(([, l]) => l.etudiants.some((x) => x.identifiant === e.identifiant))?.[0];
    this.placer(e);
    this.ecrireCopie();
    for (const g of new Set([avant, e.groupe])) if (g && this.etats.has(g)) this.planifier(g);
  }

  /** Écran 10 : retrait d'un étudiant fait sur ce poste. */
  oublierEtudiant(identifiant: string): void {
    for (const [g, liste] of Object.entries(this.copie.listes)) {
      const i = liste.etudiants.findIndex((x) => x.identifiant === identifiant);
      if (i < 0) continue;
      liste.etudiants.splice(i, 1);
      if (this.etats.has(g)) this.planifier(g);
    }
    this.ecrireCopie();
  }

  /**
   * Écran 10 : consentement de TOUS les étudiants des groupes (le suivi ne le lit que pour ceux qui ont un statut IAG).
   * Cache journalier (services.ts) : au plus une lecture par étudiant par jour.
   */
  chargerConsentements(groupes: string[]): void {
    void (async () => {
      const uids = groupes.flatMap((g) => (this.copie.listes[g]?.etudiants ?? []).map((e) => e.uid)).filter((u): u is string => !!u);
      await this.lireConsentements(uids, true);
      for (const g of groupes) if (this.etats.has(g)) this.planifier(g);
    })();
  }

  /** « Réessayer » (bandeau d'erreur) : resynchronise les groupes affichés, sans jeter la copie locale. */
  reessayer(): void {
    for (const g of this.etats.keys()) {
      this.listesAJour.delete(g);
      this.planifier(g);
    }
  }

  /** « Recharger » (offert quand l'index est illisible, sans temps réel) : oublie la copie locale et relit tout depuis Firestore. */
  toutRecharger(): void {
    this.copie = copieNeuve();
    this.ecrireCopie();
    this.memoire.clear();
    this.consentements.clear();
    this.listesRafraichies.clear();
    this.listesAJour.clear();
    // Tous les groupes affichés, y compris ceux dont l'index est illisible (sans écoute).
    for (const g of this.etats.keys()) {
      this.majEtat(g, { pret: false });
      this.planifier(g);
    }
  }
}

let instance: Suivi | null = null;

/** Le suivi de l'enseignant connecté : gardé en mémoire entre les pages (aucune relecture en naviguant). */
export function suiviDe(prof: string): Suivi {
  if (!instance || instance.cle !== `sn1-suivi-v5-${prof}`) instance = new Suivi(prof);
  return instance;
}

export type { Suivi };
