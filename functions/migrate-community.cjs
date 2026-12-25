// Run locally with trusted Application Default Credentials, never from the browser.
// Dry run by default. --apply queues legacy content for review; it does not publish it.
const {initializeApp}=require('firebase-admin/app');
const {getFirestore,FieldPath}=require('firebase-admin/firestore');
initializeApp();const db=getFirestore();
(async()=>{
 let changed=0;const apply=process.argv.includes('--apply');
 for(const kind of ['stories','chapters','comments','audios','videos','listings']){
  let last;
  while(true){
   let q=db.collection(kind).orderBy(FieldPath.documentId()).limit(200);if(last)q=q.startAfter(last);
   const page=await q.get();if(page.empty)break;const batch=db.batch();let count=0;
   for(const item of page.docs)if(!item.data().moderationStatus){batch.update(item.ref,{moderationStatus:'pending'});count++;}
   if(apply&&count)await batch.commit();changed+=count;last=page.docs.at(-1);
  }
 }
 console.log(`${apply?'Queued':'Would queue'} ${changed} legacy items for manual review.`);
})().catch(e=>{console.error(e.message);process.exitCode=1;});
