/* =========================================================
   salihvarol.com — Çok Sayfalı Etkileşim Katmanı (vanilla JS)
   ========================================================= */
(() => {
  'use strict';

  // ---------- Yardımcılar ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NF = {};
  const fmt = (n, d = 2) => {
    if (!isFinite(n)) n = 0;
    NF[d] = NF[d] || new Intl.NumberFormat('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
    return NF[d].format(n);
  };
  const tl = (n, d = 2) => fmt(n, d) + ' ₺';
  const short = (n) => n >= 1e6 ? fmt(n / 1e6, n >= 1e7 ? 0 : 1) + ' M' : n >= 1e3 ? fmt(n / 1e3, 0) + ' B' : fmt(n, 0);
  const parseMoney = (val) => {
    const raw = String(val ?? '').trim();
    if (!raw) return 0;
    const clean = raw.replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
    const n = parseFloat(clean);
    return isFinite(n) ? Math.max(0, n) : 0;
  };
  const formatMoneyInput = (raw) => {
    const str = String(raw ?? '').replace(/[^0-9,]/g, '');
    if (!str) return '';
    const hasComma = str.includes(',');
    const [intRaw, decRaw = ''] = str.split(',');
    const digits = intRaw.replace(/^0+(?=\d)/, '');
    const intFmt = digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : (hasComma ? '0' : '');
    return hasComma ? `${intFmt},${decRaw.slice(0, 2)}` : intFmt;
  };
  const setMoneyVal = (el, num) => {
    if (!el) return;
    const n = Math.max(0, Number(num) || 0);
    const rounded = Math.round(n * 100) / 100;
    const dec = rounded % 1 === 0 ? 0 : 2;
    el.value = fmt(rounded, dec);
  };
  const bindMoneyInput = (el, onChange) => {
    if (!el) return;
    setMoneyVal(el, parseMoney(el.value));
    el.addEventListener('input', () => {
      const start = el.selectionStart ?? el.value.length;
      const before = el.value.slice(0, start);
      const countBefore = (before.match(/[0-9,]/g) || []).length;
      const formatted = formatMoneyInput(el.value);
      el.value = formatted;
      let pos = 0, seen = 0;
      while (pos < formatted.length && seen < countBefore) {
        if (/[0-9,]/.test(formatted[pos])) seen++;
        pos++;
      }
      try { el.setSelectionRange(pos, pos); } catch {}
      onChange && onChange(parseMoney(el.value));
    });
    el.addEventListener('blur', () => {
      if (!el.value.trim()) { el.value = '0'; onChange && onChange(0); }
    });
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const icons = () => window.lucide && window.lucide.createIcons();

  const tweens = new Map();
  function tween(key, to, draw, dur = 600) {
    const prev = tweens.get(key);
    const from = prev ? prev.cur : to;
    if (prev) cancelAnimationFrame(prev.raf);
    const state = { cur: { ...from }, raf: 0 };
    tweens.set(key, state);
    if (reduceMotion || !prev) { state.cur = { ...to }; draw(state.cur); return; }
    const t0 = performance.now();
    const step = (now) => {
      const p = easeOut(clamp((now - t0) / dur, 0, 1));
      for (const k in to) state.cur[k] = from[k] + (to[k] - from[k]) * p;
      draw(state.cur);
      if (p < 1) state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
  }

  function setNum(el, value, f = tl, dur = 500) {
    if (!el) return;
    const from = el._v ?? value;
    el._v = value;
    if (reduceMotion || from === value) { el.textContent = f(value); return; }
    cancelAnimationFrame(el._raf);
    const t0 = performance.now();
    const step = (now) => {
      const p = easeOut(clamp((now - t0) / dur, 0, 1));
      el.textContent = f(from + (value - from) * p);
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  const rangeFill = (r) => r && r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min)) * 100 + '%');

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    $('#toastText').textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  function chips(el, onChange) {
    if (!el) return () => null;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b || !el.contains(b)) return;
      $$('.chip', el).forEach((c) => c.classList.toggle('active', c === b));
      onChange && onChange(b.dataset.v ?? b.textContent.trim(), b);
    });
    return () => { const a = $('.chip.active', el); return a ? (a.dataset.v ?? a.textContent.trim()) : null; };
  }

  const segs = [];
  function seg(el, onChange) {
    if (!el) return null;
    const pill = $('.seg-pill', el);
    const place = () => {
      const a = $('button.active', el);
      if (!a || !a.offsetWidth) return;
      pill.style.width = a.offsetWidth + 'px';
      pill.style.height = a.offsetHeight + 'px';
      pill.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    };
    const activate = (val) => {
      const target = $$('button', el).find((b) => (b.dataset.v ?? b.dataset.tab) === val);
      if (!target) return;
      $$('button', el).forEach((x) => x.classList.toggle('active', x === target));
      place();
      onChange && onChange(val, target);
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      activate(b.dataset.v ?? b.dataset.tab);
    });
    segs.push(place);
    place();
    return { activate, place };
  }
  const placeSegs = () => segs.forEach((f) => f());

  // ---------- 2026 vergi parametreleri ----------
  const ASGARI = 33030;
  const SGK_TAVAN = 297270;
  const KIDEM_TAVAN = 73729.87;
  const DV = 0.00759;
  const B_UCRET = [
    { limit: 190000, rate: 0.15 }, { limit: 400000, rate: 0.20 }, { limit: 1500000, rate: 0.27 },
    { limit: 5300000, rate: 0.35 }, { limit: Infinity, rate: 0.40 }
  ];
  const B_DISI = [
    { limit: 190000, rate: 0.15 }, { limit: 400000, rate: 0.20 }, { limit: 1000000, rate: 0.27 },
    { limit: 5300000, rate: 0.35 }, { limit: Infinity, rate: 0.40 }
  ];
  function progTax(base, br) {
    let tax = 0, prev = 0;
    for (const b of br) {
      if (base <= prev) break;
      tax += (Math.min(base, b.limit) - prev) * b.rate;
      prev = b.limit;
    }
    return tax;
  }
  function calcMaas(brut, oran = 0.1975, kum = 0) {
    const sgkM = Math.min(brut, SGK_TAVAN);
    const sgkI = sgkM * 0.14, issI = sgkM * 0.01;
    const gvM = Math.max(0, brut - sgkI - issI);
    const asgM = ASGARI * 0.85;
    const brutGv = progTax(kum + gvM, B_UCRET) - progTax(kum, B_UCRET);
    const istisna = progTax(kum + asgM, B_UCRET) - progTax(kum, B_UCRET);
    const gv = Math.max(0, brutGv - istisna);
    const dv = Math.max(0, (brut - ASGARI) * DV);
    const net = Math.max(0, brut - sgkI - issI - gv - dv);
    const sgkV = sgkM * oran, issV = sgkM * 0.02;
    return { brut, sgkI, issI, gv, dv, net, sgkV, issV, prim: sgkV + issV, cost: brut + sgkV + issV };
  }

  // =========================================================
  // HEADER, MOTION MENÜ, İLERLEME
  // =========================================================
  const header = $('#siteHeader');
  const heroMediaImg = $('#heroMedia img');
  const fab = $('#fab');
  let lastY = 0;

  function processProgress() {
    const el = $('#processSteps');
    const line = $('#processLine');
    if (!el || !line) return;
    const r = el.getBoundingClientRect();
    const p = clamp((innerHeight * 0.8 - r.top) / (r.height + innerHeight * 0.3), 0, 1);
    line.style.setProperty('--prog', p);
    $$('li', el).forEach((li, i) => li.classList.toggle('lit', p >= i / 3 - 0.02 && p > 0.02));
  }

  function onScroll() {
    const y = scrollY;
    const h = document.documentElement.scrollHeight - innerHeight;
    if ($('#progressBar')) $('#progressBar').style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    if (header) {
      header.classList.toggle('scrolled', y > 36);
      header.classList.toggle('hide', y > 540 && y > lastY && !document.body.classList.contains('menu-open'));
    }
    lastY = y;
    if (fab) fab.classList.toggle('show', y > (heroMediaImg ? 520 : 220));
    if (heroMediaImg && !reduceMotion && y < innerHeight * 1.2) {
      heroMediaImg.style.transform = `scale(1.08) translateY(${y * 0.18}px)`;
    }
    processProgress();
  }
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });

  // Mobil menü
  const menuBtn = $('#menuBtn');
  if (menuBtn) {
    menuBtn.addEventListener('click', () => {
      const open = document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', open);
      menuBtn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
    });
    $$('#mobileMenu a').forEach((a) => a.addEventListener('click', () => {
      document.body.classList.remove('menu-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    }));
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
        document.body.classList.remove('menu-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Motion navigasyon pili + yukarı kayan metin sarmalayıcı
  const nav = $('#mainNav');
  const pill = $('#navPill');
  let pillTarget = null;

  function movePill(a) {
    if (!nav || !pill) return;
    $$('a', nav).forEach((x) => x.classList.toggle('is-pill-target', x === a));
    pillTarget = a || null;
    if (!a) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1;
    pill.style.width = a.offsetWidth + 'px';
    pill.style.transform = `translateX(${a.offsetLeft}px)`;
  }

  if (nav) {
    $$('a', nav).forEach((a) => {
      const text = a.textContent.trim();
      a.innerHTML = `<span class="nav-label"><span>${text}</span><span aria-hidden="true">${text}</span></span>`;
      a.addEventListener('mouseenter', () => movePill(a));
      a.addEventListener('focus', () => movePill(a));
    });
    nav.addEventListener('mouseleave', () => movePill($('a.active', nav)));
    requestAnimationFrame(() => movePill($('a.active', nav)));
  }

  // =========================================================
  // BAŞLIK KELİME ANİMASYONU & MANYETİK ETKİLEŞİMLER
  // =========================================================
  function splitWords(el) {
    if (!el) return;
    let i = 0;
    const wrap = (text, inner) => {
      const frag = document.createDocumentFragment();
      text.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
        const o = document.createElement('span'); o.className = 'split-word';
        const s = document.createElement('span'); s.style.transitionDelay = (0.1 + i++ * 0.055) + 's';
        if (inner) { const e = document.createElement(inner); e.textContent = w; s.appendChild(e); } else s.textContent = w;
        o.appendChild(s); frag.appendChild(o);
      });
      return frag;
    };
    [...el.childNodes].forEach((n) => {
      if (n.nodeType === 3) el.replaceChild(wrap(n.textContent), n);
      else if (n.nodeType === 1) el.replaceChild(wrap(n.textContent, n.tagName.toLowerCase()), n);
    });
  }
  $$('[data-split]').forEach(splitWords);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-ready')));

  if (finePointer && !reduceMotion) {
    const hero = $('#ana-sayfa');
    if (hero && $('#heroSpot')) {
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        $('#heroSpot').style.setProperty('--mx', (e.clientX - r.left) + 'px');
        $('#heroSpot').style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    }
    const simCard = $('#simCard');
    if (simCard) {
      simCard.addEventListener('pointermove', (e) => {
        const r = simCard.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        simCard.style.setProperty('--ry', ((x - 0.5) * 8).toFixed(2) + 'deg');
        simCard.style.setProperty('--rx', ((0.5 - y) * 6).toFixed(2) + 'deg');
        simCard.style.setProperty('--gx', x * 100 + '%');
        simCard.style.setProperty('--gy', y * 100 + '%');
      });
      simCard.addEventListener('pointerleave', () => { simCard.style.setProperty('--rx', '0deg'); simCard.style.setProperty('--ry', '0deg'); });
    }
    $$('.magnetic').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.16}px, ${(e.clientY - r.top - r.height / 2) * 0.24}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
    $$('.hub-card').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--x', e.clientX - r.left + 'px');
        c.style.setProperty('--y', e.clientY - r.top + 'px');
      });
    });
  }

  // =========================================================
  // ANA SAYFA: CANLI MAAŞ SİMÜLATÖRÜ + TICKER + SAYAÇ
  // =========================================================
  const simR = $('#simBrut');
  if (simR) {
    const updateSim = () => {
      rangeFill(simR);
      const m = calcMaas(+simR.value);
      $('#simBrutLabel').textContent = tl(m.brut, 0);
      const netEl = $('#simNet');
      const from = netEl._v ?? m.net; netEl._v = m.net;
      cancelAnimationFrame(netEl._raf);
      const t0 = performance.now();
      const step = (now) => {
        const p = reduceMotion ? 1 : easeOut(clamp((now - t0) / 450, 0, 1));
        netEl.innerHTML = fmt(from + (m.net - from) * p, 0) + '<small>₺</small>';
        if (p < 1) netEl._raf = requestAnimationFrame(step);
      };
      netEl._raf = requestAnimationFrame(step);
      const parts = [m.net, m.sgkI + m.issI, m.gv + m.dv, m.prim];
      $$('#simBar i').forEach((i, k) => { i.style.flexGrow = Math.max(parts[k], m.cost * 0.004); });
      setNum($('#simLNet'), m.net, (v) => tl(v, 0));
      setNum($('#simLSgk'), parts[1], (v) => tl(v, 0));
      setNum($('#simLTax'), parts[2], (v) => tl(v, 0));
      setNum($('#simLEmp'), parts[3], (v) => tl(v, 0));
      setNum($('#simCost'), m.cost, (v) => tl(v, 0));
    };
    simR.addEventListener('input', updateSim);
    updateSim();
  }

  if ($('#tickerTrack')) {
    const TICKER = [
      ['Net asgari ücret', '28.075,50 ₺'], ['Brüt asgari ücret', '33.030,00 ₺'], ['Kıdem tavanı (2. yarı)', '73.729,87 ₺'],
      ['SGK prim tavanı', '297.270,00 ₺'], ['Fatura & demirbaş sınırı', '12.000,00 ₺'], ['Yeniden değerleme', '%27,83'],
      ['Günlük yemek istisnası', '300,00 ₺'], ['Kurumlar vergisi', '%25']
    ];
    const tItems = TICKER.map(([k, v]) => `<div class="ticker-item"><i>2026</i>${k} <b class="num">${v}</b></div>`).join('');
    $('#tickerTrack').innerHTML = tItems + tItems;
  }

  $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count, from = to > 1000 ? 1990 : 0, suf = el.dataset.suffix || '';
    setTimeout(() => {
      const t0 = performance.now(), dur = 1500;
      const step = (now) => {
        const p = reduceMotion ? 1 : easeOut(clamp((now - t0) / dur, 0, 1));
        el.textContent = Math.round(from + (to - from) * p) + suf;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, 550);
  });

  // =========================================================
  // VERGİ TAKVİMİ VERİSİ + GERİ SAYIM
  // =========================================================
  const CAL = [
    { gun: 7, cat: 'diger', title: 'Noter Makbuz Karşılığı Ödemeler Beyanı', desc: 'Kasım 2026 dönemine ait noterlerce yapılan makbuz karşılığı ödemelere ait beyannamenin verilmesi ve ödenmesi.' },
    { gun: 10, cat: 'diger', title: 'ÖTV (I Sayılı Liste) Beyanı ve Ödemesi', desc: '16–30 Kasım 2026 dönemi petrol ve doğalgaz ürünleri Özel Tüketim Vergisi beyanı ve ödemesi.' },
    { gun: 25, cat: 'beyan', title: '2 No.lu KDV (Sorumlu Sıfatıyla) Beyanı', desc: 'Kasım 2026 dönemine ait sorumlu sıfatıyla (tevkifat) 2 No.lu KDV beyannamesinin verilmesi ve ödenmesi.' },
    { gun: 28, cat: 'beyan', title: 'Muhtasar & Prim Hizmet, Damga, Konaklama ve 1 No.lu KDV', desc: 'Kasım 2026 dönemi Muhtasar+SGK (26 Aralık hafta sonuna geldiği için 28 Aralık\'a uzar), Damga Vergisi ve 1 No.lu KDV beyan ve ödemeleri.' }
  ];
  const DOW = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dl = (g) => new Date(`2026-12-${String(g).padStart(2, '0')}T23:59:59+03:00`);

  if ($('#countdown')) {
    const tickCountdown = () => {
      const now = new Date();
      const next = CAL.find((c) => dl(c.gun) > now);
      if (!next) {
        $('#deadlineText').textContent = 'Aralık 2026 son günleri tamamlandı — yeni dönem için bizimle iletişime geçin.';
        $('#countdown').style.display = 'none';
        return;
      }
      $('#deadlineText').innerHTML = `<b>${next.gun} Aralık</b> · ${next.title}`;
      let s = Math.max(0, Math.floor((dl(next.gun) - now) / 1000));
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60); s -= m * 60;
      const p = (n) => String(n).padStart(2, '0');
      $('#cdD').textContent = p(d); $('#cdH').textContent = p(h); $('#cdM').textContent = p(m); $('#cdS').textContent = p(s);
    };
    tickCountdown();
    setInterval(tickCountdown, 1000);
  }

  // =========================================================
  // HİZMETLER SAYFASI
  // =========================================================
  const sList = $('#serviceList'), sPanel = $('#servicePanel');
  if (sList && sPanel) {
    const ART = {
      ledger: `<svg viewBox="0 0 260 300" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map((i) => `
          <rect x="34" y="${54 + i * 30}" width="60" height="6" rx="3" fill="hsl(220 14% 74% / .25)"/>
          <rect x="110" y="${54 + i * 30}" width="0" height="6" rx="3" fill="${i === 6 ? 'hsl(38 70% 72%)' : 'hsl(220 14% 74% / .55)'}">
            <animate attributeName="width" from="0" to="${[96, 70, 110, 52, 88, 64, 116][i]}" dur="1s" begin="${i * 0.12}s" fill="freeze" calcMode="spline" keySplines=".22 1 .36 1"/></rect>`).join('')}
          <line x1="34" y1="236" x2="226" y2="236" stroke="hsl(38 70% 72%)" stroke-width="1.5" stroke-dasharray="4 4"/></svg>`,
      build: `<svg viewBox="0 0 260 300" aria-hidden="true">${[0, 1, 2, 3].map((i) => `
          <rect x="${70 + (i % 2) * 8}" y="${210 - i * 40}" width="${120 - (i % 2) * 16}" height="34" rx="6" fill="${i === 3 ? 'hsl(36 62% 60%)' : 'hsl(222 30% ' + (24 + i * 6) + '%)'}" opacity="0">
            <animate attributeName="opacity" from="0" to="1" dur=".5s" begin="${i * 0.18}s" fill="freeze"/>
            <animateTransform attributeName="transform" type="translate" from="0 -30" to="0 0" dur=".7s" begin="${i * 0.18}s" fill="freeze" calcMode="spline" keySplines=".22 1 .36 1"/></rect>`).join('')}
          <line x1="40" y1="250" x2="220" y2="250" stroke="hsl(220 14% 74% / .3)" stroke-width="2"/></svg>`,
      scale: `<svg viewBox="0 0 260 300" aria-hidden="true">
          <line x1="130" y1="70" x2="130" y2="240" stroke="hsl(220 14% 74% / .5)" stroke-width="3"/>
          <rect x="90" y="236" width="80" height="8" rx="4" fill="hsl(220 14% 74% / .5)"/>
          <g><animateTransform attributeName="transform" type="rotate" values="-8 130 80; 8 130 80; -8 130 80" dur="5s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1; .45 0 .55 1"/>
            <line x1="50" y1="80" x2="210" y2="80" stroke="hsl(38 70% 72%)" stroke-width="3" stroke-linecap="round"/>
            <path d="M50 80 L30 140 H70 Z" fill="none" stroke="hsl(38 70% 72% / .7)" stroke-width="1.5"/>
            <path d="M210 80 L190 140 H230 Z" fill="none" stroke="hsl(38 70% 72% / .7)" stroke-width="1.5"/>
            <ellipse cx="50" cy="140" rx="24" ry="5" fill="hsl(36 62% 60%)"/><ellipse cx="210" cy="140" rx="24" ry="5" fill="hsl(178 32% 52%)"/></g>
          <circle cx="130" cy="72" r="7" fill="hsl(36 62% 60%)"/></svg>`,
      people: `<svg viewBox="0 0 260 300" aria-hidden="true">
          ${[[130, 150, 14], [70, 90, 9], [196, 84, 9], [60, 210, 9], [200, 216, 9], [130, 56, 7], [130, 250, 7]].map(([x, y, r], i) => `
            ${i ? `<line x1="130" y1="150" x2="${x}" y2="${y}" stroke="hsl(220 14% 74% / .3)" stroke-width="1.5"/>` : ''}
            <circle cx="${x}" cy="${y}" r="${r}" fill="${i ? 'hsl(178 32% 52%)' : 'hsl(36 62% 60%)'}">
              <animate attributeName="r" values="${r};${r + 3};${r}" dur="2.4s" begin="${i * 0.3}s" repeatCount="indefinite"/></circle>`).join('')}</svg>`,
      chart: `<svg viewBox="0 0 260 300" aria-hidden="true">
          ${[0, 1, 2, 3, 4].map((i) => { const h = [50, 80, 66, 110, 150][i]; return `
            <rect x="${40 + i * 38}" y="240" width="24" height="0" rx="4" fill="${i === 4 ? 'hsl(36 62% 60%)' : 'hsl(222 30% 30%)'}">
              <animate attributeName="height" from="0" to="${h}" dur=".9s" begin="${i * 0.1}s" fill="freeze" calcMode="spline" keySplines=".22 1 .36 1"/>
              <animate attributeName="y" from="240" to="${240 - h}" dur=".9s" begin="${i * 0.1}s" fill="freeze" calcMode="spline" keySplines=".22 1 .36 1"/></rect>`; }).join('')}
          <path d="M52 180 L90 150 L128 164 L166 120 L204 80" fill="none" stroke="hsl(38 70% 72%)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="220" stroke-dashoffset="220">
            <animate attributeName="stroke-dashoffset" from="220" to="0" dur="1.4s" begin=".4s" fill="freeze"/></path>
          <circle cx="204" cy="80" r="5" fill="hsl(38 70% 72%)"/></svg>`,
      spark: `<svg viewBox="0 0 260 300" aria-hidden="true">
          <circle cx="130" cy="150" r="80" fill="none" stroke="hsl(220 14% 74% / .15)" stroke-width="1.5"/>
          <circle cx="130" cy="150" r="80" fill="none" stroke="hsl(36 62% 60%)" stroke-width="3" stroke-linecap="round" stroke-dasharray="503" stroke-dashoffset="503" transform="rotate(-90 130 150)">
            <animate attributeName="stroke-dashoffset" from="503" to="130" dur="1.6s" fill="freeze" calcMode="spline" keySplines=".22 1 .36 1"/></circle>
          <path d="M108 170 L130 128 L152 170" fill="none" stroke="hsl(38 70% 72%)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <animateTransform attributeName="transform" type="translate" values="0 6; 0 -6; 0 6" dur="2.4s" repeatCount="indefinite"/></path></svg>`
    };
    const SERVICES = [
      { title: 'Genel Muhasebe & e-Dönüşüm', art: 'ledger', desc: 'Tek Düzen Hesap Planı çerçevesinde defter tutma; e-Fatura, e-Arşiv ve e-Defter berat süreçlerinin eksiksiz yönetimi.', list: ['Aylık defter ve beyanname takibi', 'e-Fatura / e-Arşiv / e-Defter entegrasyonu', 'Berat yükleme ve saklama yükümlülükleri', 'Dijital belge akışı ile kâğıtsız ofis'], konu: 'Aylık Muhasebe' },
      { title: 'Şirket Kuruluşu & Tür Değişikliği', art: 'build', desc: 'Şahıs, Limited ve Anonim Şirket kuruluşu; ana sözleşme hazırlığı, MERSİS ve Yalova Ticaret Sicil işlemleri.', list: ['Şirket türü ve sermaye yapısı analizi', 'Ana sözleşme ve MERSİS başvurusu', 'Vergi dairesi açılışı ve yoklama', 'Şahıstan sermaye şirketine geçiş'], konu: 'Şirket Kuruluşu' },
      { title: 'Vergi Planlaması & Beyannameler', art: 'scale', desc: 'KDV, Muhtasar, Geçici Vergi, Gelir ve Kurumlar Vergisi beyannameleriyle proaktif vergi riski ve avantaj analizi.', list: ['Dönemsel vergi yükü projeksiyonu', 'İstisna ve indirimlerin tam kullanımı', 'Vergi inceleme ve uzlaşma desteği', 'KDV iade süreçleri'], konu: 'Vergi Planlaması' },
      { title: 'SGK Teşvik & Bordrolama', art: 'people', desc: 'Aylık personel bordroları, işe giriş/çıkış bildirgeleri, 6111/5510 teşvik optimizasyonu ve kıdem/ihbar danışmanlığı.', list: ['Aylık bordro ve APHB bildirimi', 'İşe giriş / çıkış bildirgeleri', '6111, 5510 ve diğer teşvik optimizasyonu', 'Kıdem / ihbar ve iş hukuku danışmanlığı'], konu: 'SGK Teşvik' },
      { title: 'Mali Analiz & Finansal Raporlama', art: 'chart', desc: 'Yönetim kararlarınızı destekleyen dönemsel bilanço, gelir tablosu, nakit akışı ve kârlılık raporları.', list: ['Aylık yönetim raporu ve KPI özeti', 'Nakit akışı ve bütçe takibi', 'Banka ve kredi dosyası hazırlığı', 'Kârlılık ve maliyet analizi'], konu: 'Aylık Muhasebe' },
      { title: 'KOSGEB & Yatırım Teşvik Danışmanlığı', art: 'spark', desc: 'İşletmenize uygun hibe, kredi, istihdam ve yatırım teşvik belgeleri için mali fizibilite ve süreç takibi.', list: ['KOSGEB destek programı eşleştirme', 'Yatırım teşvik belgesi başvurusu', 'Mali fizibilite ve iş planı', 'Destek sonrası raporlama'], konu: 'Diğer' }
    ];
    sList.innerHTML = SERVICES.map((s, i) => `
      <button class="service-tab" role="tab" data-i="${i}" id="srv-tab-${i}">
        <span class="idx">0${i + 1}</span><span class="t">${s.title}</span><i data-lucide="arrow-right"></i>
        <span class="bar"><i></i></span>
      </button>`).join('');
    let sIdx = 0, sAuto = true, sTimer, sVisible = false;
    const S_DUR = 7000;
    const showService = (i) => {
      sIdx = i;
      const s = SERVICES[i];
      $$('.service-tab', sList).forEach((t, k) => {
        t.classList.toggle('active', k === i);
        t.setAttribute('aria-selected', k === i);
        const bar = $('.bar i', t);
        bar.classList.remove('run'); void bar.offsetWidth;
        if (k === i && sAuto && sVisible) { bar.style.setProperty('--dur', S_DUR + 'ms'); bar.classList.add('run'); }
      });
      const qs = new URLSearchParams({ konu: s.konu, hizmet: s.title }).toString();
      sPanel.innerHTML = `
        <div class="service-panel-body swap-in">
          <span class="eyebrow">Hizmet 0${i + 1} / 0${SERVICES.length}</span>
          <h3>${s.title}</h3>
          <p>${s.desc}</p>
          <ul class="checklist">${s.list.map((l) => `<li>${l}</li>`).join('')}</ul>
          <div><a href="/iletisim/?${qs}" class="btn">Bu hizmet için görüşelim <i data-lucide="arrow-right" class="arrow"></i></a></div>
        </div>
        <div class="service-art">${ART[s.art]}</div>`;
      icons();
      clearTimeout(sTimer);
      if (sAuto && sVisible) sTimer = setTimeout(() => showService((sIdx + 1) % SERVICES.length), S_DUR);
    };
    sList.addEventListener('click', (e) => {
      const t = e.target.closest('.service-tab');
      if (!t) return;
      sAuto = false; clearTimeout(sTimer);
      showService(+t.dataset.i);
    });
    sList.addEventListener('keydown', (e) => {
      if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      e.preventDefault(); sAuto = false;
      const n = (sIdx + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + SERVICES.length) % SERVICES.length;
      showService(n); $('#srv-tab-' + n).focus();
    });
    new IntersectionObserver(([en]) => {
      const was = sVisible; sVisible = en.isIntersecting;
      if (sVisible && !was) showService(sIdx);
      if (!sVisible) clearTimeout(sTimer);
    }, { threshold: 0.25 }).observe($('.services'));
    showService(0);
  }

  // =========================================================
  // HESAPLAMA MERKEZİ SAYFASI
  // =========================================================
  if ($('#calcTabs')) {
    const calcSeg = seg($('#calcTabs'), (tab) => {
      $$('.calc-panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tab));
      requestAnimationFrame(placeSegs);
    });
    const urlTab = new URLSearchParams(location.search).get('arac') || location.hash.replace('#', '');
    if (['maas', 'kidem', 'smm', 'kdv'].includes(urlTab)) calcSeg.activate(urlTab);

    // Maaş + Sankey
    const mR = $('#maasBrutRange'), mI = $('#maasBrut'), mK = $('#maasKum');
    const getSektor = chips($('#maasSektor'), () => updateMaas());
    chips($('#maasPresets'), (v) => { setMoneyVal(mI, +v); mR.value = v; updateMaas(); });
    mR.addEventListener('input', () => { setMoneyVal(mI, +mR.value); updateMaas(); });
    bindMoneyInput(mI, (v) => { mR.value = clamp(v, +mR.min, +mR.max); updateMaas(); });
    bindMoneyInput(mK, () => updateMaas());

    const SK = { W: 640, H: 300, top: 34, x0: 0, x1: 210, x2: 430, nw: 14, gap: 10 };
    const SK_COLORS = { net: 'var(--brass-400)', sgk: 'var(--sea-400)', tax: 'var(--rust-400)', emp: 'var(--slate-chart)', brut: 'var(--ink-300)' };
    const SK_NAMES = { net: 'Ele geçen net', sgk: 'SGK + işsizlik (işçi)', tax: 'Gelir + damga vergisi', emp: 'İşveren SGK + işsizlik', brut: 'Brüt ücret' };
    const sankey = $('#sankey'), tip = $('#sankeyTip');
    let skLast = null;
    const band = (xa, ya0, ya1, xb, yb0, yb1) => {
      const mx = (xa + xb) / 2;
      return `M${xa},${ya0} C${mx},${ya0} ${mx},${yb0} ${xb},${yb0} L${xb},${yb1} C${mx},${yb1} ${mx},${ya1} ${xa},${ya1} Z`;
    };
    const drawSankey = (v) => {
      const total = v.net + v.sgk + v.tax + v.emp;
      if (total <= 0) return;
      const avail = SK.H - SK.top - SK.gap * 3;
      const s = avail / total;
      const brut = v.net + v.sgk + v.tax;
      const L0 = SK.top + (SK.gap * 3) / 2, M0 = SK.top + SK.gap, R0 = SK.top;
      const mB = [M0, M0 + brut * s], mE = [mB[1] + SK.gap, mB[1] + SK.gap + v.emp * s];
      let y = R0; const R = {};
      ['net', 'sgk', 'tax', 'emp'].forEach((k) => { R[k] = [y, y + v[k] * s]; y += v[k] * s + SK.gap; });
      const xL = SK.x0 + SK.nw, xM = SK.x1, xMe = SK.x1 + SK.nw, xR = SK.x2;
      const bands = [
        { k: 'brut', d: band(xL, L0, L0 + brut * s, xM, mB[0], mB[1]), v: brut },
        { k: 'emp', d: band(xL, L0 + brut * s, L0 + total * s, xM, mE[0], mE[1]), v: v.emp }
      ];
      let yy = mB[0];
      ['net', 'sgk', 'tax'].forEach((k) => { bands.push({ k, d: band(xMe, yy, yy + v[k] * s, xR, R[k][0], R[k][1]), v: v[k] }); yy += v[k] * s; });
      bands.push({ k: 'emp', d: band(xMe, mE[0], mE[1], xR, R.emp[0], R.emp[1]), v: v.emp });

      const labels = ['net', 'sgk', 'tax', 'emp'].map((k) => ({ k, y: (R[k][0] + R[k][1]) / 2 }));
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 36) labels[i].y = labels[i - 1].y + 36;
      const over = labels[labels.length - 1].y - (SK.H - 10);
      if (over > 0) labels.forEach((l) => (l.y -= over));
      for (let i = labels.length - 2; i >= 0; i--) if (labels[i + 1].y - labels[i].y < 36) labels[i].y = labels[i + 1].y - 36;

      const pct = (x) => '%' + fmt((x / total) * 100, 1);
      sankey.innerHTML = `
        <text x="0" y="16">İşveren maliyeti</text><text class="v" x="0" y="${SK.top - 4}" style="font-size:12px">${tl(total, 0)}</text>
        ${bands.map((b) => `<path class="band" data-k="${b.k}" data-v="${b.v}" d="${b.d}" style="fill:${SK_COLORS[b.k]};opacity:${b.k === 'brut' ? .35 : .55}"></path>`).join('')}
        <rect class="node" x="${SK.x0}" y="${L0}" width="${SK.nw}" height="${total * s}" rx="3" style="fill:var(--ink-900)"/>
        <rect class="node" x="${SK.x1}" y="${mB[0]}" width="${SK.nw}" height="${Math.max(1, brut * s)}" rx="3" style="fill:var(--ink-700)"/>
        <rect class="node" x="${SK.x1}" y="${mE[0]}" width="${SK.nw}" height="${Math.max(1, v.emp * s)}" rx="3" style="fill:var(--slate-chart)"/>
        <text x="${SK.x1 + 22}" y="${mB[0] + 16}" style="paint-order:stroke;stroke:#fff;stroke-width:4px;font-weight:700">Brüt · ${tl(brut, 0)}</text>
        ${['net', 'sgk', 'tax', 'emp'].map((k) => `<rect class="node" x="${SK.x2}" y="${R[k][0]}" width="${SK.nw}" height="${Math.max(1.5, v[k] * s)}" rx="3" style="fill:${SK_COLORS[k]}"/>`).join('')}
        ${labels.map((l) => `<text x="${SK.x2 + 24}" y="${l.y - 3}">${SK_NAMES[l.k]} · ${pct(v[l.k])}</text><text class="v num" x="${SK.x2 + 24}" y="${l.y + 14}">${tl(v[l.k])}</text>`).join('')}
      `;
      skLast = total;
    };
    sankey.addEventListener('pointermove', (e) => {
      const p = e.target.closest('.band');
      const wrap = sankey.parentElement.getBoundingClientRect();
      if (!p) { sankey.classList.remove('dim'); tip.classList.remove('show'); return; }
      const k = p.dataset.k;
      sankey.classList.add('dim');
      $$('.band', sankey).forEach((b) => b.classList.toggle('hot', b.dataset.k === k));
      tip.innerHTML = `${SK_NAMES[k]}: <b>${tl(+p.dataset.v)}</b> · %${fmt((+p.dataset.v / skLast) * 100, 1)}`;
      tip.style.left = (e.clientX - wrap.left) + 'px';
      tip.style.top = (e.clientY - wrap.top) + 'px';
      tip.classList.add('show');
    });
    sankey.addEventListener('pointerleave', () => { sankey.classList.remove('dim'); tip.classList.remove('show'); });

    function updateMaas() {
      rangeFill(mR);
      const brut = parseMoney(mI.value);
      const m = calcMaas(brut, +getSektor(), parseMoney(mK.value));
      $('#maasBrutOut').textContent = tl(brut, 0);
      $$('#maasPresets .chip').forEach((c) => c.classList.toggle('active', +c.dataset.v === brut));
      setNum($('#rNet'), m.net);
      setNum($('#rCost'), m.cost);
      setNum($('#rRatio'), m.cost ? (m.net / m.cost) * 100 : 0, (v) => '%' + fmt(v, 1));
      $('#maasRows').innerHTML = [
        ['SGK işçi payı (%14)', m.sgkI, 1], ['İşsizlik işçi payı (%1)', m.issI, 1],
        ['Gelir vergisi (istisna sonrası)', m.gv, 1], ['Damga vergisi (%0,759)', m.dv, 1],
        ['İşveren SGK payı', m.sgkV, 0], ['İşveren işsizlik payı (%2)', m.issV, 0]
      ].map(([k, v, neg]) => `<div><span>${k}</span><b class="num ${neg ? 'neg' : ''}">${tl(v)}</b></div>`).join('');
      tween('sankey', { net: m.net, sgk: m.sgkI + m.issI, tax: m.gv + m.dv, emp: m.prim }, drawSankey, 650);
    }

    // Kıdem & İhbar
    const kR = $('#kidemBrutRange'), kI = $('#kidemBrut'), kS = $('#kidemSureRange'), kY = $('#kidemYil'), kA = $('#kidemAy'), kG = $('#kidemGun');
    function updateKidem() {
      rangeFill(kR); rangeFill(kS);
      const brut = kI ? parseMoney(kI.value) : +kR.value;
      const yil = Math.max(0, parseInt(kY.value, 10) || 0), ay = Math.max(0, parseInt(kA.value, 10) || 0), gun = Math.max(0, parseInt(kG.value, 10) || 0);
      $('#kidemBrutOut').textContent = tl(brut, 0);
      $('#kidemSureOut').textContent = `${yil} yıl ${ay} ay${gun ? ' ' + gun + ' gün' : ''}`;
      const over = brut > KIDEM_TAVAN;
      $('#kidemNote').hidden = !over;
      $('#gaugeFill').style.width = clamp((brut / +kR.max) * 100, 0, 100) + '%';
      $('#gaugeFill').classList.toggle('over', over);
      $('#gaugeMark').style.left = (KIDEM_TAVAN / +kR.max) * 100 + '%';
      $('#gaugeTxt').textContent = '%' + fmt((brut / KIDEM_TAVAN) * 100, 0);
      const topYil = yil + ay / 12 + gun / 365;
      const kBrut = topYil >= 1 ? Math.min(brut, KIDEM_TAVAN) * topYil : 0;
      const kDv = kBrut * DV, kNet = kBrut - kDv;
      const topAy = yil * 12 + ay + gun / 30;
      let iGun = 14, iLbl = '2 hafta';
      if (topAy >= 36) { iGun = 56; iLbl = '8 hafta'; } else if (topAy >= 18) { iGun = 42; iLbl = '6 hafta'; } else if (topAy >= 6) { iGun = 28; iLbl = '4 hafta'; }
      const iBrut = (brut / 30) * iGun, iKes = iBrut * (0.15 + DV), iNet = iBrut - iKes;
      $('#tenureFill').style.width = clamp(topAy / 48, 0, 1) * 100 + '%';
      $$('.tenure-mark').forEach((m) => m.classList.toggle('on', topAy >= +m.dataset.m));
      setNum($('#kNet'), kNet); $('#kBrut').textContent = tl(kBrut); $('#kDv').textContent = tl(kDv);
      setNum($('#iNet'), iNet); $('#iSure').textContent = `İhbar: ${iLbl} (${iGun} gün)`; $('#iKes').textContent = tl(iKes);
      setNum($('#tToplam'), kNet + iNet);
    }
    kR.addEventListener('input', () => { setMoneyVal(kI, +kR.value); updateKidem(); });
    bindMoneyInput(kI, (v) => { kR.value = clamp(v, +kR.min, +kR.max); updateKidem(); });
    kS.addEventListener('input', () => { kY.value = Math.floor(kS.value / 12); kA.value = kS.value % 12; updateKidem(); });
    [kY, kA, kG].forEach((el) => el.addEventListener('input', () => { kS.value = clamp((+kY.value || 0) * 12 + (+kA.value || 0), 0, 360); updateKidem(); }));

    // SMM + şelale
    const getSmmMod = chips($('#smmMod'), () => updateSmm());
    const getSmmKdv = chips($('#smmKdv'), () => updateSmm());
    const getSmmSt = chips($('#smmStopaj'), () => updateSmm());
    bindMoneyInput($('#smmTutar'), () => updateSmm());
    const wf = $('#waterfall');
    const drawWaterfall = (v) => {
      const top = 26, bot = 196, h = bot - top;
      const max = Math.max(v.brut, v.net + v.kdv, v.tahsil, 1);
      const Y = (x) => bot - (x / max) * h;
      const bars = [
        { l: 'Brüt', a: 0, b: v.brut, c: 'var(--ink-900)', t: fmt(v.brut, 0) },
        { l: 'Stopaj', a: v.net, b: v.brut, c: 'var(--rust-400)', t: '−' + fmt(v.brut - v.net, 0) },
        { l: 'KDV', a: v.net, b: v.net + v.kdv, c: 'var(--sea-400)', t: '+' + fmt(v.kdv, 0) },
        { l: 'Tahsil', a: 0, b: v.tahsil, c: 'var(--brass-400)', t: fmt(v.tahsil, 0) }
      ];
      const bw = 56, step = 76, x0 = 14;
      wf.innerHTML = `<line x1="0" x2="320" y1="${bot}" y2="${bot}" stroke="var(--paper-3)"/>` + bars.map((b, i) => {
        const x = x0 + i * step, y1 = Y(Math.max(b.a, b.b)), y2 = Y(Math.min(b.a, b.b));
        const conn = i < 3 ? `<line x1="${x + bw}" x2="${x + step}" y1="${Y(i === 0 ? v.brut : i === 1 ? v.net : v.net + v.kdv)}" y2="${Y(i === 0 ? v.brut : i === 1 ? v.net : v.net + v.kdv)}" stroke="var(--ink-300)" stroke-dasharray="3 3"/>` : '';
        return `${conn}<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(1, y2 - y1)}" rx="6" style="fill:${b.c}"/>
          <text class="v num" x="${x + bw / 2}" y="${y1 - 7}" text-anchor="middle">${b.t}</text>
          <text x="${x + bw / 2}" y="${bot + 20}" text-anchor="middle">${b.l}</text>`;
      }).join('');
    };
    function updateSmm() {
      const tutar = parseMoney($('#smmTutar').value);
      const mod = getSmmMod(), kdvO = +getSmmKdv(), stO = +getSmmSt();
      let brut = tutar;
      if (mod === 'net') brut = 1 - stO > 0 ? tutar / (1 - stO) : tutar;
      else if (mod === 'tahsil') { const f = 1 - stO + kdvO; brut = f > 0 ? tutar / f : tutar; }
      const stopaj = brut * stO, net = brut - stopaj, kdv = brut * kdvO, tahsil = net + kdv;
      setNum($('#sBrut'), brut); setNum($('#sStopaj'), stopaj, (v) => '−' + tl(v));
      setNum($('#sNet'), net); setNum($('#sKdv'), kdv, (v) => '+' + tl(v)); setNum($('#sTahsil'), tahsil);
      tween('wf', { brut, net, kdv, tahsil }, drawWaterfall, 600);
    }

    // KDV & tevkifat
    const getKdvTip = chips($('#kdvTip'), () => updateKdv());
    const getKdvOran = chips($('#kdvOran'), () => updateKdv());
    bindMoneyInput($('#kdvTutar'), () => updateKdv());
    const ALLOWED = [2, 3, 4, 5, 7, 9];
    const snap = (i) => ALLOWED.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a));
    let tev = 5;
    const picker = $('#tevPicker');
    picker.innerHTML = Array.from({ length: 10 }, (_, i) => `<button type="button" data-i="${i + 1}" aria-label="${i + 1}/10"></button>`).join('');
    const paintPicker = (preview) => $$('button', picker).forEach((b) => {
      const i = +b.dataset.i;
      b.classList.toggle('on', i <= tev);
      b.classList.toggle('preview', preview != null && i <= preview && i > tev);
    });
    picker.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const s = snap(+b.dataset.i);
      tev = s === tev ? 0 : s;
      updateKdv();
    });
    picker.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (b) paintPicker(snap(+b.dataset.i)); });
    picker.addEventListener('pointerleave', () => paintPicker());
    function updateKdv() {
      paintPicker();
      $('#tevOut').textContent = tev ? `${tev}/10` : 'Tevkifatsız';
      const tutar = parseMoney($('#kdvTutar').value);
      const oran = +getKdvOran();
      const matrah = getKdvTip() === 'dahil' ? tutar / (1 + oran) : tutar;
      const top = matrah * oran, tevK = top * (tev / 10), beyan = top - tevK, oden = matrah + beyan;
      setNum($('#kMatrah'), matrah); setNum($('#kToplam'), top); setNum($('#kTevkif'), tevK);
      setNum($('#kBeyan'), beyan); setNum($('#kOdenecek'), oden);
      const all = matrah + top || 1;
      [[$('#kbM'), matrah, 'Matrah'], [$('#kbS'), beyan, 'KDV'], [$('#kbT'), tevK, 'Tevkifat']].forEach(([el, v, l]) => {
        el.style.flexGrow = v;
        const p = (v / all) * 100;
        el.textContent = p > 9 ? `${l} %${fmt(p, 0)}` : p > 4 ? `%${fmt(p, 0)}` : '';
        el.style.display = v > 0 ? '' : 'none';
      });
    }

    updateMaas(); updateKidem(); updateSmm(); updateKdv();
  }

  // =========================================================
  // ŞİRKET REHBERİ SAYFASI — sürüklenebilir grafik
  // =========================================================
  if ($('#wizChart')) {
    const wR = $('#wizKar');
    const getOrtak = chips($('#wizOrtak'), () => updateWizard());
    wR.addEventListener('input', updateWizard);
    const C = { W: 560, H: 380, l: 62, r: 18, t: 24, b: 44, xmin: 250000, xmax: 6000000, ymax: 2100000 };
    const cx = (x) => C.l + ((x - C.xmin) / (C.xmax - C.xmin)) * (C.W - C.l - C.r);
    const cy = (y) => C.H - C.b - (y / C.ymax) * (C.H - C.t - C.b);
    const chart = $('#wizChart');
    let lo = C.xmin, hi = C.xmax;
    const fnDiff = (x) => progTax(x, B_DISI) - x * 0.25;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (fnDiff(lo) * fnDiff(m) <= 0) ? (hi = m) : (lo = m); }
    const CROSS = (lo + hi) / 2;

    const pts = (fn) => Array.from({ length: 121 }, (_, i) => { const x = C.xmin + (i / 120) * (C.xmax - C.xmin); return `${cx(x).toFixed(1)},${cy(fn(x)).toFixed(1)}`; });
    const sahis = pts((x) => progTax(x, B_DISI)), kurum = pts((x) => x * 0.25);
    const yt = [0, 500000, 1000000, 1500000, 2000000], xt = [1e6, 2e6, 3e6, 4e6, 5e6, 6e6];
    chart.innerHTML = `
      <defs><linearGradient id="gS" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="hsl(12 62% 62%)" stop-opacity=".22"/><stop offset="1" stop-color="hsl(12 62% 62%)" stop-opacity="0"/></linearGradient></defs>
      <g class="axis">
        ${yt.map((y) => `<line class="gridl" x1="${C.l}" x2="${C.W - C.r}" y1="${cy(y)}" y2="${cy(y)}"/><text x="${C.l - 10}" y="${cy(y) + 4}" text-anchor="end">${y ? short(y) : '0'}</text>`).join('')}
        ${xt.map((x) => `<text x="${cx(x)}" y="${C.H - C.b + 22}" text-anchor="middle">${short(x)}</text>`).join('')}
        <text x="${C.W - C.r}" y="${C.H - 4}" text-anchor="end">Yıllık kâr (₺)</text>
      </g>
      <path d="M${sahis.join(' L')} L${cx(C.xmax)},${cy(0)} L${cx(C.xmin)},${cy(0)} Z" fill="url(#gS)"/>
      <polyline class="l-kurum" points="${kurum.join(' ')}"/>
      <polyline class="l-sahis" points="${sahis.join(' ')}"/>
      <g class="cross"><circle cx="${cx(CROSS)}" cy="${cy(CROSS * 0.25)}" r="4"/>
        <text x="${cx(CROSS) - 10}" y="${cy(CROSS * 0.25) - 12}" text-anchor="end">Kesişim ≈ ${fmt(CROSS / 1e6, 2)} M ₺</text></g>
      <g id="wizMarker">
        <line class="marker-line" id="mkLine" y1="${C.t}" y2="${C.H - C.b}"/>
        <circle id="mkS" r="6" fill="hsl(12 62% 62%)" stroke="hsl(222 45% 12%)" stroke-width="3"/>
        <circle id="mkK" r="6" fill="hsl(178 32% 52%)" stroke="hsl(222 45% 12%)" stroke-width="3"/>
        <g class="handle" id="mkH"><circle r="22" fill="transparent"/><circle class="k" r="9"/></g>
      </g>`;

    let dragging = false;
    const toX = (e) => {
      const pt = chart.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(chart.getScreenCTM().inverse());
      const v = C.xmin + ((p.x - C.l) / (C.W - C.l - C.r)) * (C.xmax - C.xmin);
      return clamp(Math.round(v / 50000) * 50000, C.xmin, C.xmax);
    };
    chart.addEventListener('pointerdown', (e) => { dragging = true; chart.setPointerCapture(e.pointerId); wR.value = toX(e); updateWizard(); });
    chart.addEventListener('pointermove', (e) => { if (dragging) { wR.value = toX(e); updateWizard(); } });
    ['pointerup', 'pointercancel'].forEach((t) => chart.addEventListener(t, () => (dragging = false)));

    let wizLastTitle = '';
    function updateWizard() {
      rangeFill(wR);
      const kar = +wR.value, ortak = getOrtak();
      $('#wizKarOut').textContent = tl(kar, 0);
      const sV = progTax(kar, B_DISI), kV = kar * 0.25;
      setNum($('#wizSahis'), sV, (v) => tl(v, 0)); setNum($('#wizKurum'), kV, (v) => tl(v, 0));
      $('#wizSahisBox').classList.toggle('best', sV < kV);
      $('#wizKurumBox').classList.toggle('best', kV <= sV);
      const X = cx(kar);
      $('#mkLine').setAttribute('x1', X); $('#mkLine').setAttribute('x2', X);
      $('#mkS').setAttribute('cx', X); $('#mkS').setAttribute('cy', cy(sV));
      $('#mkK').setAttribute('cx', X); $('#mkK').setAttribute('cy', cy(kV));
      $('#mkH').setAttribute('transform', `translate(${X},${C.H - C.b})`);

      let title = 'Limited Şirket (Ltd. Şti.)';
      let desc = 'Yıllık kârınız gelir vergisi üst dilimlerine yaklaştığı için sabit %25 kurumlar vergisi ve sınırlı ortak sorumluluğuyla Limited Şirket dengeli bir yapı sunar.';
      if (ortak === 'yatirim') {
        title = 'Anonim Şirket (A.Ş.)';
        desc = 'Yatırım alma, pay senedi basımı (2 yıl elde tutmada değer artış kazancı istisnası) ve kurumsal yönetim esnekliği açısından Anonim Şirket en güçlü seçenektir.';
      } else if (ortak === 'tek' && kar <= 850000) {
        title = 'Şahıs Şirketi';
        desc = 'Bu kâr bandında artan oranlı gelir vergisi tarifesi avantajlı kalır. Kuruluş ve aylık işletme maliyetleri düşüktür, 1 günde faaliyete geçilebilir.';
      } else if (ortak === 'ortak') {
        desc = 'Çok ortaklı yapılarda kurumsal itibar, sermaye ile sınırlı sorumluluk ve öngörülebilir %25 kurumlar vergisi oranıyla Limited Şirket idealdir.';
      }
      $('#wizDesc').textContent = desc;
      if (title !== wizLastTitle) {
        $('#wizTitle').textContent = title;
        const rec = $('#wizRec'); rec.classList.remove('swap-in'); void rec.offsetWidth; rec.classList.add('swap-in');
        wizLastTitle = title;
      }
    }
    updateWizard();
  }

  // =========================================================
  // 2026 HADLER SAYFASI
  // =========================================================
  const factsEl = $('#facts');
  if (factsEl) {
    const FACTS = [
      { title: '2026 Brüt Asgari Ücret', val: 33030, dec: 2, suf: ' ₺', sub: 'Net: 28.075,50 ₺ (01.01–31.12.2026)', tag: 'Ücret / SGK', url: 'https://www.pwc.com.tr/asgari-ucret-ve-asgari-ucretin-isverene-maliyeti' },
      { title: 'SGK Prim Tavanı', val: 297270, dec: 2, suf: ' ₺', sub: 'Taban: 33.030,00 ₺ (9 katı)', tag: 'Ücret / SGK', url: 'https://www.muhasebetr.com/sgk-tavan-ve-taban-ucretleri/' },
      { title: 'Kıdem Tazminatı Tavanı', val: 73729.87, dec: 2, suf: ' ₺', sub: '01.07.2026 – 31.12.2026 dönemi', tag: 'Ücret / SGK', url: 'https://www.verginet.net/dtt/1/kidem-tazminati-tavani.aspx' },
      { title: 'Günlük Yemek İstisnası', val: 300, dec: 2, suf: ' ₺', sub: 'Gelir vergisi & SGK günlük istisna', tag: 'Ücret / SGK', url: 'https://www.verginet.net/dtt/11/sgk-2026-18.aspx' },
      { title: 'Fatura Düzenleme Sınırı', val: 12000, dec: 2, suf: ' ₺', sub: 'Zorunlu fatura & tevkifat sınırı', tag: 'VUK Hadleri', url: 'https://www.muhasebetr.com/guncelmevzuat/mevzuat_oku.php?mevzuat_id=7127' },
      { title: 'Amortisman / Demirbaş Sınırı', val: 12000, dec: 2, suf: ' ₺', sub: 'Doğrudan gider yazma (VUK 588)', tag: 'VUK Hadleri', url: 'https://www.pwc.com.tr/dogrudan-gider-yazilabilecek-demirbaslara-ait-sinir' },
      { title: 'İşveren Maliyeti (İmalat)', val: 39223.13, dec: 2, suf: ' ₺', sub: 'SGK %16,75 + işsizlik %2 dahil', tag: 'Ücret / SGK', url: 'https://www.verginet.net/dtt/11/sgk-2026-1.aspx' },
      { title: '2026 Yeniden Değerleme', val: 27.83, dec: 2, pre: '%', sub: 'VUK 599 No.lu Genel Tebliğ', tag: 'VUK Hadleri', url: 'https://www.gunayymm.com/' }
    ];
    factsEl.innerHTML = FACTS.map((f, i) => `
      <a class="fact reveal" style="--d:${(i % 4) * 0.06}s" href="${f.url}" target="_blank" rel="noopener noreferrer" data-q="${(f.title + ' ' + f.sub + ' ' + f.tag).toLocaleLowerCase('tr')}">
        <span class="ft">${f.tag}<i data-lucide="arrow-up-right"></i></span>
        <h4>${f.title}</h4>
        <b class="num" data-i="${i}">${f.pre || ''}${fmt(0, f.dec)}${f.suf || ''}</b>
        <small>${f.sub}</small>
      </a>`).join('') + '<p class="empty" id="factsEmpty" hidden>Aramanızla eşleşen 2026 haddi bulunamadı.</p>';
    $$('.fact', factsEl).forEach((c) => c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px');
    }));
    const factObs = new IntersectionObserver((ens) => ens.forEach((en) => {
      if (!en.isIntersecting) return;
      const b = $('b', en.target), f = FACTS[+b.dataset.i];
      b._v = 0; setNum(b, f.val, (v) => (f.pre || '') + fmt(v, f.dec) + (f.suf || ''), 1200);
      factObs.unobserve(en.target);
    }), { threshold: 0.25 });
    $$('.fact', factsEl).forEach((c) => factObs.observe(c));
    $('#factSearch').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLocaleLowerCase('tr');
      let n = 0;
      $$('.fact', factsEl).forEach((c) => { const ok = !q || c.dataset.q.includes(q); c.classList.toggle('hide', !ok); if (ok) { n++; c.classList.add('in'); } });
      $('#factsEmpty').hidden = n > 0;
    });

    const gR = $('#gvGelir');
    let tarife = 'ucret';
    seg($('#tarifeSeg'), (v) => { tarife = v; updateBrackets(); });
    gR.addEventListener('input', updateBrackets);
    function updateBrackets() {
      rangeFill(gR);
      const gelir = +gR.value, br = tarife === 'ucret' ? B_UCRET : B_DISI;
      $('#gvGelirOut').textContent = tl(gelir, 0);
      let prev = 0, total = 0, marj = 0.15;
      const rows = br.map((b) => {
        const lim = b.limit === Infinity ? +gR.max : b.limit;
        const width = lim - prev;
        const slice = clamp(gelir - prev, 0, width);
        const tax = slice * b.rate; total += tax;
        if (gelir > prev) marj = b.rate;
        const lbl = b.limit === Infinity ? `${fmt(prev, 0)} ₺ üzeri` : `${fmt(prev, 0)} – ${fmt(b.limit, 0)} ₺`;
        const row = { rate: b.rate, fill: width ? slice / width : 0, tax, lbl, on: slice > 0 };
        prev = b.limit; return row;
      });
      const st = $('#stairs');
      if (!st.children.length) {
        st.innerHTML = rows.map(() => `<div class="stair"><span class="rate num"></span><div class="stair-mid"><span class="stair-lbl"></span><div class="track"><i></i></div></div><span class="tax num"></span></div>`).join('');
      }
      [...st.children].forEach((el, i) => {
        const r = rows[i];
        el.classList.toggle('on', r.on);
        $('.rate', el).textContent = '%' + Math.round(r.rate * 100);
        $('.stair-lbl', el).textContent = r.lbl;
        $('.track i', el).style.width = r.fill * 100 + '%';
        setNum($('.tax', el), r.tax, (v) => tl(v, 0));
      });
      setNum($('#gvToplam'), total, (v) => tl(v, 0));
      setNum($('#gvEfektif'), gelir ? (total / gelir) * 100 : 0, (v) => '%' + fmt(v, 2));
      $('#gvMarjinal').textContent = '%' + Math.round(marj * 100);
    }
    updateBrackets();
  }

  // =========================================================
  // TAKVİM & MEVZUAT SAYFASI (+ genel akordeon)
  // =========================================================
  if ($('#month')) {
    let calFilter = 'all', calSel = null;
    const renderCalendar = () => {
      const now = new Date();
      const isDec26 = now.getFullYear() === 2026 && now.getMonth() === 11;
      const today = isDec26 ? now.getDate() : null;
      const blanks = (new Date(2026, 11, 1).getDay() + 6) % 7;
      const dows = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((d) => `<div class="dow">${d}</div>`).join('');
      let cells = '';
      for (let i = 0; i < blanks; i++) cells += '<div class="day blank"></div>';
      for (let d = 1; d <= 31; d++) {
        const ev = CAL.find((c) => c.gun === d);
        const wd = new Date(2026, 11, d).getDay();
        const cls = ['day'];
        if (ev) cls.push('has', 'cat-' + ev.cat);
        if (ev && calFilter !== 'all' && ev.cat !== calFilter) cls.push('dim');
        if (wd === 0 || wd === 6) cls.push('weekend');
        if (dl(d) < now) cls.push('past');
        if (d === today) cls.push('today');
        if (d === calSel) cls.push('sel');
        cells += ev ? `<button class="${cls.join(' ')}" data-d="${d}" aria-label="${d} Aralık: ${ev.title}">${d}</button>` : `<div class="${cls.join(' ')}">${d}</div>`;
      }
      $('#month').innerHTML = dows + cells;
      const items = CAL.filter((c) => calFilter === 'all' || c.cat === calFilter);
      $('#events').innerHTML = items.map((c) => {
        const left = Math.ceil((dl(c.gun) - now) / 86400000);
        const done = left < 0;
        const wd = DOW[new Date(2026, 11, c.gun).getDay()];
        return `<article class="event ${done ? 'done' : ''} ${c.gun === calSel ? 'sel' : ''}" data-d="${c.gun}" tabindex="0">
          <div class="event-date"><b>${String(c.gun).padStart(2, '0')}</b><span>ARA</span></div>
          <div><small>${c.gun} Aralık 2026 ${wd}</small><h4>${c.title}</h4><p>${c.desc}</p>
          <div class="left">${done ? 'Süresi doldu' : left === 0 ? 'Bugün son gün!' : left + ' gün kaldı'}</div></div>
        </article>`;
      }).join('');
    };
    const selectDay = (d) => { calSel = calSel === d ? null : d; renderCalendar(); };
    $('#month').addEventListener('click', (e) => { const b = e.target.closest('.day.has'); if (b) selectDay(+b.dataset.d); });
    $('#events').addEventListener('click', (e) => { const a = e.target.closest('.event'); if (a) selectDay(+a.dataset.d); });
    $('#events').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const a = e.target.closest('.event'); if (a) { e.preventDefault(); selectDay(+a.dataset.d); } } });
    seg($('#calSeg'), (v) => { calFilter = v; calSel = null; renderCalendar(); });
    renderCalendar();
  }

  if ($('#mevzuatAccordion')) {
    const MEVZUAT = [
      { tarih: '27.11.2026', title: 'Tahsilat Genel Tebliği (Seri: C Sıra No: 10) & 12028 Sayılı Karar', detail: '27 Kasım 2026 tarihli ve 33443 sayılı Resmî Gazete\'de 6183 sayılı Kanun kapsamındaki gecikme zammı ve tahsilat düzenlemeleri yayımlandı.' },
      { tarih: '26.11.2026', title: '1 No.lu KDV Beyannamesinde "511 – Vergiye Tabi Olmayan İşlemler"', detail: '1 No.lu KDV Beyannamesine eklenen 511 kodlu işlem türüne ilişkin uygulama esasları ve bildirim detayları paylaşıldı.' },
      { tarih: '24.11.2026', title: 'VUK 599 No.lu Tebliğ: 2026 Yeniden Değerleme Oranı %27,83', detail: '24 Kasım 2026 tarihli 33440 sayılı Resmî Gazete ile 2026 yılı yeniden değerleme oranı %27,83 olarak resmiyet kazandı.' },
      { tarih: '24.11.2026', title: 'VUK 598 No.lu Tebliğ: e-Fatura ve e-Belge Düzenlemeleri', detail: 'e-Fatura, e-Arşiv Fatura, e-Bilet ve diğer elektronik belge uygulamalarında geçiş ve teknik düzenlemeler güncellendi.' }
    ];
    $('#mevzuatAccordion').innerHTML = MEVZUAT.map((m, i) => `
      <div class="acc ${i === 0 ? 'open' : ''}">
        <button type="button" aria-expanded="${i === 0}" aria-controls="mev-${i}"><span><small>${m.tarih}</small><strong>${m.title}</strong></span><span class="plus" aria-hidden="true"></span></button>
        <div class="acc-body" id="mev-${i}"><div><p>${m.detail}</p></div></div>
      </div>`).join('');
  }

  // Tüm akordeonlar (Mevzuat + SSS)
  $$('.accordion').forEach((wrap) => {
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const acc = b.parentElement, open = !acc.classList.contains('open');
      acc.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
    });
  });

  // =========================================================
  // İLETİŞİM SAYFASI
  // =========================================================
  if ($('#contactForm')) {
    const getTur = chips($('#fTur'));
    const getKonu = chips($('#fKonu'));
    const params = new URLSearchParams(location.search);
    const qKonu = params.get('konu');
    const qHizmet = params.get('hizmet');
    if (qKonu) {
      const key = qKonu.split(' ')[0].toLocaleLowerCase('tr');
      let matched = false;
      $$('#fKonu .chip').forEach((c) => {
        const hit = !matched && c.textContent.toLocaleLowerCase('tr').includes(key);
        c.classList.toggle('active', hit);
        if (hit) matched = true;
      });
      if (!matched) $$('#fKonu .chip').slice(-1)[0].classList.add('active');
    }
    if (qHizmet && !$('#fMesaj').value.trim()) {
      $('#fMesaj').value = `${qHizmet} hakkında detaylı bilgi ve ön görüşme talep ediyorum.`;
    }

    const ADDR = 'Süleyman Bey Mah. Mimar Sinan Cad. No: 8/9, Merkez / Yalova';
    $('#copyAddr').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ADDR); }
      catch { const t = document.createElement('textarea'); t.value = ADDR; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch {} t.remove(); }
      toast('Ofis adresi kopyalandı.');
    });

    $('#contactForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const ad = $('#fAd').value.trim(), tel = $('#fTel').value.trim(), mesaj = $('#fMesaj').value.trim();
      const miss = [[ad, '#fAd'], [tel, '#fTel'], [mesaj, '#fMesaj']].find(([v]) => !v);
      if (miss) { $(miss[1]).focus(); toast('Lütfen zorunlu alanları doldurun.'); return; }
      const konu = getKonu();
      const text = `Merhaba Salih Bey,\nAd Soyad: ${ad}\nTelefon: ${tel}\nİşletme: ${getTur()}\nKonu: ${konu}\nNot: ${mesaj}`;
      $('#waLink').href = 'https://wa.me/905305279553?text=' + encodeURIComponent(text);
      $('#mailLink').href = 'mailto:mmsalihvarol@gmail.com?subject=' + encodeURIComponent('salihvarol.com — ' + konu) + '&body=' + encodeURIComponent(text);
      $('#formSuccess').classList.add('show');
      toast('Mesajınız WhatsApp ve e-posta için hazırlandı.');
    });
  }

  // =========================================================
  // GÖRÜNÜME GİRİŞ + BAŞLAT
  // =========================================================
  const revObs = new IntersectionObserver((ens) => ens.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); revObs.unobserve(en.target); }
  }), { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
  $$('.reveal').forEach((el) => revObs.observe(el));

  icons(); onScroll();
  addEventListener('resize', () => { placeSegs(); movePill(pillTarget || $('a.active', nav)); });
  if (document.fonts) document.fonts.ready.then(() => { placeSegs(); movePill($('a.active', nav)); });
  addEventListener('load', () => { icons(); placeSegs(); movePill($('a.active', nav)); });
})();
