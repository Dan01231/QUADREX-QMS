/* QUADREX-QMS. Рисунок медных проводников под паяльной маской и шелкография.
   Координаты площадок взяты из геометрии установленной платы. Рисунок наносится
   на её поверхность. Объёмные штыри, наконечники и жилы строятся отдельно. */
QXConnections.finishPCB=function(board){
  const f=board.userData.feature,pattern=QXBoardPatterns[f];
  if(!pattern||!board.geometry?.attributes?.uv||!board.geometry.setIndex)return;
  const g=board.geometry, T=THREE;
  if(!g.boundingBox)g.computeBoundingBox();
  const {min,max}=g.boundingBox,dx=max.x-min.x,dz=max.z-min.z;
  if(dx<.1||dz<.1)return;
  const left=min.x+board.position.x,back=min.z+board.position.z;
  const canvas=document.createElement('canvas'),s=Math.min(140,1152/Math.max(dx,dz));
  canvas.width=Math.round(dx*s);canvas.height=Math.round(dz*s);
  const a=canvas.getContext('2d');if(!a)return;
  const uv=g.attributes.uv,p=g.attributes.position;
  for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)-min.x)/dx,1-(p.getZ(i)-min.z)/dz);
  uv.needsUpdate=true;
  a.scale(canvas.width/dx,canvas.height/dz);a.translate(-left,-back);
  a.fillStyle=f==='tcLogicBoard'?'#0f5356':'#125441';a.fillRect(left,back,dx,dz);
  const silk='#dce4cb',mask='#458267';
  function pad(x,z,r=.089){
    a.beginPath();a.arc(x,z,r,0,Math.PI*2);a.fillStyle='#d5ae62';a.fill();
    a.beginPath();a.arc(x,z,r*.46,0,Math.PI*2);a.fillStyle='#18352a';a.fill();
  }
  function trace(points,w=.052){
    a.lineCap='round';a.lineJoin='round';
    a.beginPath();points.forEach(([x,z],i)=>i?a.lineTo(x,z):a.moveTo(x,z));
    a.lineWidth=w+.038;a.strokeStyle='#113c31';a.stroke();
    a.lineWidth=w;a.strokeStyle=mask;a.stroke();
    for(const p of [points[0],points[points.length-1]])pad(p[0],p[1],Math.max(.055,w*1.04));
  }
  function legend(text,x,z,h=.193,left=false){
    a.save();a.translate(x,z);a.scale(h/40,h/40);
    a.font='600 40px Consolas, monospace';a.textAlign=left?'left':'center';a.textBaseline='middle';
    a.fillStyle=silk;a.fillText(text,0,0);a.restore();
  }
  function outline(x,z,w,d,ref){
    a.lineWidth=.018;a.strokeStyle=silk;a.strokeRect(x-w/2,z-d/2,w,d);
    if(ref)legend(ref,x,z-d/2-.147,.178);
  }
  function bank(x,z,n,spacing,func){for(let i=0;i<n;i++)func(x+i*spacing,z,i);}
  a.lineWidth=.018;a.strokeStyle='#86ae92';a.strokeRect(left+.125,back+.125,dx-.25,dz-.25);
  pattern({pad,trace,legend,outline,bank,left,back});
  const t=new T.CanvasTexture(canvas);t.anisotropy=8;
  const m=board.material.clone();m.map=t;m.color.setHex(0xffffff);m.metalness=.14;m.roughness=.49;board.material=m;
};
const QXBoardPatterns={
  rfGeneratorBoard({trace,legend,outline,pad,bank}){
    // Независимые дорожки от четырех ВЧ-клемм и платы управления к контактам выходного каскада.
    trace([[34.15,7.14],[34.94,7.14],[35.72,7.92],[40.23,7.92],[41.3,8.99],[43.6,8.99]],.119);
    trace([[34.6,6.54],[35.14,6.54],[36.07,7.47],[40.58,7.47],[41.83,6.21],[43.6,6.21]],.102);
    trace([[34.15,-2.54],[34.15,.98],[36.7,3.53],[36.7,6]],.12);
    trace([[34.6,-3.14],[36.67,-3.14],[40.3,.49],[40.3,6]],.115);
    trace([[43.6,6.21],[44.69,5.12],[44.69,2.98],[44.05,2.34],[44.05,-.05]],.086);
    trace([[46,6.21],[47.4,4.81],[47.4,-.05]],.085);
    trace([[46,8.99],[48.36,8.99],[50.7,6.65]],.12);
    trace([[34.28,9.25],[35.88,9.25],[36.26,9.63],[36.88,9.63]],.042);
    for(let k=0;k<2;k++){
      const x=40.4+.4*k;
      trace([[x,10.15],[x,9.51],[42.58+.4*k,9.19],[46.7+.4*k,9.19],[51.04+.25*k,4.85],[51.04+.25*k,-2.1],[49.8,-3.54-.25*k]],.068);
    }
    for(let i=0;i<6;i++){
      const z=-3.79+i*.172;
      trace([[40.9,z],[42.31+i*.232,z],[43.45+i*.232,z+1.14],[46.15,z+1.14],[47.27,z],[50.94,z]],.041);
    }
    bank(39.56,-2.6,7,.207,(x,z,i)=>trace([[x,z],[x,-.19],[x+.72,.53],[x+.72,3.13],[44.04+i*.2,5.32]],.038));
    for(const x of [34.2,51.2])for(const z of [-5.3,9.8])pad(x,z,.293);
    for(const x of [43.6,46])outline(x,7.6,2.38,2.53);
    outline(38.5,6,5.64,3.45,'L1');
    outline(36.2,-4.5,3.35,2.38);
    outline(48.6,-4.1,3.84,2.66);outline(40.2,-3.3,1.58,1.58,'U1');
    outline(39.6,-1.2,1.18,1.18);outline(41.8,-2,.92,.49);
    outline(46,1.21,6.19,3.73,'Q1    Q2');outline(44.58,-4.92,1.022,.693);
    outline(40.6,10.1,1.35,.91,'J4');
    for(const z of [3.68,7.08])outline(48.63,z,.779,1.31);
    for(const x of [44.6,47.4])for(const d of [-.55,0,.55])pad(x+d,-.05,.097);
    for(let k=0;k<3;k++){const z=3.9+1.3*k;outline(50.7,z,1.2,1.2);legend('+',49.89,z,.24);}
    legend('QX   /   RF–DC',38.04,2.71,.344);legend('J 1',34.39,-1.74,.211);
    legend('FAN',44.58,-4.23,.182);legend('LCD',50.94,-1.88,.19);
  },
  tcLogicBoard({trace,legend,outline,pad}){
    outline(.18,-9.16,1.83,1.83);
    for(let i=0;i<8;i++){
      const z=-11.32+i*.277;
      trace([[-1.33,z],[-1.14,z],[-.64,z+.50],[.18+(i-4)*.13,-10.07]],.024);
    }
    for(const x of [.14,1.06,1.98]){outline(x,-6.94,.86,.86);trace([[x,-6.94],[x,-7.51],[.3+x*.22,-8.43]],.054);}
    for(const z of [-10.73,-11.78,-12.83]){
      outline(1.78,z,1.09,.93);trace([[.29,z],[.9,z],[1.27,z]],.079);
    }
    for(let k=0;k<6;k++)trace([[-.82+k*.24,-13.52],[-.82+k*.24,-12.62],[-.45+k*.24,-12.25]],.028);
    for(const z of [-13.45,-13.95,-14.45])trace([[-1.67,z],[-1.26,z],[-.92,z+.145]],.028);
    for(const x of [-2.27,2.27])for(const z of [-14.985,-6.055])pad(x,z,.15);
    legend('X3',-1.65,-8.79,.15);legend('D1   D2   D3',-1.37,-14.76,.135);
    legend('U1',-.72,-8.03,.131);legend('U2',.764,-14.58,.133);
  },
  supplyPCB({trace,outline,legend}){
    for(let i=0;i<7;i++){
      const z=4.2+i*1.2;trace([[40.22,z],[40.95,z],[41.57,z+.25],[42.11,z+.25]],.093);
    }
    for(const z of [5.61,7.92])outline(42.73,z,2.12,2.11);
    outline(46.65,7.76,3.25,3.344);
    for(const x of [42,43.6,45.2,46.8])trace([[x,3.76],[x,4.19],[x+.45,4.64]],.112);
    for(const z of [4.83,6.57,8.31,10.05])trace([[49.34,z],[48.59,z],[47.82,z+.77]],.126);
    legend('DC',41.18,3.26,.19);legend('AC',41.18,11.84,.19);
  },
  regulatorControlBoard({trace,outline}){
    for(let i=0;i<6;i++){const z=-6.5+1.4*i;trace([[45.93,z],[46.41,z],[46.75,z+.34],[47.72,z+.34]],.082);}
    for(let i=0;i<16;i++)trace([[52.28,-6.76+.492*i],[51.94,-6.76+.492*i],[51.42,-6.24+.492*i]],.043);
    outline(50.8,-1.14,1.92,1.94);
  },
  interlockBoard({trace,outline}){
    for(const z of [-6.2,-3.4])outline(48.6,z,2.81,2.018);
    for(let i=0;i<6;i++){
      const z=-4.75+.7*i;trace([[52.4,z],[51.72,z],[50.72,z-1],[49.56,z-1]],.078);
    }
  }
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/boards.js");
