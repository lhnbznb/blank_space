// 通过主试玩选关和 DOM 事件检查短提示、气室与备用落点。
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
require('../../tests/browser-session.cjs')(async page=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/liubai.html')).href);
  await page.waitForSelector('body[data-ready=true] canvas[data-state]');
  console.log(await page.evaluate(async()=>{
    const canvas=document.querySelector('canvas'),menu=document.getElementById('level');
    const state=()=>JSON.parse(canvas.dataset.state),frame=()=>new Promise(requestAnimationFrame);
    const press=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
    const tap=k=>{press(k,true);press(k,false)};
    let held=[];
    function move(...ks){
      for(const k of held)if(!ks.includes(k))press(k,false);
      for(const k of ks)if(!held.includes(k))press(k,true);
      held=ks;
    }
    function check(ok,why){if(!ok)throw Error(why+' '+JSON.stringify(state()))}
    async function until(fn){
      const t=performance.now();do{await frame();check(!state().loss&&performance.now()-t<12500,String(fn))}while(!fn(state()));
    }
    const labels=new Set(),ctx=canvas.getContext('2d'),text=ctx.fillText;
    ctx.fillText=function(s,...args){labels.add(s);return text.call(this,s,...args)};
    const words=[];
    async function read(){while(state().dialog){words.push(document.getElementById('word').textContent);tap(state().memory?'KeyN':'KeyE');await frame()}}
    async function go(i){
      move();menu.value=i;menu.dispatchEvent(new Event('change'));await frame();await read();
      check(state().story,'主线');
    }
    const click=id=>document.getElementById(id).click();
    click('go');await frame();click('go');await frame();
    check(state().memory==='draw','书页');
    tap('KeyP');await frame();tap('KeyN');await frame();check(state().memory==='draw','暂停');
    tap('KeyP');await frame();click('skipMemory');await frame();
    check(!state().dialog&&!state().memory&&state().ink===100&&state().completeRun,'跳过序幕');
    menu.value='0';menu.dispatchEvent(new Event('change'));await frame();tap('KeyE');await frame();
    tap('KeyR');await frame();check(!state().memory&&!state().dialog&&state().ink===100,'回忆重试');
    const tips=[];
    for(const [i,word] of [[0,'移动'],[2,'画桥'],[5,'斜梁'],[6,'弹簧'],[8,'Shift'],[9,'Shift'],[10,'抱起'],[11,'墨鳃'],[15,'翻上'],[18,'F']]){
      await go(i);check(state().lesson.includes(word)&&labels.has(state().lesson),word);tips.push(state().lesson);
    }
    await go(8);move('KeyD','ShiftLeft');await until(q=>q.ink<100);
    check(!state().lesson,'已学冲刺');move();tap('KeyR');await frame();check(!state().lesson,'重试反复教学');
    await go(9);
    check(words.at(-1).startsWith('阿墨　')&&words.at(-1).includes('缺口'),'阿墨的建议');
    const pen=(type,x,y,button=0)=>{
      const r=canvas.getBoundingClientRect(),q=state();
      canvas.dispatchEvent(new PointerEvent(type,{button,pointerId:8,clientX:r.left+(x-q.viewX)*q.zoom*r.width/960,clientY:r.top+(y-q.viewY)*q.zoom*r.height/540}));
    };
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const shown=id=>!!document.getElementById(id).getClientRects().length;
    const meter=()=>document.getElementById('meter').textContent;
    check(!shown('level')&&!shown('short')&&shown('pens')&&!meter().includes('预留'),'比赛界面');
    click('pause');await frame();
    check(shown('level')&&shown('short')&&shown('sound')&&shown('retry')&&!shown('pens'),'暂停菜单');
    click('details');click('resume');await frame();check(meter().includes('预留'),'调试');
    tap('KeyP');await frame();click('details');tap('KeyP');await frame();
    await until(s=>s.reaction==='peek');
    tap('Digit1');pen('pointerdown',540,370);pen('pointermove',1135,440);pen('pointerup',1135,440);
    await until(s=>s.reaction==='hop');const price=100-state().ink;
    check(price>6&&price<6.6,'桥费');
    click('undo');await until(s=>s.reaction==='return');
    check(Math.abs(state().refund-price)<1e-6&&state().ink===100&&labels.has('+'+price.toFixed(2)),'回流金额');
    await until(s=>!s.refund);click('undo');await frame();
    check(!state().refund&&state().ink===100,'空撤销误报');
    tap('KeyR');await frame();
    move('KeyD');await until(q=>q.x>300);move();await wait(1300);
    check(state().safe&&state().fire===-170&&state().ink===100&&!state().paths,'观察期扣墨或追火');
    tap('Digit1');
    for(const [x,y,u,v] of [[540,370,745,395],[930,413,1135,440]]){
      pen('pointerdown',x,y);pen('pointermove',u,v);await frame();pen('pointerup',u,v);await frame();
      check(state().ink===100&&!state().paths,'旧平台仍可作为桥墩');
    }
    move('KeyD');await until(q=>q.x>408);move();await frame();
    check(!state().safe&&state().fire>-170,'越线未触发');
    click('pause');await frame();const stop=state().fire;
    await wait(300);check(state().fire===stop,'暂停菜单追火');click('resume');
    document.getElementById('tips').click();await wait(480);check(state().fire===stop,'查看提示追火');
    document.getElementById('closeGuide').click();pen('pointerdown',540,370);pen('pointermove',1135,440);
    await wait(500);check(state().preview&&state().fire===stop&&state().ink===100,'画桥时追火或收费');
    pen('pointerdown',1135,440,2);await frame();check(!state().paths&&state().ink===100,'取消扣墨');
    tap('KeyR');await frame();check(state().safe&&state().ink===100,'重试');
    move('KeyD');await until(q=>q.x>275);tap('Space');move('KeyD','KeyW');
    await until(q=>q.hang===215);move();tap('KeyW');move('KeyD');
    for(const x of [418,626,883]){await until(q=>q.ground&&q.x>=x);tap('Space')}
    await until(q=>q.id==='3-3');move();check(state().ink===100,'倾廊无墨路线');
    check(document.getElementById('word').textContent.includes('滑了出去'),'断口衔接');
    await go(11);move('KeyK','KeyD','KeyS');await until(q=>q.y>=660);move('KeyK','KeyD');
    await until(q=>q.x>=620);move('KeyK','KeyW');await until(q=>q.air);move();
    check(state().lesson.includes('补氧'),'气室一');const ink=state().ink;await until(q=>q.oxygen>=99.99);
    check(state().ink===ink&&state().lesson.includes('已满'),'补氧应不耗墨');
    await go(12);move('KeyK','KeyS','KeyD');await until(q=>q.y>=650);move('KeyK','KeyD');
    await until(q=>q.x>=570);move('KeyK','KeyW');await until(q=>q.air&&q.dialog);move();await read();
    check(state().lesson.includes('补氧')&&labels.has('气室 · 可补氧')&&state().reaction==='air','气室二');
    await go(15);move('KeyD');await until(q=>q.ground&&q.y===628);tap('Space');
    await until(q=>q.x>747);move();await until(q=>q.dialog);await read();move('KeyD');
    for(const x of [776,932]){await until(q=>q.ground&&q.x>=x);tap('Space')}
    await until(q=>q.id==='5-3');move();check(state().ink===100,'失手回岸');
    ctx.fillText=text;return {tips,air:true,recovery:true,upper:true,planning:true,cancel:true};
  }));
  assert.deepEqual(errors,[]);
}).catch(e=>{console.error(e.message);process.exitCode=1});
