'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const host='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='challenges.cloudflare.com')return route.fulfill({contentType:'application/javascript',body:"window.turnstile={render:(s,o)=>{setTimeout(()=>o.callback('mock-captcha'),0);return 1},remove:()=>{}};window.aiAuthCaptchaLoaded();"});
   if(u.origin!==host)return route.abort();
   if(u.pathname==='/api/membership-status')return route.fulfill({json:{status:'disabled'}});
   if(u.pathname==='/assets/account-nav.js')return route.fulfill({contentType:'application/javascript',body:`
    window.otpCalls=[];let session=null;
    const user={id:'test',email:'test@example.test',email_confirmed_at:'2026-12-14T00:00:00Z',is_anonymous:false,role:'authenticated'};
    window.AIAccountSession={getClient:async()=>({auth:{
      getSession:async()=>({data:{session}}),
      getUser:async()=>({data:{user}}),
      onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
      signInWithOtp:async p=>{window.otpCalls.push({action:'send',...p});return {error:null};},
      verifyOtp:async p=>{window.otpCalls.push({action:'verify',...p});if(p.token!=='123456')return {error:{status:400}};session={user,access_token:'mock.test.token'};return {data:{session},error:null};},
      signOut:async()=>{session=null;return {error:null};}
    }})};
   `});
   let name=u.pathname.slice(1);if(!name||name.endsWith('/'))name+='index.html';
   if(!fs.existsSync(name)||!fs.statSync(name).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({path:path.resolve(name)});
  });
  await page.goto(host+'/cuenta/');
  await page.locator('#email').fill('test@example.test');
  assert.equal(await page.locator('#access .ai-premium-teaser').isVisible(),true);assert.match(await page.locator('#access .ai-premium-teaser').innerText(),/Próximamente/i);
  assert.equal(await page.locator('#send').isDisabled(),true);
  await page.locator('#test-consent').check();
  await page.locator('#send').click();
  await page.locator('#verify').waitFor({state:'visible'});
  let calls=await page.evaluate(()=>window.otpCalls);
  assert.equal(calls.length,1);assert.equal(calls[0].options.shouldCreateUser,false);assert.equal(calls[0].options.captchaToken,'mock-captcha');
  assert.equal(await page.locator('#resend-code').isDisabled(),true);
  await page.locator('#otp').fill('000000');await page.locator('#verify-button').click();
  await page.waitForFunction(()=>document.getElementById('verify-error').textContent.includes('incorrecto'));
  assert.equal(await page.locator('#success').isVisible(),false);
  // Accelerate only the simulated cooldown, not production settings.
  await page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+61000;});
  await page.waitForFunction(()=>!document.getElementById('resend-code').disabled);
  await page.locator('#resend-code').click();
  assert.equal(await page.locator('#email').inputValue(),'test@example.test');
  assert.equal((await page.evaluate(()=>window.otpCalls)).length,2);
  await page.locator('#send').click();await page.locator('#verify').waitFor({state:'visible'});
  await page.locator('#otp').fill('123456');await page.locator('#verify-button').click();
  await page.locator('#success').waitFor({state:'visible'});
  calls=await page.evaluate(()=>window.otpCalls);
  assert.equal(calls.filter(c=>c.action==='send').length,2);assert.ok(calls.filter(c=>c.action==='send').every(c=>c.options.shouldCreateUser===false&&c.options.captchaToken));
  assert.equal(await page.locator('#session-status').innerText(),'Correo verificado');await page.waitForFunction(()=>document.getElementById('membership-status').textContent.includes('Premium aún no está disponible'));assert.equal((await page.locator('#membership-plan').innerText()).trim().toLocaleLowerCase('es'),'cuenta gratuita');assert.match(await page.locator('#membership-label').innerText(),/Próximamente/i);
  // Approved catalog copy must also be visible in the authenticated mobile dashboard.
  const expectedAccess=[
   ['ROIC','ROIC · NOPAT · Capital invertido','/calculadoras/roic/'],
   ['EBITDA','EBITDA · Margen EBITDA · Margen operativo','/calculadoras/ebitda/'],
   ['Posición financiera','Deuda neta · Caja neta','/calculadoras/posicion-financiera/'],
   ['Beneficio neto','Beneficio neto · Margen neto','/calculadoras/beneficio-neto/'],
   ['CAGR','CAGR · Crecimiento acumulado','/calculadoras/cagr/'],
   ['Working Capital','Capital de trabajo operativo · % sobre ventas','/calculadoras/working-capital/'],
   ['Free Cash Flow','FCF · CAPEX de mantenimiento · Working Capital','/calculadoras/free-cash-flow/']
  ];
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:844});
   const cards=page.locator('.ai-account-tools > a');
   assert.equal(await cards.count(),expectedAccess.length);
   for(let i=0;i<expectedAccess.length;i++){
    const card=cards.nth(i),[title,subtitle,href]=expectedAccess[i];
    assert.equal(await card.locator(':scope > span').innerText(),title);
    assert.equal((await card.locator('small').innerText()).replace(/\s*→\s*$/,'').trim(),subtitle);
    assert.equal(await card.getAttribute('href'),href);
    assert.equal(await card.locator('small').isVisible(),true);
    assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'access card overflow at '+width+'px');
   }
  }
  await page.locator('#logout').click();await page.locator('#access').waitFor({state:'visible'});
  assert.equal(await page.locator('#success').isVisible(),false);
  console.log('OTP ACCOUNT: consentimiento de prueba, CAPTCHA, no alta, código inválido, reenvío con espera, acceso y cierre simulados superados');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
