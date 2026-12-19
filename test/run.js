require('./harness.js');
const fs=require('fs'),vm=require('vm'),path=require('path');
/* the script block of the built page — run ./build.sh first */
const page=fs.readFileSync(path.join(__dirname,'..','dist','index.html'),'utf8');
const m=page.match(/<script[^>]*>([\s\S]*?)<\/script>/);
if(!m) throw new Error('no script block in dist/index.html — run ./build.sh');
/* don't let the file's own boot run */
const code=m[1].replace(/if\(window\.claude&&window\.claude\.hot[\s\S]*$/,'');
vm.runInThisContext(code,{filename:'journeymode.js'});
module.exports={};
