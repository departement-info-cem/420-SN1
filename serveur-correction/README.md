# Serveur de correction (file d'attente → exécution → Qwen → site)

Programme Python qui tourne sur chacun des 3 serveurs. Il n'a accès **ni à la base de données, ni aux dépôts des étudiants** :
il reçoit un exercice à la fois dans une file d'attente et renvoie son résultat à une fonction du site.

```
push GitHub → relaisGithub → file « push-recus » → preparerCorrection → file « corrections » → correcteur.py
                                                        │ sans consentement, .md                     │
                                                        └──────────────► Firestore ◄── serveurCorrection
```

1. `relaisGithub` (`../functions/relais-github.js`) reçoit le push. Le nom du dépôt est chiffré dans la file.
2. `preparerCorrection` (`../functions/preparer-correction.js`) lit le code au commit exact. Un fichier vide ou identique au
   gabarit Classroom est ignoré. Sans consentement (`consentements/{uid}.retroactionIag`), ou pour un **fichier de réponses
   `.md`**, l'exercice est « Remis », sans vérification : le code n'est ni conservé, ni envoyé. Avec consentement, l'exercice
   passe « En correction » et `{ numero, fichier, code }` part dans la file « corrections ».
3. `correcteur.py` fait relire le consentement (`commencer`), exécute une fois le programme dans un conteneur Docker isolé, puis
   demande à Qwen (IA locale) le **statut** (`parfait`, `a-ameliorer`, `erreur`), les lignes à revoir, les verdicts des
   notions et une remarque. Règle mécanique : un programme qui plante ou dépasse le délai est toujours `erreur`.
