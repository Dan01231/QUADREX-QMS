/* Сквозной шестижильный кабель PKR 251. На обеих сторонах по две строки
   из трёх контактов, между ними сохраняется ориентация пар. */
QXConnections.gaugeSignal=function(parent,curve,up){
  const k=QXConnections.kit(parent,'cable','gaugeCable');
  const p=curve.getPoints(252),n=p.length-1;
  const hose=k.mesh('gaugeCable',QXConnections.sweep(p,.16,.144,0,16),0x22282f);
  hose.userData.closedSweep=true;hose.userData.cableRadius=.16;
  hose.userData.jacketInner=.144;
  const colors=[0x4c7db1,0xad473b,0xc39145,0x4a916e,0xe5e5db,0x825c9a];
  hose.userData.wireEnds={from:'GO 6',to:'Блок электроники'};
  hose.userData.centerline=p.map(o=>[o.x,o.y,o.z]);
  let u=up.clone();
  const axes=p.map((q,i)=>{
    const t=p[Math.min(n,i+1)].clone().sub(p[Math.max(0,i-1)]).normalize();
    u=u.clone().addScaledVector(t,-u.dot(t)).normalize();return {u,v:t.clone().cross(u)};
  });
  const angle=Math.atan2(axes[n].v.y,axes[n].u.y);
  for(const row of [1,-1])for(const col of [-1,0,1]){
    const path=p.map((q,i)=>{
      const t=i/n,r=t*angle,a=row*(.055-.011*t),b=col*(.101-.023*t);
      return q.clone().addScaledVector(axes[i].u,a*Math.cos(r)-b*Math.sin(r))
        .addScaledVector(axes[i].v,b*Math.cos(r)+a*Math.sin(r));
    });
    const id=col+(row>0?2:5);
    k.wire('gaugeCore','Розетка GO 6 · '+id,'Разъём шкафа · '+id,path,.0216,colors[id-1],0,
      {smooth:true,core:.0156,strip:.028,conductor:id%2?k.copper:k.tin});
  }
};
QXConnections.gaugePanel=function(kit,{rpI,auxY:y,auxZ:z,pTop}){
  const {pin,wire,panel,steel,gold,carbon,ceramic}=kit;
  const p=rpI-.2,start=p-.384,nutStart=p-.343,nutEnd=p-.179;
  // Трубка шестиконтактного разъёма проходит через гайку. Торец
  // обжимной части соединён с манжетой, заплечик упирается в гайку.
  const bootR=.202,spec=.199,{segments,radius}=QXConnections.hexBore(spec);
  const cross=[[.132,0],[bootR,0],[bootR,nutStart-start],[radius,nutStart-start],
    [radius,nutEnd-start],[.159,nutEnd-start],[.159,p-start],[.132,p-start],[.132,0]];
  const plug=kit.mesh('vacuumSignalConnector',
    new THREE.LatheGeometry(cross.map(([r,h])=>new THREE.Vector2(r,h)),segments),steel,[start,y,z]);
  plug.rotation.z=-Math.PI/2;
  pin('vacuumSignalNut',[nutStart,y,z],[nutEnd,y,z],.239,steel,spec,6);
  pin('gaugeHarnessBoot',[start-.409,y,z],[start,y,z],bootR,carbon,.17,24);
  pin('gaugePanelNeck',[p,y,z],[rpI,y,z],.144,steel,.131,28);
  pin('gaugePanelRetainer',[rpI,y,z],[rpI+.50,y,z],.242,steel,.132,28);
  const pins=[];
  for(const row of [1,-1])for(const col of [-1,0,1]){
    const id=col+(row>0?2:5),sy=y+row*.044,sz=z+col*.078;
    pins.push([sz,sy,.028]);
    pin('vacuumBulkheadPin',[start,sy,sz],[rpI+.614,sy,sz],.024,gold).userData.port=id;
    const x=row>0?34.963:34.40,tz=9.27+.271*col;
    pin('rfGaugeTerminal',[x,pTop,tz],[x,pTop+.13,tz],.087,gold).userData.port=id;
    wire('rfGaugeLead','Вход измерителя · '+id,'Площадка приёмника',
      [[rpI+.614,sy,sz],[rpI+.818,sy,sz],[x,sy,tz],[x,pTop+.13,tz]],.028,
      [0x4c7db1,0xad473b,0xc39145,0x4a916e,0xe5e5db,0x825c9a][id-1],.33,{strip:.045});
  }
  panel('vacuumInsert',0,start,rpI+.534,[z,y,.126],pins,ceramic);
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/loom.js");
