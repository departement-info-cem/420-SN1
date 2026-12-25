import React from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useCompte } from "./CompteContext";
import MenuCompte from "./MenuCompte";
import styles from "./styles.module.css";

interface Props {
  readonly mobile?: boolean;
  readonly className?: string;
  /** Fourni par Docusaurus dans le menu mobile : le referme. */
  readonly onClick?: () => void;
}

/** Élément « custom-compte » de la navbar : « Se connecter » ou, une fois connecté·e, le menu du compte. */
export default function NavbarCompte({ mobile, className, onClick }: Props): JSX.Element | null {
  const { statut, horsLigne, uid, identifiant, profil } = useCompte();
  if (horsLigne) return null;
  if (statut === "connecte" && uid && identifiant) return <MenuCompte nom={profil?.surnom || "Mon espace"} mobile={mobile} className={className} onNaviguer={onClick} />;

  const libelle = "Se connecter";
  const contenu = (
    <span className={styles.navbarCompte}>
      <span aria-hidden="true">👤</span>
      <span className={mobile ? undefined : styles.navbarLibelle}>{libelle}</span>
    </span>
  );
  if (mobile) {
    return (
      <li className="menu__list-item">
        <Link className={clsx("menu__link", className)} to="/connexion">
          {contenu}
        </Link>
      </li>
    );
  }
  return (
    <Link className={clsx("navbar__item navbar__link", className)} to="/connexion" aria-label={libelle} title={libelle}>
      {contenu}
    </Link>
  );
}
