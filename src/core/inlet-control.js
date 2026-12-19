/* Программный автомат сценария A, НЕ аппаратный интерлок.
   Разрешение выдаётся только после расчёта; отказ защёлкивается до сброса.
   C,S,Q постоянны; датчики моделируются, а не читаются с прибора. */
class QXInletController {
  constructor(options){
    this.config=Object.assign({flowSccm:.01,totalCarrierSccm:1,pumpHeLs:80,volumeL:.15,outgasMbarLs:1e-6,targetTorr:1e-5,initialTorr:1e-6,temperatureK:293.15,targetC:200,lineTargetC:195,minimumLineC:190,maximumC:250,rampKmin:10,powerFurnaceW:40,powerLineW:25,heaterBudgetW:65,maxSensorAgeS:.5},options||{});   /* 1.41: heaterBudgetW — общий бюджет нагрева от шины 24 В (LRS-100-24): печь и переход в приоритете, горячий клапан получает остаток */
    const c=this.config;
    for(const [k,v]of Object.entries(c))if(k!=='thermal'&&(!Number.isFinite(v)||v<0))throw new Error('Invalid inlet option '+k);
    for(const k of ['volumeL','targetTorr','temperatureK','rampKmin','pumpHeLs'])if(c[k]<=0)throw new Error('Zero inlet option '+k);
    if(c.minimumLineC>c.lineTargetC||c.lineTargetC>c.targetC||c.targetC>=c.maximumC||c.lineTargetC>=c.maximumC)throw new Error('Incompatible temperature limits');
    QXInletFlow.split(c.totalCarrierSccm,c.flowSccm);
    this.thermal=QXInletThermal.parameters(c.thermal);
    if(c.targetC+273.15<this.thermal.ambientK)throw new Error('Target below ambient');
    this.vacuum=inletVacuumEstimate({flowSccm:c.flowSccm,pumpHeLs:c.pumpHeLs,temperatureK:c.temperatureK,outgasMbarLs:c.outgasMbarLs,targetTorr:c.targetTorr});
    this.state={timeS:0,pressureMbar:c.initialTorr*1.333223684,temperaturesK:[this.thermal.ambientK,this.thermal.ambientK],phase:'OFF',fault:null,valveOpen:false,heaterPowersW:[0,0],sourceEnabled:false};
    this.events=[];this.energy={inputJ:0,lossJ:0,storedJ:0,residualJ:0};this.armed=false;this.signals=this.defaultSignals();
  }
  defaultSignals(){return {powerOK:true,pumpReady:true,pressureSensorOK:true,temperatureSensorOK:true,doorClosed:true,sensorAgeS:0};}
  faultReason(signals){
    const s=signals,c=this.config,y=this.state;
    for(const k of ['powerOK','pumpReady','pressureSensorOK','temperatureSensorOK','doorClosed'])if(s[k]!==true)return k;
    if(!Number.isFinite(s.sensorAgeS)||s.sensorAgeS<0||s.sensorAgeS>c.maxSensorAgeS)return 'staleSensor';
    if(!Number.isFinite(y.pressureMbar)||y.pressureMbar<0||y.temperaturesK.some(v=>!Number.isFinite(v)||v<=0))return 'invalidSensorValue';
    if(Math.max(...y.temperaturesK)>=c.maximumC+273.15)return 'overtemperature';
    if(y.pressureMbar>c.targetTorr*1.333223684)return 'overpressure';
    if(this.vacuum.pressureTorr>c.targetTorr)return 'predictedGasOverload';
    if(QXInletFlow.knudsen(y.pressureMbar,16.128,c.temperatureK)<10)return 'outsideMolecularRegime';
    return null;
  }
  trip(reason){
    const s=this.state;if(!s.fault)this.events.push({timeS:s.timeS,event:'TRIP',reason});
    s.fault=s.fault||reason;s.phase='FAULT';s.valveOpen=false;s.sourceEnabled=false;s.heaterPowersW=[0,0];this.armed=false;return false;
  }
  arm(signals){
    this.signals=Object.assign(this.defaultSignals(),signals||{});
    if(this.state.fault)return false;
    const reason=this.faultReason(this.signals);if(reason)return this.trip(reason);
    this.armed=true;this.state.phase='WARMING';this.events.push({timeS:this.state.timeS,event:'ARM'});return true;
  }
  ready(){const s=this.state,c=this.config;return this.armed&&!s.fault&&!this.faultReason(this.signals)&&s.temperaturesK[0]>=c.targetC+273.15-2&&s.temperaturesK[1]>=c.minimumLineC+273.15;}
  open(){
    const why=this.faultReason(this.signals);if(why)return this.trip(why);
    if(!this.ready())return false;
    this.state.valveOpen=true;this.state.sourceEnabled=true;this.state.phase='RUNNING';this.events.push({timeS:this.state.timeS,event:'OPEN'});return true;
  }
  close(){const s=this.state;if(s.valveOpen)this.events.push({timeS:s.timeS,event:'CLOSE'});s.valveOpen=false;s.sourceEnabled=false;if(!s.fault)s.phase=this.ready()?'READY':(this.armed?'WARMING':'OFF');}
  clearFault(signals){
    this.signals=Object.assign(this.defaultSignals(),signals||{});
    if(this.faultReason(this.signals))return false;
    this.close();this.state.fault=null;this.state.phase='OFF';this.armed=false;this.events.push({timeS:this.state.timeS,event:'RESET'});return true;
  }
  updateSignals(signals){this.signals=Object.assign({},this.signals,signals);const why=this.faultReason(this.signals);if(why)this.trip(why);return !why;}
  heatingPowers(h){
    const s=this.state,c=this.config;
      let powers=[0,0];
      if(this.armed&&!s.fault){
        const furnaceGoal=Math.min(c.targetC+273.15,this.thermal.ambientK+c.rampKmin/60*(s.timeS+h));
        const lineGoal=Math.min(c.lineTargetC+273.15,furnaceGoal-5);
        const goals=[furnaceGoal,Math.max(this.thermal.ambientK,lineGoal)],loss=QXInletThermal.losses(goals,this.thermal),exchange=this.thermal.couplingWK*(goals[0]-goals[1]);
        powers=goals.map((v,i)=>Math.min(i?c.powerLineW:c.powerFurnaceW,Math.max(0,2*(v-s.temperaturesK[i])+loss[i]+(i?-exchange:exchange)+(v<(i?c.lineTargetC:c.targetC)+273.15?(i?this.thermal.lineCapacityJK:this.thermal.furnaceCapacityJK)*c.rampKmin/60:0))));
      }
    return powers;
  }
  step(dt,signals){
    if(!Number.isFinite(dt)||dt<0||dt>60)throw new Error('Invalid control interval (0..60 s)');
    if(signals)this.updateSignals(signals);
    let left=dt;
    while(left>0){
      const h=Math.min(left,.25),s=this.state,c=this.config;const why=this.faultReason(this.signals);if(why)this.trip(why);
      const powers=this.heatingPowers(h);
      const thermal=QXInletThermal.advance(s.temperaturesK,powers,h,this.thermal);
      s.temperaturesK=thermal.temperaturesK;this.energy.inputJ+=thermal.inputJ;this.energy.lossJ+=thermal.lossJ;this.energy.storedJ+=thermal.storedJ;this.energy.residualJ+=thermal.balanceResidualJ;
      const q=c.outgasMbarLs+(s.valveOpen?QXInletFlow.sccmToThroughput(c.flowSccm,c.temperatureK):0);
      const speed=this.signals.powerOK&&this.signals.pumpReady?this.vacuum.effectiveLs:0;
      s.pressureMbar=QXInletFlow.advance(s.pressureMbar,c.volumeL,speed,q,h);s.timeS+=h;s.heaterPowersW=powers;
      const after=this.faultReason(this.signals);if(after)this.trip(after);
      if(this.armed&&!s.fault)s.phase=s.valveOpen?'RUNNING':(this.ready()?'READY':'WARMING');
      left-=h;
    }
    return this.snapshot();
  }
  snapshot(){return {timeS:this.state.timeS,pressureTorr:this.state.pressureMbar/1.333223684,temperaturesC:this.state.temperaturesK.map(t=>t-273.15),phase:this.state.phase,fault:this.state.fault,valveOpen:this.state.valveOpen,sourceEnabled:this.state.sourceEnabled,heaterPowersW:this.state.heaterPowersW.slice()};}
}
function simulateInletPreparation(options){
  const model=new QXInletController(options),samples=[model.snapshot()];
  if(model.arm())for(let i=0;i<2400&&!model.state.fault;i++){model.step(.5);if(i%10===9||model.ready())samples.push(model.snapshot());if(model.ready())break;}
  return {model,samples,ready:model.ready(),assumptions:model.config,limitations:['Scenario simulation, no hardware sensor connection','Lumped temperatures, not a spatial map or measured sample temperature','Fixed molecular conductance and pump speed','No guarantee of chemical compatibility or analyte recovery']};
}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-control.js");
