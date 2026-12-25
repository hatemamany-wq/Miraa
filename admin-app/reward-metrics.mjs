// Shared policy: all payment decisions are rechecked on the server.
export const POLICY_VERSION='2026-12-25-final';
export const defaultPolicy=Object.freeze({readerHours:90,readerComments:2000,readerCycleHours:30,readerCycleComments:500,writerStories:20,writerComments:1000,storyCommenters:500,maxWriterCounters:4,influencerHours:140,influencerCycleHours:70,rewardCents:1000,minimumPayoutCents:10000});
export const words=t=>String(t||'').trim().split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;
export const millis=v=>typeof v==='number'?v:v?.toMillis?.()||((v?.seconds||0)*1000+(v?.nanoseconds||0)/1e6);
const published=x=>x.moderationStatus==='published';
export function summarizeMembers(members,stories,chapters,comments,activity,policy=defaultPolicy){
 stories=stories.filter(published);chapters=chapters.filter(published);comments=comments.filter(published);
 const storyMap=new Map(stories.map(s=>[s.id,s])),chapterMap=new Map(chapters.map(c=>[c.id,c]));
 const storyOf=c=>c.kind==='story'?c.target:c.kind==='chapter'?chapterMap.get(c.target)?.storyId:null;
 const replies=new Map(),commentMap=new Map(comments.map(c=>[c.id,c]));
 for(const c of comments){if(!c.replyTo||!String(c.body||'').trim())continue;const target=commentMap.get(c.replyTo),s=storyMap.get(storyOf(c));if(!target||!s||c.authorId!==s.authorId||storyOf(target)!==s.id||target.authorId===s.authorId)continue;const time=millis(c.reviewedAt||c.createdAt);if(!replies.has(c.replyTo)||time<replies.get(c.replyTo))replies.set(c.replyTo,time);}
 const unique=new Set(),textSeen=new Set(),events=[];
 for(const c of [...comments].sort((a,b)=>millis(a.reviewedAt||a.createdAt)-millis(b.reviewedAt||b.createdAt))){
  const storyId=storyOf(c),s=storyMap.get(storyId);if(c.replyTo||!s||!c.authorId||c.authorId===s.authorId||words(c.body)<15)continue;
  const key=JSON.stringify([c.authorId,storyId]),textKey=JSON.stringify([c.authorId,String(c.body).trim().replace(/\s+/gu,' ')]);
  if(unique.has(key)||textSeen.has(textKey))continue;unique.add(key);textSeen.add(textKey);
  events.push({...c,createdAt:c.reviewedAt||c.createdAt,storyId,writerId:s.authorId,replyAt:replies.get(c.id)||0});
 }
 return members.map(m=>{
  const own=stories.filter(s=>s.authorId===m.uid),a=activity.find(a=>a.id===m.uid)||{},incoming=events.filter(e=>e.writerId===m.uid),outgoing=events.filter(e=>e.authorId===m.uid);
  const writerComments=new Set(incoming.map(e=>e.authorId)).size,writerReplies=new Set(incoming.filter(e=>e.replyAt).map(e=>e.authorId)).size,seconds=a.seconds||0,watchSeconds=a.watchSeconds||0;
  const readerProgress=Math.min(seconds/(policy.readerHours*3600),outgoing.length/policy.readerComments,1),writerProgress=Math.min(own.length/policy.writerStories,writerComments/policy.writerComments,writerReplies/policy.writerComments,1),influencerProgress=Math.min(watchSeconds/(policy.influencerHours*3600),1);
  return {...m,seconds,watchSeconds,readerComments:outgoing.length,writerComments,writerReplies,storyCount:own.length,days:new Set(own.map(s=>new Date(millis(s.createdAt)).toISOString().slice(0,10))).size,readerProgress,writerProgress,influencerProgress,qualificationEvents:events,
   works:own.map(s=>({id:s.id,title:s.title,commenters:incoming.filter(e=>e.storyId===s.id).length,replies:incoming.filter(e=>e.storyId===s.id&&e.replyAt).length})),
   needsReview:({reader:readerProgress,writer:writerProgress,influencer:influencerProgress}[m.memberType]||0)>=1};
 });
}
export function qualificationReady(member,policy=defaultPolicy){return ({reader:member.seconds>=policy.readerHours*3600&&member.readerComments>=policy.readerComments,writer:member.storyCount>=policy.writerStories&&member.writerComments>=policy.writerComments&&member.writerReplies>=policy.writerComments,influencer:member.watchSeconds>=policy.influencerHours*3600})[member.memberType]===true;}
export function rewardCounters(member,stories,activity,rewards,policy=defaultPolicy){
 const q=activity?.qualification?.version===POLICY_VERSION&&activity.qualification.kind===member.memberType?activity.qualification:null;
 const writerQualifiedAt=q?.kind==='writer'?q.qualifiedAt:0,readerQualifiedAt=q?.kind==='reader'?q.qualifiedAt:0,influencerQualifiedAt=q?.kind==='influencer'?q.qualifiedAt:0;
 const claimed=new Set(rewards.filter(r=>r.memberId===member.uid).map(r=>`${r.kind}|${r.cycle}`));
 const own=stories.filter(s=>published(s)&&s.authorId===member.uid).sort((a,b)=>millis(a.reviewedAt||a.createdAt)-millis(b.reviewedAt||b.createdAt)||String(a.id).localeCompare(String(b.id)));
 const eligible=writerQualifiedAt?own.filter(s=>millis(s.reviewedAt||s.createdAt)>writerQualifiedAt&&!claimed.has(`writer|story-${s.id}`)):[];
 const writerSlots=eligible.slice(0,policy.maxWriterCounters).map(s=>{const events=(member.qualificationEvents||[]).filter(e=>e.storyId===s.id&&millis(e.createdAt)>writerQualifiedAt);return {storyId:s.id,title:s.title,kind:'writer',cycle:`story-${s.id}`,count:events.length,replies:events.filter(e=>e.replyAt).length,target:policy.storyCommenters};});
 const after=readerQualifiedAt?(member.qualificationEvents||[]).filter(e=>e.authorId===member.uid&&millis(e.createdAt)>readerQualifiedAt).length:0,readerSeconds=readerQualifiedAt?Math.max(0,(activity?.seconds||0)-(q.activityBaseline||0)):0;
 const readerCompleted=Math.min(Math.floor(after/policy.readerCycleComments),Math.floor(readerSeconds/(policy.readerCycleHours*3600))),readerCandidates=[];
 for(let i=1;i<=readerCompleted;i++)if(!claimed.has(`reader|cycle-${i}`))readerCandidates.push({kind:'reader',cycle:`cycle-${i}`,count:policy.readerCycleComments,target:policy.readerCycleComments});
 const watchAfter=influencerQualifiedAt?Math.max(0,(activity?.watchSeconds||0)-(q.watchBaseline||0)):0,influencerCompleted=Math.floor(watchAfter/(policy.influencerCycleHours*3600)),influencerCandidates=[];
 for(let i=1;i<=influencerCompleted;i++)if(!claimed.has(`influencer|cycle-${i}`))influencerCandidates.push({kind:'influencer',cycle:`cycle-${i}`,count:policy.influencerCycleHours,target:policy.influencerCycleHours});
 const readerClaimed=Math.max(0,...rewards.filter(r=>r.memberId===member.uid&&r.kind==='reader'&&/^cycle-\d+$/.test(r.cycle)).map(r=>Number(r.cycle.slice(6))));
 return {writerQualifiedAt,readerQualifiedAt,influencerQualifiedAt,writerSlots,writerWaiting:Math.max(0,eligible.length-policy.maxWriterCounters),readerAfter:after,readerSeconds,readerNext:Math.max(0,after-readerClaimed*policy.readerCycleComments),readerHoursNext:Math.max(0,readerSeconds/3600-readerClaimed*policy.readerCycleHours),watchAfter,
  candidates:[...writerSlots.filter(w=>w.count>=w.target&&w.replies>=w.target),...readerCandidates,...influencerCandidates].filter(c=>c.kind===member.memberType)};
}
