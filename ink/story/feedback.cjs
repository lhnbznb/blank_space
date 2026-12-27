const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
require('../../tests/browser-session.cjs')(async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/liubai.html')).href);
  await page.waitForSelector('body[data-ready=true] canvas[data-state]',{timeout:30000});
  const report=await page.evaluate(async()=>{
    const el=id=>document.getElementById(id);
    const state=()=>JSON.parse(document.querySelector('canvas').dataset.state);
    const raf=()=>new Promise(requestAnimationFrame);
    const wait=async fn=>{const deadline=performance.now()+18000;do{await raf();if(fn(state()))return}while(performance.now()<deadline);throw Error(String(fn)+' '+JSON.stringify(state()))};
    const key=(code,on=true)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
    const tap=code=>{key(code);key(code,false)};
    const read=async()=>{while(state().dialog){tap('KeyE');await raf()}};
    const go=async i=>{el('level').value=i;el('level').dispatchEvent(new Event('change'));await raf();await read()};
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const check=(v,m)=>{if(!v)throw Error(m+JSON.stringify(state()))};
    const toggle=async()=>{el('tips').click();await raf()};
    const checkHelp=async()=>{
      check(el('guide').hidden,'unexpected help');
      const s=state(),fire=g.fire;await toggle();const hint=el('hint').textContent;
      check(!!hint&&!el('guide').hidden,'missing help');
      await sleep(320);check(g.fire===fire,'fire');check(JSON.stringify(s)===JSON.stringify(state()),'not frozen');
      await toggle();check(el('guide').hidden,'not hidden');return hint;
    };
    await checkHelp();await go(14);
    const ctx=score.context,meter=ctx.createAnalyser(),samples=new Float32Array(meter.fftSize);
    score.output.connect(meter);
    const peak=()=>{meter.getFloatTimeDomainData(samples);return Math.max(...samples.map(Math.abs))};
    await wait(()=>peak()>.002);
    const loud=peak();tap('KeyM');await sleep(420);const quiet=peak();
    check(quiet<.0001,'mute');el('sound').click();await wait(()=>peak()>.002);
    const legs=new Set(),c=document.querySelector('canvas').getContext('2d'),orig=c.drawImage;
    c.drawImage=function(img,...a){
      for(let n=1;n<=4;n++)if(img===stageImages['walk'+n])legs.add(n);
      return orig.call(this,img,...a);
    };
    key('KeyD');await wait(s=>s.x>580);key('KeyD',false);c.drawImage=orig;
    check(legs.size===4,'carry');
    await go(8);key('KeyD');await wait(s=>s.x>180);key('KeyD',false);
    await checkHelp();
    const water=[];
    for(const target of [23,40]){
      await go(11);await wait(s=>s.oxygen<=target+45.6);
      key('KeyK');key('KeyD');key('KeyS');
      await wait(s=>s.y>=660);key('KeyS',false);await wait(s=>s.x>=510);key('KeyW');
      await wait(s=>s.y<=220);key('KeyW',false);await wait(s=>s.x>=1000);key('KeyS');
      await wait(s=>s.y>=665);key('KeyS',false);await wait(s=>s.id==='4-2');
      const entry=state().oxygen;check(Math.abs(entry-target)<1.2,'oxygen');
      await read();const enterHint=await checkHelp();
      key('KeyK');key('KeyD');key('KeyS');await wait(s=>s.y>=640);key('KeyS',false);
      await wait(s=>s.x>=565);key('KeyD',false);key('KeyK',false);
      const turnHint=await checkHelp();await sleep(360);
      key('KeyK');key('KeyW');await wait(s=>s.air&&s.dialog);
      check(enterHint.includes('K + S + D')&&turnHint.includes('K + W'),'turn');
      water.push({entry,arrival:state().oxygen,ink:state().ink,enterHint,turnHint});
    }
    return {water,legs:[...legs],loud,quiet};
  });
  console.log(report);assert.deepEqual(errors,[]);
}).catch(e=>{console.error(e);process.exitCode=1});
