// 《留白》原创音序。以 D 为中心，暖场拨弦、追火鼓点、水下长音、窗前变奏。
function storySound(){
  let ac,bus,music,fx,noise,step=0,next=0,zone='',prev,walk=0,muted=false;
  const button=$('sound');
  const themes={
    room:[62,69,74,76,78,76,74,0,71,69,66,64,62,0,57,0],
    fire:[59,66,71,74,73,69,66,64,59,66,74,76,78,76,71,69],
    deep:[54,0,61,0,64,66,0,0,59,0,66,69,64,0,61,0],
    sky:[62,66,69,74,78,81,83,81,76,74,69,66,64,69,74,0],
    dawn:[74,0,69,0,66,0,64,0,62,0,57,0,0,0,0,0],
    home:[62,69,74,76,78,81,83,0,81,78,76,74,69,0,74,0]
  };
  function unlock(){
    if(muted||!window.AudioContext)return;
    try{
      if(!ac){
        ac=new AudioContext();
        bus=ac.createGain();music=ac.createGain();fx=ac.createGain();
        music.connect(bus);fx.connect(bus);bus.connect(ac.destination);
        noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(ac.state==='suspended')ac.resume().catch(()=>{});
    }catch{button.textContent='声音不可用';button.disabled=true}
  }
  function toggle(){
    muted=!muted;
    button.textContent=muted?'静音 M':'声音 M';
    button.setAttribute('aria-pressed',String(!muted));
    unlock();
  }
  button.onclick=toggle;
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(e.code==='KeyM')toggle();else unlock();
  });
  window.addEventListener('pointerdown',unlock);
  function note(out,pitch,time,length,volume,kind='sine',end=pitch,attack=.012){
    const hz=n=>440*2**((n-69)/12);
    const amp=ac.createGain(),t=time+length;
    let src;
    if(kind==='noise'){
      src=ac.createBufferSource();src.buffer=noise;
      const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=hz(pitch);
      src.connect(f);f.connect(amp);
    }else{
      src=ac.createOscillator();src.type=kind;src.frequency.setValueAtTime(hz(pitch),time);
      src.frequency.exponentialRampToValueAtTime(hz(end),t);src.connect(amp);
    }
    amp.connect(out);amp.gain.setValueAtTime(0,time);
    amp.gain.linearRampToValueAtTime(volume,time+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t);
    src.start(time);src.stop(t+.01);
  }
  function tick(){
    if(!ac||ac.state!=='running'||!bus)return;
    const t=ac.currentTime,i=g.level.i,p=g.p;
    const silent=muted||pause||helping||document.hidden;
    bus.gain.setTargetAtTime(silent?0:.68,t,.025);
    music.gain.setTargetAtTime(g.queue.length?.52:1,t,.12);
    const current={p,x:p.x,ground:p.grounded,ink:g.ink,loss:g.loss,active:g.active,
      shapes:g.order.length,air:g.inAir,phase:g.phase,oxygen:g.oxygen,drag:!!drag,kick:g.kick,scene:beat(),refund:g.effects.at(-1)};
    const a=prev;prev=current;
    if(silent)return;
    const z=g.restored?'home':g.end||i===20?'dawn':i>=17?'sky':i>=11&&i<=13?'deep':i>=8?'fire':'room';
    if(z!==zone){zone=z;step=0;next=t}
    if(t+.04>=next){
      const at=Math.max(t,next),j=step%16,n=themes[z][j];
      const beat=z==='fire'?.245:z==='deep'?.56:z==='sky'?.34:.46;
      const bass=({room:[38,45,47,43],fire:[35,38,43,45],deep:[42,38,35,40],sky:[38,43,47,45],dawn:[38,35,43,38],home:[38,43,45,38]})[z][j>>2];
      if(!(j%4)){
        note(music,bass,at,beat*6,.093,'sine',bass,.09);
        note(music,bass+19,at,beat*5,.043,'sine',bass+19,.18);
      }
      if(n){
        const pitch=n+(step%32>=16&&j===6?7:0);
        note(music,pitch,at,beat*3,.09,'sine',pitch,z==='deep'?.18:.014);
        if(z!=='deep')note(music,pitch+12,at,beat*.85,.021,'triangle');
      }
      if(z==='fire'&&j%2===0)note(music,48,at,.19,.11,'sine',29);
      step++;next=at+beat;
    }
    if(!a||p!==a.p){walk=0;return}
    const sound=(n,d,v,kind='sine',end=n,delay=0)=>note(fx,n,t+delay,d,v,kind,end);
    if(current.scene!==a.scene){
      if(current.scene==='spill')sound(88,.45,.1,'sine',66,.4);
      if(current.scene==='alarm'){sound(49,.84,.21,'noise');sound(39,.55,.14,'triangle',28,.11)}
      if(current.scene==='fire')sound(73,1.1,.19,'noise');
    }
    if(g.loss&&!a.loss){sound(53,.68,.17,'triangle',34);sound(68,.42,.16,'noise');return}
    if(g.loss||g.won)return;
    if(drag&&!a.drag)sound(91,.23,.11,'noise');
    if(current.shapes>a.shapes||a.drag&&g.ink<a.ink){
      sound(68,.18,.13,'sine',78);sound(81,.55,.11,'sine',81,.07);
    }else if(current.refund&&current.refund!==a.refund){
      sound(74,.24,.082,'sine',76);sound(81,.4,.075,'sine',81,.16);sound(86,.5,.052,'sine',86,.36);
    }else if(g.ink>a.ink)sound(81,.34,.14,'sine',62);
    if(current.air&&!a.air){sound(96,.65,.14,'noise');sound(76,.7,.13)}
    if(i>=11&&i<=13&&a.oxygen>15&&g.oxygen<=15)sound(60,.46,.16,'sine',48);
    if(g.active&&a.active!==g.active){
      sound(85,.44,.2,'noise');sound(g.active==='墨鳃'?54:62,.36,.1,'sine',76);
    }
    if(i>=11&&i<=13||i===18||i===19)return;
    if(g.kick!==a.kick)sound(41,.45,.15,'triangle',86);
    else if(!p.grounded&&a.ground&&p.vy<0)sound(61,.15,.075,'sine',73);
    if(i===15&&g.phase!==a.phase||i===16&&g.phase!==a.phase)sound(53,.25,.13,'triangle',43);
    if(!p.grounded||g.queue.length)return;
    walk+=Math.abs(p.x-a.x);
    if(!a.ground||walk>=56){
      walk=0;sound(73,.085,.12,'noise');sound(47,.095,.075,'sine',35);
    }
  }
  return {tick,get context(){return ac},get output(){return bus}};
}
