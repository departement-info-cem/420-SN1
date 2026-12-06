import React from "react";
import NavbarColorModeToggle from "@theme/Navbar/ColorModeToggle";

interface Props {
  readonly mobile?: boolean;
}

/**
 * Élément « custom-theme » de la navbar : le bouton clair/sombre, à la position choisie dans docusaurus.config.js
 * (avant le compte). Dans le menu mobile, Docusaurus affiche déjà le sien dans l'en-tête.
 */
export default function BoutonTheme({ mobile }: Props): JSX.Element | null {
  if (mobile) return null;
  return <NavbarColorModeToggle className="bouton-theme-navbar" />;
}
