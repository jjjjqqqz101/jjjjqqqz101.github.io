// Two miniature workcells. One renderer, separate cameras and deterministic motion.
function makeWorkcells() {
  const T = CellKit;
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor(0,0);
  const pi=Math.PI, half=pi*.5, tau=pi*2;
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp01=n=>Math.max(0,Math.min(1,n));
  function step(t,a,b){
    const u=clamp01((t-a)/(b-a));
    return u*u*u*(10+u*(-15+6*u));
  }
  const material=(color,metalness=.11,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const lamp=color=>new T.MeshBasicMaterial({color});
  const ivory=material(0xfff8e7,.21,.31),silver=material(0xb4c1cd,.46,.39);
  const gun=material(0x414e61,.45), rubber=material(0x141b25,.02), coal=material(0x202c3b,.29);
  const rail=material(0x6b7886,.56), bronze=material(0xe08324,.26), yellow=material(0xffab37,.16);
  const aqua=material(0x22afa6,.24), blue=material(0x216379,.22);
  const mint=lamp(0x79fffb), honey=lamp(0xffcb69), chalk=lamp(0xfff5dc);
  const visor=material(0x0b1b29,.36,.18),carton=material(0xd79650,.02,.79);
  const cardLight=material(0xebb374,.02,.74),label=material(0xfff9df,.01,.74);
  const geometries = new Map();
  function cached(key,make){
    if(!geometries.has(key)) geometries.set(key,make());
    return geometries.get(key);
  }
  function attach(parent,node,x=0,y=0,z=0) {
    parent.add(node);node.position.set(x,y,z);return node;
  }
  const group=(p,...args)=>attach(p,new T.Group(),...args);
  function mesh(p,geo,m,x,y,z) {
    const obj=new T.Mesh(geo,m);
    obj.castShadow=obj.receiveShadow=!m.isMeshBasicMaterial;
    return attach(p,obj,x,y,z);
  }
  function box(p,m,w,h,d,x,y,z,r=0) {
    const geo=cached(['b',w,h,d,r].join(),()=>r?
       new T.RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d));
    return mesh(p,geo,m,x,y,z);
  }
  function drum(p,m,r,h,x,y,z,axis='y',n=24){
    const geo=cached(['d',r,h,n].join(),()=>new T.CylinderGeometry(r,r,h,n));
    const node=mesh(p,geo,m,x,y,z);
    if(axis==='x') node.rotation.z=half;
    if(axis==='z') node.rotation.x=half;
    return node;
  }
  function ball(p,m,r,x,y,z) {
    return mesh(p,cached('s'+r,()=>new T.SphereGeometry(r,18,12)),m,x,y,z);
  }
  // Bake fixed parts into one draw call per material, keeping moving links independent.
  function bake(p){
    p.updateWorldMatrix(true,true);
    const inverse=p.matrixWorld.clone().invert(), sets=new Map();
    p.traverse(obj=>{
      if(!obj.isMesh)return;
      const source=obj.geometry;
      const geo=source.index?source.toNonIndexed():source.clone();
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld));
      if(!sets.has(obj.material))sets.set(obj.material,[]);
      sets.get(obj.material).push(geo);
    });
    p.clear();
    for(const [mat,geos] of sets){
      mesh(p,T.mergeGeometries(geos),mat,0,0,0);
      geos.forEach(g=>g.dispose());
    }
    return p;
  }
  function plate(p,text,w,h,x,y,z,background='#202e3a',fg='#f9d28e'){
    const c=document.createElement('canvas');
    c.width=256;c.height=96;
    const paint=c.getContext('2d');
    paint.fillStyle=background;paint.fillRect(0,0,256,96);
    paint.fillStyle=fg;paint.font='bold 68px monospace';paint.textAlign='center';
    paint.textBaseline='middle';paint.fillText(text,128,52,235);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  function studio(span,aim,yaw,elevation){
    const scene=new T.Scene();
    const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,65);
    scene.add(new T.HemisphereLight(0xf4faff,0xe3cfbb,1.66));
    const key=attach(scene,new T.DirectionalLight(0xfff2db,2.26),4,9,5);
    key.castShadow=true;
    Object.assign(key.shadow.camera,{left:-5.7,right:5.7,top:5.7,bottom:-5.7,near:.6,far:26});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(1024,1024);
    key.shadow.normalBias=.015;key.shadow.bias=-.00035;
    attach(scene,new T.DirectionalLight(0xc0eaff,2.35),-3,4,-5);
    attach(scene,new T.DirectionalLight(0xffeddf,.68),-6,3,3);
    const cell={scene,camera,span,aim,yaw,elevation};
    return cell;
  }
  const shadowCanvas=document.createElement('canvas');
  shadowCanvas.width=shadowCanvas.height=96;
  const brush=shadowCanvas.getContext('2d');
  const falloff=brush.createRadialGradient(48,48,0,48,48,48);
  falloff.addColorStop(0,'#000');falloff.addColorStop(.59,'#000b');falloff.addColorStop(1,'#0000');
  brush.fillStyle=falloff;brush.fillRect(0,0,96,96);
  const soft=new T.CanvasTexture(shadowCanvas);
  function contact(parent,x,y,z,w,d,opacity) {
    const shade=new T.MeshBasicMaterial({map:soft,opacity,transparent:true,depthWrite:false});
    const plane=mesh(parent,new T.PlaneGeometry(w,d),shade,x,y,z);
    plane.rotation.x=-half;
    return plane;
  }
  function deck(p,w,d,trim) {
    box(p,rubber,w-.09,.3,d-.09,0,-.29,0,.12);
    box(p,trim,w,.08,d,0,-.18,0,.04);
    box(p,gun,w+.02,.22,d+.02,0,-.10,0,.09);
    box(p,coal,w-.18,.054,d-.18,0,-.006,0,.025);
    for(let i=-3;i<=3;i++) {
      if(Math.abs(i)<w/2-.2) box(p,gun,.016,.005,d-.30,i,.023,0);
      if(Math.abs(i)<d/2-.2) box(p,gun,w-.30,.005,.016,0,.023,i);
    }
    for(const side of [-1,1]){
      box(p,trim,.68,.026,.056,side*(w/2-.56),.03,d/2-.21);
      box(p,trim,.056,.026,.39,side*(w/2-.21),.03,d/2-.39);
      for(let i=0;i<4;i++)box(p,rail,.055,.11,.01,side*(w/2-.64-i*.11),-.084,d/2+.012);
    }
  }
  // The shipping label is part of the carton: it travels with the parcel when flipped.
  function parcel(parent,type=0,w=.85,h=.56,d=.70){
    const p=group(parent), tint=type?aqua:yellow;
    box(p,type?cardLight:carton,w,h,d,0,0,0,.042);
    for(const side of [-1,1]) {
      box(p,tint,w*.17,.014,d-.012,-w*.17,side*h*.5,0);
      box(p,tint,w*.17,h-.01,.012,-w*.17,0,side*d*.5);
      box(p,tint,.012,h*.2,d-.012,side*w*.5,0,0);
      box(p,label,w*.24,h*.23,.018,w*.24,h*.13,side*(d/2+.001));
    }
    box(p,label,w*.38,.015,d*.65,w*.20,h/2+.002,0);
    for(let i=0;i<6;i++)box(p,rubber,.009+.006*(i%3),.006,d*.24,w*(.067+.046*i),h/2+.012,d*.11);
    box(p,tint,w*.24,.02,d*.105,w*.20,h/2+.006,-d*.145);
    return bake(p);
  }
  function bearing(p,x,y,z,r,tone,axis='x'){
    ball(p,gun,r,x,y,z);
    const cap=group(p,x,y,z);
    if(axis==='z')cap.rotation.y=half;
    drum(cap,rubber,r*.9,r*1.69,0,0,0,'x');
    for(const sign of [-1,1]){
      drum(cap,silver,r*.75,.038,sign*r*.87,0,0,'x');
      drum(cap,coal,r*.57,.043,sign*r*.94,0,0,'x');
      drum(cap,tone,r*.3,.028,sign*(r*.94+.02),0,0,'x');
    }
  }
  function link(root,length,r,body,tone) {
    const p=group(root);
    box(p,body,r*1.67,length*.93,r*1.74,0,length*.5,0,r*.44);
    for(const sign of [-1,1]){
      box(p,gun,r*1.1,length*.52,r*.12,0,length*.5,sign*r*.866,.018);
      box(p,tone,r*.28,length*.26,r*.06,-r*.22,length*.54,sign*r*.946);
      box(p,coal,r*.09,length*.55,r*.77,sign*r*.84,length*.50,0,.018);
      box(p,tone,r*.05,length*.29,r*.16,sign*r*.90,length*.49,0);
    }
    for(const t of [.16,.85])box(p,rail,1.71*r,.046,1.78*r,0,t*length,0,.02);
    return bake(p);
  }
  // Analytic two-bone IK. The bend vector places the elbow on the desired side of the shoulder.
  function limb(root,origin,a,b,r,body,tone,pole,axis) {
    const first=link(root,a,r,body,tone), second=link(root,b,r*.85,ivory,tone);
    const joint=group(root);bearing(joint,0,0,0,r*1.2,tone,axis);bake(joint);
    const dir=V(),normal=V(),u=V(),v=V();
    first.position.copy(origin);
    return tip=>{
      dir.subVectors(tip,origin);
      const d=dir.length();dir.normalize();
      const along=(d*d+a*a-b*b)/(2*d);
      const height=Math.sqrt(Math.max(0,a*a-along*along));
      normal.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize();
      const elbow=joint.position.copy(origin).addScaledVector(dir,along).addScaledVector(normal,height);
      first.quaternion.setFromUnitVectors(Y,u.subVectors(elbow,origin).normalize());
      second.position.copy(elbow);
      second.quaternion.setFromUnitVectors(Y,v.subVectors(tip,elbow).normalize());
    };
  }

  function warehouse() {
    const cell=studio(8.36,1.75,.38,.415);
    const world=cell.scene, fixed=group(world);
    deck(fixed,6.44,4.85,honey);
    // Rack: the right-facing middle bay is reserved for the mobile robot.
    for(const z of [-2.18,-.48,1.28]){
      for(const x of [-3.04,-1.90]){
        box(fixed,rail,.115,4.0,.106,x,2,z,.016);
        box(fixed,yellow,.16,.4,.15,x,.22,z,.02);
        for(let i=1;i<12;i++)box(fixed,coal,.02,.064,.042,x+.054,.30+i*.29,z);
      }
    }
    for(const level of [.34,1.74,2.99,3.98]){
      box(fixed,gun,1.31,.108,3.59,-2.47,level-.06,-.45,.02);
      box(fixed,bronze,.093,.123,3.59,-1.839,level-.06,-.45,.014);
      box(fixed,yellow,1.29,.107,.073,-2.47,level-.06,1.32,.014);
      for(const z of [-1.33,.4])box(fixed,label,.012,.065,.29,-1.79,level-.06,z);
    }
    for(const [level,bay,amount] of [[.34,-1.33,2],[.34,.40,1],[1.74,-1.33,1],[2.99,-1.33,1],[2.99,.40,1]]){
      for(let i=0;i<amount;i++){
        const h=amount===2 ? .55 : .74;
        const item=parcel(fixed,Number(bay>0),1.14,h,.9);
        item.position.set(-2.47,level+.01+h*(i+.5),bay);item.rotation.y=half;
      }
    }
    plate(fixed,'A1',.66,.25,-2.47,3.9,1.37);
    for(const x of [-1.39,1.43]){
      for(let i=-4;i<=4;i++)box(fixed,yellow,.032,.008,.26,x,.028,i*.48);
    }
    for(let i=-2;i<=2;i++) {
      for(const s of [-1,1]){
        const arrow=box(fixed,rail,.22,.01,.045,i*.43,.032,1.90+s*.055);
        arrow.rotation.y=s*.61;
      }
    }
    // An indexed roller dock swaps the outgoing and returning loads while the grippers are clear.
    for(const x of [1.81,3.03]){
      for(const z of [-1.96,2.02]) box(fixed,gun,.13,.97,.15,x,.5,z,.025);
      box(fixed,rail,.13,.21,4.17,x,.85,.06,.025);
      box(fixed,honey,.019,.035,4.08,x+.066,.88,.06);
    }
    for(let i=0;i<20;i++) drum(fixed,i%4?rail:silver,.099,1.14,2.42,.886,-1.91+i*.204,'x',14);
    box(fixed,coal,1.32,.26,.18,2.42,.83,2.08,.03);
    box(fixed,honey,.6,.05,.028,2.42,.83,2.18);
    // A low back-row pallet with stacked supplies.
    const pallet=group(fixed,-.3,0,-1.70);
    for(const x of [-.63,0,.63]) box(pallet,carton,.14,.18,1.1,x,.116,0);
    box(pallet,bronze,1.8,.1,1.13,0,.25,0);
    for(let i=0;i<3;i++) parcel(pallet,i%2,.76,.60,.84).position.set(i===1 ? .39 : -.39,.603+(i===2 ? .61 : 0),0);
    bake(fixed);
    // Ambient occlusion at contact points keeps the moving chassis grounded.
    const cart=group(world);
    contact(cart,0,.036,0,2.44,2.01,.82);
    contact(world,-2.47,.036,-.45,2.01,4.35,.66);
    contact(world,2.42,.036,.06,2.02,4.66,.64);
    const body=group(cart);
    box(body,coal,1.48,.42,1.36,0,.40,0,.15);
    box(body,ivory,1.65,.29,1.41,0,.64,0,.14);
    box(body,gun,1.24,.14,1.16,0,.803,0,.066);
    for(const sign of [-1,1]){
      box(body,rubber,.89,.165,.075,0,.615,sign*.704,.03);
      box(body,mint,.64,.046,.022,0,.62,sign*.749);
      box(body,yellow,.06,.13,.83,sign*.82,.63,0,.022);
    }
    drum(body,rail,.48,.20,0,.915,0);
    drum(body,yellow,.51,.07,0,.99,0);
    bake(body);
    const wheels=[];
    for(const x of [-.545,.545])for(const side of [-1,1]){
      const tire=group(cart,x,.327,.644*side);
      drum(tire,rubber,.31,.25,0,0,0,'z',28);
      for(let j=0;j<16;j++){
        const angle=j*tau/16;
        box(tire,coal,.065,.039,.242,.306*Math.sin(angle),.306*Math.cos(angle),0).rotation.z=-angle;
      }
      drum(tire,silver,.218,.041,0,0,.13*side,'z');
      drum(tire,gun,.157,.048,0,0,.15*side,'z');
      for(let i=0;i<3;i++)box(tire,silver,.369,.034,.035,0,0,.18*side).rotation.z=i*pi/3;
      drum(tire,yellow,.103,.055,0,0,.18*side,'z');
      wheels.push(bake(tire));
    }
    const pivot=group(cart), torso=group(pivot);
    drum(torso,coal,.355,.72,0,1.33,0);
    for(let j=0;j<4;j++) drum(torso,rail,.372,.036,0,1.09+j*.098,0);
    box(torso,ivory,1.10,.83,.81,0,1.78,0,.18);
    box(torso,gun,.82,.47,.12,0,1.81,.37,.052);
    box(torso,yellow,.76,.115,.08,0,1.59,.41,.03);
    for(let i=0;i<3;i++)box(torso,mint,.108,.06,.035,-.18+.18*i,1.88,.443);
    box(torso,rail,.82,.31,.089,0,1.81,-.392,.035);
    drum(torso,gun,.26,.39,0,2.23,0);
    drum(torso,yellow,.27,.064,0,2.27,0);
    const head=group(pivot,0,2.69,.084),shell=group(head);
    box(shell,ivory,1.39,.87,1.04,0,0,0,.26);
    box(shell,visor,1.25,.67,.48,0,0,.334,.178);
    box(shell,coal,.67,.093,.39,0,.437,-.058,.046);
    drum(shell,gun,.173,.145,0,.523,-.047);
    drum(shell,honey,.183,.054,0,.553,-.047);
    drum(shell,rubber,.13,.038,0,.624,-.047);
    for(const s of [-1,1]){
      drum(shell,gun,.237,.131,s*.687,0,0,'x');
      drum(shell,yellow,.176,.14,s*.72,0,0,'x');
      drum(shell,coal,.10,.15,s*.735,0,0,'x');
      drum(shell,mint,.056,.154,s*.735,0,0,'x');
    }
    bake(shell);
    const eyes=[-1,1].map(sign=>box(head,mint,.135,.278,.076,sign*.251,.012,.584,.038));
    const hands=[];
    for(const side of [-1,1]){
      const origin=V(side*.606,1.97,0);
      bearing(torso,...origin.toArray(),.245,honey);
      const solve=limb(pivot,origin,.84,.85,.186,ivory,honey,V(side*.98,-.75,.15),'z');
      const hand=group(pivot);
      bearing(hand,0,0,0,.154,honey);
      box(hand,gun,.16,.28,.62,-side*.02,0,.22,.055);
      box(hand,rubber,.07,.34,.5,-side*.119,0,.20,.02);
      box(hand,yellow,.06,.16,.37,side*.063,0,.212,.03);
      hands.push({side,hand:bake(hand),solve});
    }
    bake(torso);
    // A full cycle takes a carton out of A1 and brings the next one back.
    const cartons=[0,1].map(type=>parcel(world,type,1,.74,.83));
    cell.tick=t=>{
      const clock=(t+2.28)%25.6, round=Math.floor(clock/12.8), phase=clock%12.8;
      const f=Math.min(1,phase/5.66,(12.8-phase)/5.66);
      const u=(a,b)=>step(f,a,b);
      const move=u(.295,.698),yaw=half*(u(.228,.434)+u(.548,.745)-1);
      cart.position.set(mix(-.88,.81,move),0,.4);
      wheels.forEach(wheel=>wheel.rotation.z=-cart.position.x/.327);
      pivot.rotation.y=yaw;
      const load=u(.065,.112)-u(.852,.904);
      const reach=mix(1.13,1.59,u(.0,.06)-u(.142,.249))
                 +.48*(u(.739,.828)-u(.917,1));
      const y=2.12+.135*u(.116,.154)-.46*u(.205,.41)-.435*u(.698,.858);
      const a=Math.sin(yaw),b=Math.cos(yaw);
      const item=cartons[round],other=cartons[1-round];
      const shift=step(phase,5.78,7.02),direction=round===0?1:-1;
      const dock=1.24*direction;
      const gap=.654+.092*(1-load);
      head.rotation.x=.10+.19*u(.55,.83)+.042*Math.sin(t*2.4);
      head.rotation.y=.27*Math.sin(pi*(f-.25))-.16*yaw;
      const blink=1-.9*(step(t%3.55,3.24,3.34)-step(t%3.55,3.34,3.46));
      eyes.forEach(eye=>eye.scale.y=blink);
      for(const {side,hand,solve} of hands){
        hand.position.set(side*gap,y,reach-.20);
        solve(hand.position);
      }
      if(f<.11){
        item.position.set(-2.47,2.12,.4);item.rotation.y=-half;
        other.position.set(2.42,1.36,.4-dock);other.rotation.y=half;
      } else if(f<.86) {
        item.position.set(cart.position.x+a*reach,y,.4+b*reach);
        item.rotation.y=yaw;other.position.set(2.42,1.36,.4-dock);other.rotation.y=half;
      } else {
        item.position.set(2.42,1.36,.4+dock*shift);
        other.position.set(2.42,1.36,.4-dock*(1-shift));
        item.rotation.y=other.rotation.y=half;
      }
      // On the return leg the new carton is the one in the robot's hands.
      if(phase>7.02 && f<.86) {
        other.position.copy(item.position); other.rotation.y=item.rotation.y;
        item.position.set(2.42,1.36,.4+dock); item.rotation.y=half;
      }
    };
    return cell;
  }
  function sorter() {
    const cell=studio(10.95,1.48,-.49,.614);
    cell.offsetX=-.24;
    const world=cell.scene, frame=group(world);
    deck(frame,8.10,5.98,mint);
    const pitch=1.76, lineZ=-.23, stations=[-2.64,-.88,.88,2.64];
    const top=1.005, center=top+.28, dock=1.27;
    // Slatted indexing conveyor with end rollers and two independent takeaway lanes.
    box(frame,rubber,7.5,.3,1.34,0,.786,lineZ,.13);
    for(const s of [-1,1]){
      drum(frame,rail,.179,1.32,3.77*s,.787,lineZ,'z');
      box(frame,silver,7.76,.247,.105,0,.78,lineZ+s*.717,.045);
      box(frame,gun,7.62,.09,.019,0,.77,lineZ+s*.775);
      box(frame,mint,7.24,.018,.02,0,.78,lineZ+s*.787);
      for(const x of [-3.68,-1.79,0,1.79,3.68]){
        box(frame,gun,.18,.78,.158,x,.43,lineZ+s*.589,.034);
        box(frame,silver,.27,.11,.246,x,.08,lineZ+s*.589,.015);
        drum(frame,rubber,.082,.04,x,.769,lineZ+s*.8,'z');
        drum(frame,silver,.043,.044,x,.769,lineZ+s*.824,'z');
      }
    }
    contact(world,0,.044,lineZ,8.35,2.8,.68);
    contact(world,1.76,.039,1.76,4.55,2.92,.59);
    const slats=group(world);
    const spacing=pitch/7;
    for(let i=0;i<30;i++){
      box(slats,coal,spacing-.024,.073,1.305,-3.765+spacing*i,top-.037,lineZ,.018);
    }
    bake(slats);
    // Feed magazine. A full-size parcel rises through the opening before every belt index.
    const feed=-4.49;
    box(frame,coal,1.30,.19,1.63,feed,-.058,lineZ,.058);
    for(const sign of [-1,1]){
      box(frame,gun,1.15,.93,.092,feed,.47,lineZ+sign*.57,.024);
      box(frame,rail,.088,.91,1.12,feed+sign*.519,.455,lineZ,.024);
      box(frame,yellow,1.15,.061,.103,feed,.956,lineZ+sign*.57,.019);
      box(frame,mint,.43,.043,.02,feed,.618,lineZ+sign*.62);
    }
    for(let j=0;j<5;j++)box(frame,rubber,.075,.211,.025,feed-.28+j*.14,.328,lineZ+.614);
    const elevator=group(world,feed,0,lineZ);
    box(elevator,silver,.926,.082,.943,0,-.043,0,.021);
    for(let i=-2;i<=2;i++)drum(elevator,gun,.05,.836,i*.175,-.016,0,'z',12);
    bake(elevator);
    const chutes=[];
    for(const k of [0,1]) {
      const x=stations[2+k],color=k?aqua:yellow,light=k?mint:honey;
      const lane=group(frame,x,0,0);
      box(lane,gun,1.36,.32,.96,0,.812,dock,.065);
      box(lane,rubber,1.24,.10,1.24,0,.94,dock,.02);
      for(let i=0;i<8;i++)drum(lane,rail,.077,1.15,0,.925,.70+i*.155,'x',12);
      for(const s of [-1,1]) {
        box(lane,silver,.13,.88,.14,.55*s,.47,.96,.03);
        box(lane,color,.119,.15,1.32,.649*s,.932,1.29,.022);
        box(lane,light,.04,.02,1.15,.649*s,1.009,1.29);
      }
      // Collection totes, open at the top so the completed parcels can be seen entering.
      box(lane,coal,1.48,.12,1.12,0,.128,2.303,.05);
      for(const s of [-1,1]){
        box(lane,color,.094,.735,1.19,.701*s,.514,2.291,.036);
        box(lane,color,1.42,.74,.1,0,.514,2.29+s*.54,.028);
        box(lane,light,1.38,.035,.107,0,.914,2.29+s*.54);
      }
      box(lane,gun,1.18,.19,.045,0,.482,2.90,.02);
      plate(lane,k?'B':'A',.405,.32,0,.487,2.928,'#1a2732',k?'#6bf7f3':'#ffcf73');
      chutes.push(parcel(world,k));
    }
    // Infeed power cabinet and a short safety fence define the near corner.
    box(frame,gun,1.33,1,.77,-2.97,.535,1.531,.065);
    box(frame,silver,1.12,.74,.04,-2.97,.521,1.927,.023);
    box(frame,visor,.954,.437,.046,-2.97,.59,1.949,.03);
    for(let i=0;i<4;i++) box(frame,i===3?honey:mint,.115,.09,.024,-3.27+i*.19,.602,1.976);
    drum(frame,coal,.098,.32,-3.39,1.18,1.47);
    const beacon=drum(world,mint,.091,.16,-3.39,1.406,1.47);
    for(let j=0;j<3;j++){
      const x=-3.66+j*1.564;
      box(frame,bronze,.085,.71,.085,x,.4,2.58);
      box(frame,rubber,.207,.128,.17,x,.082,2.58,.026);
    }
    for(const y of [.38,.76])box(frame,yellow,3.19,.068,.075,-2.092,y,2.58,.025);
    for(let i=0;i<7;i++)box(frame,yellow,.11,.017,.4,-2+i*.20,.035,1.85).rotation.y=.43;
    const manipulators=stations.map((x,j)=>{
      const color=j===3?aqua:yellow, glow=j===3?mint:honey;
      const pedestal=group(frame,x,0,-1.62);
      box(pedestal,gun,1.19,.26,1.1,0,.171,0,.082);
      drum(pedestal,rail,.505,.56,0,.50,0);
      drum(pedestal,rubber,.49,.162,0,.817,0);
      drum(pedestal,glow,.492,.053,0,.891,0);
      drum(pedestal,ivory,.39,.37,0,1.071,0);
      // A four-axis tool: opposing fingers, servo roll at the pads and a yaw joint.
      const start=V(x,1.305,-1.62);
      bearing(frame,x,start.y,start.z,.324,glow);
      const solve=limb(world,start,1.68,1.67,.249,j<2?ivory:color,glow,V(-.27,1,-.14),'x');
      const tool=group(world), coupling=group(tool);
      bearing(coupling,0,0,0,.212,glow);
      drum(coupling,rubber,.167,.248,0,-.192,0);
      drum(coupling,color,.21,.094,0,-.31,0);
      box(coupling,silver,1.02,.139,.264,0,-.40,0,.05);
      box(coupling,gun,.72,.111,.06,0,-.405,.139,.026);
      box(coupling,glow,.32,.05,.029,0,-.406,.176);
      bake(coupling);
      const grips=[-1,1].map(side=>{
        const finger=group(tool);
        box(finger,gun,.114,.636,.147,0,-.666,0,.027);
        box(finger,color,.12,.241,.16,0,-.605,0,.016);
        drum(finger,rubber,.147,.15,0,-.98,0,'x');
        drum(finger,silver,.093,.164,0,-.98,0,'x');
        drum(finger,glow,.049,.171,0,-.98,0,'x');
        return bake(finger);
      });
      return (y,z,angle,gap)=>{
        tool.position.set(x,y+.98,z);tool.rotation.y=angle;
        grips.forEach((g,i)=>g.position.x=(i?1:-1)*gap);
        solve(tool.position);
      };
    });
    bake(frame);
    // Slots are indexed by the parcel's birth cycle. At handoff, the exact same
    // orientation, color and label are used by both adjacent stations.
    const parcels=Array.from({length:5},()=>[parcel(world,0),parcel(world,1)]);
    const footprints=parcels.map(()=>contact(world,0,top+.009,lineZ,1.32,1.18,.64));
    const lag=[.025,.145,.201,.079];
    const kind=n=>Math.floor(((n%4)+4)%4/2);
    cell.tick=t=>{
      const clock=(t+1.02)/2.53+2;
      const cycle=Math.floor(clock),f=clock-cycle;
      const advance=step(f,.705,1);
      slats.position.x=spacing*((advance*7)%1);
      const liftFeed=step(f,.344,.644)-step(f,.89,1);
      elevator.position.y=mix(.115,top-.031,liftFeed);
      beacon.material=f<.69?mint:honey;
      for(let j=-1;j<4;j++){
        const type=kind(cycle-j);
        const pair=parcels[j+1],item=pair[type];
        pair[1-type].visible=false;
        item.visible=j!==3||type===1;
        const working=j<2||j===2+type;
        const x=stations[0]+pitch*j;
        // Vary approach and dwell by task. Each clamp is safely clear before the belt advances.
        const start=j<0?0:lag[j];
        const phase=f<.697?(f-start)*.693/(.697-start):.693+(f-.697);
        const u=(a,b)=>step(phase,a,b);
        const clamp=u(.093,.143)-u(.53,.569);
        const rise=u(.148,.255)-u(.415,.524);
        const transfer=u(.249,.43);
        const sort=j>=2&&working;
        const z=sort?mix(lineZ,dock,transfer):lineZ;
        const yaw=j===1?half*transfer:j>=2?half:0;
        const angle=j<0?pi:j===0?pi*(1-transfer):0;
        const lift=rise*(j===0 ? .92 : j===1 ? .56 : .49);
        const sent=sort && phase>.573;
        const forward=sent?step(phase,.575,.926):0;
        const drop=sent?step(phase,.85,.939):0;
        const boxZ=sent?mix(dock,2.295,forward):z;
        item.position.set(x+pitch*advance*(sort?0:1),center+(working&&j>=0?lift:0)-.81*drop,boxZ);
        item.rotation.set(angle,yaw,0,'YXZ');
        if(j===-1) {
          item.visible=f>.34;
          item.position.x=mix(feed,stations[0],advance);
          item.position.y=mix(.425,center,step(f,.344,.644));
        }
        const shadow=footprints[j+1];
        shadow.visible=item.visible && item.position.z<.37 && (j>=0||advance>.3);
        shadow.position.x=item.position.x;
        shadow.material.opacity=.66*(1-clamp01(item.position.y-center)*.85);
        if(j<0)continue;
        const idle=.62*(1-u(0,.093)+u(.57,.693));
        const height=working?center+lift+idle:center+.62-.255*rise;
        const toolZ=working?z-(sort?1.50*u(.634,.878):0):lineZ+.20*rise;
        const toolYaw=j===1?yaw-half*u(.64,.89):yaw;
        const halfWidth=.503;
        manipulators[j](height,toolZ,toolYaw,halfWidth+.135*(1-(working?clamp:0)));
      }
      // Lift platforms lower a full bin's stack before accepting the next shipment.
      chutes.forEach((p,k)=>{
        const slot=2+k;
        const sending=kind(cycle-slot)===k;
        p.position.set(stations[slot],.475-.58*(sending?step(f,.56,.82):0),2.295);
        p.rotation.y=half;
      });
    };
    return cell;
  }
  const cells=[warehouse(),sorter()];
  const canvas=renderer.domElement;
  const direction=V();
  function view(cell,azimuth=0,tilt=0) {
    const el=cell.elevation+tilt, yaw=cell.yaw+azimuth;
    const target=V(cell.offsetX||0,cell.aim,0);
    direction.set(Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el));
    cell.camera.position.copy(target).addScaledVector(direction,23);
    cell.camera.lookAt(target);
    const extent=(cell.span/2)*(1+Math.min(.092,Math.abs(tilt)*.21+Math.abs(azimuth)*.05));
    if(cell.camera.right!==extent) {
      Object.assign(cell.camera,{left:-extent,bottom:-extent,top:extent,right:extent});
      cell.camera.updateProjectionMatrix();
    }
  }
  let lastTime=-1,lastSide=-1, lastYaw, lastTilt;
  function draw(ctx,t,side,px,azimuth=0,tilt=0){
    const count=side===-1?2:1;
    const size=Math.max(128,Math.round(px));
    const changed=canvas.width!==size*count||canvas.height!==size;
    if(changed)renderer.setSize(size*count,size,false);
    if(changed||side!==lastSide||azimuth!==lastYaw||tilt!==lastTilt||t!==lastTime) {
      renderer.setScissorTest(true);
      for(let i=0;i<count;i++){
        const item=cells[count===2?i:side];
        item.tick(t);
        view(item,azimuth,tilt);
        renderer.setViewport(i*size,0,size,size);
        renderer.setScissor(i*size,0,size,size);
        renderer.render(item.scene,item.camera);
      }
      lastTime=t;lastSide=side;lastYaw=azimuth;lastTilt=tilt;
    }
    if(count===2){
      for(let i=0;i<2;i++)ctx.drawImage(canvas,i*size,0,size,size,(i===0?-7:397),66,210,210);
    } else {
      ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
      ctx.drawImage(canvas,0,0,ctx.canvas.width,ctx.canvas.height);
    }
  }
  return {draw};
}
