/* Minimal client-side PDF reports. No network, no dependencies. */
'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AIReportPDF=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
const W=595.28,H=841.89,margin=42,content=W-2*margin;
const colors={navy:[0.106,0.169,0.420],ink:[0.098,0.137,0.235],muted:[0.337,0.376,0.475],line:[0.87,0.90,0.94],pale:[0.96,0.97,0.99],white:[1,1,1]};
const cp={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
const clean=s=>String(s??'').replace(/\s+/g,' ').trim().replace(/\u2212/g,'-').replace(/\u2192/g,'>').replace(/\u2264/g,'<=').replace(/\u2265/g,'>=').normalize('NFC');
function hex(s){let out='';for(const c of clean(s)){const n=c.codePointAt(0),b=n>=32&&n<=126||n>=160&&n<=255?n:cp[n];if(b===undefined)throw Error('El PDF admite texto en caracteres latinos. Revisa el nombre o la métrica.');out+=b.toString(16).padStart(2,'0');}return '<'+out+'>';}
function width(s,size){return [...clean(s)].reduce((n,c)=>n+(/[ilI.,:;!'|]/.test(c)?.34:/[MW@%]/.test(c)?.98:/[A-Z0-9]/.test(c)?.74:c===' '?.34:.62),0)*size;}
function wrap(s,size,max){let lines=[],line='';for(const word of clean(s).split(' ')){let chunk=word;if(width(chunk,size)>max){if(line){lines.push(line);line='';}for(const c of chunk){if(width(line+c,size)>max&&line){lines.push(line);line='';}line+=c;}continue;}const candidate=line?line+' '+chunk:chunk;if(line&&width(candidate,size)>max){lines.push(line);line=chunk;}else line=candidate;}if(line)lines.push(line);return lines;}
const num=n=>Number(n.toFixed(3)).toString();
function page(r,index,total){
 const ops=[];let y=margin;const text=(s,x,top,size=11,bold=false,color='ink')=>{ops.push('BT /'+(bold?'F2':'F1')+' '+num(size)+' Tf '+colors[color].join(' ')+' rg 1 0 0 1 '+num(x)+' '+num(H-top-size)+' Tm '+hex(s)+' Tj ET');};
 const line=(top)=>ops.push(colors.line.join(' ')+' RG 0.65 w '+num(margin)+' '+num(H-top)+' m '+num(W-margin)+' '+num(H-top)+' l S');
 const rect=(x,top,w,h,color)=>ops.push(colors[color].join(' ')+' rg '+num(x)+' '+num(H-top-h)+' '+num(w)+' '+num(h)+' re f');
 const paragraph=(s,size=10,color='muted',maxLines=4,x=margin,max=content)=>{const lines=wrap(s,size,max);if(lines.length>maxLines)throw Error('El contenido es demasiado extenso para una página. Acorta el nombre o revisa los importes.');for(const l of lines){text(l,x,y,size,false,color);y+=size+3;}};
 const fit=(s,max,size,bold,x,top,color)=>{const n=Math.min(size,max/Math.max(1,width(s,1)));if(n<7.5)throw Error('Un valor es demasiado largo para el informe.');text(s,x,top,n,bold,color);};
 const label=s=>{text(s,margin,y,9,true,'navy');y+=16;};
 const row=(pair)=>{const [k,v]=pair;fit(k,content*.63,10,false,margin,y,'muted');const size=Math.min(10.5,content*.34/Math.max(1,width(v,1)));if(size<7.5)throw Error('Un valor es demasiado largo para el informe.');const w=[...clean(v)].reduce((n,c)=>n+(/[0-9]/.test(c)?0.556:/[., ]/.test(c)?0.278:c==='-'?0.333:c==='%'?0.889:c==='+'?0.584:0.62),0)*size;text(v,W-margin-w,y,size,true,'ink');y+=18;};
 rect(0,0,W,5,'navy');
 text('ARQUITECTURA DE LA INVERSIÓN',margin,y,10,true,'navy');text('INFORME FINANCIERO',W-margin-133,y,9,false,'muted');y+=30;
 fit(r.title,content,25,true,margin,y,'navy');y+=36;
 paragraph(r.company,13,'ink',3);paragraph(r.context,10,'muted',3);paragraph(r.origin,9,'muted',2);y+=10;
 const resultTop=y;rect(margin,y,content,67,'pale');text(r.primary[0],margin+16,y+11,10,true,'navy');fit(r.primary[1],content-32,29,true,margin+16,y+27,'navy');y=resultTop+80;
 if(r.metrics.length){for(const pair of r.metrics)row(pair);y+=4;}
 if(r.perForecast){
  const widths=[62,90,105,125,content-382],headers=['Ejercicio','PER TTM/fwd','Precio estimado','Rent. acumulada','Rent. anualizada'];
  const tableRow=(cells,header)=>{let x=margin;for(let i=0;i<cells.length;i++){fit(cells[i],widths[i]-8,header?9:10,!header,x,y,header?'muted':'ink');x+=widths[i];}y+=16;};
  tableRow(headers,true);line(y);y+=4;
  for(const cells of r.perForecast)tableRow(cells,false);
  y+=4;
 }
 line(y);y+=15;label('CIFRAS UTILIZADAS');for(const pair of r.inputs)row(pair);y+=6;
 line(y);y+=14;label('FÓRMULA');for(const formula of r.formulas){paragraph(formula,10,'ink',3);y+=3;}
 if(r.interpretation){y+=6;label('INTERPRETACIÓN');paragraph(r.interpretation,10,'muted',4);}
 if(r.check){y+=4;paragraph(r.check,9,'muted',4);}
 if(r.sources.length){y+=5;label('INFORMES CONSULTADOS');for(const url of r.sources)paragraph(url,8,'muted',2);}
 const footer=H-66;if(y>footer-12)throw Error('El informe excede una página. Revisa la longitud de los datos.');
 line(footer);text('Contenido educativo e informativo. No constituye asesoramiento financiero.',margin,footer+8,8,false,'muted');text('tesinversion.com',margin,footer+23,9,true,'navy');text(index+' / '+total,W-margin-26,footer+23,9,false,'muted');
 return ops.join('\n')+'\n';
}
function validReport(r){
 const str=(x,n)=>typeof x==='string'&&x.length<=n;const pair=x=>Array.isArray(x)&&x.length===2&&str(x[0],100)&&str(x[1],140);
 return r&&str(r.mode,40)&&str(r.key,500)&&str(r.title,100)&&str(r.company,120)&&str(r.context,180)&&str(r.origin,120)&&str(r.interpretation,420)&&str(r.check,420)&&pair(r.primary)&&r.primary[1]!==''&&r.primary[1]!=='—'&&(!('perForecast' in r)||(r.mode==='per'&&Array.isArray(r.perForecast)&&r.perForecast.length===6&&r.perForecast.every(row=>Array.isArray(row)&&row.length===5&&row.every(v=>str(v,32)))))&&Array.isArray(r.inputs)&&r.inputs.length<=(r.mode==='per'?8:7)&&r.inputs.every(pair)&&Array.isArray(r.metrics)&&r.metrics.length<=(r.mode==='per'?6:3)&&r.metrics.every(pair)&&Array.isArray(r.formulas)&&r.formulas.length<=2&&r.formulas.every(s=>str(s,350))&&Array.isArray(r.sources)&&r.sources.length<=2&&r.sources.every(s=>str(s,180)&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//.test(s));
}
function makePDF(reports){
 if(!Array.isArray(reports)||!reports.length||reports.length>18||!reports.every(validReport))throw Error('Selección de informes inválida.');
 const objects=['','<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'],kids=[];
 for(let i=0;i<reports.length;i++){const stream=page(reports[i],i+1,reports.length),p=objects.length,c=p+1;kids.push(p+' 0 R');objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+c+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');}
 objects[2]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+reports.length+' >>';
 let pdf='%PDF-1.4\n',offsets=[0];for(let i=1;i<objects.length;i++){offsets.push(pdf.length);pdf+=i+' 0 obj\n'+objects[i]+'\nendobj\n';}const xref=pdf.length;
 pdf+='xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return pdf;
}
return {makePDF,validReport};
});
