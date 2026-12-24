/**
 * Données de la visionneuse des rétroactions : normalisation des documents Firestore (retroactions/{id}),
 * regroupements, tris, formats de date et export CSV.
 * Les documents viennent du composant <Feedback /> (src/components/Feedback) ou de l'ancienne base (cem-db),
 * importés tels quels : ceux-ci ont « visitorId » au lieu de « uid » et des dates en texte ISO.
 */

export const JOUR = 86400000;

/** Rétroaction prête à afficher (dates en texte ISO, système et navigateur déduits du userAgent). */
export interface Retroaction {
  id: string;
  /** Courriel de la personne connectée (vide pour les rétroactions plus anciennes). */
  identifiant: string;
  /** uid de la personne connectée (vide pour les documents importés de l'ancienne base). */
  uid: string;
  /** Qui a répondu, prêt à afficher : le courriel, sinon l'uid, sinon « étudiant·e non identifié·e ». */
  auteur: string;
  surveyId: string;
  rating: number;
  comment: string;
  page: string;
  url: string;
  queryString: string;
  domain: string;
  userAgent: string;
  submittedAt: string;
  note: string;
  os: string;
  navigateur: string;
}

function texte(valeur: unknown): string {
  return typeof valeur === "string" ? valeur : "";
}

/** Timestamp Firestore, objet { seconds } (cache) ou texte ISO → texte ISO. */
function dateIso(valeur: unknown): string | null {
  if (typeof valeur === "string") return valeur;
  if (valeur && typeof (valeur as { toDate?: unknown }).toDate === "function") {
    return (valeur as { toDate: () => Date }).toDate().toISOString();
  }
  if (valeur && typeof (valeur as { seconds?: unknown }).seconds === "number") {
    return new Date((valeur as { seconds: number }).seconds * 1000).toISOString();
  }
  return null;
}

export function analyserUserAgent(ua: string): { os: string; navigateur: string } {
  let os = "Autre";
  if (/iPhone|iPad/.test(ua)) os = "iOS";
  else if (/Android/.test(ua)) os = "Android";
  else if (/Macintosh|Mac OS X/.test(ua)) os = "macOS";
  else if (/Windows/.test(ua)) os = "Windows";
  else if (/Linux/.test(ua)) os = "Linux";

  // L'ordre compte : le userAgent de Chrome contient aussi « Safari », celui d'Edge contient « Chrome ».
  let navigateur = "Autre";
  if (/Firefox\//.test(ua)) navigateur = "Firefox";
  else if (/Edg\//.test(ua)) navigateur = "Edge";
  else if (/OPR\/|Opera\//.test(ua)) navigateur = "Opera";
  else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) navigateur = "Chrome";
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) navigateur = "Safari";
  else if (/Chromium\//.test(ua)) navigateur = "Chromium";
  return { os, navigateur };
}

/** Document brut → Retroaction. Retourne null si le document est inutilisable (note ou date absente). */
export function normaliser(brut: Record<string, unknown> & { id: string }): Retroaction | null {
  const rating = brut.rating;
  const submittedAt = dateIso(brut.submittedAt) ?? dateIso(brut.updatedAt) ?? dateIso(brut.createdAt);
  if (typeof rating !== "number" || rating < 1 || rating > 5 || !submittedAt) return null;
  const userAgent = texte(brut.userAgent);
  return {
    id: brut.id,
    identifiant: texte(brut.identifiant),
    uid: texte(brut.uid),
    auteur:
      texte(brut.identifiant) ||
      (texte(brut.uid) ? `compte ${texte(brut.uid)}` : "étudiant·e non identifié·e (avant la connexion obligatoire)"),
    surveyId: texte(brut.surveyId),
    rating: Math.round(rating),
    comment: texte(brut.comment),
    page: texte(brut.page),
    url: texte(brut.url),
    queryString: texte(brut.queryString),
    domain: texte(brut.domain),
    userAgent,
    submittedAt,
    note: texte(brut.note),
    ...analyserUserAgent(userAgent),
  };
}

// ── Dates ──────────────────────────────────────────────────────────────────────

export function formaterDate(iso: string): string {
  const d = new Date(iso);
  return (
    d.toLocaleDateString("fr-CA", { day: "2-digit", month: "short" }) +
    " " +
    d.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })
  );
}

