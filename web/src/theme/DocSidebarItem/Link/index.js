import React from 'react';
import clsx from 'clsx';
import Link from '@theme-original/DocSidebarItem/Link';
import BarreRencontre from '@site/src/components/Exercices/BarreRencontre';
import {rencontreDuLien, useComptesRencontre} from '@site/src/components/Exercices/useComptesRencontre';

/**
 * Menu de gauche : sous chaque rencontre qui a des exercices, mini-barre de progression de l'étudiant connecté
 * (parfait / à améliorer / en erreur; sans consentement IAG : remis seulement). Les autres liens et les autres
 * personnes voient le menu habituel.
 */
export default function DocSidebarItemLinkWrapper(props) {
  const rencontre = rencontreDuLien(props.item.href);
  const comptes = useComptesRencontre(rencontre);
  if (!comptes) return <Link {...props} />;
  const item = {
    ...props.item,
    label: (
      <>
        {props.item.label}
        <BarreRencontre comptes={comptes} rencontre={rencontre} />
      </>
    ),
    className: clsx(props.item.className, 'avec-barre-exercices'),
  };
  return <Link {...props} item={item} />;
}
