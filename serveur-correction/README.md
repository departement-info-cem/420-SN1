# Serveur de correction (Pub/Sub → exécution → Qwen → Firestore)

Programme Python qui tourne sur chacun des 3 serveurs. Il écoute l'abonnement Pub/Sub `github-push-correction`
(alimenté par la fonction `relaisGithub`, voir `../functions/relais-github.js`), puis pour chaque exercice modifié :

1. récupère le code sur GitHub au commit exact du push;
2. avec consentement seulement, exécute une fois le programme dans un conteneur Docker isolé → `execution`
   (s'exécute, plante, délai, attend une saisie), transmis à Qwen comme preuve;
3. si `consentements/{uid}.retroactionIag == true` : demande à Qwen (IA locale) le **statut** (`parfait`,
   `a-ameliorer`, `erreur`), les lignes à revoir, les verdicts des notions et une remarque. Règle mécanique : un
   programme qui plante ou dépasse le délai est toujours `erreur`. Sans consentement, **rien n'est exécuté ni envoyé à
   Qwen**, et le code n'est pas conservé : l'exercice est seulement « Remis », sans vérification.
   Un **fichier de réponses `.md`** (ex. `r01_expressions.md`) est toujours « Remis » ainsi, même avec consentement;
4. écrit `progression/{uid}/exercices/{id}` (statut, `execution`, `retroactionLe`, `majLe`, `lignes`, …) et, avec Qwen,
   `progression/{uid}/brouillons/{id}` (texte en attente de validation par l'enseignant);
5. met à jour l'index du suivi des enseignants `suiviGroupes/{groupe}` (`etudiants.{uid}` : date et dépôt GitHub). Le
   site lit ce seul petit document pour savoir qui a changé, puis ne télécharge que les exercices modifiés
   (`majLe` > dernière date vue) : sans changement, rien n'est retéléchargé. Tout autre programme qui modifie un
   exercice (ex. la validation d'une rétroaction) doit aussi mettre à jour `majLe` et cet index.

Pour les statuts `parfait` et `a-ameliorer` seulement, la **solution possible** est copiée dans `solutionPossible`
depuis le dépôt privé `departement-info-cem/420-SN1-prof` (`exercices/code_solution`, fichier du même nom que celui de
l'étudiant, quel que soit le dossier de rencontre). Pour `erreur`, elle est retirée : l'étudiant ne la voit pas.
Les fichiers vides ou identiques au gabarit Classroom (non commencés) sont ignorés.

Les 3 serveurs partagent **le même abonnement** : chaque message est traité par un seul serveur. Si un serveur tombe
pendant un traitement, Pub/Sub relivre le message à un autre. Un commit déjà corrigé ou plus ancien est ignoré.

| Fichier | Rôle |
|---|---|
| `correcteur.py` | Programme principal (Pub/Sub, GitHub, Qwen, Firestore) |
| `github_app.py` | Accès aux dépôts des étudiants par l'application GitHub (un jeton d'une heure par organisation) |
| `test_github_app.py` | Tests de `github_app.py` : `python -m unittest test_github_app` |
| `evaluation.py` | Exécution, message à Qwen, validation et encadrement de son statut (sans dépendance) |
| `agent.py` | Agent de la machine, toujours en marche : active, désactive et met à jour le serveur à la demande du site |
| `lancer-agent.sh` | Garde l'agent en marche; revient au commit précédent si une mise à jour l'empêche de démarrer |
| `machines/` | Scripts propres à une machine : `dgx/` (tmux et Basalt) et `modele/` (à adapter) |
| `test_agent.py` | Tests de `agent.py` : `python -m unittest test_agent` |
| `presence.py` | État du correcteur (local) et signes de vie de l'agent (Firestore), pour la page **Administration → Serveurs de correction** du site |
| `test_presence.py` | Tests de `presence.py` : `python -m unittest test_presence` |
| `test_fichiers_reponses.py` | Tests des fichiers de réponses `.md` : `python -m unittest test_fichiers_reponses` |
| `test_evaluation.py` | Tests de `evaluation.py` : `python -m unittest test_evaluation` |
| `catalogue.json` | Exercices et sujets des rencontres, **généré** (pas dans le dépôt). **Régénéré à chaque démarrage du correcteur** à partir des pages du cours (`CATALOGUE_AUTO=oui`, Node requis, correcteur placé dans une copie du dépôt `420-SN1`); sinon le fichier existant sert. À la main : `node serveur-correction/exporter-catalogue.cjs` depuis `420-SN1` |
| `420-SN1-prof/exercices/code_solution/regles-correction.md` | Règles de correction communes aux enseignants (générales, par rencontre, par exercice), **relues avant chaque correction** et transmises à Qwen avec les notions vues jusqu'à la rencontre de l'exercice |
| `correcteur.env.exemple` | Configuration à copier en `correcteur.env` |

## Une seule fois (Google Cloud)

1. **Abonnement** : console Google Cloud → Pub/Sub → sujet `github-push` → *Create subscription*
   - ID : `github-push-correction`, type **Pull**
   - *Acknowledgement deadline* : 600 s; *Message retention* : 7 jours
   - *Retry policy* : *Retry after exponential backoff delay* (10 s à 600 s)
2. **Compte de service** : IAM → Service accounts → créer `correcteur-sn1`, puis :
   - sur l'abonnement `github-push-correction` : rôle **Pub/Sub Subscriber**;
   - sur le projet : rôle **Cloud Datastore User** (lecture/écriture Firestore);
   - sur les secrets `GITHUB_APP_CLE` et `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : rôle
     **Secret Manager Secret Accessor** (et sur aucun autre secret);
   - *Keys* → *Add key* → JSON. Copier la clé sur chaque serveur (jamais dans un dépôt).
3. **Accès à GitHub**, rangés dans **Secret Manager** (projet `cem-sn1`), jamais sur les serveurs :
   - `GITHUB_APP_CLE` : clé privée de l'application GitHub [SN1 autocorrecteur](https://github.com/apps/sn1-autocorrecteur)
     (fichier `.pem` tel quel). Chaque enseignant installe l'application dans son organisation (*All repositories*,
     Contents et Metadata en lecture seule) et le correcteur obtient un jeton d'une heure par organisation
     (`github_app.py`). Partagée avec le relais (`../functions/github-app.js`). Enregistrer la clé :
     `firebase functions:secrets:set GITHUB_APP_CLE --data-file CHEMIN.pem --project cem-sn1`, puis supprimer le fichier.
     Une nouvelle organisation s'ajoute dans `../functions/organisations.js`; rien à changer au correcteur.
   - `CORRECTEUR_GITHUB_TOKEN_SOLUTIONS` : fine-grained token, `departement-info-cem`, dépôt `420-SN1-prof` seulement,
     **Contents : Read-only**.
   - Remplacer un jeton (un seul endroit pour les 3 serveurs), depuis `420-SN1` :
     `firebase functions:secrets:set CORRECTEUR_GITHUB_TOKEN_SOLUTIONS --project cem-sn1`, détruire l'ancienne version
     quand Firebase le propose, puis redémarrer le correcteur sur chaque serveur.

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

- **Activer** : l'IA, puis le correcteur. Il s'abonne à Pub/Sub seulement quand l'IA répond (3 minutes au plus).
- **Désactiver** : la correction en cours se termine (6 minutes au plus; sinon Pub/Sub la redonne plus tard), puis le
  correcteur et l'IA s'arrêtent.
- **Installer la nouvelle version** : ressources libérées, `git pull`, dépendances, `verifier.py --sans-ia`, relance de l'agent, puis le
  serveur reprend son état. En cas d'échec, retour au commit précédent et raison affichée. Une demande reçue plus de
  10 minutes en retard est ignorée.
- **Version** : commit du code chargé, et sa date. Le bouton d'installation n'apparaît que si une nouvelle version existe
  (ou si GitHub n'a pas répondu) : l'agent fait un `git fetch` aux 30 minutes, et chaque minute quand la page est ouverte.
  Seuls comptent les changements à `serveur-correction/` (sauf README et tests), aux pages du cours et à l'extraction des
  exercices (`CHEMINS_VERSION`, `agent.py`).
- **En direct** : tant que la page est visible, elle renouvelle `serveursDemande/verification` toutes les 45 secondes; les
  serveurs publient alors chaque changement. Page fermée, le direct s'arrête après 90 secondes.
- **Écritures** : personne ne regarde → une aux 30 minutes par serveur (48 par jour). Page ouverte → environ 80 par heure
  pour la page et pour chaque serveur, plus les changements.
- **Données** : `serveursCorrection/{machine}` (état) et `serveursConsigne` (demandes), voir `../firestore.rules`. Aucun nom
  d'étudiant ni de dépôt. Rien de ce qui vient de Firestore n'est exécuté.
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

- Le code des étudiants ne s'exécute **que** dans un conteneur jetable : pas de réseau, 256 Mo, ½ processeur,
  64 processus, système de fichiers en lecture seule, utilisateur sans privilège, délai imposé.
- `MODE_EXECUTION=local` exécute le code **sans isolation** : réservé au développement sur ton poste.
- Qwen tourne localement (serveurs du Cégep, ou des enseignants en cas de panne) : aucun code ne sort vers une
  entreprise d'IA. Une réponse inutilisable (2 essais) donne « Remis » plutôt qu'un statut douteux.
