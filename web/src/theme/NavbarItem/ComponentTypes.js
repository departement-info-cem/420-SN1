import ComponentTypes from "@theme-original/NavbarItem/ComponentTypes";
import {
  ProchainCoursNavbarItem,
  TpCourantNavbarItem,
} from "@site/src/components/NavigationRapide";
import NavbarCompte from "@site/src/components/Compte/NavbarCompte";
import BoutonTheme from "@site/src/components/BoutonTheme";

// Types d'éléments de navbar utilisables dans docusaurus.config.js
export default {
  ...ComponentTypes,
  "custom-prochainCours": ProchainCoursNavbarItem,
  "custom-tpCourant": TpCourantNavbarItem,
  "custom-theme": BoutonTheme,
  "custom-compte": NavbarCompte,
};
