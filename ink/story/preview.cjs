// 实机选关短片，输入仅来自页面事件。
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
require('../../tests/browser-session.cjs')(async page=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/liubai.html')).href);
  await page.waitForSelector('body[data-ready=true] canvas[data-state]');
  await require('./record.cjs')(page,true);
  const result=await page.evaluate(async()=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms)),raf=()=>new Promise(requestAnimationFrame);
    const c=document.querySelector('canvas'),menu=document.getElementById('level'),s=()=>JSON.parse(c.dataset.state);
    const press=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
    const tap=k=>{press(k,true);press(k,false)};
    let held=[],id;const log=[];
    function move(...keys){
      for(const k of held)if(!keys.includes(k))press(k,false);
      for(const k of keys)if(!held.includes(k))press(k,true);
      held=keys;
    }
    async function until(fn){
      const t=performance.now();
      do{await raf();if(s().loss||performance.now()-t>14000)throw Error(String(fn)+' '+JSON.stringify(s()))}while(!fn(s()));
    }
    async function start(i,caption){
      move();menu.value=i;menu.dispatchEvent(new Event('change'));await raf();id=s().id;
      window.movieCaption('独立选关   /   '+caption);
      while(s().dialog){await wait(1100);tap('KeyE');await raf()}
      await wait(700);
    }
    async function paint(n,x,y,u,v){
      tap('Digit'+n);const before=s().ink;
      function point(type,a,b){
        const r=c.getBoundingClientRect(),q=s();
        c.dispatchEvent(new PointerEvent(type,{button:0,pointerId:11,clientX:r.left+(a-q.viewX)*q.zoom*r.width/960,clientY:r.top+(b-q.viewY)*q.zoom*r.height/540}));
      }
      point('pointerdown',x,y);
      for(let j=1;j<=24;j++){point('pointermove',x+(u-x)*j/24,y+(v-y)*j/24);await wait(32)}
      await wait(250);point('pointerup',u,v);await raf();
      if(s().ink>=before)throw Error(document.getElementById('quote').textContent);
    }
    async function finish(){
      await until(q=>q.id!==id||q.dialog);move();
      while(s().id===id&&s().dialog){await wait(950);tap('KeyE');await raf()}
      if(s().id===id){move('KeyD');await until(q=>q.id!==id);move()}
      log.push([id,s().id,s().ink]);
    }
    window.movieCaption('三年前   /   给纸上的小猫添一笔。');
    await wait(1250);tap('KeyE');await raf();
    while(s().dialog){
      const scene=s().memory;
      if(!scene)throw Error('序幕未启动');
      if(scene==='draw'){
        const r=c.getBoundingClientRect();
        const ink=(type,x,y)=>c.dispatchEvent(new PointerEvent(type,{button:0,pointerId:15,
          clientX:r.left+x*r.width/960,clientY:r.top+y*r.height/540}));
        ink('pointerdown',709,253);
        for(let j=1;j<=32;j++){
          const f=j/32;ink('pointermove',709+77*f+18*Math.sin(2*Math.PI*f),253-111*f);await wait(34);
        }
        ink('pointerup',786,142);
      }else if(scene==='door'){
        window.movieCaption('今夜   /   走到左门边，推门查看。');
        move('KeyA');await until(q=>q.doorX<=215);move();await wait(450);tap('KeyE');
      }else{
        if(scene==='sleep')window.movieCaption('后来的日子   /   小满与阿墨');
        if(scene==='flower')window.movieCaption('三年后   /   补书阁');
        if(scene==='fire')window.movieCaption('走水   /   穿过藏书阁，一起逃到天窗。');
        await wait(Math.max(1000,Math.min(2000,document.querySelector('#word').textContent.length*85)));
        tap('KeyE');
      }
      await raf();
    }
    if(s().ink!==100)throw Error('回忆误扣墨');
    await start(2,'回字藏书阁   ·   听阿墨的，画两段桥翻过书柜');
    await paint(1,450,410,656,269);await paint(1,904,269,1110,410);
    move('KeyD');await finish();
    await start(5,'断梯   ·   沿三段旧梯梁画阶，再一口气跑上去');
    for(const span of [[260,960,660,720],[730,720,1110,480],[1180,480,1540,240]])await paint(2,...span);
    move('KeyD');await finish();
    await start(6,'藏书塔   ·   出口在左上角，借弹簧跨越两层书架');
    await paint(4,770,840,770,540);await paint(4,480,550,480,250);
    move('KeyA');
    for(let n=0;n<2;n++){await until(q=>q.onPad);tap('Space');await until(q=>!q.ground)}
    await until(q=>q.ground);if(s().y===392){await until(q=>q.x<247);tap('Space')}
    await finish();
    await start(7,'书崩   ·   从地上画出一小段阶梯，顶起倒下的书架');
    move('KeyD');await until(q=>q.x>312);move();await wait(900);
    if(!s().lesson.includes('撑起'))throw Error('撑柜教学');
    await paint(2,450,460,530,390);await wait(700);move('KeyD','KeyS');await finish();
    await start(9,'两层倾廊   ·   越过金线才会追火，先听阿墨的，画一座长桥');
    if(!s().lesson.includes('Shift'))throw Error('冲刺教学');
    move('KeyD');await until(q=>q.x>=289);move();await wait(5250);
    if(!s().safe||s().ink!==100||s().paths)throw Error('起跑区或建议计费');
    await paint(1,540,370,1135,440);
    await wait(880);
    move('KeyD','ShiftLeft');
    await until(q=>q.x>1170&&q.ground);move();
    const before=s().ink;
    window.movieCaption('右键回收   /   走过的桥，八成墨水回到阿墨身上。');
    const bridge=c.getBoundingClientRect(),q=s();
    c.dispatchEvent(new PointerEvent('pointerdown',{button:2,pointerId:11,
      clientX:bridge.left+(837.5-q.viewX)*q.zoom*bridge.width/960,
      clientY:bridge.top+(405-q.viewY)*q.zoom*bridge.height/540}));
    await raf();
    if(!s().refund||Math.abs(s().ink-before-s().refund)>.00001)throw Error('回收数值');
    await wait(1160);move('KeyD','ShiftLeft');
    await finish();
    await start(11,'沉没的书库   ·   从书架下方潜行，氧气会带入下一段');
    if(!s().lesson.includes('墨鳃'))throw Error('入水教学');
    move('KeyK','KeyD','KeyS');await until(q=>q.y>765);move('KeyK','KeyD');await finish();
    await start(14,'燃烧的天井   ·   从缓台向右上方连续弹跳');
    await paint(4,560,940,560,640);await paint(4,855,600,855,300);
    move('KeyD');
    for(const x of [550,844]){await until(q=>q.onPad&&q.x>=x);tap('Space');await until(q=>!q.ground)}
    await finish();
    await start(15,'抓梁   ·   短阶抬高断梯，墨桥连到对岸');
    await paint(2,600,550,660,440);await paint(1,890,440,1020,380);
    move('KeyD');
    await finish();window.movieCaption('留白   /   少画一笔，给阿墨多留一点墨。');
    return log;
  });
  assert.deepEqual(errors,[]);assert.equal(result.length,8);
  const info=await page.evaluate(()=>window.endMovie());
  assert.ok(info.bytes&&info.width===1152&&info.height===768);
  const chunks=[];
  for(let n=0;n<info.bytes;n+=524288)chunks.push(Buffer.from(await page.evaluate(n=>window.moviePart(n),n),'base64'));
  fs.writeFileSync(path.resolve(__dirname,'../../dist/留白-比赛版实机.webm'),Buffer.concat(chunks));
  console.log(info,result);
}).catch(e=>{console.error(e.message);process.exitCode=1});
