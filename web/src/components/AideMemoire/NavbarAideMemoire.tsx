import React from "react";
import type { Props as DefaultNavbarItemProps } from "@theme/NavbarItem/DefaultNavbarItem";
import { LienSidebarNavbarItem } from "../NavigationRapide";
import { useAideMemoire } from "./AideMemoireContext";

/** Page personnelle, réservée aux personnes connectées. */
const DOC_PERSONNEL = "aidememoire/mon-aide-memoire";
/** Première page de la section pour les visiteurs non connectés. */
const DOC_PUBLIC = "aidememoire/types";

interface Props extends DefaultNavbarItemProps {
  readonly sidebarId: string;
  readonly docsPluginId?: string;
}

/**
 * Onglet « Aide-mémoire » de la navbar (type « custom-aideMemoire » dans docusaurus.config.js).
 * Mène à « Mon aide-mémoire » pour une personne connectée, sinon à la première page publique : la page
 * personnelle n'est jamais proposée sans session (son entrée du menu de gauche est aussi cachée).
 * Reste actif sur toutes les pages de la section, comme un onglet docSidebar.
 */
export default function NavbarAideMemoire(props: Props) {
  const { disponible } = useAideMemoire();
  return <LienSidebarNavbarItem {...props} docIdCible={disponible ? DOC_PERSONNEL : DOC_PUBLIC} />;
}
