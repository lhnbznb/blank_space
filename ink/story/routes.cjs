// 在构建后的离线试玩中用 DOM 操作，不改物理、时间和游戏状态。
const {pathToFileURL}=require('node:url'),path=require('node:path');
require('../../tests/browser-session.cjs')(async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/^ROUTE/.test(m.text()))console.log(m.text())});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/liubai.html')).href);
  await page.waitForSelector('body[data-ready=true] canvas[data-state]');
  await page.evaluate(async filter=>{
    const canvas=document.querySelector('canvas'),level=document.querySelector('#level');
    const read=()=>JSON.parse(canvas.dataset.state),frame=()=>new Promise(requestAnimationFrame);
    const key=(code,v)=>window.dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code}));
    const tap=k=>{key(k,true);key(k,false)};
    let held='',log=[],dialog=0,last,started;
    function hold(s=''){
      for(const c of held)if(!s.includes(c))key('Key'+c,false);
      for(const c of s)if(!held.includes(c))key('Key'+c,true);
      held=s;
    }
    function check(ok,why){if(!ok)throw Error(why+' '+JSON.stringify(read()))}
    function pointer(type,x,y,button=0){
      const s=read(),r=canvas.getBoundingClientRect(),a=(x-s.viewX)*s.zoom/960,b=(y-s.viewY)*s.zoom/540;
      check(a>=0&&a<=1&&b>=0&&b<=1,'outside camera');
      canvas.dispatchEvent(new PointerEvent(type,{pointerId:7,button,clientX:r.left+a*r.width,clientY:r.top+b*r.height}));
    }
    async function paint(tool,x,y,u,v,valid=true){
      const before=read().ink;
      tap('Digit'+tool);pointer('pointerdown',x,y);pointer('pointermove',u,v);
      await frame();check(read().preview&&read().ink===before,'preview');
      pointer('pointerup',u,v);await frame();
      check(valid?read().ink<before:read().ink===before,'charge '+[tool,x,y,u,v]);
    }
    const first=[2,260,960,660,720],mid=[2,730,720,1110,480],end=[2,1180,480,1540,240];
    const routes=[
      [2,'bridge',[[1,450,410,1110,410]],[],[]],
      [2,'posts',[],[430,604,791,980],[442,467,442]],
      [2,'spring',[[4,421,410,421,242],[1,848,263,1110,410]],[[416,'W']],[263]],
      [5,'stairs',[first,mid,end],[],[]],
      [5,'cases',[mid],[242,432,590,1150,1313,1471],[882,800,720,480,397,315,240]],
      [5,'rope',[first,end],[[712,'R',606],1022],[720,554,480]],
      [6,'springs',[[4,254,840,254,540],[4,586,593,586,293]],[240,577],[360]],
      [6,'grips',[],[[90,'B',140],[140,'W'],[315,'B',382],[400,'B',463],[463,'W'],668],[766,686,534,450,360]],
      [6,'ink',[[3,2,573,238,573],[4,250,840,250,710],[5,625,588,625,346]],[[234,'A'],226,[603,'R',352]],[573,360]],
      [14,'stairs',[],[],[680,200]],
      [14,'rope',[],[[440,'W'],[564,'R',518],967,1178],[837,475,401,323]],
      [14,'spring',[],[[895,'L'],1178],[401,323]],
      [15,'original',[],[550,851],[440,380]],
      [15,'high',[[4,338,610,338,374]],[[333,'W'],[590,'W'],834],[316,245,380]],
      [15,'low',[],[[661,'B',754],777,925],[628,554,471,380]]
    ];
    let fails=0;
    for(const [i,name,strokes,moves,need] of routes){
      const label=i+'-'+name;
      if(filter.length&&!filter.includes(label))continue;
      try{
        hold();level.value='t'+i;level.dispatchEvent(new Event('change'));await frame();
        while(read().dialog){tap('KeyE');await frame()}
        const id=read().id;
        log=[];dialog=0;last=null;started=performance.now();
        if(i===6&&name==='ink'){
          await paint(3,279,686,355,686,false);
          await paint(3,2,573,238,573);
          await paint(3,238,573,2,573,false);
          pointer('pointerdown',120,573,2);await frame();
          check(read().ink===100&&!read().paths,'refund');
          await paint(5,625,588,625,346);
          tap('KeyR');await frame();
          check(read().ink===100&&!read().ropes,'retry');
        }
        if(i===5&&name==='rope'){
          await paint(5,852,405,852,708,false);
          pointer('pointerdown',852,612,2);await frame();
          check(read().ink===100,'fixed rope');
        }
        for(const stroke of strokes)await paint(...stroke);
        let j=0,mode='',top=0,pad=false,link=false,ridden=false;
        const grips=new Set();
        for(;;){
          await frame();const s=read(),{x,y}=s;
          if(s.id!==id)break;
          check(!s.loss&&performance.now()-started<14000,'stuck');
          if(s.dialog){hold();dialog++;tap('KeyE');continue}
          if(s.climbing){hold();continue}
          if(s.hang||i===15&&s.phase===1){
            hold();tap('KeyW');mode='';grips.add(Math.round(s.hang??441));log.push(['W',s.hang]);continue;
          }
          if(s.riding){
            ridden=true;
            if(y>top)hold('W');
            else{hold('D');tap('Space');mode=''}
            continue;
          }
          if(s.ground){
            if(last!==y){log.push([Math.round(x),Math.round(y)]);last=y}
            if(i===14&&name==='spring'&&!pad&&x>740){
              hold();await paint(4,903,680,903,468);pad=true;continue;
            }
            if(i===14&&name==='spring'&&!link&&y===323){
              hold();await paint(1,1350,323,1550,251);link=true;continue;
            }
            const [target,m='',z]=[].concat(moves[j]);
            if(x>=target){
              j++;mode=m;top=z;
              if(!(i===6&&m==='R'))tap('Space');
            }
          }else last=null;
          if(mode==='B'&&x>=top){hold();if(s.ground)mode='';continue}
          hold(mode==='A'?'AW':mode==='R'||mode==='W'||mode==='L'&&x>990?'DW':'D');
        }
        check(j===moves.length&&need.every(y=>log.some(a=>a[0]!=='W'&&a[1]===y)),'missed platform');
        check(!moves.some(a=>a[1]==='R')||ridden,'rope');
        const climbs=grips.size;
        check(climbs>=moves.filter(a=>['W','A','L'].includes(a[1])).length,'grips '+[...grips]);
        if(i===14&&name==='spring')check(link,'missing link');
        if(i===6&&name==='ink')check(grips.has(573),'player beam');
        if(!strokes.length&&!pad)check(read().ink===100,'unexpected ink');
        check(i!==2&&i!==15||dialog===(i===2?3:2),'dialog '+dialog);
        console.log('ROUTE PASS '+label+' -> '+read().id+' ink '+read().ink.toFixed(2)+' grips '+climbs+' rope '+ridden+' dialog '+dialog+' land '+need);
      }catch(e){fails++;console.log('ROUTE FAIL '+label+' '+e.message+' '+JSON.stringify(log.filter(([x,y])=>x==='W'||y%10||[360,440,840,680].includes(y)).slice(0,25)))}
      finally{hold()}
    }
    if(fails)throw Error(fails+' failed');
  },process.argv.slice(2));
  if(errors.length)throw Error(errors.join('\n'));
}).catch(e=>{console.error(e.message);process.exitCode=1});
