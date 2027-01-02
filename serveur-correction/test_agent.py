"""Tests de agent.py (sans Google, IA ni script réel) : python -m unittest test_agent"""
import os
import subprocess
import tempfile
import threading
import unittest
from datetime import timedelta
from unittest import mock

import agent as a
import presence as p


class FausseMachine:
    """Joue les scripts : le « correcteur » est un verrou tenu par ce processus."""

    def __init__(self):
        self.appels, self.correcteur, self.nouvelle = [], None, None
        self.echec_activer = self.echec_desactiver = self.echec_depot = self.echec_maj = self.echec_correcteur = None

    def activer(self):
        self.appels.append("activer")
        if self.echec_activer:
            raise a.Echec(self.echec_activer)
        self.correcteur = p.Presence()
        if self.echec_correcteur:
            self.correcteur.echec(self.echec_correcteur)
        else:
            self.correcteur.pret()

    def planter(self):
        if self.correcteur:
            os.close(self.correcteur._fichier_verrou)
            self.correcteur = None

    def desactiver(self):
        self.appels.append("desactiver")
        if self.echec_desactiver:
            raise a.Echec(self.echec_desactiver)
        self.planter()

    def nouvelle_version(self):
        self.appels.append("nouvelle_version")
        if isinstance(self.nouvelle, a.Echec):
            raise self.nouvelle
        return self.nouvelle

    def controler_depot(self):
        if self.echec_depot:
            raise a.Echec(self.echec_depot)

    def commit(self):
        return "ancien"

    def telecharger(self):
        self.appels.append("telecharger")
        if self.echec_maj:
            raise a.Echec(self.echec_maj)

    def revenir(self, commit):
        self.appels.append(("revenir", commit))


