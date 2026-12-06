# AideMemoire — aide-mémoire personnalisé

Les étudiant·e·s **épinglent** (📌) des blocs de matière dans les rencontres, puis les **organisent** sur une
feuille personnelle (`/aidememoire/mon-aide-memoire`) : sections thématiques, ordre, largeur, parties masquées,
notes. À l'examen, la feuille est consultée en **lecture seule** dans la version hors ligne du site.

- Aucun serveur pour l'instant : la feuille est gardée dans le navigateur (`localStorage`). Le stockage
  passe par un adaptateur (`stockage.ts`) pour permettre de brancher Firebase plus tard.
- **La feuille ne contient que des références** aux blocs, jamais leur contenu : la page affiche toujours
  la version compilée du bloc. Impossible d'y ajouter autre chose que la matière du cours, même en
  modifiant le stockage du navigateur.
- Pas d'impression : l'aide-mémoire est fait pour être consulté à l'écran, comme à l'examen.

---

## 1. Parcours de l'étudiant·e

```mermaid
flowchart LR
    R[Rencontre : bloc 📌] --> A[« À classer »]
    A -->|✨ suggestion ou choix d'une section| S[Section thématique]
    S -->|Organiser : ordre, largeur, ✂️ masquer, 📝 note| S
    S --> C[Mode Consulter = vue d'examen]
```

1. **Épingler** : au survol d'un bloc (admonition ou bloc de code) d'une page de cours, le bouton 📌 l'ajoute
   ou le retire. Les blocs épinglés arrivent dans la section « 📥 À classer ».
2. **Organiser** (`?mode=organiser`) :
   - classer chaque bloc dans une section : bouton ✨ suggéré, « une autre section… », ou
     « ✨ Tout classer selon les suggestions » ;
   - réordonner les blocs et les sections par glisser-déposer (poignée ⠿, ou <kbd>Espace</kbd> puis les
     flèches au clavier), les flèches ↑ ↓ des sections, ou « 🔢 Trier selon l'ordre du cours » ;
   - 📂 déplacer un bloc vers une autre section ; largeur pleine ou demie (deux blocs côte à côte) ;
   - ✂️ masquer des parties d'un bloc ; 📝 ajouter une note (affichée sous le bloc, aussi à l'examen) ;
   - 🗑️ retirer un bloc ou une section (ses blocs retournent dans « À classer »).
3. **Consulter** (mode par défaut) : la feuille telle qu'à l'examen, en lecture seule. Les parties masquées
   disparaissent, les liens vers la matière du site sont désactivés, « À classer » passe à la fin.

### Outils de la page (deux modes)

- **Recherche** limitée à la feuille : sans accents ni majuscules, dans le contenu des blocs et les notes.
  Les blocs et sections sans résultat sont cachés, les occurrences surlignées ; <kbd>Entrée</kbd> /
  <kbd>Maj</kbd>+<kbd>Entrée</kbd> (ou ↑ ↓) passent d'une occurrence à l'autre (« 2 / 21 »).
- **Sommaire** : une pastille par section (couleur du thème, nombre de blocs). Un clic déplie la section et
  y amène; la pastille de la section en cours de lecture est allumée. ⊟ / ⊞ replie ou déplie toutes les
  sections (état gardé dans le navigateur).
