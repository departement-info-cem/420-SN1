import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { THEMES, THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import { useAideMemoire } from "./AideMemoireContext";
import { useCompte } from "../Compte/CompteContext";
import ElementFeuille from "./ElementFeuille";
import EssaiAideMemoire from "./Essai";
import { blocs, themeSuggere } from "./registre";
import type { Section } from "./stockage";
import { effacerSurlignage, normaliserTexte, surligner, surlignerCourant } from "./recherche";
import styles from "./feuille.module.css";

/** Zone de dépôt du corps d'une section (pour y glisser des blocs). */
const PREFIXE_SECTION = "section:";
/** Section elle-même, quand on la glisse par sa poignée pour la réordonner. */
const PREFIXE_TRI = "tri:";
/** Sections repliées : préférence d'affichage, gardée à part de l'aide-mémoire. */
const CLE_REPLIS = "sn1-aide-memoire-replis";

const themeDe = (cle: string) => THEMES.find((t) => t.cle === cle);
const labelTheme = (cle: string) => themeDe(cle)?.label ?? cle;
const couleurTheme = (cle: string) => themeDe(cle)?.couleur ?? "var(--ifm-color-emphasis-500)";
const ancreSection = (id: string) => `am-section-${id}`;
const nbBlocs = (n: number) => `${n} bloc${n > 1 ? "s" : ""}`;

/** Les blocs de la section qui existent encore sur le site (seuls affichés en mode « Consulter »). */
const blocsValides = (s: Section) => s.elements.filter((e) => blocs[e.ref]);

/* ------------------------------------------------------------------ */
/* Section                                                             */
/* ------------------------------------------------------------------ */

function SectionFeuille({
  section,
  index,
  total,
  examen,
  replie,
  compacte,
  trouves,
  onBasculerRepli,
}: {
  section: Section;
  /** Position parmi les sections thématiques (« À classer » exclue). */
  index: number;
  total: number;
  examen: boolean;
  replie: boolean;
  /** Une section est en train d'être glissée : toutes s'affichent repliées. */
  compacte: boolean;
  /** Recherche en cours : blocs trouvés (null sans recherche). */
  trouves: Set<string> | null;
  onBasculerRepli(): void;
}) {
  const { supprimerSection, deplacerSection, classer } = useAideMemoire();
  const aClasser = section.id === THEME_A_CLASSER;
  const { setNodeRef, isOver } = useDroppable({ id: PREFIXE_SECTION + section.id, disabled: examen });
  const tri = useSortable({ id: PREFIXE_TRI + section.id, disabled: examen || aClasser });
  const n = examen ? blocsValides(section).length : section.elements.length;
  const vide = n === 0;
  // Pendant une recherche, toutes les sections sont dépliées (les blocs doivent être dans la page).
  const ferme = !trouves && (replie || compacte);
  const sansResultat = trouves !== null && !section.elements.some((e) => trouves.has(e.ref));

  // Mode « Consulter » : mêmes sections, en lecture seule (les sections vides sont cachées).
  if (examen && vide) return null;

  const suggestions = aClasser && !examen
    ? section.elements.flatMap((e) => {
        const theme = themeSuggere(e.ref);
        return theme ? [{ ref: e.ref, theme }] : [];
      })
    : [];

  return (
    <section
      ref={tri.setNodeRef}
      id={ancreSection(section.id)}
      style={{
        transform: CSS.Translate.toString(tri.transform),
        transition: tri.transition,
        ["--am-couleur" as string]: couleurTheme(section.theme),
      }}
      className={clsx(
        "am-section",
        styles.section,
        aClasser && styles.sectionAClasser,
        isOver && styles.sectionSurvolee,
        tri.isDragging && styles.sectionDeplacee,
        sansResultat && styles.horsRecherche
      )}
    >
      <div ref={setNodeRef}>
        <header className={clsx("am-titre-section", styles.enteteSection)}>
          {!examen && !aClasser && (
            <button
              type="button"
              ref={tri.setActivatorNodeRef}
              className={styles.poignee}
              title="Glisser pour réordonner la section (au clavier : Espace, puis les flèches)"
              aria-label="Déplacer la section"
              {...tri.attributes}
              {...tri.listeners}
            >
              ⠿
            </button>
          )}
          <button
            type="button"
            className={clsx(styles.chevron, ferme && styles.chevronReplie)}
            onClick={onBasculerRepli}
            aria-expanded={!ferme}
            aria-label={ferme ? "Déplier la section" : "Replier la section"}
          >
            ▾
          </button>
          <h2 className={styles.titreSection}>
            {labelTheme(section.theme)}
          </h2>
          <span className={styles.pastille}>
            {trouves ? `${section.elements.filter((e) => trouves.has(e.ref)).length} sur ${n}` : nbBlocs(n)}
          </span>
          <span className={styles.espace} />
          {suggestions.length > 1 && (
            <button
              type="button"
              className={clsx(styles.bouton, styles.boutonSuggestion)}
              onClick={() => classer(suggestions)}
              title="Range chaque bloc dans sa section suggérée (créée au besoin)"
            >
              ✨ Tout classer selon les suggestions ({suggestions.length})
            </button>
          )}
          {!aClasser && !examen && (
            <span className={styles.actionsSection}>
              <button
                type="button"
                className={styles.boutonIcone}
                disabled={index <= 0}
                onClick={() => deplacerSection(section.id, -1)}
                aria-label="Monter la section"
                title="Monter la section"
              >
                ↑
              </button>
              <button
                type="button"
                className={styles.boutonIcone}
                disabled={index >= total - 1}
                onClick={() => deplacerSection(section.id, 1)}
                aria-label="Descendre la section"
                title="Descendre la section"
              >
                ↓
              </button>
              <button
                type="button"
                className={clsx(styles.boutonIcone, styles.boutonDanger)}
                onClick={() => supprimerSection(section.id)}
                aria-label="Supprimer la section"
                title="Supprimer la section (ses blocs retournent dans « À classer »)"
              >
                🗑️
              </button>
            </span>
          )}
        </header>
        {!ferme && (
          <SortableContext items={section.elements.map((e) => e.ref)} strategy={rectSortingStrategy}>
            <div className={styles.listeElements}>
              {section.elements.map((e) => (
                <ElementFeuille
                  key={e.ref}
                  element={e}
                  examen={examen}
                  themeSection={section.theme}
                  suggestion={aClasser ? themeSuggere(e.ref) : undefined}
                  horsRecherche={trouves !== null && !trouves.has(e.ref)}
                />
              ))}
              {vide && !examen && (
                <p className={styles.zoneVide}>
                  {aClasser
                    ? "Les blocs que vous épinglez avec 📌 dans les rencontres arrivent ici."
                    : "Section vide : elle sera retirée."}
                </p>
              )}
            </div>
          </SortableContext>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Sommaire                                                            */
/* ------------------------------------------------------------------ */

/** Pastilles cliquables menant à chaque section (déplie la section au besoin). */
function Sommaire({
  sections,
  examen,
  trouves,
  toutReplie,
  actif,
  onBasculerTout,
  onAller,
}: {
  sections: Section[];
  examen: boolean;
  trouves: Set<string> | null;
  toutReplie: boolean;
  /** Section en cours de lecture (sa pastille est allumée). */
  actif: string | null;
  onBasculerTout(): void;
  onAller(id: string): void;
}) {
  const nav = useRef<HTMLElement>(null);
  // La pastille allumée reste visible quand le sommaire défile horizontalement.
  useEffect(() => {
    const puce = nav.current?.querySelector<HTMLElement>(`[data-section="${actif}"]`);
    const conteneur = nav.current;
    if (!puce || !conteneur) return;
    const gauche = puce.offsetLeft - conteneur.offsetLeft;
    if (gauche < conteneur.scrollLeft || gauche + puce.offsetWidth > conteneur.scrollLeft + conteneur.clientWidth) {
      conteneur.scrollTo({ left: gauche - 40, behavior: "smooth" });
    }
  }, [actif]);
  const visibles = sections.filter(
    (s) =>
      s.id !== THEME_A_CLASSER &&
      (!examen || blocsValides(s).length > 0) &&
      (!trouves || s.elements.some((e) => trouves.has(e.ref)))
  );
  if (sections.every((s) => (examen ? blocsValides(s).length : s.elements.length) === 0)) return null;
  return (
    <nav ref={nav} className={styles.sommaire} aria-label="Sections de l'aide-mémoire">
      <button
        type="button"
        className={styles.boutonRepli}
        onClick={onBasculerTout}
        disabled={trouves !== null}
        aria-label={toutReplie ? "Déplier toutes les sections" : "Replier toutes les sections"}
        title={
          trouves
            ? "Indisponible pendant une recherche"
            : toutReplie
              ? "Déplier toutes les sections"
              : "Replier toutes les sections"
        }
      >
        <span aria-hidden="true">{toutReplie ? "⊞" : "⊟"}</span>
      </button>
      {visibles.length > 0 && <span className={styles.separateurSommaire} aria-hidden="true" />}
      {visibles.length > 0 && visibles.map((s) => (
        <a
          key={s.id}
          href={`#${ancreSection(s.id)}`}
          data-section={s.id}
          className={clsx(styles.puceSommaire, s.id === actif && styles.puceActive)}
          aria-current={s.id === actif ? "location" : undefined}
          style={{ ["--am-couleur" as string]: couleurTheme(s.theme) }}
          onClick={(e) => {
            e.preventDefault();
            onAller(s.id);
          }}
        >
          {labelTheme(s.theme)}
          <span className={styles.compteSommaire}>
            {trouves
              ? s.elements.filter((e) => trouves.has(e.ref)).length
              : examen
                ? blocsValides(s).length
                : s.elements.length}
          </span>
        </a>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* États vides et aide                                                 */
/* ------------------------------------------------------------------ */

const ETAPES = [
  { icone: "📌", titre: "Épinglez", texte: "Dans les rencontres, survolez un bloc de matière et cliquez sur 📌." },
  { icone: "🗂️", titre: "Organisez", texte: "Classez les blocs en sections, réordonnez-les et masquez ce qui est superflu." },
  { icone: "📖", titre: "Consultez", texte: "Le mode « Consulter » montre votre aide-mémoire en lecture seule, tel que vous l'aurez à l'examen." },
];

function Etapes() {
  return (
    <ol className={styles.etapes}>
      {ETAPES.map((e, i) => (
        <li key={e.titre}>
          <span className={styles.etapeIcone} aria-hidden="true">
            {e.icone}
          </span>
          <strong>
            {i + 1}. {e.titre}
          </strong>
          <span>{e.texte}</span>
        </li>
      ))}
    </ol>
  );
}

function EtatVide({ essai = false }: { essai?: boolean }) {
  const vide = (
    <div className={styles.vide}>
      <div className={styles.videIcone} aria-hidden="true">
        📌
      </div>
      <h2>Votre aide-mémoire est vide</h2>
      <p>Construisez votre propre feuille de référence à partir de la matière du cours, en trois étapes :</p>
      <Etapes />
      {!essai && (
        <Link className={clsx(styles.bouton, styles.boutonPrincipal)} to="/cours/rencontre1">
          Parcourir les rencontres →
        </Link>
      )}
    </div>
  );
  // Vraie feuille vide : l'essai guidé est offert sur place. Dans l'essai lui-même, seulement le message.
  return essai ? vide : <EssaiAideMemoire>{vide}</EssaiAideMemoire>;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Feuille() {
  const am = useAideMemoire();
  const { pret, aideMemoire, nombre, enregistrement, erreurChargement, etatNotes, demanderNotes, essai } = am;
  const compte = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  // Visite directe sans session connue : vérifier s'il y en a une (charge Firebase).
  // L'essai guidé (Essai/) n'utilise pas le compte.
  const enEssai = !!essai;
  useEffect(() => (enEssai ? undefined : compte.demarrer()), [enEssai, compte.demarrer]);
  useEffect(() => demanderNotes(), [demanderNotes]);
  const { pathname, search } = useLocation();
  // Deux modes : « Consulter » (par défaut, lecture seule, tel qu'à l'examen) et « Organiser » (?mode=organiser).
  // Version hors-ligne (examen) : seul le mode « Consulter » est offert.
  const horsLigne = !!useDocusaurusContext().siteConfig.customFields?.horsLigne;
  const examen = horsLigne || (essai ? essai.mode : new URLSearchParams(search).get("mode")) !== "organiser";
  const [replies, setReplies] = useState<Set<string>>(() => new Set());
  const [sectionGlissee, setSectionGlissee] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [trouves, setTrouves] = useState<Set<string> | null>(null);
  const [pleinEcran, setPleinEcran] = useState(false);
  // Occurrences surlignées et occurrence courante (-1 : aucune choisie).
  const occurrences = useRef<Range[]>([]);
  const [nbOccurrences, setNbOccurrences] = useState(0);
  const [courant, setCourant] = useState(-1);
  const courantRef = useRef(-1);
  courantRef.current = courant;
  const [actif, setActif] = useState<string | null>(null);
  // Section choisie dans le sommaire : reste allumée jusqu'à ce que l'utilisateur fasse défiler lui-même.
  const sectionChoisie = useRef<string | null>(null);
  const [enregistre, setEnregistre] = useState(false);
  const feuille = useRef<HTMLDivElement>(null);
  const barre = useRef<HTMLDivElement>(null);
  const terme = normaliserTexte(recherche.trim());

  // Recherche : blocs dont le contenu (ou la note) contient le terme, recalculés quand le contenu
  // des blocs finit de se charger ; les occurrences sont surlignées.
  const notes = useRef(new Map<string, string>());
  notes.current = new Map(aideMemoire.sections.flatMap((s) => s.elements.map((e) => [e.ref, e.note] as const)));
  useEffect(() => {
    const racine = feuille.current;
    setCourant(-1);
    if (!terme || !racine) {
      setTrouves(null);
      occurrences.current = [];
      setNbOccurrences(0);
      effacerSurlignage();
      return undefined;
    }
    let attente = 0;
    const calculer = () => {
      const resultat = new Set<string>();
      const zones: Element[] = [];
      racine.querySelectorAll<HTMLElement>("[data-am-ref]").forEach((carte) => {
        const ref = carte.dataset.amRef!;
        const zonesCarte = Array.from(carte.querySelectorAll(".am-rendu, .am-note"));
        const texte = normaliserTexte(
          zonesCarte.map((z) => z.textContent ?? "").join(" ") + " " + (notes.current.get(ref) ?? "")
        );
        if (texte.includes(terme)) {
          resultat.add(ref);
          zones.push(...zonesCarte);
        }
      });
      setTrouves((avant) =>
        avant && avant.size === resultat.size && [...resultat].every((r) => avant.has(r)) ? avant : resultat
      );
      const plages = surligner(zones, terme);
      occurrences.current = plages;
      setNbOccurrences(plages.length);
      const c = courantRef.current < plages.length ? courantRef.current : -1;
      setCourant(c);
      surlignerCourant(plages[c] ?? null);
    };
    calculer();
    const observateur = new MutationObserver(() => {
      cancelAnimationFrame(attente);
      attente = requestAnimationFrame(calculer);
    });
    observateur.observe(racine, { childList: true, subtree: true, characterData: true });
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(attente);
      effacerSurlignage();
    };
  }, [terme, examen, aideMemoire]);

  // Essai guidé : le guide suit la recherche.
  const surRecherche = essai?.surRecherche;
  const nbTrouves = trouves?.size ?? 0;
  useEffect(() => surRecherche?.(terme, nbTrouves), [surRecherche, terme, nbTrouves]);

  /** Occurrence suivante (+1) ou précédente (-1), amenée au centre de l'écran. */
  function allerOccurrence(sens: 1 | -1) {
    const n = occurrences.current.length;
    if (n === 0) return;
    const i = courant < 0 ? (sens > 0 ? 0 : n - 1) : (courant + sens + n) % n;
    const plage = occurrences.current[i];
    setCourant(i);
    surlignerCourant(plage);
    plage.startContainer.parentElement?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // Sommaire : la pastille de la section en cours de lecture s'allume.
  useEffect(() => {
    let attente = 0;
    const calculer = () => {
      const racine = feuille.current;
      if (!racine) return;
      if (sectionChoisie.current) {
        setActif(sectionChoisie.current);
        return;
      }
      // Zone de lecture : sous la barre collante, jusqu'à environ 30 % de la hauteur de l'écran.
      const haut = barre.current?.getBoundingClientRect().bottom ?? 0;
      const limite = haut + Math.max(48, (window.innerHeight - haut) * 0.3);
      let trouve: string | null = null;
      racine.querySelectorAll<HTMLElement>("section[id^='am-section-']").forEach((el) => {
        if (el.offsetParent !== null && (trouve === null || el.getBoundingClientRect().top <= limite)) {
          trouve = el.id.slice("am-section-".length);
        }
      });
      setActif(trouve);
    };
    const surDefilement = () => {
      cancelAnimationFrame(attente);
      attente = requestAnimationFrame(calculer);
    };
    // Défilement fait par l'utilisateur (molette, toucher, clavier) : le suivi reprend.
    const reprendre = () => {
      if (!sectionChoisie.current) return;
      sectionChoisie.current = null;
      surDefilement();
    };
    calculer();
    document.addEventListener("scroll", surDefilement, { capture: true, passive: true });
    window.addEventListener("resize", surDefilement);
    window.addEventListener("wheel", reprendre, { passive: true });
    window.addEventListener("touchmove", reprendre, { passive: true });
    window.addEventListener("keydown", reprendre);
    return () => {
      cancelAnimationFrame(attente);
      document.removeEventListener("scroll", surDefilement, { capture: true });
      window.removeEventListener("resize", surDefilement);
      window.removeEventListener("wheel", reprendre);
      window.removeEventListener("touchmove", reprendre);
      window.removeEventListener("keydown", reprendre);
    };
  }, [pret, examen, pleinEcran, aideMemoire, trouves]);

  // Mode « Organiser » : « ✓ Enregistré » s'affiche un moment quand le serveur confirme l'enregistrement.
  useEffect(() => {
    if (enregistrement !== "enregistre") return undefined;
    setEnregistre(true);
    const minuterie = window.setTimeout(() => setEnregistre(false), 2000);
    return () => window.clearTimeout(minuterie);
  }, [enregistrement, aideMemoire]);

  // Plein écran : Échap pour quitter, la page derrière ne défile plus.
  useEffect(() => {
    if (!pleinEcran) return undefined;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const touche = (e: KeyboardEvent) => e.key === "Escape" && setPleinEcran(false);
    window.addEventListener("keydown", touche);
    return () => {
      document.body.style.overflow = avant;
      window.removeEventListener("keydown", touche);
    };
  }, [pleinEcran]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Sections repliées : relues au chargement, enregistrées à chaque changement.
  const replisCharges = useRef(false);
  useEffect(() => {
    if (enEssai) return;
    try {
      const lus: unknown = JSON.parse(localStorage.getItem(CLE_REPLIS) ?? "[]");
      if (Array.isArray(lus)) setReplies(new Set(lus.filter((x): x is string => typeof x === "string")));
    } catch {
      // préférence illisible : ignorée
    }
    replisCharges.current = true;
  }, [enEssai]);
  useEffect(() => {
    if (!replisCharges.current) return;
    try {
      localStorage.setItem(CLE_REPLIS, JSON.stringify([...replies]));
    } catch {
      // stockage plein ou bloqué : la préférence ne sera simplement pas gardée
    }
  }, [replies]);

  const sectionDe = (id: string) =>
    id.startsWith(PREFIXE_SECTION) || id.startsWith(PREFIXE_TRI)
      ? id.slice(id.indexOf(":") + 1)
      : aideMemoire.sections.find((s) => s.elements.some((e) => e.ref === id))?.id;

  // Un bloc ne se dépose que sur des blocs ou des sections ; une section, que sur d'autres sections.
  const collision: CollisionDetection = (args) => {
    const tri = String(args.active.id).startsWith(PREFIXE_TRI);
    return closestCorners({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith(PREFIXE_TRI) === tri),
    });
  };

  function surDebut({ active }: DragStartEvent) {
    const id = String(active.id);
    if (id.startsWith(PREFIXE_TRI)) setSectionGlissee(id.slice(PREFIXE_TRI.length));
  }

  function surDeplacement({ active, over }: DragOverEvent) {
    if (!over || String(active.id).startsWith(PREFIXE_TRI)) return;
    const de = sectionDe(String(active.id));
    const vers = sectionDe(String(over.id));
    if (!de || !vers || de === vers) return;
    const cible = aideMemoire.sections.find((s) => s.id === vers)!;
    const i = cible.elements.findIndex((e) => e.ref === over.id);
    am.deplacerElement(String(active.id), vers, i < 0 ? cible.elements.length : i);
  }

  function surFin(evenement: DragEndEvent) {
    terminerGlisser(evenement);
    // Les sections vidées pendant le glisser-déposer sont retirées une fois le bloc déposé.
    am.retirerSectionsVides();
  }

  function terminerGlisser({ active, over }: DragEndEvent) {
    setSectionGlissee(null);
    if (!over || active.id === over.id) return;
    if (String(active.id).startsWith(PREFIXE_TRI)) {
      const i = thematiques.findIndex((s) => PREFIXE_TRI + s.id === over.id);
      if (i >= 0) am.placerSection(String(active.id).slice(PREFIXE_TRI.length), i);
      return;
    }
    const section = sectionDe(String(active.id));
    if (!section || section !== sectionDe(String(over.id))) return;
    const elements = aideMemoire.sections.find((s) => s.id === section)!.elements;
    const i = elements.findIndex((e) => e.ref === over.id);
    if (i >= 0) am.deplacerElement(String(active.id), section, i);
  }

  const aClasser = aideMemoire.sections.find((s) => s.id === THEME_A_CLASSER);
  const thematiques = aideMemoire.sections.filter((s) => s.id !== THEME_A_CLASSER);

  // L'aide-mémoire est enregistré dans le compte : rien à montrer sans session autorisée.
  if (horsLigne) {
    return (
      <div className={styles.page}>
        <p className={styles.videExamen}>L'aide-mémoire personnalisé n'est pas disponible dans la version hors ligne du site.</p>
      </div>
    );
  }
  if (!essai && (compte.statut === "anonyme" || compte.statut === "refuse")) {
    const invitation = (
      <div className={styles.vide}>
        <div className={styles.videIcone} aria-hidden="true">
          🔒
        </div>
        <h2>Connecte-toi pour accéder à ton aide-mémoire</h2>
        <p>
          {compte.statut === "refuse"
            ? "Ton compte n'est pas (ou plus) inscrit au cours : l'aide-mémoire personnalisé n'est pas accessible."
            : "Ton aide-mémoire personnalisé est enregistré dans ton compte du cours : connecte-toi pour le consulter et l'organiser."}
        </p>
        {compte.statut === "anonyme" && (
          <Link className={clsx(styles.bouton, styles.boutonPrincipal)} to={urlConnexion}>
            Se connecter
          </Link>
        )}
      </div>
    );
    return (
      <div className={styles.page}>
        {/* L'essai guidé ne demande aucune connexion. */}
        {compte.statut === "anonyme" ? <EssaiAideMemoire>{invitation}</EssaiAideMemoire> : invitation}
      </div>
    );
  }
  if (erreurChargement) {
    return (
      <div className={styles.page}>
        <p className={styles.videExamen}>
          {erreurChargement === "permission-denied"
            ? "L'accès à ton aide-mémoire a été refusé par la base de données du cours. Si le problème persiste, avise ton enseignant·e."
            : "Impossible de lire ton aide-mémoire pour l'instant. Vérifie ta connexion Internet, puis recharge la page."}
        </p>
      </div>
    );
  }
  if (!pret || etatNotes === "chargement") {
    return (
      <div className={styles.page}>
        <div className={styles.squelette} aria-label="Chargement de votre aide-mémoire" />
      </div>
    );
  }

  const themesUtilises = new Set(aideMemoire.sections.map((s) => s.theme));
  const nbAClasser = aClasser?.elements.length ?? 0;
  const toutReplie = aideMemoire.sections.length > 0 && aideMemoire.sections.every((s) => replies.has(s.id));
  const basculerRepli = (id: string) =>
    setReplies((r) => {
      const suivant = new Set(r);
      if (suivant.has(id)) suivant.delete(id);
      else suivant.add(id);
      return suivant;
    });
  const allerA = (id: string) => {
    sectionChoisie.current = id;
    setActif(id);
    setReplies((r) => {
      if (!r.has(id)) return r;
      const suivant = new Set(r);
      suivant.delete(id);
      return suivant;
    });
    // Après le dépliage : défiler jusqu'au titre de la section, juste sous la barre collante
    // (sa hauteur varie : sommaire sur une ou deux lignes, rappel « à classer », plein écran…).
    requestAnimationFrame(() => {
      const section = document.getElementById(ancreSection(id));
      if (!section) return;
      const b = barre.current;
      if (b) {
        const hautCollant = parseFloat(getComputedStyle(b).top) || 0;
        section.style.scrollMarginTop = `${hautCollant + b.offsetHeight + 12}px`;
      }
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const rendreSection = (s: Section, i: number) => (
    <SectionFeuille
      key={s.id}
      section={s}
      index={i}
      total={thematiques.length}
      examen={examen}
      replie={replies.has(s.id)}
      compacte={sectionGlissee !== null}
      trouves={trouves}
      onBasculerRepli={() => basculerRepli(s.id)}
    />
  );

  // « À classer » : en tête pour organiser, à la fin pour consulter ; cachée quand elle est vide
  // (elle réapparaît dès qu'un bloc est épinglé).
  const sections = (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={surDebut}
      onDragOver={surDeplacement}
      onDragEnd={surFin}
      onDragCancel={() => {
        setSectionGlissee(null);
        am.retirerSectionsVides();
      }}
    >
      {!examen && aClasser && nbAClasser > 0 && rendreSection(aClasser, -1)}
      <SortableContext items={thematiques.map((s) => PREFIXE_TRI + s.id)} strategy={verticalListSortingStrategy}>
        {thematiques.map(rendreSection)}
      </SortableContext>
      {examen && aClasser && rendreSection(aClasser, -1)}
    </DndContext>
  );

  const Titre = essai ? "p" : "h1";
  const modes = [
    { cle: "consulter", icone: "📖", nom: "Consulter", actif: examen, url: pathname, titre: "Lecture seule, comme à l'examen" },
    {
      cle: "organiser",
      icone: "✏️",
      nom: "Organiser",
      actif: !examen,
      url: `${pathname}?mode=organiser`,
      titre: "Classer, déplacer, masquer et annoter les blocs",
    },
  ] as const;

  return (
    <div
      className={clsx(styles.page, examen ? "am-feuille--examen" : "am-feuille--etude", pleinEcran && styles.pleinEcran)}
    >
      <header className={styles.hero}>
        <span className={styles.heroIcone} aria-hidden="true">
          📌
        </span>
        <div className={styles.heroTexte}>
          <p className={styles.surtitre}>Aide-mémoire personnalisé</p>
          <Titre className={styles.titre}>Mon aide-mémoire</Titre>
          <p className={styles.sousTitre}>
            {examen
              ? "Lecture seule, tel que vous l'aurez à l'examen."
              : `Classez, masquez et annotez vos blocs. ${essai ? "Dans cet essai, rien n'est enregistré." : "Tout est enregistré automatiquement."}`}
          </p>
        </div>
        <span className={styles.espace} />
        {!examen && (
          <span
            className={clsx(
              styles.enregistre,
              enregistrement === "erreur" && styles.enregistreErreur,
              (enregistre || enregistrement === "enCours" || enregistrement === "erreur") && styles.enregistreVisible
            )}
            role="status"
            title={
              enregistrement === "erreur"
                ? "Tes dernières modifications n'ont pas pu être enregistrées dans ton compte. Nouvel essai automatique; garde la page ouverte."
                : undefined
            }
          >
            {enregistrement === "erreur"
              ? "⚠️ Non enregistré"
              : enregistrement === "enCours"
                ? "Enregistrement…"
                : enregistre
                  ? "✓ Enregistré"
                  : ""}
          </span>
        )}
        {!horsLigne && (
          <div className={styles.choixMode}>
            <span className={styles.etiquetteMode} id="am-mode">
              Mode
            </span>
            <nav className={styles.modes} aria-labelledby="am-mode">
              {modes.map((m) => {
                const contenu = (
                  <>
                    <span aria-hidden="true">{m.icone}</span> {m.nom}
                  </>
                );
                const commun = {
                  className: clsx(styles.mode, m.actif && styles.modeActif),
                  "aria-current": m.actif ? ("page" as const) : undefined,
                  title: m.titre,
                };
                // Essai guidé : la page ne change pas d'adresse.
                return essai ? (
                  <button key={m.cle} type="button" {...commun} data-guide={`mode-${m.cle}`} onClick={() => essai.changerMode(m.cle)}>
                    {contenu}
                  </button>
                ) : (
                  <Link key={m.cle} to={m.url} {...commun}>
                    {contenu}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {etatNotes === "bloquees" && (
        <div className={styles.avisNotes} role="status">
          <strong>Notes de l'aide-mémoire bloquées pendant la période d'examen</strong>
          Les notes que vous avez ajoutées à votre aide-mémoire restent visibles, mais vous ne pouvez pas les modifier. Vous pouvez encore épingler, classer
          et masquer des blocs.
        </div>
      )}
      {etatNotes === "erreur" && (
        <div className={styles.avisNotes} role="alert">
          Les notes de votre aide-mémoire n'ont pas pu être lues : elles ne sont pas modifiables pour l'instant. Rechargez la page pour réessayer.
        </div>
      )}

      {nombre > 0 && (
        <div ref={barre} className={styles.barre}>
          <label className={styles.recherche} data-guide="recherche">
            <span aria-hidden="true">🔎</span>
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && recherche) {
                  e.stopPropagation();
                  setRecherche("");
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  allerOccurrence(e.shiftKey ? -1 : 1);
                }
              }}
              placeholder="Rechercher dans mon aide-mémoire"
              aria-label="Rechercher dans mon aide-mémoire"
            />
            {trouves ? (
              <>
                <span
                  className={clsx(styles.compteRecherche, trouves.size === 0 && styles.aucunResultat)}
                  aria-live="polite"
                  title={trouves.size > 0 ? `${nbBlocs(trouves.size)} contiennent ce terme` : undefined}
                >
                  {trouves.size === 0
                    ? "Aucun résultat"
                    : nbOccurrences === 0
                      ? nbBlocs(trouves.size)
                      : courant < 0
                        ? `${nbOccurrences} résultat${nbOccurrences > 1 ? "s" : ""}`
                        : `${courant + 1} / ${nbOccurrences}`}
                </span>
                {nbOccurrences > 0 && (
                  <span className={styles.navigationRecherche}>
                    <button
                      type="button"
                      onClick={() => allerOccurrence(-1)}
                      aria-label="Résultat précédent"
                      title="Résultat précédent (Maj + Entrée)"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => allerOccurrence(1)}
                      aria-label="Résultat suivant"
                      title="Résultat suivant (Entrée)"
                    >
                      ↓
                    </button>
                  </span>
                )}
              </>
            ) : null}
          </label>
          {!examen && nbAClasser > 0 && (
            <button
              type="button"
              className={clsx(styles.bouton, styles.rappelAClasser)}
              onClick={() => allerA(THEME_A_CLASSER)}
              title="Aller à la section « À classer »"
            >
              📥 {nbBlocs(nbAClasser)} à classer
            </button>
          )}
          {!essai && (
            <button
              type="button"
              className={styles.boutonOutil}
              onClick={() => setPleinEcran((p) => !p)}
              aria-pressed={pleinEcran}
              aria-label={pleinEcran ? "Quitter le plein écran" : "Plein écran"}
              title={pleinEcran ? "Quitter le plein écran (Échap)" : "Plein écran"}
            >
              {pleinEcran ? "✕" : "⛶"}
            </button>
          )}
          <Sommaire
            sections={aideMemoire.sections}
            examen={examen}
            trouves={trouves}
            toutReplie={toutReplie}
            actif={actif}
            onBasculerTout={() => setReplies(toutReplie ? new Set() : new Set(aideMemoire.sections.map((s) => s.id)))}
            onAller={allerA}
          />
        </div>
      )}

      {examen ? (
        nombre === 0 ? (
          horsLigne ? (
            <p className={styles.videExamen}>Votre aide-mémoire est vide.</p>
          ) : (
            <EtatVide essai={enEssai} />
          )
        ) : (
          <div ref={feuille} className={styles.feuille}>
            {trouves?.size === 0 && <p className={styles.videExamen}>Aucun bloc ne contient « {recherche.trim()} ».</p>}
            {sections}
          </div>
        )
      ) : (
        <>
          {nombre === 0 ? (
            <EtatVide essai={enEssai} />
          ) : enEssai ? null : (
            <details className={styles.aide}>
              <summary>Comment ça marche?</summary>
              <Etapes />
              <p>
                Utilisez la poignée <kbd>⠿</kbd> pour déplacer un bloc (ou <kbd>Espace</kbd> puis les flèches au clavier),
                le bouton de largeur pour placer deux blocs côte à côte, ✂️ pour masquer une partie d'un bloc et 📝 pour
                ajouter une note sous un bloc (elle est aussi affichée à l'examen). Les sections se réordonnent aussi
                avec leur poignée <kbd>⠿</kbd>; dans « À classer », ✨ propose une section pour chaque bloc.
              </p>
            </details>
          )}
          <div ref={feuille} className={styles.feuille}>
            {trouves?.size === 0 && <p className={styles.videExamen}>Aucun bloc ne contient « {recherche.trim()} ».</p>}
            {sections}
          </div>
          <div className={styles.basFeuille}>
            {thematiques.length > 1 && (
              <button
                type="button"
                className={styles.bouton}
                onClick={am.trierSections}
                title="Remet les sections dans l'ordre où la matière est vue dans le cours"
              >
                🔢 Trier selon l'ordre du cours
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