4. `serveurCorrection` (`../functions/serveurs.js`) vérifie le résultat et le range (`../functions/resultats.js`) :
   `progression/{uid}/exercices/{id}`, `progression/{uid}/brouillons/{id}` (texte en attente de validation par l'enseignant) et
   l'index du suivi `suiviGroupes/{groupe}`. Le site lit ce seul petit document pour savoir qui a changé, puis ne
   télécharge que les exercices modifiés (`majLe` > dernière date vue). Tout autre programme qui modifie un exercice doit
   aussi mettre à jour `majLe` et cet index.

`numero` dit à qui appartient l'exercice, mais il est chiffré et signé : le serveur ne peut ni le lire ni en fabriquer un. Il
ne sert qu'une fois, et seulement pour le code envoyé. Une remise plus récente remplace celle qui attend.

Pour les statuts `parfait` et `a-ameliorer` seulement, le correcteur joint la **solution possible**, prise dans le dépôt privé
`departement-info-cem/420-SN1-prof` (`exercices/code_solution`, fichier du même nom que celui de l'étudiant, quel que soit
le dossier de rencontre). Pour `erreur`, l'étudiant ne la voit pas.

Les 3 serveurs partagent **la même file** : chaque message est traité par un seul serveur. Si un serveur tombe pendant un
traitement, Pub/Sub redonne le message à un autre.

| Fichier | Rôle |
|---|---|
| `correcteur.py` | Programme principal (file d'attente, exécution, Qwen) |
| `liaison.py` | Seul lien avec le site : résultats, état de la machine et consignes, par la fonction `serveurCorrection` |
| `evaluation.py` | Exécution, message à Qwen, validation et encadrement de son statut (sans dépendance) |
| `agent.py` | Agent de la machine, toujours en marche : active, désactive et met à jour le serveur à la demande du site |
| `lancer-agent.sh` | Garde l'agent en marche; revient au commit précédent si une mise à jour l'empêche de démarrer |
| `machines/` | Scripts propres à une machine : `dgx/` (tmux et Basalt) et `modele/` (à adapter) |
| `test_agent.py` | Tests de `agent.py` : `python -m unittest test_agent` |
| `presence.py` | État du correcteur (local) et signes de vie de l'agent, pour la page **Administration → Serveurs de correction** du site |
| `test_presence.py` | Tests de `presence.py` : `python -m unittest test_presence` |
| `test_traiter.py` | Tests de `correcteur.py` et de `liaison.py` : `python -m unittest test_traiter` |
| `test_evaluation.py` | Tests de `evaluation.py` : `python -m unittest test_evaluation` |
| `catalogue.json` | Exercices et sujets des rencontres, **généré** (pas dans le dépôt). **Régénéré à chaque démarrage du correcteur** à partir des pages du cours (`CATALOGUE_AUTO=oui`, Node requis, correcteur placé dans une copie du dépôt `420-SN1`); sinon le fichier existant sert. À la main : `node serveur-correction/exporter-catalogue.cjs` depuis `420-SN1` |
| `420-SN1-prof/exercices/code_solution/regles-correction.md` | Règles de correction communes aux enseignants (générales, par rencontre, par exercice), **relues avant chaque correction** et transmises à Qwen avec les notions vues jusqu'à la rencontre de l'exercice |
| `correcteur.env.exemple` | Configuration à copier en `correcteur.env` |

## Une seule fois (Google Cloud)

1. **Compte de service** : IAM → Service accounts → créer `correcteur-sn1`, puis :
   - sur le projet : rôle **Pub/Sub Subscriber** (lire les files d'attente);
   - sur le secret `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : rôle **Secret Manager Secret Accessor** (et sur aucun autre);
   - *Keys* → *Add key* → JSON. Copier la clé sur chaque serveur (jamais dans un dépôt).
   - **Jamais** `Cloud Datastore User`, ni d'accès à `GITHUB_APP_CLE` : le serveur n'en a pas besoin.
2. **Fonctions** : `firebase deploy --only functions --project cem-sn1`. Le déploiement donne à `correcteur-sn1`, et à lui seul, le
   droit d'appeler `serveurCorrection`. Les files et leurs abonnements se créent tout seuls (`../functions/file.js`).
3. **Accès à GitHub**, rangés dans **Secret Manager**, jamais sur les serveurs :
   - `GITHUB_APP_CLE` : clé privée de l'application GitHub [SN1 autocorrecteur](https://github.com/apps/sn1-autocorrecteur)
     (fichier `.pem` tel quel), lue par les **fonctions** seulement. Chaque enseignant installe l'application dans son
     organisation (*All repositories*, Contents et Metadata en lecture seule). Enregistrer la clé :
     `firebase functions:secrets:set GITHUB_APP_CLE --data-file CHEMIN.pem --project cem-sn1`, puis supprimer le fichier.
     Une nouvelle organisation s'ajoute dans `../functions/organisations.js`; rien à changer au correcteur.
   - `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : fine-grained token, `departement-info-cem`, dépôt `420-SN1-prof` seulement,
     **Contents : Read-only**. Le remplacer (un seul endroit pour les 3 serveurs), depuis `420-SN1` :
     `firebase functions:secrets:set CORRECTEUR_GITHUB_TOKEN_SOLUTIONS --project cem-sn1`, détruire l'ancienne version
     quand Firebase le propose, puis redémarrer le correcteur sur chaque serveur.

### Passer de l'ancienne version (accès direct à la base) à celle-ci

Dans cet ordre, sinon des remises attendent ou se perdent :

1. Désactiver les relances et vérifier que rien n'est « En correction » : les anciens serveurs vident l'ancienne file.
2. Ajouter le rôle **Pub/Sub Subscriber** sur le **projet** à `correcteur-sn1` (il l'avait sur un seul abonnement).
3. Déployer les fonctions. Dès ce moment, les nouvelles remises attendent les serveurs à jour (7 jours au plus).
4. Site → Serveurs de correction → **Installer la nouvelle version**, pour chaque machine. Si la fonction ne répond pas, la
   vérification échoue et la machine garde son ancienne version.
5. Quand **toutes** les machines sont à jour et qu'une remise d'essai est corrigée : retirer à `correcteur-sn1` le rôle **Cloud
   Datastore User** et l'accès au secret `GITHUB_APP_CLE`, puis supprimer l'abonnement `github-push-correction` et le
   sujet `github-push`. C'est cette étape qui protège la base : avant, l'ancienne clé l'ouvre encore.
6. Remplacer la clé du compte de service sur chaque machine, si une copie a pu traîner.

## Sur chaque serveur (Linux)

Prérequis : Python 3.10+, Docker (l'utilisateur du service doit pouvoir lancer `docker`), Qwen sur `http://127.0.0.1:8080/v1`.

```bash
mkdir -p ~/sn1 && cd ~/sn1 && git clone https://github.com/departement-info-cem/420-SN1.git
cd 420-SN1/serveur-correction
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp correcteur.env.exemple correcteur.env && nano correcteur.env      # chemin de la clé, scripts (aucun jeton ici)
chmod 600 correcteur.env cle-correcteur.json                         # jamais dans un dépôt
docker pull python:3.12-slim
.venv/bin/python verifier.py --sans-ia
```

La copie doit rester sur la branche `main`, sans modification à la main : sinon, la mise à jour à distance est refusée.
Avec Node, `catalogue.json` est régénéré à chaque démarrage; sinon, le copier.

### Scripts de la machine

L'agent ne connaît ni l'IA ni la façon de la lancer : il appelle deux scripts, indiqués dans `correcteur.env`.

| Variable | Rôle |
|---|---|
| `SCRIPT_ACTIVER` | Démarre l'IA, puis `correcteur.py` |
| `SCRIPT_DESACTIVER` | Arrête `correcteur.py`, puis l'IA |

Un script renvoie 0 si tout va bien. Sinon, la dernière ligne de sa sortie d'erreur est montrée sur le site : ne jamais y
écrire de donnée d'étudiant.

- **DGX** : `bash machines/dgx/installer.sh` copie les scripts dans `~/sn1/` et complète `correcteur.env`. Ils se servent
  de `~/sn1/demarrer-basalt.sh` et de `~/sn1/demarrer-correcteur.sh`.
- **Windows, carte de 16 Go** : `machines/windows/` (voir ci-dessous).
- **Autre machine** : copier `machines/modele/` **hors du dépôt** (une mise à jour ne les remplace pas) et l'adapter.

### Démarrer l'agent

```bash
tmux new-session -d -s agent 'bash ~/sn1/420-SN1/serveur-correction/lancer-agent.sh'
```

Au démarrage de la machine (`crontab -e`) :

```
@reboot sleep 30 && tmux new-session -d -s agent 'bash -l ~/sn1/420-SN1/serveur-correction/lancer-agent.sh'
```

L'agent ne prend aucune correction et n'occupe pas la carte graphique. Au premier lancement, le serveur est désactivé;
ensuite, il **reprend son dernier état**. Après un redémarrage de la machine, un serveur activé relance donc l'IA.
Ni l'agent ni le correcteur ne tiennent de journal : une erreur s'affiche sur le site, et `verifier.py` aide à en
trouver la cause. L'arrêter (Ctrl+C) n'arrête ni l'IA ni le correcteur : désactiver d'abord le serveur sur le site.

### Windows (Basalt et Docker Desktop)

Une seule fois, à partir d'une copie du dépôt où `correcteur.env` et la clé fonctionnent déjà :

```powershell
python serveur-correction\machines\windows\installer.py
```

Le script crée `420-SN1-serveur` à côté de cette copie, y met `correcteur.env`, la clé et `.venv`, puis affiche la commande
qui démarre l'agent (`lancer-agent.py`). Garder deux dossiers : la mise à jour à partir du site est refusée si des fichiers
du dépôt ont été modifiés.

- **Activer** démarre Docker Desktop au besoin, Basalt (modèle officiel, mêmes réglages que `demarrer-basalt.ps1`) et le
  correcteur, sans fenêtre et sans journal. Basalt déjà ouvert à la main : activation refusée.
- **Désactiver** arrête le correcteur et Basalt. Docker Desktop reste ouvert.
- Basalt ailleurs que dans `C:\GitHub\basalt` : ajouter `BASALT_DOSSIER` à `correcteur.env`.
- Un ordinateur en veille ne corrige pas.

Un seul correcteur par machine. L'agent suit le site : un correcteur lancé à la main pendant que le serveur est désactivé
est arrêté. Pour dépanner sans le site, arrêter d'abord l'agent, puis lancer `correcteur.py` ou `correcteur.py --une-fois`.

## Piloter les serveurs à partir du site

Site → Administration → **Serveurs de correction** (administrateurs seulement).

- **Activer** : l'IA, puis le correcteur. Il prend des corrections seulement quand l'IA répond (3 minutes au plus).
- **Désactiver** : la correction en cours se termine (6 minutes au plus; sinon Pub/Sub la redonne plus tard), puis le
  correcteur et l'IA s'arrêtent.
- **Installer la nouvelle version** : ressources libérées, `git pull`, dépendances, `verifier.py --sans-ia`, relance de l'agent, puis le
  serveur reprend son état. En cas d'échec, retour au commit précédent et raison affichée. Une demande reçue plus de
  10 minutes en retard est ignorée.
- **Version** : commit du code chargé, et sa date. Le bouton d'installation n'apparaît que si une nouvelle version existe
  (ou si GitHub n'a pas répondu) : l'agent fait un `git fetch` aux 30 minutes, et chaque minute quand la page est ouverte.
  Seuls comptent les changements à `serveur-correction/` (sauf README et tests), aux pages du cours et à l'extraction des
  exercices (`CHEMINS_VERSION`, `agent.py`).
- **Chemin** : une consigne ou l'ouverture de la page réveille les agents par une file d'attente (`reveil-{machine}`). Ils
  envoient leur état à `serveurCorrection`, qui répond avec leurs consignes. File de réveil en panne : un envoi par minute.
- **En direct** : tant que la page est visible, elle renouvelle `serveursDemande/verification` toutes les 45 secondes; les
  serveurs publient alors chaque changement. Page fermée, ou 10 minutes sans souris ni clavier : le direct s'arrête après
  90 secondes.
- **Écritures** : personne ne regarde → une aux 30 minutes par serveur (48 par jour). Page ouverte → environ 80 par heure
  pour la page et pour chaque serveur, plus les changements.
- **Données** : `serveursCorrection/{machine}` (état) et `serveursConsigne` (demandes), voir `../firestore.rules`. Aucun nom
  d'étudiant ni de dépôt. Rien de ce qui vient du site n'est exécuté.
- **Deux machines du même nom** (ou Windows et WSL) : donner un `NOM_SERVEUR` à chacune dans `correcteur.env`.

## Alerte par courriel

`functions/alerte-serveurs.js` vérifie aux 15 minutes qu'un serveur est activé et que son IA répond. Si aucun n'est prêt,
deux contrôles de suite, un courriel part (un seul par panne), puis un autre au retour d'un serveur.

1. Expéditeur : une adresse Gmail avec un mot de passe d'application (validation en deux étapes requise), jamais dans le
   dépôt : `firebase functions:secrets:set ALERTE_COURRIEL --project cem-sn1`, puis coller `adresse@gmail.com:motdepasse`.
2. `firebase deploy --only functions:alerteServeurs --project cem-sn1`
3. Destinataires : dans la console Firestore, document `serveursAlerte/destinataires`, champ `courriels` (tableau). Le champ
   `essai` (booléen) à `true` envoie un courriel d'essai au prochain passage.

Tests : `npm run test:alerte` dans `firestore-tests/`.

## Mise à jour des exercices

1. Ajouter l'exercice à la page du cours : le catalogue est régénéré au redémarrage du correcteur (site →
   Serveurs de correction → **Installer la nouvelle version**, pour chaque machine). Aucun fichier de tests à écrire.
   Un fichier de réponses `.md`, ou un nom qui ne commence pas par `rNN_`, demande aussi un déploiement des fonctions :
   `firebase deploy --only functions:preparerCorrection --project cem-sn1`.
2. Au besoin, ajouter des règles pour l'exercice dans `regles-correction.md` du dépôt `420-SN1-prof`, et sa solution
   dans `code_solution` : aucune copie ni redémarrage, ils sont relus par le correcteur.

## Ce que voit l'étudiant

| Affichage | Quand |
|---|---|
| **Non commencé** | aucun push du fichier, ou fichier identique au gabarit |
| **Remis** · sans vérification | sans consentement (rien n'est exécuté ni analysé), ou réponse de Qwen inutilisable |
| **En correction** | avec consentement, Qwen momentanément injoignable : le statut arrivera à la relivraison |
| **Parfait / À améliorer / En erreur** | avec consentement : statut de Qwen, encadré (un programme qui plante est `erreur`) |

Avec consentement, la ligne d'une exception (trace Python) est ajoutée à `lignes` (`source: "execution"`).
Les lignes de Qwen (`source: "iag"`) ne sont ajoutées qu'avec consentement. Les explications de Qwen restent dans
`brouillons/{id}` jusqu'à la validation par l'enseignant.

## Sécurité

- Une clé de serveur volée permet de lire les exercices en attente (code sans nom), d'en renvoyer de faux résultats et de changer
  l'état affiché des serveurs. Elle n'ouvre ni la base, ni les dépôts des étudiants. Elle donne aussi accès au solutionnaire
  (lecture). La révoquer : IAM → Service accounts → `correcteur-sn1` → *Keys*.
- Le code des étudiants ne s'exécute **que** dans un conteneur jetable : pas de réseau, 256 Mo, ½ processeur,
  64 processus, système de fichiers en lecture seule, utilisateur sans privilège, délai imposé.
- `MODE_EXECUTION=local` exécute le code **sans isolation** : réservé au développement sur ton poste.
- Qwen tourne localement (serveurs du Cégep, ou des enseignants en cas de panne) : aucun code ne sort vers une
  entreprise d'IA. Une réponse inutilisable (2 essais) donne « Remis » plutôt qu'un statut douteux.
