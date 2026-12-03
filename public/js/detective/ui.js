/*
 * Frère Turing — interface du parloir
 * Télémétrie de frappe, bulles, jauge, carnet d'enquête, verdict, export du PV.
 * Si le serveur expose /api/judge (LLM optionnel), son avis est ajouté comme un indice de plus.
 */
(function () {
  'use strict';
  const E = window.DetectiveEngine;
  const D = window.DetectiveDialogue;
  const $ = (id) => document.getElementById(id);

  const root = $('detective');
  const log = $('det-log');
  const form = $('det-form');
  const ta = $('det-text');
  const sendBtn = form.querySelector('button[type=submit]');
  const nbPanel = $('det-notebook');
  const nbList = $('nb-list');
  const meterFill = $('meter-fill');
  const meterValue = $('meter-value');
  const progress = $('det-progress');
  const btnQuit = $('det-quit');
  const btnRestart = $('det-restart');
  const btnExport = $('det-export');
  const engineLabel = $('det-engine');

  let session = null;
  let tel = null;
  let busy = false;
  let llm = { enabled: false, model: null };
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- LLM optionnel ----------
  async function checkLLM() {
    try {
      const r = await fetch('api/health', { signal: AbortSignal.timeout(1500) });
      if (!r.ok) throw new Error('no api');
      const j = await r.json();
      llm = { enabled: !!j.llm, model: j.model || null };
    } catch (e) {
      llm = { enabled: false, model: null };
    }
    engineLabel.textContent = llm.enabled ? `heuristiques + LLM (${llm.model})` : 'moteur local (heuristiques)';
  }

  async function judge(answer) {
    try {
      const r = await fetch('api/judge', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ history: session.transcript(), question: session.current.text, answer }),
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) {
      return null;
    }
  }

  // ---------- télémétrie de frappe ----------
  function newTel() {
    tel = {
      shownAt: now(), firstInputAt: null, lastInputAt: null, submitAt: null,
      typed: 0, pasted: 0, pastes: 0, deletes: 0, blurs: 0, blurMs: 0,
      _blurStart: null, _len: ta.value.length, _pendingPaste: 0,
    };
  }

  ta.addEventListener('paste', (e) => {
    if (!tel) return;
    const txt = (e.clipboardData && e.clipboardData.getData('text')) || '';
    tel._pendingPaste = txt.length;
  });

  ta.addEventListener('input', (e) => {
    autoresize();
    if (!tel) return;
    const t = now();
    const len = ta.value.length;
    const d = len - tel._len;
    tel._len = len;
    if (tel.firstInputAt === null) tel.firstInputAt = t;
    tel.lastInputAt = t;
    const type = e.inputType || '';
    const isPaste =
      type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertFromYank' ||
      (!type && d > 8) || (type === 'insertText' && d > 12) || tel._pendingPaste > 0;
    if (isPaste) {
      tel.pastes++;
      tel.pasted += tel._pendingPaste || Math.max(d, 0);
      tel._pendingPaste = 0;
    } else if (d > 0) tel.typed += d;
    else if (d < 0) tel.deletes++;
  });

  window.addEventListener('blur', () => {
    if (tel && root.classList.contains('open') && tel._blurStart === null) {
      tel._blurStart = now();
      tel.blurs++;
    }
  });
  window.addEventListener('focus', () => {
    if (tel && tel._blurStart !== null) {
      tel.blurMs += now() - tel._blurStart;
      tel._blurStart = null;
    }
  });

  function autoresize() {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  }

  // ---------- rendu ----------
  function scrollDown() {
    log.scrollTop = log.scrollHeight;
  }

  function bubble(who, html, cls) {
    const el = document.createElement('div');
    el.className = `msg msg-${who}${cls ? ' ' + cls : ''}`;
    el.innerHTML = html;
    log.appendChild(el);
    scrollDown();
    return el;
  }

  function typing() {
    const el = bubble('bot', '<span class="dots"><i></i><i></i><i></i></span><span class="typing-note">Frère Turing griffonne…</span>', 'typing');
    return el;
  }

  async function botSay(messages) {
    for (const m of messages) {
      const t = typing();
      const delay = Math.max(550, Math.min(1700, 250 + m.text.length * 11));
      await sleep(delay);
      t.remove();
      if (m.kind === 'verdict') renderVerdict(m.verdict);
      else bubble('bot', esc(m.text).replace(/\n/g, '<br>'), m.kind === 'question' ? 'question' : '');
    }
  }

  function renderVerdict(v) {
    const li = (s) => `<li><span>${esc(s.label)}</span><em>réponse${s.n}</em></li>`;
    const html = `
      <div class="verdict verdict-${v.kind}">
        <div class="verdict-stamp">${esc(v.title)}</div>
        <div class="verdict-gauge"><div style="width:${v.pct}%"></div></div>
        <p class="verdict-score">Indice de silicium : <strong>${v.pct} %</strong> — ${esc(v.certainty)}</p>
        ${v.ai.length ? `<h4>Ce qui sent la machine</h4><ul class="ev ev-ai">${v.ai.map(li).join('')}</ul>` : ''}
        ${v.human.length ? `<h4>Ce qui sent l'humain</h4><ul class="ev ev-human">${v.human.map(li).join('')}</ul>` : ''}
        <h4>Mes doutes</h4>
        <ul class="ev ev-doubt">${v.doubts.map((d) => `<li><span>${esc(d)}</span></li>`).join('')}</ul>
        <p class="verdict-closing">${esc(v.closing)}</p>
      </div>`;
    const el = bubble('bot', html, 'verdict-wrap');
    log.scrollTop = el.offsetTop - 12; // montre le tampon du verdict, pas la fin de la carte
  }

  function setMeter(p) {
    const pct = Math.max(1, Math.min(99, Math.round(p * 100)));
    meterFill.style.width = pct + '%';
    meterValue.textContent = pct + ' %';
    root.dataset.mood = p < 0.3 ? 'human' : p > 0.7 ? 'ai' : 'doubt';
  }

  function setProgress() {
    const n = session ? session.answered : 0;
    progress.textContent = session && session.over ? `Interrogatoire terminé · ${n} réponse${n > 1 ? 's' : ''}` : `Réponse ${n} · la partie dure 5 à 8 réponses`;
  }

  function notebookAdd(e) {
    const li = document.createElement('li');
    const chips = e.signals
      .filter((s) => !s.flavor)
      .map((s) => `<span class="chip ${s.delta > 0 ? 'chip-ai' : 'chip-human'}">${esc(s.label)} <b>${s.delta > 0 ? '+' : ''}${s.delta}</b></span>`)
      .join('') || '<span class="chip">aucun indice net</span>';
    const t = e.telemetry;
    const telLine = t
      ? `<div class="nb-tel">⌨️ ${t.typed} tapés · 📋 ${t.pasted} collés · ⌫ ${t.deletes} · ⏱ ${(t.totalMs / 1000).toFixed(1)} s${t.blurMs ? ` · 👀 ${(t.blurMs / 1000).toFixed(0)} s hors page` : ''}</div>`
      : '';
    li.innerHTML = `
      <div class="nb-head"><strong>R${e.n}</strong> <span class="nb-q">${esc(e.qid)}</span>
        <span class="nb-delta ${e.delta > 0 ? 'pos' : e.delta < 0 ? 'neg' : ''}">Δ ${e.delta > 0 ? '+' : ''}${e.delta}</span>
        <span class="nb-p">${Math.round(e.p * 100)} %</span></div>
      <div class="nb-a">« ${esc(e.answer.length > 90 ? e.answer.slice(0, 90) + '…' : e.answer)} »</div>
      ${telLine}
      <div class="nb-chips">${chips}</div>`;
    nbList.appendChild(li);
  }

  function setInput(enabled) {
    ta.disabled = !enabled;
    sendBtn.disabled = !enabled;
    if (enabled) ta.focus({ preventScroll: true });
  }

  function endButtons() {
    btnQuit.hidden = true;
    btnRestart.hidden = false;
    btnExport.hidden = false;
    form.classList.add('ended');
    setInput(false);
    setProgress();
  }

  // ---------- partie ----------
  async function start() {
    session = new D.Interrogation({ engineName: engineLabel.textContent });
    log.innerHTML = '';
    nbList.innerHTML = '';
    btnQuit.hidden = false;
    btnRestart.hidden = true;
    btnExport.hidden = true;
    form.classList.remove('ended');
    setMeter(0.5);
    setProgress();
    busy = true;
    setInput(false);
    await botSay(session.opening());
    newTel();
    busy = false;
    setInput(true);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !session || session.over) return;
    const text = ta.value.trim();
    if (!text) {
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
      return;
    }
    const t = tel;
    if (t) {
      if (t._blurStart !== null) {
        t.blurMs += now() - t._blurStart;
        t._blurStart = null;
      }
      t.submitAt = now();
    }
    tel = null;
    ta.value = '';
    autoresize();
    bubble('user', esc(text).replace(/\n/g, '<br>'));

    if (/^(stop|quitter|quit|j'?arr[eê]te|bye|ciao|adieu|au revoir)\W*$/i.test(text)) return quit();

    busy = true;
    setInput(false);
    const opts = {};
    if (llm.enabled) {
      const j = await judge(text);
      if (j && typeof j.ai_probability === 'number') {
        const delta = E.clamp((j.ai_probability - 0.5) * 2.4, -1.2, 1.2);
        opts.extraSignals = [{ id: 'llm', delta: Math.round(delta * 100) / 100, label: `Avis du LLM : ${j.reason || 'intuition'} (${Math.round(j.ai_probability * 100)} %)`, vars: {}, flavor: false }];
        if (j.reply) opts.roastOverride = j.reply;
      }
    }
    const res = session.submit(text, t, opts);
    setMeter(res.p);
    setProgress();
    if (res.entry) notebookAdd(res.entry);
    await botSay(res.messages);
    busy = false;
    if (res.done) endButtons();
    else {
      newTel();
      setInput(true);
    }
  });

  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  async function quit() {
    if (!session || session.over) return;
    busy = true;
    setInput(false);
    const msgs = session.quit();
    await botSay(msgs);
    busy = false;
    endButtons();
  }

  btnQuit.addEventListener('click', quit);
  btnRestart.addEventListener('click', () => start());
  btnExport.addEventListener('click', () => {
    if (!session) return;
    const blob = new Blob([session.toMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    const kind = session.verdict ? session.verdict.kind : 'interrompu';
    a.href = URL.createObjectURL(blob);
    a.download = `PV-frere-turing-${kind}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  });

  $('det-notebook-btn').addEventListener('click', () => {
    nbPanel.hidden = !nbPanel.hidden;
    $('det-notebook-btn').setAttribute('aria-pressed', String(!nbPanel.hidden));
  });

  // ---------- ouverture / fermeture ----------
  let llmChecked = false;
  async function open() {
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('det-open');
    if (!llmChecked) {
      llmChecked = true;
      await checkLLM();
    }
    if (!session) start();
    else if (!session.over && !busy) ta.focus({ preventScroll: true });
  }
  function close() {
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('det-open');
    if (location.hash === '#interrogatoire') history.replaceState(null, '', location.pathname + location.search);
  }

  document.querySelectorAll('[data-open-detective]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.preventDefault();
      open();
    })
  );
  document.querySelectorAll('[data-close-detective]').forEach((b) => b.addEventListener('click', close));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.classList.contains('open')) close();
  });
  if (location.hash === '#interrogatoire') open();
  window.addEventListener('hashchange', () => {
    if (location.hash === '#interrogatoire') open();
  });
})();