class CasAgent(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(d.cleanup)
        for cible, nom, valeur in ((p, "DOSSIER_ETAT", d.name), (a, "ETAT_AGENT", os.path.join(d.name, "agent.json")),
                                   (a, "A_L_ESSAI", os.path.join(d.name, "commit-precedent")),
                                   (a, "RETOUR", os.path.join(d.name, "retour-en-arriere"))):
            m = mock.patch.object(cible, nom, valeur)
            m.start()
            self.addCleanup(m.stop)
        self.machine = FausseMachine()
        self.addCleanup(self.machine.planter)
        self.agent = self.nouvel_agent()
        self.temps = p.maintenant()
        self.consigne = None

    def nouvel_agent(self):
        return a.Agent(mock.Mock(), self.machine, "http://x")

    def vouloir(self, actif):
        self.temps += timedelta(seconds=1)
        self.consigne = {"actif": actif, "le": self.temps.isoformat()}
        self.recevoir()

    def recevoir(self, maj=None):
        self.agent._consignes_recues({"consigne": self.consigne, "maj": maj and maj.isoformat()})

    def tour(self):
        self.machine.appels.clear()
        self.agent.tour()
        return list(self.machine.appels), self.agent.etat


class Activation(CasAgent):
    def test_au_lancement_rien_n_est_active(self):
        self.assertEqual(self.tour(), ([], "desactive"))  # le site n'a pas répondu
        self.recevoir()  # aucune consigne
        self.assertEqual(self.tour(), ([], "desactive"))

    def test_activer_puis_desactiver(self):
        self.vouloir(True)
        self.assertEqual(self.tour(), (["activer"], "actif"))
        self.assertEqual(self.tour(), ([], "actif"))
        self.machine.correcteur.commence("r05_cible")
        self.assertEqual(self.agent._etat()["enCours"], ["r05_cible"])
        self.vouloir(False)
        self.assertEqual(self.tour(), (["desactiver"], "desactive"))
        self.assertEqual(self.agent._etat()["enCours"], [])

    def test_correcteur_lance_a_la_main_alors_que_tout_est_desactive(self):
        self.vouloir(False)
        self.machine.activer()
        self.assertEqual(self.tour(), (["desactiver"], "desactive"))

    def test_agent_relance_pendant_que_le_correcteur_roule(self):
        self.vouloir(True)
        self.tour()
        self.agent = self.nouvel_agent()
        self.assertEqual(self.tour()[0], [])
        self.vouloir(True)
        self.assertEqual(self.tour(), ([], "actif"))

    def test_echec_libere_les_ressources_et_attend_une_nouvelle_demande(self):
        self.machine.echec_activer = "Mémoire insuffisante pour l'IA : 12 Go libres, 32 Go requis."
        self.vouloir(True)
        self.assertEqual(self.tour(), (["activer", "desactiver"], "erreur"))
        self.assertEqual(self.agent.message, self.machine.echec_activer)
        self.assertEqual(self.tour(), ([], "erreur"))
        self.machine.echec_activer = None
        self.vouloir(True)
        self.assertEqual(self.tour(), (["activer"], "actif"))
        self.assertIsNone(self.agent.message)

    def test_ia_muette(self):
        self.machine.echec_correcteur = "L'IA ne répond pas après 3 minutes."
        self.vouloir(True)
        self.assertEqual(self.tour(), (["activer", "desactiver"], "erreur"))
        self.assertEqual(self.agent.message, self.machine.echec_correcteur)
        self.assertFalse(p.correcteur_vivant())
        self.vouloir(False)
        self.assertEqual(self.tour(), ([], "desactive"))

    def test_desactivation_ratee_puis_reprise(self):
        self.vouloir(True)
        self.tour()
        self.machine.echec_desactiver = "Basalt refuse de s'arrêter."
        self.vouloir(False)
        self.assertEqual(self.tour(), (["desactiver"], "erreur"))
        self.assertEqual(self.tour(), ([], "erreur"))
        self.machine.echec_desactiver = None
        self.vouloir(False)
        self.assertEqual(self.tour(), (["desactiver"], "desactive"))

    def test_plantages_repetes(self):
        self.vouloir(True)
        self.tour()
        for _ in range(a.MAX_PLANTAGES):
            self.machine.planter()
            self.assertEqual(self.tour(), (["activer"], "actif"))
        self.machine.planter()
        self.assertEqual(self.tour(), (["desactiver"], "erreur"))
        self.assertIn("4 fois", self.agent.message)


class MiseAJour(CasAgent):
    def demander(self, age=0):
        self.recevoir(maj=p.maintenant() - timedelta(seconds=age))

    def test_libere_tout_puis_relance_et_reprend(self):
        self.vouloir(True)
        self.tour()
        self.demander()
        self.assertEqual(self.tour(), (["desactiver", "telecharger"], "mise-a-jour"))
        self.assertTrue(self.agent.relancer)
        with open(a.A_L_ESSAI) as f:
            self.assertEqual(f.read(), "ancien")
        maj = self.agent._maj
        self.agent = self.nouvel_agent()  # relancé par lancer-agent.sh
        self.recevoir(maj)  # même demande relue
        self.assertEqual(self.tour(), (["activer"], "actif"))
        self.assertTrue(self.agent._derniere_maj["ok"])

    def test_desactivee_le_reste(self):
        self.vouloir(False)
        self.tour()
        self.demander()
        self.assertEqual(self.tour()[0], ["telecharger"])

    def test_echec_revient_et_reactive(self):
        self.vouloir(True)
        self.tour()
        self.machine.echec_maj = "La nouvelle version n'a pas passé la vérification (verifier.py)."
        self.demander()
        self.assertEqual(self.tour(), (["desactiver", "telecharger", ("revenir", "ancien"), "activer"], "actif"))
        self.assertEqual((self.agent.relancer, self.agent._derniere_maj["ok"], self.agent._plantages), (False, False, []))

    def test_depot_modifie_n_arrete_rien(self):
        self.vouloir(True)
        self.tour()
        self.machine.echec_depot = "Mise à jour refusée"
        self.demander()
        self.assertEqual(self.tour(), ([], "actif"))

    def test_annulee_si_les_ressources_restent_prises(self):
        self.vouloir(True)
        self.tour()
        self.machine.echec_desactiver = "Basalt refuse de s'arrêter."
        self.demander()
        self.assertEqual(self.tour(), (["desactiver"], "actif"))
        self.assertFalse(self.agent._derniere_maj["ok"])

    def test_nouvelle_version_annoncee(self):
        def verifier():
            self.machine.appels.clear()
            self.agent.verifier_version()
            etat = self.agent._etat()
            return len(self.machine.appels), etat["aJour"], etat["nouvelleLe"]
        self.assertIsNone(self.agent._etat()["aJour"])
        self.assertEqual(verifier(), (1, True, None))
        self.machine.nouvelle = self.temps
        self.assertEqual(verifier(), (0, True, None))  # vérifié il y a un instant
        self.agent._version_verifiee -= a.VERIF_VERSION_DIRECT + 1
        self.assertEqual(verifier(), (0, True, None))  # personne ne regarde la page
        self.agent._direct_jusqua = float("inf")
        self.assertEqual(verifier(), (1, False, self.temps))
        self.machine.nouvelle = a.Echec("GitHub")
        self.agent._version_verifiee -= a.VERIF_VERSION_DIRECT + 1
        self.assertEqual(verifier(), (1, None, None))

    def test_demande_perimee(self):
        self.demander(age=a.MAJ_PERIMEE + 60)
        self.assertEqual((self.tour()[0], self.agent.relancer), ([], False))

    def test_retour_en_arriere_du_lanceur_est_annonce(self):
        open(a.RETOUR, "w").close()
        self.agent = self.nouvel_agent()
        self.assertFalse(self.agent._derniere_maj["ok"])
        self.assertFalse(os.path.exists(a.RETOUR))


class Scripts(CasAgent):
    def script(self, code):
        chemin = os.path.join(p.DOSSIER_ETAT, "script.py")
        with open(chemin, "w", encoding="utf-8") as f:
            f.write(code)
        return a.Machine(chemin, chemin)

    def test_message(self):
        with self.assertRaisesRegex(a.Echec, "^raison$"):
            self.script("import sys; print('détail', file=sys.stderr); print('raison', file=sys.stderr); sys.exit(1)").desactiver()
        self.assertIsNone(self.script("").activer())
        with self.assertRaisesRegex(a.Echec, "SCRIPT_ACTIVER"):
            a.Machine("", "").activer()


class Depot(CasAgent):
    """Vrai dépôt Git, dans un dossier temporaire."""

    def git(self, dossier, *args):
        return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *args], cwd=dossier,
                              check=True, capture_output=True, text=True).stdout.strip()

    def publier(self, contenu):
        with open(os.path.join(self.source, "verifier.py"), "w") as f:
            f.write(contenu)
        self.git(self.source, "add", ".")
        self.git(self.source, "commit", "-qm", "v")
        return self.git(self.source, "rev-parse", "HEAD")

    def test_telecharger_refuser_et_revenir(self):
        self.source, copie = (os.path.join(p.DOSSIER_ETAT, d) for d in ("source", "copie"))
        os.makedirs(self.source)
        self.git(self.source, "init", "-qb", "main")
        ancien = self.publier("pass")
        self.git(p.DOSSIER_ETAT, "clone", "-q", self.source, copie)
        m = a.Machine("", "")
        with mock.patch.object(p, "ICI", copie), mock.patch.object(m, "_dependances"):
            m.controler_depot()
            bon = self.publier("import sys; assert sys.argv[1] == '--sans-ia'")
            m.telecharger()
            self.assertEqual(m.commit(), bon)
            self.publier("raise SystemExit(1)")
            with self.assertRaisesRegex(a.Echec, "vérification"):
                m.telecharger()
            m.revenir(bon)
            self.assertEqual(m.commit(), bon)
            self.assertNotEqual(bon, ancien)
            with open(os.path.join(copie, "verifier.py"), "a") as f:
                f.write("# à la main")
            with self.assertRaisesRegex(a.Echec, "modifiés"):
                m.controler_depot()

    def test_nouvelle_version(self):
        self.source, copie = (os.path.join(p.DOSSIER_ETAT, d) for d in ("source", "copie"))
        ici = os.path.join(copie, "serveur-correction")

        def publier(chemin):
            chemin = os.path.join(self.source, chemin)
            os.makedirs(os.path.dirname(chemin), exist_ok=True)
            with open(chemin, "a") as f:
                f.write("x")
            self.git(self.source, "add", ".")
            self.git(self.source, "commit", "-qm", "v")
        os.makedirs(self.source)
        self.git(self.source, "init", "-qb", "main")
        publier("serveur-correction/agent.py")
        self.git(p.DOSSIER_ETAT, "clone", "-q", self.source, copie)
        m = a.Machine("", "")
        with mock.patch.object(p, "ICI", ici):
            self.assertIsNone(m.nouvelle_version())
            for sans_effet in ("web/src/page.tsx", "serveur-correction/README.md", "serveur-correction/test_agent.py"):
                publier(sans_effet)
                self.assertIsNone(m.nouvelle_version(), sans_effet)
            publier("web/docs/01-cours/01-rencontre1.mdx")
            self.assertEqual(m.nouvelle_version().isoformat(), a.datetime.fromisoformat(self.git(self.source, "log", "-1", "--format=%cI")).isoformat())
            publier("web/src/page.tsx")
            self.assertIsNotNone(m.nouvelle_version())
            self.git(copie, "merge", "-q", "--ff-only", "FETCH_HEAD")
            self.assertIsNone(m.nouvelle_version())


class Boucle(CasAgent):
    def test_codes_de_sortie(self):
        with mock.patch.object(p, "ia_repond", return_value=False):
            self.agent.liaison.etat.return_value = {"consigne": None, "maj": None, "demande": None}
            arret = threading.Event()
            threading.Timer(0.3, arret.set).start()
            self.assertEqual(self.agent.rouler(arret), 0)
            self.agent = self.nouvel_agent()
            maj = p.maintenant().isoformat()
            self.agent.liaison.etat.side_effect = lambda *_: {"consigne": None, "maj": maj, "demande": None}
            self.assertEqual(self.agent.rouler(threading.Event()), a.RELANCE)


if __name__ == "__main__":
    unittest.main()
