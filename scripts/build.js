import {build,transform} from 'esbuild';
import {copyFile,mkdtemp,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {brotliCompress,gzip} from 'node:zlib';
import {promisify} from 'node:util';
import {basename,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(dirname(fileURLToPath(import.meta.url))),dist=join(root,'dist');
const temp=await mkdtemp(join(root,'.build-')),backup=`${temp}-old`;
const textCompress=async file=>{
  const input=await readFile(file);
  await Promise.all([[gzip,'.gz'],[brotliCompress,'.br']].map(async ([fn,ext])=>writeFile(file+ext,await promisify(fn)(input))));
};
let backedUp=false;
try {
  const bundle=await build({absWorkingDir:root,entryPoints:['src/main.js'],outdir:join(temp,'assets'),entryNames:'game-[hash]',bundle:true,minify:true,format:'esm',target:'es2022',metafile:true,legalComments:'eof'});
  const entry=basename(Object.keys(bundle.metafile.outputs).find(path=>path.endsWith('.js')));
  const {code:css}=await transform(await readFile(join(root,'style.css'),'utf8'),{loader:'css',minify:true});
  const style=`style-${createHash('sha256').update(css).digest('hex').slice(0,10)}.css`;
  const html=(await readFile(join(root,'index.html'),'utf8'))
    .replace('./src/main.js',`./assets/${entry}`).replace('./style.css',`./${style}`).replace(/>\s+</g,'><').trim();
  await Promise.all([
    writeFile(join(temp,'index.html'),html),writeFile(join(temp,style),css),
    ...['storm-coast.jpg','tidal-reef.jpg','jungle-river.jpg','storm-breakwater.jpg','cargo-harbor.jpg','ice-fjord.jpg',
      'route-water-masks.png','aircraft-atlas.webp','explosion-atlas.webp','flight-expansion.webp',
      'tactics-atlas.webp','squadron-atlas.webp','missile-icon.webp','fleet-atlas.webp'].map(
      asset=>copyFile(join(root,'assets',asset),join(temp,'assets',asset))
    ),
    copyFile(join(root,'node_modules','three','LICENSE'),join(temp,'assets','THREE-LICENSE.txt'))
  ]);
  await Promise.all([join(temp,'index.html'),join(temp,style),join(temp,'assets',entry)].map(textCompress));
  try {await rename(dist,backup);backedUp=true;} catch(error) {if(error.code!=='ENOENT') throw error;}
  try {await rename(temp,dist);} catch(error) {if(backedUp) await rename(backup,dist);throw error;}
  if(backedUp) await rm(backup,{recursive:true,force:true});
  console.log(`Built dist/ · ${entry} · compressed JS, CSS and HTML with gzip/Brotli`);
} finally {await rm(temp,{recursive:true,force:true});}
