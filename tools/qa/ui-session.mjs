/* Дополнительная проверка автономной страницы. Не требует сервера и GPU. */
import {chromium} from 'playwright';
import {checkSettings} from './lib/settings-effects.mjs';
import {launchOptions} from './lib/browser.mjs';
import assert from 'node:assert/strict';

const options=launchOptions();
options.args.push('--disable-webgl');
const browser=await chromium.launch(options);
const checks=[], errors=[], network=[];
const page=await browser.newPage({viewport:{width:1366,height:820}});
page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(/^https?:/i.test(r.url()))network.push(r.url())});
page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('aria-hidden'))errors.push(m.text())});
function check(label,ok,detail){
  assert.ok(ok,label+' '+JSON.stringify(detail||null));
  checks.push(label);
  console.log('PASS',label);
}
const app=new URL('../../dist/control_panel.html',import.meta.url).href;
try{
  await page.goto(app);await page.waitForFunction(()=>window.__qxSessionRestored);
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('#openBuilderBtn').click();
  const focus=()=>page.evaluate(()=>document.activeElement?.id);
  check('builder initial focus',await focus()==='closeBuilderBtn');
  await page.keyboard.press('Shift+Tab');
  check('builder wraps focus backwards',await focus()==='createSystemBtn',await focus());
  await page.keyboard.press('Tab');
  check('builder wraps focus forwards',await focus()==='closeBuilderBtn');
  await page.keyboard.press('Escape');
  check('builder returns focus',await focus()==='openBuilderBtn'&&!await page.locator('#builderOverlay').isVisible());
  for(const width of [900,768,540,390,320,1366]){
    await page.setViewportSize({width,height:820});await page.waitForTimeout(250);
    const outside=await page.evaluate(()=>{
      const el=document.getElementById('page-sim');
      const items=[...el.querySelectorAll('.sidebar,.main,.panel,canvas,#reactionSet,#openBuilderBtn,input[type=range],.val-input')];
      return items.filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&(b.left< -1||b.right>innerWidth+1);}).map(e=>e.id||e.className);
    });
    check('simulator width '+width,outside.length===0,outside);
  }
  await page.locator('#openBuilderBtn').click();
  const description='Наблюдаем концентрации. Сравниваем значения. Повторяем опыт. Последняя запись. '.repeat(7).trim();
  const custom='Исследование «A & B» — серия "2"';
  await page.locator('#b_name').fill(custom);
  await page.locator('#b_descToggle').click();
  await page.locator('#b_desc').fill(description);
  await page.locator('#createSystemBtn').click();
  check('user system name survives quotes',await page.locator('.saved-system-row>span').first().getAttribute('title')===custom);
  await page.locator('#reactionDescMore').click();
  check('full description',await page.locator('#reactionDesc').textContent()===description);
  await page.evaluate(()=>{
    const original=window.showToast;
    window.testNotices=[];
    window.showToast=(...args)=>{if(args[1]==='error')window.testNotices.push(args[0]);return original(...args)};
  });
  for(const [key,target] of [['n2_ionization',25],['benzoic_desorption',140],['fe_ce_redox',120],['fe_ionization',null]]){
    await page.locator('#reactionSet').selectOption(key);
    const data=await page.evaluate(()=>{
      const s=collectSession();
      applySessionFields(Object.fromEntries(Object.entries(s.fields).reverse()),s.version);
      return {key:currentKey,mode:QXInlets.mode,source:!!window._qxInletFurnace,errors:window.testNotices.splice(0),
        expected:QXSampleUI.program?.targetC,number:+$('inletTarget').value,range:+$('inletTargetRange').value,
        active:QXInlets.mode==='C'?QXInlets.readC().temperatureC:QXInlets.mode==='A'?QXInletSession.options(true).targetC:null};
    });
    check('session before WebGL '+key,data.key===key&&!data.source&&data.errors.length===0&&
      data.active===target&&(target===null||data.expected===target)&&data.number===data.range&&
      (data.mode==='A'?data.number===target:data.number===140),data);
  }
  const verify=await page.evaluate(()=>{
    const set=(id,value)=>{
      const field=document.getElementById(id);
      if(typeof value==='boolean')field.checked=value;
      else field.value=value;
      for(const event of ['input','change'])field.dispatchEvent(new Event(event,{bubbles:true}));
    };
    const lock=()=>Array.from(document.querySelectorAll('[data-step-input="inletTarget"]')).map(e=>e.disabled);
    set('inletApply3d',true);
    set('reactionSet','n2_ionization');
    const gas={lock:lock(),disabled:$('inletTarget').disabled,target:QXInletSession.options(true).targetC};
    set('inletFlow','0');const dry=$('bcStart').disabled&&!$('inletPrepare').disabled;
    set('inletFlow','0.003');const feed=!$('bcStart').disabled;
    set('reactionSet','esterification');QXInlets.select('A');
    set('inletTarget',88);
    const before=collectSession();
    applySessionFields(Object.fromEntries(Object.entries(before.fields).reverse()),before.version);
    const manual=+document.getElementById('inletTarget').value;
    QXInlets.select('C');set('sampleProgram','gentle');
    const apci=QXInlets.evaluate().options.temperatureC;
    QXInlets.select('A');
    const returned=QXInletSession.options(true).targetC;
    set('inletTarget',57);
    const restored=+$('inletTarget').value===80&&+$('inletTargetRange').value===80&&!$('inletPrepare').disabled&&!$('bcStart').disabled;
    set('inletFlow','0.0003');const mismatch=$('bcStart').disabled&&$('inletPrepare').disabled;
    set('inletFlow','0.003');
    set('inletTarget',60);
    const lower=lock();
    set('inletTarget',115);
    const upper=lock();
    set('inletTarget',88);
    set('inletApply3d',false);
    const standard=QXInletSession.options(false).targetC;
    set('inletApply3d',true);
    const actual=QXInletSession.options(true).targetC;
    set('inletApply3d',false);
    return {gas,dry,feed,manual,apci,returned,restored,mismatch,lower,upper,standard,actual};
  });
  check('no heating locks both controls',verify.gas.disabled&&verify.gas.lock.length===2&&verify.gas.lock.every(Boolean)&&verify.gas.target===25,verify);
  check('dry carrier and invalid step block sample feed',verify.dry&&verify.feed&&verify.mismatch,verify);
  check('manual A temperature remains separate from APCI and defaults',verify.manual===88&&verify.apci===150&&verify.returned===88&&verify.standard===80&&verify.actual===88,verify);
  check('sample limits and correction refresh controls',verify.restored&&verify.lower.join()==='true,false'&&verify.upper.join()==='false,true',verify);
  await page.locator('#reactionSet').selectOption('fe_ce_redox');
  await page.waitForFunction(()=>!_autosaveTimer&&JSON.parse(localStorage.getItem(SESSION_KEY)||'{}').fields?.reactionSet==='fe_ce_redox');
  const stored=await page.evaluate(()=>localStorage.getItem(SESSION_KEY));
  await page.goto(app+'#inlet-D');
  await page.waitForFunction(()=>document.querySelector('.scene-message:not(.preparing)'));
  const fallback=await page.locator('.scene-message').innerText();
  check('help when WebGL is unavailable',/WebGL/.test(fallback)&&/Симулятор/.test(fallback),fallback);
  await page.waitForTimeout(650);
  check('opening exhibit preserves previous session',stored&&stored===await page.evaluate(()=>localStorage.getItem(SESSION_KEY)));
  await page.reload();await page.waitForFunction(()=>window.__qxSessionRestored);
  await page.waitForTimeout(650);
  check('direct link after reload preserves session',stored===await page.evaluate(()=>localStorage.getItem(SESSION_KEY)));
  await page.evaluate(()=>{
    const select=document.getElementById('reactionSet');
    select.value='n2_ionization';select.dispatchEvent(new Event('change',{bubbles:true}));
    location.hash='inlet-B';
  });
  await page.waitForFunction(()=>currentKey==='benzoic_desorption');
  await page.waitForTimeout(650);
  const rapid=await page.evaluate(()=>JSON.parse(localStorage.getItem(SESSION_KEY)));
  check('flush pending edit before hash change',rapid?.fields?.reactionSet==='n2_ionization');
  await page.locator('[data-page="page-sim"]').click();
  await page.locator('#runBtn').click();
  await page.waitForFunction(()=>document.getElementById('log')?.querySelector('table'));
  check('charts and log without WebGL',await page.locator('#kineticsChart').isVisible()&&await page.locator('#log table').count()>0);
  check('offline means no http requests',network.length===0,network);
  check('page errors',errors.length===0,errors);
  await checkSettings(browser,app,check);
  console.log('UI SESSION',checks.length,'checks');
}finally{await browser.close()}

