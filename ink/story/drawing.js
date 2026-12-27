const tools=['智能','墨桥','墨阶','自由笔画','墨弹簧','墨绳'];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// 先剔除密集的手抖，再切角。保留两端、明显折点和短笔的原长。
function smoothStroke(raw){
  if(raw.length<5)return raw.slice();
  const ps=[raw[0]];
  for(const p of raw.slice(1,-1))if(distance(ps.at(-1),p)>=5)ps.push(p);
  if(distance(ps.at(-1),raw.at(-1))<2&&ps.length>1)ps.pop();
  ps.push(raw.at(-1));
  const out=[ps[0]];
  for(let j=1;j<ps.length-1;j++){
    const a=ps[j-1],p=ps[j],b=ps[j+1];
    const dot=(p.x-a.x)*(b.x-p.x)+(p.y-a.y)*(b.y-p.y);
    if(dot<=0){out.push(p);continue}
    for(const q of [a,b]){
      const f=Math.min(.25,6/distance(p,q));
      out.push({x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f});
    }
  }
  return [...out,ps.at(-1)];
}
function recognize(g,raw){
  if(raw.length<2)return 3;
  const a=raw[0],b=raw.at(-1),dx=b.x-a.x,dy=b.y-a.y;
  const len=Math.hypot(dx,dy);
  let turns=0,last=a.x,side=0,deviation=0;
  for(const p of raw){
    deviation=Math.max(deviation,Math.abs((p.x-a.x)*dy-(p.y-a.y)*dx)/(len||1));
    if(Math.abs(p.x-last)<8)continue;
    const sign=Math.sign(p.x-last);
    if(side&&sign!==side)turns++;
    last=p.x;side=sign;
  }
  if(Math.abs(dx)<=Math.min(80,Math.abs(dy)*.45)&&Math.abs(dy)>=48){
    if(dy<=-120&&turns>=2)return 4;
    if(deviation<22)return 5;
  }
  // 连续横竖折线也可表示台阶，来回折返的轮廓仍按自由笔画处理。
  if(Math.abs(dy)>=24&&Math.abs(dx)>=.4*Math.abs(dy)){
    let axis=0,bends=0,travel=0,aligned=0,prev=a;
    for(const pt of raw){
      if(distance(prev,pt)<5)continue;
      const x=pt.x-prev.x,y=pt.y-prev.y;
      prev=pt;travel+=Math.abs(x)+Math.abs(y);
      const dir=Math.abs(x)>2.5*Math.abs(y)?1:Math.abs(y)>2.5*Math.abs(x)?2:0;
      if(!dir)continue;
      aligned+=Math.abs(x)+Math.abs(y);
      if(axis&&dir!==axis)bends++;
      axis=dir;
    }
    if(bends>=3&&aligned>travel*.8&&travel<(Math.abs(dx)+Math.abs(dy))*1.13)return 2;
  }
  if(deviation>Math.max(8,len*.045))return 3;
  if(Math.abs(dy)>=24&&Math.abs(dy)>.38*Math.abs(dx)&&Math.abs(dx)>=.4*Math.abs(dy))return 2;
  const u=anchor(g,a),v=anchor(g,b);
  return u&&v&&u.road!==v.road&&Math.abs(dx)>=Math.abs(dy)?1:3;
}
// 断面本身仍可作为支点；区间内部的墨会被落梁烧掉。
const gapLeft=820,gapRight=940;
const crossesGap=points=>points.some(p=>p.x<gapRight)&&points.some(p=>p.x>gapLeft);
function anchor(g,p,onlyInk=false,structure=true){
  let near,limit=22;
  for(const r of g.roads){
    if(onlyInk&&r.type!=='ink')continue;
    const ps=r.points;
    for(let n=1;n<ps.length;n++){
      const a=ps[n-1],b=ps[n];
      if(a.x===b.x)continue;
      const x=clamp(p.x,Math.min(a.x,b.x),Math.max(a.x,b.x));
      const q={x,y:a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x)};
      if(q.x>=g.cut&&distance(p,q)<=limit){near={...q,road:r};limit=distance(p,q)}
    }
  }
  if(onlyInk||!structure)return near;
  function offer(x,y,road){
    const d=Math.hypot(x-p.x,y-p.y);
    if(d<limit&&x>=g.cut&&y>=40&&y<=g.level.h-60){near={x,y,road};limit=d}
  }
  // 在实体外留出人物半宽。未建模的背景装饰不作支点。
  for(const block of g.blocks){
    const [x,y,w,h,name]=block;
    if(name==='倒架')continue;
    for(const edge of [x-12,x+w+12])offer(edge,clamp(p.y,y,y+h),block);
    offer(clamp(p.x,x,x+w),y,block);
  }
  if(g.level.i===15)offer(clamp(p.x,604,746),441,g.level);
  if(g.side?.wall)offer(0,clamp(p.y,...g.side.wall),g.side);
  for(const span of g.supports){
    const [l,y,r,z]=span,x=clamp(p.x,l,r);
    offer(x,y+19+(x-l)*(z-y)/(r-l),span);
  }
  for(const rope of g.ropes)if(!rope.burnt)offer(rope.x,clamp(p.y,rope.top,rope.bottom),rope);
  return near;
}
// 寻找一段真正新增的落脚面。反向描已有路、单纯竖线都不收费。
function addsSurface(g,points){
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],width=Math.abs(b.x-a.x);
    if(width<.001)continue;
    const n=Math.ceil(width/5);
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
      if(!g.roads.some(r=>r.points.some((v,i,ps)=>{
        if(!i)return false;
        const u=ps[i-1];
        return v.x!==u.x&&x>=Math.min(u.x,v.x)&&x<=Math.max(u.x,v.x)&&
          Math.abs(y-u.y-(x-u.x)*(v.y-u.y)/(v.x-u.x))<.5;
      })))return true;
    }
  }
  return false;
}
// 笔画端点贴合支撑面，斜桥和自由线用同一组点做碰撞和预览。
function plan(g,tool,raw){
  const selected=tool||recognize(g,raw);
  const q=shapePlan(g,selected,raw);
  return {...q,tool:selected};
}
function shapePlan(g,tool,raw){
  const {i,w,h}=g.level;
  const fail=(reason,points=raw)=>({reason,points});
  if(!g.canDraw)return fail('这里无法变形');
  if(raw.length<2)return fail('按住左键拖动');
  if(tool===5)raw=raw.map(p=>p.y>=0&&p.y<40?{...p,y:40}:p);
  if(raw.some(p=>!Number.isFinite(p.x+p.y)||p.x<0||p.x>w||p.y<40||p.y>h-60))return fail('笔画超出可用范围');
  const first=raw[0],last=raw.at(-1);
  let start=anchor(g,first,false,tool!==4),end=anchor(g,last);
  if(tool===5){
    // 屋内可从顶边下垂，露天、烟井和有火的顶棚不能凭空挂绳。
    const ceiling=p=>i<=16&&![1,8,9,10].includes(i)&&p.y<=58?{x:p.x,y:40,road:g.level}:null;
    start??=ceiling(first);end??=ceiling(last);
  }
  const middle=tool===3&&!start&&!end?raw.slice(1,-1).findIndex(p=>anchor(g,p)):-1;
  const joint=middle<0?null:anchor(g,raw[middle+1]);
  if(!start&&(!end||tool===4)&&!joint)return fail('请让笔画接触实地或已有道路');
  const a=start?{x:start.x,y:start.y}:first,b=end?{x:end.x,y:end.y}:last;
  let points=[a,b],spring,rope,wedge=false;
  if(tool===1){
    if(!start||!end||start.road===end.road)return fail('桥需要连接两处不同的支撑面');
    if(Math.abs(b.x-a.x)<Math.abs(b.y-a.y))return fail('桥面太陡，请改画阶梯');
  }else if(tool===2){
    wedge=i===7&&!g.phase&&a.x>=405&&a.x<=490&&a.y===460&&b.x>=490&&b.x<=580&&a.y-b.y>=30&&a.y-b.y<=125;
    if(a.y===b.y||Math.abs(a.x-b.x)<Math.abs(a.y-b.y)*0.4)return fail('斜向拖出足够宽的台阶');
    const reverse=a.y<b.y;
    const [u,v]=reverse?[b,a]:[a,b];
    points=steps(u.x,u.y,v.x,v.y).points;
    // 首级竖边也计入长度，避免短阶少扣墨。
    points.unshift(u);
  }else if(tool===3){
    points=[a,...raw.slice(1,-1),b];
    if(joint)points[middle+1]={x:joint.x,y:joint.y};
    else points=smoothStroke(points);
  }else if(tool===4){
    const height=Math.round(a.y-last.y);
    if(height<120||height>360||Math.abs(a.x-last.x)>80)return fail('从支撑面向上拖 120～360 像素');
    if(g.springs.some(v=>!v.burnt&&distance(a,v)<48))return fail('已有弹簧，请错开放置');
    // 费用按笔长算，预览和起跳共用实际弹高。双弹簧关两层平台相差约 240 像素。
    // 天井两处标记落点要容纳从弹簧边缘起跳的玩家。预览与实跳共用此值。
    const launchSite=i===14&&g.level.pads?.some(([x,y])=>Math.abs(a.x-x)<=45&&Math.abs(a.y-y)<2);
    const rise=Math.max(i===6?300:launchSite?375:0,Math.round(height*1.25));
    spring={...a,height:rise};points=[a,{x:a.x,y:Math.max(38,a.y-rise)}];
  }else if(tool===5){
    const x=start?a.x:b.x,top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
    if(bottom-top<48||Math.abs(a.x-b.x)>42)return fail('竖向拖动至少 48 像素');
    if(x<12||x>w-12||g.ropes.some(r=>!r.burnt&&Math.abs(r.x-x)<20&&r.top<bottom&&r.bottom>top))
      return fail('请为墨绳留出攀爬空间');
    if(start&&end&&Math.abs(a.x-b.x)>1)end=null;
    if([start,end].some(v=>v&&(v.road.owner||v.road).burnt))return fail('烧损处无法挂绳');
    rope={x,top,bottom};points=[{x,y:top},{x,y:bottom}];
  }else return fail('请选择画笔');
  if(points.some(p=>p.x<g.cut))return fail('这里的支撑已坍塌，不扣墨',points);
  if((i===8||i===9)&&points.some(p=>p.x<=g.fire+10)||i===14&&points.some(p=>p.y>=g.fire))
    return fail('火已经烧到这里，不扣墨',points);
  if(i===3&&g.phase===2){
    if(!spring&&crossesGap(points))return fail('此处已烧断，请跳过缺口。这一笔不扣墨',points);
    if(spring&&(start.road.owner||start.road).burnt)return fail('烧断的桥面无法支撑弹簧，这一笔不扣墨',points);
  }
  if(spring&&((start.road.owner||start.road).burnt||a.y<=50))return fail('弹簧需要完好的支撑和起跳空间',points);
  if(!wedge&&g.blocks.some(([x,y,w,h])=>{
    // 检查整段与实体的交集，不能只检查起点和终点。
    for(let j=1;j<points.length;j++){
      const u=points[j-1],v=points[j];
      let lo=0,hi=1;
      for(const [a,d,min,max] of [[u.x,v.x-u.x,x-12,x+w+12],[u.y,v.y-u.y,y,y+h+38]]){
        if(!d){if(a<=min||a>=max)hi=-1;continue}
        const l=(min-a)/d,r=(max-a)/d;
        lo=Math.max(lo,Math.min(l,r));hi=Math.min(hi,Math.max(l,r));
      }
      if(lo<hi)return true;
    }
    return false;
  }))return fail('这里被挡住了，请绕开障碍',points);
  let units=0;
  for(let n=1;n<points.length;n++){
    const u=points[n-1],v=points[n],len=distance(u,v);
    units+=len;
    if(!spring&&!rope){
      const left=g.p.x-12,right=g.p.x+12;
      if(Math.max(u.x,v.x)>left&&Math.min(u.x,v.x)<right){
        const yAt=x=>u.y+(v.y-u.y)*clamp((x-u.x)/(v.x-u.x),0,1);
        const lo=u.x===v.x?u.y:yAt(left),hi=u.x===v.x?v.y:yAt(right);
        if(Math.max(lo,hi)>g.p.y-38&&Math.min(lo,hi)<g.p.y-0.01)return fail('不能穿过小满',points);
      }
    }
  }
  if(units<12)return fail('笔画太短',points);
  if(!spring&&!rope&&!wedge){
    if(!points.some(p=>Math.abs(p.x-points[0].x)>=4))return fail('竖线请用 5 墨绳，不扣墨',points);
    if(!addsSurface(g,points))return fail('没有新增可站立的路面，不扣墨',points);
  }
  const kind=['','bridge','stairs','stroke','spring','rope'][tool];
  if(spring)units=Math.round(a.y-last.y);
  const fee=g.quote(kind,units);
  const parents=(spring?[start]:[start,end,joint]).map(v=>v?.road?.owner||v?.road).filter(r=>r?.fee);
  const over=fee>g.available;
  return {points,spring,rope,wedge,kind,units,fee,parents,anchors:[start,end,joint].filter(Boolean),
    affordable:over?g.available/fee:1,reason:over?g.lackMessage:''};
}
// 按横坐标切除着火部分。反向拖出的桥和折返笔画也能正确断开。
function surviving(r,lo,hi){
  const parts=[];
  let chain;
  for(let j=1;j<r.points.length;j++){
    const a=r.points[j-1],b=r.points[j],dx=b.x-a.x;
    if(Math.max(a.x,b.x)<lo||Math.min(a.x,b.x)>hi){chain=null;continue}
    const at=p=>{
      const x=clamp(p.x,lo,hi);
      return {x,y:dx?a.y+(b.y-a.y)*(x-a.x)/dx:p.y};
    };
    const u=at(a),v=at(b);
    if(!chain||distance(chain.at(-1),u)>0.001){chain=[u];parts.push({type:'ink',points:chain,owner:r})}
    chain.push(v);
  }
  return parts;
}
