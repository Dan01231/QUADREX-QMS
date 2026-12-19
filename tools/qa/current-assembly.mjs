import {launchOptions} from './lib/browser.mjs';
import {checkChamberWalls} from './lib/check-walls.mjs';
/** Measure the active WebGL assembly, using the same scene entry point as the user. */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const {chromium} = createRequire(import.meta.url)('playwright');
const standalone = new URL('../../dist/control_panel.html', import.meta.url).href;
const url = process.env.QUADREX_TEST_URL || standalone;
const variants = {A:'n2_ionization', B:'benzoic_desorption', C:'fe_ce_redox', D:'fe_ionization'};
const modes = (process.env.QX_MODES || 'ABCD').split('');
const output = path.join(root, 'validation/current');
fs.mkdirSync(output, {recursive:true});
const browser = await chromium.launch(launchOptions());
const rows = [], issues = [];
try {
  for (const mode of modes) {
    const page = await browser.newPage({viewport:{width:960,height:640}});
    page.setDefaultTimeout(180000);
    await page.addInitScript(() => localStorage.setItem('quadrex.settings.v1',
      JSON.stringify({shadows:false, aa:false, autosaveSession:false, pixelRatio:1})));
    page.on('pageerror', error => issues.push(error.message));
    page.on('requestfailed', request => issues.push('Resource failed: ' + request.url().slice(0,120)));
    await page.addInitScript({path:path.join(root,'tools/qa/lib/labels.js')});
    await page.goto(url);
    await page.locator('[data-page="page-3d"]').click({noWaitAfter:true});
    await page.waitForFunction(() => window._qx3d?.getAssembly);
    await page.addScriptTag({path:path.join(root,'tools/qa/lib/conformity.js')});
    const row = await page.evaluate(async ({mode,key}) => {
      document.getElementById('reactionSet').value = key;
      currentKey = key;
      buildSidebarForSystem(key);
      QXInlets.select(mode);
      QXInlets.sync();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      _qx3d.inspectionView(null,null);
      const dims = __qxConformity(mode);
      const geometry = _qx3d.auditGeometry();
      const labels = __qxLabels.check();
      return {mode, actual:QXInlets.mode, dims, geometryErrors:geometry.bad, labelIssues:labels.findings,
        labelCount:labels.texts};
    }, {mode,key:variants[mode]});
    row.surfaces=await page.evaluate(checkChamberWalls,mode);
    for(const problem of row.surfaces.issues)issues.push(mode+' '+problem);
    console.log(mode,row.surfaces.walls.length,'walls, BNC',JSON.stringify(row.surfaces.bnc));
    rows.push(row);
    if (row.mode !== row.actual) issues.push('Mode selection: ' + row.mode);
    if (row.geometryErrors.length) issues.push('Geometry: ' + mode);
    if (row.labelIssues.length) issues.push('Labels: ' + mode);
    const dimensions = row.dims.flatMap(part => part.rows);
    for (const dim of dimensions) {
      if (!Number.isFinite(dim.model) || Math.abs(dim.model-dim.doc)>0.3) issues.push(mode + ': ' + dim.param);
    }
    console.log(mode, dimensions.length, 'dimensions,',row.labelCount,'label lines,',row.labelIssues.length,'label issues');
    await page.close();
  }
  if ('ABC'.split('').every(mode => modes.includes(mode)) && rows.flatMap(row => row.dims.flatMap(it => it.rows)).length < 40) {
    issues.push('Incomplete dimension inventory');
  }
} catch (error) { issues.push(error.stack); }
finally { await browser.close(); }
const result = {entry:url===standalone?'standalone':'source', toleranceMm:0.3, rows, issues};
fs.writeFileSync(path.join(output,'assembly-'+result.entry+'.json'),JSON.stringify(result,null,2));
if (issues.length) { console.error(issues); process.exitCode = 1; }
