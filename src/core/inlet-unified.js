/* Этап 4: сеть A и тепловой автомат используют одно состояние.
   Модель сценарная, без подключения аппаратных датчиков. */
class QXUnifiedInletController extends QXInletController{
  constructor(options={}){
    const {network={},...base}=options;super(base);const c=this.config;
    this.networkModel=QXInletEvidence.build(Object.assign({flowSccm:c.flowSccm,totalCarrierSccm:c.totalCarrierSccm,pumpHeLs:c.pumpHeLs,sourceVolumeL:c.volumeL,backgroundMbarLs:c.outgasMbarLs,temperatureK:c.temperatureK},network));
    // Совпадение дозы, температуры и насоса с автоматом обязательно.
    for(const k of ['flowSccm','totalCarrierSccm','pumpHeLs','temperatureK'])if(this.networkModel.options[k]!==c[k])throw new Error('Inconsistent network and controller');
    if(this.networkModel.options.sourceVolumeL!==c.volumeL)throw new Error('Inconsistent source volume');
    this.forecast=QXVacuumNetwork.steady(this.networkModel.config);this.forecastRegime=QXVacuumNetwork.regime(this.networkModel.config,this.forecast.pressuresMbar,c.temperatureK);
    this.vacuum.pressureTorr=Math.max(...this.forecast.pressuresMbar.slice(1))/1.333223684;
    this.state.pressuresMbar=Array(4).fill(c.initialTorr*1.333223684);this.state.pressureValid=true;this.config.network=this.networkModel.options;
    this.hotValveK=298.15;this.hotValveEnergy={inputJ:0,lossJ:0,storedJ:0,residualJ:0};
    this.gasBalance={initialMbarL:this.inventory(),injectedMbarL:0,pumpedMbarL:0,residualMbarL:0,relativeResidual:0};
    this.state.pressureMbar=Math.max(...this.state.pressuresMbar.slice(1));
  }
  setHardwareInputs(packet){this.hardwareInputs=Object.assign({},packet);const h=QXDesignSafety.evaluate(this.hardwareInputs,this.state.timeS,this.state.valveOpen);if(!h.ok)this.trip(h.reason);return h;}
  trip(reason){this.hotValvePowerW=0;return super.trip(reason);}
  ready(){return super.ready()&&(this.hotValveK===undefined||this.hotValveK>=this.config.minimumLineC+273.15);}
  inventory(){return this.state.pressuresMbar.reduce((v,p,i)=>v+p*this.networkModel.config.nodes[i].volumeL,0);}
  faultReason(signals){
    if(this.hardwareInputs){const h=QXDesignSafety.evaluate(this.hardwareInputs,this.state.timeS,this.state.valveOpen);if(!h.ok)return h.reason;}
    if(this.hotValveK>483.15)return 'hotValveTemperature';
    const base=super.faultReason(signals);if(base)return base;if(!this.networkModel)return null;
    if(this.networkModel.geometry.channelChecks?.allValid===false)return 'channelGeometry';
    const p=this.state.pressuresMbar;if(!Array.isArray(p)||p.length!==4||p.some(x=>!Number.isFinite(x)||x<0))return 'invalidSensorValue';
    if(this.state.pressureValid===false)return 'invalidNetworkState';
    if(p.slice(1).some(x=>x>this.config.targetTorr*1.333223684))return 'overpressure';
    if(this.forecastRegime.some(e=>!e.molecular))return 'predictedMolecularRegime';
    if(QXVacuumNetwork.regime(this.networkModel.config,p,this.config.temperatureK).some(e=>!e.molecular))return 'outsideMolecularRegime';
    return null;
  }
  step(dt,signals){
    if(!Number.isFinite(dt)||dt<0||dt>60)throw new Error('Invalid control interval (0..60 s)');if(signals)this.updateSignals(signals);let left=dt;
    try{while(left>0){const h=Math.min(left,.25),s=this.state,c=this.config;const before=this.faultReason(this.signals);if(before)this.trip(before);
      const powers=this.heatingPowers(h),th=QXInletThermal.advance(s.temperaturesK,powers,h,this.thermal);s.temperaturesK=th.temperaturesK;this.energy.inputJ+=th.inputJ;this.energy.lossJ+=th.lossJ;this.energy.storedJ+=th.storedJ;this.energy.residualJ+=th.balanceResidualJ;
      if(s.pressureValid){
        const reg=QXVacuumNetwork.regime(this.networkModel.config,s.pressuresMbar,c.temperatureK);
        if(reg.some(e=>!e.molecular)){s.pressureValid=false;this.trip('outsideMolecularRegime');}
        else{const original=this.networkModel.config,active={nodes:original.nodes.map((n,i)=>Object.assign({},n,{loadMbarLs:i===0?(s.valveOpen?QXInletFlow.sccmToThroughput(c.flowSccm,c.temperatureK):0):n.loadMbarLs,speedLs:this.signals.powerOK&&this.signals.pumpReady?n.speedLs:0})),edges:original.edges};
          const next=QXVacuumNetwork.advance(active,s.pressuresMbar,h);if(next.balance.relativeResidual>1e-8)throw new Error('Network gas balance exceeded tolerance');s.pressuresMbar=next.pressuresMbar;s.pressureMbar=Math.max(...s.pressuresMbar.slice(1));
          const b=this.gasBalance;b.injectedMbarL+=next.balance.injectedMbarL;b.pumpedMbarL+=next.balance.pumpedMbarL;b.residualMbarL=this.inventory()-b.initialMbarL-b.injectedMbarL+b.pumpedMbarL;b.relativeResidual=Math.abs(b.residualMbarL)/Math.max(b.initialMbarL,b.injectedMbarL,b.pumpedMbarL,1e-30);
          if(QXVacuumNetwork.regime(active,s.pressuresMbar,c.temperatureK).some(e=>!e.molecular)){s.pressureValid=false;this.trip('outsideMolecularRegime');}
        }
      }
      const tv=this.hotValveK,ambient=298.15,cap=200,target=Math.min(c.lineTargetC+273.15,ambient+c.rampKmin*s.timeS/60),loss=5.670374419e-8*.3*.0065*(tv**4-ambient**4)+(.0325+.015)*(tv-ambient),pv=this.armed&&!s.fault?Math.min(60,Math.max(0,c.heaterBudgetW-powers[0]-powers[1]),Math.max(0,2*(target-tv)+loss+(target<c.lineTargetC+273.15?cap*c.rampKmin/60:0))):0;
      this.hotValveK+=(pv-loss)*h/cap;this.hotValvePowerW=pv;const ve=this.hotValveEnergy;ve.inputJ+=pv*h;ve.lossJ+=loss*h;ve.storedJ+=cap*(this.hotValveK-tv);ve.residualJ=ve.inputJ-ve.lossJ-ve.storedJ;
      s.timeS+=h;s.heaterPowersW=powers;const after=this.faultReason(this.signals);if(after)this.trip(after);if(this.armed&&!s.fault)s.phase=s.valveOpen?'RUNNING':(this.ready()?'READY':'WARMING');left-=h;
    }}catch(e){this.state.pressureValid=false;this.trip('solverFailure');throw e;}return this.snapshot();
  }
  snapshot(){const s=super.snapshot(),p=this.state.pressuresMbar,valid=Array.isArray(p)&&p.length===4&&p.every(x=>Number.isFinite(x)&&x>=0);return Object.assign(s,{hotValveTemperatureC:this.hotValveK===undefined?null:this.hotValveK-273.15,hotValvePowerW:this.hotValvePowerW||0,hotValveEnergy:this.hotValveEnergy?Object.assign({},this.hotValveEnergy):null,pressureValid:this.state.pressureValid&&valid,pressuresTorr:valid?p.map(x=>x/1.333223684):[null,null,null,null],gasBalance:this.gasBalance?Object.assign({},this.gasBalance):null,minimumKn:this.networkModel&&valid&&this.state.pressureValid?Math.min(...QXVacuumNetwork.regime(this.networkModel.config,p,this.config.temperatureK).map(e=>e.knudsen)):null});}

}
function simulateUnifiedInletPreparation(options){const model=new QXUnifiedInletController(options),samples=[model.snapshot()];if(model.arm())for(let i=0;i<7200&&!model.state.fault;i++){model.step(.5);if(i%10===9||model.ready())samples.push(model.snapshot());if(model.ready())break;}return {model,samples,ready:model.ready(),assumptions:model.config,limitations:['Scenario sensors and initial high vacuum, not a hardware pump-down','Isothermal He network; no atmospheric flow, sorption or gas-dependent pump curve','Lumped temperatures, not sample temperature or a spatial map','Volumes, conductances and pump parameters require physical validation']};}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-unified.js");
