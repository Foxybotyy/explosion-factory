import {build} from 'esbuild';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=path=>fs.readFileSync(path,'utf8');
const thumbs=Object.fromEntries(fs.readdirSync('thumbs').filter(n=>n.endsWith('.jpg')).map(n=>[n.slice(0,-4),'data:image/jpeg;base64,'+fs.readFileSync('thumbs/'+n).toString('base64')]));
const license=read(new URL('../LICENSE',import.meta.resolve('three')));
async function page(file,folder,style,label){
  const app=await build({absWorkingDir:process.cwd(),entryPoints:[folder+'/app.js'],write:false,platform:'browser',target:'es2022',bundle:true,loader:{'.webp':'dataurl'},define:{THUMBS:JSON.stringify(thumbs)},minify:true,legalComments:'inline'});
  const html=read(folder+'/index.html').replace('/* STYLE */',()=>read(folder+'/'+style)).replace('/* APP */',()=>'/* '+license+' */\n'+app.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
  fs.writeFileSync(file,html);
  console.log(label+' '+(html.length/1e6).toFixed(2)+' MB');
}
await page('Cinder-1.2.html','editor','studio.css','Cinder Studio');
await page('Test-Range.html','range','range.css','Test Range');
