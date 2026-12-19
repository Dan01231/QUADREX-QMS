// Хеш автономного приложения, зависимостей и кода проверок.
// Не учитываются результаты испытаний, кэш npm и каталог node_modules.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
export function sourceHash(){
  const hash=createHash('sha256');
  function hashTree(name,scriptsOnly=false){
    const full=path.join(root,name);
    if(fs.statSync(full).isDirectory()){
      for(const item of fs.readdirSync(full).sort()){
        if(['node_modules','out','__pycache__','.cache'].includes(item))continue;
        hashTree(path.join(name,item),scriptsOnly);
      }
    }else if(!scriptsOnly||/\.(?:mjs|cjs|js)$/.test(name)){
      hash.update(name.split(path.sep).join('/')+'\0');
      hash.update(fs.readFileSync(full));
    }
  }
  for(const input of ['index.html','src','assets','Images','package.json','package-lock.json','LICENSE','docs/licenses/OFL-1.1.txt'])hashTree(input);
  hashTree('tools',true);
  hashTree('tests',true);
  return hash.digest('hex');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(sourceHash());