export function formaterRelatif(iso: string): string {
  const ecart = Date.now() - new Date(iso).getTime();
  if (ecart < 3600 * 1000) return `il y a ${Math.max(1, Math.round(ecart / 60000))} min`;
  if (ecart < JOUR) return `il y a ${Math.round(ecart / 3600000)} h`;
  if (ecart < 7 * JOUR) return `il y a ${Math.round(ecart / JOUR)} j`;
  return new Date(iso).toLocaleDateString("fr-CA", { day: "2-digit", month: "short" });
}

export function formaterJour(ts: number): string {
  return new Date(ts).toLocaleDateString("fr-CA", { day: "2-digit", month: "short" });
}

// ── Statistiques et regroupements ─────────────────────────────────────────────

export function moyenne(items: Retroaction[]): number {
  if (!items.length) return 0;
  return items.reduce((s, x) => s + x.rating, 0) / items.length;
}

/** Décalage vertical stable (même rétroaction → même position) pour séparer les points du nuage. */
export function decalage(id: string, amplitude = 14): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h << 5) - h + id.charCodeAt(i);
  return ((h % 1000) / 1000 - 0.5) * amplitude;
}

export type TriRetroactions = "recent" | "oldest" | "worst" | "best";

export function trier(items: Retroaction[], tri: TriRetroactions): Retroaction[] {
  const parDate = (a: Retroaction, b: Retroaction) => b.submittedAt.localeCompare(a.submittedAt);
  const copie = [...items];
  if (tri === "worst") return copie.sort((a, b) => a.rating - b.rating || parDate(a, b));
  if (tri === "best") return copie.sort((a, b) => b.rating - a.rating || parDate(a, b));
  if (tri === "oldest") return copie.sort((a, b) => -parDate(a, b));
  return copie.sort(parDate);
}

export interface Groupe {
  cle: string;
  titre: string;
  items: Retroaction[];
  moyenne: number;
}

export type TriGroupes = "alpha" | "alphaDesc" | "ratingAsc" | "ratingDesc";

/** Retire les émojis d'un titre avant le tri alphabétique. */
function sansEmoji(s: string): string {
  return s.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "").trim();
}

export function grouper(items: Retroaction[], cle: (r: Retroaction) => string, tri: TriGroupes): Groupe[] {
  const map = new Map<string, Retroaction[]>();
  items.forEach((r) => {
    const k = cle(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  });
  const groupes = [...map.entries()].map(([k, liste]) => ({ cle: k, titre: k, items: liste, moyenne: moyenne(liste) }));
  const alpha = (a: Groupe, b: Groupe) => sansEmoji(a.titre).localeCompare(sansEmoji(b.titre), "fr", { numeric: true });
  if (tri === "alpha") groupes.sort(alpha);
  else if (tri === "alphaDesc") groupes.sort((a, b) => alpha(b, a));
  else if (tri === "ratingAsc") groupes.sort((a, b) => a.moyenne - b.moyenne || b.items.length - a.items.length);
  else groupes.sort((a, b) => b.moyenne - a.moyenne || b.items.length - a.items.length);
  return groupes;
}

// ── Export ─────────────────────────────────────────────────────────────────────

export function exporterCsv(items: Retroaction[]): void {
  const colonnes: (keyof Retroaction)[] = [
    "id",
    "surveyId",
    "rating",
    "comment",
    "note",
    "page",
    "url",
    "queryString",
    "userAgent",
    "submittedAt",
    "os",
    "navigateur",
    "identifiant",
    "uid",
    "domain",
  ];
  const lignes = [colonnes.join(",")];
  items.forEach((r) => lignes.push(colonnes.map((c) => JSON.stringify(r[c] ?? "")).join(",")));
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([lignes.join("\n")], { type: "text/csv" }));
  lien.download = `retroactions_${new Date().toISOString().slice(0, 10)}.csv`;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
}
