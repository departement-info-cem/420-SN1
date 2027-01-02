/**
 * Seule porte des serveurs de correction (serveur-correction/liaison.py) : ils n'ont accès ni à la base, ni aux dépôts des
 * étudiant·es. Google vérifie l'identité de l'appelant avant de démarrer la fonction (invoker : le compte de service
 * correcteur-sn1). Une clé volée ne permet donc que de lire les exercices en attente, d'en renvoyer de faux résultats et
 * de changer l'état affiché des serveurs.
 *
 * serveurCorrection (POST, JSON) :
 *   { action: "etat", machine, etat, abonner? }  note l'état de la machine, et répond { consigne, maj, demande }
 *   { action: "commencer", numero }              → { corriger } : faux si le consentement est retiré ou la remise remplacée
 *   { action: "resultat", numero, ... }          range le résultat (voir lireResultat); horsCatalogue: true : rien à corriger
 *   { action: "verifier" }                       → {} (verifier.py)
 * « numero » est scellé par preparer-correction.js; resultats.js refuse un numéro déjà utilisé.
 *
 * reveillerConsigne, reveillerDemande : une consigne (activer, désactiver, installer) ou la page « Serveurs de correction »
 * réveille les agents (file.js), qui redemandent aussitôt leurs consignes par « etat ».
 */
const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const logger = require("firebase-functions/logger");
const { SECRET_PSEUDONYMES, desceller } = require("./pseudonyme.js");
const { REVEIL, publier, abonnerMachine, assurerCorrections } = require("./file.js");
const { empreinte } = require("./preparer-correction.js");
const r = require("./resultats.js");

const REGION = "northamerica-northeast1";
const COMPTE = "correcteur-sn1@cem-sn1.iam.gserviceaccount.com";

class Refus extends Error {}
const exiger = (condition, message) => {
  if (!condition) throw new Refus(message);
};

// ── Validation ──

const texte = (v, max) => (typeof v === "string" && v ? v.slice(0, max) : null);
const booleen = (v) => (typeof v === "boolean" ? v : null);
const liste = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []).filter((x) => x && typeof x === "object");
const parmi = (...valeurs) => (v) => valeurs.includes(v);
const numeroLigne = (v) => Number.isInteger(v) && v > 0 && v < 100_000;
const NOM_EXERCICE = /^[a-z0-9_]{1,80}$/;
const MACHINE = /^[A-Za-z0-9.-]{1,60}$/; // comme firestore.rules (serveursConsigne)

const etatConnu = parmi("desactive", "demarrage", "actif", "arret", "mise-a-jour", "erreur");
const statutConnu = parmi("parfait", "a-ameliorer", "erreur");
const executionConnue = parmi("ok", "saisie", "erreur", "delai");
const ligneConnue = parmi("erreur", "amelioration");
const sourceConnue = parmi("execution", "iag");
const notionConnue = parmi("acquise", "a-revoir", "non-demontree");

/** Document serveursCorrection/{machine}, sans rien d'autre que les champs connus (web/src/components/Serveurs/services.ts). */
function lireEtat(machine, e) {
  exiger(e && typeof e === "object" && etatConnu(e.etat), "état inconnu");
  const exercice = (v) => (typeof v === "string" && NOM_EXERCICE.test(v) ? v : null);
  const iso = (v) => r.date(texte(v, 40))?.toISOString() ?? null;
  const c = e.derniereCorrection, p = e.derniereErreur, m = e.derniereMaj;
  return {
    machine, etat: e.etat, message: texte(e.message, 500), version: texte(e.version, 40), versionLe: r.date(texte(e.versionLe, 40)),
    aJour: booleen(e.aJour), nouvelleLe: r.date(texte(e.nouvelleLe, 40)), arret: e.arret === true, ia: booleen(e.ia),
    enCours: (Array.isArray(e.enCours) ? e.enCours : []).filter(exercice).slice(0, 10),
    corrections: Number.isInteger(e.corrections) && e.corrections >= 0 ? e.corrections : 0,
    derniereCorrection: exercice(c?.exercice) ? { exercice: c.exercice, le: iso(c.le) } : null,
    derniereErreur: texte(p?.message, 500) ? { message: texte(p.message, 500), le: iso(p.le) } : null,
    derniereMaj: booleen(m?.ok) === null ? null : { ok: m.ok, message: texte(m.message, 500), le: iso(m.le) },
  };
}

