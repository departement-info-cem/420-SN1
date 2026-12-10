// Pour les tests seulement : permet à Node d'importer « ./calculs » comme le fait le site (sans extension).
// Utilisé par « npm run test:exercices » (node --import ./src/components/Exercices/resoudre-ts.mjs).
import { register } from "node:module";

register("./hooks-ts.mjs", import.meta.url);
