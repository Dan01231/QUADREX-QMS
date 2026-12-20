/** Геометрическая приёмка жгутов на собранной сцене.
 * Для обеих точек каждой жилы проверяем ближайшую грань и тип ответной детали.
 * Собственная изоляция, подписи и невидимые варианты головки исключены.
 * Допуск 0,05 мм. Проверка касается посадки, электрическая схема не моделируется. */
import {launchOptions} from './lib/browser.mjs';
import {checkGauges} from './lib/check-gauges.mjs';
import {checkHelium} from './lib/check-helium.mjs';
import {checkNitrogen} from './lib/check-nitrogen.mjs';
import {checkColumn} from './lib/check-column.mjs';
import {checkCabinet,checkDSub} from './lib/check-cabinet.mjs';
import {checkFittings} from './lib/check-fittings.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../../',import.meta.url));
const url=process.env.QUADREX_TEST_URL||new URL('../../dist/control_panel.html',import.meta.url).href;
const modes=process.env.QX_MODES||'ABCD';
const out=path.join(root,'validation/current');
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch(launchOptions());
const checks=[];
let failed=false;
try{
  for(const mode of modes){
    const p=await browser.newPage({viewport:{width:1350,height:870}});
    p.setDefaultTimeout(180000);
    const faults=[];p.on('pageerror',e=>faults.push(e.message));
    await p.addInitScript(()=>localStorage.setItem('quadrex.settings.v1',JSON.stringify({shadows:false,aa:true,pixelRatio:1})));
    const nav=await p.goto(url+'#inlet-'+mode);
    const buildHash=createHash('sha256').update(await nav.body()).digest('hex');
    await p.waitForFunction(mode=>window.__qxSessionRestored&&window._qx3d?.wiringState&&window.QXInlets?.mode===mode&&_qx3d.environmentState().frames>0,mode);
    const result=await p.evaluate(mode=>{
      const a=_qx3d,assembly=a.getAssembly(),T=THREE,tol=.005,issues=[];
      const check=(ok,msg)=>{if(!ok)issues.push(msg);};
      // Независимый перечень цепей. Нулевая дистанция до стенки, соседнего
      // провода или оболочки ещё не доказывает попадания жилы на нужный зажим.
      const tc=[
        ['turboMotorLead',3,'turboMotorWinding','tcPhasePin'],['tcX3Tail',15,'tcX3Stem','tcContactPad'],
        ['tcCanTail',4,'turboPvCanPin','tcContactPad'],['tcLedTail',6,'tcLedDriver','tcContactPad']
      ];
      const commonPins=[
        ['feedTailCore',6,'feedThroughStud','feedSocket'],['lensLead',1,'feedThroughStud','lensCenterElectrode'],
        ['detectorDynode',1,'dynodeFeedPin','dynodePin'],['detectorMultiplier',1,'multiplierFeedPin','multiplierPin'],
        ['detectorSignal',1,'bncSignalPin','collectorPin'],
        ['rfPanelLead',4,'rfThroughPin','rfBulkheadPin'],['rfRodLead',4,'rfRodTerminal','rfThroughPin'],
        ['standFuseElement',1,'standFuseCap','standFuseCap'],['standFuseIn',1,'standSocketPin','standFuseCap'],
        ['standFuseOut',1,'standFuseCap','acInputBlade'],['standInputJoin',1,'standSocketPin','acInputBlade'],
        ['standEarthJoin',1,'standSocketPin','acInputBlade'],['pumpCaseBond',1,'groundTerminal','pumpOutletBlade'],
        ['mvpFuseWire',1,'mvpFuseCap','mvpFuseCap'],['standLampLead',2,'standJunctionBoard','standIndicatorPost'],
        ['standMainsCableCore',3,'mainsPlugC13Contact','standTerminalPost'],
        ['pumpPowerCordCore',3,'pumpCordPlugC14Contact','pumpPlugC13Contact'],
        ['mvpStatorLead',4,'motorStatorTerminalEnd','mvpTerminalLink'],['mvpProtectiveBond',1,'mvpBlade','mvpGroundTerminal'],
        ['mvpFuseLine',1,'mvpBlade','mvpFuseSleeve'],['mvpSwitchPhase',1,'mvpFuseCap','mvpSwitchBlade'],
        ['mvpSwitchReturn',1,'mvpBlade','mvpSwitchBlade'],['mvpSelectorSupply',2,'mvpSwitchBlade','mvpSelectorLug'],
        ['mvpSelectorTail',4,'mvpSelectorLug','mvpTerminalLink'],
        ['regulatorTail',12,'regulatorClampPin','regulatorPad'],['regulatorDisplayPin',16,'regulatorDisplayPad','regulatorFrontBoard'],
        ['supplyTail',7,'supplyBus','supplyPad'],['thermalJumper',4,'thermalCableFerrule','thermalBridge'],
        ['thermalSenseWire',2,'thermalBridge','regulatorClampHead'],['switchHarness',2,'filterBlade','switchSleeve'],
        ['switchHarness',2,'supplyClampHead','switchSleeve'],['interlockHarness',4,'interlockClampHead','switchLug'],
        ['interlockHarness',2,'interlockClampHead','heaterIndicatorLug'],['limiterHarness',2,'limiterLug','limiterPad'],
        ['ssrContactLead',4,'ssrClampStud','ssrContactLand'],['filterWinding',2,'filterBlade','filterBlade'],
        ['relayCoilLead',4,'relayCoilPost','relayWindingTab'],['heaterReturn',1,'thermalBridge','supplyClampHead'],
        ['heaterLoad',1,'thermalBridge','ssrClampHead'],['heaterFeed',1,'supplyClampHead','ssrClampHead'],
        ['ssrControl',2,'regulatorClampHead','ssrClampHead'],['thermostatFeed',2,'supplyClampHead','regulatorClampHead'],
        ['inputLine',2,'acInputBlade','filterBlade'],['chassisBond',1,'acInputBlade','groundTerminal'],
        ['pumpSupply',2,'pumpDistributionTab','pumpOutletBlade'],['rfDcSupply',2,'supplyClampHead','rfSupplyPin'],
        ['rfSupplyTail',2,'rfSupplyPin','rfSupplyPad'],['rfCoaxLead',4,'rfBulkheadPin','rfCoaxTerminal'],
        ['rfGaugeLead',6,'vacuumBulkheadPin','rfGaugeTerminal'],['rfDisplayLead',10,'rfDisplayContact','rfDisplayEyelet'],
        ['rfLampLead',8,'rfLampLug','rfDisplayTerminal'],['rfKeyWire',4,'rfKeyLug','rfKeyPad'],['rfFanWire',2,'rfFanFeed','rfFanPlug'],
        ['rfTransformerPin',4,'rfTransformer','rfTransformerPad'],['rfSerialWire',9,'rfComTail','rfComBoardPin'],
        ['pkrPiraniFilament',1,'pkrPiraniPost','pkrPiraniPost'],['pkrAnodeLead',1,'pkrAnode','pkrTerminal'],
        ['pkrPiraniLead',2,'pkrPiraniPost','pkrTerminal'],['pkrBoardLink',7,'pkrHeader','pkrTerminal'],
        ['pkrPlugWire',6,'pkrCrimp','pkrInsertContact'],['gaugeCore',6,'pkrInsertContact','vacuumBulkheadPin']
      ];
      const sharedPump=[
        ['nxMainsLead',3,'nxPowerCrimp','nxPad'],['nxControlPin',15,'nxSocketTail','nxPad'],
        ['nxUSBTail',4,'nxUSBContact','nxPad'],['nxMotorLead',3,'nxMotorStator','nxMotorTab'],['nxKeyLead',5,'nxKeyLine','nxPad']
      ];
      const extraPins={
        A:[['heaterCartridgeWinding',1,'heaterCartridgePin','heaterCartridgePin'],['tcAlloyLead',2,'tcJunction','tcCompensationCrimp'],
           ['traceHarness',4,'traceFeedPin','traceTerminalPin'],['transferHeaterWireRear',1,'traceFeedPin','traceFeedPin'],
           ['transferHeaterWireFront',1,'traceFeedPin','traceFeedPin'],['traceConnectorLead',4,'traceTerminalPin','traceSocketPin'],
           ['temperaturePairCore',2,'tcCompensationCrimp','thermalCableFerrule'],['temperaturePowerCore',2,'heaterCrimp','thermalCableFerrule']],
        B:[...sharedPump,['gateSignalLead',14,'gateConnectorPin','gateSignalTab'],['gateSensorLead',8,'gateSensorTail','gateSensorPad'],
           ['probeHeaterWinding',1,'probeTab','probeTab'],['probeFeedLead',2,'probeFeedPin','probeTab'],['pilotLead',2,'pilotPin','pilotCoilLug']],
        C:[...sharedPump,['stepCoilLead',16,'stepLand','stepWinding'],['stepHarness',4,'stepPlugPin','stepDistribution'],
           ['hvToProtection',1,'hvOutputStud','hvCableLug'],['hvBleederTail',1,'hvTerminal','hvBleederResistor'],
           ['hvChassisLead',1,'hvBleederResistor','hvGroundPad'],['hvHeadCable',1,'hvCableLug','cHeadFeedPin'],
           ['hvControlLink',15,'hvControlTail','hvControlPad'],['hvControlICPin',16,'hvControlIC','hvMainBoard'],
           ['hvInternalLink',1,'hvConverterPin','hvOutputStud'],['hvConverterTail',6,'hvMainBoard','hvPottedConverter'],
           ['cLensLead',3,'cLensElectrode','cLensFeedPin']],
        D:[]
      };
      function verifyTerminals(contacts,errors,head){
        const wanted=tc.map(([key,n,a,b])=>[key,'BC'.includes(mode)?n*2:n,a,b]).concat(commonPins,extraPins[mode]);
        if(mode!=='C')wanted.push(['anodeFeedRod',1,'feedThroughStud','anodeHoop'],['repellerTail',1,'repellerSocket','repellerStem'],
          ['filamentTail',2,'filamentPost','filamentCrimp']);
        if(mode==='C')wanted.push(head==='APCI'?['apciContact',1,'cHeadFeedPin','apciNeedleHolder']:['esiContact',1,'cEmitterTube','cHeadFeedPin']);
        const map=new Map();
        for(const r of contacts){
          const key=[r.feature,r.from.id,r.to.id].join('/');
          if(!map.has(key))map.set(key,[]);
          map.get(key).push(r);
        }
        for(const [f,n,a,b] of wanted){
          const key=[f,a,b].join('/'),points=map.get(key)||[];
          if(points.length!==n)errors.push({key,expected:n,actual:points.length});
          // Задвоенная жила не может заменять соседнюю.
          const positions=new Set(points.map(r=>[...r.from.at,...r.to.at].join(',')));
          if(positions.size<points.length)errors.push({key,reason:'две жилы с совпадающими концами'});
          map.delete(key);
        }
        for(const [key,pins] of map)errors.push({key,reason:'непредусмотренное подключение',actual:pins.length});
        return wanted.length;
      }
      function inspect(head=QXInlets.head){
        const shapes=[],links=[],refs={},errors=[];
        assembly.updateMatrixWorld(true);
        assembly.traverseVisible(o=>{
          if(!o.isMesh||!o.geometry?.attributes?.position||o.userData.visualOnly||o.userData.moduleHidden)return;
          const u=o.userData;
          if(u.link)links.push(o);
          if(u.wireEnds||o.geometry.type==='PlaneGeometry')return;
          shapes.push({o,box:new T.Box3().setFromObject(o)});
        });
        // Все измерения идут в мировой системе. Корпуса, платы и валы имеют разные локальные оси.
        const tri=new T.Triangle(),q=new T.Vector3(),point=new T.Vector3(),inv=new T.Matrix4();
        function nearest(w,val,target){
          point.fromArray(val).applyMatrix4(w.matrixWorld);
          let dist=Infinity,id='',part='',port;
          for(const {o,box} of shapes){
            if(o===w||(target&&o.userData.feature!==target)||box.distanceToPoint(point)>Math.min(.14,dist+1e-8))continue;
            inv.copy(o.matrixWorld).invert();
            const local=point.clone().applyMatrix4(inv);
            const g=o.geometry,attr=g.attributes.position,idx=g.index,n=idx?idx.count:attr.count;
            for(let j=0;j<n;j+=3){
              tri.a.fromBufferAttribute(attr,idx?idx.getX(j):j);
              tri.b.fromBufferAttribute(attr,idx?idx.getX(j+1):j+1);
              tri.c.fromBufferAttribute(attr,idx?idx.getX(j+2):j+2);
              tri.closestPointToPoint(local,q);q.applyMatrix4(o.matrixWorld);
              const d=point.distanceTo(q);
              if(d<dist){
                dist=d;id=o.userData.feature||o.name||o.geometry.type;part=o.userData.part;port=o.userData.port;
                if(d<1e-7)break;
              }
            }
            if(dist<1e-7)break;
          }
          return {at:point.toArray().map(x=>+x.toFixed(5)),id,part,port,gapMm:dist<Infinity?+(10*dist).toFixed(5):null};
        }
        for(const w of links){
          const {link:l,part,circuit,feature}=w.userData;
          if(!l.from||!l.to||!(l.conductor>0&&l.conductor<=l.radius)||l.route.length<2){
            errors.push({feature,reason:'incomplete definition'});continue;
          }
          const row={part,circuit,feature,source:l.from,destination:l.to,from:nearest(w,l.route[0]),to:nearest(w,l.route.at(-1))};
          (refs[circuit]??=[]).push(row);
          for(const end of ['from','to']){
            const hit=row[end];if(hit.gapMm===null||hit.gapMm>tol*10)errors.push({feature,end,...hit});
          }
        }
        const contacts=Object.values(refs).flat();
        // Соприкосновение двух половин разъёма проверяем независимо от провода.
        // Проба идёт от торца штыря к поверхности нужной ответной детали, а не к центру корпуса.
        const mates=[];
        function seats(key,n,target,pointAt,indexed=false){
          const pieces=shapes.map(s=>s.o).filter(o=>o.userData.feature===key);
          if(pieces.length!==n)errors.push({key,expected:n,actual:pieces.length});
          const seen=new Set();
          for(const o of pieces){
            const d=nearest(o,pointAt(o),target);
            const ok=d.id===target&&d.gapMm!==null&&d.gapMm<=tol*10&&
               (!indexed||Number.isInteger(d.port)&&o.userData.port===d.port);
            if(!ok)errors.push({key,target,port:o.userData.port,hit:d});
            if(indexed)seen.add(d.port);
            mates.push({key,target,port:o.userData.port,...d,ok});
          }
          if(indexed&&seen.size!==n)errors.push({key,reason:'неоднозначные встречные контакты'});
        }
        const face=side=>o=>{
          o.geometry.computeBoundingBox();
          const box=o.geometry.boundingBox;
          return [0,side<0?box.min.y:box.max.y,0];
        };
        seats('mainsPlugC13Contact',3,'standSocketPin',face(-1),true);
        seats('pumpCordPlugC14Contact',3,'pumpOutletBlade',face(-1),true);
        seats('pumpPlugC13Contact',3,'mvpBlade',face(-1),true);
        seats('mvpGroundBoss',1,'motorTerminalBoxSeat',face(-1));
        seats('mvpScrewThread',4,'pumpBoxCoverHead',face(1));
        seats('mvpSwitchBlade',4,'mvpSwitchBridge',o=>[0,0,o.geometry.parameters.depth/2]);
        const fuse=shapes.map(x=>x.o).filter(o=>o.userData.feature==='mvpFuseCap').sort((a,b)=>a.position.x-b.position.x)[0];
        if(!fuse)errors.push({key:'mvpFuseCap',reason:'не найден колпачок'});
        else {
          const target='mvpFuseSleeve',d=nearest(fuse,face(-1)(fuse),target);
          const ok=d.gapMm!==null&&d.gapMm<=tol*10&&d.id===target;
          if(!ok)errors.push({key:'mvpFuseCap',hit:d});
          mates.push({key:'mvpFuseCap',target,...d,ok});
        }
        for(const key of ['standMainsCableCore','pumpPowerCordCore']){
          const cores=contacts.filter(c=>c.feature===key);
          if(cores.length!==3||new Set(cores.map(c=>c.from.port)).size!==3||
             cores.some(r=>!Number.isInteger(r.from.port)||r.from.port!==r.to.port))
            errors.push({key,reason:'нарушено соответствие жил между разъемами'});
        }
        // Четыре независимых тракта от платы до стержней. Номер канала
        // снимаем с обеих найденных поверхностей, фазу — с самого стержня.
        const rfPaths=[];
        seats('rfRodTerminal',4,'rfRodBand',face(-1),true);
        for(const feature of ['rfCoaxLead','rfPanelLead','rfRodLead']){
          const routes=contacts.filter(c=>c.feature===feature);
          if(routes.length!==4||new Set(routes.map(r=>r.from.port)).size!==4||
              routes.some(r=>!Number.isInteger(r.from.port)||r.from.port!==r.to.port))
            errors.push({feature,reason:'смешаны каналы ВЧ'});
        }
        const rods=shapes.map(x=>x.o).filter(o=>o.userData.part==='rod'&&o.userData.phase);
        const bands=shapes.map(x=>x.o).filter(o=>o.userData.feature==='rfRodBand');
        if(rods.length!==4||bands.length!==4)errors.push({key:'rfRodBand',reason:'неполная группа'});
        for(const [port,label] of ['+Y','−X','−Y','+X'].entries()){
          const band=bands.find(o=>o.userData.port===port);
          if(!band)continue;
          const b=new T.Vector3(0,0,0).applyMatrix4(band.matrixWorld);
          const rod=rods.find(o=>{
            const c=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
            return Math.hypot(c.x-b.x,c.y-b.y)<tol;
          });
          if(!rod){errors.push({key:'rfRodBand',port,reason:'нет стержня по оси'});continue}
          const phase=rod.userData.phase;
          const axis=(b[label.at(-1).toLowerCase()]>0?'+':'−')+phase;
          const attr=band.geometry.attributes.position;
          let bore=Infinity;
          for(let i=0;i<attr.count;i++)bore=Math.min(bore,Math.hypot(attr.getX(i),attr.getY(i)));
          const gapMm=+(10*(bore-rod.geometry.parameters.radiusTop)).toFixed(5);
          const ok=axis===label&&phase===label.at(-1)&&gapMm>=0&&gapMm<=tol*10;
          rfPaths.push({port,axis,phase,gapMm,ok});
          if(!ok)errors.push({key:'rfRodBand',port,axis,phase,label,gapMm});
        }
        seats('dynodeFeedPin',1,'feedThroughStud',face(1));
        seats('multiplierFeedPin',1,'feedThroughStud',face(1));
        if(mode!=='C'){
          seats('filamentPost',2,'feedThroughStud',face(1));
          seats('repellerStem',1,'repellerPlate',face(1));
          for(const tip of contacts.filter(c=>c.feature==='filamentTail')){
            if(tip.from.port!==tip.to.port||!Number.isInteger(tip.from.port))errors.push({tip,reason:'неверный вывод катода'});
          }
        }
        seats('pkrGO6Pin',6,'pkrFeedPad',face(-1),true);
        seats('pkrGO6Pin',6,'pkrCrimp',face(1),true);
        if(mode==='C'){
          seats('hvMatingPin',15,'hvThroughStem',face(-1),true);
          seats('hvMatingPin',15,'hvControlTail',face(1),true);
        }
        for(const feature of ['pkrPlugWire','gaugeCore','rfGaugeLead',...(mode==='C'?['hvControlLink']:[])]){
          const rows=contacts.filter(r=>r.feature===feature),n=feature==='hvControlLink'?15:6;
          const pinIds=new Set(rows.map(r=>r.from.port));
          // Нумерация учебных проводников также должна совпадать с маркировкой в интерфейсе.
          if(rows.length!==n||pinIds.size!==n||
            rows.some(r=>r.from.port!==r.to.port||!Number.isInteger(r.from.port)||r.from.port<1||
              r.from.port>n||Number(r.source.match(/\d+$/)?.[0])!==r.from.port))
            errors.push({feature,reason:'нарушен порядок многоконтактного разъёма'});
        }
        const insulation=new Map();
        assembly.traverseVisible(o=>{
          if(o.isMesh&&o.userData.wireEnds?.route)insulation.set(o.userData.wireEnds,o);
        });
        let minInsulation=Infinity,insulated=0;
        for(const w of links){
          const u=w.userData,l=u.link;
          if(l.radius<=l.conductor)continue;
          const sleeve=insulation.get(l);
          const wall=sleeve?.geometry?._jacketBore-l.conductor;
          if(!(wall>=0&&sleeve.geometry._tubeR===l.radius&&sleeve.userData.centerline.length===l.route.length))
            errors.push({feature:u.feature,reason:'изоляция не охватывает проводник'});
          else {minInsulation=Math.min(minInsulation,wall);insulated++;}
        }
        const jackets=[];
        const harnesses=[
          ['standMainsCable','standMainsCableCore',3],
          ['pumpPowerCord','pumpPowerCordCore',3],
          ['gaugeCable','gaugeCore',6]
        ];
        if(mode==='A')harnesses.push(['temperatureControllerCable','temperaturePairCore',2,'thermocouple'],
          ['temperatureControllerCable','temperaturePowerCore',1,'heaterMinus'],
          ['temperatureControllerCable','temperaturePowerCore',1,'heaterPlus']);
        for(const [key,core,expected,role] of harnesses){
          let jacket;assembly.traverseVisible(o=>{
            if(o.userData.feature===key&&(!role||o.userData.wireEnds?.from===role))jacket=o;
          });
          const world=(o,p)=>new T.Vector3(...p).applyMatrix4(o.matrixWorld);
          const path=jacket?.userData.centerline?.map(p=>world(jacket,p));
          const radius=jacket?.geometry._jacketBore;
          const cores=links.filter(w=>w.userData.feature===core&&
            (core!=='temperaturePowerCore'||w.userData.link.from.endsWith(role==='heaterMinus'?'1':'2')));
          if(!(radius>0)||!path||cores.length!==expected){
            errors.push({key,role,reason:'неполная сборка кабеля'});continue;
          }
          const sections=cores.map(o=>{
            const route=o.userData.link.route.map(p=>world(o,p));
            let first=0;
            for(let j=1;j<route.length;j++)if(route[j].distanceToSquared(path[0])<route[first].distanceToSquared(path[0]))first=j;
            return {route:route.slice(first,first+path.length),r:o.userData.link.radius};
          });
          if(path.length<20||sections.some(c=>c.route.length!==path.length)){errors.push({key,reason:'длина жилы'});continue}
          let wall=Infinity,adjacent=Infinity;
          for(const [idx,center] of path.entries()){
            for(const [i,a] of sections.entries()){
              wall=Math.min(wall,radius-a.r-a.route[idx].distanceTo(center));
              for(let j=0;j<i;j++){
                const b=sections[j];
                // Ближайшая точка соседней жилы может быть между двумя сечениями.
                for(const n of [idx-1,idx])if(n>=0&&n<path.length-1){
                  const line=new T.Line3(b.route[n],b.route[n+1]);
                  const foot=line.closestPointToPoint(a.route[idx],true,new T.Vector3());
                  adjacent=Math.min(adjacent,foot.distanceTo(a.route[idx])-a.r-b.r);
                }
              }
            }
          }
          const test={key,role,cores:cores.length,samples:path.length,jacketMm:+(wall*10).toFixed(4),adjacentMm:cores.length===1?null:+(adjacent*10).toFixed(4)};
          jackets.push(test);
          if(!(wall>0&&adjacent>0))errors.push({...test,reason:'нарушен просвет внутри кабеля'});
        }
        // Шесть жил под угловой крышкой GO 6 WF обходят втулку винта.
        // Проверяем просвет до оси на каждом отрезке, включая плавный изгиб.
        const bush=shapes.find(s=>s.o.userData.feature==='pkrRetainerTube')?.o;
        const plug=links.filter(o=>o.userData.feature==='pkrPlugWire'),clearance=[];
        if(!bush||plug.length!==6)errors.push({key:'GO 6 WF',count:plug.length,bush:!!bush});
        else{
          const p=bush.geometry.attributes.position;
          let outer=0;
          for(let i=0;i<p.count;i++)outer=Math.max(outer,Math.hypot(p.getX(i),p.getZ(i)));
          const local=new T.Matrix4().copy(bush.matrixWorld).invert();
          for(const o of plug){
            const data=o.userData.link;
            let min=Infinity,prev;
            for(const row of data.route){
              const v=new T.Vector3().fromArray(row).applyMatrix4(o.matrixWorld).applyMatrix4(local);
              if(prev){
                const x=v.x-prev.x,z=v.z-prev.z;
                const t=Math.max(0,Math.min(1,-(x*prev.x+z*prev.z)/(x*x+z*z||1)));
                min=Math.min(min,Math.hypot(prev.x+t*x,prev.z+t*z)-outer-data.radius);
              }
              prev=v;
            }
            const value={from:data.from,gapMm:+(10*min).toFixed(4)};
            clearance.push(value);
            if(!(min>0))errors.push({key:'GO 6 WF',...value});
          }
        }
        // Сверяем посадки по фактическим поверхностям. В исходной модели
        // шайбы, гайки и стыкуемые фланцы Ø86 пропускали стержень сквозь металл.
        const joints={bolts:0,plates:0,holes:0,checks:0};
        const flanges=shapes.map(s=>s.o).filter(o=>/^(housingFlange|bellowsFlange)$/.test(o.userData.feature));
        joints.plates=flanges.length;
        const boltProbe=new T.Raycaster(),studPose=new T.Matrix4(),instancePose=new T.Matrix4();
        const studs=shapes.map(s=>s.o).filter(o=>o.userData.fastener?.role==='shaft');
        for(const shaft of studs){
          const {ringR,shaftR}=shaft.userData.fastener;
          const stack=shaft.parent.children.filter(o=>o.userData.fastener);
          for(const role of ['nut','washer']){
            const sleeve=stack.find(o=>o.userData.fastener.role===role);
            const p=sleeve?.geometry?.attributes.position;
            let min=Infinity;
            for(let k=0;k<p?.count;k++)min=Math.min(min,Math.hypot(p.getX(k),p.getZ(k)));
            if(!p||min<shaftR-1e-5||min>shaftR*1.15)errors.push({key:'Отверстие крепежа',role,min,shaftR});
          }
          if(Math.abs(ringR-3.88)>.001)continue;
          for(let i=0;i<shaft.count;i++){
            shaft.getMatrixAt(i,instancePose);studPose.multiplyMatrices(shaft.matrixWorld,instancePose);
            const center=new T.Vector3().setFromMatrixPosition(studPose);
            const ax=new T.Vector3(0,1,0).transformDirection(studPose);
            const pair=flanges.filter(f=>Math.abs(f.matrixWorld.elements[14]-center.z)<1.35);
            if(pair.length!==2||Math.abs(shaftR-.2)>1e-6)errors.push({key:'Стык М4',i,center});
            joints.bolts++;
            for(const plate of pair){
              const probe=(radius,angle)=>{
                const p=center.clone().addScaledVector(ax,-2);
                p.x+=radius*Math.cos(angle);p.y+=radius*Math.sin(angle);
                boltProbe.set(p,ax);boltProbe.far=4;joints.checks++;
                return boltProbe.intersectObject(plate,false).length>0;
              };
              // На оси и по внешнему радиусу стержня материала быть не должно.
              // Контрольные лучи вне расточки обязаны встретить фланец.
              let ok=!probe(0,0);
              for(let j=0;j<8;j++){
                const a=(j+.15)*Math.PI/4;
                if(probe(.221,a)||!probe(.229,a))ok=false;
              }
              if(ok)joints.holes++;
              else errors.push({key:'Несоосная расточка Ø4,5',i,plate:plate.userData.feature,center});
            }
          }
        }
        if(joints.plates!==4||joints.bolts!==16||joints.holes!==32)
          errors.push({key:'Крепёж двух сильфонов',...joints});
        const port=shapes.find(s=>s.o.userData.feature==='pumpPortFlangeCF16')?.o;
        const adapter=shapes.find(s=>s.o.userData.feature==='zeroLengthReducerCF63CF16')?.o;
        const screws=shapes.find(s=>s.o.userData.feature==='pumpSocketScrews')?.o;
        const taps=[];
        if(!port||!adapter||!screws||screws.count!==6)errors.push({key:'Нет комплекта крепежа DN 16'});
        else{
          const body=screws.geometry;
          body.computeBoundingBox();
          const length=-body.boundingBox.min.y;
          for(let j=0;j<screws.count;j++){
            screws.getMatrixAt(j,instancePose);studPose.multiplyMatrices(screws.matrixWorld,instancePose);
            const at=new T.Vector3().setFromMatrixPosition(studPose);
            const dir=new T.Vector3(0,-1,0).transformDirection(studPose);
            const test=(obj,delta=0)=>{
              const start=at.clone().addScaledVector(dir,-.3);
              start.y+=delta;
              boltProbe.set(start,dir);boltProbe.far=4;
              return (boltProbe.intersectObject(obj,false)[0]?.distance??Infinity)-.3;
            };
            const floor=test(adapter),face=test(adapter,.25);
            const gap=floor-length,hole=floor-face;
            const ok=!Number.isFinite(test(port)) && !Number.isFinite(test(port,.214)) &&
              Math.abs(test(port,.24))<.001 && Math.abs(face-.80)<.001 &&
              Math.abs(hole-.96)<.001 && Math.abs(gap-.16)<.001;
            const sample={index:j,ok,blindMm:+(hole*10).toFixed(4),endGapMm:+(gap*10).toFixed(4)};
            taps.push(sample);
            if(!ok)errors.push({key:'Посадка винта переходника DN 16',...sample,face,floor});
          }
        }
        joints.taps=taps;
        const pairs=verifyTerminals(contacts,errors,head);
        return {joints,plugClearance:clearance,pairs,mates,jackets,rfPaths,insulated,minInsulationMm:+(minInsulation*10).toFixed(6),links:links.length,ends:2*links.length,worstGapMm:Math.max(...contacts.flatMap(o=>[o.from.gapMm,o.to.gapMm])),circuits:Object.fromEntries(Object.entries(refs).map(([k,r])=>[k,r.length])),errors,contacts};
      }
      const pose=()=>JSON.stringify(a.cameraState());
      const visible=()=>{const items=[];assembly.traverseVisible(o=>{if(o.isMesh)items.push(o.id);});return items;};
      const base=visible(),cam=pose(),measure=inspect(),views=[],coax=[],sectionDims=[];
      assembly.traverseVisible(mesh=>{
        if(mesh.isMesh&&/^bnc/.test(mesh.userData.feature))coax.push({mesh,geometry:mesh.geometry,material:mesh.material});
      });
      check(coax.length===10,'Исходные детали сигнального ввода');
      const selector=document.getElementById('wiringView'),toggle=document.getElementById('wiringOnly');
      const choose=id=>{selector.value=id;selector.dispatchEvent(new Event('change',{bubbles:true}));};
      const keys=a.wiringState().views;
      const common=['rf','feeders','rods','flight','drive','standPower','standBox','inletFeed','pumpCord','backing','control','panel','earth','serial','pg7','supply','regulator','filter','relays','ssr','gauge','source','detector','bnc','signal'];
      const more={A:['gaugeDrive','helium','thermal','trace','cartridge','thermocouple','metering'],B:['moduleDrive','gate','highGate','pilot','scroll','oven'],
        C:['scroll','moduleDrive','stepper','head','hv','optics','metering','nitrogen','capillary','skimmer'],D:['cell','port']};
      check(keys.length===common.length+more[mode].length,'Неожиданные виды: '+keys.filter(k=>!common.includes(k)&&!more[mode].includes(k)).join());
      check(!document.querySelector('#wiringOnly').checked,'Фильтр не сброшен');
      for(const id of [...common,...more[mode]])check(keys.includes(id),'Отсутствует вид '+id);
      for(const id of keys){
        choose(id);
        const count=visible().length,st=a.wiringState();
        check(count>0&&count<base.length&&st.id===id,'Нет изоляции узла '+id);
        if(['bnc','capillary','skimmer'].includes(id)){
          const parts=[];
          assembly.traverseVisible(mesh=>{if(mesh.isMesh)parts.push({mesh,mat:mesh.material});});
          const sample=parts.map(({mesh})=>a.sectionInfo(mesh));
          const ref=(f,k,n)=>check(Math.abs(sample.find(d=>d?.feature===f)?.[k]-n)<1e-4,'Размер полного тела '+f+' / '+k);
          check(sample.length===({bnc:10,capillary:4,skimmer:2})[id]&&sample.every(d=>d?.title&&d.lines.length&&d.lengthMm>0&&d.widthMm>0),'Все подсказки '+id);
          if(id==='bnc'){
            ref('bncNut','widthMm',10.62);ref('bncInnerBraze','layerMm',.03);ref('bncOuterBraze','layerMm',.04);
          }else if(id==='capillary'){
            ref('capillaryQuartz','widthMm',.375);ref('capillaryQuartz','boreMm',QXInlets.scene.column.diameterMm);
            ref('capillaryQuartz','lengthMm',100);ref('capillarySleeve','lengthMm',100);
          }else{
            ref('skimmerCone','boreMm',.20);ref('skimmerCone','widthMm',12.4);
          }
          const pick=a.inspectPart(({bnc:'detectorConnector',capillary:'cCapillary',skimmer:'cSkimmer1'})[id]);
          const hit=parts.filter(({mesh})=>mesh.userData._hlMat);
          const tip=document.querySelector('.viz3d-tooltip .tip-body');
          check(pick.found&&!pick.dimensions.length&&hit.length===1&&tip.textContent.includes(a.sectionInfo(hit[0].mesh).title),'Подсветка детали в разрезе '+id);
          check(parts.every(({mesh,mat})=>mesh.material===mat),'Временные материалы '+id);
          sectionDims.push({id,sample});
        }
        if(id==='bnc'){
          check(count===10&&toggle.parentElement.hidden,'Состав и переключатели разреза BNC');
          const t=new THREE.Triangle(),n=new THREE.Vector3();
          const plane=coax[0].mesh.position.z;
          for(const {mesh,geometry} of coax){
            const f=mesh.userData.feature,g=mesh.geometry,pos=g.attributes.position;
            const contours=['bncSignalPin','bncBayonet'].includes(f)?1:2;
            check(mesh.visible&&g!==geometry&&g.userData.coaxSection===contours,'Контуры сечения '+f);
            mesh.updateMatrix();
            const edges=new Map();
            const key=q=>q.toArray().map(x=>Math.round(x*1e5)).join('/');
            let capArea=0,valid=true;
            for(let i=0;i<pos.count;i+=3){
              const pts=[t.a,t.b,t.c].map((v,j)=>v.fromBufferAttribute(pos,i+j).applyMatrix4(mesh.matrix));
              const area=t.getArea();
              if(pts.some(v=>v.z>plane+1e-5)||!(area>1e-10))valid=false;
              if(pts.every(v=>Math.abs(v.z-plane)<1e-5)){
                capArea+=area;
                if(t.getNormal(n).z<.99999)valid=false;
              }
              const xyz=pts.map(key);
              for(let j=0;j<3;j++){
                const a=xyz[j],b=xyz[(j+1)%3],e=a<b?a+' '+b:b+' '+a,dir=a<b?1:-1;
                if(edges.has(e)){
                  if(edges.get(e)!==-dir)valid=false;
                  edges.set(e,0);
                }else edges.set(e,dir);
              }
            }
            check(valid&&capArea>0&&[...edges.values()].every(n=>!n),'Замкнутость и ориентация '+f);
          }
        }
        const bare=document.getElementById('panelBare');
        check(bare.parentElement.hidden===(id!=='panel')&&!bare.checked&&!st.barePanel,'Режим панели '+id);
        if(id==='panel'){
          const names=new Set(),sizes=[];
          assembly.traverseVisible(o=>{
            const m=a.sectionInfo(o);
            if(m?.control){names.add(m.control);sizes.push(m);}
          });
          check(toggle.parentElement.hidden&&names.size===12&&sizes.every(m=>m.title&&m.widthMm>0&&m.heightMm>0&&Math.abs(m.lengthMm-2)<1e-4),'Подсказки приборов');
          const code=k=>sizes.find(d=>d.control===k);
          check(code('rfStartButton').round&&Math.abs(code('rfStartButton').widthMm-22.5)<1e-5&&code('dcLed').round&&Math.abs(code('dcLed').widthMm-8)<1e-5,'Размеры кнопки и лампы');
          check(!code('temperatureController').round&&Math.abs(code('temperatureController').widthMm-91.4)<1e-5,'Вырез регулятора');
          const saved=pose();
          bare.click();
          let plate;
          assembly.traverseVisible(o=>{if(o.isMesh)plate=a.sectionInfo(o);});
          check(visible().length===1&&plate?.plate&&plate.count===12&&a.wiringState().barePanel&&pose()===saved,'Съём приборов');
          a.withFullAssembly(()=>{check(visible().length===base.length,'Состав под маской');});
          check(a.wiringState().barePanel&&visible().length===1&&pose()===saved,'Восстановление панели');
          bare.click();
          check(visible().length===count&&pose()===saved,'Обратная установка приборов');
        }
        if(id==='pg7'){
          const ports=[[],[],[]],expectedPlug=mode!=='A';
          let jacket=0;
          assembly.traverseVisible(o=>{
            const u=o.userData;
            if(!o.isMesh)return;
            if(u.feature==='temperatureControllerCable')jacket++;
            if(u.glandPort!=null)ports[u.glandPort].push(a.sectionInfo(o));
          });
          check(toggle.parentElement.hidden&&jacket===(expectedPlug?0:3),'Жгуты и фильтр PG7');
          for(const [i,port] of ports.entries()){
            const find=k=>port.filter(e=>e?.feature===k);
            const seal=find('thermalCableSeal')[0],across=find('thermalCableNut')[0];
            check(port.every(e=>e&&e.port===i&&e.title&&e.lengthMm>0)&&
             port.length===6+Number(i===2)+Number(expectedPlug),'Состав ввода PG7 '+i);
            check(Math.abs(seal?.boreMm-1.8)<1e-4&&Math.abs(across?.widthMm-15)<1e-4&&
             find('thermalBlankingPlug').length===Number(expectedPlug),'Канал PG7 '+i);
          }
        }
        const checkPanelView=()=>{
          if(id!=='earth'&&id!=='serial')return;
          const visible={};
          assembly.traverseVisible(o=>{
            const f=o.userData.feature;
            if(o.isMesh&&f)visible[f]=(visible[f]||0)+1;
          });
          const expected=id==='earth'?{acInputBlade:1,pumpOutletBlade:1,chassisBond:1,chassisBondInsulation:1,
            pumpCaseBond:1,pumpCaseBondInsulation:1,cabinetEarthStud:1,groundTerminal:1}:
            {rfSerialWire:9,rfSerialWireInsulation:9,rfComSocket:9,rfComTail:9,rfComBoardPin:9};
          for(const [key,n] of Object.entries(expected))
            check(visible[key]===n,'Вид '+id+', '+key+' показано '+(visible[key]||0)+' из '+n);
          check((visible.electricalRearPanel||0)===(toggle.checked?0:1),'Видимость панели '+id);
          if(id==='serial'){
            for(const f of ['rfComPost','rfComStandoff','rfComRetainer'])
              check((visible[f]||0)===(toggle.checked?0:2),'Механический крепёж разъёма ДУ '+f);
          }
        };
        checkPanelView();
        let leads=0;
        if(!toggle.parentElement.hidden){
          toggle.click();leads=visible().length;checkPanelView();
          if(['signal','thermal','standPower','pumpCord'].includes(id)){
            let cores=0,jackets=0;
            assembly.traverseVisible(o=>{const f=o.userData.feature;if(!o.isMesh)return;
              if(/^(gaugeCore|temperaturePairCore|temperaturePowerCore|standMainsCableCore|pumpPowerCordCore)$/.test(f))cores++;
              if(/^(gaugeCable|temperatureControllerCable|standMainsCable|pumpPowerCord)$/.test(f))jackets++;
            });check(cores===(id==='signal'?6:id==='thermal'?4:3)&&!jackets,'Оболочка жгута '+id);
          }
          check(leads>0&&leads<=count&&a.wiringState().wiresOnly,'Фильтр '+id);
          toggle.click();check(visible().length===count,'Сброс фильтра '+id);
        }
        views.push({id,count,leads});
      }
      const close=document.getElementById('wiringTitle');
      check(!close.hidden&&close.tagName==='BUTTON','Нет выхода из осмотра');
      close.click();check(selector.value===''&&close.hidden,'Сброс из окна модели');
      choose('signal');choose('');
      check(visible().join()===base.join(),'Не восстановлен состав');
      check(pose()===cam,'Не восстановлена камера');
      check(coax.every(x=>x.mesh.geometry===x.geometry&&x.mesh.material===x.material),'Восстановление материалов и деталей BNC');
      check(coax.every(x=>!a.sectionInfo(x.mesh)&&!x.mesh.userData._hlMat),'Сброс подсказки разреза');
      let alternate;
      if(mode==='C'){
        const head=QXInlets.head||'ESI',other=head==='APCI'?'ESI':'APCI';
        QXInlets.scene.setHead(other);alternate=inspect(other);alternate.head=other;measure.head=head;
        check(alternate.contacts.some(x=>x.feature===other.toLowerCase()+'Contact'),'Пропущен контакт '+other);
        check(!alternate.contacts.some(x=>x.feature===head.toLowerCase()+'Contact'),'Не скрыт контакт '+head);
        QXInlets.scene.setHead(head);
      }
      return {views,issues,measure,alternate,sectionDims};
    },mode);
    // Событие click() из DOM не замечает невидимых перекрывающих элементов.
    // Для выбранного узла дополнительно проверяем настоящее нажатие в окне браузера.
    const selector=p.locator('#wiringView'),close=p.locator('#wiringTitle');
    await selector.selectOption('filter');
    await close.click({timeout:9500});
    if(await selector.inputValue()!==''||await close.isVisible())result.issues.push('Не работает выход из осмотра');
    result.pointerReset=!(await close.isVisible());
    result.cabinet=await p.evaluate(checkCabinet);
    result.sockets=await p.evaluate(checkDSub);
    result.issues.push(...result.cabinet.issues,...result.sockets.issues);
    result.seats=await p.evaluate(checkFittings);
    if(mode==='A'){
      result.gauges=await p.evaluate(checkGauges);
      result.issues.push(...result.gauges.issues);
      result.helium=await p.evaluate(checkHelium);
      result.issues.push(...result.helium.issues);
    }
    result.issues.push(...result.seats.issues);
    if(mode==='C'){
      result.column=await p.evaluate(checkColumn);
      result.nitrogen=await p.evaluate(checkNitrogen);
      result.issues.push(...result.column.issues,...result.nitrogen.issues);
    }
    const {measure:m,alternate,issues,views}=result;
    const ok=!issues.length&&!faults.length&&m.links>0&&!m.errors.length&&!(alternate?.errors.length);
    checks.push({mode,buildHash,ok,faults,...result});
    console.log(mode,ok?'OK':'FAIL',m.links,'links',views.length,'views',m.worstGapMm,'mm',JSON.stringify([...issues,...faults,...m.errors.slice(0,5),...(alternate?.errors||[]).slice(0,2)]));
    fs.writeFileSync(path.join(out,'internal-connections.json'),JSON.stringify({entry:url.endsWith('/dist/control_panel.html')?'standalone':'source',checks},null,1));
    if(!ok)failed=true;
    await p.close();
  }
}finally{await browser.close();}
if(failed)process.exitCode=1;

