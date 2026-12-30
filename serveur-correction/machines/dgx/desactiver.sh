#!/usr/bin/env bash
# DGX : arrête le correcteur après sa correction en cours, puis Basalt (l'IA), ce qui libère environ 24 Go. Ne touche
# qu'à nos sessions tmux. Appelé par l'agent.
# La phrase passée à « erreur » apparaît sur le site. À copier dans ~/sn1/ (hors du dépôt) : installer.sh le fait.
set -u

erreur() { echo "$1" >&2; exit 1; }
session() { tmux has-session -t "=$1" 2>/dev/null; }

# fermer SESSION SECONDES : Ctrl+C, attend la fin, puis ferme de force.
fermer() {
  local reste="$2"
  session "$1" || return 0
  tmux send-keys -t "=$1:" C-c
  while session "$1" && [ "$reste" -gt 0 ]; do sleep 1; reste=$((reste - 1)); done
  session "$1" && tmux kill-session -t "=$1" && sleep 2
  ! session "$1"
}

# Une correction interrompue de force n'est pas perdue : Pub/Sub la redonne plus tard.
fermer correcteur 390 || erreur "Le correcteur refuse de s'arrêter."
fermer basalt 45 || erreur "Basalt refuse de s'arrêter : la mémoire n'est pas libérée."
