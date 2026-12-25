const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('private dashboard renders separate counters, escapes member text and offers only completed rewards',async()=>{
  const metrics=await import('../reward-metrics.mjs'),nodes=new Map(),handlers={};
  function el(){return {value:'',checked:false,hidden:false,disabled:false,innerHTML:'',textContent:'',addEventListener(){}};}
  const node=s=>{if(!nodes.has(s))nodes.set(s,el());return nodes.get(s);};
  const context=vm.createContext({document:{querySelector:node,addEventListener:(n,cb)=>handlers[n]=cb},window:{},console,Intl,Date,...metrics});
  const source=fs.readFileSync(path.join(__dirname,'../admin-app/admin.js'),'utf8').split('\n').filter(l=>!l.startsWith('import ')).join('\n');vm.runInContext(source,context);
  const run=s=>vm.runInContext(s,context);
  run("staffRole='owner';members=[{uid:'member',displayName:'<script>alert(1)</script>',email:'test@example.invalid'}];cache={stories:[],chapters:[],comments:[],activity:[],rewards:[],ledger:[],reserve:{balanceCents:20000}};render();showMember('member');");
  assert.match(node('#members').innerHTML,/&lt;script&gt;/);assert.doesNotMatch(node('#members').innerHTML,/<script>/);assert.match(node('#memberDetail').innerHTML,/عدادات الكاتب/);assert.match(node('#memberDetail').innerHTML,/عداد القارئ/);
  assert.equal(node('#approveReward').disabled,true);assert.equal(node('#rewardCandidate').innerHTML,'');assert.equal(node('#memberCard').hidden,false);
  node('#search').value='absent';run('render()');assert.match(node('#members').innerHTML,/لا توجد نتائج/);
});
