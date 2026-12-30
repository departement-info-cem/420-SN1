"""
Windows : arrête le correcteur après sa correction en cours, puis Basalt, ce qui libère la carte graphique. Appelé par
l'agent. Docker Desktop reste ouvert : il peut servir à autre chose.
"""
import os

import commun as w

if w.p.correcteur_vivant() or w.en_marche("correcteur"):
    os.makedirs(w.p.DOSSIER_ETAT, exist_ok=True)
    open(w.p.DEMANDE_ARRET, "w").close()
    if not w.attendre(lambda: not w.p.correcteur_vivant() and not w.en_marche("correcteur"), 390):
        w.forcer("correcteur")  # rien n'est perdu : Pub/Sub redonne la correction plus tard
        if not w.attendre(lambda: not w.p.correcteur_vivant(), 10):
            w.erreur("Le correcteur refuse de s'arrêter.")
    os.remove(w.p.DEMANDE_ARRET)

if w.en_marche("basalt"):
    w.forcer("basalt")
    if not w.attendre(lambda: not w.en_marche("basalt") and not w.port_occupe(), 30):
        w.erreur("Basalt refuse de s'arrêter : la carte graphique n'est pas libérée.")
