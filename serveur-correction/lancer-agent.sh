#!/usr/bin/env bash
# Garde l'agent en marche (agent.py) : le relance après une mise à jour ou un plantage. Si le nouveau code ne démarre pas,
# remet le commit précédent. À lancer une fois par machine, dans tmux :
#   tmux new-session -d -s agent 'bash ~/sn1/420-SN1/serveur-correction/lancer-agent.sh'
# Arrêter l'agent (Ctrl+C) n'arrête ni l'IA ni les correcteurs : les désactiver d'abord sur le site.

principal() {
  cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
  local python=.venv/bin/python code commit
  [ -x "$python" ] || python=python3
  mkdir -p etat
  # Ctrl+C va aussi à l'agent, qui s'arrête proprement (code 0).
  trap ':' INT TERM
  while true; do
    "$python" agent.py 2>&1 | tee -ia agent.log
    code=${PIPESTATUS[0]}
    [ "$code" -eq 0 ] && exit 0
    if [ "$code" -ne 75 ] && [ -s etat/commit-precedent ]; then
      # Le nouvel agent s'est arrêté avant d'avoir démarré. Aucun fichier suivi n'était modifié avant la mise à jour.
      commit=$(cat etat/commit-precedent)
      echo "Le nouvel agent n'a pas démarré (code $code) : retour au commit $commit" | tee -ia agent.log
      if git reset --hard "$commit" && "$python" -m pip install -q -r requirements.txt; then
        touch etat/retour-en-arriere
      fi
      rm -f etat/commit-precedent
    fi
    [ "$code" -eq 75 ] || sleep 10
  done
}

# Tout est lu avant de commencer : une mise à jour peut remplacer ce fichier pendant qu'il roule.
principal; exit
