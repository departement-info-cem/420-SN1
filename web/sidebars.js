// @ts-check

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  docs: [
    {
      type: "doc",
      id: "cours/rencontre1", // Doit matcher le nom du document qui est dans docs/01-cours/. Les chiffres au début (ex : 01-) sont ignorés.
      customProps: { // Attention, il faut recompiler à chaque modification dans sidebar.js pour que les modifications s'appliquent.
        calendrier: {
          "Joris": [
            {"1050": "2026-08-25"},
            {"1060": "2026-08-25"},
            {"1070": "2026-08-28"},
            {"1080": "2026-08-28"}
          ],
          "Kevin": [
            {"1090": "2026-08-27"},
            {"1100": "2026-08-27"},
            {"1110": "2026-08-24"},
            {"1120": "2026-08-24"},
            {"1130": "2026-08-28"}
          ],
          "Mathieu": [
            {"1010": "2026-08-26"},
            {"1020": "2026-08-26"},
            {"1030": "2026-08-24"},
            {"1040": "2026-08-24"}
          ]
        },
        tooltip: "visible" // Valeurs possibles visible ou cache, valeur par défaut "visible"
      }
    },
    {
      type: "doc",
      id: "cours/rencontre2",
      customProps: {
        calendrier: {
          "Joris": [
            {"1050": "2026-09-01"},
            {"1060": "2026-09-01"},
            {"1070": "2026-09-04"},
            {"1080": "2026-09-04"}
          ],
          "Kevin": [
            {"1090": "2026-09-03"},
            {"1100": "2026-09-03"},
            {"1110": "2026-08-31"},
            {"1120": "2026-08-31"},
            {"1130": "2026-09-04"}
          ],
          "Mathieu": [
            {"1010": "2026-09-02"},
            {"1020": "2026-09-02"},
            {"1030": "2026-08-31"},
            {"1040": "2026-08-31"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre3",
      customProps: {
        calendrier: {
          "Joris": [
            {"1050": "2026-09-08"},
            {"1060": "2026-09-08"},
            {"1070": "2026-09-11"},
            {"1080": "2026-09-11"}
          ],
          "Kevin": [
            {"1090": "2026-09-10"},
            {"1100": "2026-09-10"},
            {"1110": "2026-09-21"},
            {"1120": "2026-09-21"},
            {"1130": "2026-09-11"}
          ],
          "Mathieu": [
            {"1010": "2026-09-09"},
            {"1020": "2026-09-09"},
            {"1030": "2026-09-14"},
            {"1040": "2026-09-14"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre4",
      customProps: {
        avancements: [{ nom: "🛠️ TP1", cible: 0.33 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        calendrier: {
          "Joris": [
            {"1050": "2026-09-15"},
            {"1060": "2026-09-15"},
            {"1070": "2026-09-18"},
            {"1080": "2026-09-18"}
          ],
          "Kevin": [
            {"1090": "2026-09-17"},
            {"1100": "2026-09-17"},
            {"1110": "2026-09-28"},
            {"1120": "2026-09-28"},
            {"1130": "2026-09-18"}
          ],
          "Mathieu": [
            {"1010": "2026-09-16"},
            {"1020": "2026-09-16"},
            {"1030": "2026-09-21"},
            {"1040": "2026-09-21"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre5",
      customProps: {
        avancements: [{ nom: "🛠️ TP1", cible: 0.67 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        calendrier: {
          "Joris": [
            {"1050": "2026-09-22"},
            {"1060": "2026-09-22"},
            {"1070": "2026-09-25"},
            {"1080": "2026-09-25"}
          ],
          "Kevin": [
            {"1090": "2026-09-24"},
            {"1100": "2026-09-24"},
            {"1110": "2026-10-06"},
            {"1120": "2026-10-06"},
            {"1130": "2026-09-25"}
          ],
          "Mathieu": [
            {"1010": "2026-09-23"},
            {"1020": "2026-09-23"},
            {"1030": "2026-09-28"},
            {"1040": "2026-09-28"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre6",
      customProps: {
        avancements: [{ nom: "🛠️ TP1", cible: 1 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        tpEnClasse: true, // Cours consacré au TP en classe : tuile verte sur l'accueil
        calendrier: {
          "Joris": [
            {"1050": "2026-09-29"},
            {"1060": "2026-09-29"},
            {"1070": "2026-10-02"},
            {"1080": "2026-10-02"}
          ],
          "Kevin": [
            {"1090": "2026-10-01"},
            {"1100": "2026-10-01"},
            {"1110": "2026-10-16"},
            {"1120": "2026-10-16"},
            {"1130": "2026-10-02"}
          ],
          "Mathieu": [
            {"1010": "2026-09-30"},
            {"1020": "2026-09-30"},
            {"1030": "2026-10-06"},
            {"1040": "2026-10-06"}
          ]
        }
      },
      "className": "remise-tp1"
    },
    {
      type: "doc",
      id: "cours/rencontre7",
      customProps: {
        calendrier: {
          "Joris": [
            {"1050": "2026-10-20"},
            {"1060": "2026-10-20"},
            {"1070": "2026-10-09"},
            {"1080": "2026-10-09"}
          ],
          "Kevin": [
            {"1090": "2026-10-08"},
            {"1100": "2026-10-08"},
            {"1110": "2026-10-19"},
            {"1120": "2026-10-19"},
            {"1130": "2026-10-09"}
          ],
          "Mathieu": [
            {"1010": "2026-10-07"},
            {"1020": "2026-10-07"},
            {"1030": "2026-10-19"},
            {"1040": "2026-10-19"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre8",
      customProps: {
        calendrier: {
          "Joris": [
            {"1050": "2026-10-27"},
            {"1060": "2026-10-27"},
            {"1070": "2026-10-23"},
            {"1080": "2026-10-23"}
          ],
          "Kevin": [
            {"1090": "2026-10-22"},
            {"1100": "2026-10-22"},
            {"1110": "2026-10-26"},
            {"1120": "2026-10-26"},
            {"1130": "2026-10-23"}
          ],
          "Mathieu": [
            {"1010": "2026-10-21"},
            {"1020": "2026-10-21"},
            {"1030": "2026-10-26"},
            {"1040": "2026-10-26"}
          ]
        }
      },
      "className": "examen"
    },
    {
      type: "doc",
      id: "cours/rencontre9",
      customProps: {
        calendrier: {
          "Joris": [
            {"1050": "2026-11-03"},
            {"1060": "2026-11-03"},
            {"1070": "2026-10-30"},
            {"1080": "2026-10-30"}
          ],
          "Kevin": [
            {"1090": "2026-10-29"},
            {"1100": "2026-10-29"},
            {"1110": "2026-11-02"},
            {"1120": "2026-11-02"},
            {"1130": "2026-10-30"}
          ],
          "Mathieu": [
            {"1010": "2026-10-28"},
            {"1020": "2026-10-28"},
            {"1030": "2026-11-02"},
            {"1040": "2026-11-02"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre10",
      customProps: {
        avancements: [{ nom: "🛠️ TP2", cible: 0.33 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        calendrier: {
          "Joris": [
            {"1050": "2026-11-10"},
            {"1060": "2026-11-10"},
            {"1070": "2026-11-06"},
            {"1080": "2026-11-06"}
          ],
          "Kevin": [
            {"1090": "2026-11-05"},
            {"1100": "2026-11-05"},
            {"1110": "2026-11-09"},
            {"1120": "2026-11-09"},
            {"1130": "2026-11-13"}
          ],
          "Mathieu": [
            {"1010": "2026-11-04"},
            {"1020": "2026-11-04"},
            {"1030": "2026-11-09"},
            {"1040": "2026-11-09"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre11",
      customProps: {
        avancements: [{ nom: "🛠️ TP2", cible: 0.66 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        calendrier: {
          "Joris": [
            {"1050": "2026-11-17"},
            {"1060": "2026-11-17"},
            {"1070": "2026-11-13"},
            {"1080": "2026-11-13"}
          ],
          "Kevin": [
            {"1090": "2026-11-12"},
            {"1100": "2026-11-12"},
            {"1110": "2026-11-16"},
            {"1120": "2026-11-16"},
            {"1130": "2026-11-20"}
          ],
          "Mathieu": [
            {"1010": "2026-11-18"},
            {"1020": "2026-11-18"},
            {"1030": "2026-11-16"},
            {"1040": "2026-11-16"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre12",
      customProps: {
        avancements: [{ nom: "🛠️ TP2", cible: 1 }, { nom: "🛠️ TP3", cible: 0.25 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        tpEnClasse: true, // Cours consacré au TP en classe : tuile verte sur l'accueil
        calendrier: {
          "Joris": [
            {"1050": "2026-11-24"},
            {"1060": "2026-11-24"},
            {"1070": "2026-11-20"},
            {"1080": "2026-11-20"}
          ],
          "Kevin": [
            {"1090": "2026-11-19"},
            {"1100": "2026-11-19"},
            {"1110": "2026-11-23"},
            {"1120": "2026-11-23"},
            {"1130": "2026-12-02"}
          ],
          "Mathieu": [
            {"1010": "2026-11-25"},
            {"1020": "2026-11-25"},
            {"1030": "2026-11-23"},
            {"1040": "2026-11-23"}
          ]
        }
      },
      "className": "remise-tp2"
    },
    {
      type: "doc",
      id: "cours/rencontre13",
      customProps: {
        avancements: [{ nom: "🛠️ TP3", cible: 0.5 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        calendrier: {
          "Joris": [
            {"1050": "2026-12-01"},
            {"1060": "2026-12-01"},
            {"1070": "2026-11-27"},
            {"1080": "2026-11-27"}
          ],
          "Kevin": [
            {"1090": "2026-11-26"},
            {"1100": "2026-11-26"},
            {"1110": "2026-11-30"},
            {"1120": "2026-11-30"},
            {"1130": "2026-11-27"}
          ],
          "Mathieu": [
            {"1010": "2026-12-02"},
            {"1020": "2026-12-02"},
            {"1030": "2026-11-30"},
            {"1040": "2026-11-30"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre14",
      customProps: {
        avancements: [{ nom: "🛠️ TP3", cible: 0.75 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        calendrier: {
          "Joris": [
            {"1050": "2026-12-08"},
            {"1060": "2026-12-08"},
            {"1070": "2026-12-04"},
            {"1080": "2026-12-04"}
          ],
          "Kevin": [
            {"1090": "2026-12-03"},
            {"1100": "2026-12-03"},
            {"1110": "2026-12-07"},
            {"1120": "2026-12-07"},
            {"1130": "2026-12-04"}
          ],
          "Mathieu": [
            {"1010": "2026-12-09"},
            {"1020": "2026-12-09"},
            {"1030": "2026-12-07"},
            {"1040": "2026-12-07"}
          ]
        }
      },
      "className": "examen"
    },
    {
      type: "doc",
      id: "cours/rencontre15",
      customProps: {
        avancements: [{ nom: "🛠️ TP3", cible: 1 }], // Barres de la tuile de l'accueil : progression visée de chaque TP (0 à 1)
        tpEnClasse: true, // Cours consacré au TP en classe : tuile verte sur l'accueil
        calendrier: {
          "Joris": [
            {"1050": "2026-12-22"},
            {"1060": "2026-12-22"},
            {"1070": "2026-12-11"},
            {"1080": "2026-12-11"}
          ],
          "Kevin": [
            {"1090": "2026-12-17"},
            {"1100": "2026-12-17"},
            {"1110": "2026-12-14"},
            {"1120": "2026-12-14"},
            {"1130": "2026-12-11"}
          ],
          "Mathieu": [
            {"1010": "2026-12-23"},
            {"1020": "2026-12-23"},
            {"1030": "2026-12-14"},
            {"1040": "2026-12-14"}
          ]
        }
      },
      "className": "remise-tp3"
    }
  ],
  "tp": [
    {
      type: "autogenerated",
      "dirName": "02-tp"
    }
  ],
  "recettes": [
    {
      type: "autogenerated",
      "dirName": "03-recettes"
    }
  ],
  "aidememoire": [
    {
      type: "autogenerated",
      "dirName": "04-aidememoire"
    }
  ]
};

module.exports = sidebars;
