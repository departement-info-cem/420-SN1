# Evaluations — évaluations en classe

Contrôles notés, intra et final (partie sans PyCharm), passés **en classe** sur le site. Spécification :
`PLAN-EVALUATIONS.md` (racine du dépôt). Maquettes : artefact « Évaluations - maquettes ».

## Parcours

| Qui | Où | Quoi |
|---|---|---|
| Enseignant·e | `/mon-espace/evaluations` (section « Évaluations » du menu) | **Lancer une évaluation** : groupe, évaluation, lancement (code de 5 caractères généré), projeter le code, machines connectées, « faire quitter », clôturer puis terminer la séance. **Éditeur** : import/export JSON, modification, versions des questions, **aperçu étudiant·e** (version par version, avec ou sans les réponses attendues). **Résultats** : coller la clé privée, déchiffrer, corriger, exporter pour LÉA. |
| Étudiant·e | `/evaluation` (plein écran, sans navigation) | Connexion GitHub → code → réponses (sauvegardées sur la machine) → soumission chiffrée → réponses attendues (contrôles) ou accusé de réception. |
| Toute machine | toutes les pages | `PorteEvaluation` (monté dans `src/theme/Root.tsx`) redirige vers `/evaluation` pendant une séance active qui concerne l'étudiant·e connecté·e (voir « Séances simultanées »). |

Les évaluations se passent **sur le site public** : aucun serveur à faire rouler en classe. La présence en classe n'est
pas vérifiée par le site : il faut le code de connexion, et l'enseignant·e compare la liste des machines connectées avec
les personnes dans le local. Sur le site public, un visiteur sans compte n'est jamais redirigé : il ouvre
`/evaluation` (adresse affichée pendant la séance). **Terminer la séance** après l'évaluation : tant qu'elle est active,
les groupes visés y sont envoyés, même de la maison.

## Fichiers

| Fichier | Rôle |
|---|---|
| `types.ts` | Modèle : contenu (sans réponses), corrigé, séance, machines, réponses, soumission chiffrée. |
| `importation.ts` | Format JSON d'échange (une évaluation complète, réponses comprises) : lecture validée (messages en français), écriture. |
| `correction.ts` | Notes automatiques (réutilise `estCorrecte` de ValidationConnaissances et `corriger` de TraceInteractive), notes manuelles, total. |
| `../TraceInteractive/evaluation.tsx` | Trace à remplir et trace corrigée : les mêmes que dans les pages du cours, sans ce qui donnerait la réponse pendant l'évaluation. |
| `chiffrement.ts` | Web Crypto : couple RSA-OAEP 2048 par enseignant·e, chiffrement hybride AES-GCM 256, clé privée PEM ou courte (« SN1-… », 346 caractères). |
| `contexte.ts` | Serveur local (localhost, IP) ou site public. |
| `local.ts` | Identifiant de machine, sauvegarde automatique des réponses (localStorage, effacée à la soumission), sortie du mode. |
| `services.ts` | Accès Firestore (chargé à la demande). |
| `seances.ts` | Choix de la séance d'une machine ou d'un·e étudiant·e parmi celles en cours. |
| `PorteEvaluation.tsx` | Redirection vers l'évaluation pendant une séance. |
| `PageEtudiant.tsx`, `Saisie.tsx`, `Lecture.tsx` | Parcours étudiant·e ; saisie et lecture des trois genres d'éléments. La réponse à une question s'écrit dans `../ConsoleReponse`, partagée avec `ValidationConnaissances`. |
| `PageEnseignant.tsx`, `Seance.tsx`, `Editeur.tsx`, `Apercu.tsx`, `Resultats.tsx` | Espace enseignant. |

## Données (Firestore, préfixe `eval`)

Voir l'en-tête de la section « Évaluations » de `firestore.rules`. Points clés :

- **Les réponses ne sont jamais lisibles pendant l'évaluation** : le contenu (`evalContenus`) n'en contient aucune ; le
  corrigé (`evalCorriges`) n'est lu par un·e étudiant·e qu'après sa soumission, et seulement si l'évaluation le permet.
  La note automatique est donc calculée dans le navigateur de l'enseignant·e, après déchiffrement.
