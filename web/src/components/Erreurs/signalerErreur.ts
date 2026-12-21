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
 * Calculs purs (messageLisible, codeDe, cleJournal) testés par ../Exercices/calculs.test.mjs.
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
}

const journalises = new Set<string>();

async function journaliser(contexte: string, erreur: unknown): Promise<void> {
  if (!roleSession || typeof window === "undefined") return;
  const cle = cleJournal(contexte, erreur);
  if (journalises.has(cle)) return;
  journalises.add(cle);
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
    // Le journal lui-même est hors d'atteinte : on le dit dans la console, sans boucle.
    console.warn("Journal des erreurs inaccessible :", e);
  }
}

/**
 * Signale une erreur : console (détail), annonce à l'écran (message lisible, sauf annonce: false) et journal.
 * Retourne le message lisible, pour l'afficher aussi dans l'écran concerné.
 */
export function signalerErreur(contexte: string, erreur: unknown, options: { annonce?: boolean; message?: string } = {}): string {
  const message = options.message ?? messageLisible(erreur);
  console.error(`[${contexte}]`, erreur);
  if (options.annonce !== false) {
    const annonce = { id: suivant++, contexte, message };
    abonnes.forEach((r) => r(annonce));
  }
  void journaliser(contexte, erreur);
  return message;
}
