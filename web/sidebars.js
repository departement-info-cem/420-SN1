// @ts-check

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  docs: [
    {
      type: "doc",
      id: "cours/rencontre1", // Doit matcher le nom du document qui est dans docs/01-cours/. Les chiffres au début (ex : 01-) sont ignorés.
      customProps: { // Attention, il faut recompiler à chaque modification dans sidebar.js pour que les modifications s'appliquent.
        calendrier: {
          "David": [
            {"1090": "2027-01-27"},
            {"1100": "2027-01-27"},
            {"1110": "2027-01-28"},
            {"1120": "2027-01-28"}
          ],
          "Kevin": [
            {"1010": "2027-01-25"},
            {"1020": "2027-01-25"},
            {"1030": "2027-01-26"},
            {"1040": "2027-01-26"}
          ],
          "Mathieu": [
            {"1050": "2027-01-25"},
            {"1060": "2027-01-25"},
            {"1070": "2027-01-26"},
            {"1080": "2027-01-27"}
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
          "David": [
            {"1090": "2027-02-03"},
            {"1100": "2027-02-03"},
            {"1110": "2027-02-04"},
            {"1120": "2027-02-04"}
          ],
          "Kevin": [
            {"1010": "2027-02-01"},
            {"1020": "2027-02-01"},
            {"1030": "2027-02-02"},
            {"1040": "2027-02-02"}
          ],
          "Mathieu": [
            {"1050": "2027-02-01"},
            {"1060": "2027-02-01"},
            {"1070": "2027-02-02"},
            {"1080": "2027-02-03"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre3",
      customProps: {
        calendrier: {
          "David": [
            {"1090": "2027-02-10"},
            {"1100": "2027-02-10"},
            {"1110": "2027-02-11"},
            {"1120": "2027-02-11"}
          ],
          "Kevin": [
            {"1010": "2027-02-08"},
            {"1020": "2027-02-08"},
            {"1030": "2027-02-09"},
            {"1040": "2027-02-09"}
          ],
          "Mathieu": [
            {"1050": "2027-02-08"},
            {"1060": "2027-02-08"},
            {"1070": "2027-02-09"},
            {"1080": "2027-02-10"}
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
          "David": [
            {"1090": "2027-02-17"},
            {"1100": "2027-02-17"},
            {"1110": "2027-02-18"},
            {"1120": "2027-02-18"}
          ],
          "Kevin": [
            {"1010": "2027-02-15"},
            {"1020": "2027-02-15"},
            {"1030": "2027-02-16"},
            {"1040": "2027-02-16"}
          ],
          "Mathieu": [
            {"1050": "2027-02-15"},
            {"1060": "2027-02-15"},
            {"1070": "2027-02-16"},
            {"1080": "2027-02-17"}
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
          "David": [
            {"1090": "2027-02-24"},
            {"1100": "2027-02-24"},
            {"1110": "2027-02-25"},
            {"1120": "2027-02-25"}
          ],
          "Kevin": [
            {"1010": "2027-02-22"},
            {"1020": "2027-02-22"},
            {"1030": "2027-02-23"},
            {"1040": "2027-02-23"}
          ],
          "Mathieu": [
            {"1050": "2027-02-22"},
            {"1060": "2027-02-22"},
            {"1070": "2027-02-23"},
            {"1080": "2027-02-24"}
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
          "David": [
            {"1090": "2027-03-03"},
            {"1100": "2027-03-03"},
            {"1110": "2027-03-04"},
            {"1120": "2027-03-04"}
          ],
          "Kevin": [
            {"1010": "2027-03-01"},
            {"1020": "2027-03-01"},
            {"1030": "2027-03-02"},
            {"1040": "2027-03-02"}
          ],
          "Mathieu": [
            {"1050": "2027-03-01"},
            {"1060": "2027-03-01"},
            {"1070": "2027-03-02"},
            {"1080": "2027-03-03"}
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
          "David": [
            {"1090": "2027-03-10"},
            {"1100": "2027-03-10"},
            {"1110": "2027-03-11"},
            {"1120": "2027-03-11"}
          ],
          "Kevin": [
            {"1010": "2027-03-08"},
            {"1020": "2027-03-08"},
            {"1030": "2027-03-09"},
            {"1040": "2027-03-09"}
          ],
          "Mathieu": [
            {"1050": "2027-03-08"},
            {"1060": "2027-03-08"},
            {"1070": "2027-03-09"},
            {"1080": "2027-03-10"}
          ]
        }
      }
    },
    {
      type: "doc",
      id: "cours/rencontre8",
      customProps: {
        calendrier: {
          "David": [
            {"1090": "2027-03-24"},
            {"1100": "2027-03-24"},
            {"1110": "2027-03-25"},
            {"1120": "2027-03-25"}
          ],
          "Kevin": [
            {"1010": "2027-03-22"},
            {"1020": "2027-03-22"},
            {"1030": "2027-03-23"},
            {"1040": "2027-03-23"}
          ],
          "Mathieu": [
            {"1050": "2027-03-22"},
            {"1060": "2027-03-22"},
            {"1070": "2027-03-23"},
            {"1080": "2027-03-24"}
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
          "David": [
            {"1090": "2027-03-31"},
            {"1100": "2027-03-31"},
            {"1110": "2027-04-01"},
            {"1120": "2027-04-01"}
          ],
          "Kevin": [
            {"1010": "2027-04-05"},
            {"1020": "2027-04-05"},
            {"1030": "2027-04-06"},
            {"1040": "2027-04-06"}
          ],
          "Mathieu": [
            {"1050": "2027-04-05"},
            {"1060": "2027-04-05"},
            {"1070": "2027-04-06"},
            {"1080": "2027-03-31"}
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
          "David": [
            {"1090": "2027-04-14"},
            {"1100": "2027-04-14"},
            {"1110": "2027-04-08"},
            {"1120": "2027-04-08"}
          ],
          "Kevin": [
            {"1010": "2027-04-12"},
            {"1020": "2027-04-12"},
            {"1030": "2027-04-13"},
            {"1040": "2027-04-13"}
          ],
          "Mathieu": [
            {"1050": "2027-04-12"},
            {"1060": "2027-04-12"},
            {"1070": "2027-04-13"},
            {"1080": "2027-04-14"}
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
          "David": [
            {"1090": "2027-04-23"},
            {"1100": "2027-04-23"},
            {"1110": "2027-04-22"},
            {"1120": "2027-04-22"}
          ],
          "Kevin": [
            {"1010": "2027-04-19"},
            {"1020": "2027-04-19"},
            {"1030": "2027-04-20"},
            {"1040": "2027-04-20"}
          ],
          "Mathieu": [
            {"1050": "2027-04-19"},
            {"1060": "2027-04-19"},
            {"1070": "2027-04-20"},
            {"1080": "2027-04-23"}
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
          "David": [
            {"1090": "2027-04-28"},
            {"1100": "2027-04-28"},
            {"1110": "2027-04-29"},
            {"1120": "2027-04-29"}
          ],
          "Kevin": [
            {"1010": "2027-04-26"},
            {"1020": "2027-04-26"},
            {"1030": "2027-04-27"},
            {"1040": "2027-04-27"}
          ],
          "Mathieu": [
            {"1050": "2027-04-26"},
            {"1060": "2027-04-26"},
            {"1070": "2027-04-27"},
            {"1080": "2027-04-28"}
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
          "David": [
            {"1090": "2027-05-05"},
            {"1100": "2027-05-05"},
            {"1110": "2027-05-06"},
            {"1120": "2027-05-06"}
          ],
          "Kevin": [
            {"1010": "2027-05-03"},
            {"1020": "2027-05-03"},
            {"1030": "2027-05-04"},
            {"1040": "2027-05-04"}
          ],
          "Mathieu": [
            {"1050": "2027-05-03"},
            {"1060": "2027-05-03"},
            {"1070": "2027-05-04"},
            {"1080": "2027-05-05"}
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
          "David": [
            {"1090": "2027-05-10"},
            {"1100": "2027-05-10"},
            {"1110": "2027-05-13"},
            {"1120": "2027-05-13"}
          ],
          "Kevin": [
            {"1010": "2027-05-17"},
            {"1020": "2027-05-17"},
            {"1030": "2027-05-11"},
            {"1040": "2027-05-11"}
          ],
          "Mathieu": [
            {"1050": "2027-05-17"},
            {"1060": "2027-05-17"},
            {"1070": "2027-05-11"},
            {"1080": "2027-05-10"}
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
          "David": [
            {"1090": "2027-05-26"},
            {"1100": "2027-05-26"},
            {"1110": "2027-05-20"},
            {"1120": "2027-05-20"}
          ],
          "Kevin": [
            {"1010": "2027-05-31"},
            {"1020": "2027-05-31"},
            {"1030": "2027-05-25"},
            {"1040": "2027-05-25"}
          ],
          "Mathieu": [
            {"1050": "2027-05-31"},
            {"1060": "2027-05-31"},
            {"1070": "2027-05-25"},
            {"1080": "2027-05-26"}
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
