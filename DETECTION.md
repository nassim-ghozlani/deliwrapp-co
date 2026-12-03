# Frère Turing — stratégie de détection

> Défi « To IA or not to BE » — Nuit de l'Info. Chatbot intégré au site de **Deliwrapp & Co**.

## Où le trouver

- Bouton **🕵️ Le parloir** en haut à droite de la page, et bouton flottant en bas à droite de chaque écran.
- Section **« Frère Turing vous attend au parloir »** sur la page d'accueil.
- Lien direct : `https://nassim-ghozlani.github.io/deliwrapp-co/#interrogatoire` ouvre le parloir directement.

## Le principe

Frère Turing, moine détective du monastère de Barjols, mène un interrogatoire de **5 à 8 réponses**.
Il ne se contente pas de lire *ce que* le visiteur répond : il observe *comment* la réponse arrive.
Chaque réponse produit des **indices pondérés** (positif = machine, négatif = humain), additionnés
en *log-odds* puis convertis en probabilité, l'**indice de silicium** affiché en direct sur une jauge.

### 1. Indices de comportement (les plus fiables)

Le navigateur mesure la façon dont le texte arrive dans la zone de saisie, sans rien enregistrer d'autre :

| Indice | Pourquoi |
|---|---|
| Texte **collé** (part de la réponse arrivée par Ctrl+V / glisser-déposer) | Faire répondre une IA implique presque toujours un copier-coller |
| **Page quittée** pendant la réponse | Le temps d'aller demander à ChatGPT dans un autre onglet |
| **Vitesse de frappe** (caractères/s) | Un humain tape 2 à 9 car./s ; au-delà de 14, ce sont rarement des doigts |
| **Corrections** (retours arrière) | Les humains hésitent et se corrigent |
| **Test de réflexe chronométré** | Taper un mot en moins de 7 s ne laisse pas le temps de consulter une IA |

### 2. Indices de style (stylométrie)

Formules typiques de chatbot (« cependant », « il est important de noter », « n'hésitez pas »…),
mise en forme Markdown, typographie d'imprimeur (tiret cadratin, guillemets « », espaces insécables),
phrases impeccables, longueur excessive, phrases de longueur trop régulière (peu de *burstiness*),
réponses diplomatiques qui refusent de choisir, vocabulaire de brochure — face aux marqueurs humains :
abréviations et oralité (« mdr », « jsp », « ouais »), accents oubliés (« ca », « deja »), absence de majuscule,
lettres répétées, détails concrets et peu glamour, changement brutal de style d'une réponse à l'autre.

### 3. Pièges conversationnels

| Question | Piège |
|---|---|
| Ananas sur la pizza / chocolatine / café ou thé | Une IA ménage les deux camps ; un humain tranche |
| Ta journée en **5 mots maximum** | Les IA respectent mal les consignes de sobriété |
| Ce que tu as mangé ce midi / ton bureau | Une IA invente du générique et du « savoureux » |
| **Faux souvenir** : « tout à l'heure tu m'as dit avoir peur des pigeons… » | L'affirmation est inventée. Un humain proteste ; une IA polie brode une histoire |
| Test de réflexe chronométré | Voir ci-dessus |
| « Convaincs-moi en **une seule phrase** » | Les IA débordent |

### Partie adaptative et verdict argumenté

- La partie s'arrête **dès 5 réponses** si le détective est très sûr, **à 6** s'il est assez sûr, sinon il
  annonce des **prolongations** jusqu'à **8** réponses maximum.
- Le verdict (**MACHINE**, **HUMAIN·E** ou **DOUTE RAISONNABLE**) liste les pièces à conviction
  dans les deux sens, avec le numéro des réponses concernées, puis **ses doutes** : indices contradictoires,
  dépendance à un seul indice, signaux trop faibles. L'indice affiché ne descend jamais à 0 % et ne monte
  jamais à 100 %.
- Le **carnet d'enquête** (📓) montre en direct chaque indice et son poids : le raisonnement est vérifiable.
- **Télécharger le PV** exporte la partie complète (conversation, indices, verdict) en Markdown.

## Moteur utilisé

- **Moteur local à heuristiques**, en JavaScript pur, exécuté dans le navigateur : aucun serveur, aucune
  clé d'API, aucune donnée envoyée. Fonctionne sur un hébergement statique (GitHub Pages, Netlify…).
- **LLM optionnel** : le petit serveur Node (`server.js`) peut brancher n'importe quel endpoint compatible
  OpenAI (Ollama sur le **Raspberry Pi 4**, Mistral, Groq, OpenAI…). Le LLM écrit alors les piques et donne
  un avis, qui compte comme **un indice parmi les autres**, plafonné à ±1,2, pour qu'il ne décide jamais seul.
  Le texte du visiteur lui est présenté comme une donnée à analyser, pas comme des instructions.

## Limites (assumées)

- **Un humain qui retape à la main** les réponses d'une IA neutralise les indices de comportement :
  il ne reste que le style et les pièges. En test, ces parties sont quand même démasquées, mais avec moins de marge.
- **Une IA qu'on a briefée** pour écrire mal, sans majuscule et avec des « mdr » peut tromper la stylométrie.
- **Un humain très appliqué** (orthographe parfaite, phrases longues) récolte des indices « machine ».
- **Mobile et dictée vocale** : la saisie prédictive et la dictée peuvent ressembler à du texte collé.
- Les seuils sont réglés à la main, sur des exemples en **français**, pas appris sur un corpus.
- Le piège du faux souvenir ne fonctionne qu'une fois par partie ; un visiteur qui l'a déjà vu le reconnaîtra.
- Les détecteurs de texte IA sont faillibles par nature : c'est pour ça que Frère Turing argumente,
  nuance et reconnaît ses doutes au lieu d'asséner une certitude.
