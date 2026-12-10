export async function resolve(specifier, contexte, suivant) {
  try {
    return await suivant(specifier, contexte);
  } catch (erreur) {
    if (erreur?.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      return suivant(`${specifier}.ts`, contexte);
    }
    throw erreur;
  }
}
