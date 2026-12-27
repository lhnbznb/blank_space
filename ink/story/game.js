const dt=1/120, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const road=(x,y,r,z=y,type='floor')=>({points:[{x,y},{x:r,y:z}],type});
function steps(x,y,r,z,type='ink'){
  const n=Math.ceil(Math.abs(z-y)/10),points=[];
  for(let i=0;i<n;i++){
    const top=y+(z-y)*(i+1)/n;
    points.push({x:x+(r-x)*i/n,y:top},{x:x+(r-x)*(i+1)/n,y:top});
  }
  return {points,type};
}
const route=[0,2,6,8,11,18,20];
class Journey extends Resources {
  constructor(story=true){super();this.story=story;this.demo=false;this.load(0)}
  load(i,again=false,carry=null){
    // 手动选关是独立试玩。主线换关和重试传入实际资源。
    this.ink=carry?.ink??(i===20?0:i===19?25:100);
    this.oxygen=carry?.oxygen??100;
    this.wingStart=i===18?this.ink:(carry?.wingStart??100);
    if(!carry){this.completeRun=i===0&&this.story&&!this.demo;this.learned=new Set()}
    const l=this.level=(this.story?storyLevels:levels)[i];
    this.body=new Ink.Base({width:l.w,height:l.h,floorY:l.h+500,halfWidth:12,playerHeight:38});
    this.p=this.body.player;
    Object.assign(this.p,{x:l.spawn??(i===20?640:i===18?455:i===19?710:90),y:l.y});
    Object.assign(this.body.buddy,{x:this.p.x-44,y:l.y-26});
    // 初始悬浮目标跟随出生点，不能从物理世界底部向上追。
    this.body.hoverY=this.body.buddy.y;
    this.paths=[];this.springs=[];this.climb=0;this.wedge=null;
    this.tool=0;this.ropes=[];this.riding=null;this.ropeLock=false;
    this.hang=null;this.jumped=false;this.side=l.side??sideRoutes[i];
    for(const [x,top,bottom] of this.side?.ropes??(this.side?.rope?[this.side.rope]:[])){
      this.ropes.push({x,top,bottom,fixed:true,parents:[]});
    }
    this.order=[];this.effects=[];
    this.feedback='';this.until=0;this.active='';
    this.phase=0;this.t=0;this.start=-1;this.loss='';this.end='';this.queue=[];
    this.chase=this.story?pursuit[i]:null;
    this.dangerTime=0;this.spentHere=false;
    this.offer=this.story?offers[i]:null;
    if(this.story&&i===14&&this.available<2.8)this.offer=['小满……我还在。先看一看，咱们再走。'];
    if(this.story&&i===15&&this.available<3.29)this.offer=this.available>=1.51?
      ['最后那道口子，让我变座小桥，好不好？',[[890,440,1020,380]]]:['小满，慢一点。我陪你过去。'];
    this.caught=false;this.won=false;this.breakAt=-1;this.grace=0;this.buffer=0;
    this.kick=0;this.low=false;this.cut=0;this.fire=undefined;
    if(!again){
      const intro=i===10&&this.story?'断口前，小满猛地停下。阿墨从她脚边滑了出去，滚向断崖。|'+
        (this.ink>40?'阿墨晃了晃，缩成一小团。|阿墨　我没事……只是有点晕。':'阿墨试着站起来，摇晃了两下，又散成一滴淡墨。|阿墨　小满，快跑……')+
        '|小满　这次换我带你走。':lines[i];
      this.say(intro);
      if(i===18&&this.story)this.queue.unshift('小满　不行……你会没有的。','阿墨　还记得你第一次画我的时候吗？','阿墨　你说，剩下的，让我自己画。','阿墨　我想画一双翅膀。');
      if(this.offer)this.queue.push('阿墨　'+this.offer[0]);
    }
    if(!carry?.air)this.save();
    this.geometry();
  }
  say(str){this.queue=str.split('|')}
  next(){
    const i=this.level.i;
    const next=this.demo?route[route.indexOf(i)+1]:i+1;
    const reply=this.story&&!this.spentHere&&(
      i===6?['阿墨　小满，怎么不用我呀？','小满　因为我也很厉害啊。']:
      i===14?['阿墨　小满好厉害。','小满　嗯，所以你可以歇一会儿了。']:null);
    this.load(next,false,{ink:next===20&&!this.story?0:this.ink,oxygen:this.oxygen,wingStart:this.wingStart});
    if(reply)this.queue.unshift(...reply);
  }
  get onLand(){
    const i=this.level.i;
    return i<=10||i>=14&&i<=17||i===20;
  }
  get acting(){
    const i=this.level.i;
    return !this.loss&&!this.queue.length&&!this.won&&!this.end&&!this.climb&&!this.hang&&
      !(i===15&&this.phase===1)&&!(i===16&&this.phase&&this.t-this.opened<3);
  }
  get canDraw(){
    return this.acting&&this.onLand&&this.level.i!==20&&(this.level.i!==0||this.phase>0);
  }
  get target(){
    if(this.queue.length||this.loss||this.end||this.climb)return '';
    const {x,y,grounded}=this.p,i=this.level.i,k=this.phase;
    if(this.hang||i===15&&k===1)return 'climb';
    if(this.riding)return 'release';
    if(!grounded)return this.nearRope?'rope':this.reachable?'reach':'';
    if(i===0&&!k&&Math.abs(x-285)<85&&Math.abs(y-510)<45)return 'bottle';
    if(i===0&&k===1&&x>425&&Math.abs(y-510)<50)return 'shelf';
    if(i===10&&!k&&Math.abs(x-695)<78&&Math.abs(y-370)<45)return 'catch';
    if(i===16&&!k&&x>610&&x<800&&Math.abs(y-885)<50)return 'door';
    if(i===20&&x>1050&&y>=405)return 'ladder';
    if(i===17&&k)return 'wing';
    if(this.pad)return 'spring';
    if(this.nearRope)return 'rope';
    if(i===15&&!k&&x>510&&x<=604&&y>=530)return 'grip';
    if(i===7&&k===1&&x>400&&x<478)return 'duck';
    return '';
  }
  get interaction(){
    return {reach:'W 抓梁',rope:'W 攀绳',release:'W / S 攀爬 · 空格跳离',climb:'W 翻上',bottle:'E 拾取',shelf:'E 推动',catch:'S 抱起',door:'E 开门',
      ladder:'S 下楼',wing:'F 化翼',spring:'空格 弹跳',grip:'空格 抓梁',duck:'S 蹲下'}[this.target]||'';
  }
  // 只显示一条与当前动作相关的教学。已掌握的动作跨重试保留。
  get lesson(){
    const {i}=this.level,{x,y}=this.p,done=this.learned;
    if(!this.acting||this.riding||this.pad)return '';
    if(i===11||i===12){
      if(this.inAir)return this.oxygen>=99.99?'氧气已满 · 按 S 下潜':'正在补氧 · 可松开 K';
      return !done.has('dive')?'按住 K 使用墨鳃 · WASD 游动':'';
    }
    if(i===7&&!this.phase&&x>240)return '按 2 画墨阶，撑起书架 ↗';
    if(i===7&&this.phase===1&&x<490)return '按住 S + D 从柜底钻过';
    if(i===10&&!this.phase)return '靠近阿墨，按 S 蹲下抱起';
    if(i===15&&!this.phase&&x<604&&!done.has('storyGrab')&&!this.paths.length)return '断阶可画墨阶 · 跳起抓梁后按 W 翻上';
    if(i===0&&!this.phase&&x<195)return 'A / D 移动 · 空格跳跃';
    if(i===0&&this.phase===2&&!this.paths.length)return '按 2，从地面向右上拖出墨阶';
    if(i===1&&!done.has('jump'))return '按住方向键，空格跳过断口';
    if(i===2&&!this.phase&&x<460)return '按 1，左键拖动画桥 · 右键回收';
    if(i===5&&!this.paths.length&&x<260)return '按 2，沿斜梁向右上画墨阶';
    if(i===6&&!done.has('spring')&&!this.springs.length)return '按 4 向上画墨弹簧 · 站上按空格';
    if(i===9&&this.story&&!this.paths.length&&x<540)return '按 1 一笔连岸 · 按住 Shift 冲刺';
    if((i===8||i===9)&&!done.has('run'))return i===8?'按住 Shift 冲刺':'按住 Shift 冲刺 · 空格跳跃';
    if(i===14&&x<510&&this.available>=3.5)return '按 4 在缓台画弹簧 · 向右弹跳';
    if(i===18&&!done.has('fly'))return '按住 F 上升 · A / D 转向';
    if(!this.spentHere&&!done.has('grab')&&this.p.grounded&&this.side?.ledges.some(([l,v,r,type])=>
      !type&&y-v>100&&y-v<=145&&x>l-118&&x<r+118))return '跳起时按住 W 抓梁 · 松开再按 W 翻上';
    if(this.tool===5&&!done.has('rope')&&!this.ropes.some(r=>!r.fixed))return '从支点竖向拖出墨绳 · W 攀爬';
    if(this.tool===3&&!done.has('stroke'))return '从实地拖出自由笔画';
    return '';
  }
  note(msg){this.feedback=msg;this.until=this.t+2}
  paint(tool,points,speed=0){
    const q=plan(this,tool,points);
    if(q.reason){this.note(q.reason);return false}
    if(!this.spend(q.kind,q.units))return false;
    this.learned.add(q.kind);
    const item={fee:q.fee,parents:q.parents,points:q.points,born:this.t,kind:q.kind,speed};
    this.order.push(item);
    if(q.spring)this.springs.push(Object.assign(item,q.spring));
    else if(q.rope)this.ropes.push(Object.assign(item,q.rope));
    else if(q.wedge){this.wedge=q.points;item.wedge=true}
    else this.paths.push(Object.assign(item,{type:'ink'}));
    const i=this.level.i;
    if(!i&&this.phase>=2)this.phase=3;
    if(([2,3,4,5].includes(i)||q.wedge)&&!this.phase)this.phase=1;
    this.geometry();
    this.note(tools[q.tool]+'  −'+q.fee.toFixed(2));
    return true;
  }
  geometry(){
    const {i,floors,walls}=this.level;
    this.supports=[];
    this.roads=floors.map(a=>road(...a));this.blocks=walls.slice();
    const add=(...a)=>this.roads.push(...a);
    const k=this.phase;
    if(i===0&&k<2)this.blocks.push([534,352,50,158,'书架']);
    for(const r of this.paths){
      const split=i===3&&k===2&&crossesGap(r.points);
      if(r.points.some(p=>p.x<this.cut)||split)r.burnt=true;
      if(split)add(...surviving(r,0,gapLeft),...surviving(r,gapRight,this.level.w));
      else if(this.cut)add(...surviving(r,this.cut,this.level.w));
      else add(r);
    }
    for(const pad of [...this.springs,...this.ropes]){
      if(pad.x<this.cut||pad.parents.some(r=>r.burnt)||i===3&&k===2&&pad.x>gapLeft&&pad.x<gapRight)pad.burnt=true;
    }
    if(i===5){
      const spans=[[260,960,660,720],[730,720,1110,480],[1180,480,1540,240]];
      for(const a of spans)if(this.cut<a[2]){
        this.supports.push(a);
      }
      this.roads=this.roads.filter(r=>r.points.some(p=>p.x>this.cut));
    }
    if(i===7)this.blocks.push([490,110,440,k===1?319:350,'倒下的书柜']);
    if(i===14)for(const span of this.level.stairs??[[170,1160,820,680],[965,680,1620,200]])add(steps(...span,'wood'));
    if(i===15&&k===0)add(steps(460,610,604,550,'wood'));
    for(const [x,y,r,kind='beam'] of this.side?.ledges||[]){
      if(r>this.cut)add(road(Math.max(x,this.cut),y,r,y,kind));
    }
    if(i===16&&!k)this.blocks.push([710,699,42,186,'门']);
  }
  get reachable(){return this.gripAhead(Math.sign(this.p.vx))}
  gripAhead(dir){
    if(!this.side||!this.jumped||this.p.grounded||this.riding)return;
    const {x,y}=this.p;
    for(const r of this.roads){
      const lip=this.story&&this.level.i===15&&r.type==='floor'&&r.points[0].x===1020;
      if(!lip&&r.type!=='beam'&&!(r.type==='ink'&&r.kind==='stroke'))continue;
      const a=r.points[0],b=r.points.at(-1);
      if(Math.abs(a.x-b.x)<40||r.points.some(v=>Math.abs(v.y-a.y)>4))continue;
      const l=Math.min(a.x,b.x),h=Math.max(a.x,b.x);
      if(x<l-19||x>h+19||y<a.y||y>a.y+52)continue;
      // 反向弹跳时速度仍会短暂朝前，按玩家方向排除身后的梁。
      if(x<l&&dir<0||x>h&&dir>0)continue;
      return {top:a.y,to:clamp(x,l+19,h-19),edge:clamp(x,l,h),owner:r};
    }
  }
  get nearRope(){
    const {x,y}=this.p;
    return this.ropes.find(r=>!r.burnt&&Math.abs(r.x-x)<=24&&y>=r.top-8&&y<=r.bottom+24);
  }
  handleRope(a,dir){
    if(!a.up)this.ropeLock=false;
    if(this.riding?.burnt)this.riding=null;
    if(!this.riding&&a.up&&!a.jump&&!this.ropeLock)this.riding=this.nearRope;
    const r=this.riding,p=this.p;
    if(!r)return false;
    if(a.jump||dir&&!a.up&&!a.down||a.down&&p.y>=r.bottom){
      this.riding=null;this.ropeLock=true;
      if(a.jump)this.grace=.075;
      return false;
    }
    r.used=true;this.learned.add('rope');
    p.x=r.x;p.y=clamp(p.y+(Number(!!a.down)-Number(!!a.up))*160*dt,r.top,r.bottom);
    p.vx=p.vy=0;p.grounded=false;this.grace=this.buffer=0;
    return true;
  }
  get pad(){
    const {x,y,grounded}=this.p;
    return grounded&&this.springs.find(s=>!s.burnt&&s.x>=this.cut&&Math.abs(s.x-x)<=30&&Math.abs(s.y-y)<10);
  }
  get hint(){
    if(this.level.i===11&&this.inAir)return '气室里可以松开 K，补足氧气再出发。墨量不会恢复。';
    if(this.hang)return '松开 W 再按一次翻上，按 S 松手';
    if(this.riding)return 'W 上攀，S 下滑，方向键配合空格跳离';
    if(this.pad)return '站稳后按空格弹跳，按住方向键控制落点';
    if(this.level.tip)return this.level.tip;
    if(this.inAir&&this.level.i===12&&this.oxygen>=99.99)return '氧气已满，按 S 下潜，再按住 K 向右游';
    const {x,y}=this.p;
    if(this.level.i===11){
      if(x<488)return y<615?'按住 K + S + D，潜到铁栅下方 ↘':'按住 K + D，游过铁栅 →';
      if(x<975)return y>265?'K + W + D，浮到书架上方 ↗':'K + D，越过书架 →';
      if(x<1465)return y<585?'K + S + D，潜过塌拱 ↘':'K + D，游过塌拱 →';
      return 'K + D 进入铜柜下方，氧气会延续到下一段';
    }
    if(this.level.i===12&&!this.phase){
      if(x>=540)return '松开方向键 D，按住 K + W 直上气室 ↑';
      return y<570?'按住 K + S + D，从塌顶下方穿过 ↘':'松开 S，按住 K + D，游过墙角 →';
    }
    const k=this.phase;
    return [
      ['走到墨瓶旁，按 E 收起阿墨','到书架前按 E 挪开','选 2，从书堆左侧地面斜拖至后窗','沿手绘道路登上后窗'][k],
      '落到木廊，跳过断口或画路补齐',
      k===2?'向右离开，或重新画桥返回':'可画桥、沿断柱跳，或弹向残梁。空中按住 W 抓梁，再按 W 翻上',
      k===0?'画斜桥接到低台，再画短阶通向出口':k===1?'向右下方走，留意落梁':'跳过缺口，沿手绘短阶离开',
      k?'跑过门槛，桥会从身后回卷':'画桥连接两岸，过半后不要停',
      '先沿斜梁画阶，也可跳短梁。靠近旧绳按 W 攀爬，空格跳离',
      k===2?'向右落上回廊':'选 4 向上画弹簧，或从书柜跳起按住 W 抓梁，再按 W 翻上。左墙亮边可画横梁',
      k===0?'选 2，从柜脚左下向右上画短阶撑开柜底':k===1?'按住 S 向右钻过书柜':'墨阶已被压碎，继续向右',
      '按住 Shift 冲刺，按空格越过塌板与倒架',
      '按住 Shift，断口前起跳，落地后再跳一次',
      k?'向右跃下，紧紧抱住阿墨':'到阿墨身边按 S 蹲下接住它',
      '',
      this.inAir?'气室 · 等氧气补满再按 S 下潜，向右游出':y<570?'K + S + D，下潜绕过铜柜 ↘':'K + D，向右游出 →',
      'K + D 沿井底向右，借暗流上升',
      '沿原梯上行，或借短梁和旧绳避火。空中按住 W 抓梁，再按 W 翻上',
      k===0?'断阶末端向右跳抓梁，也可弹向上层。失手后在下层接应板起跳':k===1?'已抓住横梁，按 W 翻上去':this.climb?'正在翻上横梁':'向右跳过最后的断阶',
      k?'走到断台边缘，看看上方':'到门边按 E 推门',
      k?'站在断台边，按 F 借风化翼':'走到断台边查看烟井',
      '按住 F 上升，A / D 横移，先走左侧再往右',
      '按住 F，用 A / D 对准天窗，直接飞出去',
      this.caught?'带着墨瓶，到木梯旁按 S 下楼':'右边是木梯，左边是窗沿'
    ][this.level.i];
  }
  step(a={}){
    if(this.loss||this.won)return;
    if(this.queue.length){
      if(a.use){
        this.queue.shift();
        if(this.restored&&this.endingFrame<=5)this.ink=Math.max(this.ink,100-20*this.endingFrame);
        if(!this.queue.length&&this.end)this.won=true;
      }
      return;
    }
    const {i,w,h}=this.level,p=this.p;
    let {x,y}=p;
    const dir=Number(!!a.right)-Number(!!a.left);
    this.t+=dt;
    if(this.start<0&&(this.chase?x>this.chase.edge:dir||a.jump||a.up||a.fly))this.start=this.t;
    // 每次首次越线才开始计时，退回安全区不重置。攀爬、悬挂时危险仍推进。
    if(this.chase&&this.start>=0)this.dangerTime+=dt*(this.hang||this.climb||this.riding ? .42 : 1);
    const elapsed=this.chase?this.dangerTime:this.start<0?0:this.t-this.start;
    if(i===8||i===9)this.fire=-170+elapsed*(this.chase?.speed??(i===8?286:265));
    if(i===14)this.fire=h-elapsed*(this.chase?.speed??118);
    const k=this.phase;
    const action=a.use||a.down?this.target:'';
    if(a.use&&(action==='bottle'||action==='shelf'))this.phase++;
    if(i===3&&k===1&&x>570){this.phase=2;this.breakAt=this.t}
    if((i===4||i===5)&&this.breakAt<0&&(this.chase?this.start>=0:x>(i===4?820:460)))this.breakAt=this.t;
    if((i===4||i===5)&&this.breakAt>=0){
      this.cut=(i===4?340:230)+(this.chase?elapsed*this.chase.speed:(this.t-this.breakAt)*(i===4?260:215));
      if(x<this.cut&&x<(i===4?1490:1540))this.loss='身后的支点断了';
    }
    const spring=this.pad;
    const launch=spring&&a.jump;
    if(launch){
      spring.used=true;
      if(i===6)this.phase=y>700?1:2;
      this.kick=this.t;this.launchX=x;this.launchY=y;
    }
    if(i===7&&k===1&&x>950){this.phase=2;this.order=this.order.filter(r=>!r.wedge)}
    if(a.down&&action==='catch'){
      this.phase=1;this.say('小满　我说要带你走……可这一路，都是踩着你走过来的。|阿墨　阿墨愿意。|小满　可我不愿意。|阿墨　阿墨要是没用了，小满还要阿墨吗？|小满　阿墨不用有用。阿墨在，就够了。');
    }
    if(this.hang){
      const {top,to,edge}=this.hang;
      if(i===9){
        if(x-10<this.fire)this.loss='火追上来了';
      }
      if(i===14){
        if(y>this.fire)this.loss='火追上来了';
      }
      if(this.loss)return;
      this.geometry();
      if(a.down&&!this.climb){this.hang=null;this.jumped=false;return}
      if(a.climb&&!this.climb)this.climb=this.t;
      if(this.climb){
        const f=clamp((this.t-this.climb)/.36,0,1);
        p.x=edge+(to-edge)*f*f;
        p.y=top+44*(1-f)-24*Math.sin(Math.PI*f);
        if(f===1){
          this.climb=0;this.hang=null;p.grounded=true;this.jumped=false;
          this.markUse();
        }
      }
      return;
    }
    if(i===15&&k===1){
      if(!a.climb)return;
      this.phase=2;this.climb=this.t;
    }
    if(i===15&&this.climb){
      const f=clamp((this.t-this.climb)/0.36,0,1);
      p.x=this.gripX+(705-this.gripX)*f*f;
      p.y=485-45*f-24*Math.sin(Math.PI*f);
      if(f===1){this.climb=0;p.grounded=true}
      return;
    }
    if(a.use&&action==='door'){this.phase=1;this.opened=this.t}
    if(i===16&&this.phase&&this.t-this.opened<3){this.geometry();return}
    if(i===17&&!k&&x>340){
      this.phase=1;
      this.say('小满　桥！你能变座桥到天窗！|阿墨　桥要有岸。这里没有岸了。|小满　那就台阶！一级一级接上去！|阿墨　没有能生根的地方了。|小满　那……翅膀？你会飞的，对不对？|阿墨　要很大的风。这里才有。|阿墨　翅膀最费墨。阿墨只剩这一点了。|小满　那就不飞！我抱你下去！');
    }
    if(i===17&&k&&a.fly)return this.next();
    if(i===20){
      if(!this.caught&&x<225&&y<=290){
        this.caught=true;this.say('墨滴颤了颤，变出一支指向外面的箭头。|小满　天亮，你自己去看。|小满　进来。我们走。');
      }
      if(action==='ladder'&&a.down){
        this.end=!this.caught?'A':this.completeRun&&this.wingStart>=trueInk&&this.ink>=trueInk-flightCost?'C':'B';
        this.say(this.endingText);return;
      }
    }
    this.geometry();
    this.active='';
    const swimming=i>=11&&i<=13,wing=i===18||i===19;
    if(swimming||wing){
      let vx=dir*(wing?245:180),vy=(Number(!!a.down)-Number(!!a.up))*180;
      if(swimming){
        const speed=this.breathe(a,vx!==0||vy!==0);
        if(this.loss)return;
        vx*=speed;vy*=speed;
        if(i===13&&x>700)vy-=155;
      }
      if(wing){
        if(a.fly){vy=-170;this.active='墨翼';this.learned.add('fly')}
        else vy=this.wingStart>=35?40:this.wingStart>=20?55:70;
      }
      const blocked=()=>this.blocks.some(([u,v,b,c])=>p.x+12>u&&p.x-12<u+b&&p.y>v&&p.y-38<v+c);
      p.x=clamp(x+vx*dt,12,w-12);if(blocked())p.x=x;
      p.y=clamp(y+vy*dt,40,h-45);if(blocked())p.y=y;
      if(wing)this.flight();
      if(i===12&&!k)p.x=Math.min(p.x,1080);
      if(i===12&&!k&&p.x>535&&p.x<1095&&p.y<315){
        this.phase=1;this.save(true);this.say('阿墨只写了一个“小”字，抖了抖，才补全。|小满　阿墨，你还记得我叫什么吗？|阿墨　小满。');
      }
      if(i===18&&!k&&p.y<1100){this.phase=1;this.say('一块断梁迎面砸下。阿墨侧过身，用一边翅膀护住了小满。')}
      if(i===11&&p.x>w-80||i===12&&this.phase&&p.x>w-80||i===13&&p.y<110||wing&&p.y<80)return this.next();
    }else{
      const overhead=this.blocks.some(([u,v,b,h])=>x+12>u&&x-12<u+b&&v+h<=y&&y-v-h<38);
      const climbing=this.handleRope(a,dir);
      this.low=!climbing&&(overhead||!!(a.down&&p.grounded&&!a.jump&&!launch));
      const wantsRun=!climbing&&!launch&&!this.low&&a.run&&dir;
      const run=wantsRun&&this.canSprint;
      if(wantsRun&&!run&&this.t>this.until)this.note(this.ink?'剩余墨量已预留，改为步行':'墨量已耗尽');
      if(run)this.active='墨靴';
      const motion=launch?{mode:'highJump',jumpFactor:spring.height/100}:run?{mode:'sprint',speedFactor:1.6}:undefined;
      // 离开边缘后短暂容许补跳，稍早按下的第二跳在落地后执行。
      this.grace=p.grounded?0.075:this.grace-dt;
      this.buffer=a.jump?0.1:this.buffer-dt;
      const jump=!overhead&&this.grace>0&&this.buffer>0;
      if(jump||launch){this.buffer=this.grace=0;p.grounded=true}
      const oldBuddy={...this.body.buddy};
      if(climbing){
        this.active=this.riding.fixed?'攀绳':'墨绳';
        this.body.follow(dt);
      }
      else this.body.step({dt,input:{left:!!a.left,right:!!a.right,jump}},motion,this.roads);
      if(jump||launch){this.jumped=true;this.learned.add('jump')}
      if(climbing||p.grounded)this.jumped=false;
      // 原剧情梁仍然跳起即抓，其余梁须主动按住上，翻身另按一次。
      if(this.jumped&&i===15&&!k&&p.x>=594&&p.x<=655&&p.y>=440&&p.y<=490){
        if(run)this.spend('sprint',dt);
        this.learned.add('storyGrab');this.phase=1;this.gripX=Math.max(607,p.x);
        Object.assign(p,{x:this.gripX,y:485,vx:0,vy:0});
        this.grace=this.buffer=0;
        this.geometry();
        this.say('阿墨　小心。|小满　我知道。你别动。');
        return;
      }
      const grip=a.up&&!a.down&&this.gripAhead(dir);
      if(grip){
        if(run)this.spend('sprint',dt);
        this.hang=grip;this.learned.add('grab');
        if(grip.owner.fee)grip.owner.used=true;
        Object.assign(p,{x:grip.edge,y:grip.top+44,vx:0,vy:0});
        this.grace=this.buffer=0;
        return;
      }
      if(i===6&&p.grounded){
        if(p.y>=830)this.phase=0;
        else if(p.y>=575)this.phase=1;
      }
      // 上坡时，脚底在同一帧跨过多个横坐标，按前后两个支撑高度补判交点。
      for(const [u,v,r,s] of this.level.floors){
        if(climbing||s===undefined||p.x<u||p.x>r||p.vy<0)continue;
        const slope=(s-v)/(r-u),top=v+(p.x-u)*slope;
        if(y<=v+(x-u)*slope+0.001&&p.y>=top){
          p.y=top;p.grounded=true;p.vy=0;
        }
      }
      if(this.low)p.vx=clamp(p.vx,-128,128);
      for(const [u,v,b,c] of this.blocks){
        if(p.x+12>u&&p.x-12<u+b&&p.y>v&&p.y-(this.low?24:38)<v+c){
          // 火星、木架两端的透明角和角色收起的脚尖不判致命碰撞。
          if(i===8){
            if(p.x+7>u+4&&p.x-7<u+b-4&&p.y-6>v+9)this.loss='撞上了倒架';
          }
          else {p.x=x;p.vx=0}
        }
      }
      if(i===0&&!this.phase)p.x=Math.min(p.x,345);
      if(i===0&&this.phase<2)p.x=Math.min(p.x,518);
      if(i===10&&!this.phase)p.x=Math.min(p.x,748);
      if(i===17)p.x=Math.min(p.x,476);
      if(run){
        if((p.x-x)*dir>0){if(this.spend('sprint',dt))this.learned.add('run')}
        else this.active='';
      }
      if(i===10&&this.phase&&p.y>h-60)return this.next();
      if(i===16&&this.phase&&p.x>950)return this.next();
      if(i===8||i===9){
        if(p.x-10<this.fire)this.loss='火追上来了';
      }
      if(i===14){
        if(p.y>this.fire)this.loss='火追上来了';
      }
      // 越虚弱越难跟紧，沿用物理层算出的换边方向和边界。
      const buddy=this.body.buddy;
      const pace=0.4+this.ink*0.006;
      buddy.x=oldBuddy.x+(buddy.x-oldBuddy.x)*pace;
      buddy.y=oldBuddy.y+(buddy.y-oldBuddy.y)*pace;
      this.markUse();
      if(i===15&&!this.phase&&p.grounded&&p.x>720){
        this.phase=2;this.geometry();
        this.say('阿墨　小心。|小满　我知道。你别动。');
      }
      if(p.y>h-18)this.loss='没踩稳，再试一次';
      const exit=this.level.floors.at(-1);
      const onBank=p.x>1155&&Math.abs(p.y-410)<.01;
      if(i===2&&this.phase!==2&&p.grounded&&(onBank||p.x>w-82&&p.y<=exit[1]+12)){
        // 自绘高路绕到出口也要播对白，但不能抽走脚下的支撑。
        if(onBank){
          for(const item of this.order)this.refund(item);
          this.paths=[];this.springs=[];this.ropes=[];this.order=[];
          this.geometry();
        }
        this.phase=2;
        this.say(this.spentHere
          ? '第一片焦黑的墨屑落下。阿墨悄悄藏起手。|阿墨　好用吗？|小满　好用！阿墨最厉害。'
          : '第一片焦黑的墨屑落下。阿墨低头看了看自己的手。|阿墨　小满，这次我都没帮上忙……|小满　可你一直陪着我呀。');
      }
      if(!this.loss&&i<16&&i!==10&&(this.level.exitLeft?p.x<82:p.x>w-82)&&p.grounded&&
          p.y<=(exit[3]??exit[1])+12&&!this.queue.length)return this.next();
    }
  }
  get restored(){return this.end==='C'||this.end==='B'&&(!this.story||this.demo)}
  get coda(){return this.story&&this.end?afterwords[this.end]:[]}
  get endingFrame(){return this.queue.length?Math.max(1,this.queue.length-this.coda.length):0}
  get endingText(){
    const parts=(this.restored?endings[1]:this.end==='B'?quietEnding:endings[0]).split('|');
    parts.splice(-1,0,...this.coda);
    return parts.join('|');
  }
}
