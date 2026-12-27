  if(i===0&&!k)label('E  取瓶',285,402)
  if(i===0&&k===1)label('E  挪开书架',560,325)
  if(i===16&&!k)label('E  推门',728,665)
  if(i===3&&k===2)label('跳过缺口',875,318,red)
  if(i===6&&!g.springs.length)label('↑ 从这里向上画',254,785,blue,21)
  if(g.pad)label('空格 ↑',g.pad.x,g.pad.y-78,blue,20)
  if(i===7&&!k)label('向右上画墨阶 ↗',387,398,blue,20)
  if(i===7&&k===1)label('S + D  钻过',684,510,red,20)
  if(i===10&&!k)label('S  接住阿墨',695,300)
  if(i===12)label(k?'气室':p.x<540?'气室':'气室 ↑',810,189,blue)
  if((i===11||i===12)&&!g.inAir&&!g.queue?.length){
    const cmd=g.hint?.match(/K(?: \+ [SWD])+/)?.[0]
    if(cmd)label(cmd,Math.min(w-98,Math.max(94,p.x)),p.y<120?p.y+54:p.y-67,blue,17)
  }
  if(i===13)label('旋梯口 ↑',865,65)
  if(i===15&&k<2)label(k?'W  翻上去':'跳起抓梁',675,371)
  if(i===18){label('← 左侧缺口',185,1440);label('右侧缺口 →',785,783)}
  if(i===19)label('按住 F 飞出天窗 ↑',480,278)
  if(i===20)label('S  下梯',1110,380)
  if(!water&&!wing&&i<16&&i!==10)label('出口 →',w-80,(g.level.floors.at(-1)[3]??g.level.floors.at(-1)[1])-82)
  for(const x of ({1:[822],3:[797],8:[516,1148],9:[508,890],15:k===0?[556]:[857]}[i]||[])){
    const r=g.roads.find(({points:[a,b]})=>a.x<=x&&b.x>=x)
    if(!r)continue
    const [a,b]=r.points,y=a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x)
    label('跳 ↗',x,y-46,red)
  }