- **Plein écran** (⛶, <kbd>Échap</kbd> pour quitter), le bandeau reste visible.
- **↗ Voir dans la rencontre** (au survol d'un bloc) : ouvre la page d'origine dans un nouvel onglet,
  sélectionne le bon onglet (`?onglet=`) et fait défiler jusqu'au bloc, mis en évidence (`#am-<ref>`).

---

## 2. Sections

Les sections ne sont **pas libres** : elles viennent d'une liste fixe définie par l'enseignant dans
[`src/data/aideMemoire.ts`](../../data/aideMemoire.ts). L'étudiant·e ne peut ni créer un titre libre, ni
renommer, ni recolorer une section (intégrité de l'aide-mémoire d'examen).

### `THEMES` : la liste des thèmes

Chaque thème a une clé, un libellé (avec emoji) et une couleur. **L'ordre du tableau est l'ordre du cours** :
il sert à « 🔢 Trier selon l'ordre du cours ». La première entrée est toujours `THEME_A_CLASSER`.

- Une section thématique n'existe sur la feuille que si elle contient au moins un bloc : elle est créée au
  premier bloc classé et **retirée automatiquement quand elle se vide** (sauf pendant un glisser-déposer).
- « À classer » est cachée quand elle est vide. Elle est en tête en mode Organiser, à la fin en mode Consulter.
- Les menus « Classer dans » et « 📂 Déplacer vers… » proposent **Mes sections** (thèmes déjà sur la feuille)
  puis **Nouvelle section** (les autres thèmes, préfixés de ＋).

### `SUGGESTIONS` : la section proposée ✨

Table `"rencontreN/onglet" → thème`, construite avec l'aide `tous(page, onglets, theme)` :

```ts
...tous("rencontre5", ["for", "zip", "forif", "forfor", "break"], "boucles"),
...tous("rencontre5", ["try-except"], "erreurs"),
```

Pour un bloc de « À classer », la page et l'onglet d'origine (tirés de son identifiant) donnent le thème
suggéré (`themeSuggere` dans `registre.ts`). Onglet absent de la table : pas de suggestion, l'étudiant·e
choisit. Rencontres couvertes : 1 à 5 et 9 à 12.

### Faire évoluer les sections

| Besoin | Où |
| --- | --- |
| Ajouter un thème | une ligne dans `THEMES`, à sa place dans l'ordre du cours |
| Nouvelle rencontre ou nouvel onglet | une ligne `tous("rencontreN", [onglets…], "theme")` dans `SUGGESTIONS` |
| Changer un libellé ou une couleur | sans risque |
| Retirer ou renommer une **clé** | ⚠️ les feuilles déjà enregistrées utilisent cette clé : prévoir une conversion dans `normaliser` (`stockage.ts`) |

---

## 3. Fonctionnement

### Des pages de cours aux fragments (compilation)

Le plugin local [`plugins/aide-memoire`](../../../plugins/aide-memoire) (déclaré dans `docusaurus.config.js`) :

- `ids.js` calcule un **identifiant stable** pour chaque bloc épinglable : `<page>/<onglet>/<bloc>`, par
  exemple `rencontre5/for/info-structure-de-la-boucle-for` (slug du titre de l'admonition, sinon empreinte du
  contenu; suffixe `-2`, `-3`… pour les doublons). Les onglets d'exercices, d'activités, de solutions et
  administratifs sont exclus (`ONGLETS_EXCLUS`) : le formatif ne doit pas se retrouver sur un aide-mémoire.
- `remark.js` ajoute cet identifiant aux blocs des pages de cours (prop `amId` des admonitions, option
  `amid=` des blocs de code), lu par les composants surchargés `src/theme/Admonition` et `src/theme/CodeBlock`,
  qui enveloppent le bloc dans `BoutonEpingler`.
- `generer.js` extrait chaque bloc dans un **fragment MDX autonome** `docs/_aidememoire/<id>.mdx` et écrit le
  registre `docs/_aidememoire/registre.js` (page, onglet, type, chargeur de chaque bloc). Ce dossier est
  généré à chaque compilation (et à chaque modification d'une rencontre en mode dev) et ignoré par git.

> ⚠️ Modifier le **titre** d'une admonition change son identifiant : le bloc disparaît des feuilles où il
> était épinglé (il s'affiche « Ce bloc n'existe plus sur le site du cours » en mode Organiser).

### Fichiers du composant

| Fichier | Rôle |
| --- | --- |
| `AideMemoireContext.tsx` | Fournisseur (monté dans `src/theme/Root.tsx`) : état de la feuille et toutes les actions (`basculer`, `classer`, `deplacerElement`, `placerSection`, `trierSections`, `definirMasques`, `definirNote`…). Retire les sections thématiques vides. |
| `stockage.ts` | Modèle (`AideMemoire` → `Section` → `Element`), adaptateur `localStorage` et `normaliser`, qui valide tout ce qui vient du stockage (références, masques, longueurs maximales). |
| `registre.ts` | Accès au registre généré : `blocs`, `pages`, `urlSource` (lien « Voir dans la rencontre »), `ancreBloc`, `themeSuggere`. |
| `BoutonEpingler.tsx` | Bouton 📌 autour des blocs des pages de cours; ancre `#am-<ref>` et mise en évidence du bloc ciblé. Aucun bouton dans la version hors ligne. |
| `Feuille.tsx` | La page : bandeau et sélecteur de mode, barre collante (recherche, plein écran, sommaire), sections, glisser-déposer (dnd-kit). |
| `ElementFeuille.tsx` | Un bloc de la feuille : barre d'actions (mode Organiser), rangée « Classer dans », note, lien vers la rencontre. |
| `BlocRendu.tsx` | Affiche le fragment MDX du bloc (chargé à la demande) et gère le masquage. |
| `recherche.ts` | Normalisation sans accents et surlignage (API CSS Custom Highlight). |
| `feuille.module.css`, `styles.module.css` | Styles de la page et du bouton 📌. |

La page elle-même est `docs/04-aidememoire/000-mon-aide-memoire.mdx` (`<Feuille />`).

### Stockage

| Clé `localStorage` | Contenu |
| --- | --- |
| `sn1-aide-memoire` | la feuille : `{ version: 1, sections: [{ id, theme, elements: [{ ref, masques, note, demi }] }], modifieLe }` |
| `sn1-aide-memoire-replis` | identifiants des sections repliées (préférence d'affichage seulement) |

Limites appliquées par `normaliser` : 50 sections, 500 blocs par section, 300 masques par bloc,
`NOTE_MAX` caractères par note.

### Masquage

Les parties masquées d'un bloc sont des identifiants (`Element.masques`) :

| Identifiant | Partie |
| --- | --- |
| `t` | titre de l'admonition |
| `3` | 4ᵉ enfant du contenu (paragraphe, liste, tableau, exemple…) |
| `3.1` | 2ᵉ élément de la liste (ou 2ᵉ rangée du tableau) qu'est le 4ᵉ enfant |

- Une liste ou un tableau se masque **en entier** (`3`, bouton « ✂️ Toute la liste » / « Tout le tableau »)
  **ou élément par élément** (`3.k`), jamais les deux : masquer le tout remplace les éléments, réafficher
  le tout réaffiche tout, cliquer un élément d'une liste masquée ne réaffiche que lui, et masquer tous les
  éléments un à un équivaut à masquer la liste.
- Le masquage est un `<style>` généré, limité au bloc (`data-am-portee`) : partie grisée en mode Organiser,
  `display: none` en mode Consulter (`.am-feuille--examen`). Les admonitions imbriquées ne sont jamais
  confondues avec l'admonition principale. Le contenu du bloc n'est jamais modifié.
- Les blocs de code ne sont pas masquables.

---

## 4. Version hors ligne (examen)

`npm run offline` compile le site avec `OFFLINE=1` (`customFields.horsLigne` dans `docusaurus.config.js`) :

- la page n'offre que le mode **Consulter** (aucun sélecteur de mode, aucune modification possible);
- aucun bouton 📌 dans les rencontres.

> La feuille est lue dans le `localStorage` du site où elle est consultée. Le transfert de la feuille vers la
> version hors ligne (ou la consultation depuis un compte, avec Firebase) reste à mettre en place.

Pour tester le build hors ligne : servir `build-offline` (par exemple `python -m http.server`) et ouvrir les
pages avec le suffixe `.html`. Ne pas lancer une compilation pendant que le serveur de dev tourne : les deux
utilisent le dossier `.docusaurus`.
