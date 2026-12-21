import {launchOptions} from './lib/browser.mjs';
/** 1.43: ИСПЫТАНИЕ ИНТЕРФЕЙСА — каждая кнопка, каждое поле ввода, каждый список; режимы A/B/C, RU/EN, размеры окна.
 *  1) опись элементов управления по вкладкам (кнопки, флажки, поля, списки) — видимые и скрытые;
 *  2) нажатие каждой видимой кнопки и флажка на каждой вкладке (на вкладке «3D-модель» — в режимах A, B и C): ошибок страницы нет,
 *     нажатие ничем не перекрыто, диалоги и подтверждения закрываются, вкладка остаётся рабочей;
 *  3) неправильный ввод в каждое поле (пусто, текст, отрицательное, огромное, разметка): ошибок страницы нет, в показаниях
 *     не появляются NaN / undefined / Infinity, поле возвращается к исходному значению;
 *  4) каждый пункт каждого списка;
 *  5) английский интерфейс: непереведённые подписи элементов управления;
 *  6) размеры окна от 1920 × 1080 до 390 × 844: горизонтальной прокрутки страницы нет.
 *  Запуск: node tools/qa/ui-audit.mjs (сервер node tools/serve.mjs --port 8971). Результат — validation/current/ui-audit/ui-audit.json. */
