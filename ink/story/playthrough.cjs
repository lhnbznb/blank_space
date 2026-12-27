// 只通过页面的 DOM 事件操作，不改关卡状态、时钟、物理或存档。
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const files=require('node:fs');
const tiles=files.readdirSync(path.resolve(__dirname,'../../ink-art/stage/tiles')).filter(x=>x.endsWith('.png')).map(x=>x.slice(0,-4));
require('../../tests/browser-session.cjs')(async page=>{
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.text().startsWith('PASS '))console.log(m.text())});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/liubai.html')).href);
  await page.waitForSelector('body[data-ready=true] canvas[data-state]',{timeout:30000});
  const movie=process.argv.includes('--record');
  if(movie)await require('./record.cjs')(page);
  const saveInk=process.argv.includes('--save-ink');
  const report=await page.evaluate(async ({movie,saveInk})=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const surface=document.querySelector('canvas'),ctx=surface.getContext('2d');
    const state=()=>JSON.parse(surface.dataset.state);
    const raf=()=>new Promise(requestAnimationFrame);
    const check=(yes,code)=>{if(!yes)throw Error(code+' '+JSON.stringify(state()))};
    await document.fonts.load('24px AmoInk','阿墨');
    check([...document.fonts].some(f=>f.family==='AmoInk'&&f.status==='loaded'),'font');
    const names=new Map(Object.entries(stageImages).map(([name,img])=>[img,name]));
    nightImages.forEach((img,i)=>names.set(img,'bg:'+locationsList[i].id));
    for(const [img,name] of names)check(img.complete&&img.naturalWidth>0&&img.naturalHeight>0,name);
    const seen={},sampled={},poses=new Set(),roadChecks=new Set(),markers=new Set();
    const original=ctx.drawImage;
    let scene;
    ctx.drawImage=function(img,...a){
      const asset=names.get(img);
      if(asset?.startsWith('bg:'))scene=asset.slice(3);
      const result=original.call(this,img,...a);
      if(asset&&scene){
        (seen[scene]??=new Set()).add(asset);
        if(asset==='grab'){
          const key=Object.entries(gripMeta.frames).find(([,v])=>v.frame.x===a[0]&&v.frame.y===a[1]);
          if(key)poses.add(key[0]);
        }
        if(asset==='xiaoman')poses.add('water-'+a[1]/272);
        if(asset==='amo')poses.add('ink-'+a[1]/272);
      }
      return result;
    };
    const press=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
    const tap=code=>{press(code,true);press(code,false)};
    const keysDown=new Set();
    function hold(...list){
      for(const code of keysDown)if(!list.includes(code)){press(code,false);keysDown.delete(code)}
      for(const code of list)if(!keysDown.has(code)){press(code,true);keysDown.add(code)}
    }
    const pen=(type,x,y,button=0)=>{
      const r=surface.getBoundingClientRect(),s=state();
      surface.dispatchEvent(new PointerEvent(type,{pointerId:7,button,
        clientX:r.left+(x-s.viewX)*s.zoom*r.width/960,clientY:r.top+(y-s.viewY)*s.zoom*r.height/540}));
    };
    async function paint([tool,x,y,u,v]){
      const ink=state().ink;tap('Digit'+tool);pen('pointerdown',x,y);if(movie)for(let n=1;n<=20;n++){pen('pointermove',x+(u-x)*n/20,y+(v-y)*n/20);await wait(26)}
      else pen('pointermove',u,v);
      await raf();check(state().preview&&state().ink===ink,'预览');
      pen('pointerup',u,v);await raf();check(state().ink<ink,document.querySelector('#quote').textContent);
    }
    const strokes={
      '0-1':[[2,760,510,1060,330]],'1-1':[[1,450,410,1110,410]],
      '1-2':[[1,360,280,1360,490],[2,1440,490,1530,430]],'1-3':[[1,340,400,1490,400]],
      '2-1':[[2,260,960,660,720],[2,730,720,1110,480],[2,1180,480,1540,240]],
      '2-2':[[4,254,840,254,540],[4,586,593,586,293]],'2-3':[[2,450,460,530,390]]
    };
    const takeoff={'0-2':[816],'1-2':[789],'3-1':[507,1163],'5-2':[550,851]};
    if(!movie){
      strokes['1-1']=[[1,450,410,656,269],[1,904,269,1110,410]];
      if(!saveInk)strokes['3-2']=[[1,540,370,1135,440]];
      strokes['2-2']=[[4,770,840,770,540],[4,480,550,480,250]];
      strokes['5-1']=[[4,560,940,560,640],[4,855,600,855,300]];
      if(saveInk){
        delete strokes['1-1'];delete strokes['2-2'];delete strokes['5-1'];
        takeoff['1-1']=[1021];
        delete strokes['2-1'];
        takeoff['2-1']=[242,432,555,710,890,1150,1310,1470];
      }
    }
    // 采样实际画布，另用当前关卡数据检查绘制函数返回的世界坐标。
    const scratch=document.createElement('canvas');scratch.width=960;scratch.height=540;
    function probe(s){
      const id=s.ending?'7-'+(s.ending==='C'?'B':s.ending):s.id;
      if(scene!==id)return;
      if(!sampled[id]){
        const pixels=ctx.getImageData(0,0,surface.width,surface.height).data;
        const colors=new Set();
        for(let j=0;j<pixels.length;j+=400)colors.add((pixels[j]<<16)+(pixels[j+1]<<8)+pixels[j+2]);
        check(colors.size>100,'空白画面 '+id);
        sampled[id]=colors.size;
        console.log('PASS '+id+' colors='+colors.size+' ink='+s.ink.toFixed(2)+' oxygen='+s.oxygen.toFixed(1));
      }
      const key=id+'/'+s.phase+'/'+s.paths+'/'+s.pads;
      if(s.ending||roadChecks.has(key))return;
      const trace=stagePaint(scratch.getContext('2d'),g,{live:true});
      const expect=(type,...a)=>check(trace.some(r=>r[0]===type&&a.every((v,j)=>Math.abs(v-r[j+1])<0.001)),type+' '+a);
      for(const r of g.roads){
        const ps=r.points;
        for(let j=1;j<ps.length;j+=r.type==='wood'?2:1){
          const u=ps[j-1],v=ps[j];
          expect(r.type==='wood'?'step':r.type,u.x,u.y,v.x,v.y);
        }
      }
      for(const b of g.blocks)expect('block',...b.slice(0,4));
      for(const pad of g.springs)if(!pad.burnt)expect('spring',pad.x,pad.y);
      if(id==='5-2')expect('grip',604,441,746,441);
      roadChecks.add(key);
    }
    let current='',jumps=0,painted=false,back=movie,got=false,started=performance.now(),roomTime=started;
    const retries=[],order=[],storyWords=new Set();
    try{
      for(;;){
        await raf();const s=state(),{id,x,y,phase:k}=s;
        check(performance.now()-started<280000&&performance.now()-roomTime<(movie?75000:34000),'超时');
        if(id!==current){current=id;order.push(id);roomTime=performance.now();jumps=0;painted=false}
        probe(s);
        if(s.loss){
          retries.push([id,s.loss,x,y]);check(retries.length<=3,s.loss);
          hold();tap('KeyR');jumps=0;painted=false;roomTime=performance.now();continue;
        }
        if(s.won){
          console.log('PASS END '+s.ending+' ink='+s.ink);
          if(back){check(s.ending===(saveInk?'C':'B')&&s.ink===(movie||saveInk?100:0),'回头');break}
          check(s.ending==='A'&&Math.abs(s.ink-Math.max(0,s.wingStart-25))<1e-6,'直接下梯');
          back=true;roomTime=performance.now();document.querySelector('#go').click();continue;
        }
        if(s.dialog){
          hold();if(id==='7-1'&&back&&x<230)got=true;
          storyWords.add(document.querySelector('#word').textContent);
          if(s.memory){
            check(s.ink===100&&!s.paths&&!s.pads,'序幕扣墨');
            if(saveInk){tap('KeyN');await raf();check(!state().dialog&&!state().memory,'跳过');continue}
            if(s.memory==='draw'){
              const stroke=(kind,u,v)=>pen(kind,s.viewX+u/s.zoom,s.viewY+v/s.zoom);
              stroke('pointerdown',709,250);stroke('pointercancel',716,210);await raf();
              check(state().memory==='draw','取消');
              stroke('pointerdown',709,250);stroke('pointermove',750,234);
              stroke('pointermove',748,170);stroke('pointerup',786,142);
              await raf();check(state().memory==='spill','第一笔');continue;
            }
            if(s.memory==='door'){
              hold('KeyA');while(state().doorX>215&&performance.now()-roomTime<10000)await raf();
              hold();check(state().doorX<=215,'走到门边');
            }
          }
          if(movie)await wait(Math.max(1250,Math.min(2950,document.querySelector('#word').textContent.length*95)));
          tap('KeyE');continue;
        }
        if(strokes[id]&&!painted&&(id!=='0-1'||k>=2)){
          hold();for(const path of strokes[id])await paint(path);
          painted=true;continue;
        }
        if(id==='0-1'&&(!k&&x>=240||k===1&&x>445)||id==='5-3'&&!k&&x>643)tap('KeyE');
        if(id==='5-2'&&k===1){markers.add('grip');hold();tap('KeyW');continue}
        if(s.climbing){hold();continue}
        if(s.hang){hold();tap('KeyW');continue}
        if(id==='3-2'){
          if(saveInk){
            if(s.ground&&x>=[275,418,626,883][jumps]){tap('Space');jumps++}
            hold('KeyD',...(jumps===1?['KeyW']:[]));
          }else{
            if(x>1170&&s.ground&&s.paths){
              hold();
              const before=s.ink;pen('pointerdown',837.5,405,2);await raf();
              check(!state().paths&&Math.abs(state().ink-before-Math.hypot(595,70)*.0105*.8)<1e-5,'长桥回收');
              check(Math.abs(state().refund-(state().ink-before))<1e-5,'用后回收反馈');
            }
            hold('ShiftLeft','KeyD');
          }
          continue;
        }
        if(id==='5-2'&&!movie){
          if(s.ground&&!jumps&&x>=550){tap('Space');jumps++}
          if(k===2&&s.ground&&!saveInk&&!painted){
            hold();await paint([1,890,440,1020,380]);painted=true;
          }
          if(k===2&&saveInk&&s.ground&&jumps===1&&x>=850){tap('Space');jumps++}
          hold('KeyD',...(jumps===2?['KeyW']:[]));continue;
        }
        if(saveInk&&id==='2-1'){
          if(s.riding){
            if(y>475)hold('KeyW');else{hold('KeyD');tap('Space')}
          }else{
            if(s.ground&&x>=takeoff[id][jumps]){tap('Space');jumps++}
            hold('KeyD',...(jumps===2||jumps===5&&x<967||jumps===6?['KeyW']:[]));
          }
          continue;
        }
        if(!movie&&id==='2-2'){
          if(!saveInk){
            if(s.ground&&(s.onPad||y===392&&x<245))tap('Space');
            if(s.onPad)markers.add('spring');
            hold('KeyA');
          }else if(s.riding){
            if(y>321)hold('KeyW');else{hold('KeyA');tap('Space');jumps=4}
          }else{
            if(s.ground&&(jumps===0||jumps===1&&y===762||jumps===2&&y===684&&x>=740||jumps===4&&x<719||jumps===5&&x<518||jumps===6&&x<352)){
              jumps++;tap('Space');
            }
            if(jumps===3)hold('KeyD','KeyW');
            else hold(jumps===2&&s.ground&&y===684?'KeyD':'KeyA');
          }
          continue;
        }
        if(id==='5-1'&&saveInk){
          if(s.riding){
            const first=s.riding===444;
            if(y>(first?805:383))hold('KeyW');
            else{hold('KeyD');tap('Space');jumps=first?2:6}
          }else if(!jumps){hold('KeyD');if(x>555)jumps=1}
          else if(jumps===1){
            hold('KeyA',...(x<530?['KeyW']:[]));if(x<530&&s.ground)tap('Space');
          }else if(jumps===2){hold('KeyD',...(x>482?['KeyW']:[]));if(s.ground)jumps=3}
          else if(jumps<6){
            if(s.ground&&(jumps===3&&x<565||jumps===4&&x<410)){tap('Space');jumps++}
            hold('KeyA',...(jumps===5&&x<185?['KeyW']:[]));
            if(jumps===5&&s.ground&&x<185)tap('Space');
          }else{if(s.ground&&jumps===6&&x>348){tap('Space');jumps++}hold('KeyD')}
          continue;
        }
        if(id==='5-1'&&s.onPad&&x>=(y>800?550:844))tap('Space');
        if(s.ground&&(x>=takeoff[id]?.[jumps]||id==='2-2'&&s.onPad)){
          tap('Space');jumps++;
        }
        if(id==='1-1'&&saveInk)hold('KeyD',...(x>550&&x<930?['KeyS']:[]));
        else if(id==='3-1'||id==='3-2')hold('ShiftLeft','KeyD');
        else if(id==='2-3'||id==='3-3')hold('KeyS','KeyD');
        else if(id==='4-1'){
          const dy=x<510?(y<660?'KeyS':''):x<1000?(y>220?'KeyW':''):(y<665?'KeyS':'');
          hold('KeyK','KeyD',...[dy].filter(Boolean));
        }else if(id==='4-2'){
          if(s.air&&k&&s.oxygen<99.99)hold();
          else if(x>=565&&!k)hold('KeyK','KeyW');
          else hold('KeyK','KeyD',...(y<650?['KeyS']:[]));
        }else if(id==='4-3')hold('KeyD','KeyW','KeyK');
        else if(id==='6-1')hold('KeyD','KeyF');
        else if(id==='6-2'||id==='6-3'){
          const target=id==='6-3'?480:y>1340?210:750;
          const steering=Math.abs(x-target)<5?[]:[x>target?'KeyA':'KeyD'];
          hold(...steering,'KeyF');
        }else if(id==='7-1')hold(back&&!got?'KeyA':'KeyD',...(x>1070?['KeyS']:[]));
        else hold('KeyD');
        if(s.onPad)markers.add('spring');
        if(s.air&&id==='4-2'&&s.oxygen>=99.99)markers.add('breath');
      }
      const words=[...storyWords].join('|');
      if(!movie){
        for(const part of ['我想画一双翅膀','没有用完过一瓶墨',saveInk?'我们一起画':'今天教你的'])check(words.includes(part),part);
        if(!saveInk)check(words.includes('谁都不许丢下谁')&&words.includes('烧断了')&&seen['0-1'].has('memory_promise'),'回忆');
        console.log('PASS '+(saveInk?'skip':'draw, promise, door')+' + wings + A / '+(saveInk?'C':'B'));
      }
      for(const [id,assets] of Object.entries(seen)){
        check(assets.has('bg:'+id)&&sampled[id]>100,'缺失场景 '+id);
        check([...assets].some(n=>/^(idle|look|run|hug|sit|jump|fall|sprint|fly|xiaoman|grab|blink|keep)/.test(n)),'人物 '+id);
      }
      return {order,checks:roadChecks.size,retries,markers:[...markers],poses:[...poses],scenes:Object.keys(sampled),
        used:[...new Set(Object.values(seen).flatMap(v=>[...v]))],images:names.size,elapsed:(performance.now()-started)/1000};
    }finally{hold();ctx.drawImage=original}
  },{movie,saveInk});
  if(movie){
    const info=await page.evaluate(()=>window.endMovie());
    console.log(info,report.order,report.retries);
    assert.deepEqual(errors,[]);assert.equal(report.order.length,7);
    assert.ok(info.seconds>=60&&info.seconds<=180&&info.width===1152);
    const parts=[];
    for(let n=0;n<info.bytes;n+=524288)parts.push(Buffer.from(await page.evaluate(n=>window.moviePart(n),n),'base64'));
    files.writeFileSync(path.resolve(__dirname,'../../dist/留白-实机演示.webm'),Buffer.concat(parts));
    return;
  }
  const missing=tiles.filter(n=>!report.used.includes(n));
  console.log(JSON.stringify({...report,missing}));
  assert.deepEqual(errors,[]);assert.equal(report.scenes.length,23);
  assert.equal(new Set(report.order).size,21);assert.deepEqual(missing,[]);
  assert.deepEqual(report.markers,saveInk?['breath','grip']:['spring','breath','grip']);
}).catch(e=>{console.error(e);process.exitCode=1});
