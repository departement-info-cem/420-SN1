import { AVATAR_MAX } from "./config";

const TAILLE = 256;

/**
 * Recadre l'image au centre en carré de 256 px et la réencode dans le navigateur.
 *
 * Le réencodage retire aussi les métadonnées (EXIF : position GPS, appareil, date) : seuls les pixels
 * quittent l'ordinateur de l'étudiant.
 */
export async function preparerAvatar(fichier: File): Promise<string> {
  if (!fichier.type.startsWith("image/")) {
    throw new Error("Choisis un fichier image (PNG, JPEG, WebP ou GIF).");
  }
  if (fichier.size > 15_000_000) {
    throw new Error("Cette image est trop lourde (15 Mo au maximum).");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(fichier);
  } catch {
    throw new Error("Impossible de lire cette image.");
  }
  const cote = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = TAILLE;
  canvas.height = TAILLE;
  const contexte = canvas.getContext("2d")!;
  contexte.imageSmoothingQuality = "high";
  contexte.drawImage(
    bitmap,
    (bitmap.width - cote) / 2,
    (bitmap.height - cote) / 2,
    cote,
    cote,
    0,
    0,
    TAILLE,
    TAILLE,
  );
  bitmap.close();

  for (const qualite of [0.85, 0.7, 0.5]) {
    let url = canvas.toDataURL("image/webp", qualite);
    // Les navigateurs sans encodeur WebP renvoient du PNG : on se rabat sur le JPEG.
    if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", qualite);
    if (url.length <= AVATAR_MAX) return url;
  }
  throw new Error("Impossible de compresser suffisamment cette image. Essaie-en une autre.");
}