import fs from 'node:fs'; import {createRequire} from 'node:module'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = root + '/validation/current/ui-audit';
fs.mkdirSync(out, {recursive: true});
const url = process.env.QUADREX_TEST_URL || 'http://127.0.0.1:8971/index.html';
const PAGES = ['page-sim', 'page-3d', 'page-docs', 'page-about', 'page-settings'].filter(id => !process.env.QX_UI_PAGES || process.env.QX_UI_PAGES.split(',').includes(id));   /* QX_UI_PAGES, QX_UI_MODES — для отладки */
const MODES = (process.env.QX_UI_MODES || 'ABCD').split('');
const errors = [], R = {url, started: new Date().toISOString(), pages: {}, clicks: [], inputs: [], selects: [], sizes: [], english: {}, inventory: {}};
const browser = await chromium.launch(launchOptions());
let exitCode = 0;
const T0 = Date.now(), log = (...a) => console.log('[ui ' + ((Date.now() - T0)/60000).toFixed(1) + ' min]', ...a);   /* ход испытания — в журнал этапа */
try{
  const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
  const p = await ctx.newPage(); p.setDefaultTimeout(120000);
  let downloads = 0, choosers = 0, where = '';
  p.on('pageerror', e => errors.push({where, error: String(e.stack || e).slice(0, 600)}));
  p.on('console', m => { if(m.type() === 'error') errors.push({where, error: 'console: ' + m.text().slice(0, 400)}); });
  p.on('download', d => { downloads++; d.cancel().catch(() => {}); });
  p.on('filechooser', () => { choosers++; });
  p.on('dialog', d => d.dismiss().catch(() => {}));
  /* падение вкладки (так в 1.43 нашлась утечка памяти при пересборке сцены) — отказ с местом, а не зависание */
  let crashed = false; p.on('crash', () => { crashed = true; errors.push({where, error: 'renderer crashed (вкладка браузера упала)'}); });
  const clickAt = (x, y) => { if(crashed) throw new Error('renderer crashed before ' + where); return Promise.race([p.mouse.click(x, y), new Promise((_, rej) => setTimeout(() => rej(new Error('click timeout 120 s: ' + where)), 120000))]); };
  const BASE = {theme: 'light', quality: 'low', perfMode: true, perfAuto: false, shadows: false, aa: false, eduMode: true, autosaveSession: false, a11y: false, navAdaptive: false, pixelRatio: 'auto'};
  await p.addInitScript(B => { if(!sessionStorage.getItem('qxui')){ sessionStorage.setItem('qxui', '1'); localStorage.clear();
    localStorage.setItem('quadrex.settings.v1', JSON.stringify(B)); } }, BASE);
  /* исходные настройки испытания (облегчённая 3D): кнопки «Сбросить настройки» и «Восстановить сеанс» их меняют — после вкладки «Настройки» они возвращаются */
  const baseline = () => p.evaluate(B => { const s = SettingsStore.get(), heavy = ['quality', 'perfMode', 'aa', 'shadows', 'pixelRatio'].some(k => s[k] !== B[k]); SettingsStore.setMany(B); syncSettingsUI(); if(heavy) reinit3D(); return heavy; }, BASE);
  await p.goto(url); await p.waitForFunction(() => window.__QX_DONE && document.querySelector('.tab-btn'));
  await p.waitForTimeout(1500);
  const frames = n => p.evaluate(n => new Promise(r => { let k = 0; const f = () => { if(++k >= n) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(r, 4000); }), n);
  /* свёрнутые разделы (<details>) раскрываются: их кнопки и поля — тоже элементы интерфейса */
  const openDetails = id => p.evaluate(id => { for(const d of document.querySelectorAll('#' + id + ' details')) d.open = true; }, id);
  const openPage = async id => { await p.evaluate(id => { const b = document.querySelector('.tab-btn[data-page="' + id + '"]'); if(b && !document.getElementById(id).classList.contains('active')) b.click(); }, id);
    if(id === 'page-3d'){ await p.waitForFunction(() => !qxScenePending && window._qx3d && window._qx3d.getAssembly, null, {timeout: 600000}); await p.waitForTimeout(1200); } else await p.waitForTimeout(250); await openDetails(id); };
  const selMode = async mode => { await p.evaluate(mode => { currentKey = mode === 'D' ? 'fe_ionization' : mode === 'C' ? 'fe_ce_redox' : mode === 'B' ? 'benzoic_desorption' : 'n2_ionization'; document.getElementById('reactionSet').value = currentKey; buildSidebarForSystem(currentKey); QXInlets.select(mode); QXInlets.sync(); }, mode); await p.waitForTimeout(2500); };
  /* закрыть всё, что открылось, и вернуть страницу в рабочее состояние */
  const cleanup = async pageId => p.evaluate(async pageId => {
    const vis = e => e && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
    const done = [];
    const cf = document.getElementById('confirmOverlay'); if(vis(cf) || (cf && cf.classList.contains('open')) || (cf && cf.classList.contains('show'))){ document.getElementById('confirmCancelBtn').click(); done.push('confirm'); }
    const bo = document.getElementById('builderOverlay'); if(vis(bo) || (bo && (bo.classList.contains('open') || bo.classList.contains('show')))){ document.getElementById('closeBuilderBtn').click(); done.push('builder'); }
    for(const d of document.querySelectorAll('dialog[open]')){ d.close(); done.push('dialog'); }
    for(const m of document.querySelectorAll('.modal-overlay')){ if(vis(m) && m.id !== 'confirmOverlay' && m.id !== 'builderOverlay'){ const c = m.querySelector('.modal-close, [data-close]'); if(c){ c.click(); done.push('modal'); } } }
    const lang = document.getElementById('p_lang'); if(lang && lang.value !== (window.__qxUiLang || 'ru')){ lang.value = window.__qxUiLang || 'ru'; lang.dispatchEvent(new Event('change', {bubbles: true})); done.push('lang'); }
    const stop = document.getElementById('bcStop'); if(stop && vis(stop) && !stop.disabled && window.QXInlets && QXInlets.scene && QXInlets.scene.state && QXInlets.scene.state.t >= 0){ stop.click(); done.push('stop'); }
    if(window._qxInletAnim && _qxInletAnim.t >= 0 && _qxInletAnim.stop){ _qxInletAnim.stop(); done.push('stopA'); }
    const pg = document.getElementById(pageId); if(pg && !pg.classList.contains('active')){ const b = document.querySelector('.tab-btn[data-page="' + pageId + '"]'); if(b) b.click(); done.push('page'); }
    if(pg) for(const d of pg.querySelectorAll('details')) d.open = true;
    return done; }, pageId);
  const leaks = () => p.evaluate(() => { const pg = document.querySelector('.page.active'); if(!pg || pg.id === 'page-docs' || pg.id === 'page-about') return [];
    const out = []; for(const e of pg.querySelectorAll('span, td, div, output, b, strong, code, p, li, label')){ if(e.children.length || e.offsetParent === null) continue; const t = e.textContent || ''; if(/(^|[^A-Za-zА-Яа-я])(NaN|undefined|Infinity)([^A-Za-zА-Яа-я]|$)/.test(t) && !/∞/.test(t)) out.push((e.id || e.className || e.tagName) + ': ' + t.trim().slice(0, 80)); }
    return out.slice(0, 5); });

  // ---- 1) опись
  R.inventory = await p.evaluate(PAGES => { const r = {}; const cnt = (root, sel) => root.querySelectorAll(sel).length;
    for(const id of PAGES.concat(['__global'])){ const root = id === '__global' ? document.body : document.getElementById(id); if(!root) continue;
      r[id] = {buttons: cnt(root, 'button'), checkboxes: cnt(root, 'input[type=checkbox], input[type=radio]'), fields: cnt(root, 'input[type=number], input[type=text], input:not([type]), textarea, input[type=range]'), selects: cnt(root, 'select, #qualityPreset3d')}; }
    return r; }, PAGES);

  // ---- 2) кнопки и флажки
  const clickAll = async (pageId, tag) => {
    await openPage(pageId);
    /* ключ элемента — вкладка, состояние и номер: без вкладки ключи «ru-0…» совпадали у кнопок разных вкладок, и querySelector находил скрытую кнопку прошлой вкладки */
    const list = await p.evaluate(({pageId, tag}) => { const pg = document.getElementById(pageId); let n = 0; const out = []; for(const e of document.querySelectorAll('[data-qxui]')) e.removeAttribute('data-qxui');
      const scope = [...pg.querySelectorAll('button, input[type=checkbox], input[type=radio], summary, [role="button"]')].concat(pageId === 'page-sim' ? [...document.querySelectorAll('header button, .topbar button')].filter(b => !b.classList.contains('tab-btn')) : []);
      const vis = el => { if(!el) return false; const r = el.getBoundingClientRect(); return el.offsetParent !== null && r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden'; };
      /* почему элемент не виден: первый предок со скрытием (hidden, display: none, закрытый <details>/<dialog>) */
      const why = el => { for(let q = el; q && q !== document.body; q = q.parentElement){ const c = getComputedStyle(q), nm = '#' + (q.id || (typeof q.className === 'string' && q.className.trim().split(/\s+/)[0]) || q.tagName.toLowerCase());
        if(q.hidden) return nm + '[hidden]'; if(c.display === 'none') return nm + ' display:none'; if(c.visibility === 'hidden') return nm + ' visibility:hidden';
        if(q.parentElement && q.parentElement.tagName === 'DETAILS' && !q.parentElement.open && q.tagName !== 'SUMMARY') return nm + ' in closed details'; } return 'size 0'; };
      const seen = {}, label = e => (e.innerText || e.value || e.title || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      for(const e of scope){ const proxy = (e.tagName === 'INPUT' && !vis(e)) ? ((e.labels && e.labels[0]) || e.closest('label')) : null, shown = vis(e) || vis(proxy);
        const key = pageId + '-' + tag + '-' + (n++), sig = e.tagName + '|' + label(e), nth = seen[sig] = (seen[sig] === undefined ? 0 : seen[sig] + 1); e.setAttribute('data-qxui', key);
        out.push({key, sig, nth, id: e.id || '', text: label(e), type: e.tagName === 'INPUT' ? e.type : e.tagName.toLowerCase(), shown, disabled: !!e.disabled, why: shown ? undefined : why(e)}); }
      return out; }, {pageId, tag});
    log('clicks', pageId, tag, list.length + ' controls');
    for(const b of list){
      const rec = {page: pageId, state: tag, id: b.id, text: b.text, type: b.type};
      if(!b.shown || b.disabled){ rec.result = b.disabled ? 'disabled' : 'hidden'; if(b.why) rec.why = b.why; R.clicks.push(rec); continue; }
      where = 'click ' + pageId + ' ' + tag + ' #' + (b.id || b.text); const e0 = errors.length, d0 = downloads, c0 = choosers;
      /* элемент мог исчезнуть после предыдущих нажатий (перестроенная панель) */
      /* перестроенная панель заменяет элементы: элемент с id находится заново по id */
      const st = await p.evaluate(({key, id, sig, nth, pageId}) => { let e = document.querySelector('[data-qxui="' + key + '"]');
        /* без id — по тегу, подписи и порядковому номеру среди одинаковых (строки таблиц после удаления строки могут исчезнуть — это «gone») */
        if(!e && !id){ const [tg, tx] = [sig.slice(0, sig.indexOf('|')), sig.slice(sig.indexOf('|') + 1)], pg = document.getElementById(pageId);
          e = [...pg.querySelectorAll(tg)].filter(x => (x.innerText || x.value || x.title || x.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50) === tx)[nth] || null; }
        if(!e && id) e = document.getElementById(id); if(e) e.setAttribute('data-qxui', key); if(!e || e.offsetParent === null) return null; e.scrollIntoView({block: 'center', inline: 'nearest'});
        window.__qxMut = 0; if(window.__qxObs) window.__qxObs.disconnect(); window.__qxObs = new MutationObserver(m => { window.__qxMut += m.length; }); window.__qxObs.observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
        return {checked: e.checked}; }, {key: b.key, id: b.id, sig: b.sig, nth: b.nth, pageId});
      if(!st){ rec.result = 'gone'; R.clicks.push(rec); continue; }
      const tg = await p.evaluate(key => { const e = document.querySelector('[data-qxui="' + key + '"]'); if(!e) return null;
        const r0 = e.getBoundingClientRect(); let t = e; if(r0.width <= 1 || r0.height <= 1) t = (e.labels && e.labels[0]) || e.closest('label') || e;
        t.scrollIntoView({block: 'center', inline: 'nearest'}); const r = t.getBoundingClientRect(), x = r.left + r.width/2, y = r.top + r.height/2, h = document.elementFromPoint(x, y);
        const ok = !!h && (h === t || t.contains(h) || h.contains(t) || h === e || e.contains(h)), name = n => !n ? null : n.id ? '#' + n.id : (typeof n.className === 'string' && n.className) ? '.' + n.className.trim().split(/\s+/)[0] : n.tagName.toLowerCase();
        return {ok, x, y, hit: name(h), proxy: t !== e}; }, b.key);
      if(!tg){ rec.result = 'gone'; R.clicks.push(rec); continue; }
      rec.proxy = tg.proxy;
      if(tg.ok){ await clickAt(tg.x, tg.y); rec.result = 'ok'; } else { rec.result = 'blocked'; rec.note = 'перекрыт элементом ' + tg.hit; }
      if(pageId==='page-3d')await p.evaluate(()=>window.__qxSceneReady);
      await p.waitForTimeout(b.id === 'runBtn' || b.id === 'runSwarmBtn' ? 2500 : 220); await frames(2);
      rec.mutations = await p.evaluate(() => { const n = window.__qxMut; if(window.__qxObs) window.__qxObs.disconnect(); return n; });
      rec.download = downloads > d0; rec.chooser = choosers > c0;
      if(b.id==='qualityPreset3d' && rec.result==='ok'){
        await p.waitForSelector('#qxQualityList [aria-selected="true"]', {state:'visible'});
        await p.keyboard.press('Escape');
      }
      rec.closed = await cleanup(pageId);
      /* флажок возвращается в исходное положение повторным нажатием */
      if(rec.result === 'ok' && (b.type === 'checkbox')){ try{ const now = await p.evaluate(key => { const e = document.querySelector('[data-qxui="' + key + '"]'); return e ? e.checked : null; }, b.key);
          if(now !== null && now !== st.checked){ await clickAt(tg.x, tg.y); await p.waitForTimeout(200); await cleanup(pageId); } }catch(e){ rec.note = 'не возвращён: ' + String(e.message).split('\n')[0].slice(0, 100); } }
      rec.errors = errors.length - e0; rec.leaks = await leaks();
      R.clicks.push(rec);
    }
  };
  await p.evaluate(() => { window.__qxUiLang = 'ru'; });
  for(const pg of PAGES){ if(pg === 'page-3d') continue; await clickAll(pg, 'ru'); }
  /* модуль выбирается вместе с системой реакций, которая его допускает (как selMode): иначе выбор модуля отклоняется */
  const inletState = async (on, m) => { await selMode(m); await p.evaluate(on => { const sw = document.getElementById('inletApply3d'); if(sw.checked !== on) sw.click(); }, on); };
  /* «Инженерная проверка ввода» (вкладка «Настройки»): её поля и кнопки видны, когда переключатель включён, и зависят от модуля — ещё три прохода */
  if(PAGES.includes('page-settings')){
    for(const m of ['A', 'B', 'C']){ await openPage('page-settings'); await inletState(true, m); await p.waitForTimeout(400); await clickAll('page-settings', 'inlet' + m); }
    await openPage('page-settings'); await inletState(false, 'A'); await p.waitForTimeout(300); }
  R.baselineRestored = await baseline();
  /* буферы видеокарты после каждого прохода 3D: пересборки не должны копить геометрии (утечка до 1.43 — ≈ 800 на пересборку) */
  R.memory = []; const mem = async tag => { const m = await p.evaluate(() => window._qx3d && _qx3d.memoryState ? _qx3d.memoryState() : null); if(m) R.memory.push(Object.assign({after: tag}, m)); };
  if(PAGES.includes('page-3d')){ for(const mode of MODES){ await openPage('page-3d'); await selMode(mode); if(!R.memory.length) await mem('open ' + mode); await clickAll('page-3d', mode); await mem('clicks ' + mode); }
    await openPage('page-3d'); await selMode('A'); }

  // ---- 3) неправильный ввод
  log('inputs');
  const JUNK = {number: ['', '-1', '0', '1e12', '1e-12', 'abc'], text: ['', '<b>x</b>', '-1', 'я'.repeat(200)], range: ['min', 'max']};
  const inputsOn = async (pageId, tag) => {
    await openPage(pageId);
    const fields = await p.evaluate(({pageId, tag}) => { const pg = document.getElementById(pageId), out = []; let n = 0; for(const e of document.querySelectorAll('[data-qxf]')) e.removeAttribute('data-qxf');
      for(const e of pg.querySelectorAll('input[type=number], input[type=text], input:not([type]), textarea, input[type=range]')){ const key = 'f-' + pageId + '-' + tag + '-' + (n++); e.setAttribute('data-qxf', key);
        out.push({key, id: e.id || e.name || '', type: e.tagName === 'TEXTAREA' ? 'text' : (e.type === 'number' || e.type === 'range' ? e.type : 'text'), shown: e.offsetParent !== null, ro: e.readOnly || e.disabled, min: e.min, max: e.max}); }
      return out; }, {pageId, tag});
    for(const f of fields){
      const rec = {page: pageId, state: tag, id: f.id, type: f.type}; if(!f.shown || f.ro){ rec.result = f.ro ? 'readonly' : 'hidden'; R.inputs.push(rec); continue; }
      where = 'input ' + pageId + ' #' + f.id; const e0 = errors.length; rec.tried = []; rec.leaks = [];
      for(const v of JUNK[f.type]){
        const got = await p.evaluate(({key, v}) => { const e = document.querySelector('[data-qxf="' + key + '"]'); if(!e) return null; if(e.dataset.qxOrig === undefined) e.dataset.qxOrig = e.value;
          const val = v === 'min' ? (e.min || '0') : v === 'max' ? (e.max || '100') : v, set = Object.getOwnPropertyDescriptor(e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
          set.call(e, val); e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); e.dispatchEvent(new Event('blur', {bubbles: true}));
          return {after: e.value.slice(0, 30), valid: e.validity ? e.validity.valid : true, flagged: e.classList.contains('invalid') || e.getAttribute('aria-invalid') === 'true' || !!(e.validity && !e.validity.valid)}; }, {key: f.key, v});
        if(!got) break; await p.waitForTimeout(60);
        rec.tried.push({v: v.length > 12 ? v.slice(0, 12) + '…' : v, after: got.after, flagged: got.flagged});
        const lk = await leaks(); if(lk.length) rec.leaks.push({v: v.slice(0, 12), lk});
        await cleanup(pageId);
      }
      rec.restored = await p.evaluate(key => { const e = document.querySelector('[data-qxf="' + key + '"]'); if(!e || e.dataset.qxOrig === undefined) return false;
        const set = Object.getOwnPropertyDescriptor(e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set; set.call(e, e.dataset.qxOrig);
        e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); e.dispatchEvent(new Event('blur', {bubbles: true})); return true; }, f.key);
      await p.waitForTimeout(60); const lk = await leaks(); if(lk.length) rec.leaks.push({v: 'после возврата', lk});
      rec.errors = errors.length - e0; rec.result = 'ok'; R.inputs.push(rec);
    }
  };
  for(const pageId of PAGES){ await inputsOn(pageId, 'ru');
    if(pageId === 'page-settings'){ for(const m of ['A', 'B', 'C']){ await inletState(true, m); await p.waitForTimeout(400); await inputsOn('page-settings', 'inlet' + m); } await inletState(false, 'A'); } }

  // ---- 4) списки
  log('selects');
  const selectsOn = async (pageId, tag) => {
    await openPage(pageId);
    const sels = await p.evaluate(({pageId, tag}) => { const pg = document.getElementById(pageId), out = []; let n = 0; for(const e of document.querySelectorAll('[data-qxs]')) e.removeAttribute('data-qxs');
      for(const e of pg.querySelectorAll('select, #qualityPreset3d')){
        const key = 's-' + pageId + '-' + tag + '-' + (n++);
        e.setAttribute('data-qxs', key);
        const options = e.id === 'qualityPreset3d'
          ? [...document.querySelectorAll('#qxQualityList [role=option]')].map(o => o.dataset.quality)
          : [...e.options].map(o => o.value);
        out.push({key, id: e.id || '', shown: e.offsetParent !== null, disabled: e.disabled, options, value: e.value});
      }
      return out; }, {pageId, tag});
    for(const s of sels){
      const rec = {page: pageId, state: tag, id: s.id, options: s.options.length}; if(!s.shown || s.disabled){ rec.result = s.disabled ? 'disabled' : 'hidden'; R.selects.push(rec); continue; }
      where = 'select ' + pageId + ' #' + s.id; const e0 = errors.length; rec.leaks = [];
      const slow = pageId === 'page-3d' || s.id === 'reactionSet' || s.id === 'p_lang';
      if(s.id==='qualityPreset3d'){
        // После выбора азота остаётся открытым осмотр пролёта иона.
        // Панель всей сборки доступна после выхода через заголовок узла.
        if(await p.locator('#wiringTitle').isVisible())await p.click('#wiringTitle');
        await p.waitForSelector('#qualityPreset3d:enabled', {state:'visible'});
      }
      for(const v of s.options.slice(0, 16).concat([s.value])){
        if(s.id==='qualityPreset3d'){
          await p.click('#qualityPreset3d[aria-expanded="false"]');
          await p.click('#qxQualityList [data-quality="'+v+'"]');
          await p.waitForSelector('#qxQualityList', {state:'hidden'});
        }else await p.evaluate(({key, v}) => { const e = document.querySelector('[data-qxs="' + key + '"]'); if(!e) return; e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); if(e.id === 'p_lang') window.__qxUiLang = v; }, {key: s.key, v});
        if(['inletModuleSelect','reactionSet','sample3d'].includes(s.id))await p.evaluate(()=>window.__qxSceneReady);
        if(s.id==='qualityPreset3d'){
          await p.evaluate(()=>window.__qxSceneReady);
          if(await p.locator('#qxQualityList [aria-selected="true"]').getAttribute('data-quality')!==v)
            throw new Error('Неверный режим в списке качества: '+v);
          await p.waitForFunction(level=>window._qx3d?.qualityState?.()?.mode===level&&
            window._qx3d?.environmentState?.()?.frames>0&&!qxScenePending,v,{timeout:180000});
        }
        await p.waitForTimeout(slow ? 900 : 150); const lk = await leaks(); if(lk.length) rec.leaks.push({v, lk});
      }
      await p.evaluate(() => { window.__qxUiLang = 'ru'; }); await cleanup(pageId);
      rec.errors = errors.length - e0; rec.result = 'ok'; R.selects.push(rec);
    }
  };
  for(const pageId of PAGES){ await selectsOn(pageId, 'ru');
    if(pageId === 'page-settings'){ await inletState(true, 'A'); await p.waitForTimeout(400); await selectsOn('page-settings', 'inletA'); await inletState(false, 'A'); } }

  await baseline();
  // ---- 5) английский интерфейс: подписи элементов управления
  log('english');
  await openPage('page-settings');
  await p.evaluate(() => { const e = document.getElementById('p_lang'); window.__qxUiLang = 'en'; e.value = 'en'; e.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForTimeout(1500);
  for(const pageId of PAGES){ await openPage(pageId); where = 'english ' + pageId;
    R.english[pageId] = await p.evaluate(pageId => { const pg = document.getElementById(pageId), bad = []; let n = 0;
      for(const e of pg.querySelectorAll('button, label, h2, h3, h4, th, option, legend, summary, .hint, .settings-card-title')){ if(e.offsetParent === null && e.tagName !== 'OPTION') continue; n++;
        const t = [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' ').trim(); if(/[А-Яа-яЁё]{3,}/.test(t)) bad.push(t.slice(0, 60)); }
      return {checked: n, cyrillic: bad.length, samples: bad.slice(0, 12)}; }, pageId); }
  await openPage('page-settings');
  await p.evaluate(() => { const e = document.getElementById('p_lang'); window.__qxUiLang = 'ru'; e.value = 'ru'; e.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForTimeout(1200);

  // ---- 6) размеры окна
  log('sizes');
  for(const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 700], [768, 1024], [390, 844]]){
    await p.setViewportSize({width: w, height: h}); await p.waitForTimeout(500);
    for(const pageId of PAGES){ await openPage(pageId); where = 'size ' + w + 'x' + h + ' ' + pageId; await frames(2);
      R.sizes.push(Object.assign({w, h, page: pageId}, await p.evaluate(pageId => { const de = document.documentElement, pg = document.getElementById(pageId);
        const tabs = [...document.querySelectorAll('.tab-btn')].filter(b => b.offsetParent !== null).length;
        let off = 0; for(const b of pg.querySelectorAll('button, select, input')){ if(b.offsetParent === null) continue; const r = b.getBoundingClientRect(); if(r.width > 1 && (r.right > innerWidth + 2 || r.left < -2)){ let sc = false; for(let q = b.parentElement; q && q !== document.body; q = q.parentElement){ const ox = getComputedStyle(q).overflowX; if((ox === 'auto' || ox === 'scroll' || ox === 'hidden') && q.scrollWidth > q.clientWidth + 1){ sc = true; break; } } if(!sc) off++; } }
        return {overflowX: Math.max(0, de.scrollWidth - de.clientWidth), tabs, offscreen: off}; }, pageId))); }
  }
  await p.setViewportSize({width: 1440, height: 900});
  await ctx.close();
}catch(e){ errors.push({where: 'fatal', error: String(e.stack || e).slice(0, 900)}); exitCode = 1; }
finally{ await browser.close(); }

// ---- сводка
const act = R.clicks.filter(c => c.result !== 'hidden' && c.result !== 'disabled' && c.result !== 'gone');
const uniq = a => [...new Set(a)];
const S = {
  buttonsInMarkup: Object.values(R.inventory).length ? R.inventory.__global.buttons : 0, checkboxesInMarkup: R.inventory.__global ? R.inventory.__global.checkboxes : 0,
  fieldsInMarkup: R.inventory.__global ? R.inventory.__global.fields : 0, selectsInMarkup: R.inventory.__global ? R.inventory.__global.selects : 0,
  clicks: act.length, clickedOk: act.filter(c => c.result === 'ok').length, blocked: act.filter(c => c.result === 'blocked').map(c => c.page + ' ' + c.state + ' #' + (c.id || c.text)),
  distinctControlsClicked: uniq(act.filter(c => c.result === 'ok').map(c => c.page + '|' + (c.id || c.text))).length,
  noEffect: uniq(act.filter(c => c.result === 'ok' && !c.mutations && !c.download && !c.chooser).map(c => c.page + ' #' + (c.id || c.text))),
  clickErrors: act.reduce((s, c) => s + (c.errors || 0), 0), clickLeaks: act.filter(c => c.leaks && c.leaks.length).map(c => ({at: c.page + ' #' + (c.id || c.text), leaks: c.leaks})),
  inputsTested: R.inputs.filter(i => i.result === 'ok').length, inputValues: R.inputs.reduce((s, i) => s + (i.tried ? i.tried.length : 0), 0), inputErrors: R.inputs.reduce((s, i) => s + (i.errors || 0), 0),
  inputLeaks: R.inputs.filter(i => i.leaks && i.leaks.length).map(i => ({at: i.page + ' #' + i.id, leaks: i.leaks.slice(0, 2)})), inputsNotRestored: R.inputs.filter(i => i.result === 'ok' && !i.restored).length,
  selectsTested: R.selects.filter(s => s.result === 'ok').length, selectOptions: R.selects.filter(s => s.result === 'ok').reduce((n, s) => n + Math.min(16, s.options), 0), selectErrors: R.selects.reduce((s, i) => s + (i.errors || 0), 0),
  selectLeaks: R.selects.filter(i => i.leaks && i.leaks.length).map(i => ({at: i.page + ' #' + i.id, leaks: i.leaks.slice(0, 2)})),
  englishChecked: Object.values(R.english).reduce((s, e) => s + e.checked, 0), englishCyrillic: Object.values(R.english).reduce((s, e) => s + e.cyrillic, 0),
  sizes: uniq(R.sizes.map(s => s.w + '×' + s.h)), overflow: R.sizes.filter(s => s.overflowX > 2).map(s => s.w + '×' + s.h + ' ' + s.page + ': ' + s.overflowX + ' px'), offscreen: R.sizes.filter(s => s.offscreen > 0).map(s => s.w + '×' + s.h + ' ' + s.page + ': ' + s.offscreen),
  pageErrors: errors.length,
  memory: R.memory, geometriesGrowth: null, texturesGrowth: null};
/* рост буферов видеокарты: база — после первого прохода 3D (все детали уже отрисованы с видов «Спереди/Сбоку/Изо»); режимы B и C больше A,
   поэтому допуск 1,6 по геометриям и 2 по текстурам; утечка до 1.43 давала ×10 после одного прохода */
{ const mm = R.memory || [], i0 = mm.findIndex(m => /^clicks /.test(m.after)); if(i0 >= 0 && mm.length > i0 + 1){ const rest = mm.slice(i0);
    S.geometriesGrowth = +(Math.max(...rest.map(m => m.geometries))/mm[i0].geometries).toFixed(2); S.texturesGrowth = +(Math.max(...rest.map(m => m.textures))/Math.max(1, mm[i0].textures)).toFixed(2); } }
const wide = R.sizes.filter(s => s.w >= 1024 && s.overflowX > 2).length;
S.pass = !exitCode && errors.length === 0 && (S.geometriesGrowth === null || S.geometriesGrowth <= 1.6) && (S.texturesGrowth === null || S.texturesGrowth <= 2) && S.blocked.length === 0 && S.clickLeaks.length === 0 && S.inputLeaks.length === 0 && S.selectLeaks.length === 0 && S.inputsNotRestored === 0 && wide === 0 && S.clicks > 60 && S.inputsTested > 30;
R.summary = S; R.errors = errors; R.finished = new Date().toISOString();
fs.writeFileSync(out + '/ui-audit.json', JSON.stringify(R, null, 1));
console.log(JSON.stringify(S, null, 1)); if(errors.length) console.log('ERRORS', JSON.stringify(errors.slice(0, 12), null, 1));
console.log(S.pass ? 'UI-AUDIT: PASS' : 'UI-AUDIT: FAIL'); process.exit(S.pass ? 0 : 1);
