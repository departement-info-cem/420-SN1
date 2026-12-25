export async function resolve(specifier, contexte, suivant) {
  try {
    return await suivant(specifier, contexte);
  } catch (erreur) {
    if (erreur?.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      return suivant(`${specifier}.ts`, contexte);
    }
    // Dossier importé par son index.ts (ex. « ../../data/notions »).
    if (erreur?.code === "ERR_UNSUPPORTED_DIR_IMPORT") return suivant(`${specifier}/index.ts`, contexte);
    throw erreur;
  }
}
