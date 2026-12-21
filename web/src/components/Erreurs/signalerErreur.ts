/**
 * Gestion des erreurs, commune à toute l'application : AUCUN plantage silencieux.
 *
 *   signalerErreur("suivi.groupe", erreur)                 annonce à l'écran + console + journal
 *   signalerErreur("suivi.etudiant", erreur, { annonce: false })   console + journal (l'écran affiche déjà l'échec)
 *
 * - L'utilisateur voit un message lisible (jamais « INTERNAL » ni un code Firebase), dans une annonce en bas de page
 *   (AnnoncesErreurs, montée dans theme/Root.tsx).
 * - Le détail technique va dans la console.
 * - L'erreur est inscrite dans le journal erreursSite (Firestore), consulté par les administrateurs (Administration →
 *   « Erreurs récentes ») : au plus UNE entrée par sorte d'erreur (contexte + code) et par visite, pour limiter les
 *   écritures. Sans session (visiteur anonyme), rien n'est journalisé (firestore.rules l'exige).
 * Les cas ATTENDUS (ex. « rien remis », « jamais connecté ») ne sont pas des erreurs : ne pas les signaler.
 *
 * Cache Firestore abîmé (IndexedDB du navigateur, voir estCacheAbime) : il survit aux redémarrages et fait échouer
 * TOUTES les lectures (même la connexion). signalerErreur le répare tout seul : le cache est vidé et la page rechargée,
 * UNE fois par 10 minutes au plus (marque dans sessionStorage, pas de boucle). La session reste ouverte.
 *
 * Erreurs internes de Firestore qui surgissent hors de notre code (capterErreursGlobales, appelé par AnnoncesErreurs) :
 * captées, signalées et gardées dans le navigateur si le journal est inaccessible (journal différé, vidé dès qu'une
 * session est confirmée).
 *
 * Calculs purs (messageLisible, codeDe, cleJournal, estCacheAbime) testés par ../Exercices/calculs.test.mjs.
 */

export interface AnnonceErreur {
  id: number;
  contexte: string;
  message: string;
}

