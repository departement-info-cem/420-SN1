// @ts-check
// Note: type annotations allow type checking and IDEs autocompletion
import { themes } from "prism-react-renderer";
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import aideMemoireRemark from './plugins/aide-memoire/remark.js';
import exercicesRemark from './plugins/exercices/remark.js';

const siteConfig = require("./config");

const lightCodeTheme = themes.vsLight;
const darkCodeTheme = themes.vsDark;

/** @type {import('@docusaurus/types').Config} */
const config = {
    title: siteConfig.nom,
    tagline: siteConfig.description,
    url: "https://info.cegepmontpetit.ca/",
    baseUrl: siteConfig.baseUrl,
    onBrokenLinks: "throw",
    favicon: "img/favicon.ico",

    organizationName: "departement-info-cem",
    projectName: siteConfig.nomUrl,
    deploymentBranch: "gh-pages",
    trailingSlash: false,

    headTags: [
        {
            // Consignes de l'accueil repliées aux visites suivantes (src/components/ConsignesAccueil) :
            // l'attribut est posé avant l'affichage pour éviter qu'elles apparaissent puis disparaissent.
            tagName: "script",
            attributes: {},
            innerHTML:
                "try{var c=localStorage.getItem('sn1-accueil-consignes');" +
                "if(c==='vues'||c==='repliees')document.documentElement.setAttribute('data-consignes-repliees','')}catch(e){}",
        },
    ],

    customFields: {
        // Version hors-ligne (examens) : pas d'exécution de code dans le navigateur (src/theme/CodeBlock).
        horsLigne: process.env.OFFLINE === "1",
    },

    i18n: {
        defaultLocale: "fr",
        locales: ["fr"],
    },

    markdown: {
        mermaid: true,
        hooks: {
            onBrokenMarkdownLinks: "warn",
        },
    },

    themes: [
        "@docusaurus/theme-mermaid",
        [
            require.resolve("@easyops-cn/docusaurus-search-local"),
            {
                hashed: true,
                language: ["fr"],
                indexDocs: true,
                indexBlog: false,
                indexPages: false,
                docsRouteBasePath: "/",
                highlightSearchTermsOnTargetPage: true,
                searchResultContextMaxLength: 50,
                searchResultLimits: 8,
                ignoreFiles: [/revision-tp2/, /autres-recettes/], // non indexées : révision TP2 (enseignants), recettes hors cours (garder synchronisé avec scripts/enhance-tab-search.js)
            },
        ],
    ],

    presets: [
        [
            "classic",
            /** @type {import('@docusaurus/preset-classic').Options} */
            ({
                docs: {
                    sidebarPath: require.resolve("./sidebars.js"),
                    routeBasePath: "/",
                    // editUrl: `https://github.com/departement-info-cem/${siteConfig.nomUrl}/tree/main/web`,
                    // Identifiants des blocs épinglables dans l'aide-mémoire (plugins/aide-memoire)
                    beforeDefaultRemarkPlugins: [aideMemoireRemark.avant, exercicesRemark.avant],
                    remarkPlugins: [remarkMath, aideMemoireRemark.apres, exercicesRemark.apres],
                    rehypePlugins: [rehypeKatex],
                    admonitions: {
                        keywords: ['note-nt', 'info-nt', 'tip-nt', 'warning-nt', 'danger-nt'],
                        extendDefaults: true,
                    },
                },
                theme: {
                    customCss: [require.resolve("./src/css/custom.css")],
                },
                blog: {
                    remarkPlugins: [remarkMath],
                    rehypePlugins: [rehypeKatex],
                    admonitions: {
                        keywords: ['note-nt', 'info-nt', 'tip-nt', 'warning-nt', 'danger-nt'],
                        extendDefaults: true,
                    },
                },
                pages: {
                    remarkPlugins: [remarkMath],
                    rehypePlugins: [rehypeKatex],
                    admonitions: {
                        keywords: ['note-nt', 'info-nt', 'tip-nt', 'warning-nt', 'danger-nt'],
                        extendDefaults: true,
                    },
                },
            }),
        ],
    ],

    stylesheets: [
        {
            href: 'https://cdn.jsdelivr.net/npm/katex@0.18.10/dist/katex.min.css',
            type: 'text/css',
        },
        {
            href: 'https://fonts.googleapis.com',
            rel: 'preconnect',
        },
        {
            href: 'https://fonts.gstatic.com',
            rel: 'preconnect',
            crossorigin: 'anonymous',
        },
        {
            href: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400..700;1,400..700&display=swap',
            rel: 'stylesheet',
        },
    ],

    plugins: [
        [
            require.resolve("./plugins/docs-metadata"),
            {
                docsDir: "docs/01-cours",
            },
        ],
        [
            // Catalogue des exercices (titre, notions visées) extrait des pages du cours
            require.resolve("./plugins/exercices"),
            {
                docsDir: "docs/01-cours",
            },
        ],
        [
            // Aide-mémoire personnalisé : fragments MDX des blocs épinglables (page /mon-aide-memoire)
            require.resolve("./plugins/aide-memoire"),
            {
                docsDir: "docs/01-cours",
                routeCours: "/cours",
            },
        ],
        [
            require.resolve("./plugins/quiz"),
            {
                // Par défaut, utilise le serveur de courtage public gratuit de PeerJS.
            },
        ],
    ],

    themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
        ({
            docs: {
                sidebar: {
                    hideable: true,
                },
            },
            colorMode: {
                defaultMode: 'dark',               // 🌙 site démarre en mode sombre
                respectPrefersColorScheme: false,  // ignore le mode du système
            },
            navbar: {
                // title: siteConfig.nom,
                title: "SN1 (Programmation)",
                logo: {
                    alt: "Logo CEM",
                    src: "img/logo.svg",
                },
                items: [
                    {
                        // Mène au prochain cours selon l'horaire du premier prof trouvé dans
                        // sidebars.js, sinon au premier cours de la sidebar
                        type: "custom-prochainCours",
                        position: "left",
                        sidebarId: "docs",
                        label: "Cours",
                    },
                    {
                        // Mène au TP dont le nom (ex : « TP1 - ... ») est contenu dans le className
                        // du prochain cours qui en mentionne un (ex : remise-tp1), sinon au premier TP
                        type: "custom-tpCourant",
                        position: "left",
                        sidebarId: "tp",
                        label: "Travaux Pratiques",
                    },
                    {
                        type: "docSidebar",
                        position: "left",
                        sidebarId: "recettes",
                        label: "Recettes",
                    },
                    {
                        // Mène à « Mon aide-mémoire » une fois connecté, sinon à la première page publique
                        // (src/components/AideMemoire/NavbarAideMemoire.tsx)
                        type: "custom-aideMemoire",
                        position: "left",
                        sidebarId: "aidememoire",
                        label: "Aide-mémoire",
                    },
                    {
                        // Liens vers les sites des autres cours, regroupés pour alléger la barre
                        type: "dropdown",
                        label: "Autres cours",
                        position: "right",
                        items: [
                            {
                                label: "4A3 (Projet scientifique de fin d'études)",
                                href: `https://info.cegepmontpetit.ca/360-4A3/`,
                            },
                            {
                                label: "4A4 (Intelligence artificielle)",
                                href: `https://info.cegepmontpetit.ca/420-4A4/`,
                            },
                        ],
                    },
                    {
                        // Placée explicitement : sinon Docusaurus la met toujours en dernier
                        type: "search",
                        position: "right",
                    },
                    {
                        // Bouton clair/sombre placé avant le compte (src/components/BoutonTheme).
                        // Celui que Docusaurus ajoute d'office est masqué sur ordinateur (src/css/custom.css).
                        type: "custom-theme",
                        position: "right",
                    },
                    {
                        // « Se connecter », ou l'avatar une fois connecté (src/components/Compte) : toujours en dernier
                        type: "custom-compte",
                        position: "right",
                    },
                ],
            },
            footer: {
                style: "dark",
                // links: [
                //     {
                //         title: "Sources",
                //         items: [
                //             {
                //                 label: "GitHub",
                //                 href: `https://github.com/departement-info-cem/${siteConfig.nomUrl}`,
                //             },
                //         ],
                //     },
                // ],
                copyright: `Copyright © ${new Date().getFullYear()}. ${
                    siteConfig.nom
                }. CÉGEP Édouard-Montpetit.`,
            },
            prism: {
                theme: lightCodeTheme,
                darkTheme: darkCodeTheme,
                additionalLanguages: ["csharp", "java", "dart", "powershell"],
            },
            metadata: [
                {
                    name: "description",
                    content: siteConfig.description,
                },
                {
                    name: "keywords",
                    content: `${siteConfig.nom}, ${siteConfig.description},
                        SN1, cem, 420, 420-SN1, programmation en sciences, cours programmation cégep, 
                        sciences de la nature, programmation, python, cégep, cegep,
                        cégep Édouard-Montpetit, cegep Edouard Montpetit, programmation scientifique, 
                        étudiants sciences de la nature, initiation à la programmation, python, algorithmes, 
                        informatique, cours informatique, sciences de la nature, apprendre la programmation`,
                },
                {
                    property: "og:title",
                    content: siteConfig.nom,
                },
                {
                    property: "og:description",
                    content: siteConfig.description,
                },
                {
                    property: "og:type",
                    content: "website",
                },
                {
                    property: "og:image",
                    content: "https://info.cegepmontpetit.ca/420-SN1/img/logo.svg"
                },
                {
                    property: "og:url",
                    content: "https://info.cegepmontpetit.ca/420-SN1/"
                }
            ],
        }),
};

module.exports = config;
