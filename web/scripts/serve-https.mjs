#!/usr/bin/env node
/**
 * Serveur HTTPS « en classe » pour les évaluations (PLAN-EVALUATIONS.md § 6) : npm run serveur-https
 *
 * Pourquoi : les postes du local ouvrent le site par l'adresse IP du PC de l'enseignant·e. Le chiffrement des
 * soumissions (src/components/Evaluations/chiffrement.ts) passe par crypto.subtle, que le navigateur ne fournit qu'en
 * HTTPS (ou sur localhost). Ce serveur sert la version construite du site (build/) en HTTPS.
 *
 * Tout est automatique :
 *  - build/ absent (ou option --build) : lance « npm run build » d'abord;
 *  - certificats créés et renouvelés seuls (scripts/certificat-classe.mjs) : une autorité locale créée une fois
 *    (certs/autorite-sn1.cer, à installer sur les postes pour éviter l'avertissement) et un certificat serveur
 *    refait dès que l'adresse IP du PC change;
 *  - préfixe du site (baseUrl, /420-SN1/) et adresses sans « .html » (trailingSlash: false) gérés.
 *
 * Usage :  npm run serveur-https                 port 3443
 *          npm run serveur-https -- --build      reconstruit le site avant de servir
 *          npm run serveur-https -- 4443         autre port (ou variable PORT)
 */
import { createServer } from "node:https";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, dirname, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { assurerCertificat } from "./certificat-classe.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const BUILD = join(RACINE, "build");
const { nomUrl } = createRequire(import.meta.url)("../config.js");
const PREFIXE = `/${nomUrl}`;
const ARGS = process.argv.slice(2);
const PORT = Number(process.env.PORT ?? ARGS.find((a) => /^\d+$/.test(a)) ?? 3443);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".py": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/** Adresse demandée → fichier de build/ (ou null). Refuse toute sortie du dossier (« ../ »). */
function fichierPour(url) {
  let chemin = (url ?? "/").split(/[?#]/)[0];
  try {
    chemin = decodeURIComponent(chemin);
  } catch {
    return null;
  }
  if (chemin === PREFIXE) chemin = "/";
  else if (chemin.startsWith(`${PREFIXE}/`)) chemin = chemin.slice(PREFIXE.length);
  const relatif = normalize(chemin).replace(/^[\\/]+/, "");
  const base = join(BUILD, relatif);
  if (base !== BUILD && !base.startsWith(BUILD + sep)) return null;
  const candidats = relatif === "" ? [join(BUILD, "index.html")] : [base, `${base}.html`, join(base, "index.html")];
  return candidats.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

// 1. Le site
if (ARGS.includes("--build") || !existsSync(BUILD)) {
  console.log(existsSync(BUILD) ? "\n  Reconstruction du site (npm run build)…\n" : "\n  Premier lancement : construction du site (npm run build)…\n");
  const r = spawnSync("npm", ["run", "build"], { cwd: RACINE, stdio: "inherit", shell: true });
  if (r.status !== 0) {
    console.error("\n  La construction du site a échoué : corrige l'erreur ci-dessus, puis relance.");
    process.exit(1);
  }
}

// 2. Les certificats
const certs = assurerCertificat(join(RACINE, "certs"));

// 3. Le serveur
const serveur = createServer({ cert: certs.cert, key: certs.key }, (req, res) => {
  if (req.url === "/" || req.url === "") {
    res.writeHead(302, { Location: `${PREFIXE}/` });
    res.end();
    return;
  }
  const fichier = fichierPour(req.url);
  const entetes = { "Cache-Control": fichier && /[\\/]assets[\\/]/.test(fichier) ? "public, max-age=31536000, immutable" : "no-cache" };
  if (fichier) {
    res.writeHead(200, { ...entetes, "Content-Type": TYPES[extname(fichier).toLowerCase()] ?? "application/octet-stream" });
    res.end(readFileSync(fichier));
    return;
  }
  const page404 = join(BUILD, "404.html");
  res.writeHead(404, { ...entetes, "Content-Type": "text/html; charset=utf-8" });
  res.end(existsSync(page404) ? readFileSync(page404) : "<!doctype html><meta charset=utf-8><p>Page introuvable</p>");
});

serveur.on("error", (e) => {
  console.error(
    e.code === "EADDRINUSE"
      ? `\n  Le port ${PORT} est déjà utilisé (un autre serveur tourne ?). Arrête-le, ou lance : npm run serveur-https -- 4443\n`
      : e,
  );
  process.exit(1);
});

serveur.listen(PORT, "0.0.0.0", () => {
  const construit = statSync(BUILD).mtime.toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" });
  console.log(`\n  420-SN1 · serveur HTTPS en classe (site construit le ${construit})`);
  console.log(`  Sur ce PC        : https://localhost:${PORT}${PREFIXE}/`);
  for (const ip of certs.ips.filter((i) => i !== "127.0.0.1")) console.log(`  Postes du local  : https://${ip}:${PORT}${PREFIXE}/`);
  if (certs.cree) console.log(`\n  Nouveau certificat serveur (${certs.raison}).`);
  console.log("\n  Certificat autosigné : chaque navigateur affiche un avertissement la première fois (« Continuer »).");
  console.log(`  Pour l'éviter, installe sur les postes : ${certs.autoriteCer}`);
  console.log("  (« Autorités de certification racines de confiance »).");
  console.log("  Si Windows demande d'autoriser Node.js sur le réseau, accepte pour les réseaux privés.");
  console.log("\n  Ctrl+C pour arrêter.\n");
});
