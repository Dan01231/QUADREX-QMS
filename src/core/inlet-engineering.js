/* Инженерные сценарии A. Не модель реального насоса или клапана.
   sccm: см³/мин при 273,15 K и 101325 Па. Геометрия в мм. */
function inletVacuumEstimate(o){
  const c=Object.assign({dMm:16.128,lengthMm:21,pumpHeLs:80,flowSccm:.01,temperatureK:293.15,outgasMbarLs:0,targetTorr:1e-5},o||{});
  for(const k of ['dMm','pumpHeLs','temperatureK','targetTorr'])if(!Number.isFinite(c[k])||!(c[k]>0))throw new Error('Недопустимый параметр '+k);
  for(const k of ['lengthMm','flowSccm','outgasMbarLs'])if(!Number.isFinite(c[k])||c[k]<0)throw new Error('Недопустимый параметр '+k);
  const d=c.dMm/10,L=c.lengthMm/10,area=Math.PI*d*d/4;
  const conductanceHeLs=11.6*area/(1+3*L/(4*d))*Math.sqrt(28.97/4.002602)*Math.sqrt(c.temperatureK/293.15);
  const effectiveLs=1/(1/c.pumpHeLs+1/conductanceHeLs);
  const perSccm=1013.25/60000*c.temperatureK/273.15;
  const pressureTorr=(c.flowSccm*perSccm+c.outgasMbarLs)/effectiveLs/1.333223684;
  const maximumSccm=Math.max(0,(c.targetTorr*1.333223684*effectiveLs-c.outgasMbarLs)/perSccm);
  return {conductanceHeLs,effectiveLs,pressureTorr,maximumSccm,withinScenarioTarget:pressureTorr<=c.targetTorr,assumptions:c,
    limitations:['Молекулярное течение, короткая труба','Скорость насоса He задана пользователем','Спицы, локальные переходы и утечки не рассчитаны','Это не аппаратная блокировка']};
}
function inletThermalEstimate(o){
  const c=Object.assign({massKg:.03,cpJkgK:900,areaM2:.005,emissivity:.3,hWm2K:5,temperatureK:473.15,ambientK:298.15,rampKmin:10,conductionW:0},o||{});
  for(const [k,v]of Object.entries(c))if(!Number.isFinite(v)||v<0)throw new Error('Недопустимый параметр '+k);
  if(!(c.temperatureK>0&&c.ambientK>0&&c.emissivity<=1))throw new Error('Температура/излучательная способность');
  const rampW=c.massKg*c.cpJkgK*c.rampKmin/60,radiationW=c.emissivity*5.670374419e-8*c.areaM2*(c.temperatureK**4-c.ambientK**4),convectionW=c.hWm2K*c.areaM2*(c.temperatureK-c.ambientK);
  return {rampW,radiationW,convectionW,totalW:rampW+radiationW+convectionW+c.conductionW,assumptions:c,validated:false};
}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-engineering.js");
