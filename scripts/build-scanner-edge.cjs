'use strict';
// Deterministic self-contained Edge bundle; no third-party packages or runtime Node globals.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),names=['financial-labels','sec-facts','sec-client','scanner-annual','scanner-segments','scanner-fcf-source','sec-service'];
const source=n=>fs.readFileSync(path.join(root,'lib',n+'.cjs'),'utf8');
const header='// @ts-nocheck\n// GENERATED: node scripts/build-scanner-edge.cjs. Do not edit directly.\n';
function bundle(){let s=header+"const __modules=Object.create(null);\n";for(const name of names){s+="__modules["+JSON.stringify('./'+name+'.cjs')+"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};\n"+source(name).trimEnd()+"\nreturn module.exports;})();\n";}
return s+"const VERIFIED_BACKUP="+fs.readFileSync(path.join(root,'supabase/functions/scanner-preview/verified-backup.json'),'utf8').trim()+";\n"+"const {createClient}=__modules['./sec-client.cjs'];\nconst {createService,InputError}=__modules['./sec-service.cjs'];\nconst sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));\n"+fs.readFileSync(path.join(root,'supabase/functions/scanner-preview/handler.js.txt'),'utf8').trimEnd()+"\n";}
const file=path.join(root,'supabase/functions/scanner-preview/index.ts');
if(process.argv.includes('--check')){if(fs.readFileSync(file,'utf8')!==bundle())throw Error('Scanner edge bundle is out of sync');console.log('Scanner edge bundle verified');}else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bundle());console.log('Scanner edge bundle generated');}
