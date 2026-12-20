/* Single selected inlet, shared master switch, separate A and B/C assessments. */
document.querySelectorAll('[data-inlet-mode]').forEach(el=>el.addEventListener('click',()=>{
  const mode=QXInlets.mode;
  QXInlets.select(el.dataset.inletMode,true);
  if(mode!==QXInlets.mode && typeof scheduleAutosave==='function')scheduleAutosave();
}));
document.getElementById('inletModuleSelect').addEventListener('change',e=>QXInlets.select(e.target.value,true));
document.getElementById('bcStart').addEventListener('click',e=>QXInlets.start(e));
document.getElementById('bcPause').addEventListener('click',()=>{
  const resume=QXInlets.paused;
  if(QXInlets.inspectionPaused)window._qx3d?.wiringView('');
  QXInlets.paused=!resume;
  window.QXSampleUI?.render();
});
document.getElementById('bcStop').addEventListener('click',()=>{QXInlets.stop();if(window._qxInletAnim&&_qxInletAnim.t>=0){_qxInletAnim.restore();_qxInletAnim.t=-1;}QXInlets.scene?.updateCaption();});   /* 1.37: сброс анимации A — только если она идёт */
document.getElementById('bcDatasheets').addEventListener('click',()=>QXInlets.exportDatasheets());   /* 1.41: даташиты подобранных агрегатов вместо описи узлов */
document.getElementById('bcSourceHead').addEventListener('change',e=>{if(window.QXSampleUI&&!QXSamplePrograms.allowed(QXSampleUI.sample(),'C',e.target.value)){showToast((window.I18N?.lang==='en'?e.target.value+' is unavailable for this sample. ':'Источник '+e.target.value+' недоступен для этой пробы. ')+QXSampleUI.reason(),'error');e.target.value=QXInlets.head;return;}
  if(QXInlets.head===e.target.value)return;
  QXInlets.stop();QXInlets.head=e.target.value;
  if(window.QXSampleUI)QXSampleUI.changed();
  else QXInlets.scene?.setHead(e.target.value);});
['bcSampleLoad','bcCapillary','bcLiquidFlow','bcRoughSpeed'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{QXInlets.stop();QXInlets.report();QXInlets.syncGeometry();window.QXSampleUI?.showRouting();window.QXSampleUI?.render();}));
document.getElementById('inletApply3d').addEventListener('change',()=>{QXInlets.stop();QXInlets.syncGeometry();QXInlets.sync();});
window.addEventListener('i18n:changed',()=>QXInlets.sync());
document.getElementById('bcCapillary').addEventListener('change',()=>{QXInlets.syncGeometry();QXInlets.report();window.QXSampleUI?.showRouting();window.QXSampleUI?.render();});
window.QXInlets.sync();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/inlet-modules.js");