/** Code d'une erreur Firebase (« permission-denied », « functions/unavailable »…), ou « inconnu ». */
export function codeDe(erreur: unknown): string {
  const code = (erreur as { code?: unknown })?.code;
  if (typeof code === "string" && code) return code.replace(/^firestore\//, "").slice(0, 60);
  if (erreur instanceof TypeError && /fetch|network/i.test(erreur.message)) return "reseau";
  return "inconnu";
}

/** Message pour l'utilisateur, selon le code (la réussite d'un nouvel essai dépend surtout de la cause). */
export function messageLisible(erreur: unknown): string {
  const code = codeDe(erreur);
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "Tu sembles hors ligne. Vérifie ta connexion Internet, puis réessaie.";
  switch (code.replace(/^functions\//, "")) {
    case "permission-denied":
      return "Accès refusé : ton compte n'a pas le droit de lire ou de modifier ces données.";
    case "unauthenticated":
      return "Ta session a expiré. Reconnecte-toi, puis réessaie.";
    case "unavailable":
    case "deadline-exceeded":
    case "reseau":
      return "Le serveur ne répond pas pour l'instant. Réessaie dans quelques instants.";
    case "resource-exhausted":
      return "Trop de demandes en peu de temps. Réessaie dans une minute.";
    case "not-found":
      return "Ces données n'existent plus (elles ont peut-être été supprimées).";
    case "failed-precondition":
      return "Une configuration manque sur le serveur (index en construction?). Réessaie dans quelques minutes.";
    default: {
      // Message déjà rédigé en français par nos fonctions (HttpsError), sinon un message général.
      const m = (erreur as { message?: unknown })?.message;
      return code.startsWith("functions/") && typeof m === "string" && m && m !== "INTERNAL" ? m : "Une erreur inattendue est survenue. Réessaie.";
    }
  }
}

/**
 * Erreur typique d'un cache Firestore abîmé dans le navigateur (IndexedDB) : assertion interne de la bibliothèque,
 * erreur d'IndexedDB ou de la couche de persistance, perte de données. Les refus des règles ou du réseau n'en sont pas.
 */
export function estCacheAbime(erreur: unknown): boolean {
  const message = String((erreur as { message?: unknown })?.message ?? erreur ?? "");
  const code = codeDe(erreur);
  return (
    /INTERNAL ASSERTION FAILED|IndexedDB|IndexedDb|persistence layer|primary lease|Unexpected state/i.test(message) ||
    code === "data-loss" ||
    (code === "internal" && /FIRESTORE/i.test(message))
  );
}

/** Une seule entrée de journal par sorte d'erreur et par visite. */
export function cleJournal(contexte: string, erreur: unknown): string {
  return `${contexte}|${codeDe(erreur)}`;
}

// ── Annonces à l'écran ──

const abonnes = new Set<(a: AnnonceErreur) => void>();
let suivant = 1;

export function ecouterAnnonces(rappel: (a: AnnonceErreur) => void): () => void {
  abonnes.add(rappel);
  return () => abonnes.delete(rappel);
}

// ── Journal (erreursSite) ──

/** Rôle de la session (défini par CompteContext) : sans session, rien n'est journalisé. */
let roleSession: "etudiant" | "enseignant" | null = null;
export function declarerSession(role: "etudiant" | "enseignant" | null): void {
  roleSession = role;
  if (role) void viderEnAttente();
}

// Journal différé : une erreur qui n'a pas pu être inscrite (pas de session, ou Firestore hors d'usage) est gardée dans
// le navigateur (5 au plus) et inscrite dès qu'une session est confirmée.
const CLE_ATTENTE = "sn1-erreurs-en-attente";

function lireAttente(): { contexte: string; code: string; message: string; page: string }[] {
  try {
    const brut = window.localStorage.getItem(CLE_ATTENTE);
    const liste = brut ? JSON.parse(brut) : [];
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

function mettreEnAttente(e: { contexte: string; code: string; message: string; page: string }): void {
  try {
    window.localStorage.setItem(CLE_ATTENTE, JSON.stringify([...lireAttente(), e].slice(-5)));
  } catch {
    /* stockage plein ou interdit : la console garde le détail */
  }
}

async function viderEnAttente(): Promise<void> {
  const attente = lireAttente();
  if (!attente.length || !roleSession) return;
  try {
    window.localStorage.removeItem(CLE_ATTENTE);
    const { chargerServices } = await import("../Compte/CompteContext");
    const s = await chargerServices();
    for (const e of attente) await s.journaliserErreur({ ...e, contexte: `${e.contexte} (différé)`.slice(0, 80), role: roleSession });
  } catch (erreur) {
    console.warn("Journal des erreurs différé inaccessible :", erreur);
  }
}

const journalises = new Set<string>();

async function journaliser(contexte: string, erreur: unknown): Promise<void> {
  if (typeof window === "undefined") return;
  const cle = cleJournal(contexte, erreur);
  if (journalises.has(cle)) return;
  journalises.add(cle);
  const technique0 = (erreur as { message?: unknown })?.message;
  const entree = {
    contexte: contexte.slice(0, 80),
    code: codeDe(erreur),
    message: (typeof technique0 === "string" ? technique0 : String(erreur)).slice(0, 500),
    page: window.location.pathname.slice(0, 200),
  };
  // Sans session confirmée (ex. échec à la connexion) : gardée pour plus tard.
  if (!roleSession) return mettreEnAttente(entree);
  try {
    const { chargerServices } = await import("../Compte/CompteContext");
    const s = await chargerServices();
    const technique = (erreur as { message?: unknown })?.message;
    await s.journaliserErreur({
      contexte: contexte.slice(0, 80),
      code: codeDe(erreur),
      message: (typeof technique === "string" ? technique : String(erreur)).slice(0, 500),
      page: window.location.pathname.slice(0, 200),
      role: roleSession,
    });
  } catch (e) {
    // Le journal lui-même est hors d'atteinte (ex. Firestore hors d'usage) : gardée dans le navigateur, sans boucle.
    console.warn("Journal des erreurs inaccessible :", e);
    mettreEnAttente(entree);
  }
}

// ── Réparation du cache Firestore (une fois par 10 minutes au plus) ──

const CLE_REPARATION = "sn1-reparation-cache";

/**
 * Vide le cache Firestore du navigateur et recharge la page, sauf si c'est déjà arrivé il y a moins de 10 minutes
 * (alors : rien, l'erreur reste affichée et l'écran propose « Vider le cache du site et réessayer »). Retourne true si
 * la réparation est lancée.
 */
export function reparerCache(erreur: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    const derniere = Number(window.sessionStorage.getItem(CLE_REPARATION) ?? 0);
    if (Date.now() - derniere < 10 * 60 * 1000) return false;
    window.sessionStorage.setItem(CLE_REPARATION, String(Date.now()));
  } catch {
    return false;
  }
  mettreEnAttente({
    contexte: "firestore.cache-repare",
    code: codeDe(erreur),
    message: String((erreur as { message?: unknown })?.message ?? erreur).slice(0, 500),
    page: window.location.pathname.slice(0, 200),
  });
  void (async () => {
    try {
      const { chargerServices } = await import("../Compte/CompteContext");
      await (await chargerServices()).viderCacheFirestore();
    } finally {
      window.location.reload();
    }
  })();
  return true;
}

// ── Erreurs qui surgissent hors de notre code (ex. assertion interne de Firestore) ──

let capte = false;

/** Capte les erreurs non attrapées liées à Firestore (une seule installation), pour les signaler et réparer le cache. */
export function capterErreursGlobales(): void {
  if (capte || typeof window === "undefined") return;
  capte = true;
  const traiter = (erreur: unknown) => {
    const texte = String((erreur as { message?: unknown })?.message ?? erreur ?? "");
    if (!/FIRESTORE|IndexedDB|IndexedDb/i.test(texte)) return; // le reste n'est pas de notre ressort ici
    signalerErreur("firestore.interne", erreur);
  };
  window.addEventListener("error", (e) => traiter(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => traiter(e.reason));
}

/**
 * Signale une erreur : console (détail), annonce à l'écran (message lisible, sauf annonce: false) et journal.
 * Retourne le message lisible, pour l'afficher aussi dans l'écran concerné.
 */
export function signalerErreur(contexte: string, erreur: unknown, options: { annonce?: boolean; message?: string } = {}): string {
  const abime = estCacheAbime(erreur);
  const message = options.message ?? (abime ? "Le cache du site dans ton navigateur est abîmé : réparation en cours (la page va se recharger)." : messageLisible(erreur));
  console.error(`[${contexte}]`, erreur);
  // Cache abîmé : réparé tout seul (une fois). Si la réparation vient d'être faite, le message propose de le vider soi-même.
  if (abime && !reparerCache(erreur)) {
    const annonce = { id: suivant++, contexte, message: "Le cache du site dans ton navigateur semble abîmé. Ferme les autres onglets du site, puis recharge la page." };
    if (options.annonce !== false) abonnes.forEach((r) => r(annonce));
    void journaliser(contexte, erreur);
    return annonce.message;
  }
  if (options.annonce !== false) {
    const annonce = { id: suivant++, contexte, message };
    abonnes.forEach((r) => r(annonce));
  }
  void journaliser(contexte, erreur);
  return message;
}
