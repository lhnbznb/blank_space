const fs=require('node:fs'),ts=require('typescript');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const base=ts.transpileModule(read('../base.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.None}}).outputText;
const game=[base,read('levels.js'),read('resources.js'),read('drawing.js'),read('game.js')].join('\n');
module.exports=Function(game+'\nreturn {Journey,levels,route};')();
if(require.main===module){
  const assets=require('../../ink-art/stage/assets.cjs')(module.exports.levels);
  const js=[game,assets,read('sound.js'),read('memory.js'),read('companion.js'),read('view.js')].join('\n;\n');
  const font=fs.readFileSync('../../ink-art/LongCang-Regular.ttf').toString('base64');
  const license=read('../../ink-art/OFL.txt');
  const style='/* '+license+' */\n@font-face{font-family:AmoInk;src:url(data:font/ttf;base64,'+font+') format("truetype");font-display:swap}';
  if(/<\/script/i.test(js))throw Error('script tag');
  new Function(js);
  fs.mkdirSync('../../dist',{recursive:true});
  fs.writeFileSync('../../dist/liubai.html',read('index.html').replace('/* FONT */',()=>style).replace('/* CODE */',()=>js));
  console.log('dist/liubai.html',fs.statSync('../../dist/liubai.html').size,'bytes');
}
