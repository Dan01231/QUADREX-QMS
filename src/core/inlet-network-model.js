/* Сценарная сеть A после дозирования. Размеры трубы сверяются с 3D;
   свободные объёмы, C межкамерных трактов и S насоса НЕ измерены.
   Прямая чистая труба даёт оценку проводимости, а не паспорт изгиба. */
const QXInletEvidence=Object.freeze({
  geometry(){return Object.assign({transferBoreMm:4.572,transferLengthMm:322.73233387533577,pumpBoreMm:16.128,pumpLengthMm:21,bellowsDiameterMm:33,bellowsLengthMm:39},window.QXInletGeometry||{});},
  pipeConductance(dMm,lengthMm,temperatureK=293.15){
    return inletVacuumEstimate({dMm,lengthMm,pumpHeLs:80,temperatureK,flowSccm:0}).conductanceHeLs;
  },
  registry(){const g=this.geometry();return [
    {id:'transferGeometry',status:'geometry',value:{diameterMm:g.transferBoreMm,lengthMm:g.transferLengthMm},origin:'src/model3d/units/inlet-a.js transferLine; mesh centerline, not a manufacturing drawing'},
    {id:'pumpGeometry',status:'geometry',value:{diameterMm:g.pumpBoreMm,lengthMm:g.pumpLengthMm},origin:'src/model3d/units/housing.js pumpPort; nominal bore'},
    {id:'transferConductance',status:'calculated',origin:'Isothermal clean straight-tube approximation; bends and fittings not characterized'},
    {id:'chamberConductance',status:'scenario',origin:'User effective conductance; lens and electrode restrictions require measurement'},
    {id:'freeVolumes',status:'scenario',origin:'Source volume from user, analyzer 0.8 L, detector 0.15 L; not extracted vacuum free volume'},
    {id:'pumpHeSpeed',status:'scenario',origin:'User constant He speed; no S(P), compression or forevacuum passport'},
    {id:'leaksOutgassing',status:'scenario',origin:'Independent per-chamber background loads; temperature dependence not calibrated'},
    {id:'hardwareAndAnalyticalValidation',status:'unverified',origin:'No leak test, pump passport, temperature map, blank or reference spectra'},
    {id:'magneticBranch',status:'excluded',origin:'No justified transverse field in baseline EI transport'}
  ];},
  build(options={}){
    const o=Object.assign({flowSccm:.01,totalCarrierSccm:1,pumpHeLs:80,sourceVolumeL:.15,chamberConductanceLs:80,lineFactor:1,backgroundMbarLs:1e-6,temperatureK:293.15},options),g=this.geometry();
    for(const k of ['pumpHeLs','sourceVolumeL','chamberConductanceLs','lineFactor','temperatureK'])if(!Number.isFinite(o[k])||o[k]<=0)throw new Error('Invalid inlet network parameter');
    if(o.lineFactor>1||!Number.isFinite(o.backgroundMbarLs)||o.backgroundMbarLs<0)throw new Error('Invalid inlet background or correction');
    const split=QXInletFlow.split(o.totalCarrierSccm,o.flowSccm),q=QXInletFlow.sccmToThroughput(o.flowSccm,o.temperatureK),cp=this.pipeConductance(g.pumpBoreMm,g.pumpLengthMm,o.temperatureK),speed=1/(1/o.pumpHeLs+1/cp),cl=this.pipeConductance(g.transferBoreMm,g.transferLengthMm,o.temperatureK)*o.lineFactor;
    const config={nodes:[{id:'line',volumeL:Math.PI*g.transferBoreMm**2/4*g.transferLengthMm/1e6,speedLs:0,loadMbarLs:q},{id:'source',volumeL:o.sourceVolumeL,speedLs:0,loadMbarLs:o.backgroundMbarLs},{id:'analyzer',volumeL:.8,speedLs:speed,loadMbarLs:o.backgroundMbarLs},{id:'detector',volumeL:.15,speedLs:0,loadMbarLs:o.backgroundMbarLs}],edges:[{id:'line-source',a:'line',b:'source',conductanceLs:cl,diameterMm:g.transferBoreMm},{id:'source-analyzer',a:'source',b:'analyzer',conductanceLs:o.chamberConductanceLs,diameterMm:g.bellowsDiameterMm},{id:'analyzer-detector',a:'analyzer',b:'detector',conductanceLs:o.chamberConductanceLs,diameterMm:g.bellowsDiameterMm}]};
    QXVacuumNetwork.compile(config);return {config,options:o,geometry:g,split,conductanceLineLs:cl,effectivePumpLs:speed,registry:this.registry(),limitations:['Isothermal He at specified temperature; no atmospheric inlet segment','Constant molecular conductances, no gas-dependent pump curve','Volumes, inter-chamber conductance and background are scenarios','Integrated scenario network and controller; no hardware connection','No proof of pressure-vessel integrity, sample purity or analytical performance']};
  },
  evaluate(options={}){
    const model=this.build(options),steady=QXVacuumNetwork.steady(model.config),regime=QXVacuumNetwork.regime(model.config,steady.pressuresMbar,model.options.temperatureK),initial=Array(4).fill(1e-6*1.333223684),transient=QXVacuumNetwork.advance(model.config,initial,10),pressuresTorr=steady.pressuresMbar.map(p=>p/1.333223684),pressureOK=pressuresTorr.slice(1).every(p=>p<=1e-5),molecular=regime.every(e=>e.molecular);
    return Object.assign(model,{steady,regime,transient,pressuresTorr,pressureOK,molecular,withinScenario:pressureOK&&molecular,physicallyValidated:false});
  }
});
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-network-model.js");
