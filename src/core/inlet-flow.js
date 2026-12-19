/* Сценарная, однообъёмная модель A: P в мбар, V в л, S в л/с,
   Q в мбар·л/с. Изотермический идеальный газ, постоянные C и S.
   Не модель всей газовой сети и не паспорт насоса. */
const QXInletFlow = Object.freeze({
  sccmToThroughput(flow,temperatureK=293.15){
    if(!Number.isFinite(flow)||flow<0||!Number.isFinite(temperatureK)||temperatureK<=0)throw new Error('Invalid standard flow / temperature');
    const q=flow*1013.25/60000*temperatureK/273.15;if(!Number.isFinite(q))throw new Error("Gas-load overflow");return q;
  },
  advance(p,volume,speed,q,dt){
    for(const v of [p,speed,q,dt])if(!Number.isFinite(v)||v<0)throw new Error('Invalid vacuum state');
    if(!Number.isFinite(volume)||volume<=0)throw new Error('Invalid vacuum volume');
    if(speed===0){const value=p+q*dt/volume;if(!Number.isFinite(value))throw new Error("Pressure overflow");return value;}
    const alpha=speed*dt/volume;
    const value=p*Math.exp(-alpha)+q/speed*(-Math.expm1(-alpha));if(!Number.isFinite(value)||value<0)throw new Error("Nonphysical pressure result");return value;
  },
  split(total,toSource){
    if(!Number.isFinite(total)||!Number.isFinite(toSource)||total<0||toSource<0||toSource>total)throw new Error('Source flow exceeds total carrier flow');
    return {sourceSccm:toSource,exhaustSccm:total-toSource,fraction:total===0?0:toSource/total};
  },
  knudsen(pMbar,dMm,temperatureK=293.15){
    if(!Number.isFinite(pMbar)||pMbar<0||!Number.isFinite(dMm)||dMm<=0||!Number.isFinite(temperatureK)||temperatureK<=0)throw new Error('Invalid molecular-flow inputs');
    return pMbar===0?Infinity:1.380649e-23*temperatureK/(Math.SQRT2*Math.PI*(.26e-9)**2*pMbar*100)/(dMm/1000);
  }
});
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-flow.js");
