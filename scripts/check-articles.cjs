const fs=require('node:fs');
(async()=>{
 const links=new Set([...fs.readFileSync('public-launch/index.html','utf8').matchAll(/href="(https:\/\/tesinversion\.substack\.com\/[^"]*)"/g)].map(x=>x[1]));
 for(const url of links){
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(9000)});
   console.log('LINK',res.status,url,(await res.text()).match(/<title>(.*?)<\/title>/i)?.[1]?.slice(0,96));
  }catch{console.log('LINK unverified',url)}
 }
})()