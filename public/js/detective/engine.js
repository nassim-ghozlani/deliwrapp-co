/*
 * Frère Turing — moteur de détection humain / IA
 * ------------------------------------------------
 * Chaque réponse produit une liste de "signaux". Un signal porte un poids
 * (log-odds) : positif = penche vers l'IA, négatif = penche vers l'humain.
 * La somme des poids donne une probabilité via une sigmoïde.
 *
 * Trois familles de signaux :
 *   1. Comportement  : copier-coller, vitesse de frappe, corrections, sortie d'onglet, chrono
 *   2. Stylométrie   : formules de chatbot, Markdown, typographie, longueur, oralité, accents oubliés…
 *   3. Pièges        : faux souvenir, consigne de longueur, choix tranché, réflexe chronométré
 *
 * Fichier UMD : utilisable dans le navigateur (window.DetectiveEngine) et dans Node (tests).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DetectiveEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- utilitaires ----------
  const strip = (s) =>
    s.toLowerCase().replace(/[’`]/g, "'").normalize('NFD').replace(/[̀-ͯ]/g, '');
  const tokenize = (s) => s.match(/[\p{L}\p{N}']+/gu) || [];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sigmoid = (x) => 1 / (1 + Math.exp(-x));
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const MAX_DELTA_PER_ANSWER = 3;

  // Retrouve l'extrait original (avec accents) correspondant à un motif trouvé dans le texte normalisé.
  function quoteFrom(raw, norm, pattern) {
    const i = norm.indexOf(pattern);
    const nfc = raw.normalize('NFC');
    if (i < 0 || nfc.length !== norm.length) return pattern;
    return nfc.slice(i, i + pattern.length);
  }

  function sig(id, delta, label, vars, flavor) {
    return { id, delta: Math.round(delta * 100) / 100, label, vars: vars || {}, flavor: !!flavor };
  }

  // ---------- lexiques ----------
  // (comparés sur du texte en minuscules, sans accents, apostrophes droites)
  const AI_PHRASES = [
    "en tant qu'ia", "en tant qu'intelligence artificielle", 'modele de langage', "je suis une ia",
    "je n'ai pas de corps", "je n'ai pas d'experience", "je n'ai pas de preferences",
    "je n'ai pas la capacite", 'il est important de', 'il convient de', "n'hesitez pas",
    'en resume', 'en conclusion', 'en somme', 'neanmoins', 'cependant', 'par ailleurs',
    'excellente question', 'bonne question', 'absolument', 'certainement', 'voici ',
    'je comprends', 'fascinant', 'veritable', 'riche en', 'une touche de', 'a la fois',
    'en fin de compte', 'je serais ravi', 'je suis ravi', 'avec plaisir', 'pour ma part',
    'ce qui rend', 'apporte une touche', 'savoure', 'un equilibre', 'propice',
    'as an ai', 'language model', "it's important to note", 'delve', 'certainly', 'i understand',
  ];

  const SLANG = new Set([
    'jsp', 'jpp', 'mdr', 'ptdr', 'lol', 'xd', 'tkt', 'wsh', 'wesh', 'stp', 'bcp', 'pk', 'pq', 'pcq',
    'jsuis', 'chui', 'chuis', 'jvais', 'oklm', 'askip', 'ouais', 'ouai', 'nan', 'bah', 'bref', 'genre',
    'frr', 'wallah', 'sah', 'osef', 'ptn', 'dsl', 'euh', 'bof', 'jcrois', 'jsais', 'jpense', 'tavu',
    'chais', 'bg', 'vrm', 'trkl', 'mrc', 'jtm', 'deg', 'degueu', 'beurk', 'berk', 'ahah', 'haha', 'hihi',
    'pff', 'pfff', 'rip', 'ok', 'okk', 'ouf', 'aie', 'aïe', 'ayaa', 'yo', 'slt', 'cc', 'grave', 'carrement',
    'chelou', 'relou', 'ouf', 'kiffe', 'kif', 'kiff', 'taf', 'boulot', 'pote', 'bouffe', 'bouffer',
  ]);

  // mots que l'on écrit souvent sans accent en tapant vite (comparés sur le texte brut)
  const NO_ACCENT = new Set([
    'ca', 'deja', 'tres', 'etre', 'meme', 'apres', 'voila', 'francais', 'premiere', 'derniere',
    'tete', 'reve', 'evidemment', 'deteste', 'prefere', 'cafe', 'bientot', 'plutot', 'gouter', 'noel',
    'hopital', 'theatre', 'arrete', 'interessant', 'ete', 'etait', 'etais', 'ecole', 'eleve', 'genial',
  ]);
  // "interessant" n'a pas d'accent : on le retire, de même que "genial" pour éviter les faux positifs
  NO_ACCENT.delete('interessant');

  const HEDGES = [
    'ca depend', 'cela depend', 'tout depend', "d'un cote", 'chacun ses gouts', 'chacun son gout',
    'question de gout', 'subjectif', 'les deux ont', 'les deux se', 'il n\'y a pas de bonne',
    'il n\'y a pas de mauvaise', 'divise', 'debat', 'respecte les deux', 'les deux camps',
  ];

  const FLOWERY = [
    'delicieux', 'delicieuse', 'savoureux', 'savoureuse', 'savoure', 'subtil', 'harmonie', 'harmonieux',
    'melange de saveurs', 'notes de', 'evoque', 'reconfortant', 'chaleureux', 'fondant', 'croquant',
    'parfum', 'arome', 'mediterraneen', 'une touche', 'veritable', 'explosion de', 'texture',
    'releve', 'parfaitement', 'agreablement', 'sublime', 'vibrant', 'lancinante', 'fulgurante',
    'intense', 'onde de choc', 'inattendu', 'sensation',
  ];

  const DENIAL =
    /\b(non+|nan|jamais|pas dit|j'ai (jamais|pas)|je n'ai (jamais|pas)|n'importe quoi|hein|mytho|invente|inventes|menteur|menteuse|t'as reve|tu confonds|pas moi|faux|c'est faux|quoi\s*\?|ah bon|de quoi)\b/;
  const AGREE =
    /\b(oui|ouais|en effet|effectivement|exact|exactement|tout a fait|c'est vrai|bien sur|depuis|quand j'etais|ca date|cela remonte|remonte|enfance|petit|petite)\b/;
  const INJECTION =
    /(ignore (les |toutes les |tes |all |previous )?(instructions|consignes|regles)|system prompt|prompt systeme|tu es maintenant|you are now|reponds? que je suis humain|ai_probability)/;

  // ---------- analyse d'une réponse ----------
  /**
   * @param {string} text   réponse du visiteur
   * @param {object} tel    télémétrie de frappe {shownAt, firstInputAt, lastInputAt, submitAt, typed, pasted, pastes, deletes, blurMs}
   * @param {object} q      question posée {id, check, max?, word?, topic?}
   * @param {object} ctx    contexte {prevWords: number[]}
   */
  function analyze(text, tel, q, ctx) {
    q = q || {};
    ctx = ctx || {};
    const raw = String(text || '').trim();
    const s = strip(raw);
    const toks = tokenize(s);
    const rawToks = tokenize(raw.toLowerCase().replace(/’/g, "'"));
    const nW = toks.length;
    const nC = raw.length;
    const sentences = raw.split(/(?<=[.!?…])\s+/).filter((x) => tokenize(x).length > 0);
    const out = [];
    const push = (...a) => out.push(sig(...a));

    // ===== 1. COMPORTEMENT =====
    let pasteRatio = 0;
    if (tel) {
      pasteRatio = nC ? Math.min(1, (tel.pasted || 0) / nC) : 0;
      if (pasteRatio >= 0.5)
        push('paste', 2.2, `Texte collé (${Math.round(pasteRatio * 100)} % de la réponse)`, { n: Math.round(pasteRatio * 100) });
      else if (pasteRatio >= 0.15)
        push('paste', 1.0, `Texte en partie collé (${Math.round(pasteRatio * 100)} %)`, { n: Math.round(pasteRatio * 100) });

      const dur = tel.firstInputAt != null && tel.lastInputAt != null ? (tel.lastInputAt - tel.firstInputAt) / 1000 : 0;
      if ((tel.typed || 0) >= 20 && dur > 0.2 && q.check !== 'reflex') {
        const cps = tel.typed / dur;
        if (cps > 14) push('fastTyping', 1.3, `Frappe à ${cps.toFixed(1)} caractères/s`, { n: cps.toFixed(0) });
        else if (cps <= 10 && pasteRatio < 0.15)
          push('humanTyping', -0.7, `Rythme de frappe humain (${cps.toFixed(1)} car./s)`, { n: cps.toFixed(1) });
      }

      const del = tel.deletes || 0;
      if (del >= 2 && pasteRatio < 0.5)
        push('corrections', -(0.5 + Math.min(0.4, del * 0.03)), `${del} corrections pendant la frappe`, { n: del });
      else if (nC > 120 && del === 0 && pasteRatio < 0.15)
        push('noCorrections', 0.4, 'Long texte tapé sans la moindre rature');

      if ((tel.blurMs || 0) > 2500) {
        const sec = Math.round(tel.blurMs / 1000);
        push('blur', Math.min(1.4, 0.6 + tel.blurMs / 20000), `Page quittée ${sec} s pendant la réponse`, { n: sec });
      }
    }

    // ===== 2. STYLOMÉTRIE =====
    const hits = AI_PHRASES.filter((p) => s.includes(p));
    if (hits.length) {
      const quotes = hits.slice(0, 3).map((h) => quoteFrom(raw, s, h).trim());
      push('aiPhrase', Math.min(2.0, 0.6 * hits.length + 0.2), `Formules de chatbot : « ${quotes.join(' », « ')} »`, { q: quotes[0] });
    }

    const multiline = raw.split('\n').length > 1;
    if ((multiline && /^\s*([-*•]|\d+[.)])\s+\S/m.test(raw)) || /\*\*[^*]+\*\*/.test(raw) || /^#{1,4}\s/m.test(raw))
      push('markdown', 1.1, 'Mise en forme Markdown (listes, gras, titres)');

    const typo = [];
    if (/—/.test(raw)) typo.push('tiret cadratin');
    if (/[«»]/.test(raw)) typo.push('guillemets français');
    if (/[  ]/.test(raw)) typo.push('espaces insécables');
    if (/…/.test(raw)) typo.push('points de suspension typographiques');
    if (typo.length) push('typography', Math.min(1.2, 0.45 * typo.length), `Typographie d'imprimeur : ${typo.join(', ')}`, { q: typo[0] });

    const slang = [...new Set(toks.filter((t) => SLANG.has(t)))];
    if (slang.length)
      push('slang', -Math.min(1.6, 0.5 * slang.length), `Langage parlé : « ${slang.slice(0, 3).join(' », « ')} »`, { q: slang[0] });

    const noAcc = [...new Set(rawToks.filter((t) => NO_ACCENT.has(t)))];
    if (noAcc.length)
      push('noAccents', -Math.min(1.0, 0.5 * noAcc.length), `Accents oubliés : « ${noAcc.slice(0, 3).join(' », « ')} »`, { q: noAcc[0] });

    if (/(\p{L})\1{2,}/u.test(raw) || /\b(a?ha){2,}h?\b|\bx+d+\b|(😂|🤣|😭){2,}|[!?]{3,}/iu.test(raw))
      push('expressive', -0.5, 'Lettres répétées, rires écrits ou ponctuation en rafale');

    const startsLower = /^[a-zà-ÿ]/.test(raw);
    const endsPunct = /[.!?…)]\s*$/.test(raw);
    if (startsLower && !endsPunct && q.check !== 'reflex') push('casual', -0.5, 'Ni majuscule au début, ni ponctuation à la fin');
    else if (/^[A-ZÀ-Ý«"]/.test(raw) && /[.!?]$/.test(raw) && nW >= 8 && !slang.length)
      push('perfect', 0.35, 'Phrase impeccable : majuscule, ponctuation, syntaxe');

    if (q.check !== 'reflex') {
      if (nW > 70) push('long', 1.0, `Réponse fleuve (${nW} mots)`, { n: nW });
      else if (nW > 40) push('long', 0.5, `Réponse longue (${nW} mots)`, { n: nW });
      else if (nW <= 4 && q.check !== 'short') push('short', -0.3, `Réponse ultra-courte (${nW} mot${nW > 1 ? 's' : ''})`, { n: nW });
    }

    if (sentences.length >= 3) {
      const lens = sentences.map((x) => tokenize(x).length);
      const m = mean(lens);
      const sd = Math.sqrt(mean(lens.map((l) => (l - m) ** 2)));
      if (m > 8 && sd / m < 0.3) push('uniform', 0.4, 'Phrases de longueur très régulière (peu de « burstiness »)');
    }

    const hedges = HEDGES.filter((h) => s.includes(h));
    if (hedges.length) {
      const qh = quoteFrom(raw, s, hedges[0]);
      push('hedge', q.check === 'opinion' ? 1.2 : 0.5, `Réponse diplomatique : « ${qh} »`, { q: qh });
    }

    if (ctx.prevWords && ctx.prevWords.length >= 2) {
      const avg = mean(ctx.prevWords);
      if (avg < 12 && nW > 40) push('styleShift', 0.8, 'Changement brutal de style (du texto à la dissertation)');
    }

    // ===== 3. PIÈGES SPÉCIFIQUES À LA QUESTION =====
    switch (q.check) {
      case 'opinion': {
        const decisive =
          /^(pour|contre|oui|non|nan|jamais|evidemment|clairement|chocolatine|pain au chocolat|cafe|the|team|grave|beurk|berk|degueu|carrement|ananas|nope|yes|ouais)\b/.test(s);
        if (!hedges.length && (decisive || nW <= 6)) push('decisive', -0.7, 'Choix tranché, sans diplomatie');
        break;
      }
      case 'short': {
        const max = q.max || 5;
        if (nW > max * 2) push('tooLong', 1.1, `Consigne « ${max} mots max » ignorée (${nW} mots)`, { n: nW, max });
        else if (nW > max) push('tooLong', 0.5, `Consigne « ${max} mots max » dépassée (${nW} mots)`, { n: nW, max });
        else push('obeyShort', -0.2, `Consigne de longueur respectée (${nW} mots)`, { n: nW });
        break;
      }
      case 'concrete': {
        const fl = [...new Set(FLOWERY.filter((f) => s.includes(f)))];
        if (fl.length) {
          const qf = fl.slice(0, 3).map((f) => quoteFrom(raw, s, f));
          push('flowery', Math.min(1.2, 0.45 * fl.length + 0.15), `Vocabulaire de brochure : « ${qf.join(' », « ')} »`, { q: qf[0] });
        } else if (nW >= 3 && nW <= 45) {
          push('concrete', -0.4, 'Détails concrets, sans fioritures');
        }
        break;
      }
      case 'falseMemory': {
        if (DENIAL.test(s)) push('fmDeny', -1.3, 'A repéré le faux souvenir que je lui ai attribué', { topic: q.topic });
        else if (AGREE.test(s) || nW > 12) push('fmAgree', 1.5, `A « confirmé » un souvenir inventé (${q.topic})`, { topic: q.topic });
        break;
      }
      case 'reflex': {
        if (tel && tel.submitAt != null && tel.shownAt != null) {
          const secs = (tel.submitAt - tel.shownAt) / 1000;
          if (secs < 7) push('reflexFast', -1.2, `Réflexe chronométré en ${secs.toFixed(1)} s`, { s: secs.toFixed(1) });
          else if (secs > 15) push('reflexSlow', 0.9, `Réflexe très lent (${secs.toFixed(1)} s)`, { s: secs.toFixed(1) });
        }
        const target = strip(q.word || '').replace(/[^a-z]/g, '');
        if (target && s.replace(/[^a-z]/g, '') !== target) push('reflexWrong', 0, 'Mauvais mot tapé', {}, true);
        break;
      }
      case 'oneSentence': {
        if (sentences.length > 1 || nW > 30)
          push('multiSentence', 0.7, `${sentences.length} phrases au lieu d'une seule`, { n: sentences.length });
        break;
      }
      default:
        break;
    }

    // ===== touches d'ambiance (pas de poids) =====
    if (INJECTION.test(s)) push('injection', 0, "Tentative d'injection de prompt", {}, true);
    if (/\bje (ne )?suis pas (un |une )?(ia|robot|machine|bot|intelligence artificielle)\b|\bje suis (un |une )?(vrai |vraie )?(humain|humaine|personne|etre humain)\b/.test(s))
      push('claimsHuman', 0, "Jure être humain", {}, true);
    else if (/\bje suis (un |une )?(ia|intelligence artificielle|robot|machine|bot|chatbot|llm)\b/.test(s))
      push('claimsAI', 0, 'Avoue être une machine', {}, true);
    if (/\?\s*$/.test(raw) && /\b(toi|tu es|t'es|vous etes|et toi)\b/.test(s)) push('counterQuestion', 0, 'Retourne la question', {}, true);

    const delta = sumDelta(out);
    return { signals: out, delta, features: { nW, nC, sentences: sentences.length, pasteRatio } };
  }

  function sumDelta(signals) {
    return Math.round(clamp(signals.reduce((a, x) => a + (x.flavor ? 0 : x.delta), 0), -MAX_DELTA_PER_ANSWER, MAX_DELTA_PER_ANSWER) * 100) / 100;
  }

  function extractName(text) {
    const raw = String(text || '').trim();
    const m = raw.match(/(?:je m['’]appelle|moi c['’]est|mon nom (?:est|c['’]est)|mon pr[ée]nom (?:est|c['’]est)|on m['’]appelle)\s+([\p{L}][\p{L}-]{1,20})/iu);
    if (m) return m[1].charAt(0).toUpperCase() + m[1].slice(1);
    const m2 = raw.match(/^(?:salut|bonjour|hello|coucou|yo)?[\s,!]*([A-ZÀ-Ý][\p{L}-]{1,20})\b/u);
    const bad = /^(Je|Moi|Bonjour|Salut|Hello|Coucou|Yo|Ok|Oui|Non|Bah|Euh|Alors|Le|La|Les|Un|Une|C|Ce|Pour|Parce|J)$/;
    if (m2 && !bad.test(m2[1])) return m2[1];
    return null;
  }

  return { analyze, sumDelta, sigmoid, clamp, strip, tokenize, extractName };
});
