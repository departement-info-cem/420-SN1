#!/usr/bin/env bash
# DGX : démarre Basalt (l'IA), puis le correcteur, chacun dans sa session tmux. Appelé par l'agent.
# La phrase passée à « erreur » apparaît sur le site. À copier dans ~/sn1/ (hors du dépôt) : installer.sh le fait.
set -u
SN1="${SN1:-$HOME/sn1}"
MEMOIRE_MIN_GO="${MEMOIRE_MIN_GO:-32}"

erreur() { echo "$1" >&2; exit 1; }
session() { tmux has-session -t "=$1" 2>/dev/null; }
# lancer SESSION SCRIPT : une session qui disparaît tout de suite est un échec.
lancer() {
  tmux new-session -d -s "$1" "$2" && sleep 3 && session "$1" \
    || erreur "La session « $1 » s'est arrêtée tout de suite : lancer $2 à la main pour voir pourquoi."
}

command -v tmux >/dev/null || erreur "tmux n'est pas installé."

if ! session basalt; then
  if curl -s -o /dev/null --max-time 5 http://127.0.0.1:8080/health; then
    erreur "Le port 8080 est déjà utilisé par un programme qui n'est pas dans notre session tmux « basalt »."
  fi
  libre=$(awk '/^MemAvailable:/ { print int($2 / 1048576) }' /proc/meminfo)
  [ "$libre" -ge "$MEMOIRE_MIN_GO" ] || erreur "Mémoire insuffisante pour l'IA : $libre Go libres, $MEMOIRE_MIN_GO Go requis."
  lancer basalt "$SN1/demarrer-basalt.sh"
fi

# Le correcteur attend lui-même que l'IA ait chargé son modèle avant de prendre des corrections.
session correcteur || lancer correcteur "$SN1/demarrer-correcteur.sh"