/** Résultat d'une analyse (serveur-correction/evaluation.py, resultat). Mêmes limites que le correcteur. */
function lireResultat(d, attendue) {
  exiger(typeof d.code === "string" && empreinte(d.code) === attendue, "code différent de celui envoyé");
  exiger(d.statut === null || statutConnu(d.statut), "statut inconnu");
  exiger(executionConnue(d.execution?.etat), "exécution inconnue");
  exiger(d.solution === undefined || d.solution === null || typeof d.solution === "string", "solution invalide");
  const notions = liste(d.notions, 30).filter((n) => NOM_NOTION.test(n.id) && notionConnue(n.etat));
  const b = d.statut && d.brouillon;
  return {
    code: d.code,
    statut: d.statut,
    solution: d.solution,
    execution: { etat: d.execution.etat, ...(numeroLigne(d.execution.ligne) ? { ligne: d.execution.ligne } : {}) },
    lignes: liste(d.lignes, 21).filter((l) => numeroLigne(l.ligne) && ligneConnue(l.type) && sourceConnue(l.source))
      .map(({ ligne, type, source }) => ({ ligne, type, source })),
    notions: notions.map(({ id, etat }) => ({ id, etat })),
    brouillon: !b ? null : {
      remarque: texte(b.remarque, 1500) ?? "",
      lignes: liste(b.lignes, 20).filter((l) => numeroLigne(l.ligne) && ligneConnue(l.type))
        .map((l) => ({ ligne: l.ligne, type: l.type, explication: texte(l.explication, 400) ?? "" })),
      notions: liste(b.notions, 30).filter((n) => NOM_NOTION.test(n.id) && notionConnue(n.etat))
        .map((n) => ({ id: n.id, etat: n.etat, justification: texte(n.justification, 600) ?? "" })),
    },
  };
}
const NOM_NOTION = /^[^/\s]{1,100}$/;

// ── Actions ──

/** Date Firestore → ISO à la microseconde, comme Python : l'agent reconnaît une demande à sa date exacte. */
const isoPrecis = (t) =>
  t?.seconds === undefined ? null : `${new Date(t.seconds * 1000).toISOString().slice(0, 19)}.${String(Math.floor(t.nanoseconds / 1000)).padStart(6, "0")}+00:00`;

async function etat(d) {
  exiger(typeof d.machine === "string" && MACHINE.test(d.machine), "nom de machine invalide");
  const document = lireEtat(d.machine, d.etat);
  const { db, FieldValue } = r.charger();
  // L'agent se connecte avant de démarrer le correcteur : la file des corrections est donc prête pour lui.
  if (d.abonner === true) await Promise.all([abonnerMachine(d.machine), assurerCorrections()]);
  const [consigne, maj, demande] = (
    await db.getAll(db.doc(`serveursConsigne/${d.machine}`), db.doc(`serveursConsigne/${d.machine}__maj`), db.doc("serveursDemande/verification"))
  ).map((s) => s.data());
  await db.doc(`serveursCorrection/${d.machine}`).set({ ...document, demande: demande?.id ?? null, vuLe: FieldValue.serverTimestamp() });
  return {
    consigne: consigne ? { actif: consigne.actif === true, le: isoPrecis(consigne.le) } : null,
    maj: isoPrecis(maj?.le),
    demande: demande ? { id: demande.id ?? null, le: isoPrecis(demande.le) } : null,
  };
}

function ouvrir(numero) {
  const c = typeof numero === "string" ? desceller(numero) : null;
  exiger(c, "numéro de correction inconnu");
  return { ...c, commitLe: r.date(c.commitLe) };
}

/** Applique `ecrire` à chaque personne (équipe : plusieurs), puis signale les changements au suivi des enseignant·es. */
async function pourChacun(remise, ecrire) {
  for (const p of remise.personnes) {
    if (!(await ecrire(p))) continue;
    const groupe = await r.groupeDe(p.identifiant);
    if (groupe) await r.signalerSuivi(groupe, p.uid);
  }
}

async function commencer(d) {
  const remise = ouvrir(d.numero);
  let corriger = false;
  await pourChacun(remise, async (p) => {
    const suite = await r.aCorriger(p, remise);
    corriger ||= suite.corriger;
    return suite.change;
  });
  return { corriger };
}

async function resultat(d) {
  const remise = ouvrir(d.numero);
  if (d.horsCatalogue === true) await pourChacun(remise, (p) => r.retirerMarque(p.uid, remise));
  else {
    const res = lireResultat(d, remise.code);
    await pourChacun(remise, (p) => r.ecrireIag(p.uid, remise, res));
  }
  return {};
}

const ACTIONS = { etat, commencer, resultat, verifier: async () => ({}) };

const serveurCorrection = onRequest(
  { region: REGION, memory: "256MiB", maxInstances: 5, timeoutSeconds: 60, invoker: [COMPTE], secrets: [SECRET_PSEUDONYMES] },
  async (req, res) => {
    const action = req.body?.action;
    try {
      exiger(req.method === "POST" && typeof action === "string" && Object.hasOwn(ACTIONS, action), "action inconnue");
      res.status(200).json(await ACTIONS[action](req.body));
    } catch (e) {
      if (e instanceof Refus) {
        logger.warn("Demande d'un serveur de correction refusée", { action, raison: e.message });
        return void res.status(400).json({ erreur: e.message });
      }
      logger.error("Demande d'un serveur de correction en échec", { action, erreur: String(e) });
      res.status(500).json({ erreur: "erreur" });
    }
  },
);

const reveiller = (document) => onDocumentWritten({ document, region: REGION, memory: "256MiB", maxInstances: 2 }, () => publier(REVEIL, {}).then(() => {}));
const reveillerConsigne = reveiller("serveursConsigne/{consigne}");
const reveillerDemande = reveiller("serveursDemande/{demande}");

module.exports = { serveurCorrection, reveillerConsigne, reveillerDemande };
