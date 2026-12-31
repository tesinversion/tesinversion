// Admin-only, DEVELOPMENT ONLY. Canonical input derived from a verified paid subscriber export.
// No secrets or subscriber lists in git. Dry-run by default. Never infer payment status or dates.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const URL_DEV='https://cdahthwehsffvvpjmery.supabase.co';
const iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const date=s=>iso.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000Z','Z')===s.replace('.000Z','Z');
export function parseCanonical(csv,exportedAt,allowEmpty=false,now=Date.now()){
 if(!date(exportedAt)||Date.parse(exportedAt)>now+300000||Date.parse(exportedAt)<now-86400000)throw Error('Invalid or stale export timestamp');
 const lines=csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);if(lines.shift()!=='email,paid_until'||lines.length>10000||(!lines.length&&!allowEmpty))throw Error('Invalid canonical CSV');
 const seen=new Set();return lines.map(line=>{const cells=line.split(',');if(cells.length!==2)throw Error('Invalid row');const email=cells[0].trim().toLowerCase(),paid_until=cells[1].trim();if(email.length>254||!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)||seen.has(email)||!date(paid_until)||Date.parse(paid_until)<=Date.parse(exportedAt))throw Error('Invalid or duplicate membership row');seen.add(email);return {email,paid_until};});
}
async function main(){
 const [file,exportedAt,...flags]=process.argv.slice(2);if(!file||!exportedAt||flags.some(x=>!['--apply','--allow-empty'].includes(x)))throw Error('Usage: node scripts/sync-substack-memberships.mjs FILE EXPORTED_AT [--apply] [--allow-empty]');
 const rows=parseCanonical(await readFile(file,'utf8'),exportedAt,flags.includes('--allow-empty'));
 if(!flags.includes('--apply')){console.log('Dry run: '+rows.length+' valid memberships. No records written.');return;}
 const url=String(process.env.SEC_SUPABASE_URL||'').replace(/\/$/,'');if(url!==URL_DEV||!/^sb_secret_[A-Za-z0-9_-]{20,}$/.test(process.env.SEC_SUPABASE_SECRET_KEY||''))throw Error('Development configuration required');
 const res=await fetch(url+'/rest/v1/rpc/substack_membership_replace_v1',{method:'POST',headers:{apikey:process.env.SEC_SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_rows:rows,p_exported_at:exportedAt,p_allow_empty:flags.includes('--allow-empty')}),redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!res.ok)throw Error('Snapshot rejected');const result=await res.json();if(result.count!==rows.length)throw Error('Unexpected count');console.log('Development snapshot imported: '+result.count+' memberships.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
