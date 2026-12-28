(() => {
  const canvas = document.querySelector('#field');
  const ctx = canvas.getContext('2d');
  const waves = document.querySelector('#waves');
  const flow = waves.getContext('2d');
  if (!ctx || !flow) return;
  let viewportWidth, viewportHeight, crest, ribbonInk;
  const hero = document.querySelector('#about-me');
  const portrait = hero.querySelector('.portrait');
  const TAU = Math.PI * 2, {sin,cos,exp} = Math;
  const clamp = x => Math.max(0,Math.min(1,x));
  let width, height, scale, left, top, pixel, mobile;
  let accent, warm, ink, light, glow, texture;
  const openCells=[...document.querySelectorAll('.open-cell')];
  const viewer=document.querySelector('#cell-view');
  const bigCanvas=viewer.querySelector('canvas');
  const big=bigCanvas.getContext('2d');
  const tabs=[...viewer.querySelectorAll('.cell-nav [aria-pressed]')];
  const toggle=viewer.querySelector('.cell-pause');
  let workcells,selected=0,yaw=0,tilt=0,drag;
  try {
    workcells=makeWorkcells();
    portrait.classList.add('live');
    openCells.forEach(b=>b.hidden=false);
  } catch(error) {
    console.warn('3D preview needs WebGL 2',error);
  }
  function updateViewer(){
    if(!viewer.open) return;
    const px=Math.min(1440,Math.round(bigCanvas.clientWidth*Math.max(1.3,window.devicePixelRatio||1)));
    if(px<=0) return;
    if(bigCanvas.width!==px)bigCanvas.width=bigCanvas.height=px;
    workcells.draw(big,time,selected,px,yaw,tilt);
  }
  function rotate(x,y){
    yaw=x;
    tilt=Math.max(.16,Math.min(1.35,(selected ? .615 : .415)+y))-(selected ? .615 : .415);
    updateViewer();
  }
  function openStation(index){
    selected=index;
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    if(!viewer.open)viewer.showModal();
    rotate(0,0);sync();
  }
  openCells.forEach((b,i)=>b.addEventListener('click',()=>openStation(i)));
  tabs.forEach((b,i)=>b.addEventListener('click',()=>openStation(i)));
  viewer.addEventListener('close',()=>{drag=null;sync();render();});
  viewer.querySelector('.reset-view').addEventListener('click',()=>rotate(0,0));
  toggle.addEventListener('click',()=>document.querySelector('#motion').click());
  bigCanvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,yaw,tilt};
    bigCanvas.setPointerCapture(e.pointerId);
  });
  bigCanvas.addEventListener('pointermove',e=>{
    if(!drag || !bigCanvas.hasPointerCapture(e.pointerId))return;
    rotate(drag.yaw-(e.clientX-drag.x)*5/bigCanvas.clientWidth,drag.tilt+(e.clientY-drag.y)*2/bigCanvas.clientWidth);
  });
  bigCanvas.addEventListener('lostpointercapture',()=>{drag=null;});
  bigCanvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home')rotate(0,0);
    else rotate(yaw+(e.key==='ArrowLeft' ? .12 :e.key==='ArrowRight'?-.12:0),
                tilt+(e.key==='ArrowUp' ? .08 :e.key==='ArrowDown'?-.08:0));
  });
  new ResizeObserver(updateViewer).observe(bigCanvas);
  let inside = true, running = root.classList.contains('motion');
  let animation = 0, time = 0, last = 0;
  const pointer = {x:300,y:168,tx:300,ty:168,active:0,goal:0};
  let seed=513;
  const random=() => (seed=seed*16807%2147483647)/2147483647;
  const dust=Array.from({length:270},()=>[random(),random(),random(),random()]);
  const belt=Array.from({length:570},()=>[random()*TAU,random(),random(),random()]);
  function makeLight(color){
    const spr=document.createElement('canvas');
    spr.width=spr.height=72;
    const c=spr.getContext('2d');
    const g=c.createRadialGradient(36,36,0,36,36,36);
    for (const [pos,alpha] of [[0,'ff'],[.075,'c8'],[.22,'62'],[.5,'20'],[1,'00']]) g.addColorStop(pos,color+alpha);
    c.fillStyle=g; c.fillRect(0,0,72,72);
    return spr;
  }
  function palette(){
    const css=getComputedStyle(root);
    const cssColor=prop=>{
      ctx.fillStyle=css.getPropertyValue(prop).trim();
      return ctx.fillStyle;
    };
    accent=cssColor('--accent'); warm=cssColor('--warm'); ink=cssColor('--ink');
    light=css.colorScheme==='light';
    glow=[makeLight(accent),makeLight(warm)];
    resize();
  }
  function resize(){
    const box=hero.getBoundingClientRect(), focus=portrait.getBoundingClientRect();
    if(focus.width<16||box.height<16) return;
    pixel=Math.min(2,window.devicePixelRatio||1);
    scale=focus.width/600;
    mobile=matchMedia('(max-width:720px)').matches;
    width=box.width/scale; height=mobile ? 464:box.height/scale;
    left=(focus.left-box.left)/scale; top=(focus.top-box.top)/scale;
    const ch=mobile ? Math.ceil(focus.bottom-box.top+44) : Math.ceil(box.height);
    canvas.style.height=ch+'px';
    canvas.style.setProperty('--text-edge',(focus.left-box.left)+'px');
    canvas.width=Math.round(box.width*pixel);
    canvas.height=Math.round(ch*pixel);
    // Keep the wave field in viewport coordinates as the portrait changes size.
    viewportWidth=waves.clientWidth;
    viewportHeight=waves.clientHeight;
    const density=Math.min(pixel,1.5,Math.sqrt(2600000/Math.max(1,viewportWidth*viewportHeight)));
    waves.width=Math.round(viewportWidth*density);
    waves.height=Math.round(viewportHeight*density);
    flow.setTransform(density,0,0,density,0,0);
    crest=Math.min(viewportHeight*.54,focus.top-box.top+focus.height*.6);
    ribbonInk=flow.createLinearGradient(0,0,viewportWidth,0);
    const colors=mobile
      ? [[0,accent+'e4'],[.42,warm+'86'],[.72,accent+'95'],[1,warm+'e1']]
      : [[0,accent+'ff'],[.13,accent+'52'],[.34,warm+'45'],[.51,warm+'b7'],[.75,accent+'cb'],[1,accent+'ff']];
    for (const [offset,color] of colors) ribbonInk.addColorStop(offset,color);
    // Stable grid and depth falloff. No particles behind the paragraphs.
    texture=document.createElement('canvas');
    texture.width=canvas.width; texture.height=canvas.height;
    const c=texture.getContext('2d');
    const unit=pixel*scale;
    c.setTransform(unit,0,0,unit,left*unit,top*unit);
    c.fillStyle=accent;
    for(let x=-250;x<930;x+=21) for(let y=-140;y<445;y+=21) {
      const edge=exp(-((x-300)**2/195000+(y-182)**2/48000));
      c.globalAlpha=.26*edge; c.fillRect(x,y,1.35,1.35);
    }
    c.strokeStyle=accent; c.lineWidth=.8;
    for(let i=-22;i<=22;i++){
      c.globalAlpha=.13*exp(-i*i/180);
      c.beginPath();c.moveTo(300+i*20,233);c.lineTo(300+i*47,387);c.stroke();
    }
    for(let i=0;i<11;i++){
      c.globalAlpha=.14;
      const y=233+5.2*i+.95*i*i;
      c.fillRect(-420,y,1440,.8);
    }
    const mask=c.createRadialGradient(300,220,70,300,220,465);
    mask.addColorStop(0,'#000');mask.addColorStop(1,'transparent');
    c.globalAlpha=1; c.globalCompositeOperation='destination-in';
    c.fillStyle=mask; c.fillRect(-left,-top,width,height+top);
    render();
  }
  function spot(x,y,r,color=0,alpha=1) {
    ctx.globalAlpha=clamp(alpha)*(light ? .64:1);ctx.drawImage(glow[color],x-r,y-r,2*r,2*r);
  }
  function star(x,y,r,color=0) {
    spot(x,y,r*3,color,.64);
    ctx.globalAlpha=.92;ctx.fillStyle=color?warm:accent;
    ctx.beginPath();
    ctx.moveTo(x-r,y);ctx.quadraticCurveTo(x,y,x,y-r*1.28);
    ctx.quadraticCurveTo(x,y,x+r,y);ctx.quadraticCurveTo(x,y,x,y+r*1.28);
    ctx.quadraticCurveTo(x,y,x-r,y);ctx.fill();
  }
  function stardust(t,k){
    const low=mobile?0:Math.max(-left,-470);
    const R=Math.min(width-left,1100);
    for(const [u,v,z,j] of dust) {
      const x=low+(R-low)*u+12*sin(1.2*z+t*.17+j*7);
      const y=(v*430+t*(2+6*j))%430-48;
      const edge=(mobile?1:clamp((x+230)/320))*clamp((384-y)/65);
      const pulse=.5+.44*sin(t*1.1+j*45);
      const alpha=Math.min(.94,(.21+.56*pulse)*edge*k);
      if (alpha<.04) continue;
      const s=.53+z*z*1.7;
      if (z>.91) spot(x,y,s*4.5,j>.5?1:0,alpha*.83);
      ctx.fillStyle=j<.44?warm:accent;
      ctx.globalAlpha=alpha;ctx.fillRect(x,y,s,s);
    }
  }
  // A full-width ribbon flows behind the profile. A quieter echo sits behind the reading area.
  function ribbons(t) {
    const w=viewportWidth,h=viewportHeight;
    flow.clearRect(0,0,w,h);
    flow.strokeStyle=ribbonInk;
    const cursor=(left+pointer.x)*scale;
    const amplitude=Math.min(110,w*.16,h*.16);
    const samples=Math.min(340,Math.ceil(w/6));
    const frequency=mobile ? 5.6:9.8;
    for (let layer=0;layer<2;layer++) {
      const lines=layer ? 22 : mobile ? 28:43;
      const center=layer ? h*.83:crest;
      const span=amplitude*(layer ? .73:1);
      const phase=layer ? 2.4-t*.2:t*.38;
      const yAt=(x,u)=>{
        const q=frequency*x/w;
        const bend=.69*sin(q+phase+u*2.35)+.35*cos(1.43*q-.84*phase-2.5*u);
        const pull=layer ? 0:pointer.active*exp(-((x-cursor)**2)/25000)*(pointer.y-168)*scale*.24;
        return center+span*(bend+(u-.5)*1.1)+pull;
      };
      for(let i=0;i<lines;i++) {
        const u=i/(lines-1);
        flow.globalAlpha=(light ? .77:1)*(layer ? .057:.158)*(.8+.26*sin(u*8+phase));
        flow.lineWidth=layer ? .75:.92;
        flow.beginPath();
        for(let k=0;k<=samples;k++) {
          const x=k*w/samples;
          flow.lineTo(x,yAt(x,u));
        }
        flow.stroke();
        if(layer || i%3) continue;
        const x=w*((t*(.036+.008*cos(i))+i*.731)%1);
        const y=yAt(x,u);
        const intensity=.28+.32*clamp(x/w*5-1.9);
        flow.globalAlpha=intensity;
        flow.drawImage(glow[i%2],x-9,y-9,18,18);
        flow.fillStyle=i%2?warm:accent;
        flow.beginPath();flow.arc(x,y,1.3,0,TAU);flow.fill();
      }
    }
  }
  function orrery(t) {
    // Project tilted 3D debris belts, with a little perspective and a warm and cool stream.
    for(let j=0;j<2;j++){
      const angle=(j?-.68:.68)+.24*sin(t*.28+j*3)+(pointer.y-168)*.001;
      const a=cos(angle), b=sin(angle);
      const tilt=.69+.095*cos(.47*t+j*2.5);
      const point=(f,r,z)=>{
        const x=cos(f)*r, y=sin(f)*r*tilt+z, depth=sin(f);
        const s=1200/(1200+r*depth*.35);
        return [300+(x*a-y*b)*s,168+(x*b+y*a)*s,depth];
      };
      for(let n=0;n<6;n++) {
        ctx.beginPath();
        for(let k=0;k<=160;k++){
          const [x,y]=point(k*TAU/160,88+n*5.2,0);ctx.lineTo(x,y);
        }
        ctx.strokeStyle=j?warm:accent;ctx.globalAlpha=n===3 ? .52 : .17;
        ctx.lineWidth=n===3?1.15:.7;ctx.stroke();
      }
      const dir=j?-1:1;
      for(let i=j;i<belt.length;i+=2) {
        const [theta,dr,dz,h]=belt[i];
        const rad=103+(dr-.5)*31+4*sin(t*.5+theta);
        const [x,y,d]=point(theta+dir*t*(.32+.18*dr),rad,(dz-.5)*12);
        const opacity=(.28+.64*h)*(.75-.24*d);
        if(h>.93) spot(x,y,5+dr*3,j,opacity*.81);
        ctx.fillStyle=h>.89?ink:(j?warm:accent);
        ctx.globalAlpha=opacity;
        const r=.6+1.72*h*h;ctx.fillRect(x-r/2,y-r/2,r,r);
      }
      for(let k=0;k<3;k++){
        const f=dir*(.64*t+k*TAU/3+.6);
        for(let i=0;i<34;i++){
          const [x,y]=point(f-i*dir*.011,103.6,0);
          spot(x,y,6+(1-i/34)*3,j,(1-i/34)**2*.36);
          ctx.fillStyle=j?warm:accent;ctx.globalAlpha=(1-i/34)**2;
          ctx.beginPath();ctx.arc(x,y,2.15-i*.058,0,TAU);ctx.fill();
        }
        const [x,y]=point(f,103.6,0);spot(x,y,24,j,.67);
        ctx.globalAlpha=1;ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y,2,0,TAU);ctx.fill();
      }
    }
  }
  // Connect a hovered research shortcut to its quadrant on the portrait dial.
  let activePin=-1;
  const pins=[...portrait.querySelectorAll('.pin')];
  function signal(t) {
    if(activePin<0) return;
    const sx=activePin%2?1:-1, sy=activePin<2?-1:1;
    const x=300+sx*141,y=168+sy*121,endX=300+sx*86,endY=168+sy*87;
    const tone=activePin===1||activePin===2?1:0;
    ctx.strokeStyle=tone?warm:accent;
    ctx.globalAlpha=.88;ctx.lineWidth=1.45;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-21*sx,y);ctx.lineTo(endX,endY);
    ctx.stroke();
    const u=running?(t*1.3)%1:1;
    spot(x-(21+34*u)*sx,y-34*u*sy,16,tone);
    spot(endX,endY,24,tone,.68);
  }
  pins.forEach((el,i)=>{
    const update=()=>{activePin=pins.findIndex(p=>p.matches(':hover,:focus-visible')); if(!running) render();};
    for(const event of ['pointerenter','pointerleave','focus','blur']) el.addEventListener(event,update);
  });
  const satellites=[[210,88,0],[391,85,1],[210,251,1],[392,249,0]];
  function render(){
    if(!texture) return;
    if(viewer.open){updateViewer();return;}
    const unit=pixel*scale, t=time;
    ribbons(t);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(texture,0,0);
    ctx.setTransform(unit,0,0,unit,left*unit,top*unit);
    ctx.save();
    ctx.translate((pointer.x-300)*.024,(pointer.y-168)*.03);
    stardust(t,.82);
    if(pointer.active>.01 && pointer.x>-260) spot(pointer.x,pointer.y,146,0,pointer.active*.33);
    ctx.restore();
    orrery(t);
    signal(t);
    satellites.forEach(([x,y,c],i)=>star(x+6*cos(t*.46+i*2),y+6*sin(t*.62+i*3),3.9+1.4*cos(t*1.3+i),c));
    if(workcells){
      ctx.globalAlpha=1;
      workcells.draw(ctx,time,-1,Math.max(320,210*unit*1.35));
    }
    ctx.globalAlpha=1;
  }
  function frame(now) {
    animation=0;
    if (!running || document.hidden || (!inside&&!viewer.open)) return;
    if (now-last>=30){
      const dt=last?Math.min(.06,(now-last)/1000):0;
      last=now;
      time+=dt;
      const f=1-exp(-dt*6);
      pointer.x+=(pointer.tx-pointer.x)*f;pointer.y+=(pointer.ty-pointer.y)*f;
      pointer.active+=(pointer.goal-pointer.active)*f;
      render();
    }
    animation=requestAnimationFrame(frame);
  }
  function sync(){
    running=root.classList.contains('motion');
    toggle.setAttribute('aria-pressed',String(running));
    if(animation) cancelAnimationFrame(animation);
    animation=0;last=0;
    if(!running){pointer.x=pointer.tx=300;pointer.y=pointer.ty=168;pointer.active=pointer.goal=0;render();}
    hero.classList.toggle('asleep',!inside||document.hidden);
    waves.classList.toggle('dimmed',!inside);
    if((inside || viewer.open) && running && !document.hidden) animation=requestAnimationFrame(frame);
  }
  hero.addEventListener('pointermove',e=>{
    if(!running||e.pointerType==='touch') return;
    const r=portrait.getBoundingClientRect();
    pointer.tx=(e.clientX-r.left)/scale;
    pointer.ty=Math.min(345,Math.max(0,(e.clientY-r.top)/scale));
    pointer.goal=1;
  });
  hero.addEventListener('pointerleave',()=>{pointer.tx=300; pointer.ty=168;pointer.goal=0;});
  const layout=new ResizeObserver(resize);
  for (const el of [hero,portrait,waves]) layout.observe(el);
  new IntersectionObserver(([entry])=>{inside=entry.isIntersecting;sync();}).observe(hero);
  new MutationObserver(changes=>{
    if(changes.some(r=>r.attributeName==='data-theme')) palette();
    if(running!==root.classList.contains('motion')) sync();
  }).observe(root,{attributes:true,attributeFilter:['class','data-theme']});
  document.addEventListener('visibilitychange',sync);
  palette();sync();
})();
