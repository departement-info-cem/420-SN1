# Mes groupes

Éléments communs au Suivi des activités, à la Carte des notions, à Étudiant·es et aux Journaux : même ordre, mêmes noms, mêmes réglages.

De haut en bas : `EntetePage` (titre, nombre, temps réel, actions à droite), `ChoixGroupe` (`ChoixGroupeProgression` dans le Suivi et la Carte :
progression de chaque groupe en couleur), `ChoixRencontre`, `Outils` (recherche, menu `Options`), `TitreTableau` (titre et légende), puis le tableau (`.tableauSuivi`, première colonne : `NomEtudiant`).

- `useChoix.ts` : le groupe et la rencontre sont dans l'adresse; sans eux, le dernier choix de l'onglet (`sessionStorage`), puis le choix par
  défaut de la page (premier groupe; tous les groupes dans Étudiant·es), qui n'est ni retenu ni écrit dans l'adresse. La règle est dans `choix.ts`, testée par `choix.test.mjs` (`npm run test:espace`).
- `useExclureTests.ts` : comptes de test inclus ou non dans les pourcentages, enregistré avec le compte (`preferences/{uid}`) et repris sur tous les appareils.
- `tri.tsx` : tri par clic sur un en-tête (`EnTeteTri`); un deuxième clic inverse l'ordre.
- La recherche (`useRecherche.ts`; `correspond`, `../Exercices/groupe.ts`) demande la clé : elle porte sur le nom, le matricule et GitHub.
