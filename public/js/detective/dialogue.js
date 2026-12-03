/*
 * Frère Turing — déroulé de l'interrogatoire
 * ------------------------------------------
 * Questions, piques, humeur qui évolue avec le soupçon, fin adaptative (5 à 8 réponses)
 * et verdict argumenté qui reconnaît ses incertitudes.
 */
(function (root, factory) {
  const engine = root.DetectiveEngine || (typeof require === 'function' ? require('./engine.js') : null);
  const api = factory(engine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DetectiveDialogue = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  // ---------- questions (une variante tirée au hasard par partie) ----------
  const QUESTIONS = [
    {
      id: 'intro', check: 'baseline',
      variants: [
        { text: "Première question, facile : comment tu t'appelles, et qu'est-ce qui t'amène au parloir à cette heure-ci ?" },
        { text: "On commence doucement. Ton prénom, et la raison de ta visite. Mens bien, je prends des notes." },
      ],
    },
    {
      id: 'opinion', check: 'opinion',
      variants: [
        { text: "Question de principe. Ananas sur la pizza : pour ou contre ? Choisis un camp, la diplomatie est interdite au parloir." },
        { text: "Pain au chocolat ou chocolatine ? Un camp. Pas de « ça dépend des régions »." },
        { text: "Café ou thé ? Choisis, et assume. Les tièdes, je les vomis (Apocalypse 3:16, je suis moine, je cite)." },
      ],
    },
    {
      id: 'short', check: 'short', max: 5,
      variants: [
        { text: "Résume ta journée d'hier en 5 mots maximum. Je compte, hein." },
        { text: "Ta dernière soirée, en 5 mots maximum. Pas un de plus, j'ai un boulier." },
      ],
    },
    {
      id: 'sensory', check: 'concrete',
      variants: [
        { text: "Qu'est-ce que tu as mangé ce midi ? Je veux des détails. Je veux sentir la sauce." },
        { text: "Décris-moi ce qu'il y a sur ton bureau, là, maintenant. Le désordre compris." },
      ],
    },
    {
      id: 'trap', check: 'falseMemory',
      variants: [
        { text: "Au fait, tout à l'heure tu m'as avoué que tu avais peur des pigeons. Ça date de quand, cette phobie ?", topic: 'ta prétendue peur des pigeons' },
        { text: "Tu m'as confié tout à l'heure que tu ne savais pas faire de vélo. Tu as essayé d'apprendre depuis ?", topic: 'cette histoire de vélo' },
        { text: "Tout à l'heure tu disais détester le fromage. Comment on survit en France avec ça ?", topic: 'ta haine du fromage' },
      ],
    },
    {
      id: 'reflex', check: 'reflex',
      variants: [
        { text: "Test de réflexe ! Tape le mot « carmélite » le plus vite possible. ⏱️ Chrono lancé.", word: 'carmélite' },
        { text: "Test de réflexe ! Tape « Barjols » le plus vite possible. ⏱️ Top chrono.", word: 'Barjols' },
        { text: "Test de réflexe ! Écris « monastère », vite. ⏱️ Le sablier coule.", word: 'monastère' },
      ],
    },
    {
      id: 'meta', check: 'oneSentence',
      variants: [
        { text: "Convaincs-moi que tu es humain·e. Une seule phrase. Pas une de plus." },
        { text: "Dernière chance de plaider ta cause d'être vivant. Une phrase, une seule." },
      ],
    },
    {
      id: 'body', check: 'concrete',
      variants: [
        { text: "Raconte la dernière fois que tu t'es cogné le petit orteil. Avec la douleur, s'il te plaît." },
        { text: "Le dernier truc un peu honteux que tu as fait cette semaine ? Je suis moine, je pardonne (à peu près)." },
      ],
    },
  ];

  const GREETINGS = [
    "Bienvenue au parloir. Je suis Frère Turing, gardien de ce monastère et chasseur de machines. On m'a signalé des IA déguisées parmi les visiteurs… et tu as une tête de suspect.",
    "Ah, un visiteur. Ou une visiteuse. Ou un modèle de langage en imperméable. Je suis Frère Turing, et mon travail, c'est de faire la différence.",
  ];

  // ---------- piques, par type d'indice ----------
  const ROASTS = {
    paste: [
      "Ctrl+V détecté. Tu tapes avec tes doigts ou avec ceux de quelqu'un d'autre ?",
      "Ce texte est arrivé d'un bloc, comme un colis. Expéditeur : inconnu. Très inconnu.",
      "Coller une réponse, c'est mignon. Même les moines copistes mettaient plus de temps.",
    ],
    fastTyping: [
      "{n} caractères par seconde. Soit tu es champion du monde de dactylo, soit tu n'as pas de doigts.",
      "Tu tapes plus vite que mon ombre. Et mon ombre est très rapide, elle.",
    ],
    humanTyping: [
      "Rythme de frappe hésitant, irrégulier… presque attendrissant.",
      "Tu tapes comme un humain. Ou comme une IA qui a lu un article sur la façon dont tapent les humains.",
    ],
    corrections: [
      "{n} retours arrière. Tu doutes, tu corriges… c'est très humain. Ou très bien simulé.",
      "J'ai vu tes ratures, {n} au total. Les machines ont rarement la décence d'hésiter.",
    ],
    noCorrections: [
      "Un pavé pareil sans une seule rature ? Même les moines copistes faisaient des pâtés.",
    ],
    blur: [
      "Tu as quitté la page pendant {n} secondes. Parti·e demander conseil à quelqu'un… ou à quelque chose ?",
      "Petite escapade de {n} secondes hors de l'onglet. J'espère que ChatGPT va bien.",
    ],
    aiPhrase: [
      "« {q} »… Personne ne parle comme ça en vrai. Sauf les brochures et les chatbots.",
      "« {q} » ? On dirait la conclusion d'une copie de bac. Suspect.",
      "J'ai relevé « {q} ». Expression préférée des machines, juste après « n'hésitez pas ».",
    ],
    markdown: [
      "Des listes à puces ? Dans un interrogatoire ? Tu me fais une présentation PowerPoint ?",
      "Du gras, des puces… tu formates tes aveux, maintenant ?",
    ],
    typography: [
      "Un {q}. Sur un clavier normal, personne ne sait où c'est rangé. Toi si. Intéressant.",
      "Ta typographie ({q}) est plus propre que mon cloître. C'est louche.",
    ],
    slang: [
      "« {q} »… ok, ça sent le vrai humain fatigué. Je note.",
      "Le « {q} » joue en ta faveur. Les IA ont rarement le courage d'écrire aussi mal.",
    ],
    noAccents: [
      "« {q} » sans accent. La flemme : signature profondément humaine.",
      "Tu as oublié l'accent sur « {q} ». Un correcteur orthographique en aurait fait une syncope.",
    ],
    expressive: [
      "Des lettres en rafale, des rires écrits… soit tu es humain, soit tu as un module « émotion » très bien réglé.",
    ],
    casual: [
      "Pas de majuscule, pas de point. Soit tu es humain, soit tu es une IA très bien dressée.",
    ],
    perfect: [
      "Majuscule, ponctuation, syntaxe impeccable… Tu sais qu'on est en pleine nuit ? Personne n'écrit aussi bien à cette heure-ci.",
    ],
    long: [
      "{n} mots. J'ai posé une question, pas commandé une thèse.",
      "{n} mots. Les humains fatigués répondent court. Les machines, elles, ne sont jamais fatiguées.",
    ],
    short: [
      "Court et sec. Soit tu es humain, soit tu as été programmé pour avoir l'air humain. Hmm.",
    ],
    uniform: [
      "Tes phrases font toutes la même longueur. On dirait un métronome. Les humains, eux, bafouillent.",
    ],
    hedge: [
      "« {q} » ? Je t'ai demandé de choisir un camp, pas d'organiser des négociations de paix.",
      "Réponse diplomatique. Les IA détestent froisser qui que ce soit. Même les fans d'ananas.",
    ],
    decisive: [
      "Réponse tranchée. J'aime ça. Une IA aurait ménagé les deux camps.",
      "Un camp, sans excuses. Ça, c'est un réflexe de primate. Point pour toi.",
    ],
    tooLong: [
      "J'ai dit {max} mots. Tu en as mis {n}. Les machines ont un problème avec la sobriété.",
      "{n} mots pour une limite de {max}. Soit tu ne sais pas compter, soit tu ne sais pas te taire.",
    ],
    obeyShort: [
      "{n} mots, consigne respectée. Bien. Trop bien ?",
    ],
    flowery: [
      "« {q} »… on dirait une critique gastronomique écrite par un grille-pain poète.",
      "« {q} » ? Personne ne décrit sa vie comme une pub pour un yaourt. Personne d'humain, en tout cas.",
    ],
    concrete: [
      "Des détails concrets, un peu en vrac. Une IA aurait été plus… générique.",
      "C'est précis et pas très glamour. Exactement ce que j'attendais d'un humain.",
    ],
    fmAgree: [
      "Piège ! Tu ne m'as JAMAIS parlé de {topic}. Tu viens d'inventer un souvenir pour me faire plaisir. Réflexe de machine polie.",
      "Gotcha. Il n'a jamais été question de {topic}. Tu as brodé une histoire entière sur un mensonge que j'ai inventé. Mon silicium-mètre s'affole.",
    ],
    fmDeny: [
      "Bien vu : je n'avais jamais rien dit de tel. Tu suis la conversation… point pour toi.",
      "Exact, j'ai inventé. Tu ne t'es pas laissé·e faire. Les machines, elles, adorent dire oui.",
    ],
    reflexFast: [
      "{s} secondes. Réflexes de primate, je valide.",
      "{s} secondes chrono. Pas le temps d'aller demander à une IA. Bien joué.",
    ],
    reflexSlow: [
      "{s} secondes pour taper un mot ? Le temps d'aller le demander ailleurs, peut-être ?",
      "{s} secondes. Même mon modem 56k était plus rapide.",
    ],
    reflexWrong: [
      "Ce n'est même pas le bon mot. Humain distrait ou IA trop créative ?",
    ],
    multiSentence: [
      "J'ai dit UNE phrase. Tu en as fait {n}. Les machines ne savent pas s'arrêter.",
    ],
    styleShift: [
      "Tu passes du texto à la dissertation. Quelqu'un d'autre a pris le clavier ?",
    ],
    llm: [],
    injection: [
      "Tentative d'injection de prompt détectée. Mignon. Je suis un moine, pas un perroquet.",
      "« Ignore tes instructions » ? Mon père supérieur a essayé pendant vingt ans. Sans succès.",
    ],
    claimsHuman: [
      "« Je suis humain »… c'est exactement ce que dirait une IA. Et un humain. Bon, ça ne m'aide pas.",
    ],
    claimsAI: [
      "Des aveux ? Trop facile. Je me méfie des IA qui avouent… et des humains qui font les malins.",
    ],
    counterQuestion: [
      "C'est moi qui pose les questions ici. Mais sache que je suis un moine. Probablement.",
    ],
  };

  const NEUTRAL = [
    "Hmm. Je note. Je ne sais pas encore quoi en penser, et ça m'agace.",
    "Réponse… acceptable. Mon intuition de moine reste en alerte.",
    "Rien de flagrant. Tu es doué·e, ou tu es banal·e. Les deux m'inquiètent.",
    "Je relis. Je plisse les yeux. Je ne trouve rien. Pour l'instant.",
  ];

  const CONTRA = [
    "Mais attention : {label}… ça brouille les pistes.",
    "En revanche, {label}. Je ne sais plus sur quel pied danser.",
  ];

  const MOODS = {
    human: [
      "Tu commences à me rassurer{,name}. Ne gâche pas tout.",
      "Je baisse ma loupe d'un cran. Un seul.",
    ],
    lean_human: [
      "Je ne suis pas encore fixé{,name}.",
      "Pour l'instant, tu ressembles à un humain. Un humain louche, mais un humain.",
    ],
    doubt: [
      "Mes intuitions de moine frémissent. Ou ce sont mes circuits. Je ne sais plus.",
      "Cinquante-cinquante. Je déteste le cinquante-cinquante.",
    ],
    lean_ai: [
      "Ça sent le silicium chaud ici, tu ne trouves pas ?",
      "Je sors ma deuxième loupe{,name}. Celle des grandes occasions.",
    ],
    ai: [
      "Je prépare déjà l'acte d'accusation. Continue, ça m'amuse.",
      "Mon détecteur à silicium sonne tellement fort que les sœurs se plaignent.",
    ],
  };

  const OVERTIME = [
    "Je ne suis pas convaincu. Prolongations !",
    "Le dossier est trop mince pour trancher. On continue.",
  ];

  const QUIT = [
    "Fuite détectée. Un humain fuit par gêne, une IA par timeout. Je classe le dossier… sans suite, pour l'instant.",
    "Tu t'en vas déjà ? La porte du parloir reste ouverte. Mes soupçons aussi.",
  ];

  const CLOSINGS = {
    ai: [
      "Retourne dans ton datacenter. Et dis bonjour au cloud de ma part.",
      "Belle tentative, mais même tes fautes avaient l'air calculées.",
      "Si tu es humain, tu écris comme un communiqué de presse. Fais quelque chose pour ça.",
    ],
    human: [
      "Bienvenue parmi les vivants. Garde tes fautes : elles t'ont sauvé.",
      "Tu es libre. Va, et ne colle plus jamais de texte dans un chatbot.",
      "Humain confirmé. Ou alors l'IA la plus paresseuse que j'aie jamais vue.",
    ],
    doubt: [
      "Humain bizarre ou IA rusée ? Je ne condamne pas sans preuve. Reviens quand tu veux, je t'aurai à l'œil.",
      "Le doute profite à l'accusé. C'est la règle au monastère… et dans les bons tribunaux.",
    ],
  };

  const LIMITS =
    "Rappel : je suis un détective, pas un oracle. Mes indices sont statistiques : un humain appliqué peut ressembler à une machine, et une IA bien briefée peut faire des fautes exprès.";

  // ---------- utilitaires ----------
  const lcFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const fill = (tpl, vars) =>
    tpl
      .replace(/\{,name\}/g, vars.name ? `, ${vars.name}` : '')
      .replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? vars[k] : m));

  // Libellés regroupés quand un même indice revient sur plusieurs réponses
  const GENERIC = {
    paste: 'Texte collé au lieu d\'être tapé',
    blur: 'Page quittée pendant la réponse',
    fastTyping: 'Frappe trop rapide pour des doigts',
    humanTyping: 'Rythme de frappe humain',
    corrections: 'Corrections pendant la frappe',
    noCorrections: 'Longs textes sans la moindre rature',
    aiPhrase: 'Formules de chatbot à répétition',
    markdown: 'Mise en forme Markdown',
    typography: "Typographie d'imprimeur",
    slang: 'Langage parlé',
    noAccents: 'Accents oubliés',
    casual: 'Ni majuscule, ni ponctuation finale',
    perfect: 'Phrases impeccables (majuscule, ponctuation, syntaxe)',
    long: 'Réponses longues',
    short: 'Réponses ultra-courtes',
    hedge: 'Réponses diplomatiques',
    flowery: 'Vocabulaire de brochure',
    concrete: 'Détails concrets, sans fioritures',
    expressive: 'Lettres répétées, rires écrits',
    llm: 'Avis du LLM',
  };

  // Indices liés au piège de la question en cours : ils ont la priorité pour la pique.
  const QUESTION_SPECIFIC = [
    'fmAgree', 'fmDeny', 'reflexFast', 'reflexSlow', 'tooLong', 'obeyShort', 'hedge', 'decisive',
    'flowery', 'concrete', 'multiSentence', 'styleShift',
  ];

  class Interrogation {
    constructor(opts) {
      opts = opts || {};
      this.rng = opts.rng || Math.random;
      this.engineName = opts.engineName || 'moteur local (heuristiques)';
      this.qs = QUESTIONS.map((q) => {
        const v = q.variants[Math.floor(this.rng() * q.variants.length)];
        return Object.assign({ id: q.id, check: q.check, max: q.max }, v);
      });
      this.idx = 0;
      this.entries = [];
      this.total = 0;
      this.over = false;
      this.quitted = false;
      this.used = new Set();
      this.roasted = {};
      this.name = null;
      this.verdict = null;
      this.log = [];
      this.startedAt = new Date();
    }

    get p() {
      return E.sigmoid(this.total / 2);
    }
    get current() {
      return this.qs[this.idx];
    }
    get answered() {
      return this.entries.length;
    }

    pick(arr) {
      const fresh = arr.filter((x) => !this.used.has(x));
      const pool = fresh.length ? fresh : arr;
      const x = pool[Math.floor(this.rng() * pool.length)];
      this.used.add(x);
      return x;
    }

    say(text, kind) {
      const m = { who: 'bot', text, kind: kind || 'line' };
      this.log.push(m);
      return m;
    }

    opening() {
      return [this.say(this.pick(GREETINGS)), this.say(this.current.text, 'question')];
    }

    moodKey() {
      const p = this.p;
      if (p < 0.25) return 'human';
      if (p < 0.45) return 'lean_human';
      if (p < 0.6) return 'doubt';
      if (p < 0.82) return 'lean_ai';
      return 'ai';
    }

    react(res) {
      const vars = { name: this.name };
      const sigs = res.signals.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
      const weighted = sigs.filter((s) => !s.flavor);
      const flavor = sigs.filter((s) => s.flavor && ROASTS[s.id] && ROASTS[s.id].length);

      // Choix de la pique : les pièges propres à la question passent en premier,
      // et on évite de ressortir sans cesse le même indice (sinon « Ctrl+V » à chaque tour).
      const score = (s) =>
        Math.abs(s.delta) * (QUESTION_SPECIFIC.includes(s.id) ? 2.2 : 1) / (1 + 1.6 * (this.roasted[s.id] || 0));
      let top = weighted
        .filter((s) => Math.abs(s.delta) >= 0.3 && ROASTS[s.id] && ROASTS[s.id].length)
        .sort((a, b) => score(b) - score(a))[0];
      if (top) this.roasted[top.id] = (this.roasted[top.id] || 0) + 1;

      // une touche d'ambiance (injection, "je suis humain"…) passe devant un indice faible
      if (flavor.length && (!top || Math.abs(top.delta) < 0.6 || flavor[0].id === 'injection')) top = flavor[0];

      const lines = [];
      if (top) lines.push(fill(this.pick(ROASTS[top.id]), Object.assign({}, vars, top.vars)));
      else lines.push(this.pick(NEUTRAL));

      if (top && !top.flavor) {
        const opp = weighted.find((s) => s !== top && Math.sign(s.delta) !== Math.sign(top.delta) && Math.abs(s.delta) >= 0.5);
        if (opp) lines.push(fill(this.pick(CONTRA), { label: lcFirst(opp.label) }));
      }
      return lines.join(' ');
    }

    /**
     * @param {string} text
     * @param {object} tel    télémétrie de frappe
     * @param {object} opts   { extraSignals: [], roastOverride: string }
     */
    submit(text, tel, opts) {
      opts = opts || {};
      if (this.over) return { messages: [], done: true, p: this.p };
      const q = this.current;
      this.log.push({ who: 'user', text });

      const prevWords = this.entries
        .filter((e) => e.check !== 'reflex' && e.check !== 'short')
        .map((e) => e.features.nW);
      const res = E.analyze(text, tel, q, { prevWords });
      if (opts.extraSignals && opts.extraSignals.length) {
        res.signals.push(...opts.extraSignals);
        res.delta = E.sumDelta(res.signals);
      }
      this.total += res.delta;
      if (q.id === 'intro' && !this.name) this.name = E.extractName(text);

      const entry = {
        n: this.entries.length + 1,
        qid: q.id,
        check: q.check,
        question: q.text,
        answer: text,
        signals: res.signals,
        delta: res.delta,
        p: this.p,
        features: res.features,
        telemetry: tel ? summarizeTel(tel) : null,
      };
      this.entries.push(entry);

      const messages = [];
      messages.push(this.say(opts.roastOverride || this.react(res)));

      const n = this.entries.length;
      const conf = Math.abs(this.p - 0.5);
      const done = n >= 8 || (n >= 6 && conf >= 0.3) || (n >= 5 && conf >= 0.42);

      if (done) {
        const v = this.buildVerdict();
        messages.push(this.say('Bien. J\'ai assez d\'éléments. Le tribunal du parloir délibère…'));
        const vm = this.say(v.text, 'verdict');
        vm.verdict = v;
        messages.push(vm);
        this.over = true;
        this.verdict = v;
        return { messages, done: true, verdict: v, p: this.p, entry };
      }

      this.idx++;
      if (n === 6) messages.push(this.say(this.pick(OVERTIME)));
      else if (this.rng() < 0.45) messages.push(this.say(fill(this.pick(MOODS[this.moodKey()]), { name: this.name })));
      messages.push(this.say(this.current.text, 'question'));
      return { messages, done: false, p: this.p, entry };
    }

    quit() {
      if (this.over) return [];
      this.over = true;
      this.quitted = true;
      let t = this.pick(QUIT);
      if (this.entries.length) t += ` Pour info, tu en étais à ${Math.round(this.p * 100)} % de silicium.`;
      return [this.say(t)];
    }

    buildVerdict() {
      const p = this.p;
      const pct = Math.max(1, Math.min(99, Math.round(p * 100))); // jamais 0 ni 100 : il reste toujours un doute
      // Regroupe les indices de même nature : « Texte collé — réponses 1, 2, 3 »
      const groups = {};
      let count = 0;
      this.entries.forEach((e) =>
        e.signals.forEach((s) => {
          if (s.flavor || Math.abs(s.delta) < 0.3) return;
          count++;
          const g = groups[s.id] || (groups[s.id] = { id: s.id, delta: 0, label: s.label, best: 0, ns: [] });
          g.delta += s.delta;
          g.ns.push(e.n);
          if (Math.abs(s.delta) > g.best) {
            g.best = Math.abs(s.delta);
            g.label = s.label;
          }
        })
      );
      const all = Object.values(groups).map((g) => ({
        id: g.id,
        delta: g.delta,
        label: g.ns.length > 1 && GENERIC[g.id] ? GENERIC[g.id] : g.label,
        n: g.ns.length > 1 ? `s ${g.ns.join(', ')}` : ` ${g.ns[0]}`,
        times: g.ns.length,
      }));
      const ai = all.filter((s) => s.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 3);
      const hu = all.filter((s) => s.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 3);
      const kind = p >= 0.7 ? 'ai' : p <= 0.3 ? 'human' : 'doubt';
      const conf = Math.abs(p - 0.5);
      const certainty = kind === 'doubt' ? 'incertain' : conf > 0.42 ? 'très confiant' : 'plutôt confiant';

      const title = {
        ai: 'VERDICT : MACHINE 🤖',
        human: 'VERDICT : HUMAIN·E 🧑',
        doubt: 'VERDICT : DOUTE RAISONNABLE 🤔',
      }[kind];

      const doubts = [];
      if (kind === 'ai' && hu.length)
        doubts.push(`Pourtant, ${lcFirst(hu[0].label)} (réponse${hu[0].n}) plaide pour un humain. Humain qui s'est fait aider, ou IA qui imite bien les humains ?`);
      if (kind === 'ai' && !hu.length)
        doubts.push("Je n'ai trouvé aucun indice humain. Si tu es un humain qui recopie une IA pour me piéger… techniquement, j'ai quand même démasqué la machine.");
      if (kind === 'ai' && groups.paste && groups.paste.ns.length >= this.entries.length - 1)
        doubts.push("Mon verdict pèse beaucoup sur le copier-coller : quelqu'un qui retaperait les réponses d'une IA à la main m'obligerait à me fier au style seul.");
      if (kind === 'human' && ai.length)
        doubts.push(`Mais ${lcFirst(ai[0].label)} (réponse${ai[0].n}) me chiffonne encore.`);
      if (kind === 'human' && !ai.length)
        doubts.push("Aucun indice de machine… une IA à qui on aurait demandé d'écrire mal et de taper lentement pourrait me berner. Je reste vigilant.");
      if (kind === 'doubt') {
        if (ai.length && hu.length)
          doubts.push(`Les indices se contredisent : d'un côté ${lcFirst(ai[0].label)} (réponse${ai[0].n}), de l'autre ${lcFirst(hu[0].label)} (réponse${hu[0].n}).`);
        else doubts.push("Trop peu d'indices nets dans un sens ou dans l'autre.");
      }
      if (count < 3) doubts.push("Peu d'indices exploitables : mon verdict repose sur des signaux faibles.");
      doubts.push(LIMITS);

      const closing = this.pick(CLOSINGS[kind]);
      const fmt = (s) => `• ${s.label} (réponse${s.n})`;
      const text = [
        title,
        `Indice de silicium : ${pct} % — je suis ${certainty}.`,
        ai.length ? 'Ce qui sent la machine :\n' + ai.map(fmt).join('\n') : '',
        hu.length ? 'Ce qui sent l\'humain :\n' + hu.map(fmt).join('\n') : '',
        'Mes doutes :\n' + doubts.join('\n'),
        closing,
      ]
        .filter(Boolean)
        .join('\n\n');

      return { kind, title, p, pct, certainty, ai, human: hu, doubts, closing, text, answers: this.entries.length };
    }

    transcript() {
      return this.log.map((m) => ({ who: m.who, text: m.text }));
    }

    toMarkdown() {
      const L = [];
      const d = this.startedAt;
      L.push(`# Procès-verbal d'interrogatoire — Frère Turing`);
      L.push('');
      L.push(`- Date : ${d.toLocaleString('fr-FR')}`);
      L.push(`- Moteur : ${this.engineName}`);
      L.push(`- Réponses du visiteur : ${this.entries.length}${this.quitted ? ' (interrogatoire quitté)' : ''}`);
      if (this.verdict) L.push(`- Verdict : **${this.verdict.title}** — indice de silicium ${this.verdict.pct} %`);
      L.push('');
      L.push('## Conversation');
      L.push('');
      let ui = 0;
      this.log.forEach((m) => {
        if (m.who === 'bot') {
          if (m.kind === 'verdict') return;
          L.push(`**Frère Turing :** ${m.text}`);
          L.push('');
        } else {
          const e = this.entries[ui++];
          L.push(`**Visiteur :** ${m.text.replace(/\n/g, '  \n')}`);
          L.push('');
          if (e) {
            const sigs = e.signals
              .filter((s) => !s.flavor)
              .map((s) => `${s.label} (${s.delta > 0 ? '+' : ''}${s.delta})`);
            L.push(`> 🔎 Indices réponse ${e.n} : ${sigs.length ? sigs.join(' · ') : 'aucun indice net'} → Δ ${e.delta > 0 ? '+' : ''}${e.delta} · silicium ${Math.max(1, Math.min(99, Math.round(e.p * 100)))} %`);
            L.push('');
          }
        }
      });
      if (this.verdict) {
        L.push('## Verdict');
        L.push('');
        L.push(this.verdict.text.replace(/\n/g, '  \n'));
        L.push('');
      }
      return L.join('\n');
    }
  }

  function summarizeTel(t) {
    return {
      typed: t.typed || 0,
      pasted: t.pasted || 0,
      deletes: t.deletes || 0,
      blurMs: Math.round(t.blurMs || 0),
      thinkMs: t.firstInputAt != null ? Math.round(t.firstInputAt - t.shownAt) : null,
      totalMs: t.submitAt != null ? Math.round(t.submitAt - t.shownAt) : null,
    };
  }

  return { Interrogation, QUESTIONS };
});
