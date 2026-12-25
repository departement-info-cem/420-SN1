# Progression — exercices enregistrés dans le compte du cours

Enregistre dans Firebase la progression des exercices interactifs :

| Composant | Document Firestore |
| --- | --- |
| `ValidationConnaissances` (questionnaires d'auto-validation) | `progression/{uid}/questionnaires/{id}` |
| `TraceInteractive` (traces d'exécution interactives) | `progression/{uid}/traces/{id}` |
| `TentativeExercice` (exercices « comme à l'examen » saisis dans le site) | `progression/{uid}/tentatives/{id}` |

La fiche `progression/{uid}` contient le courriel de la session : les règles s'en servent pour retrouver
le groupe de l'étudiant·e quand un·e enseignant·e lit ses exercices.

## Utilisation

```tsx
const { sauvegarde, mettreAJour, etat, erreur, enregistrement } = useProgression<Sauvegarde>({
  type: "traces",           // ou "questionnaires", "tentatives"
  id: trace.id,             // lettres, chiffres, - et _ (80 caractères au plus)
  analyser: lireSauvegarde, // JSON enregistré (ou null) → sauvegarde; doit tolérer un contenu invalide
});

return (
  <VoileProgression etat={etat} erreur={erreur} enregistrement={enregistrement} nom="cette trace">
    {/* l'exercice, affiché avec `sauvegarde` (null pendant le chargement) */}
  </VoileProgression>
);
```

- `mettreAJour(modif)` remplace l'état local tout de suite et envoie le JSON 800 ms après la dernière
  modification (immédiatement si l'onglet est masqué ou la page quittée). En cas d'échec, nouvel essai
  après 5 s, sauf pour les erreurs définitives (accès refusé…).
- Une modification faite ailleurs (autre onglet, autre appareil) est adoptée si rien n'attend d'être envoyé ici.

## États (`etat`)

| État | Affichage |
| --- | --- |
| `connexion` | personne n'est connecté : exercice vide, flouté et inutilisable (`inert`), invitation à se connecter |
| `refuse` | session ouverte, mais adresse non inscrite au cours : exercice flouté, explication |
| `chargement` | l'exercice affiche son propre « Chargement… » (`sauvegarde` est null) |
| `pret` | exercice utilisable, modifications enregistrées |
| `erreur` | lecture impossible : message à la place de l'exercice (accès refusé ou réseau) |
| `horsLigne` | version hors ligne du site : exercice utilisable, rien n'est enregistré |

Un visiteur qui ne s'est jamais connecté ne télécharge pas le SDK Firebase : sans session mémorisée
(`CLE_SESSION`), l'état passe directement à `connexion`.

## Sécurité

Règles dans `firestore.rules` (à la racine), testées dans `firestore-tests/` (`npm test`) :

- l'étudiant·e lit et modifie ses exercices et sa fiche;
- un·e enseignant·e les lit et les liste (lecture seule) si son groupe est dans sa liste `groupes`;
- personne d'autre; chacun peut supprimer ses propres données (loi 25), même après son retrait de la liste.

Le JSON (`donnees`, 100 000 caractères au plus) n'est vérifié par les règles que pour sa forme : chaque
composant le revalide à la lecture.

## Anciennes données

Les sauvegardes du navigateur d'avant Firebase (`validation-connaissances:*`, `trace-interactive:*`) sont
effacées à la première connexion, sans transfert.

## Relire l'avancement ailleurs

`useSauvegardes(uid, ["questionnaires/r05", …], actif)` lit une fois des sauvegardes de la personne connectée (espace étudiant).
`memoire.ts` les garde 10 minutes et reçoit chaque envoi de `useProgression` : l'accueil est à jour sans relire Firebase.
