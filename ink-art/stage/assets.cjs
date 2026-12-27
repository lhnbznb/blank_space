const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
// 主试玩与画册使用同一份部件清单，按关号关联背景，不依赖构建时的工作目录。
module.exports=function stageBundle(levels){
  const locations=levels.map(({id,title,w,h,chapter})=>({id,title,w,h,chapter}))
  for(const [id,title] of [['7-A','如它所愿'],['7-B','留白']])locations.push({id,title,w:1280,h:720,chapter:'天亮'})
  const uri=f=>'data:image/png;base64,'+fs.readFileSync(path.resolve(__dirname,f)).toString('base64')
  const night=locations.map(l=>uri('../night/background/'+l.id+'.png'))
  const assets={}
  for(const f of fs.readdirSync(path.join(__dirname,'tiles')))if(f.endsWith('.png'))assets[f.slice(0,-4)]=uri('tiles/'+f)
  for(const f of ['move/walk1','move/walk2','move/walk3','move/walk4','move/crouch','move/apex','move/blink','move/idle','move/run1','move/run2','move/run3','move/run4','move/jump','move/fall','move/look','move/land','act/climb1','act/climb2','act/climb3','act/climb4','act/hug','act/hold','act/sit','act/rest','story/pick1','story/pick2','story/pick3','story/pick4','story/keep','forms/highJump','forms/springDown','forms/cat','forms/drop','forms/flower','forms/open','forms/hand','forms/bridge','power/sprint1','power/sprint2','power/sprint3','power/sprint4','power/fly1','power/fly2','power/fly3','power/fly4'])assets[f.split('/')[1]]=uri('../png/'+f+'.png')
  for(const k of ['amo','xiaoman'])assets[k]=uri('../water/'+k+'.png')
  assets.grab=uri('../beam/beam.png')
  for(const name of ['room','promise'])assets['memory_'+name]=uri('../memory/'+name+'.png')
  const meta=JSON.parse(read('../beam/beam.json'))
  return ['const nightSrc='+JSON.stringify(night)+',locationsList='+JSON.stringify(locations)+',stageSrc='+JSON.stringify(assets)+',gripMeta='+JSON.stringify(meta),
    read('../night/paint.js'),read('puzzle.js'),read('art.js'),
    'function stageHints(i,k,p,t,w,water,wing){\n'+read('hints.js')+'\n}'].join('\n;\n')
}
