import React from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useCompte } from "./CompteContext";
import Avatar from "./Avatar";
import styles from "./styles.module.css";

interface Props {
  readonly mobile?: boolean;
  readonly className?: string;
}

/** Élément « custom-compte » de la navbar : « Se connecter », ou l'avatar et le surnom une fois connecté. */
export default function NavbarCompte({ mobile, className }: Props): JSX.Element | null {
  const { statut, horsLigne, uid, courriel, profil, role } = useCompte();
  if (horsLigne) return null;

  const connecte = statut === "connecte" && uid && courriel;
  const nom = profil?.surnom || courriel?.split("@")[0] || "";
  const libelle = connecte ? (role === "enseignant" ? "Mon espace" : nom) : "Se connecter";
  const contenu = (
    <span className={styles.navbarCompte}>
      {connecte ? (
        <Avatar graine={uid} nom={nom} image={profil?.avatar} taille={22} />
      ) : (
        <span aria-hidden="true">👤</span>
      )}
      <span className={mobile ? undefined : styles.navbarLibelle}>{libelle}</span>
    </span>
  );
  const destination = connecte ? "/mon-espace" : "/connexion";

  if (mobile) {
    return (
      <li className="menu__list-item">
        <Link className={clsx("menu__link", className)} to={destination}>
          {contenu}
        </Link>
      </li>
    );
  }
  return (
    <Link className={clsx("navbar__item navbar__link", className)} to={destination} aria-label={libelle} title={libelle}>
      {contenu}
    </Link>
  );
}
