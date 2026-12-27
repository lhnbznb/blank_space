const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
require('../../tests/browser-session.cjs')(async page=>{
  const errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/liubai.html')).href);
  await page.waitForSelector('body[data-ready=true] canvas[data-state]',{timeout:30000});
  const bridgesOnly=process.argv.includes('--bridges');
  const result=await page.evaluate(async bridgesOnly=>{
    const state=()=>JSON.parse(document.querySelector('canvas').dataset.state);
    const key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
    const frames=async(n=2)=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)};
    const wait=async fn=>{const until=performance.now()+10000;while(performance.now()<until){if(fn(state()))return;await frames(1)}throw Error(JSON.stringify(state()))};
    const tap=code=>{key(code);key(code,false)};
    const go=async i=>{const el=document.querySelector('select');el.value='t'+i;el.dispatchEvent(new Event('change'));await frames()};
    const read=async()=>{while(state().dialog){tap('KeyE');await frames()}};
    const pointer=(type,x,y,button=0)=>{
      const c=document.querySelector('canvas'),r=c.getBoundingClientRect(),s=state();
      c.dispatchEvent(new PointerEvent(type,{pointerId:1,button,
        clientX:r.left+(x-s.viewX)*s.zoom*r.width/960,
        clientY:r.top+(y-s.viewY)*s.zoom*r.height/540}));
    };
    async function paint(n,x,y,u,v,cancel=false){
      tap('Digit'+n);const before=state().available;
      pointer('pointerdown',x,y);pointer('pointermove',u,v);await frames();
      if(!state().preview||state().available!==before)throw Error('Preview changed balance');
      if(cancel)pointer('pointerdown',u,v,2);
      pointer('pointerup',u,v);await frames();
      if(state().preview||cancel!==(state().available===before))throw Error(document.querySelector('#quote').textContent);
    }
    const check=(ok,label)=>{if(!ok)throw Error(label+' '+JSON.stringify(state()))};
    const undo=async()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyZ',ctrlKey:true}));await frames()};
    async function smart(ps,name,wheel=0){
      const before=state().ink;
      pointer('pointerdown',...ps[0]);
      for(const p of ps.slice(1))pointer('pointermove',...p);
      if(wheel)document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:wheel}));
      await frames();
      const quote=document.querySelector('#quote').textContent;
      check(quote.startsWith(name)&&state().ink===before,'智能预览 '+quote);
      const fee=drag.preview.fee;
      pointer('pointerup',...ps.at(-1));await frames();
      check(Math.abs(before-state().ink-fee)<1e-6,'识别与计费不一致');
    }
    if(!bridgesOnly){
      await go(2);await read();
      await smart([[450,410],[1110,410]],'墨桥');await undo();
      check(state().ink===100&&g.effects.length,'撤销与回流');
      await smart([[450,410],[512,390],[570,364],[630,355],[715,335],[830,350],[920,370],[1110,410]],'自由笔画');
      key('KeyD');await wait(s=>s.x>660);
      check(state().ground&&g.paths[0].contact,'墨桥受力');
      await wait(s=>s.dialog&&s.phase===2);key('KeyD',false);
      await go(6);await read();
      const wave=[[290,840],[315,765],[268,720],[311,660],[290,540]];
      await smart(wave,'墨弹簧');await undo();
      await smart(wave,'墨绳',1);await undo();
      check(state().ink===100&&!g.ropes.length&&!state().pads,'改判撤销');
      await smart([[290,840],[290,580]],'墨绳');
      await smart([[650,590],[650,345]],'墨绳');
      for(const [x,y] of [[290,580],[650,345]]){
        key('KeyD');await wait(s=>s.x>x-16);key('KeyD',false);
        key('KeyW');await wait(s=>g.riding&&s.y<=y+1);key('KeyW',false);
        key('KeyS');await wait(s=>s.y>=y+25);key('KeyS',false);
        key('KeyW');await wait(s=>s.y<=y+1);key('KeyW',false);
        key('KeyD');tap('Space');await wait(s=>!g.riding&&s.ground&&s.x>x+70);key('KeyD',false);
      }
      check(!state().pads&&g.ropes.every(r=>r.used),'双绳路线');
      key('KeyD');await wait(s=>s.id==='2-3');key('KeyD',false);await read();
      const afterClimb=state().ink;
      check(afterClimb===94.75,'墨绳费用应跨关保留');
      await smart([[450,460],[530,390]],'墨阶');
      check(state().phase===1,'智能撑柜');await undo();
      check(state().phase===0&&state().ink===afterClimb,'撑柜撤销');
    }
    await go(2);await read();await paint(1,450,410,1110,410);
    key('KeyD');await wait(s=>s.dialog&&s.phase===2);key('KeyD',false);await read();
    const collected=state().ink;
    check(!state().paths&&collected===98.614,'首次收桥');
    await paint(1,450,410,1110,410);
    pointer('pointerdown',700,410,2);await frames();
    check(state().ink===collected&&!state().paths,'重画后全额回收');
    await paint(1,1110,410,450,410);
    key('KeyA');await wait(s=>s.x<800);key('KeyA',false);
    check(state().ground&&state().y===410,'重画后不能站立');
    key('KeyD');await wait(s=>s.x>1155);key('KeyD',false);
    pointer('pointerdown',710,410,2);await frames();
    const returned=state().ink;
    check(returned===97.228&&!state().paths,'走过重画桥后返八成');
    await go(3);await read();await paint(1,360,280,1360,490);
    key('KeyD');await wait(s=>s.phase===2);key('KeyD',false);
    const initial=state().ink;
    pointer('pointerdown',820,377);pointer('pointermove',940,402);await frames();
    const feedback=()=>document.querySelector('#quote').textContent;
    check(state().preview&&feedback().includes('不扣墨')&&state().ink===initial,'断口预览');
    pointer('pointerup',940,402);await frames();
    check(!state().preview&&feedback().includes('不扣墨')&&state().ink===initial&&state().paths===1,'断口结算');
    await paint(3,940,402,1030,310);
    pointer('pointerdown',1030,310,2);await frames();
    check(state().paths===1&&state().ink===initial,'断口旁的有效笔画回收');
    const after=state().ink;
    await paint(2,1440,490,1530,430);
    key('KeyD');await wait(s=>s.x>=790);tap('Space');
    await wait(s=>s.id==='1-3');key('KeyD',false);
    if(bridgesOnly)return {collected,returned,initial,after,next:state().id};
    // 只记录主画布实际画出的近距离标识，不调用交互函数代替按键。
    const ctx=document.querySelector('canvas').getContext('2d'),oldText=ctx.fillText;
    const signs=new Set();
    ctx.fillText=function(text,...rest){
      if(/^(E |S |W |空格 |F )/.test(text))signs.add(text);
      return oldText.call(this,text,...rest);
    };
    const jumped=[];
    for(const i of [0,2,4,5,7,10,14,16,17]){
      await go(i);await read();const y=state().y;
      tap('Space');await wait(s=>!s.ground&&s.y<y-10);jumped.push(state().id);
    }
    await go(5);await read();
    await paint(3,260,960,1110,480);await paint(3,1180,480,1540,240);
    key('KeyD');await wait(s=>s.id==='2-2');key('KeyD',false);await read();
    await paint(3,340,840,370,620);await paint(3,690,580,720,360);
    check(state().pads===0,'自由路线不能自动生成弹簧');
    key('KeyD');await wait(s=>s.id==='2-3');key('KeyD',false);
    await go(16);await read();
    key('KeyS');await frames(4);check(g.low,'普通地面蹲下');key('KeyS',false);
    await paint(3,300,885,470,805);
    const price=state().ink;
    for(const [x,y,u,v] of [[470,805,300,885],[350,885,350,650],[550,885,820,780]]){
      pointer('pointerdown',x,y);pointer('pointermove',u,v);pointer('pointerup',u,v);await frames();
      check(state().ink===price&&state().paths===1,'无效道路扣墨');
    }
    await paint(4,470,805,470,590);
    pointer('pointerdown',470,785,2);await frames();pointer('pointerdown',380,847,2);await frames();
    check(!state().paths&&!state().pads&&state().ink===100,'组合回收');
    key('ShiftLeft');key('KeyD');await wait(s=>s.x>=690);await frames(6);
    const stop=state().ink;await frames(12);check(stop<100&&state().ink===stop,'冲刺顶门白扣墨');
    key('ShiftLeft',false);key('KeyD',false);tap('KeyE');await wait(s=>s.phase===1);
    check(!g.canDraw,'开门演出不可画路');
    await go(10);await read();key('KeyD');await wait(s=>s.x>660);key('KeyD',false);
    key('KeyS');await wait(s=>s.phase===1&&s.dialog);key('KeyS',false);
    const levels=[];
    for(let i=0;i<21;i++){await go(i);levels.push(state().id)}
    await go(0);await read();key('KeyD');await wait(s=>s.x>226);tap('KeyE');
    await wait(s=>s.phase===1&&s.x>449);tap('KeyE');await wait(s=>s.phase===2&&s.x>671);
    key('KeyD',false);await paint(2,760,510,1060,330);key('KeyD');
    await wait(s=>s.id==='0-2');key('KeyD',false);
    const carry=state().ink;
    if(carry>=100||Math.abs(carry-94.96)>0.05)throw Error('墨量未跨关继承');
    tap('KeyR');await frames();if(state().ink!==carry)throw Error('回溯改变墨量');
    await go(2);await read();await paint(1,450,410,1110,410,true);
    await paint(1,450,410,1110,410);await paint(3,700,410,785,338);
    if(state().paths!==2)throw Error('Missing roads');
    pointer('pointerdown',785,338,2);await frames();
    pointer('pointerdown',600,410,2);await frames();
    if(state().paths||state().ink!==100)throw Error('右键回收失败');
    await go(6);await read();await paint(4,254,840,254,540);await paint(4,586,593,586,293);
    if(state().pads!==2)throw Error('Missing springs');
    tap('KeyJ');await frames();
    if(!state().ground||state().ink!==93)throw Error('J 仍然触发高跳');
    key('KeyD');await wait(s=>s.onPad);key('KeyD',false);await frames(20);
    if(!state().onPad||state().phase!==0)throw Error('第一次未按键就弹起');
    key('KeyD');tap('Space');await wait(s=>s.phase===1&&s.onPad&&s.x>500);
    key('KeyD',false);await frames(20);
    if(!state().onPad||state().phase!==1)throw Error('第二次未按键就弹起');
    key('KeyD');tap('Space');
    await wait(s=>s.id==='2-3');key('KeyD',false);
    await go(15);await read();key('KeyD');await wait(s=>s.x>550);tap('Space');
    await wait(s=>s.phase===1&&s.dialog);key('KeyD',false);await read();await frames(10);
    if(state().y!==485||state().ground)throw Error('未按 W 就翻上横梁');
    tap('KeyW');await wait(s=>s.ground&&s.y===440);
    await go(12);await read();
    key('KeyK');key('KeyS');key('KeyD');await wait(s=>s.y>646);key('KeyS',false);
    await wait(s=>s.x>650);key('KeyD',false);key('KeyW');
    await wait(s=>s.air&&s.dialog);const gas=state();
    await read();await wait(s=>s.oxygen>=100);
    if(gas.oxygen>=100||gas.ink>=100||state().ink!==gas.ink)throw Error('气室没有独立补氧');
    tap('KeyR');await wait(s=>s.air&&s.phase===1&&s.x===805);
    if(state().ink!==gas.ink)throw Error('气室回溯失败');
    await go(20);await read();key('KeyD');await wait(s=>s.x>1080);key('KeyS');
    await wait(s=>s.ending==='A');await read();const first=state();
    document.querySelector('#go').click();await frames();
    key('KeyA');await wait(s=>s.dialog>0);await read();key('KeyD');await wait(s=>s.x>1080);
    key('KeyS');await wait(s=>s.ending==='B');await read();
    ctx.fillText=oldText;
    return {levels,first,last:state(),jumped,signs:[...signs]};
  },bridgesOnly);
  if(bridgesOnly){assert.deepEqual(errors,[]);console.log(result);return}
  assert.equal(new Set(result.levels).size,21);
  for(const text of ['E 拾取','E 推动','E 开门','空格 弹跳','空格 抓梁','W 翻上','S 抱起','S 下楼'])assert.ok(result.signs.includes(text),text);
  assert.ok(result.first.won&&result.last.won);
  assert.deepEqual(errors,[]);console.log(result);
}).catch(e=>{console.error(e);process.exitCode=1});