- **Le code de connexion** (`evalCodes`) n'est lisible que par les enseignant·es : les règles le comparent à celui que
  l'étudiant·e écrit dans `evalParticipants`.
- **Une seule complétion** : `evalSoumissions/{evaluation}__{uid}` ne se crée qu'une fois et ne se modifie que par
  l'enseignant·e (notes ajustées, re-chiffrées).
- **Machines** (`evalMachines`) : identifiées pour l'enseignant·e par l'étudiant·e connecté·e (N° étudiant, nom,
  prénom). Une machine n'apparaît qu'après la connexion GitHub. « Faire quitter » l'exclut pour la séance.
- **Quota Firestore** (`suivi.ts`) : une machine n'écrit que si sa progression change (au plus toutes les 15 s), sinon
  toutes les 2 minutes; « inactive » s'affiche après 5 minutes. Sa fiche n'est relue qu'à la première déclaration, et
  l'écran de séance ne charge chaque nom qu'une fois.

## Séances simultanées

Une séance par enseignant·e (`evalSession/{courriel}`, `evalCodes/{courriel}`), lancée pour un ou plusieurs de ses groupes :

- **avant la connexion** (serveur local seulement), une machine suit la séance lancée depuis la même adresse (`hote`); si elle a été lancée depuis
  `localhost`, l'adresse du local est inconnue et toutes les machines la suivent;
- **après la connexion**, l'étudiant·e suit la séance de son groupe; celle d'un autre groupe ne la ou le dérange pas;
- **le code** est essayé dans sa séance, puis dans les autres : un rattrapage avec un autre groupe est possible. La séance
  rejointe prime ensuite sur celle du groupe (sessionStorage, par compte);
- **rattrapage sans groupe** : personne n'est redirigé après la connexion, l'adresse projetée mène à `/evaluation`;
- clôturer, faire quitter et terminer n'agissent que sur sa propre séance. Un·e administrateur·rice peut fermer une
  séance oubliée.

## Blocage des notes de l'aide-mémoire

Lancer un intra ou un final **noté** bloque les notes de l'aide-mémoire pour tous les groupes de tou·tes les enseignant·es
(`blocageNotes/etat`, `blocageNotes.ts`, `EncadreNotes.tsx`), après une confirmation. Les examens suivants ajoutent leurs
groupes, sans nouvelle confirmation. Fermer une séance ne lève rien : n'importe quel·le enseignant·e lève le blocage, pour tout
le monde, avec un avertissement s'il reste des groupes. Un rattrapage ne bloque rien. `firestore.rules` refuse les écritures.

**Déploiement** : les règles avant le site (`firebase deploy --only firestore:rules`), sinon lancer un examen est refusé; puis
les fonctions (suppression d'un étudiant).

## Après la soumission

Si l'évaluation montre les réponses attendues (`revelerReponses`), l'étudiant·e voit (`Revelation` de
`PageEtudiant.tsx`; même vue dans l'aperçu de l'Éditeur) :

- son **pointage**, calculé dans son navigateur par `bilan()` : le corrigé ne devient lisible qu'après la soumission. Les
  codes à écrire sont annoncés « à corriger »; un ajustement fait ensuite par l'enseignant·e n'y paraît pas;
- pour chaque élément : sa note, sa réponse, la réponse attendue et l'**explication**;
- **▶ Exécuter pas à pas** : le composant des pages du cours (`../ExecutionPasAPas`). `prealable` (facultatif, sur une
  question) est le code des données communes, déjà dans les consignes : il est préparé avant, sans être tracé (R11).

## Versions des questions

Une question peut avoir plusieurs versions (`variantes` : même notion, code différent), comme les contrôles R02 à R10
(3 versions). Chaque étudiant·e reçoit **une** version pour toute l'évaluation, tirée de son compte (`versionPour` :
stable d'un rechargement à l'autre, répartie au hasard dans la classe). Elle est enregistrée dans la soumission chiffrée
(`variante`) et la correction compare avec les réponses de cette version.

## Contenus

