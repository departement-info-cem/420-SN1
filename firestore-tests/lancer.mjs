// Lance les tests des règles : démarre l'émulateur Firestore, exécute regles.test.mjs, puis arrête l'émulateur.
// Usage : npm test (règles) ou npm run test:fonctions (functions/enseignants.js), dans ce dossier. Aucun projet Firebase réel n'est touché (projet fictif « demo-sn1 »).
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const env = { ...process.env };

// Windows : l'émulateur (Java) crée un socket local dans le dossier temporaire. Si ce chemin est abrégé
// (ex. C:\Users\PRENOM~1.NOM\...), Java échoue avec « Unable to establish loopback connection ».
// On lui donne un dossier au chemin complet et court.
if (process.platform === "win32") {
  const dossierSocket = join(homedir(), ".firebase-emulateur-sock");
  mkdirSync(dossierSocket, { recursive: true });
  env.JAVA_TOOL_OPTIONS = `${env.JAVA_TOOL_OPTIONS ?? ""} -Djdk.net.unixdomain.tmpdir=${dossierSocket}`.trim();
}

// Sans argument : tous les tests de « npm test ». Avec un fichier en argument : lui seul.
const TESTS =
  "node regles.test.mjs && node evaluations.test.mjs && node --import ../web/src/components/Exercices/resoudre-ts.mjs parcours-evaluation.test.mjs";

const resultat = spawnSync(
  "npx",
  ["firebase", "emulators:exec", "--only", "firestore", "--project", "demo-sn1", `"${process.argv[2] ? `node ${process.argv[2]}` : TESTS}"`],
  { cwd: ici, env, stdio: "inherit", shell: true },
);
process.exit(resultat.status ?? 1);
