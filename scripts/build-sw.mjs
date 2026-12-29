import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
export function shellPaths(dir='dist'){
 const fixed=['index.html','manifest.webmanifest','icon.svg','pwa-192x192.png','pwa-512x512.png','pwa-maskable-512x512.png','apple-touch-icon.png'];
 const chunks=readdirSync(join(dir,'assets'),{withFileTypes:true}).filter(e=>e.isFile()&&/\.(?:js|css)$/.test(e.name)).map(e=>'assets/'+e.name).sort();
 // Include the small optimized portraits; procedural game models, full concept art and
 // MP3s are deliberately not bulk-downloaded on first install.
 const portraitDir=join(dir,'assets/portraits');
 const portraits=existsSync(portraitDir)?readdirSync(portraitDir).filter(n=>/\.webp$/.test(n)).sort().map(n=>'assets/portraits/'+n):[];
 return [...fixed.filter(p=>existsSync(join(dir,p))),...chunks,...portraits];
}
export function buildServiceWorker(dir='dist',templatePath='public/sw.js'){
 const paths=shellPaths(dir);
 if(!paths.includes('index.html')||!paths.some(p=>p.endsWith('.js')))throw new Error('Build output is incomplete');
 const template=readFileSync(templatePath,'utf8');
 const hash=createHash('sha256');
 hash.update(template);
 for(const p of paths){hash.update(p);hash.update(readFileSync(join(dir,p)));}
 const version='nishi-shell-'+hash.digest('hex').slice(0,16);
 const sw=template.replace('nishi-shell-template',version).replace('/*__NISHI_CORE__*/ ["/","/index.html"]',JSON.stringify(['/',...paths.map(p=>'/'+p)]));
 if(sw.includes('__NISHI_CORE__')||sw.includes('nishi-shell-template'))throw new Error('Service worker template was not filled');
 writeFileSync(join(dir,'sw.js'),sw);
 console.log(version+' · '+paths.length+' offline shell assets');
 return {version,paths};
}
