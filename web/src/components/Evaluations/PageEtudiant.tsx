/**
 * Page d'évaluation plein écran (/evaluation), sans navigation du site (maquettes 6 à 10).
 *
 * Connexion GitHub → code de connexion → réponses (sauvegardées sur la machine) → soumission chiffrée.
 * À la clôture par l'enseignant·e, ce qui a été saisi est soumis automatiquement. Une machine exclue
 * (« faire quitter ») revient au cours. Après la soumission : réponses attendues (petits contrôles) ou accusé de
 * réception (intra, final).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import BoutonTheme from "../BoutonTheme";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import { chiffrer, chiffrementDisponible } from "./chiffrement";
import { contexteCourant } from "./contexte";
import { chargerEvaluations, ecrireReponses, effacerReponses, idMachine, lireReponses, lireSeanceChoisie, noterSeanceChoisie, noterSortie } from "./local";
import { IconeAlerte, IconeCadenas, IconeCloturee, IconeCoche, IconeGitHub, IconeHorloge, IconeInfo, IconeSauvegarde, IconeSortie, IconeSoumise, LogoEval } from "./Icones";
import { bilan } from "./correction";
import { LectureElement, NoteObtenue, Pointage } from "./Lecture";
import { colonnesANommer } from "../TraceInteractive/correction";
import { seancePourEtudiant, seancesAEssayer } from "./seances";
import { SaisieElement, libelleGenre, texteMd } from "./Saisie";
import { elementVu, estRepondu, nombreVersions, totalPoints, versionPour, type ContenuEvaluation, type Corrige, type DonneesSoumission, type Reponse, type Reponses, type Session } from "./types";
import styles from "./Evaluations.module.css";

type Services = Awaited<ReturnType<typeof chargerEvaluations>>;

const heure = (ms: number) => new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit" }).format(new Date(ms));

/** Cadre plein écran : petite barre en haut, contenu centré. */
function Cadre({ titre, sousTitre, droite, children }: { titre: string; sousTitre?: string; droite?: React.ReactNode; children: React.ReactNode }): JSX.Element {
  return (
    <div className={styles.pleinEcran}>
      <header className={styles.barreEval}>
        <span className={styles.logo} aria-hidden>
          <LogoEval />
        </span>
        <div className={styles.barreTitre}>
          <strong>{titre}</strong>
          {sousTitre && <span className={styles.discret}>{sousTitre}</span>}
        </div>
        <span className={styles.espace} />
        {droite}
        <BoutonTheme />
      </header>
      <main className={styles.pleinCorps}>{children}</main>
    </div>
  );
}

function Carte({
  ton = "info",
  titre,
  icone,
  children,
}: {
  ton?: "info" | "succes" | "attention" | "neutre";
  titre: string;
  icone?: React.ReactNode;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <section className={`${styles.carteEtat} ${styles[`ton_${ton}`]}`}>
      <div className={icone ? styles.carteEtatEntete : undefined}>
        {icone}
        <h1>{titre}</h1>
      </div>
      {children}
    </section>
  );
}

