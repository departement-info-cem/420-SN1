/**
 * Solutions guidées pas à pas des exercices des rencontres (vidéos et quelques PDF).
 *
 * Elles ne sont plus liées dans les pages des rencontres : seul l'espace étudiant (/mon-espace, personne connectée)
 * les affiche, et chaque consultation est journalisée (journalisation/{auto}, type « consultation-solution »).
 * L'identifiant (id) est enregistré dans le journal : ne pas le changer une fois publié. Format exigé par
 * firestore.rules : minuscules, chiffres et tirets, 80 caractères au plus.
 *
 * Ajouter une solution : l'ajouter à la bonne section ci-dessous (url: null tant qu'elle n'est pas prête).
 * Ajouter une rencontre : ajouter son entrée ici, puis <MessageSolutionsGuidees rencontre={N} /> dans sa page.
 */

export interface Solution {
  /** Identifiant stable, journalisé à chaque consultation. */
  id: string;
  titre: string;
  /** null : solution à venir. */
  url: string | null;
  format: "video" | "pdf";
}

export interface SectionSolutions {
  icone: string;
  titre: string;
  solutions: Solution[];
}

export interface SolutionsRencontre {
  rencontre: number;
  titre: string;
  sections: SectionSolutions[];
}

export const solutionsGuidees: SolutionsRencontre[] = [
  {
    rencontre: 1,
    titre: "🏠 Intro",
    sections: [
      {
        icone: "✏️",
        titre: "Exercices de compréhension",
        solutions: [
          {
            id: "r01-expressions",
            titre: "Expressions",
            url: "/pdf/r01_expressions_solutionnaire.pdf",
            format: "pdf",
          },
        ],
      },
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r01-l-addition-au-restaurant",
            titre: "L'addition au restaurant",
            url: null,
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 2,
    titre: "📚 Scripts, listes et f-strings",
    sections: [
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r02-question-de-gravite",
            titre: "Question de gravité",
            url: "https://youtu.be/Fw2K32EGnhg",
            format: "video",
          },
          {
            id: "r02-moyenne-pression-systolique",
            titre: "Moyenne pression systolique",
            url: "https://youtu.be/0D9CPZmw1xI?si=Rq2CkVf6VTlV4oLb",
            format: "video",
          },
          {
            id: "r02-generer-un-nombre-aleatoire",
            titre: "Générer un nombre aléatoire",
            url: "https://youtu.be/MBV2IscFzZI?si=RcniDds3ft9tN_9U",
            format: "video",
          },
          {
            id: "r02-remplir-une-liste-aleatoirement",
            titre: "Remplir une liste aléatoirement",
            url: "https://youtu.be/vTucmQxTj0E?si=wN0JAqkW_OZUfJ7c",
            format: "video",
          },
          {
            id: "r02-calcul-de-la-distance-entre-2-points",
            titre: "Calcul de la distance entre 2 points",
            url: "https://youtu.be/xMaoTU1-5mE?si=JDLfY8wO7dDyvvjs",
            format: "video",
          },
          {
            id: "r02-construire-un-nombre-decimal",
            titre: "Construire un nombre décimal",
            url: "https://youtu.be/xVep0i7ejV0?si=WC49oXiOlr2xSjvK",
            format: "video",
          },
          {
            id: "r02-calcul-de-la-note-finale-du-cours",
            titre: "Calcul de la note finale du cours",
            url: "https://youtu.be/C6e1aFYmi4k?si=Exm39H768E7vR-rx",
            format: "video",
          },
          {
            id: "r02-decomposer-un-montant-en-billets",
            titre: "Décomposer un montant en billets",
            url: "https://youtu.be/SCjHPwJLypU?si=Hw0rvKqT557zpm4j",
            format: "video",
          },
        ],
      },
      {
        icone: "✏️",
        titre: "Exercices de compréhension",
        solutions: [
          {
            id: "r02-vitesse-d-impact",
            titre: "Vitesse d'impact",
            url: "https://youtu.be/BShcfLI6CTc?si=JSnHakT7Vr_OMVn1",
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 3,
    titre: "⚙️ Fonctions, portée, tuples et set",
    sections: [
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r03-conversion-celsius-fahrenheit",
            titre: "Conversion Celsius → Fahrenheit",
            url: "https://youtu.be/rZXaiUvlkhw",
            format: "video",
          },
          {
            id: "r03-aire-d-un-rectangle",
            titre: "Aire d'un rectangle",
            url: "https://youtu.be/-7xRSkuWON0",
            format: "video",
          },
          {
            id: "r03-reutilisation-de-fonctions",
            titre: "Réutilisation de fonctions",
            url: "https://youtu.be/nSwt71ZJ9EA",
            format: "video",
          },
          {
            id: "r03-energie-cinetique",
            titre: "Énergie cinétique",
            url: "https://youtu.be/QX13BfHN_AA",
            format: "video",
          },
          {
            id: "r03-force-gravitationnelle",
            titre: "Force gravitationnelle",
            url: "https://youtu.be/OQIA5eDnt_k",
            format: "video",
          },
          {
            id: "r03-bonjour",
            titre: "Bonjour",
            url: "https://youtu.be/II-Lbfh5INM",
            format: "video",
          },
          {
            id: "r03-refactorisation-du-code-umbrella-corporation",
            titre: "Refactorisation du code - Umbrella Corporation",
            url: "https://youtu.be/PFPNMIG5_hg",
            format: "video",
          },
          {
            id: "r03-refactorisation-du-code-calcul-de-densite",
            titre: "Refactorisation du code - Calcul de densité",
            url: "https://youtu.be/iT-WonFZ_ww",
            format: "video",
          },
          {
            id: "r03-une-question-de-nanosecondes",
            titre: "Une question de nanosecondes",
            url: "/pdf/r03_nanosecondes_solutionnaire.pdf",
            format: "pdf",
          },
          {
            id: "r03-manipulation-d-ensembles",
            titre: "Manipulation d'ensembles",
            url: "https://youtu.be/jstmXBGThvc",
            format: "video",
          },
        ],
      },
      {
        icone: "✏️",
        titre: "Exercices de compréhension",
        solutions: [
          {
            id: "r03-force-centripete",
            titre: "Force centripète",
            url: "https://youtu.be/SnAeXeza2us",
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 4,
    titre: "🔍 Conditions, while et raise",
    sections: [
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r04-le-niveau-de-ph",
            titre: "Le niveau de pH",
            url: "https://youtu.be/rCNAOlR4EwM",
            format: "video",
          },
          {
            id: "r04-analyse-d-echantillons-chimiques",
            titre: "Analyse d'échantillons chimiques",
            url: "https://youtu.be/eZ64MEvrWbU",
            format: "video",
          },
          {
            id: "r04-generateur-jusqu-a-la-cible",
            titre: "Générateur jusqu'à la cible",
            url: "https://youtu.be/F9eLllrzzgk",
            format: "video",
          },
          {
            id: "r04-tarification-electrique-par-paliers",
            titre: "Tarification électrique par paliers",
            url: "https://youtu.be/_8isWOJJPH8",
            format: "video",
          },
          {
            id: "r04-classification-sismique",
            titre: "Classification sismique",
            url: "https://youtu.be/wY1nXllRc2A",
            format: "video",
          },
          {
            id: "r04-validation-de-parametres",
            titre: "Validation de paramètres",
            url: "https://youtu.be/ocCQDB7SUTw",
            format: "video",
          },
          {
            // Exercice déplacé de la rencontre 5 : l'identifiant publié est conservé.
            id: "r05-refactorisation-les-bulletins-scolaires",
            titre: "Refactorisation : les bulletins scolaires",
            url: "https://youtu.be/GYZc7B5Vvgo",
            format: "video",
          },
        ],
      },
      {
        icone: "✏️",
        titre: "Exercices sans PyCharm",
        solutions: [
          {
            id: "r04-indice-de-masse-corporelle-imc",
            titre: "Indice de masse corporelle (IMC)",
            url: "https://youtu.be/jeTw_JBIUtw",
            format: "video",
          },
        ],
      },
      {
        icone: "🚀",
        titre: "Pour aller plus loin",
        solutions: [
          {
            // Exercice déplacé de la rencontre 5 : l'identifiant publié est conservé.
            id: "r05-jeu-de-devinette-numerique",
            titre: "Jeu de devinette numérique",
            url: "https://youtu.be/zmZr5DtJJZY",
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 5,
    titre: "🔄 For, zip, dict et try/except",
    sections: [
      {
        icone: "✏️",
        titre: "Exercices de compréhension",
        solutions: [
          {
            id: "r05-debogue-et-compte",
            titre: "Débogue et compte",
            url: "/pdf/r05_debogue_compte.pdf",
            format: "pdf",
          },
          {
            id: "r05-evalue-une-expression",
            titre: "Evalue une expression",
            url: "/pdf/r05_evalue_expression.pdf",
            format: "pdf",
          },
        ],
      },
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r05-afficher-5-chiffres-aleatoires",
            titre: "Afficher 5 chiffres aléatoires",
            url: "https://youtu.be/j8t1nBcgT4s",
            format: "video",
          },
          {
            id: "r05-remplir-et-analyser-une-liste",
            titre: "Remplir et analyser une liste",
            url: "https://youtu.be/cuJojNi2fpc",
            format: "video",
          },
          {
            id: "r05-umbrella-corporation-version-boucle",
            titre: "Umbrella Corporation, version boucle",
            url: "https://youtu.be/cvp9fKUouw8",
            format: "video",
          },
          {
            id: "r05-calculer-des-statistiques",
            titre: "Calculer des statistiques",
            url: "https://youtu.be/KZzrChe-37U",
            format: "video",
          },
          {
            id: "r05-enumerer-des-decimales",
            titre: "Énumérer des décimales",
            url: null,
            format: "video",
          },
          {
            id: "r05-generer-un-nombre-dry-boucle-simple",
            titre: "Générer un nombre - DRY : boucle simple",
            url: "https://youtu.be/1uMF5j-vBt0",
            format: "video",
          },
          {
            id: "r05-affichage-d-etoiles-dry-boucle-imbriquee",
            titre: "Affichage d'étoiles - DRY : boucle imbriquée",
            url: "https://youtu.be/pb4GzKBia7Y",
            format: "video",
          },
          {
            // Nouvel exercice : solution à venir.
            id: "r05-calcul-de-densites-securitaire",
            titre: "Calcul de densités sécuritaire",
            url: null,
            format: "video",
          },
        ],
      },
      {
        icone: "✏️",
        titre: "Exercices sans PyCharm",
        solutions: [
          {
            id: "r05-cote-de-passage",
            titre: "Cote de passage",
            url: "https://youtu.be/Pntt_i6ZCCI",
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 9,
    titre: "📊 Fichiers et graphiques",
    sections: [
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r09-affichage-des-virus-liste-simple",
            titre: "Affichage des virus - liste simple",
            url: "https://youtu.be/RikS6EnFKpw",
            format: "video",
          },
          {
            id: "r09-affichage-des-virus-listes-paralleles",
            titre: "Affichage des virus - listes parallèles",
            url: "https://youtu.be/Q4orZ_PkyFw",
            format: "video",
          },
          {
            id: "r09-affichage-des-virus-liste-a-2-dimensions",
            titre: "Affichage des virus - liste à 2 dimensions",
            url: "https://youtu.be/WepoPsHV6h8",
            format: "video",
          },
          {
            id: "r09-manipulation-de-listes-par-comprehension",
            titre: "Manipulation de listes par compréhension",
            url: "https://youtu.be/1uzdH_gf67c",
            format: "video",
          },
          {
            id: "r09-fichiers-texte",
            titre: "Fichiers texte",
            url: "https://youtu.be/Jc071AG2s_w",
            format: "video",
          },
          {
            id: "r09-fichier-json",
            titre: "Fichier JSON",
            url: "https://youtu.be/ZL2nV_RlE50",
            format: "video",
          },
          {
            id: "r09-jeu-de-devinette-ameliore",
            titre: "Jeu de devinette amélioré",
            url: "https://youtu.be/KirCyRxAQQ8",
            format: "video",
          },
          {
            id: "r09-graphique-courbe-simple",
            titre: "Graphique - Courbe simple",
            url: "https://youtu.be/6GZYgnNQArg",
            format: "video",
          },
          {
            id: "r09-graphique-temperatures-annuelles",
            titre: "Graphique - Températures annuelles",
            url: "https://youtu.be/h9LieDJAsn4",
            format: "video",
          },
          {
            // Exercice déplacé de la rencontre 5 : l'identifiant publié est conservé.
            id: "r05-dictionnaires-dictionnaire-imbrique",
            titre: "Dictionnaires - Dictionnaire imbriqué",
            url: "https://youtu.be/PhXHA-D7-Z4",
            format: "video",
          },
          {
            id: "r09-graphique-barres-et-moyennes",
            titre: "Graphique - Barres et moyennes",
            url: "https://youtu.be/PMeDAaXGkF8",
            format: "video",
          },
          {
            id: "r09-graphique-populations-par-saison",
            titre: "Graphique - Populations par saison",
            url: "https://youtu.be/3q-lx0odPUY",
            format: "video",
          },
          {
            id: "r09-graphique-nuage-de-points-et-courbe",
            titre: "Graphique - Nuage de points et courbe",
            url: "https://youtu.be/7HOZ1fuFrws",
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 10,
    titre: "🔢 NumPy et simulation",
    sections: [
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r10-creer-et-inspecter-des-tableaux",
            titre: "Créer et inspecter des tableaux",
            url: "https://youtu.be/da9aAJ2ZDBg",
            format: "video",
          },
          {
            id: "r10-numpy-vs-boucles",
            titre: "NumPy vs boucles",
            url: "https://youtu.be/1NrT-Vhbyxo",
            format: "video",
          },
          {
            id: "r10-oscillation-amortie",
            titre: "Oscillation amortie",
            url: "https://youtu.be/JuuDB6SsJmE",
            format: "video",
          },
          {
            id: "r10-notes-d-etudiants",
            titre: "Notes d'étudiants",
            url: "https://youtu.be/ZTNXxpHi2XQ",
            format: "video",
          },
          {
            id: "r10-traitement-des-pixels",
            titre: "Traitement des pixels",
            url: "https://youtu.be/lTY3GSsoS5o",
            format: "video",
          },
          {
            id: "r10-manipulation-et-aleatoire",
            titre: "Manipulation et aléatoire",
            url: "https://youtu.be/sMtGszzDnKU",
            format: "video",
          },
        ],
      },
      {
        icone: "✏️",
        titre: "Exercices sans PyCharm",
        solutions: [
          {
            id: "r10-ecrire-du-code-sans-pycharm-1",
            titre: "Écrire du code sans PyCharm #1",
            url: "https://youtu.be/cLJVmXZ62qA",
            format: "video",
          },
          {
            id: "r10-ecrire-du-code-sans-pycharm-2",
            titre: "Écrire du code sans Pycharm #2",
            url: "https://youtu.be/n2Bt5-nPpHs",
            format: "video",
          },
        ],
      },
    ],
  },
  {
    rencontre: 11,
    titre: "🐼 Pandas",
    sections: [
      {
        icone: "🔨",
        titre: "Exercices de création",
        solutions: [
          {
            id: "r11-analyse-modeles-de-vehicules",
            titre: "Analyse : Modèles de véhicules",
            url: "https://youtu.be/ACjlksN-xKw",
            format: "video",
          },
          {
            id: "r11-analyse-prix-turing",
            titre: "Analyse : Prix Turing",
            url: "https://youtu.be/yahywyUm1Js",
            format: "video",
          },
          {
            id: "r11-nettoyage-et-selection-de-donnees",
            titre: "Nettoyage et sélection de données",
            url: "https://youtu.be/30E8zQ24Y0o",
            format: "video",
          },
          {
            id: "r11-visualisation-pourboire-par-personne",
            titre: "Visualisation : Pourboire par personne",
            url: "https://youtu.be/ASPe9BFQVr0",
            format: "video",
          },
        ],
      },
      {
        icone: "✏️",
        titre: "Exercices sans PyCharm",
        solutions: [
          {
            id: "r11-ecrire-du-code-sans-pycharm",
            titre: "Écrire du code sans PyCharm",
            url: "https://youtu.be/gQePmX6e-Nk",
            format: "video",
          },
        ],
      },
    ],
  },
];

export function solutionsDeLaRencontre(rencontre: number): SolutionsRencontre | undefined {
  return solutionsGuidees.find((r) => r.rencontre === rencontre);
}
