const {Journey}=require('./build.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const read=g=>{while(g.queue.length)g.step({use:true})};
const draw=(g,n,x,y,u,v)=>g.paint(n,[{x,y},{x:u,y:v}]);
test('主线倾廊只有两岸；阿墨提议、旧平台和重描不扣墨；墨桥可双向走与回收',()=>{
  const g=new Journey();g.load(9);
  assert.equal(g.level.floors.length,2);
  assert.ok(g.queue.at(-1).startsWith('阿墨　'));read(g);
  for(let f=0;f<1000;f++)g.step();
  assert.equal(g.order.length,0);assert.equal(g.ink,100);
  assert.ok(!draw(g,1,540,370,745,395));assert.ok(!draw(g,1,930,413,1135,440));
  assert.equal(g.ink,100);
  assert.ok(draw(g,1,540,370,1135,440));
  const price=g.order[0].fee;
  assert.ok(!draw(g,1,1135,440,540,370));assert.equal(g.order.length,1);
  assert.ok(g.undo());assert.equal(g.ink,100);
  assert.ok(draw(g,1,1135,440,540,370));
  for(let f=0;f<700&&g.p.x<1170;f++)g.step({right:true});
  assert.ok(g.p.x>=1170&&g.p.grounded&&!g.loss);
  assert.ok(g.reclaim({x:837.5,y:405}));assert.ok(!g.reclaim({x:837.5,y:405}));
  assert.ok(Math.abs(g.ink-(100-price*.2))<1e-6);
  g.retry();assert.equal(g.ink,100);assert.equal(g.paths.length,0);
  g.load(9,true,{ink:31.6,oxygen:100});
  assert.ok(draw(g,1,540,370,1135,440));
  for(let f=0;f<1200&&g.level.i===9;f++)g.step({right:true,run:true});
  assert.equal(g.level.i,10);assert.ok(g.ink>=25);
});
test('越线前可无限观察，危险启动后不会因退回重置，重试恢复',()=>{
  for(const i of [4,5,8,9,14]){
    const g=new Journey();g.load(i,true);
    if(i===4)assert.ok(draw(g,1,340,400,1490,400));
    if(i===5)for(const span of g.offer[1])assert.ok(draw(g,2,...span));
    for(let n=0;n<700&&g.p.x<g.chase.edge-40;n++)g.step({right:true});
    for(let n=0;n<3600;n++)g.step();
    assert.ok(!g.loss&&g.p.grounded);
    assert.equal(g.start,-1);assert.equal(g.cut,0);assert.equal(g.dangerTime,0);
    for(let n=0;n<50&&g.p.x<g.chase.edge+5;n++)g.step({right:true});
    for(let n=0;n<50&&g.p.x>g.chase.edge-5;n++)g.step({left:true});
    for(let f=0;f<120;f++)g.step();
    assert.ok(g.dangerTime>1&&!g.loss&&g.p.x<g.chase.edge);
    const elapsed=g.dangerTime;g.say('暂停');for(let f=0;f<120;f++)g.step();
    assert.equal(g.dangerTime,elapsed);
    g.retry();assert.equal(g.start,-1);assert.equal(g.dangerTime,0);
  }
});
test('只有本段未消耗时才回应小满，撤回墨形不冒充未曾用墨',()=>{
  for(const i of [6,14])for(const paid of [false,true]){
    const g=new Journey();g.load(i,true);
    if(paid){const [x,y]=g.level.pads[0];assert.ok(draw(g,4,x,y,x,y-240));assert.ok(g.undo())}
    g.next();assert.equal(g.queue[0].includes('厉害')||g.queue[0].includes('不用我'),!paid);
  }
  const g=new Journey();g.load(2,true);read(g);
  for(let f=0;f<1200&&g.phase!==2&&!g.loss;f++){
    const {x,grounded}=g.p;
    g.step({right:true,down:x>550&&x<930,jump:grounded&&x>=1021});
  }
  assert.equal(g.phase,2,g.loss);assert.equal(g.ink,100);assert.equal(g.spentHere,false);
  assert.ok(g.queue.join('|').includes('没帮上忙'));assert.ok(!g.queue.join('|').includes('好用吗'));
});
test('主线书柜拒绝直穿，顶板两侧可落笔，未踩撤销原价',()=>{
  const g=new Journey();g.load(2,true);
  assert.ok(!draw(g,1,450,410,1110,410));
  assert.equal(g.ink,100);
  assert.ok(draw(g,1,450,410,656,269));
  assert.ok(draw(g,1,904,269,1110,410));
  const ink=g.ink;
  assert.ok(!draw(g,1,904,269,1110,410));assert.equal(g.ink,ink);
  assert.ok(g.undo()&&g.undo());assert.equal(g.ink,100);
});
test('两处弹簧连跳，短笔至长笔、边缘及中心起跳都能到岸',()=>{
  for(const i of [6,14])for(const height of [120,220,270,300,330,360])for(const offset of [-28,0,28]){
    const g=new Journey();g.load(i,true);
    for(const [x,y] of g.level.pads)assert.ok(draw(g,4,x,y,x,y-height));
    let launches=0;
    for(let f=0;f<1500&&g.level.i===i&&!g.loss;f++){
      const jump=!!g.pad&&(i===6?g.p.x<=g.pad.x+offset:g.p.x>=g.pad.x+offset);
      if(jump)launches++;
      g.step({left:i===6,right:i===14,jump});
    }
    assert.equal(launches,2);
    assert.equal(g.level.i,i+1,[i,height,offset,g.loss].join('/'));
  }
});
test('断梯三段墨阶与抓梁短阶补桥都能直接走完，预留不透支',()=>{
  for(const [i,ink,path] of [[5,62.50,[[2,260,960,660,720],[2,730,720,1110,480],[2,1180,480,1540,240]]],
      [15,13.57,[[2,600,550,660,440],[1,890,440,1020,380]]]]){
    const g=new Journey();g.load(i,true,{ink,oxygen:100});
    for(const stroke of path)assert.ok(draw(g,...stroke),g.feedback);
    for(let f=0;f<1100&&g.level.i===i&&!g.loss;f++)g.step({right:true,use:true});
    assert.equal(g.level.i,i+1);assert.ok(g.ink>=10);
  }
});
test('十点预留时能从天井全程攀绳折返，途中不能透支',()=>{
  const g=new Journey();g.load(14,true,{ink:10,oxygen:100});
  assert.ok(!draw(g,4,605,940,605,640));assert.equal(g.ink,10);
  let stage=0;
  for(let f=0;f<1800&&!g.loss&&g.level.i===14;f++){
    const {x,y,grounded}=g.p;
    if(g.climb||g.hang){g.step({climb:!g.climb});continue}
    if(g.riding){
      const first=g.riding.x===444;
      if(y>(first?805:383))g.step({up:true});
      else{g.step({jump:true,right:true});stage=first?2:6}
    }else if(!stage){g.step({right:true});if(x>555)stage=1}
    else if(stage===1)g.step({left:true,up:x<530,jump:x<530&&grounded});
    else if(stage===2){g.step({right:true,up:x>482});if(grounded)stage=3}
    else if(stage<6){
      const jump=grounded&&(stage===3&&x<565||stage===4&&x<410);
      if(jump)stage++;
      g.step({left:true,jump:jump||grounded&&stage===5&&x<185,up:stage===5&&x<185});
    }else{
      const jump=grounded&&stage===6&&x>348;
      if(jump)stage++;
      g.step({right:true,jump});
    }
  }
  assert.equal(stage,7);assert.equal(g.level.i,15,g.loss);assert.equal(g.ink,10);
});
test('两段飞行按新高度计费，35 点临界值，终幕重试与回头分流',()=>{
  for(const n of [10,25,34.99,35,41]){
    const g=new Journey();g.load(18,true,{ink:n,oxygen:100});
    for(let f=0;f<3500&&g.level.i<20;f++){
      if(g.queue.length){read(g);continue}
      const x=g.level.i===19?480:g.p.y>1340?210:750;
      g.step({fly:true,left:g.p.x>x+3,right:g.p.x<x-3});
    }
    assert.equal(g.level.i,20);read(g);
    const left=Math.max(0,n-25);
    assert.ok(Math.abs(g.ink-left)<1e-6);
    for(const back of [false,true]){
      g.retry();assert.ok(Math.abs(g.ink-left)<1e-6);
      for(let f=0;f<1400&&!g.won;f++){
        if(g.queue.length){read(g);continue}
        const seek=back&&!g.caught;
        g.step({left:seek,right:!seek,down:g.p.x>1080});
      }
      assert.ok(g.won);assert.equal(g.end,!back?'A':n>=35?'C':'B');
    }
  }
  const empty=new Journey();empty.load(18,true,{ink:0,oxygen:100});
  assert.equal(empty.spend('sprint',1),false);
  assert.equal(empty.feedback,'小满：墨不够了。右键回收，或按 R 重试');
});
test('直接选烟井不冒充完整路线，回溯不改资格',()=>{
  const g=new Journey();g.load(17,true);g.retry();assert.equal(g.completeRun,false);
  g.load(0);g.retry();assert.equal(g.completeRun,true);
});
test('气室只补氧，水下书架可走上下两侧',()=>{
  for(const deep of [false,true]){
    const g=new Journey();g.load(11,true);
    let filled=false;
    for(let f=0;f<2000&&g.level.i===11&&!g.loss;f++){
      const {x,y}=g.p;
      if(!deep&&x>620&&!filled){
        if(g.inAir){
          const ink=g.ink;g.step();assert.equal(g.ink,ink);
          filled=g.oxygen>=99.99;
        }else g.step({up:true,dive:true});
      }else g.step({right:true,dive:true,down:deep?y<765:x<500||x>1000?y<660:false});
    }
    assert.equal(g.level.i,12,g.loss);assert.equal(filled,!deep);
  }
});