Les vrais contenus (7 contrôles, 2 intras, 2 finaux) contiennent les réponses : ils sont dans le dépôt **privé**
`420-SN1-prof`, dossier `evaluations/`, **jamais dans ce dépôt, qui est public**. Ils sont déjà importés en production
(Éditeur → « Importer un fichier JSON… »). `outils/convertir-controles.py` y écrit les contrôles à partir de
`questionnaires-evaluation.zip`; il refuse d'écrire dans ce dépôt.

`exemple-controle.json` (ce dossier) : contrôle inventé, pour les tests et les démonstrations.

Les questions d'affichage valent tout ou rien (correction automatique) : ajuster la note dans Résultats au besoin.

## Format d'import

Voir l'en-tête de `importation.ts`. Les éléments sont de type `question` (réponse à écrire), `trace` (code,
`portees` et `etapes` comme `TraceInteractive`; dans l'éditeur, elles sont toujours calculées à partir du code, et le seuil est celui des exercices, 50 %) ou `code` (énoncé, `depart` optionnel pré-rempli dans la zone de l'étudiant·e, solution possible, grille).

## Serveur local (facultatif)

Plus nécessaire : le site public suffit. Le serveur local redirige en plus les machines pas encore connectées.

`npm run serveur-https` (ou `serveur-https.bat`) : construit le site au besoin, gère les certificats
(`scripts/certificat-classe.mjs`) et sert en HTTPS sur le port 3443 — `crypto.subtle` exige HTTPS sur les postes.
`npm run certificat-https` crée ou renouvelle seulement les certificats.

## Démonstration avec le serveur local (facultatif)

1. **Adresse IP du PC du local** : la noter (`ipconfig`), puis vérifier qu'elle figure dans la console Firebase,
   Authentication → Paramètres → Domaines autorisés (déjà présentes : `192.168.2.90`, `192.168.2.10`). Sans elle, la
   connexion GitHub échoue sur les postes.
2. **Serveur** : `serveur-https.bat --build` (ou `npm run serveur-https -- --build`). Accepter Node.js dans le pare-feu
   Windows (réseaux privés). Noter l'adresse « Postes du local » affichée.
3. **Certificat** (une fois par poste) : installer `web\certs\autorite-sn1.cer` dans « Autorités de certification racines
   de confiance », ou accepter l'avertissement du navigateur à la première visite.
4. **Sur un 2ᵉ poste**, ouvrir l'adresse : la console du navigateur doit répondre `true` à `window.isSecureContext`.
5. **Parcours** (avec l'évaluation « exemple », `web/src/components/Evaluations/exemple-controle.json`) :
   - enseignant·e : Mon espace → Évaluations → Lancer une évaluation → lancer; projeter le code;
   - 2ᵉ poste : ouvrir l'accueil → redirection vers l'évaluation → connexion GitHub → code → répondre;
   - fermer l'onglet du 2ᵉ poste puis rouvrir : retaper le code, les réponses reviennent;
   - « Faire quitter » la machine, vérifier qu'elle revient au cours, puis « Réintégrer »;
   - soumettre (ou clôturer pour vérifier la soumission automatique), terminer la séance;
   - Résultats : coller la clé privée, corriger le code à écrire, exporter le XLSX et l'ouvrir dans Excel.
6. **Après** : supprimer l'évaluation « exemple » dans l'Éditeur si elle n'est plus utile.

## Tests

- `npm run test:evaluations` (web/) : chiffrement, import, correction, contexte.
- `npm test` (firestore-tests/) : règles, dont `evaluations.test.mjs`.

## Limites connues

- Une machine fermée avant la clôture ne soumet rien : ses réponses restent dans le localStorage de ce poste, et
  l'étudiant·e peut les retrouver en retapant le code tant que la séance dure.
- Les séances (`evalSession`) sont lisibles sans connexion (pour rediriger les machines avant la connexion GitHub) :
  elles ne contiennent ni code ni réponse, mais elles contiennent le courriel de l'enseignant·e, ses groupes et
  l'adresse du local.
- La connexion GitHub depuis une adresse IP exige que cette adresse figure dans les domaines autorisés de Firebase
  Authentication (vérifié : les adresses IP y sont acceptées; `192.168.2.90` et `192.168.2.10` y sont déjà).