export default function PageEtudiant(): JSX.Element {
  const compte = useCompte();
  const accueil = useBaseUrl("/");
  const espaceEval = useBaseUrl("/mon-espace/evaluations");
  const [{ enClasse, hote }] = useState(contexteCourant);
  const [services, setServices] = useState<Services | null>(null);
  const [sessions, setSessions] = useState<Session[] | undefined>(undefined);
  const [, setChoix] = useState(0); // relit la séance rejointe (local.ts)

  useEffect(() => {
    compte.demarrer();
    let arreter: (() => void) | undefined;
    void chargerEvaluations().then((s) => {
      setServices(s);
      arreter = s.ecouterSessions(setSessions, () => setSessions([]));
    });
    return () => arreter?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (compte.horsLigne) {
    return (
      <Cadre titre="SN1 · Évaluation">
        <Carte ton="neutre" titre="Pas d'évaluation hors ligne">
          <p>Les évaluations se font en classe, sur le site du local.</p>
        </Carte>
      </Cadre>
    );
  }
  if (!enClasse) {
    return (
      <Cadre titre="SN1 · Évaluation">
        <Carte ton="neutre" titre="Les évaluations se font en classe">
          <p>
            Tu consultes le site public (<code>{hote}</code>). Les évaluations s'ouvrent seulement sur le site du local, à l'adresse donnée par
            ton enseignant·e.
          </p>
          <Link className="button button--primary" to={accueil}>
            Retourner au cours
          </Link>
        </Carte>
      </Cadre>
    );
  }
  if (sessions === undefined || !services || compte.statut === "inactif" || compte.statut === "chargement") {
    return (
      <Cadre titre="SN1 · Mode évaluation">
        <p className={styles.chargement}>Chargement…</p>
      </Cadre>
    );
  }
  // Rien à rejoindre : aucune séance active, ni séance de l'étudiant·e en cours de clôture.
  if (!sessions.some((s) => s.statut === "active") && !seancePourEtudiant(sessions, compte.groupe, lireSeanceChoisie(compte.uid))) {
    return (
      <Cadre titre="SN1 · Évaluation">
        <Carte ton="neutre" titre="Aucune évaluation en cours">
          <p>Ton enseignant·e n'a pas lancé d'évaluation, ou elle est terminée.</p>
          <Link className="button button--primary" to={accueil}>
            Retourner au cours
          </Link>
        </Carte>
      </Cadre>
    );
  }
  if (compte.statut !== "connecte") return <Connexion refuse={compte.statut === "refuse"} courriel={compte.courriel} />;
  if (compte.role === "enseignant") {
    return (
      <Cadre titre="SN1 · Mode évaluation">
        <Carte ton="info" titre="Tu es connecté·e comme enseignant·e">
          <p>La séance se pilote depuis ton espace : code, machines connectées, clôture.</p>
          <Link className="button button--primary" to={espaceEval}>
            Ouvrir la séance
          </Link>
        </Carte>
      </Cadre>
    );
  }
  const session = seancePourEtudiant(sessions, compte.groupe, lireSeanceChoisie(compte.uid));
  const choisir = (s: Session) => {
    noterSeanceChoisie(compte.uid!, s.id);
    setChoix((n) => n + 1);
  };
  const aEssayer = seancesAEssayer(sessions, session);
  if (!session) return <SaisieCodeConnexion services={services} sessions={aEssayer} horsGroupe={accueil} uid={compte.uid!} courriel={compte.courriel!} onRejoint={choisir} />;
  return (
    <Parcours
      key={session.id}
      services={services}
      session={session}
      aEssayer={aEssayer}
      choisir={choisir}
      uid={compte.uid!}
      courriel={compte.courriel!}
      groupe={compte.groupe ?? ""}
      accueil={accueil}
    />
  );
}

/** Message d'erreur avec son icône. */
function Alerte({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <div className={`${styles.erreurBloc} ${styles.alerte}`} role="alert">
      <IconeAlerte />
      <span>{children}</span>
    </div>
  );
}

/** Étape numérotée : pastille pleine cochée (faite), cerclée (en cours) ou grise (à venir). */
function EtapeRejoindre({ numero, etat, children }: { numero: number; etat: "faite" | "courante" | "avenir"; children: React.ReactNode }): JSX.Element {
  return (
    <div className={`${styles.etape} ${styles[`etape_${etat}`]}`} aria-current={etat === "courante" ? "step" : undefined}>
      <span className={styles.etapeRond}>{etat === "faite" ? <IconeCoche /> : numero}</span>
      <div className={styles.etapeCorps}>{children}</div>
    </div>
  );
}

function Connexion({ refuse, courriel }: { refuse: boolean; courriel?: string }): JSX.Element {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const connecter = async () => {
    setEnCours(true);
    setErreur(null);
    const s = await chargerServices();
    try {
      await s.connecterGitHub();
    } catch (e) {
      if (!s.estAnnulation(e)) setErreur(s.messageErreur(e));
    } finally {
      setEnCours(false);
    }
  };
  return (
    <Cadre titre="SN1 · Mode évaluation">
      <div className={styles.rejoindre}>
        <section className={styles.carteRejoindre}>
          <div className={styles.surtitre}>Évaluation en classe</div>
          <h1>Rejoins l'évaluation</h1>
          {refuse ? (
            <Alerte>
              Le compte <strong>{courriel ?? ""}</strong> n'est pas inscrit au cours. Vérifie que tu es connecté·e avec ton propre compte GitHub, ou
              parle à ton enseignant·e.
            </Alerte>
          ) : null}
          <EtapeRejoindre numero={1} etat="courante">
            <strong>Connecte-toi avec GitHub</strong>
            <span className={styles.etapeAide}>Utilise ton propre compte, celui du cours.</span>
            <button type="button" className={`button button--primary button--lg ${styles.boutonIcone}`} onClick={() => void connecter()} disabled={enCours}>
              <IconeGitHub />
              {enCours ? "Connexion…" : "Se connecter avec GitHub"}
            </button>
          </EtapeRejoindre>
          <EtapeRejoindre numero={2} etat="avenir">
            <strong>Code de connexion</strong>
            <span className={styles.etapeAide}>Il est affiché au tableau par ton enseignant·e.</span>
          </EtapeRejoindre>
          {erreur && <Alerte>{erreur}</Alerte>}
        </section>
        <AvantDeCommencer />
      </div>
    </Cadre>
  );
}

function AvantDeCommencer({ dureeMin }: { dureeMin?: number | null }): JSX.Element {
  return (
    <aside className={styles.avant} aria-labelledby="avant-titre">
      <h2 id="avant-titre">Avant de commencer</h2>
      <p>
        <IconeInfo />
        <span>
          <strong>Une seule fois.</strong> Une fois soumise, l'évaluation ne peut pas être recommencée.
        </span>
      </p>
      <p>
        <IconeHorloge />
        <span>
          <strong>{dureeMin ? `Durée prévue : environ ${dureeMin} min.` : "Durée prévue : annoncée par ton enseignant·e."}</strong> C'est ton
          enseignant·e qui met fin à l'évaluation, pas une minuterie.
        </span>
      </p>
      <p>
        <IconeSauvegarde />
        <span>
          <strong>Sauvegarde sur cette machine.</strong> Si la page se ferme par accident, retape le code : tu retrouveras tes réponses.
        </span>
      </p>
      <p>
        <IconeCadenas />
        <span>
          <strong>Ta soumission est chiffrée.</strong> Seul·e ton enseignant·e peut la lire.
        </span>
      </p>
    </aside>
  );
}

type Etape =
  | { type: "chargement" }
  | { type: "code" }
  | { type: "reponses"; contenu: ContenuEvaluation }
  | { type: "soumis"; contenu: ContenuEvaluation | null; reponses: Reponses; le: number; mode: "etudiant" | "cloture"; variante: number }
  | { type: "deja" }
  | { type: "exclue" }
  | { type: "terminee" }
  | { type: "erreur"; message: string };

function Parcours({
  services,
  session,
  aEssayer,
  choisir,
  uid,
  courriel,
  groupe,
  accueil,
}: {
  services: Services;
  session: Session;
  aEssayer: Session[];
  choisir: (s: Session) => void;
  uid: string;
  courriel: string;
  groupe: string;
  accueil: string;
}): JSX.Element {
  const machine = useMemo(idMachine, []);
  const [etape, setEtape] = useState<Etape>({ type: "chargement" });
  const [reponses, setReponses] = useState<Reponses>({});
  const [recuperees, setRecuperees] = useState<{ n: number; le: number } | null>(null);
  const [sauveLe, setSauveLe] = useState<number | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const reponsesRef = useRef(reponses);
  reponsesRef.current = reponses;
  const etapeRef = useRef(etape);
  etapeRef.current = etape;

  const contenu = etape.type === "reponses" ? etape.contenu : null;
  const repondus = contenu ? contenu.elements.filter((e) => estRepondu(e, reponses[e.id])).length : 0;
  const total = contenu?.elements.length ?? 0;
  // Version de l'étudiant·e (1, 2 ou 3…) : la même pour toutes les questions, stable d'un rechargement à l'autre.
  const variante = contenu ? versionPour(uid, session.evaluation, nombreVersions(contenu.elements)) : 0;

  const signaler = useCallback(
    (etat: "attente-code" | "en-cours" | "soumis", r = 0, t = 0) =>
      services.signalerMachine(machine, { session: session.id, par: session.par, courriel, etat, repondus: r, total: t }).catch(() => undefined),
    [services, machine, session.id, session.par, courriel],
  );

  const ouvrir = useCallback(async () => {
    const c = await services.lireContenu(session.evaluation);
    if (!c) throw new Error("Le contenu de l'évaluation est introuvable.");
    const local = lireReponses(session.evaluation, uid);
    if (local && Object.keys(local.reponses).length) {
      setReponses(local.reponses);
      setRecuperees({ n: c.elements.filter((e) => estRepondu(e, local.reponses[e.id])).length, le: local.majLe });
    }
    setEtape({ type: "reponses", contenu: c });
    void signaler("en-cours", c.elements.filter((e) => estRepondu(e, local?.reponses[e.id])).length, c.elements.length);
  }, [services, session.evaluation, uid, signaler]);

  // Départ : déjà soumis ? déjà rejoint (retour après fermeture) ?
  // Juste après une connexion GitHub, Firestore peut encore lire avec l'ancienne session : un refus est réessayé
  // une fois, 1,5 s plus tard, avant d'afficher une erreur.
  useEffect(() => {
    const avecReessai = async <T,>(f: () => Promise<T>): Promise<T> => {
      try {
        return await f();
      } catch (e) {
        if (!services.estRefus(e)) throw e;
        await new Promise((r) => setTimeout(r, 1500));
        return f();
      }
    };
    void (async () => {
      try {
        if (await avecReessai(() => services.dejaSoumis(session.evaluation, uid))) {
          noterSortie(session.id, "soumis");
          return setEtape({ type: "deja" });
        }
        if (session.statut === "active" && (await services.aRejoint(uid, session.id))) return await ouvrir();
        if (session.statut !== "active") return setEtape({ type: "terminee" });
        setEtape({ type: "code" });
        void signaler("attente-code");
      } catch (e) {
        setEtape({ type: "erreur", message: e instanceof Error ? e.message : String(e) });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Exclusion par l'enseignant·e (« faire quitter »).
  useEffect(
    () =>
      services.ecouterMachine(machine, (m) => {
        if (m?.session === session.id && m.exclue && etapeRef.current.type !== "soumis") {
          noterSortie(session.id, "exclue");
          setEtape({ type: "exclue" });
        }
      }),
    [services, machine, session.id],
  );

  // Sauvegarde locale à chaque changement; progression signalée à l'enseignant·e (au plus toutes les 5 s).
  const dernierSignal = useRef(0);
  useEffect(() => {
    if (etape.type !== "reponses") return undefined;
    setSauveLe(ecrireReponses(session.evaluation, uid, reponses));
    const attente = Math.max(0, 5000 - (Date.now() - dernierSignal.current));
    const t = window.setTimeout(() => {
      dernierSignal.current = Date.now();
      void signaler("en-cours", repondus, total);
    }, attente);
    return () => window.clearTimeout(t);
  }, [reponses, etape.type, session.evaluation, uid, signaler, repondus, total]);

  // Présence : la machine se manifeste chaque minute.
  useEffect(() => {
    const t = window.setInterval(() => {
      const e = etapeRef.current;
      if (e.type === "code") void signaler("attente-code");
      else if (e.type === "reponses") void signaler("en-cours", e.contenu.elements.filter((x) => estRepondu(x, reponsesRef.current[x.id])).length, e.contenu.elements.length);
    }, 60_000);
    return () => window.clearInterval(t);
  }, [signaler]);

  const soumettre = useCallback(
    async (mode: "etudiant" | "cloture") => {
      const e = etapeRef.current;
      if (e.type !== "reponses") return;
      setEnvoi(true);
      setErreurEnvoi(null);
      try {
        if (!chiffrementDisponible()) throw new Error("Chiffrement indisponible : ouvre le site en HTTPS (adresse donnée par ton enseignant·e).");
        const cle = await services.lireCle(session.par);
        if (!cle) throw new Error("La clé de ton enseignant·e est introuvable : avertis-le ou avertis-la.");
        const le = Date.now();
        const variante = versionPour(uid, session.evaluation, nombreVersions(e.contenu.elements));
        const donnees: DonneesSoumission = { version: 1, evaluation: session.evaluation, soumisLe: le, mode, snapshot: e.contenu, variante, reponses: reponsesRef.current };
        await services.soumettre({
          evaluation: session.evaluation,
          session: session.id,
          uid,
          courriel,
          groupe,
          par: session.par,
          donnees: await chiffrer(donnees, cle.jwk),
        });
        effacerReponses(session.evaluation, uid);
        noterSortie(session.id, "soumis");
        void signaler("soumis", total, total);
        setConfirmer(false);
        setEtape({ type: "soumis", contenu: e.contenu, reponses: reponsesRef.current, le, mode, variante });
      } catch (err) {
        setErreurEnvoi(
          services.estRefus(err)
            ? "La soumission a été refusée : la séance est peut-être terminée, ou tu as déjà soumis. Tes réponses restent sauvegardées sur cette machine."
            : `${err instanceof Error ? err.message : String(err)} Tes réponses restent sauvegardées sur cette machine.`,
        );
      } finally {
        setEnvoi(false);
      }
    },
    [services, session, uid, courriel, groupe, signaler, total],
  );

  // Clôture par l'enseignant·e : ce qui a été saisi est soumis immédiatement.
  useEffect(() => {
    if (session.statut === "cloture" && etapeRef.current.type === "reponses") void soumettre("cloture");
    else if (session.statut === "cloture" && etapeRef.current.type === "code") setEtape({ type: "terminee" });
  }, [session.statut, soumettre]);

  const sousTitre = `${courriel.split("@")[0]}`;
  const titre = contenu?.titre ?? "SN1 · Mode évaluation";

  if (etape.type === "chargement") {
    return (
      <Cadre titre={titre} sousTitre={sousTitre}>
        <p className={styles.chargement}>Chargement…</p>
      </Cadre>
    );
  }
  if (etape.type === "erreur") {
    return (
      <Cadre titre={titre} sousTitre={sousTitre}>
        <Carte ton="attention" titre="Problème de chargement">
          <p>{etape.message}</p>
          <button type="button" className="button button--primary" onClick={() => window.location.reload()}>
            Réessayer
          </button>
        </Carte>
      </Cadre>
    );
  }
  if (etape.type === "code") {
    return (
      <SaisieCodeConnexion
        services={services}
        sessions={aEssayer}
        uid={uid}
        courriel={courriel}
        onRejoint={(s) => {
          choisir(s); // une autre séance : la page repart sur celle-là
          return s.id === session.id ? ouvrir() : undefined;
        }}
      />
    );
  }
  if (etape.type === "exclue") {
    return (
      <Cadre titre="SN1 · Évaluation" sousTitre={sousTitre}>
        <Carte ton="attention" icone={<IconeSortie />} titre="Cette machine ne participe pas à l'évaluation">
          <p>Ton enseignant·e l'a retirée du mode évaluation. Tu peux utiliser le site normalement.</p>
          <p className={styles.discret}>Tu devais passer l'évaluation ? Parle à ton enseignant·e : il ou elle peut réintégrer cette machine.</p>
          <Link className="button button--primary" to={accueil}>
            Continuer vers le cours
          </Link>
        </Carte>
      </Cadre>
    );
  }
  if (etape.type === "deja") {
    return (
      <Cadre titre="SN1 · Évaluation" sousTitre={sousTitre}>
        <Carte ton="succes" icone={<IconeSoumise />} titre="Tu as déjà soumis cette évaluation">
          <p>Une évaluation ne se fait qu'une fois.</p>
          <Revelation services={services} evaluation={session.evaluation} contenu={null} reponses={null} />
          <Link className="button button--primary" to={accueil}>
            Retourner au cours
          </Link>
        </Carte>
      </Cadre>
    );
  }
  if (etape.type === "terminee") {
    return (
      <Cadre titre="SN1 · Évaluation" sousTitre={sousTitre}>
        <Carte ton="info" icone={<IconeCloturee />} titre="L'évaluation est clôturée">
          <p>Ton enseignant·e a mis fin à la séance.</p>
          <Link className="button button--primary" to={accueil}>
            Retourner au cours
          </Link>
        </Carte>
      </Cadre>
    );
  }
  if (etape.type === "soumis") {
    const c = etape.contenu;
    return (
      <Cadre titre={c?.titre ?? "SN1 · Évaluation"} sousTitre={sousTitre}>
        <div className={styles.colonneLecture}>
          <Carte
            ton="succes"
            icone={<IconeSoumise />}
            titre={etape.mode === "cloture" ? "L'évaluation est clôturée : tes réponses ont été soumises" : "Évaluation soumise"}
          >
            <p>
              Reçue et chiffrée à {heure(etape.le)}
              {c ? ` · ${c.elements.filter((e) => estRepondu(e, etape.reponses[e.id])).length} éléments sur ${c.elements.length} répondus` : ""}.
            </p>
            {c && !c.revelerReponses && <p className={styles.discret}>Les réponses et la note te seront communiquées par ton enseignant·e.</p>}
            <Link className="button button--primary" to={accueil}>
              Retourner au cours
            </Link>
          </Carte>
          {c?.revelerReponses && <Revelation services={services} evaluation={session.evaluation} contenu={c} reponses={etape.reponses} variante={etape.variante} />}
        </div>
      </Cadre>
    );
  }

  // Réponses
  const c = etape.contenu;
  const sansReponse = c.elements.filter((e) => !estRepondu(e, reponses[e.id]));
  // Traces dont des colonnes ont des valeurs, mais pas de nom (nom effacé après coup).
  const aNommer = c.elements.flatMap((e) => {
    const r = reponses[e.id];
    const n = r?.type === "trace" ? colonnesANommer(r.portees, r.lignes).length : 0;
    return n ? [{ e, n }] : [];
  });
  const changer = (id: string) => (r: Reponse) => setReponses((p) => ({ ...p, [id]: r }));
  return (
    <Cadre
      titre={c.titre}
      sousTitre={sousTitre}
      droite={
        <div className={styles.barreDroite}>
          <span className={styles.discret} aria-live="polite">
            {sauveLe ? `Sauvegardé sur cette machine · ${heure(sauveLe)}` : ""}
          </span>
          <span className={styles.progression}>
            <strong>{repondus}</strong> / {total} répondus
            <span className={styles.jauge} aria-hidden>
              <span style={{ width: `${total ? (100 * repondus) / total : 0}%` }} />
            </span>
          </span>
          <button type="button" className="button button--primary" onClick={() => setConfirmer(true)}>
            Soumettre…
          </button>
        </div>
      }
    >
      <div className={styles.dispositionEval}>
        <nav className={styles.sommaire} aria-label="Éléments de l'évaluation">
          <div className={styles.surtitre}>Sommaire</div>
          {c.elements.map((e, i) => (
            <a key={e.id} href={`#element-${e.id}`} className={styles.lienSommaire}>
              <span className={estRepondu(e, reponses[e.id]) ? styles.pointPlein : styles.pointVide} aria-label={estRepondu(e, reponses[e.id]) ? "répondu" : "sans réponse"} />
              {i + 1} · {libelleGenre(e)}
            </a>
          ))}
        </nav>
        <div className={styles.colonneEval}>
          <div>
            <h1 className={styles.titreEval}>{c.titre}</h1>
            {c.consignes && <div className={styles.consignes}>{texteMd(c.consignes)}</div>}
            <p className={styles.discret}>
              {c.dureeMin ? `Durée prévue : environ ${c.dureeMin} min. ` : ""}C'est ton enseignant·e qui met fin à l'évaluation. Total : {totalPoints(c.elements)}{" "}
              points.
            </p>
          </div>
          {recuperees && (
            <div className={styles.bandeauInfo} role="status">
              <span>
                <strong>Bon retour !</strong> Tes {recuperees.n} réponses enregistrées sur cette machine à {heure(recuperees.le)} ont été récupérées.
              </span>
              <button type="button" className="button button--sm button--secondary" onClick={() => setRecuperees(null)}>
                OK
              </button>
            </div>
          )}
          {session.statut === "cloture" && <div className={styles.bandeauAttention}>L'évaluation est clôturée : envoi de tes réponses…</div>}
          {erreurEnvoi && !confirmer && (
            <p className={styles.erreurBloc} role="alert">
              {erreurEnvoi}
            </p>
          )}
          {c.elements.map((e, i) => (
            <section key={e.id} id={`element-${e.id}`} className={styles.element} aria-labelledby={`titre-${e.id}`}>
              <div className={styles.elementEntete}>
                <h2 id={`titre-${e.id}`}>
                  {i + 1} · {e.type === "trace" ? e.titre ?? "Complète la trace d'exécution" : e.type === "code" ? "Écris le programme" : "Question"}
                </h2>
                <span className={styles.discret}>
                  {libelleGenre(e)} · {e.points} {e.points > 1 ? "points" : "point"}
                  {e.type === "code" ? " · corrigé par ton enseignant·e" : ""}
                </span>
              </div>
              {elementVu(e, variante).enonce && <div className={styles.enonce}>{texteMd(elementVu(e, variante).enonce!)}</div>}
              <SaisieElement element={elementVu(e, variante)} reponse={reponses[e.id]} onChange={changer(e.id)} />
            </section>
          ))}
          <div className={styles.finEval}>
            <button type="button" className="button button--primary button--lg" onClick={() => setConfirmer(true)}>
              J'ai terminé : soumettre…
            </button>
          </div>
        </div>
      </div>
      {confirmer && (
        <div className={styles.fondModal} role="presentation" onClick={(ev) => ev.target === ev.currentTarget && !envoi && setConfirmer(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="confirmer-titre" className={styles.modal}>
            <h2 id="confirmer-titre">Soumettre ton évaluation ?</h2>
            {sansReponse.length === 0 ? (
              <p>Tu as répondu aux {total} éléments.</p>
            ) : (
              <>
                <p>
                  Tu as répondu à <strong>{repondus} éléments sur {total}</strong>. Ceux-ci n'ont pas de réponse :
                </p>
                <ul className={styles.listeSansReponse}>
                  {sansReponse.map((e) => (
                    <li key={e.id}>
                      <a href={`#element-${e.id}`} onClick={() => setConfirmer(false)}>
                        <strong>
                          {c.elements.indexOf(e) + 1} · {libelleGenre(e)}
                        </strong>
                        <span>Y aller</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {aNommer.length > 0 && (
              <>
                <p>
                  <strong>Il manque des noms dans {aNommer.length > 1 ? "tes traces" : "ta trace"}.</strong> Les valeurs d'une colonne sans nom ne
                  peuvent pas être corrigées :
                </p>
                <ul className={styles.listeSansReponse}>
                  {aNommer.map(({ e, n }) => (
                    <li key={e.id}>
                      <a href={`#element-${e.id}`} onClick={() => setConfirmer(false)}>
                        <strong>
                          {c.elements.indexOf(e) + 1} · {libelleGenre(e)} : {n > 1 ? `${n} colonnes sans nom` : "1 colonne sans nom"}
                        </strong>
                        <span>Y aller</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className={styles.bandeauAttention}>
              La soumission est <strong>définitive</strong> : tu ne pourras plus modifier tes réponses ni recommencer.
            </p>
            {erreurEnvoi && (
              <p className={styles.erreurBloc} role="alert">
                {erreurEnvoi}
              </p>
            )}
            <div className={styles.actionsModal}>
              <button type="button" className="button button--secondary" onClick={() => setConfirmer(false)} disabled={envoi}>
                Revenir à mes réponses
              </button>
              <button type="button" className="button button--primary" onClick={() => void soumettre("etudiant")} disabled={envoi}>
                {envoi ? "Envoi…" : sansReponse.length || aNommer.length ? "Soumettre quand même" : "Soumettre"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Cadre>
  );
}

function SaisieCodeConnexion({
  services,
  sessions,
  horsGroupe,
  uid,
  courriel,
  onRejoint,
}: {
  services: Services;
  /** Séances où essayer le code, dans l'ordre. */
  sessions: Session[];
  /** Adresse de l'accueil, si aucune séance ne vise le groupe de l'étudiant·e (rattrapage possible avec le code). */
  horsGroupe?: string;
  uid: string;
  courriel: string;
  onRejoint: (s: Session) => void | Promise<void>;
}): JSX.Element {
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const { deconnecter } = useCompte();
  const valider = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (code.length !== 5) return setErreur("Le code a 5 caractères.");
    setEnCours(true);
    setErreur(null);
    try {
      const rejointe = await services.rejoindreAvecCode(uid, courriel, sessions, code, idMachine());
      if (!rejointe) {
        setErreur("Ce code ne correspond à aucune évaluation en cours. Vérifie-le au tableau.");
        return;
      }
      await onRejoint(rejointe);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  };
  return (
    <Cadre titre="SN1 · Mode évaluation" sousTitre={courriel.split("@")[0]}>
      <div className={styles.rejoindre}>
        <form className={styles.carteRejoindre} onSubmit={(e) => void valider(e)}>
          <div className={styles.surtitre}>Évaluation en classe</div>
          <h1>{horsGroupe ? "Aucune évaluation pour ton groupe" : "Rejoins l'évaluation"}</h1>
          {horsGroupe && (
            <p>
              Une évaluation est en cours, mais pas pour ton groupe. Si tu dois la passer (rattrapage), tape le code donné par l'enseignant·e. Sinon,{" "}
              <Link to={horsGroupe}>retourne au cours</Link>.
            </p>
          )}
          <EtapeRejoindre numero={1} etat="faite">
            <strong>Connecté·e avec GitHub</strong>
            <span className={styles.etapeAide}>
              {courriel.split("@")[0]} ·{" "}
              <button type="button" className={styles.lienBouton} onClick={() => void deconnecter()}>
                Ce n'est pas toi ?
              </button>
            </span>
          </EtapeRejoindre>
          <EtapeRejoindre numero={2} etat="courante">
            <label htmlFor="code-connexion" className={styles.gras}>
              Code de connexion
            </label>
            <span className={styles.etapeAide}>Il est affiché au tableau par ton enseignant·e.</span>
            <input
              id="code-connexion"
              className={styles.champCode}
              value={code}
              maxLength={5}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              autoFocus
              aria-invalid={erreur ? true : undefined}
              aria-describedby="code-aide"
              onChange={(e) => {
                setErreur(null);
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5));
              }}
            />
            <span id="code-aide" className={styles.aide}>
              5 caractères. Les lettres passent en majuscules toutes seules.
            </span>
          </EtapeRejoindre>
          <button type="submit" className="button button--primary button--lg" disabled={enCours || code.length !== 5}>
            {enCours ? "Vérification…" : "Commencer l'évaluation"}
          </button>
          {erreur && <Alerte>{erreur}</Alerte>}
        </form>
        <AvantDeCommencer />
      </div>
    </Cadre>
  );
}

/** Réponses attendues après la soumission (si l'évaluation le permet : firestore.rules le vérifie aussi). */
function Revelation({
  services,
  evaluation,
  contenu,
  reponses,
  variante = 0,
}: {
  services: Services;
  evaluation: string;
  contenu: ContenuEvaluation | null;
  reponses: Reponses | null;
  variante?: number;
}): JSX.Element | null {
  const [corrige, setCorrige] = useState<Corrige | null>(null);
  useEffect(() => {
    if (!contenu?.revelerReponses) return;
    void services
      .lireCorrige(evaluation)
      .then(setCorrige)
      .catch(() => setCorrige(null));
  }, [services, evaluation, contenu]);
  if (!contenu || !reponses || !corrige) return null;
  const notes = bilan(contenu.elements, corrige.elements, reponses, {}, variante);
  return (
    <section className={styles.revelation} aria-labelledby="revelation-titre">
      <Pointage bilan={notes} />
      <h2 id="revelation-titre">Réponses attendues</h2>
      <p className={styles.discret}>Compare avec ce que tu as répondu. Pour un code à écrire, d'autres façons de faire peuvent être tout aussi bonnes. Exécute le code pas à pas pour voir d'où vient la réponse.</p>
      {contenu.elements.map((e, i) => (
        <div key={e.id} className={styles.element}>
          <div className={styles.elementEntete}>
            <h3>
              {i + 1} · {libelleGenre(e)}
            </h3>
            <NoteObtenue note={notes.elements[i]} />
          </div>
          {elementVu(e, variante).enonce && <div className={styles.enonce}>{texteMd(elementVu(e, variante).enonce!)}</div>}
          <LectureElement element={e} reponse={reponses[e.id]} corrige={corrige.elements[e.id]} variante={variante} pasAPas />
        </div>
      ))}
    </section>
  );
}
