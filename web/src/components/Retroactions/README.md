# Retroactions — visionneuse des rétroactions (espace enseignant)

Page `/mon-espace/retroactions` : les enseignant·es y consultent les rétroactions laissées par les étudiant·es avec
le composant `<Feedback />` des pages du cours (`src/components/Feedback`, voir son README pour l'envoi, les
données et les règles Firestore).

- **Réservée aux enseignant·es** : sans session, redirection vers `/connexion`; un·e étudiant·e voit « Cette page
  est réservée aux enseignant·es ». Firestore refuse aussi la lecture aux autres (`firestore.rules`).
- Accès : lien « Rétroactions » dans l'espace enseignant (`/mon-espace`, `LienRetroactions.tsx`), ou « Voir dans la
  visionneuse » dans le résumé qu'un `<Feedback />` affiche aux enseignant·es.
- **En temps réel** : une nouvelle rétroaction ou une note interne apparaît sans recharger la page.
- Les rétroactions des enseignant·es (essais envoyés avant qu'elles leur soient interdites) sont écartées.
- Ancienne application séparée `visionneuse-retroactions-sn1`, intégrée au site en décembre 2026.

---

## 1. La page

```
← Mon espace
◈ Rétroactions des pages du cours      [Filtres : recherche · 🌐 Pages · 📋 Sondages]  [.csv]  ⟳ 15 h 10
┌ Du 7 novembre au 7 décembre · 30 jours · 12 rétroactions · moyenne 3.80   [7 j|30 j|60 j|90 j|Tout] [▴] ┐
│ chronologie : un point par rétroaction (hauteur = note), barres par jour, fenêtre réglable              │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
NOTE [1★…5★] · Vue [Par sondage ▾] · Ordre [A→Z] [Note] · 4 sondages            9 commentées (75 %)
▸ Rencontre #1 - Types                                             ▬▬▬▬  3.0 · 2
▾ Rencontre #4 - if                                                ▬▬▬▬  2.0 · 1
    Tri [Récents] [Critiques]
    ┃ ★★☆☆☆ ?onglet=if · il y a 1 min · Windows · Chrome            [📝 Note]
    ┃ Un exemple avec elif serait utile.
    ┃ etudiant.test@cegepmontpetit.ca
```

### Période et chronologie

- La **chronologie** couvre toutes les rétroactions, depuis la plus ancienne (90 jours au moins) jusqu'à
  l'ouverture de la page. Points : une rétroaction (plus opaque si elle a un commentaire), survol = aperçu.
  Barres : nombre de rétroactions par jour, par note.
- La **période affichée** (par défaut les 30 derniers jours) se règle en glissant les poignées ou la fenêtre, ou
  avec les préréglages; « Tout » couvre toute la chronologie. Le résumé de la période (nombre, moyenne) et la liste
  ne montrent que ce qui est dans la période.
- Le bouton ▴ replie la chronologie.

### Filtres

| Filtre        | Effet                                                                              |
| ------------- | ---------------------------------------------------------------------------------- |
| Recherche     | Texte dans le commentaire, la note interne ou le courriel (surligné dans la liste) |
| 🌐 Pages       | Pages du site (cases à cocher)                                                     |
| 📋 Sondages    | `surveyId` (seulement ceux des pages retenues)                                     |
| NOTE 1★ à 5★  | Une ou plusieurs notes                                                             |

Pages et sondages : tout coché ou rien coché = pas de filtre; sinon le bouton est coloré et indique le nombre
d'éléments retenus. Les nouvelles pages et les nouveaux sondages sont retenus d'office.

### Vues

| Vue           | Contenu                                                                                 |
| ------------- | --------------------------------------------------------------------------------------- |
| Par sondage   | Un groupe repliable par `surveyId` : répartition des notes, moyenne, nombre             |
| Par page      | Un groupe par page (chemin)                                                              |
| Rétroactions  | Liste à plat, avec la page de chaque rétroaction                                        |

Ordre des groupes : alphabétique (A→Z / Z→A) ou par moyenne. Tri des rétroactions (dans un groupe ou dans la liste) :
récentes / anciennes, ou critiques / meilleures.

### Une rétroaction

Bordure de la couleur de la note, sondage, étoiles, onglet (`?onglet=…`), date, système et navigateur, commentaire,
puis qui a répondu :

| Affiché                                                    | Cas                                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| `prenom.nom@cegepmontpetit.ca` (uid au survol)             | Cas normal                                                 |
| `compte <uid>`                                             | Envoyée par une personne connectée avant l'ajout du courriel |
| `étudiant·e non identifié·e (avant la connexion obligatoire)` | Importée de l'ancienne base (envoyée sans connexion)      |

**📝 Note interne** (au survol de la rétroaction) : remarque de l'enseignant·e, enregistrée en quittant la zone de
texte (ou <kbd>Échap</kbd>), visible des autres enseignant·es seulement, 2000 caractères au plus. Une note
existante s'affiche sous le commentaire; un clic la modifie.

### Export

`.csv` exporte les rétroactions **affichées** (période et filtres) : identifiant, sondage, note, commentaire,
note interne, page, onglet, URL, userAgent, date, système, navigateur, courriel, uid, domaine.

### Lien depuis un composant

`/mon-espace/retroactions?sondage=Rencontre%20%234%20-%20if` : seulement ce sondage (le filtre « Sondages » est
modifié), vue « Par sondage », toute la chronologie, groupe ouvert. Le filtre reste mémorisé : « Tout
sélectionner » pour revoir tous les sondages.

### Préférences

Gardées dans le navigateur (clés `sn1-retroactions-…`) : vue, ordres de tri, chronologie repliée, pages et
sondages décochés. **Aucune donnée des rétroactions** n'est gardée dans le navigateur après la visite.

---

## 2. Fonctionnement

### Fichiers

| Fichier                | Rôle                                                                              |
| ---------------------- | --------------------------------------------------------------------------------- |
| `PageRetroactions.tsx` | Contrôle d'accès (connexion, rôle), puis chargement et visionneuse                |
| `useRetroactions.ts`   | Écoute la collection en temps réel, écarte les enseignant·es, normalise            |
| `donnees.ts`           | Type `Retroaction`, normalisation des documents, regroupements, tris, dates, CSV  |
| `Visionneuse.tsx`      | Page : en-tête, filtres, période, vues, préférences, lien `?sondage=`             |
| `Chronologie.tsx`      | Graphique SVG et réglage de la période                                            |
| `Filtres.tsx`          | Menus à cases à cocher (pages, sondages)                                          |
| `Groupe.tsx`           | Groupe repliable et boutons de tri                                                |
| `CarteRetroaction.tsx` | Une rétroaction et sa note interne                                                |
| `Icones.tsx`           | Étoiles, flèches, chevrons, stylo                                                 |
| `LienRetroactions.tsx` | Lien affiché dans l'espace enseignant                                             |
| `styles.module.css`    | Styles; couleurs en variables (`--encre`, `--r1` à `--r5`…), thèmes clair et sombre du site |

La route est `src/pages/mon-espace/retroactions.tsx` (`BrowserOnly` : la page n'existe que dans le navigateur).
L'accès à Firestore passe par `src/components/Compte/services.ts` : `ecouterRetroactions`,
`enregistrerNoteRetroaction`, `lireCourrielsEnseignants`.

### Normalisation (`normaliser` dans `donnees.ts`)

Les documents n'ont pas tous la même forme (voir l'historique du README de `Feedback`) :

- dates : `Timestamp` Firestore (nouvelles) ou texte ISO (importées) → texte ISO;
- `uid` et `courriel` absents des documents importés (ils ont `visitorId`, ignoré);
- un document sans note valide (1 à 5) ou sans date est ignoré.

### Coût (quotas gratuits de Firebase)

L'ouverture de la page lit **toute la collection** (une lecture par rétroaction, environ 1 100 en décembre 2026),
puis seulement les changements tant que la page reste ouverte. Pour une consultation occasionnelle par quelques
enseignant·es, on reste loin du quota gratuit (50 000 lectures par jour). Si la collection devient très grande,
limiter la lecture à une période (requête sur `submittedAt`) dans `ecouterRetroactions` — attention : les documents
importés ont une date en texte, qu'une requête sur un `Timestamp` ne retrouverait pas.
