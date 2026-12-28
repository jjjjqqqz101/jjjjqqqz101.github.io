(() => {
  // Coordinate the effects with the existing language, navigation and motion controls.
  const intro=one('.intro');
  if(!root.classList.contains('motion')) root.classList.add('entered');
  intro.querySelector('.contacts').addEventListener('animationend',()=>root.classList.add('entered'),{once:true});
  const canMove=()=>root.classList.contains('motion') && !document.hidden;
  const effects=new Set();
  function play(el,frames,ms,delay=0){
    if(!canMove() || !el.animate) return;
    const effect=el.animate(frames,{duration:ms,easing:'cubic-bezier(.19,.78,.22,1)',delay,fill:'backwards'});
    effects.add(effect);
    effect.onfinish=effect.oncancel=()=>effects.delete(effect);
  }
  const marker=document.createElement('i');
  marker.className='indicator';
  marker.setAttribute('aria-hidden','true');
  nav.append(marker);
  const progress=document.createElement('div');
  progress.className='reading-line';
  progress.setAttribute('aria-hidden','true');
  bar.append(progress);
  function readProgress(){
    const end=root.scrollHeight-innerHeight;
    const fraction=end<=0?0:Math.max(0,Math.min(1,scrollY/end));
    progress.style.transform='scaleX('+fraction+')';
  }
  function align(){
    const link=nav.querySelector('[aria-current]');
    if(!link) return;
    marker.style.width=link.offsetWidth+'px';
    marker.style.transform='translate('+link.offsetLeft+'px,'+(link.offsetTop+link.offsetHeight-3)+'px)';
    readProgress();
  }
  addEventListener('scroll',readProgress,{passive:true});
  const measure=new ResizeObserver(align);
  [document.body,nav,...nav.querySelectorAll('a')].forEach(el=>measure.observe(el));
  new MutationObserver(align).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
  align();
  // The native meters keep the accessible values. Their fills interpolate without changing the data.
  const tracks=all('.bars meter').map(meter=>{
    const track=document.createElement('span');
    track.className='meter-track';
    meter.before(track);
    track.append(meter);
    const refresh=()=>track.style.setProperty('--fraction',meter.value / meter.max);
    refresh();
    new MutationObserver(refresh).observe(meter,{attributes:true,attributeFilter:['value']});
    return track;
  });
  const targets=all('main .entry,main .demos article,.certificates li,.patents li,.history dt,.history dd,.study > div,.results,.note');
  const seen=new WeakSet();
  const reveal=new IntersectionObserver(entries=>{
    let order=0;
    for(const entry of entries){
      const el=entry.target;
      if(!entry.isIntersecting || !el.offsetWidth || seen.has(el)) continue;
      seen.add(el);
      const delay=Math.min(order++,4)*53;
      play(el,[{opacity:.1,transform:'translateY(15px)'},{opacity:1,transform:'none'}],570,delay);
      if(el.matches('.results')){
        tracks.forEach((track,i)=>play(track,
          [{scale:'0 1',transformOrigin:'left'},{scale:'1 1',transformOrigin:'left'}],720,delay+i*65));
      }
    }
  },{threshold:.025});
  targets.forEach(el=>reveal.observe(el));
  function revealHeading(){
    const current=one('main > section:not([hidden])');
    if(!current) return;
    play(current.firstElementChild,[{opacity:0,transform:'translateX(-11px)'},{opacity:1,transform:'none'}],440);
  }
  new MutationObserver(changes=>{
    for(const {target} of changes) {
      if(target.hidden) continue;
      if(target.matches('main > section')){
        for(const el of targets) if(target.contains(el)) seen.delete(el);
        revealHeading();
      } else seen.delete(target);
    }
    align();
  }).observe(one('main'),{subtree:true,attributes:true,attributeFilter:['hidden']});
  revealHeading();
  tasks.forEach(button=>button.addEventListener('click',()=>{
    all('.bars b').forEach((b,i)=>play(b,[{opacity:.35,translate:'0 5px'},{opacity:1,translate:'0 0'}],360,i*40));
  }));
  all('video').forEach(player=>{
    for(const event of ['playing','ended','pause','emptied']){
      player.addEventListener(event,()=>player.classList.toggle('playing',event==='playing'));
    }
  });
  // Circular wipe grows from the selected swatch. Never snapshot a playing video.
  let transition;
  window.switchPalette=(button,apply)=>{
    if(!canMove() || !document.startViewTransition || videos.some(v=>!v.paused)){
      apply();return;
    }
    transition?.skipTransition();
    const rect=button.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const r=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
    root.classList.add('changing-palette');
    const current=document.startViewTransition(apply);
    transition=current;
    current.ready.then(()=>{
      root.animate({clipPath:['circle(4px at '+x+'px '+y+'px)','circle('+r+'px at '+x+'px '+y+'px)']},
        {duration:610,easing:'cubic-bezier(.24,.64,.26,1)',pseudoElement:'::view-transition-new(root)'});
    }).catch(()=>{ /* interrupted by a second selection */ });
    current.finished.finally(()=>{
      if(current===transition){root.classList.remove('changing-palette');transition=null;}
    });
  };
  new MutationObserver(()=>{
    if(!canMove()){
      if(!root.classList.contains('entered')) root.classList.add('entered');
      effects.forEach(a=>a.cancel());
      transition?.skipTransition();
    }
  }).observe(root,{attributes:true,attributeFilter:['class']});
})();
