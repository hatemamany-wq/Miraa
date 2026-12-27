const {createRequire}=require('node:module'),fs=require('node:fs'),r=createRequire('/tmp/miraa-spark-check/package.json');
const {initializeTestEnvironment,assertFails,assertSucceeds}=r('@firebase/rules-unit-testing');
const {doc,setDoc,updateDoc,getDoc,serverTimestamp}=r('firebase/firestore');
(async()=>{const env=await initializeTestEnvironment({projectId:'demo-miraa',firestore:{host:'127.0.0.1',port:8087,rules:fs.readFileSync('firestore.spark.rules','utf8')}});try{
 const db=id=>env.authenticatedContext(id,{email:id+'@example.invalid'}).firestore(),profile=()=>({memberType:'writer',status:'active',termsVersion:'2026-11-08-v2-16plus',age16Confirmed:true,createdAt:serverTimestamp()});
 await assertSucceeds(setDoc(doc(db('a'),'memberProfiles/a'),profile()));await assertSucceeds(setDoc(doc(db('b'),'memberProfiles/b'),profile()));
 await assertFails(setDoc(doc(db('bad'),'memberProfiles/victim'),profile()));await assertFails(setDoc(doc(db('ownerfake'),'memberProfiles/ownerfake'),{...profile(),role:'owner'}));await assertFails(updateDoc(doc(db('a'),'memberProfiles/a'),{memberType:'influencer'}));
 const thread={members:['a','b'],senderId:'a',recipientId:'b',status:'pending',body:'hello',names:{a:'A'},createdAt:serverTimestamp()};
 await assertSucceeds(setDoc(doc(db('a'),'conversations/thread'),thread));
 const message=()=>({senderId:'a',body:'hello',createdAt:serverTimestamp()});
 await assertFails(setDoc(doc(db('a'),'conversations/thread/messages/first'),message()));
 await assertFails(updateDoc(doc(db('a'),'conversations/thread'),{status:'accepted'}));await assertSucceeds(updateDoc(doc(db('b'),'conversations/thread'),{status:'accepted'}));
 await assertSucceeds(setDoc(doc(db('a'),'conversations/thread/messages/first'),message()));await assertFails(getDoc(doc(db('bad'),'conversations/thread/messages/first')));
 await assertSucceeds(setDoc(doc(db('b'),'users/b/blocks/a'),{createdAt:serverTimestamp()}));await assertFails(setDoc(doc(db('a'),'conversations/thread/messages/blocked'),message()));
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'videos/v'),{moderationStatus:'published',ageRating:'general',authorId:'b'}));
 await assertSucceeds(setDoc(doc(db('a'),'videos/v/likes/a'),{memberId:'a',createdAt:serverTimestamp()}));await assertFails(setDoc(doc(db('a'),'videos/v/likes/a'),{memberId:'a',createdAt:serverTimestamp()}));await assertFails(setDoc(doc(db('a'),'videos/v/likes/b'),{memberId:'b',createdAt:serverTimestamp()}));
 await assertFails(setDoc(doc(db('a'),'rewards/x'),{amountCents:100000}));await assertFails(setDoc(doc(db('a'),'videos/new'),{moderationStatus:'published',ageRating:'general',title:'fake',authorId:'a',createdAt:serverTimestamp()}));
 await assertSucceeds(setDoc(doc(db('a'),'launchActivity/a'),{seconds:30,updatedAt:serverTimestamp()}));await assertFails(setDoc(doc(db('a'),'launchActivity/a'),{seconds:60,updatedAt:serverTimestamp()}));await assertFails(setDoc(doc(db('a'),'launchActivity/b'),{seconds:30,updatedAt:serverTimestamp()}));
 await assertSucceeds(setDoc(doc(db('a'),'deletionRequests/a'),{memberId:'a',email:'a@example.invalid',status:'pending',createdAt:serverTimestamp()}));await assertFails(setDoc(doc(db('a'),'deletionRequests/b'),{memberId:'b',email:'a@example.invalid',status:'pending',createdAt:serverTimestamp()}));await assertFails(getDoc(doc(db('b'),'deletionRequests/a')));
 const {verifyWorkBatch}=await import('../worker/community-storage.mjs');
 await env.withSecurityRulesDisabled(async c=>{for(let n=0;n<30;n++)await setDoc(doc(c.firestore(),'stories/batch'+n),{authorId:'a',moderationStatus:'published',ageRating:'general',title:'Work '+n});await setDoc(doc(c.firestore(),'stories/hidden'),{authorId:'a',moderationStatus:'pending',ageRating:'general'});});
 const realFetch=global.fetch;let requests=0;global.fetch=(url,options)=>{requests++;return realFetch(String(url).replace('https://firestore.googleapis.com/v1/','http://127.0.0.1:8087/v1/'),options)};
 try{const works=await verifyWorkBatch({FIREBASE_PROJECT_ID:'demo-miraa'},'',Array.from({length:30},(_,n)=>'stories/batch'+n));if(Object.keys(works).length!==30||requests!==1)throw Error('batch validation failed');requests=0;const mixed=await verifyWorkBatch({FIREBASE_PROJECT_ID:'demo-miraa'},'',['stories/batch0','stories/hidden']);if(mixed['stories/batch0']?.moderationStatus!=='published'||mixed['stories/hidden']!==null||requests>3)throw Error('batch privacy fallback failed');console.log('PASS: real Firestore REST batchGet, 30 published works in one request, private-work fallback');}finally{global.fetch=realFetch}
 console.log('PASS: Spark rules compile; self enrollment, immutable roles, accepted-only participant messages, block enforcement, unique likes, protected rewards and publication');
 }finally{await env.cleanup();}})().catch(e=>{console.error(e);process.exitCode=1;});
