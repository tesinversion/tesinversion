'use strict';
const assert=require('node:assert/strict');
const {extractSegments,reviewedSegments}=require('../lib/scanner-segments.cjs');
const report={cik:'909832',accession:'0000909832-26-000093',end:'2026-08-30',form:'10-K',amendments:[],url:'https://www.sec.gov/Archives/edgar/data/909832/000090983226000093/cost-20260830.htm'};
const total=303154,manual=reviewedSegments(report,total);
assert.equal(manual.views.length,2);for(const v of manual.views)assert.equal(v.items.reduce((s,x)=>s+x.value,0),total);
for(const bad of [{...report,end:'2025-08-31'},{...report,accession:'0000909832-26-000094'},{...report,amendments:['amended']},{...report,cik:'123'}])assert.equal(reviewedSegments(bad,total),null);
assert.equal(reviewedSegments(report,total+1),null);
const root='<xbrl xmlns:us-gaap="http://fasb.org/us-gaap/2026" xmlns:cost="http://cost.example/2026" xmlns:iso4217="http://www.xbrl.org/2003/iso4217"><unit id="u"><measure>iso4217:USD</measure></unit>';
function context(id,axis,member){return '<context id="'+id+'"><entity><identifier>0000909832</identifier>'+(axis?'<segment><explicitMember dimension="us-gaap:'+axis+'">cost:'+member+'Member</explicitMember></segment>':'')+'</entity><period><startDate>2025-09-01</startDate><endDate>2026-08-30</endDate></period></context>';}
function fact(tag,id,value){return '<us-gaap:'+tag+' contextRef="'+id+'" unitRef="u">'+value*1e6+'</us-gaap:'+tag+'>';}
const rows=[['a','Foods',116788],['b','NonFoods',77375],['c','FreshFoods',41715],['d','OtherBusinesses',61369]];
const regions=[['e','UnitedStates',219823],['f','Canada',40561],['g','OtherInternational',42770]];
const sales=root+context('total',null)+fact('SalesRevenueNet','total',297247)+rows.map(([id,m,v])=>context(id,'ProductOrServiceAxis',m)+fact('SalesRevenueNet',id,v)).join('');
const geography=regions.map(([id,m,v])=>context(id,'StatementGeographicalAxis',m)+fact('Revenues',id,v)).join('');
const a=extractSegments(sales+geography+'</xbrl>',report,total);
assert.equal(a.views.length,2);assert.equal(a.views[0].basis,'net_sales');assert.equal(a.views[0].base,297247);assert.equal(a.views[1].base,total);
const b=extractSegments(sales+fact('MembershipFees','total',5907)+geography+'</xbrl>',report,total);
assert.equal(b.views.length,2);assert.equal(b.views[0].basis,'revenue');assert.equal(b.views[0].items.length,5);
const c=extractSegments(sales+fact('MembershipFees','total',5906)+'</xbrl>',report,total);assert.equal(c.views[0].basis,'net_sales');
const d=extractSegments(sales+fact('SalesRevenueNet','total',1)+'</xbrl>',report,total);assert.equal(d.views.length,0);
const e=extractSegments(root+geography+fact('Revenues','e',10)+'</xbrl>',report,total);assert.equal(e.views.length,0);
assert.equal(extractSegments(sales+'</xbrl>',{...report,cik:'123'},total).views.length,0);
console.log('Segments: independent bases, explicit fees, conflicts, reviewed filing and wrong entity passed');

// Geography can be declared by the SRT taxonomy; member prefixes are not assumed.
const srtXml=(root+geography+'</xbrl>').replace('xmlns:cost=', 'xmlns:srt="http://fasb.org/srt/2026" xmlns:cost=').replaceAll('us-gaap:StatementGeographicalAxis','srt:StatementGeographicalAxis');
assert.equal(extractSegments(srtXml,report,total).views.some(v=>v.axis==='StatementGeographicalAxis'),true);
// A product subtotal is removed only when its children and services reconcile independently.
const subtotal=root+context('p','ProductOrServiceAxis','Products')+context('s','ProductOrServiceAxis','Services')+context('a1','ProductOrServiceAxis','Phone')+context('a2','ProductOrServiceAxis','Computer')+fact('Revenues','p',200000)+fact('Revenues','s',103154)+fact('Revenues','a1',150000)+fact('Revenues','a2',50000)+'</xbrl>';
assert.equal(extractSegments(subtotal,report,total).views[0].items.length,3);
assert.equal(extractSegments(subtotal.replace('50000000000','50001000000'),report,total).views.length,0);
