const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {eligible,ranked}=require('../functions/competitions.cjs');
test('competition clock closes voting at the exact deadline and tie ranking is deterministic',()=>{
 const c={published:true,opensAt:100,closesAt:200};assert.equal(eligible(c,99),false);assert.equal(eligible(c,100),true);assert.equal(eligible(c,199),true);assert.equal(eligible(c,200),false);
 const entries=[{id:'b',votes:3,enteredAt:2},{id:'c',votes:4,enteredAt:5},{id:'a',votes:3,enteredAt:2}];assert.deepEqual(ranked(entries).map(e=>e.id),['c','a','b']);
});
test('chess enforces movement, castling, promotion and checkmate using bundled engine',async()=>{
 const {Chess}=await import('../vendor/chess.js'),g=new Chess();assert.throws(()=>g.move({from:'e2',to:'e5'}));for(const m of ['f3','e5','g4','Qh4#'])g.move(m);assert.equal(g.isCheckmate(),true);
 g.load('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');g.move('O-O');assert.equal(g.get('f1').type,'r');
 g.load('7k/P7/8/8/8/8/8/7K w - - 0 1');g.move({from:'a7',to:'a8',promotion:'q'});assert.equal(g.get('a8').type,'q');
});

test('competition dates include the final day, keep the preparation week and announce only on the approved date',async()=>{const {calendar,phaseFor}=await import('../competition-calendar.mjs');const l=calendar(2027,'short'),a=calendar(2027,'singing');const day=n=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tripoli',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(n));assert.equal(day(l.registration[0]),'2027-07-01');assert.equal(day(l.registration[1]-1),'2027-10-15');assert.equal(day(l.rounds[2][0]),'2028-01-06');assert.equal(day(l.announceAt),'2028-01-27');assert.equal(day(a.registration[0]),'2027-02-01');assert.equal(day(a.registration[1]-1),'2027-03-01');assert.equal(day(a.newWorkDeadlines[2]-1),'2027-04-29');assert.equal(day(a.announceAt),'2027-05-20');assert.equal(phaseFor({year:2027,category:'singing'},a.rounds[0][1]-1).id,'voting');assert.equal(phaseFor({year:2027,category:'singing'},a.rounds[0][1]).id,'preparation');});
