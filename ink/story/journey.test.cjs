const {Journey:Campaign,levels,route}=require('./build.cjs');
// 固定原版坐标与费用的教学路线回归，正式主线另有完整流程验证。
class Journey extends Campaign {constructor(){super(false)}}
const assert=require('node:assert/strict');
const test=require('node:test');
const strokes={
  0:[[2,760,510,1060,330]],
  2:[[1,450,410,1110,410]],
  3:[[1,360,280,1360,490],[2,1440,490,1530,430]],
  4:[[1,340,400,1490,400]],
  5:[[2,260,960,660,720],[2,730,720,1110,480],[2,1180,480,1540,240]],
  6:[[4,254,840,254,540],[4,586,593,586,293]],
  7:[[2,450,460,530,390]]
};
function paint(g,[tool,x,y,u,v]){
  assert.ok(g.paint(tool,[{x,y},{x:u,y:v}]),g.feedback);
}
function play(g,back){
  const i=g.level.i;
  let jumps=0,ready=false;
  for(let n=0;n<6000;n++){
    if(g.loss)break;
    if(g.won||g.level.i!==i)return;
    if(g.queue.length){g.step({use:true});continue}
    if(!ready&&g.canDraw){
      for(const stroke of strokes[i]||[])paint(g,stroke);
      ready=true;
    }
    const {x,y,grounded}=g.p;
    const a={right:true,use:i===0||i===16,run:i===8||i===9,dive:true};
    const takeoff={1:[820],3:[793],8:[510,1165],9:[505,884],15:[555,855]}[i];
    if(grounded&&takeoff&&x>=takeoff[jumps]){a.jump=true;jumps++}
    if(i===6&&g.pad)a.jump=true;
    if(i===15&&g.phase===1)a.climb=true;
    if(i===7||i===10)a.down=true;
    if(i===11){
      if(x<510)a.down=y<660;
      else if(x<1000)a.up=y>220;
      else a.down=y<665;
    }
    if(i===12){
      if(g.inAir&&g.phase&&g.oxygen<99.99){g.step();continue}
      if(x<565)a.down=y<650;
      else if(!g.phase){a.up=true;a.right=false}
      else a.down=y<650;
    }
    if(i===13)a.up=true;
    if(i===17)a.fly=true;
    if(i===18||i===19){
      const target=i===19?480:y>1340?210:750;
      a.left=x>target+3;a.right=x<target-3;
      a.fly=true;
    }
    if(i===20){a.left=back&&!g.caught;a.right=!a.left;a.down=x>1080}
    g.step(a);
  }
  assert.fail(JSON.stringify([i,g.p,g.phase,g.loss,g.hint]));
}
for(const l of levels)test(l.id+' '+l.title,()=>{
  const g=new Journey();g.load(l.i);play(g,true);
  if(l.i===20)assert.equal(g.end,'B');
  else assert.equal(g.level.i,l.i+1);
});
test('短路线不跳过拾墨分歧，可以回到窗边',()=>{
  const g=new Journey();g.demo=true;
  for(const i of route){assert.equal(g.level.i,i);play(g,false)}
  assert.equal(g.end,'A');g.load(20,true);play(g,true);assert.equal(g.end,'B');
});
test('对话冻结追火，跌落可重来，画 300 像素弹高 375，费用不变',()=>{
  const g=new Journey();g.load(8);for(let i=0;i<1200;i++)g.step({right:true});
  assert.equal(g.t,0);g.load(8,true);
  for(let i=0;i<600;i++)g.step({right:true});
  assert.ok(g.loss);g.load(8,true);assert.equal(g.loss,'');
  g.load(6,true);while(g.p.x<205)g.step({right:true});
  paint(g,strokes[6][0]);
  while(g.p.x<240)g.step({right:true});
  for(let n=0;n<60;n++)g.step();
  assert.ok(g.pad);assert.equal(g.p.y,840);assert.equal(g.phase,0);
  g.step({jump:true});let top=900;
  for(let i=0;i<165;i++){g.step({right:true});top=Math.min(top,g.p.y)}
  assert.ok(Math.abs(top-465)<0.1);
  assert.equal(g.ink,96.5);
});
test('双弹簧站稳后向右起跳，短笔、常规笔和长笔均能登上两层',()=>{
  for(const h of [120,240,300,360]){
    const g=new Journey();g.load(6,true);
    for(const [tool,x,y] of strokes[6])paint(g,[tool,x,y,x,y-h]);
    for(const [x,y] of [[254,620],[586,360]]){
      for(let n=0;n<160&&g.p.x<x-10;n++)g.step({right:true});
      for(let n=0;n<60;n++)g.step();
      assert.ok(g.pad);assert.equal(g.p.vx,0);
      g.step({right:true,jump:true});
      for(let n=0;n<200&&!g.p.grounded;n++)g.step({right:true});
      assert.ok(g.p.grounded&&g.p.y<=y,'弹簧笔长 '+h+'，目标高度坐标 '+y);
    }
  }
});
test('1-1 收桥只执行一次，重画可走、可回收，空白处不重复返墨',()=>{
  const g=new Journey();g.load(2,true);
  paint(g,strokes[2][0]);
  for(let n=0;n<600&&!g.queue.length;n++)g.step({right:true});
  assert.equal(g.phase,2);assert.equal(g.ink,98.614);
  assert.ok(g.queue.join('|').includes('好用吗'));
  assert.equal(g.roads.filter(r=>r.type==='ink').length,0);
  while(g.queue.length)g.step({use:true});
  const home=g.ink,mid={x:720,y:410};
  paint(g,strokes[2][0]);
  assert.ok(g.reclaim(mid));assert.equal(g.ink,home);
  paint(g,strokes[2][0]);
  for(let n=0;n<220;n++)g.step({left:true});
  assert.ok(g.p.grounded&&g.p.x<800&&g.p.y===410);
  for(let n=0;n<220;n++)g.step({right:true});
  assert.ok(g.p.x>1110&&g.reclaim(mid));
  assert.equal(g.ink,97.228);assert.ok(!g.reclaim(mid));
});
test('1-2 烧断区域整笔拒绝，断口外仍可绘制、回收和通关',()=>{
  const g=new Journey();g.load(3,true);paint(g,strokes[3][0]);
  for(let n=0;n<300&&g.phase!==2;n++)g.step({right:true});
  assert.equal(g.phase,2);
  const before=g.ink;
  for(const [tool,points] of [
    [1,[[820,377],[940,402]]],[1,[[940,402],[820,377]]],
    [2,[[820,377],[895,325]]],[3,[[800,373],[880,315],[740,310]]],
    [4,[[1010,417],[1010,200]]]
  ]){
    assert.equal(g.paint(tool,points.map(([x,y])=>({x,y}))),false);
    assert.match(g.feedback,/烧断/);assert.equal(g.ink,before);
    assert.equal(g.paths.length,1);assert.equal(g.springs.length,0);
    assert.equal(g.roads.filter(r=>r.type==='ink').length,2);
  }
  paint(g,[3,940,402,1030,310]);
  assert.ok(g.reclaim({x:1030,y:310}));assert.equal(g.ink,before);
  paint(g,strokes[3][1]);
  for(let n=0;n<650&&g.level.i===3;n++)g.step({right:true,jump:g.p.x>=792&&g.p.x<795});
  assert.equal(g.level.i,4);
});
test('E 不再生成道路，悬空、同岸、超额墨量不扣费，自由线按实际长度收费',()=>{
  const g=new Journey();g.load(2,true);g.p.x=400;g.step({use:true});
  assert.equal(g.paths.length,0);
  for(const x of [300,700])assert.equal(g.paint(1,[{x:450,y:410},{x,y:410}]),false);
  assert.equal(g.ink,100);
  assert.ok(g.paint(3,[{x:450,y:410},{x:480,y:370},{x:510,y:410}]));
  assert.equal(g.ink,98.95);
  g.spend('sprint',g.available/0.85);assert.equal(g.paint(1,[{x:450,y:410},{x:1110,y:410}]),false);
  assert.equal(g.feedback,'小满：这些墨要留给后面的必经之路。右键回收，或按 R 重试');
  assert.equal(g.ink,g.reserve);
});
test('所有陆地段可蹲和跳，演出、悬挂和低矮柜底仍受约束',()=>{
  const g=new Journey();
  for(const i of [0,1,2,3,4,5,6,7,8,9,10,14,15,16,17,20]){
    g.load(i,true);
    g.step({down:true});assert.ok(g.low,levels[i].id);
    g.step({jump:true});assert.ok(!g.p.grounded&&g.p.vy<0,levels[i].id);
  }
  g.load(7,true);paint(g,strokes[7][0]);
  for(let n=0;n<600&&g.p.x<600;n++)g.step({down:true,right:true});
  assert.ok(g.p.x>=600);
  g.step({jump:true});assert.ok(g.low&&g.p.grounded);
  g.load(16,true);g.p.x=650;g.step({use:true});
  g.step({jump:true,right:true,run:true});assert.equal(g.p.x,650);assert.ok(!g.canDraw);
});
test('取瓶可画但不能跳过书架，撞墙冲刺不扣，余量保留给墨阶',()=>{
  const g=new Journey();g.load(0,true);
  for(let n=0;n<220;n++)g.step({right:true});
  const ink=g.ink;
  for(let n=0;n<60;n++)g.step({right:true,run:true});
  assert.equal(g.ink,ink);assert.ok(!g.canDraw);
  g.step({use:true});assert.ok(g.canDraw);
  paint(g,strokes[0][0]);assert.equal(g.phase,1);
  for(let n=0;n<120;n++)g.step({right:true,run:true});
  assert.equal(g.p.x,518);assert.equal(g.interaction,'E 推动');
  g.step({use:true});assert.equal(g.phase,2);
  g.load(0,true);g.phase=2;g.geometry();
  for(let n=0;n<300;n++)g.step({run:true,right:n%100<50,left:n%100>=50});
  assert.ok(g.available>=5.2);paint(g,strokes[0][0]);
});
test('自由线可从中部支撑并叠加弹簧，拒绝重描、竖线、火后和挡墙内的道路',()=>{
  const g=new Journey();g.load(8,true);
  const path=[{x:300,y:340},{x:450,y:430},{x:660,y:405}];
  assert.ok(g.paint(3,path));const ink=g.ink;
  assert.ok(!g.paint(3,path.slice().reverse()));
  assert.ok(!g.paint(3,[{x:360,y:430},{x:360,y:240}]));
  assert.equal(g.ink,ink);
  paint(g,[4,660,405,660,210]);
  assert.ok(!g.reclaim({x:300,y:340}));
  assert.ok(g.reclaim({x:660,y:390}));assert.ok(g.reclaim({x:300,y:340}));
  assert.equal(g.ink,100);
  g.fire=450;assert.ok(!g.paint(3,[{x:300,y:430},{x:570,y:300}]));
  g.load(16,true);
  assert.ok(!g.paint(3,[{x:550,y:885},{x:850,y:780}]));
  assert.equal(g.ink,100);
});
test('断梯跨梁自由路，双弹簧关不用弹簧也能走通',()=>{
  const g=new Journey();g.load(5,true);
  paint(g,[3,260,960,1110,480]);paint(g,[3,1180,480,1540,240]);
  for(let n=0;n<1000&&g.level.i===5;n++)g.step({right:true});
  assert.equal(g.level.i,6);
  while(g.queue.length)g.step({use:true});
  paint(g,[3,340,840,370,620]);paint(g,[3,690,580,720,360]);
  for(let n=0;n<600&&g.level.i===6;n++)g.step({right:true});
  assert.equal(g.level.i,7);
});
test('墙边、旧梁和室内顶边可落笔，虚空和火后不能挂绳',()=>{
  const g=new Journey();
  for(const [i,stroke] of [[16,[3,710,800,560,820]],[15,[5,620,441,620,570]],
    [6,[5,710,0,710,310]],[5,[3,420,883,610,850]]]){
    g.load(i,true);paint(g,stroke);assert.ok(g.ink<100);
    assert.ok(g.undo());assert.equal(g.ink,100);assert.ok(!g.undo());
  }
  g.load(8,true);g.fire=360;
  for(const x of [210,640])assert.ok(!g.paint(5,[{x,y:430},{x,y:130}]));
  assert.equal(g.ink,100);
});
test('墨绳可接悬挑路，依赖先撤销，攀过返八成，重试清空挂绳',()=>{
  const g=new Journey();g.load(6,true);
  paint(g,[0,240,840,240,640]);assert.equal(g.ropes.length,1);
  paint(g,[3,240,640,345,640]);assert.ok(!g.reclaim({x:240,y:715}));
  assert.ok(g.undo());assert.equal(g.ink,97.9);
  for(let n=0;n<150&&!g.nearRope;n++)g.step({right:true});
  for(let n=0;n<50;n++)g.step({up:true});
  assert.ok(g.riding&&g.p.y<800);
  assert.ok(g.undo());assert.ok(!g.riding);assert.equal(g.ink,99.58);
  g.retry();assert.ok(!g.ropes.length&&!g.order.length);assert.equal(g.ink,100);
});
test('折线阶梯、智能曲线、重叠绳、超额笔画与烧断区撤销',()=>{
  const g=new Journey();g.load(6,true);
  const stroke=ps=>g.paint(0,ps.map(([x,y])=>({x,y})));
  assert.ok(stroke([[300,840],[300,740],[410,740],[410,660],[520,660]]));
  assert.equal(g.order[0].kind,'stairs');g.undo();
  paint(g,[5,250,840,250,530]);const ink=g.ink;
  assert.ok(!stroke([[254,840],[254,510]]));assert.equal(g.ink,ink);
  g.load(2,true);
  const arc=[[450,410],[515,375],[588,356],[730,342],[830,350],[1110,410]];
  assert.ok(stroke(arc));assert.ok(g.paths[0].points.length>arc.length);
  const len=g.paths[0].points.reduce((n,a,i,ps)=>i?n+Math.hypot(a.x-ps[i-1].x,a.y-ps[i-1].y):0,0);
  assert.equal(g.paths[0].fee,g.quote('stroke',len));
  g.undo();g.spend('sprint',g.available/.85);assert.ok(!stroke(arc));assert.equal(g.ink,g.reserve);
  g.load(3,true);paint(g,strokes[3][0]);
  for(let n=0;n<350&&g.phase!==2;n++)g.step({right:true});
  const before=g.ink;assert.ok(!g.undo());assert.equal(g.ink,before);
});
test('3-1 冲刺时越过倒架边角，正面撞击仍失败',()=>{
  for(const at of [1120,1176,Infinity]){
    const g=new Journey();g.load(8,true);
    let j=0;
    for(let n=0;n<900&&!g.loss&&g.level.i===8;n++){
      const jump=g.p.grounded&&g.p.x>=[507,at][j];
      if(jump)j++;
      g.step({right:true,run:true,jump});
    }
    if(at===Infinity)assert.equal(g.loss,'撞上了倒架');
    else assert.equal(g.level.i,9);
  }
});
test('水下继承 23 或 40 点氧，绕过塌顶停半秒换向再上浮',()=>{
  for(const oxygen of [23,40]){
    const g=new Journey();g.load(11,true);g.oxygen=oxygen;g.ink=22;g.next();
    while(g.queue.length)g.step({use:true});
    assert.equal(g.oxygen,oxygen);
    for(let n=0;n<400&&g.p.x<565;n++)g.step({right:true,down:g.p.y<650,dive:true});
    for(let n=0;n<60;n++)g.step();
    for(let n=0;n<300&&!g.phase;n++)g.step({up:true,dive:true});
    assert.ok(g.inAir&&g.oxygen>3&&g.checkpoint.air&&!g.loss);
  }
});
test('墨鳃加速省氧，松开改为慢游并停止扣墨',()=>{
  const g=new Journey();g.load(11,true);
  for(let i=0;i<120;i++)g.step({dive:true,right:true});
  g.step({right:true});assert.ok(g.p.x>270&&g.p.x<271.5);assert.equal(g.ink,99.5);
  assert.ok(Math.abs(g.oxygen-95.4)<1e-6);
  g.load(11,true);
  for(let n=0;n<1100;n++)g.step({right:true,down:true});
  assert.ok(g.loss);assert.equal(g.ink,100);
});
test('完整主线与极限路线，每段都以允许的最低结余进入下一段',()=>{
  for(const stress of [false,true]){
    const g=new Journey(),log=[];
    const next=g.next.bind(g);
    g.next=()=>{
      const i=g.level.i;
      if(stress&&i<18&&g.available>0)assert.ok(g.spend('sprint',g.available/0.85));
      const before=g.ink,air=g.oxygen;
      next();
      assert.equal(g.ink,before);
      assert.equal(g.oxygen,air);
      assert.equal(g.checkpoint.i,i+1);
    };
    for(const l of levels){
      assert.equal(g.level.i,l.i);
      log.push(l.id+'='+g.ink.toFixed(2)+(l.i>=11&&l.i<=13?'/O2 '+g.oxygen.toFixed(1):''));
      if(l.i===17){
        if(stress)assert.equal(g.ink,10);
        else assert.ok(Math.abs(g.ink-20)<1,'正常路线到烟井应约剩20点，实际 '+g.ink);
      }
      play(g,stress);
    }
    console.log(stress?'极限':'正常',log.join(' '));
    assert.equal(g.end,stress?'B':'A');assert.equal(g.ink,stress?100:0);
  }
});
test('墨量耗到预留线后无法透支，反复回溯不累扣，每段仍能走通',()=>{
  const g=new Journey();
  for(let i=0;i<14;i++){
    const cp=g.checkpoint;
    for(let n=0;n<5;n++){
      if(g.available>0)assert.ok(g.spend('sprint',g.available/0.85));
      assert.equal(g.spend('dive',1/120),false);
      assert.equal(g.ink,g.reserve);g.retry();
      assert.equal(g.ink,cp.ink);assert.equal(g.oxygen,cp.oxygen);
    }
    play(g,false);
    assert.equal(g.level.i,i+1);
  }
});
test('未用返全额、踩过返八成、烧损不返，不能重复回收',()=>{
  const g=new Journey();g.load(2,true);const p={x:600,y:410};
  paint(g,strokes[2][0]);assert.ok(g.reclaim(p));assert.equal(g.ink,100);
  assert.equal(g.reclaim(p),false);
  paint(g,strokes[2][0]);while(g.p.x<510)g.step({right:true});
  assert.ok(g.reclaim(p));assert.equal(g.ink,98.614);
  g.load(3,true);paint(g,strokes[3][0]);while(g.p.x<580)g.step({right:true});
  const n=g.ink;assert.equal(g.reclaim({x:510,y:311}),false);assert.equal(g.ink,n);
  g.load(6,true);paint(g,strokes[6][0]);while(g.p.x<245)g.step({right:true});
  g.step({jump:true});assert.ok(g.reclaim({x:254,y:820}));assert.equal(g.ink,99.3);
});
test('缺氧回溯、低氧跨段保护、气室补氧与对白冻结',()=>{
  const g=new Journey();g.load(11,true);
  for(let n=0;n<3000;n++)g.step();
  assert.ok(g.loss);g.retry();assert.equal(g.oxygen,100);
  g.oxygen=1;g.next();assert.equal(g.checkpoint.i,11);g.retry();assert.equal(g.level.i,11);
  g.load(12,true);g.p.x=800;g.p.y=310;g.oxygen=8;g.step();
  const o=g.oxygen;for(let n=0;n<120;n++)g.step();
  assert.equal(g.oxygen,o);assert.ok(g.checkpoint.air);
  while(g.queue.length)g.step({use:true});
  for(let n=0;n<480;n++)g.step({dive:true});
  assert.equal(g.oxygen,100);assert.equal(g.ink,100);
  g.oxygen=1;g.next();g.retry();assert.ok(g.inAir);assert.equal(g.phase,1);
  play(g,true);assert.equal(g.level.i,13);
  // 在允许覆盖存档的氧气下界，同时将墨量压到该段最低预算。
  for(const [i,ink,oxygen] of [[12,19.3,40],[13,13.5,35]]){
    g.load(i,true,{ink,oxygen});
    assert.equal(g.checkpoint.i,i);
    g.retry();play(g,true);assert.equal(g.level.i,i+1);
  }
});
test('最低十点墨反复顶住焦梁不耗尽，回落不返墨，两段均可通过',()=>{
  const g=new Journey();g.load(18,true,{ink:10,oxygen:100});
  for(let n=0;n<4800;n++)g.step({fly:true});
  const old=g.ink;assert.ok(old>0&&old<10);
  for(let n=0;n<300;n++)g.step();
  assert.equal(g.ink,old);
  play(g,false);assert.equal(g.level.i,19);assert.ok(g.ink>=2.5);
  play(g,false);assert.equal(g.ink,0);assert.equal(g.level.i,20);
});
test('抓梁需要先跳再翻，步行落空，提前按住 W 不会翻上去',()=>{
  const g=new Journey();g.load(15,true);
  for(let n=0;n<500;n++)g.step({right:true,up:true});
  assert.ok(g.loss);assert.equal(g.phase,0);
  g.retry();
  while(g.p.x<555)g.step({right:true});
  g.step({jump:true,right:true});
  for(let n=0;n<120;n++)g.step({right:true,up:true,use:true});
  assert.equal(g.phase,1);assert.equal(g.p.y,485);
  g.step({climb:true});
  for(let n=0;n<50;n++)g.step();
  assert.equal(g.phase,2);assert.equal(g.p.y,440);assert.ok(g.p.grounded);
});
