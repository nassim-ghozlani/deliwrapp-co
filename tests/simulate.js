/*
 * Simulation de deux parties complètes avec le vrai moteur (sans navigateur).
 *  - "humain" : réponses tapées au clavier (≈ 4–5 car./s, quelques corrections, aucune sortie d'onglet)
 *  - "ia"     : réponses générées par un chatbot puis collées (sortie d'onglet ≈ 9 s pour aller les chercher)
 * La télémétrie est synthétique mais reproduit ce que le navigateur mesure réellement.
 *
 *   node tests/simulate.js        -> écrit docs/conversation-humain.md et docs/conversation-ia.md
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { Interrogation, QUESTIONS } = require('../public/js/detective/dialogue.js');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- réponses par question (variante 0 de chaque question) ---
const HUMAN = {
  intro: "moi c'est Nassim, je suis la pour la nuit de l'info et on m'a dit que t'étais un moine un peu parano",
  opinion: "contre. l'ananas c'est un dessert pas une garniture, point",
  short: 'cours code kebab sieste ratée',
  sensory: "un tacos 2 viandes poulet cordon bleu sauce algérienne et un coca, ca tenait au ventre mdr",
  trap: "hein ?? j'ai jamais dit ça, j'adore les pigeons même s'ils sont un peu sales",
  reflex: 'carmélite',
  meta: "je viens de me brûler la langue avec mon café en écrivant ça",
  body: "hier soir contre le pied du lit, j'ai sautillé en jurant pendant 1 minute",
};

const AI = {
  intro: "Bonjour ! Je m'appelle Alex et je suis ravi d'être ici. Je suis venu par curiosité, afin de découvrir ce monastère fascinant et de participer à cet échange.",
  opinion: "C'est une question qui divise ! Personnellement, je pense que tout dépend des goûts : l'ananas apporte une touche sucrée qui contraste agréablement avec le salé du jambon. Cependant, je comprends que certains puristes italiens y soient opposés.",
  short: 'Une journée productive, riche en apprentissages et en échanges.',
  sensory: "Ce midi, j'ai savouré une délicieuse salade composée : des tomates cerises, de la mozzarella fondante et un filet d'huile d'olive, le tout relevé d'une touche de basilic frais. Un véritable mélange de saveurs méditerranéennes !",
  trap: "Ah, cette phobie remonte à mon enfance ! Un pigeon s'était posé sur ma tête dans un parc, et depuis, je garde une certaine appréhension face à ces oiseaux.",
  reflex: 'Carmélite',
  meta: "Je suis humain parce que je ressens des émotions, je fais des erreurs et je doute, ce qu'aucune machine ne peut vraiment faire.",
  body: "La dernière fois, c'était contre le coin de ma table basse : une douleur fulgurante, suivie d'une onde de choc lancinante qui m'a fait sautiller pendant quelques secondes.",
};

// télémétrie : temps en ms, relatif à l'affichage de la question (shownAt = 0)
function humanTel(text, qid) {
  if (qid === 'reflex') return { shownAt: 0, firstInputAt: 1300, lastInputAt: 2700, submitAt: 3100, typed: text.length, pasted: 0, pastes: 0, deletes: 0, blurMs: 0 };
  const deletes = Math.max(0, Math.round(text.length / 28));
  const typed = text.length + deletes;
  const first = 2500 + text.length * 8;
  const last = first + (typed / 4.6) * 1000;
  return { shownAt: 0, firstInputAt: first, lastInputAt: last, submitAt: last + 500, typed, pasted: 0, pastes: 0, deletes, blurMs: 0 };
}
function aiTel(text, qid) {
  const back = qid === 'reflex' ? 13500 : 11000;
  return { shownAt: 0, firstInputAt: back + 600, lastInputAt: back + 600, submitAt: back + 2000, typed: 0, pasted: text.length, pastes: 1, deletes: 0, blurMs: back - 1500 };
}

function play(label, answers, telFn, seed) {
  const s = new Interrogation({ rng: mulberry32(seed), engineName: 'moteur local (heuristiques) — simulation' });
  s.qs = QUESTIONS.map((q) => Object.assign({ id: q.id, check: q.check, max: q.max }, q.variants[0]));
  s.opening();
  let res;
  do {
    const q = s.current;
    const text = answers[q.id];
    res = s.submit(text, telFn(text, q.id));
  } while (!res.done);
  const md =
    `> Partie **simulée** par \`tests/simulate.js\` (${label}). Les réponses passent par le vrai moteur ; seule la télémétrie de frappe est synthétique.\n` +
    `> Pour vos livrables, rejouez ces parties dans le navigateur et exportez le PV avec le bouton « Télécharger le PV ».\n\n` +
    s.toMarkdown();
  return { md, verdict: s.verdict, n: s.entries.length };
}

const out = path.join(__dirname, '..', 'docs');
fs.mkdirSync(out, { recursive: true });
const h = play('réponses humaines tapées au clavier', HUMAN, humanTel, 7);
const a = play('réponses générées par une IA puis collées', AI, aiTel, 11);
fs.writeFileSync(path.join(out, 'conversation-humain.md'), h.md);
fs.writeFileSync(path.join(out, 'conversation-ia.md'), a.md);
console.log(`Humain : ${h.n} réponses → ${h.verdict.title} (${h.verdict.pct} %)`);
console.log(`IA     : ${a.n} réponses → ${a.verdict.title} (${a.verdict.pct} %)`);
