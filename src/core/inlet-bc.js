/* Independent educational B/C models. SI gas laws, pressures in mbar, volumes L.
   Catalogue speed is not a measured installed pump curve. No ionization yield prediction. */
const QXBCPhysics=Object.freeze({
  defaultsB:Object.freeze({volumeL:.80,roughSpeedLs:.8,roughBaseMbar:.02,turboSpeedLs:10,outgasMbarLs:1e-7,sourceMbar:1e-6,sourceVolumeL:.15,sampleLoadMbarLs:1e-5,sourceSpeedLs:10,gateLimitMbar:1e-5,cupDiameterMm:4,apertureMm:4.956,travelMm:200,requiredTravelMm:165,maximumC:300}),
  defaultsC:Object.freeze({diameterMm:.15,lengthMm:100,temperatureK:293.15,ambientMbar:1013.25,roughSpeedLs:.8,roughBaseMbar:.02,stage2SpeedLs:30,analyzerSpeedLs:10,skimmer1Mm:.2,skimmer2Mm:.3,liquidULmin:1,backgroundMbarLs:3e-6,sourceKV:3.5,temperatureC:200}),
  positive(x,allowZero=false){if(!Number.isFinite(x)||(allowZero?x<0:x<=0))throw new RangeError('Finite positive value required');return x;},
  molecularOrifice(dMm,T=293.15){this.positive(dMm);this.positive(T);return 11.6*Math.PI*(dMm/10)**2/4*Math.sqrt(T/293.15);},
  chokedThroughput(dMm,pMbar=1013.25,T=293.15){
    this.positive(dMm);this.positive(pMbar,true);this.positive(T);const gamma=1.4,Rs=8.314462618/.0280134,A=Math.PI*(dMm/1000)**2/4;
    // Ideal thin aperture, Cd=1. Conservative gas-load envelope, not long-capillary calibration.
    const mdot=A*pMbar*100*Math.sqrt(gamma/(Rs*T))*(2/(gamma+1))**((gamma+1)/(2*(gamma-1)));
    return mdot*Rs*T*10;
  },
  api(options={}){
    const o={...this.defaultsC,...options};for(const[k,v]of Object.entries(o))this.positive(v,k==='liquidULmin'||k==='backgroundMbarLs');
    if(o.temperatureK>700||o.temperatureC>350||o.sourceKV>5||o.diameterMm>1||o.liquidULmin>100)throw new RangeError('Outside C scenario domain');
    const qCap=this.chokedThroughput(o.diameterMm,o.ambientMbar,o.temperatureK),qLiquid=o.liquidULmin*1e-6/60/0.01801528*8.314462618*o.temperatureK*10; // all water evaporated/captured: upper envelope
    const qIn=qCap+qLiquid,p1=o.roughBaseMbar+qIn/o.roughSpeedLs;
    // Add molecular + choked bounds at the first skimmer; transitional flow not treated as pure molecular.
    const k12=this.molecularOrifice(o.skimmer1Mm,o.temperatureK)+this.chokedThroughput(o.skimmer1Mm,1,o.temperatureK),c23=this.molecularOrifice(o.skimmer2Mm,o.temperatureK);
    // Exact two-node mass balance: q12=k12*(p1-p2), q23=c23*(p2-pa).
    const aa=k12+o.stage2SpeedLs+c23,bb=-c23,dd=o.analyzerSpeedLs+c23,det=aa*dd-bb*bb;
    const p2=(k12*p1*dd+c23*o.backgroundMbarLs)/det,pa=(aa*o.backgroundMbarLs+c23*k12*p1)/det;
    const q12=k12*(p1-p2),q23=c23*(p2-pa),residual=Math.abs(q12+o.backgroundMbarLs-o.stage2SpeedLs*p2-o.analyzerSpeedLs*pa);
    const lambdaMm=.068*o.temperatureK/293.15/p2,kn=lambdaMm/o.skimmer2Mm;
    const waterW=o.liquidULmin/60*2.26,heaterMinimumW=waterW+10;
    const checks={
      analyzer:pa/1.333223684<=1e-5,
      stage1:p1<10,
      kn:kn>=10,
      heat:heaterMinimumW<40,
      rough:o.roughSpeedLs<=1.72,
      turbo:o.stage2SpeedLs<=67,
      analyzerPump:o.analyzerSpeedLs<=17.7
    };
    const limits=Object.keys(checks).filter(k=>!checks[k]);
    return {options:o,qCapMbarLs:qCap,qLiquidMbarLs:qLiquid,qInMbarLs:qIn,p1Mbar:p1,p2Mbar:p2,analyzerMbar:pa,analyzerTorr:pa/1.333223684,q12MbarLs:q12,q23MbarLs:q23,balanceResidual:residual,knFinal:kn,heaterMinimumW,limits,withinScenario:limits.length===0,model:'conservative-load-envelope',hardwareQualified:false,ionTransmissionPredicted:false};
  },
  pumpdown(p0,dt,speed,volume,load=0,base=0){for(const v of[p0,dt,load,base])this.positive(v,true);this.positive(speed);this.positive(volume);const eq=base+load/speed;return eq+(p0-eq)*Math.exp(-speed*dt/volume);},
  gateCheck(pLock,pSource,probeRetracted=true,doorClosed=true){for(const v of[pLock,pSource])this.positive(v,true);return probeRetracted===true&&doorClosed===true&&pLock<=1e-5&&Math.abs(pLock-pSource)<=1e-5;},
  evaluateB(options={}){const o={...this.defaultsB,...options};for(const v of Object.values(o))this.positive(v);const mixed=(o.sourceMbar*o.sourceVolumeL+o.gateLimitMbar*o.volumeL)/(o.sourceVolumeL+o.volumeL),run=o.sourceMbar+(o.outgasMbarLs+o.sampleLoadMbarLs)/o.sourceSpeedLs;
    const checks={
      equalization:mixed/1.333223684<1e-5,
      run:run/1.333223684<1e-5,
      lock:o.outgasMbarLs/o.turboSpeedLs<o.gateLimitMbar,
      cup:o.cupDiameterMm<o.apertureMm,
      travel:o.requiredTravelMm<=o.travelMm,
      temperature:o.maximumC<=300,
      rough:o.roughSpeedLs<=1.72,
      turbo:o.turboSpeedLs<=67
    };
    const limits=Object.keys(checks).filter(k=>!checks[k]);
    return {options:o,mixingPressureMbar:mixed,runPressureMbar:run,equilibriumLockMbar:o.outgasMbarLs/o.turboSpeedLs,clearanceMm:(o.apertureMm-o.cupDiameterMm)/2,strokeMarginMm:o.travelMm-o.requiredTravelMm,limits,withinScenario:limits.length===0,hardwareQualified:false};}
});
class QXBController{
  constructor(options={}){this.options={...QXBCPhysics.defaultsB,...options};this.assessment=QXBCPhysics.evaluateB(this.options);this.state={phase:'SEALED',pLockMbar:1013.25,gateOpen:false,probeInserted:false,doorOpen:false,hot:false,roughValveOpen:false,turboValveOpen:false,timeS:0,fault:null};}
  trip(reason){this.state.fault=reason;this.state.phase='FAULT';this.state.hot=false;this.state.roughValveOpen=false;this.state.turboValveOpen=false;if(!this.state.probeInserted)this.state.gateOpen=false;return false;}
  step(dt,signals={}){QXBCPhysics.positive(dt,true);if(dt>60)throw new RangeError('Time step exceeds 60 s');const s=this.state,o=this.options;if(s.fault)return {...s};if(signals.pumpReady===false||signals.coverClosed===false){this.trip(signals.pumpReady===false?'pump':'cover');return {...s};}if(s.doorOpen){this.trip('door');return {...s};}for(const k of ['pumpReady','coverClosed'])if(signals[k]!==undefined&&typeof signals[k]!=='boolean'){this.trip('signal');return {...s};}s.timeS+=dt;
    if(s.phase==='SEALED'||s.phase==='ROUGH'){s.phase='ROUGH';s.roughValveOpen=true;s.turboValveOpen=false;s.pLockMbar=QXBCPhysics.pumpdown(s.pLockMbar,dt,o.roughSpeedLs,o.volumeL,o.outgasMbarLs,o.roughBaseMbar);if(s.pLockMbar<=.05){s.phase='HIGH_VACUUM';s.roughValveOpen=false;s.turboValveOpen=true;}}
    else if(s.phase==='HIGH_VACUUM'){s.pLockMbar=QXBCPhysics.pumpdown(s.pLockMbar,dt,o.turboSpeedLs,o.volumeL,o.outgasMbarLs);if(s.pLockMbar<=o.gateLimitMbar)s.phase='READY';}
    return {...s};
  }
  openGate(){const s=this.state;if(!this.assessment.withinScenario||s.fault||s.phase!=='READY'||!QXBCPhysics.gateCheck(s.pLockMbar,this.options.sourceMbar,!s.probeInserted,!s.doorOpen))return false;s.gateOpen=true;return true;}
  insert(){const s=this.state;if(s.fault||!s.gateOpen||s.doorOpen)return false;s.probeInserted=true;s.phase='ANALYZE';s.hot=true;return true;}
  retract(){const s=this.state;s.hot=false;s.probeInserted=false;if(s.fault)s.gateOpen=false;else s.phase='READY';return true;}
  closeGate(){if(this.state.probeInserted)return false;this.state.gateOpen=false;return true;}
  seal(){if(this.state.gateOpen||this.state.probeInserted||this.state.hot||this.state.fault)return false;this.state.doorOpen=false;this.state.phase='SEALED';return true;}
  vent(){if(this.state.gateOpen||this.state.probeInserted||this.state.hot)return false;this.state.roughValveOpen=false;this.state.turboValveOpen=false;this.state.pLockMbar=1013.25;this.state.phase='SEALED';this.state.doorOpen=true;return true;}
}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-bc.js");
