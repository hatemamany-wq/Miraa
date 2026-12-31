import {installIncomingShare,incomingPlayer} from './incoming-share.js?v=publish1';
import {openVideoShare,linkedVideo} from './video-share.js?v=brand2';
import {setAdPlacement} from './ad-policy.js?v=ads1';
import {mountVideoFeed} from './video-feed.js?v=external1';
import {publicationFields} from './publication-policy.js';
import {communityRequest,communityState} from './community-gateway.js';
import {startLaunchActivity} from './launch-activity.js';
import {launchCall} from './launch-community.js';
import {shuffledFeed,bunnyEmbed} from './feed-order.js';
import {uploadBunny} from './media-gateway.js';
import {liveChessHTML,refreshLiveClocks} from './live-chess-ui.js';
import {dailyGamesHTML,dayInTripoli} from './daily-games-ui.js';
import {chessHTML,chessAction} from './chess-ui.js?v=turn2';
import {competitionHTML} from './competitions-ui.js';
import {ageLabel,ageSelector} from './age-policy.js';
import {TERMS_VERSION,communityRules,enrollmentForm} from './community-ui.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js';
import {summarizeMembers,defaultPolicy,rewardCounters} from './reward-metrics.mjs';
import {startReadingTracker,startVideoTracker} from './reading-tracker.js';
import {openStoryShare,linkedStory} from './story-share.js?v=share2';
import {mediaType,validateFileSize,validateVideoDuration,readVideoDuration} from './media-utils.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,EmailAuthProvider,reauthenticateWithCredential,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,updateProfile} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,collection,writeBatch,addDoc,query,orderBy,onSnapshot,doc,updateDoc,serverTimestamp,getDoc,setDoc,deleteDoc,where,limit} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {getStorage,ref,uploadBytesResumable,getDownloadURL} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';
let incomingVideoFile=null,incomingVideoAccepted=null,incomingVideoTitle='';
const config=window.MIRAA_FIREBASE_CONFIG;let auth=null,fire=null,storage=null,user=null;const cloud=!!config?.apiKey;
if(cloud){const app=initializeApp(config);auth=getAuth(app);fire=getFirestore(app);storage=getStorage(app)}
const $=s=>document.querySelector(s),logo='assets/miraa-logo.jpg',safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),date=x=>x?.toDate?.().toLocaleDateString('ar')||'الآن';const tabs=[['videos','▶','الفيديوهات'],['audio','🎙','الصوتيات'],['home','⌂','القصص'],['competitions','🏆','المسابقات'],['extras','✦','المزيد'],['account','👤','حسابي']];let section='videos',page='',arg=null,history=[],storyTab='short',data={stories:[],chapters:[],comments:[],audios:[],videos:[],listings:[]},recording=null,recorded=null,recordChunks=[],unsubs=[];const $app=$('#app');
let launchSeconds=0,launchActivityUnsub=null;
let tournaments=[],liveGames=[],liveSelectedId='',liveSquare=null,liveBusy=false;
let dailyLeaders=[],dailyBoard=null,dailyDay='',dailyUnsub=null,dailyBusy=false,messagePreferences={receive:true},preferencesUnsub=null,replyTo=null,audioFilter='story';
const videoOrder=new Map();
let conversations=[],privateMessages=[],conversationsUnsub=null,messagesUnsub=null,selectedConversation=null;
let seasons=[],competitionEntries=[],competitionHonours=[],competitionOwner=false,communityError='',communityLoading=false,communityLoadedAt=0;
let siteSettings={theme:'default',announcement:'أهلًا بك في مرآة — اقرأ واحكي وشارك إبداعك'},audioCategory='story';
let pendingAction=false,storiesLoaded=false,myActivity=[],myRewards=[],activityUnsub=null,rewardsUnsub=null;
let memberProfile=null,profileReady=false,profileUnsub=null,blocksUnsub=null,mineUnsubs=[],blockedUsers=new Set(),publicData={},mineData={};
const editPages=new Set(['compose','addChapter','uploadAudio','uploadVideo','offer','comments']);
function refreshAdPlacement(){setAdPlacement({section,page,id:arg,eligible:!!(user&&profileReady&&memberProfile?.status==='active'&&memberProfile?.age16Confirmed===true&&memberProfile?.termsVersion===TERMS_VERSION),visible:!editPages.has(page)});}
function autoRender(){refreshAdPlacement();
  // Keep actual DOM nodes: a file input cannot be restored after innerHTML replacement.
  if(page==='comments'){refreshComments();return;}
  if(pendingAction||recording?.state==='recording'||editPages.has(page))return;
  if(section==='account'&&[...$app.querySelectorAll('input,textarea')].some(i=>i.value))return;
  if(['stories','home'].includes(section)&&document.activeElement?.id==='storySearch')return;
  if(['write','competitions','games','messages','account'].includes(section)&&[...$app.querySelectorAll('input,textarea,select')].some(i=>i===document.activeElement||i.value))return;
  if([...$app.querySelectorAll('audio')].some(a=>!a.paused))return;
  if(section==='videos'&&($app.querySelector('iframe.bunny-player')||[...$app.querySelectorAll('video')].some(v=>!v.paused)))return;
  if(section==='games'&&(dailyBusy||liveBusy))return;
  render();
}
const feedSeed=crypto.randomUUID();
function sortedStories(){return shuffledFeed(data.stories.filter(s=>s.type===storyTab),feedSeed);}
const say=s=>alert(s),need=()=>{if(!cloud){say('يلزم إعداد Firebase أولًا حتى يعمل النشر المشترك.');return false}if(!user){say('سجّل حسابًا أولًا.');go('account');return false}if(!profileReady||memberProfile?.status!=='active'||memberProfile?.termsVersion!==TERMS_VERSION){say('أكمل اختيار نوع الحساب والموافقة على قواعد المجتمع أولًا');section='account';page='';render();return false}return true};
function go(s,p='',a=null){if(pendingAction)return say('انتظر حتى تكتمل العملية');if(recording?.state==='recording')return say('أوقف التسجيل قبل الخروج');if(p)history.push([section,page,arg]);document.querySelectorAll('video').forEach(v=>v.pause());if(p!=='comments')replyTo=null;section=s==='messages'?'account':['write','stories'].includes(s)?'home':['market','chat','generate'].includes(s)?'extras':s;page=p;arg=a;render();if(['games','competitions'].includes(section))refreshCommunity();scrollTo(0,0)}function back(){if(pendingAction)return say('انتظر حتى تكتمل العملية');if(recording?.state==='recording')return say('أوقف التسجيل قبل الخروج');let x=history.pop();if(x)[section,page,arg]=x;else{page='';if(section==='games')section='extras';}render();scrollTo(0,0)}$('#back').onclick=back;
let sx=0,sy=0;document.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});document.addEventListener('touchend',e=>{if(page||section==='videos')return;let dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)<100||Math.abs(dx)<Math.abs(dy)*1.4)return;let i=tabs.findIndex(t=>t[0]===section);go(tabs[Math.max(0,Math.min(tabs.length-1,i+(dx>0?-1:1)))][0])},{passive:true});
const btn=(label,fn,alt=false)=>`<button class="btn ${alt?'alt':''}" data-action="${fn}">${label}</button>`;
const notice=txt=>`<div class="notice">${txt}</div>`,empty=txt=>`<div class="card muted">${txt}</div>`,ad=()=>'<div class="ad">مساحة إعلان — غير مفعلة في الاختبار</div>';
let stopVideoFeed=()=>{};
function render(){stopVideoFeed(); if(user&&profileReady&&(memberProfile?.status!=='active'||memberProfile?.termsVersion!==TERMS_VERSION)){section='account';page='';} $('#back').classList.toggle('hidden',!page&&section!=='games');$('#tabs').innerHTML=tabs.map(([id,ic,t])=>`<button class="tab ${id==='home'?'stories-tab':''} ${(id===section||(id==='home'&&section==='stories')||(id==='extras'&&section==='games'))?'on':''}" data-go="${id}"><span>${ic}</span>${t}</button>`).join('');$app.innerHTML=page?detail():({home,stories,write,messages,competitions,audio,videos,chat,generate,games,market,extras,account}[section]||home)();restoreWritingDraft();restoreIncomingVideo();stopVideoFeed=mountVideoFeed($app);refreshAdPlacement(); }
function storyCard(s){return `<div class="card item" style="display:flex;direction:rtl;align-items:center;gap:12px"><img class="cover" src="${safe(s.cover||logo)}"><div class="grow"><b>${safe(s.title)}</b><span class="badge">${ageLabel(s.ageRating||s.proposedAgeRating)}</span><div class="muted">${safe(s.author||'كاتب مرآة')} ${s.moderationStatus==='pending'?'<span class="badge">قيد المراجعة — يظهر لك فقط</span>':''} · ${date(s.createdAt)}</div><p class="mini">${safe((s.body||'').slice(0,100))}</p><div class="actions">${btn('افتح العمل',`read:${s.id}`,true)}${s.moderationStatus==='published'?btn('مشاركة',`share:${s.id}`,true):''}${memberTools('stories',s)}</div></div><img src="${logo}" alt="مرآة" style="width:40px;height:40px;object-fit:contain"></div>`}
const workTypes=[['short','قصص قصيرة'],['novel','روايات طويلة ومتسلسلة'],['children','قصص الأطفال']];
const typeLabel=()=>workTypes.find(([id])=>id===storyTab)?.[1]||'قصص قصيرة';
function workSelector(){return `<div class="split reading-types" aria-label="أقسام القراءة">${workTypes.map(([id,title])=>`<button class="${storyTab===id?'active':''}" data-action="tab:${id}">${title}</button>`).join('')}</div>`;}
function home(){return `<div class="news news-ticker" role="region" aria-label="أخبار مرآة"><div class="news-ticker-track"><span>${safe(siteSettings.announcement||'أهلًا بك في مرآة — اقرأ واحكي وشارك إبداعك')}</span></div></div><div class="row home-heading"><h2>مكتبة مرآة</h2>${btn('المسابقات وقوائم الشرف','openCompetitions',true)}</div>${stories()}`;}
function stories(){const list=sortedStories();return `${workSelector()}<div class="row"><h3>${typeLabel()}</h3></div><button class="btn write-in-section" data-action="compose">＋ ${storyTab==='novel'?'اكتب روايتك':storyTab==='children'?'اكتب قصتك للأطفال':'اكتب قصتك'}</button><p class="muted">اكتشف أعمالًا بترتيب عشوائي، دون ترتيب حسب الكاتب أو تاريخ النشر.</p><div id="storyResults">${list.map((s,i)=>storyCard(s)+(i%4===3?ad():'')).join('')||empty('لا توجد أعمال منشورة في هذا القسم بعد.')}</div>`;}
const moreSections={games:['🎮','الألعاب','ملك اليوم ولعبة الذاكرة والشطرنج'],generate:['✨','التوليد','توليد الفيديو بالذكاء الاصطناعي'],chat:['💬','الشات الجماعي','لقاءات مجتمع مرآة'],market:['🛒','السوق','بيع وترخيص حقوق الأعمال']};
function extras(){return `<h2>المزيد</h2><div class="more-grid">${Object.entries(moreSections).map(([id,[icon,title,description]])=>`<button class="card more-tile" data-action="more:${id}"><span class="more-icon" aria-hidden="true">${icon}</span><h3>${title}</h3><p>${description}</p><span class="muted">${id==='games'?'افتح الألعاب':'مغلق مؤقتًا'}</span></button>`).join('')}</div>`;}

function write(){return `<h2>الكتابة</h2>${notice('اختر نوع العمل. للرواية غلاف واحد وفصول مرتبة داخلها، وتُحفظ مسودة النص على هذا الجهاز أثناء الكتابة.')}<div class="section-grid">${workTypes.map(([id,title])=>`<div class="card"><h3>${title}</h3><p>${id==='novel'?'أنشئ الرواية بفصلها الأول، ثم أضف بقية الفصول من صفحة الرواية.':id==='children'?'قصص مناسبة للأطفال، ينشرها الأعضاء البالغون.':'انشر قصتك مع غلاف واسمك.'}</p>${btn('ابدأ الكتابة',`writeType:${id}`)}</div>`).join('')}</div>`;}
function games(){return (communityError?notice(safe(communityError)):!communityLoadedAt?notice('جارٍ الاتصال بمنصة اليوم…'):'')+dailyGamesHTML({leaders:dailyLeaders,board:dailyBoard,safe,btn,logo,loggedIn:!!user})+chessHTML()+liveChessHTML({tournaments,games:liveGames,selectedId:liveSelectedId,square:liveSquare,user,safe,btn});}
async function dailyStart(){if(!need()||dailyBusy)return;dailyBusy=true;try{dailyBoard=await communityCall('startDailyGame',{});}catch(e){say(e.message);}finally{dailyBusy=false;}if(section==='games')render();}
function subscribeDaily(){const day=dayInTripoli();if(day===dailyDay)return;dailyDay=day;dailyBoard=null;dailyLeaders=[];if(section==='games')autoRender();}
async function refreshCommunity(){
 if(communityLoading||document.hidden||!['games','competitions'].includes(section))return;
 communityLoading=true;
 try{const actorAtStart=user?.uid;const next=await communityState();if(next.day!==dailyDay){dailyDay=next.day;dailyBoard=null;}dailyLeaders=next.leaders||[];tournaments=next.tournaments||[];liveGames=next.games||[];seasons=next.seasons||[];competitionEntries=next.entries||[];competitionHonours=next.honours||[];
  if(user&&section==='competitions'){const privateState=await communityRequest('privateCompetitionState',{},user);if(user?.uid===actorAtStart){competitionEntries=privateState.entries||competitionEntries;competitionOwner=privateState.owner===true;}}
  communityLoadedAt=Date.now();communityError='';autoRender();
 }catch{communityError='الاتصال بخادم المسابقات والألعاب غير متاح الآن؛ لا تُسجّل نتائج محلية بدلًا من النتائج المعتمدة.';autoRender();}finally{communityLoading=false;}
}
subscribeDaily();setInterval(()=>{subscribeDaily();if(Date.now()-communityLoadedAt>=(section==='games'?5000:30000))refreshCommunity();},1000);setInterval(refreshLiveClocks,1000);
document.addEventListener('click',e=>{const target=e.target.closest('[data-chess],[data-chess-square]');if(target)chessAction(target.dataset.chess||target.dataset.chessSquare,()=>{if(section==='games'&&!page)render();});});
function messages(){
 if(!user)return `<h2>الرسائل</h2>${notice('سجّل الدخول لعرض رسائلك وطلبات المراسلة.')}${btn('تسجيل الدخول','openAccount')}`;
 const c=conversations.find(c=>c.id===selectedConversation);
 return `<h2>الرسائل الخاصة</h2>${notice('تصل المراسلة الأولى كطلب؛ لا يمكن استمرار الرسائل إلا بعد قبول المستلم. لا تشارك بياناتك المالية أو كلمات المرور.')}<div class="card"><label for="messageRecipient">معرّف العضو</label><input class="field" id="messageRecipient" placeholder="الصق كود العضو هنا أو استخدم زر مراسلة بجوار عمله"><textarea class="field" id="messageRequest" maxlength="1500" placeholder="اكتب رسالتك"></textarea>${btn('إرسال طلب مراسلة','requestConversation')}</div><div class="section-grid">${conversations.map(t=>{const other=t.members.find(x=>x!==user.uid);return `<div class="card"><b>${safe(t.names?.[other]||'عضو مرآة')}</b><p class="mini">${safe(other)}</p><p>${safe(t.body||'')}</p><span class="badge">${({pending:'طلب مراسلة',accepted:'مقبولة',declined:'مرفوضة'})[t.status]||''}</span><p>${btn('افتح المحادثة',`conversation:${t.id}`,true)}${t.status==='pending'&&t.recipientId===user.uid?btn('قبول',`conversationAccept:${t.id}`,true)+btn('رفض',`conversationDecline:${t.id}`,true):''}</p></div>`;}).join('')||empty('لا توجد رسائل أو طلبات بعد.')}</div>${c?`<section class="card"><h3>المحادثة</h3>${btn('إبلاغ عن المحادثة',`reportConversation:${c.id}`,true)}${btn('حظر العضو عندي',`block:${c.members.find(x=>x!==user.uid)}`,true)}<div id="privateMessageList">${privateMessageList()}</div>${c.status==='accepted'?'<textarea id="privateMessage" class="field" maxlength="3000" placeholder="رسالتك"></textarea>'+btn('إرسال','sendPrivateMessage'):notice(c.status==='pending'?'بانتظار قبول الطلب.':'تم رفض طلب المراسلة.')}</section>`:''}`;
}
function privateMessageList(){return privateMessages.map(m=>`<div class="notice"><b>${m.senderId===user?.uid?'أنت':'العضو'}</b><p style="white-space:pre-wrap">${safe(m.body)}</p></div>`).join('')||'<p class="muted">جارٍ تحميل الرسائل…</p>';}
function selectConversation(id){messagesUnsub?.();privateMessages=[];selectedConversation=id;messagesUnsub=onSnapshot(query(collection(fire,'conversations',id,'messages'),orderBy('createdAt','asc')),snap=>{privateMessages=snap.docs.map(d=>({id:d.id,...d.data()}));if(section==='account'){const list=$('#privateMessageList');if(list)list.innerHTML=privateMessageList();else autoRender();}},e=>say('تعذر تحميل المحادثة: '+e.message));render();}
async function requestConversation(){if(!need())return;const result=await communityCall('requestConversation',{to:val('messageRecipient'),body:val('messageRequest'),operationId:crypto.randomUUID()});$('#messageRequest').value='';say('تم إرسال طلب المراسلة');return result;}
async function sendPrivateMessage(){if(!need()||!selectedConversation)return;const input=$('#privateMessage'),body=input?.value?.trim();if(!body)return;await communityCall('sendPrivateMessage',{conversationId:selectedConversation,body,operationId:crypto.randomUUID()});input.value='';}
function competitions(){return (communityError?notice(safe(communityError)):'')+(competitionOwner?`<section class="card"><h3>اختيار المشاركات للمنافسة — للمالك</h3><p>حتى مائة عمل لكل فئة، قبل التصويت الأول.</p>${competitionEntries.map(e=>`<p>${safe(e.author)} — ${safe(e.title)} ${btn(e.approved?'إلغاء التأهيل':'تأهيل ضمن المائة',`reviewEntry:${e.id}:${!e.approved}`,true)}</p>`).join('')||'<p>لا توجد مشاركات تنتظر المراجعة.</p>'}</section>`:'')+liveChessHTML({tournaments,games:liveGames,selectedId:liveSelectedId,square:liveSquare,user,safe,btn})+competitionHTML({seasons,entries:competitionEntries,honours:competitionHonours,stories:data.stories,audios:data.audios,safe,btn,user});}
function chat(){return `<h2>الشات الصوتي الجماعي</h2>${notice('مغلق مؤقتًا خلال مرحلة الإطلاق.')}<div class="card"><h3>لقاءات مجتمع مرآة</h3><p>مجموعات صغيرة حتى ١٥ عضوًا بعد فتح القسم من الإدارة واستكمال أدوات الإشراف.</p><button class="btn" disabled>الشات الصوتي — مغلق مؤقتًا</button></div>`;}
const audioTypes=[['story','القصص الصوتية'],['poetry','الشعر'],['singing','الغناء']];
function audio(){const list=data.audios.filter(a=>(a.category||'story')===audioFilter);return `<h2>مكتبة الصوتيات</h2><section class="card"><h3>سجّل بصوتك أو ارفع تسجيلًا</h3><div class="actions">${[['story','سجّل قصة بصوتك'],['poetry','سجّل شعرًا بصوتك'],['singing','سجّل غناءً بصوتك']].map(([id,t])=>btn(t,`audioType:${id}`,true)).join('')}</div></section><div class="split reading-types">${audioTypes.map(([id,t])=>`<button data-action="audioFilter:${id}" class="${audioFilter===id?'active':''}">${t}</button>`).join('')}</div>${list.map(a=>`<div class="card" id="audio-${safe(a.id)}"><b>${safe(a.title)}</b> <span class="badge">${audioTypes.find(([id])=>id===(a.category||'story'))?.[1]||'قصة صوتية'}</span><p class="muted">${safe(a.author)}</p><audio class="audio" controls preload="none" src="${safe(a.url)}"></audio>${btn('التعليقات',`comments:audio:${a.id}`,true)}${memberTools('audios',a)}</div>`).join('')||empty('لا توجد تسجيلات منشورة بهذا النوع بعد.')}`;}
function videoCardHTML(v){const external=bunnyEmbed(v.url)?null:incomingPlayer(v.url);return `<article class="video-card">${external?.type==='iframe'?`<iframe class="external-player" data-source-url="${safe(v.url)}" data-feed-src="${safe(external.src)}" title="${safe(v.title)}" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>`:bunnyEmbed(v.url)?`<iframe class="bunny-player" data-feed-src="${safe(bunnyEmbed(v.url))}" title="${safe(v.title)}" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`:`<video data-video-id="${safe(v.id)}" controls playsinline preload="metadata" data-feed-src="${safe(v.url)}"></video>`}<div class="video-brand"><img src="${logo}" alt="مرآة"><span>${external?'شاركه ':''}${safe(v.author)}</span></div><div class="video-tools"><button data-action="likeVideo:${safe(v.id)}" aria-label="إعجاب">♡<small>إعجاب</small></button><button data-action="comments:video:${safe(v.id)}" aria-label="التعليقات"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4h16v12H10l-6 4V4Z"/></svg><small>${data.comments.filter(c=>c.kind==='video'&&c.target===v.id&&!c.replyTo).length}</small></button><button data-action="shareVideo:${safe(v.id)}" aria-label="المشاركة">↗<small>مشاركة</small></button><button data-action="report:videos:${safe(v.id)}" aria-label="إبلاغ">⋯</button></div><h3 class="video-title">${safe(v.title)}${external?`<small style="display:block;font-size:12px;margin-top:8px">المصدر: <a href="${safe(v.url)}" target="_blank" rel="noopener noreferrer">${safe(external.provider)}</a></small>`:''}</h3></article>`;}
async function publishIncomingVideo({url,title,operationId}){
 if(!mediaNeed())return {needsAccount:true};
 const player=incomingPlayer(url);if(!player||String(url).length>4000)throw Error('رابط الفيديو غير مدعوم');
 if(!/^[a-f0-9-]{36}$/i.test(operationId||''))throw Error('أعد فتح مشاركة الفيديو');
 const actor=user,ref=doc(fire,'videos',operationId);
 const item={...publicationFields('videos'),proposedAgeRating:'general',title:String(title||'فيديو من '+player.provider).slice(0,160),url,author:actor.displayName||'عضو مرآة',authorId:actor.uid,createdAt:serverTimestamp()};
 try{await setDoc(ref,item);}catch(error){
  // Missing documents cannot be read under the existing rules. Create first;
  // on a retry, updates are denied and only the identical published post counts.
  let previous;try{previous=await getDoc(ref);}catch{throw error;}
  if(!previous.exists())throw error;
  const old=previous.data();if(old.moderationStatus!=='published'||old.authorId!==actor.uid||old.url!==url)throw error;
 }
 if(!data.videos.some(v=>v.id===operationId))data.videos.unshift({id:operationId,...item});
 section='videos';page='';arg=null;location.hash='video='+encodeURIComponent(operationId);render();
 return {published:true,id:operationId};
}
function videos(){const ordered=shuffledFeed(data.videos.filter(v=>v.moderationStatus==='published'),feedSeed),target=linkedVideo();const list=target?[...ordered.filter(v=>v.id===target),...ordered.filter(v=>v.id!==target)]:ordered;return `<div class="row"><h2>الفيديوهات</h2>${btn('＋ انشر فيديو','uploadVideo')}${btn('استقبال رابط','receiveVideoLink',true)}</div><div class="video-feed">${list.map(videoCardHTML).join('')||empty('لا توجد فيديوهات منشورة بعد.')}</div>`;}
function generate(){return `<h2>توليد الفيديو بالذكاء الاصطناعي</h2>${notice('القسم موجود ضمن مرآة، لكن المحرك غير مفعّل حاليًا، ولا يتم تحصيل أي رسوم.') }<div class="card"><textarea class="field" disabled placeholder="اكتب المشهد الذي تتخيله..."></textarea><button class="btn" disabled>توليد الفيديو — مغلق مؤقتًا</button><p class="muted">عند التفعيل سيكون بإمكانك معاينة الفيديو ثم اختيار صوتك أو موسيقى مرخّصة أو الصمت قبل النشر.</p></div>`}
function market(){return `<div class="row"><h2>سوق القصص</h2>${btn('＋ أضف عرضًا','offer')}</div>${notice('العروض هنا للتواصل الاستكشافي فقط؛ لا مدفوعات ولا عقود إلكترونية ولا نقل حقوق داخل النسخة التجريبية.')}${data.listings.map(l=>`<div class="card"><b>${safe(l.title)}</b><p>${safe(l.description)}</p><p class="muted">الحق المعروض: ${safe(l.right)} · ${safe(l.author)}</p>${btn('عرض التفاصيل',`listing:${l.id}`,true)}${memberTools('listings',l)}</div>`).join('')||empty('لا توجد عروض بعد.')}`}
function memberTools(kind,item){return user&&item.authorId!==user.uid?`${btn('مراسلة',`messageAuthor:${item.authorId}`,true)}${btn('إبلاغ',`report:${kind}:${item.id}`,true)}${btn('حظر العضو عندي',`block:${item.authorId}`,true)}`:'';}
function rawContent(name){return [...new Map([...(publicData[name]||[]),...(mineData[name]||[])].map(x=>[x.id,x])).values()];}
function myCounterHTML(){const ownStories=rawContent('stories').filter(x=>x.authorId===user.uid&&x.moderationStatus==='published').length,ownComments=rawContent('comments').filter(x=>x.authorId===user.uid&&x.moderationStatus==='published').length;return `<h3>عدادات نشاطي</h3><p>نشاط مبدئي: ${(launchSeconds/3600).toFixed(2)} ساعة</p><p>${ownStories} أعمال مكتوبة منشورة · ${ownComments} تعليقات منشورة</p><p class="muted">الأعداد تخص السجلات المحملة في هذه الجلسة. ساعات النشاط ونتائج اللعب ليست قياسًا موثّقًا للاستحقاق المالي.</p>${notice('المكافآت متوقفة مؤقتًا، ولا يُحتسب النشاط خلال التوقف لاستحقاق مالي. أي حقوق سابقة محفوظة دون تعديل.')}`;}
async function refreshCounters(){if(!need())return;render();}
async function saveProfilePhoto(){if(!need())return;const f=$('#profilePhoto')?.files[0];if(!f?.type.startsWith('image/'))return say('اختر صورة شخصية');await updateProfile(user,{photoURL:await uploadFile(f,'covers')});say('تم حفظ الصورة، وتظهر في منصة اليوم مع اللعب التالي');render();}
async function toggleMessages(){if(!need())return;await communityCall('setMessagePreferences',{receive:!messagePreferences.receive});}
function account(){
 if(!user)return `<h2>حسابي</h2><div class="card"><input class="field" id="email" type="email" autocomplete="email" placeholder="البريد الإلكتروني"><input class="field" id="password" type="password" autocomplete="current-password" placeholder="كلمة المرور"><input class="field" id="displayName" maxlength="50" placeholder="اسمك المستعار للتسجيل الجديد">${enrollmentForm(null)}<div class="actions">${btn('إنشاء حساب','registerEmail')}${btn('دخول لحساب موجود','loginEmail',true)}</div></div>`;
 const identity=`<div class="card"><b>${safe(user.displayName||'عضو مرآة')}</b><label for="myMessageCode">كود المراسلة الخاص بك</label><input id="myMessageCode" class="field" dir="ltr" readonly value="${safe(user.uid)}" aria-label="كود المراسلة الخاص بك">${btn("نسخ معرّفي","copyMyMessageCode",true)}<p class="mini">انسخ الكود وأرسله لمن تريد مراسلته داخل مرآة.</p><p>${safe(user.email||'')}</p>${btn('تسجيل خروج','logout',true)} ${btn('طلب حذف حسابي وبياناتي','deleteAccount',true)}</div>`;
 if(!profileReady)return identity+notice('جارٍ التحقق من العضوية…');
 if(memberProfile?.status==='suspended')return identity+notice('حسابك موقوف مؤقتًا حتى '+new Date(memberProfile.suspendedUntil).toLocaleString('ar')+' — '+safe(memberProfile.suspensionReason||'راجع الإدارة')+'. أعمالك وعداداتك محفوظة.');
 if(memberProfile?.status==='banned')return identity+notice('الحساب محظور نهائيًا بعد مراجعة الإدارة. السبب: '+safe(memberProfile.banReason||'مخالفة قواعد المجتمع'));
 if(memberProfile?.status!=='active'||memberProfile?.termsVersion!==TERMS_VERSION)return identity+`<div class="card"><h3>أكمل تفعيل عضويتك</h3>${enrollmentForm(memberProfile)}${btn('حفظ النوع والموافقة','enroll')}</div>`;
 return `<h2>حسابي</h2>${identity}${window.MIRAA_HAS_INCOMING?btn('متابعة الفيديو المستلَم','receiveVideoLink'):''}<div class="card"><h3>إعدادات حسابك</h3><img src="${safe(user.photoURL||logo)}" alt="صورتك الشخصية" style="width:70px;height:70px;border-radius:50%;object-fit:cover"><label for="profilePhoto">تغيير الصورة الشخصية</label><input class="field" id="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp">${btn('حفظ الصورة','saveProfilePhoto',true)}<p>استقبال الرسائل: ${messagePreferences.receive?'مفتوح':'مغلق'}</p>${btn(messagePreferences.receive?'إغلاق المراسلة':'السماح بمراسلتي','toggleMessages',true)}</div><div class="card">${myCounterHTML()}</div><section id="accountMessages">${messages()}</section><div class="card"><h3>الأعضاء المحظورون عندك</h3>${[...blockedUsers].map(id=>`<p>${safe(id)} ${btn('إلغاء الحظر',`unblock:${id}`,true)}</p>`).join('')||'<p>لا يوجد.</p>'}</div>${communityRules()}`;
}

async function communityCall(name,payload){if(['startDailyGame','flipDailyCard','enterChessTournament','checkInChessGame','moveChessPiece','resignChessGame','enterCompetition','voteCompetition','reviewCompetitionEntry','reportConversation'].includes(name)){const result=await communityRequest(name,payload,user);if(!name.includes('Daily'))refreshCommunity();return result;}return launchCall(fire,user,name,payload);}
async function enroll(){if(!user)return;const memberType=val('memberType');if(!$('#age16Confirmed')?.checked)return say('العضوية متاحة لمن بلغ ١٦ سنة فأكثر، وأكد ذلك');if(!$('#agreeRules')?.checked||!['reader','writer','influencer'].includes(memberType))return say('اختر النوع ووافق على القواعد');await communityCall('completeEnrollment',{memberType,accepted:true,age16Confirmed:$('#age16Confirmed')?.checked===true,termsVersion:TERMS_VERSION});say('تم حفظ نوع الحساب والموافقة على قواعد المجتمع');}
function mediaNeed(){if(!need())return false;if(!['writer','influencer'].includes(memberProfile?.memberType)){say('نشر الصوتيات والفيديوهات لحساب الكاتب أو المؤثر');return false;}return true;}
function writerNeed(){if(!need())return false;if(memberProfile?.memberType!=='writer'){say('النشر مخصص لحساب الكاتب؛ حسابك قارئ');return false;}return true;}
function rebuildData(){for(const name of Object.keys(data)){const map=new Map([...(publicData[name]||[]),...(mineData[name]||[])].map(x=>[x.id,x]));data[name]=[...map.values()].filter(x=>x.moderationStatus!=='hidden'&&(x.authorId===user?.uid||x.ageRating==='general')&&!blockedUsers.has(x.authorId)).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));}autoRender();}

function commentList(){
 const [kind,target]=arg.split(':'),owner=kind==='story'?data.stories.find(s=>s.id===target)?.authorId:kind==='chapter'?data.chapters.find(s=>s.id===target)?.authorId:null;
 const list=data.comments.filter(c=>c.kind===kind&&c.target===target),top=list.filter(c=>!c.replyTo);
 return top.map(c=>`<div class="card"><b>${safe(c.author)}</b><span class="badge">${c.moderationStatus==='pending'?'قيد المراجعة':'عضو'}</span><p>${safe(c.body)}</p><div class="actions">${owner===user?.uid&&c.authorId!==user.uid?btn('رد على القارئ',`reply:${c.id}`,true):''}${memberTools('comments',c)}</div>${list.filter(r=>r.replyTo===c.id).map(r=>`<div class="notice"><b>${safe(r.author)} — رد الكاتب</b><p>${safe(r.body)}</p>${r.moderationStatus==='pending'?'<span class="muted">قيد المراجعة</span>':''}</div>`).join('')}</div>`).join('')||empty('كن أول من يعلّق');
}
function refreshComments(){const node=$('#commentList');if(node)node.innerHTML=commentList()}
function writingKey(){return `miraa.draft.${user?.uid||'guest'}.${page==='addChapter'?'chapter.'+arg:'compose.'+storyTab}`;}
function saveWritingDraft(show=true){
 if(!['compose','addChapter'].includes(page))return;
 const ids=page==='compose'?['title','shareExcerpt','body','firstChapterTitle','ageRating']:['chapterTitle','chapterBody'];
 const fields={};for(const id of ids){const el=$('#'+id);if(el)fields[id]=el.value;}
 if(!Object.values(fields).some(v=>String(v).trim()))return;
 try{localStorage.setItem(writingKey(),JSON.stringify(fields));const status=$('#draftStatus');if(status&&show)status.textContent='حُفظ النص كمسودة على هذا الجهاز. الغلاف يحتاج اختياره مجددًا عند العودة.';}
 catch{const status=$('#draftStatus');if(status)status.textContent='تعذر حفظ المسودة على الجهاز. انسخ النص واحتفظ به قبل الخروج.';}
}
function restoreWritingDraft(){
 if(!['compose','addChapter'].includes(page))return;
 try{const fields=JSON.parse(localStorage.getItem(writingKey())||'null');if(!fields)return;for(const id of ['title','shareExcerpt','body','firstChapterTitle','ageRating','chapterTitle','chapterBody']){const el=$('#'+id);if(el&&typeof fields[id]==='string')el.value=fields[id];}const status=$('#draftStatus');if(status)status.textContent='استُعيدت مسودتك من هذا الجهاز. اختَر الغلاف مجددًا قبل الإرسال.';}catch{}
}
function clearWritingDraft(){try{localStorage.removeItem(writingKey());}catch{}}
function detail(){if(page==='moreClosed'){const item=moreSections[arg];return `<section class="card"><h2>${item?item[0]+' '+item[1]:'المزيد'}</h2><p>هذا القسم مغلق مؤقتًا. سنعلن فتحه في شريط أخبار مرآة.</p></section>`;}if(page==='compose')return `<h2>${storyTab==='novel'?'إنشاء رواية — الفصل الأول':storyTab==='children'?'اكتب قصة للأطفال':'اكتب قصة قصيرة'}</h2><div class="card"><label for="title">${storyTab==='novel'?'عنوان الرواية':'عنوان القصة'}</label><input class="field" id="title" maxlength="160" placeholder="عنوان العمل">${ageSelector()}<label class="muted" for="shareExcerpt">مقطع تشويقي قصير لبطاقة المشاركة (اختياري، حتى ٢٤٠ حرفًا)</label><textarea class="field" id="shareExcerpt" maxlength="240" placeholder="جملة تشويقية فقط؛ اكتب نص الفصل في الخانة المخصصة بالأسفل"></textarea><label class="muted" for="cover">غلاف العمل (مطلوب للنشر)</label><input class="field" id="cover" type="file" accept="image/*" required>${storyTab==='novel'?'<label for="firstChapterTitle">عنوان الفصل الأول</label><input class="field" id="firstChapterTitle" maxlength="160" placeholder="الفصل الأول">':''}<label for="body">${storyTab==='novel'?'نص الفصل الأول — أضف بقية الفصول لاحقًا من صفحة الرواية':'نص القصة'}</label><textarea class="field" id="body" placeholder="${storyTab==='novel'?'اكتب نص الفصل الأول هنا':'نص القصة'}"></textarea><p id="draftStatus" role="status" aria-live="polite">تُحفظ مسودة النص على هذا الجهاز أثناء الكتابة؛ المسودة ليست نشرًا.</p><div class="actions">${btn('حفظ المسودة','saveDraft',true)}${btn(storyTab==='children'?'إرسال قصة الأطفال للمراجعة':storyTab==='novel'?'نشر الرواية والفصل':'نشر القصة','publishStory')}</div><p id="publishStatus" role="status" aria-live="polite"></p></div>`;
if(page==='read'){const s=data.stories.find(x=>x.id===arg);if(!s)return empty(storiesLoaded?'العمل غير موجود أو لم يعد متاحًا':'جارٍ تحميل القصة…');const chapters=data.chapters.filter(c=>c.storyId===s.id).sort((a,b)=>a.number-b.number);return `<div class="card"><h2>${safe(s.title)}</h2><p class="muted">${safe(s.author)}</p><span class="badge">${ageLabel(s.ageRating||s.proposedAgeRating)}</span>${s.type==='novel'?`<h3>فصول الرواية</h3>${chapters.map(c=>`<div class="row" style="padding:8px 0;border-bottom:1px solid #28415c"><span>${safe(c.number)}. ${safe(c.title)}</span>${btn('اقرأ',`chapter:${c.id}`,true)}</div>`).join('')||empty('لم تُنشر فصول بعد')}${user?.uid===s.authorId?`<div class="actions">${btn('＋ أضف فصلًا',`addChapter:${s.id}`)}</div>`:''}`:`<div class="reading">${safe(s.body)}</div>`}<div class="actions">${s.moderationStatus==='published'?btn('مشاركة',`share:${s.id}`,true):''}${memberTools('stories',s)}${btn('التعليقات',`comments:story:${s.id}`,true)}</div></div>${ad()}`}
if(page==='chapter'){const c=data.chapters.find(x=>x.id===arg);if(!c)return empty('الفصل غير موجود');return `<div class="card"><h2>${safe(c.title)}</h2><span class="badge">${ageLabel(c.ageRating)}</span><div class="reading">${safe(c.body)}</div>${btn('التعليقات',`comments:chapter:${c.id}`,true)}${memberTools('chapters',c)}</div>${ad()}`}
if(page==='addChapter')return `<h2>إضافة فصل للرواية</h2><div class="card"><label for="chapterTitle">عنوان الفصل</label><input class="field" id="chapterTitle" placeholder="عنوان الفصل"><label for="chapterBody">نص الفصل</label><textarea class="field" id="chapterBody" placeholder="نص الفصل"></textarea><p id="draftStatus" role="status">تُحفظ مسودة الفصل على هذا الجهاز أثناء الكتابة.</p>${btn('حفظ المسودة','saveDraft',true)} ${btn('نشر الفصل','publishChapter')}<p id="publishStatus" role="status" aria-live="polite"></p></div>`;
if(page==='comments')return `<h2>التعليقات</h2><div id="commentList">${commentList()}</div>${user?`<div class="card"><p id="replyHint" class="muted"></p><textarea class="field" id="comment" placeholder="اكتب تعليقًا محترمًا"></textarea><p class="muted">المكافآت متوقفة مؤقتًا. اكتب تعليقك بنفسك باحترام.</p><p class="muted">يظهر التعليق مباشرة، ويمكن الإبلاغ عن المخالفات.</p>${btn('أرسل التعليق','postComment')}</div>`:notice('يمكنك قراءة التعليقات. سجّل الدخول لإضافة تعليق.')+btn('تسجيل الدخول','openAccount')}`;
if(page==='uploadAudio')return `<h2>سجّل أو ارفع صوتًا</h2><div class="card"><input class="field" id="mediaTitle" maxlength="160" placeholder="عنوان التسجيل">${ageSelector()}<label for="audioCategory">نوع التسجيل</label><select class="field" id="audioCategory">${[['story','قصة'],['poetry','شعر'],['singing','غناء']].map(([id,t])=>`<option value="${id}" ${audioCategory===id?'selected':''}>${t}</option>`).join('')}</select><input class="field" id="mediaFile" type="file" accept="audio/*"><div class="actions">${btn('ابدأ التسجيل','startRecord',true)}${btn('أوقف التسجيل','stopRecord',true)}</div><p id="recStatus" class="muted">يمكنك اختيار ملف أو تسجيل صوتك من الميكروفون.</p><p id="uploadStatus" role="status" aria-live="polite"></p><progress id="uploadProgress" max="100" value="0" hidden></progress>${btn('انشر التسجيل','publishAudio')}</div>`;
if(page==='uploadVideo')return `<h2>انشر فيديو</h2><div class="card"><input class="field" id="mediaTitle" maxlength="160" placeholder="عنوان الفيديو">${ageSelector()}<input class="field" id="mediaFile" type="file" accept="video/*,.mp4,.m4v,.mov,.webm"><p class="muted">مدة الفيديو من 5 ثوانٍ إلى 3 دقائق. اختيار الصوت: استخدم ملفًا جاهزًا بصوتك أو صامتًا. محرر الصوت والموسيقى المرخّصة لم يُنفذ بعد.</p><p id="uploadStatus" role="status" aria-live="polite"></p><progress id="uploadProgress" max="100" value="0" hidden></progress>${btn('انشر الفيديو','publishVideo')}</div>`;
if(page==='offer')return `<h2>إضافة عرض حقوق</h2><div class="card"><input class="field" id="offerTitle" maxlength="160" placeholder="عنوان العمل"><select class="field" id="offerRight"><option>حقوق النشر</option><option>حقوق التحويل لفيلم</option><option>حقوق التحويل لمسلسل</option><option>حقوق الكتاب الصوتي</option></select><textarea class="field" id="offerDesc" placeholder="تفاصيل العرض ونطاق الحقوق"></textarea>${btn('نشر العرض','publishOffer')}</div>`;
if(page==='listing'){const l=data.listings.find(x=>x.id===arg);return l?`<div class="card"><h2>${safe(l.title)}</h2><p>${safe(l.description)}</p><p class="muted">الحق: ${safe(l.right)}</p>${notice('التفاوض والعقود والمدفوعات الموثقة غير مفعلة بعد. لا ترسل بيانات مالية أو شخصية في التعليقات.')}</div>`:empty('العرض غير موجود')}
return empty('الصفحة غير موجودة')}
const val=id=>$('#'+id)?.value?.trim()||'';function uploadMessage(text,percent){const node=$('#uploadStatus');if(node)node.textContent=text;const bar=$('#uploadProgress');if(bar&&Number.isFinite(percent)){bar.hidden=false;bar.value=percent}}
function uploadError(e){
 const messages={'storage/unauthorized':'إعدادات التخزين تمنع الرفع. يلزم مراجعة قواعد Storage لحسابك.', 'storage/unauthenticated':'انتهت الجلسة. سجّل الدخول مجددًا.', 'storage/retry-limit-exceeded':'تعذر إكمال الرفع بسبب الاتصال. حاول مجددًا.', 'storage/canceled':'أُلغي الرفع.', 'storage/quota-exceeded':'حصة التخزين غير متاحة. يلزم مراجعة خطة المشروع والفوترة.', 'storage/bucket-not-found':'مساحة التخزين غير موجودة. يلزم مراجعة إعدادات Firebase.', 'storage/no-default-bucket':'لم تُحدد مساحة التخزين في الإعدادات.'};
 return messages[e?.code]||e?.message||'تعذر إكمال العملية. حاول مجددًا.';
}
async function uploadFile(file,folder,contentType=file?.type){
 validateFileSize(file);
 return uploadBunny(file,folder==='covers'?'images':folder,user,p=>uploadMessage(`جارٍ رفع الملف: ${p}٪`,p));
 /* Legacy Firebase Storage kept only for rollback.
 const originalName=file.name||('recording.'+(contentType?.includes('mp4')?'m4a':contentType?.includes('ogg')?'ogg':'webm'));
 const name=`${folder}/${user.uid}/${crypto.randomUUID()}-${originalName.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
 const location=ref(storage,name);
 const task=uploadBytesResumable(location,file,{contentType:contentType||'application/octet-stream'});
 await new Promise((resolve,reject)=>{
 let timer;const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{const error=Error('توقف تقدم رفع الملف. النص محفوظ كمسودة إن كان هذا الجهاز يسمح بحفظها؛ تحقق من اتصالك وحاول مجددًا.');reject(error);task.cancel?.();},45000);};
 arm();task.on('state_changed',snap=>{arm();const percent=Math.round(snap.bytesTransferred/snap.totalBytes*100);uploadMessage(`جارٍ رفع الملف: ${percent}٪`,percent)},error=>{clearTimeout(timer);reject(error)},()=>{clearTimeout(timer);resolve()});
 });
 uploadMessage('اكتمل رفع الملف، جارٍ حفظ المنشور...',100);
 return getDownloadURL(task.snapshot.ref); */
}
async function publishStory(){
 if(!writerNeed())return;saveWritingDraft();
 const title=val('title'),body=val('body'),proposedAgeRating=val('ageRating');
 if(proposedAgeRating!=='general')return say('اختر العمر المقترح للعمل؛ مسودتك باقية');
 if(title.length<3||title.length>160||body.length<15||body.length>100000)return say('أكمل عنوان العمل ونص القصة أو الفصل الأول (من 15 إلى 100000 حرف). المقطع التشويقي ليس نص الفصل.');
 const status=$('#publishStatus');
 try{
  const file=$('#cover')?.files[0];if(!file)throw Error('اختر صورة غلاف قبل النشر');if(!file.type.startsWith('image/'))throw Error('اختر صورة غلاف');
  if(status)status.textContent='جارٍ رفع الغلاف؛ مسودة النص محفوظة على الجهاز…';
  const cover=await uploadFile(file,'covers');
  const work={...publicationFields(storyTab),proposedAgeRating,title,shareExcerpt:val('shareExcerpt').slice(0,240),body:storyTab==='novel'?'':body,type:storyTab,cover,author:user.displayName||'كاتب مرآة',authorId:user.uid,createdAt:serverTimestamp()};
  let storyId;
  if(storyTab==='novel'){
   const storyRef=doc(collection(fire,'stories')),chapterRef=doc(collection(fire,'chapters')),batch=writeBatch(fire);
   batch.set(storyRef,work);batch.set(chapterRef,{...publicationFields('novel'),storyId:storyRef.id,number:1,title:val('firstChapterTitle')||'الفصل الأول',body,authorId:user.uid,createdAt:serverTimestamp()});
   if(status)status.textContent='جارٍ حفظ الرواية والفصل الأول معًا…';
   await batch.commit();storyId=storyRef.id;
  }else{storyId=(await addDoc(collection(fire,'stories'),work)).id;}
  clearWritingDraft();say(storyTab==='children'?'تم إرسال قصة الأطفال للمراجعة قبل نشرها.':'تم نشر العمل.');return {...publicationFields(storyTab),storyId};
 }catch(e){const message='لم يُنشر العمل: '+uploadError(e)+'. نصك باقٍ في المسودة إذا سمح جهازك بحفظها.';if(status)status.textContent=message;say(message);}
}
async function publishChapter(){if(!writerNeed())return;saveWritingDraft();let s=data.stories.find(x=>x.id===arg);if(!s||s.authorId!==user.uid)return say('هذه الرواية ليست ملك حسابك');let title=val('chapterTitle'),body=val('chapterBody');if(!title||body.length<15||body.length>100000)return say('أكمل عنوان الفصل ونصه');try{let num=1+Math.max(0,...data.chapters.filter(c=>c.storyId===s.id).map(c=>c.number||0));await addDoc(collection(fire,'chapters'),{...publicationFields(s.type),storyId:s.id,number:num,title,body,authorId:user.uid,createdAt:serverTimestamp()});clearWritingDraft();say(s.type==='children'?'تم إرسال الفصل للمراجعة':'تم نشر الفصل');return {...publicationFields(s.type),storyId:s.id}}catch(e){say('لم يُنشر الفصل: '+uploadError(e)+'؛ المسودة باقية')}}
async function postComment(){if(!need())return;let body=val('comment');if(body.length<1||body.length>3000)return say('التعليق يجب أن يكون بين حرف و3000 حرف');let [kind,target]=arg.split(':');try{await addDoc(collection(fire,'comments'),{...publicationFields('comment'),kind,target,body,...(replyTo?{replyTo}:{}),author:user.displayName||'عضو مرآة',authorId:user.uid,createdAt:serverTimestamp()});$('#comment').value='';replyTo=null;if($('#replyHint'))$('#replyHint').textContent='';}catch(e){say(e.message)}}
async function publishOffer(){if(!writerNeed())return;let title=val('offerTitle'),description=val('offerDesc'),right=val('offerRight');if(title.length<3||title.length>160||description.length<10||description.length>10000)return say('أكمل بيانات العرض');try{await addDoc(collection(fire,'listings'),{...publicationFields('listing'),title,description,right,author:user.displayName||'عضو مرآة',authorId:user.uid,createdAt:serverTimestamp()});return {published:true}}catch(e){say(e.message)}}
let startingRecord=false;async function startRecord(){if(!mediaNeed())return;if(startingRecord||recording?.state==='recording')return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return say('التسجيل يحتاج HTTPS ومتصفحًا يدعم الميكروفون');startingRecord=true;try{let stream=await navigator.mediaDevices.getUserMedia({audio:true});recordChunks=[];recorded=null;recording=new MediaRecorder(stream);recording.ondataavailable=e=>recordChunks.push(e.data);recording.onstop=()=>{recorded=new Blob(recordChunks,{type:recording.mimeType});stream.getTracks().forEach(t=>t.stop());let x=$('#recStatus');if(x)x.textContent='تم التسجيل. يمكنك نشره الآن.'};recording.start();$('#recStatus').textContent='جارٍ التسجيل...'}catch(e){say('تعذر التسجيل: '+e.message)}finally{startingRecord=false}}function stopRecord(){if(recording?.state==='recording')recording.stop()}
async function publishMedia(kind){
 if(!mediaNeed())return;
 if(recording?.state==='recording')return say('أوقف التسجيل أولًا ثم انشره.');
 const title=val('mediaTitle'),proposedAgeRating=val('ageRating');
 if(proposedAgeRating!=='general')return say('اختر العمر المقترح للعمل');
 if(title.length<3||title.length>160)return say('عنوان المنشور يجب أن يكون بين 3 و160 حرف.');
 const file=$('#mediaFile')?.files[0]||(kind==='audios'?recorded:incomingVideoFile);
 if(!file)return say('اختر ملفًا أو سجّل صوتًا');
 let url;
 try{
   validateFileSize(file);
   const type=mediaType(file,kind);
   if(!type)throw Error(kind==='videos'?'اختر ملف فيديو مدعومًا.':'اختر ملفًا صوتيًا مدعومًا.');
   if(kind==='videos'){
     uploadMessage('جارٍ التحقق من مدة الفيديو...');
     validateVideoDuration(await readVideoDuration(file));
   }
   url=await uploadBunny(new File([file],file.name||'recording',{type}),kind,user,p=>uploadMessage(`جارٍ رفع الملف: ${p}٪`,p));
   await addDoc(collection(fire,kind),{...publicationFields(kind),proposedAgeRating,title,url,...(kind==='audios'?{category:val('audioCategory')||'story'}:{}),author:user.displayName||'عضو مرآة',authorId:user.uid,createdAt:serverTimestamp()});
   if(kind==='audios')recorded=null;
   // Navigation happens after the action lock is released by the dispatcher.
   if(kind==='videos'&&file===incomingVideoFile){incomingVideoAccepted?.();incomingVideoFile=null;incomingVideoAccepted=null;incomingVideoTitle='';}
   return {published:true};
 }catch(e){const message=uploadError(e);uploadMessage(message);say('تعذر نشر الملف: '+message);}
}
async function registerEmail(){const memberType=val('memberType');if(!$('#age16Confirmed')?.checked)return say('العضوية متاحة لمن بلغ ١٦ سنة فأكثر، وأكد ذلك');if(!$('#agreeRules')?.checked||!['reader','writer','influencer'].includes(memberType))return say('اختر قارئًا أو كاتبًا ووافق على قواعد المجتمع قبل التسجيل');if(!cloud)return say('إعداد Firebase غير متاح');const email=val('email'),password=$('#password')?.value||'',name=val('displayName');if(!email.includes('@')||password.length<6||name.length<2)return say('أدخل بريدًا صحيحًا وكلمة مرور من 6 أحرف على الأقل واسمًا مستعارًا');try{const result=await createUserWithEmailAndPassword(auth,email,password);user=result.user;await updateProfile(user,{displayName:name});await communityCall('completeEnrollment',{memberType,accepted:true,age16Confirmed:$('#age16Confirmed')?.checked===true,termsVersion:TERMS_VERSION});await setDoc(doc(fire,'users',user.uid),{displayName:name,createdAt:serverTimestamp()});render()}catch(e){console.error(e);say('تعذر إنشاء الحساب: '+e.message)}}
async function loginEmail(){if(!cloud)return say('إعداد Firebase غير متاح');const email=val('email'),password=$('#password')?.value||'';if(!email||!password)return say('أدخل البريد وكلمة المرور');try{const result=await signInWithEmailAndPassword(auth,email,password);user=result.user;render()}catch(e){console.error(e);say('تعذر الدخول: '+e.message)}}
async function copyMyMessageCode(){
 if(!user)return;
 const code=user.uid;
 try{
  await navigator.clipboard.writeText(code);
  say('تم نسخ كود المراسلة');
  return;
 }catch{}
 const field=document.getElementById('myMessageCode');
 if(!field)return;
 field.focus();
 field.select();
 field.setSelectionRange(0,field.value.length);
 let copied=false;
 try{copied=document.execCommand('copy');}catch{}
 say(copied?'تم نسخ كود المراسلة':'اضغط مطولًا على الكود المحدد ثم اختر نسخ');
}
const actions={receiveVideoLink:()=>window.MIRAA_OPEN_INCOMING?.(),copyMyMessageCode,dailyStart,refreshCounters,saveProfilePhoto,toggleMessages,requestConversation,sendPrivateMessage,openCompetitions:()=>go('competitions'),saveDraft:()=>saveWritingDraft(),openShort:()=>{storyTab='short';go('stories')},openNovels:()=>{storyTab='novel';go('stories')},openChildren:()=>{storyTab='children';go('stories')},deleteAccount,enroll,openAccount:()=>go('account'),compose:()=>{if(writerNeed())go('stories','compose')},uploadAudio:()=>{if(mediaNeed())go('audio','uploadAudio')},uploadVideo:()=>{if(mediaNeed())go('videos','uploadVideo')},offer:()=>{if(writerNeed())go('market','offer')},publishStory,publishChapter,postComment,publishOffer,publishAudio:()=>publishMedia('audios'),publishVideo:()=>publishMedia('videos'),startRecord,stopRecord,registerEmail,loginEmail,logout:async()=>{await signOut(auth);go('account')}};
document.addEventListener('paste',e=>{if(e.target.id==='comment'){e.preventDefault();say('اكتب تعليقك بنفسك؛ لصق التعليقات غير متاح');}});
document.addEventListener('input',()=>{if(['compose','addChapter'].includes(page))saveWritingDraft();});
document.addEventListener('change',()=>{if(['compose','addChapter'].includes(page))saveWritingDraft();});
const lockedActions=new Set(['publishStory','publishChapter','postComment','publishOffer','publishAudio','publishVideo','registerEmail','loginEmail','enroll','requestConversation','sendPrivateMessage','saveProfilePhoto','refreshCounters','toggleMessages']);
document.addEventListener('click',async e=>{
 let target=e.target.closest('[data-action],[data-go]');if(!target)return;
 if(target.disabled||pendingAction)return;
 if(target.dataset.go){history=[];go(target.dataset.go);return}
 let a=target.dataset.action;if(a.startsWith('more:')){const id=a.slice(5);if(id==='games')go('games');else if(moreSections[id])go('extras','moreClosed',id);return;}
 if(actions[a]){
   const locked=lockedActions.has(a);
   if(locked){pendingAction=true;target.disabled=true;target.setAttribute('aria-busy','true')}
   let result;
   try{result=await actions[a]()}catch(error){say(uploadError(error))}
   finally{if(locked){pendingAction=false;target.disabled=false;target.removeAttribute('aria-busy')}}
   if(a==='enroll')render();
   if(result?.storyId)go('stories','read',result.storyId);else if(result?.published)back();else if(a==='postComment')refreshComments();
   return;
 }
 let [op,...rest]=a.split(':');let v=rest.join(':');
 if(op==='reviewEntry'){if(!need())return;try{await communityCall('reviewCompetitionEntry',{entryId:rest[0],approved:rest[1]==='true'});await refreshCommunity();}catch(e){say(e.message);}return;}
 if(op==='chessEnter'||op==='chessCheckIn'||op==='chessResign'){if(!need())return;if(op==='chessResign'&&!confirm('تأكيد الانسحاب من المباراة؟'))return;try{await communityCall(({chessEnter:'enterChessTournament',chessCheckIn:'checkInChessGame',chessResign:'resignChessGame'})[op],op==='chessEnter'?{year:Number(v)}:{gameId:v});say('تم تسجيل الإجراء');}catch(e){say(e.message);}return;}
 if(op==='liveGame'){liveSelectedId=v;liveSquare=null;render();return;}
 if(op==='liveMove'){if(!need()||liveBusy)return;const [gameId,square]=rest;liveSelectedId=gameId;if(liveSquare){liveBusy=true;try{await communityCall('moveChessPiece',{gameId,from:liveSquare,to:square,promotion:'q'});liveSquare=null;}catch(e){liveSquare=square;say(e.message);}finally{liveBusy=false;render();}}else{liveSquare=square;render();}return;}
 if(op==='dailyFlip'){if(!need()||dailyBusy||!dailyBoard)return;dailyBusy=true;try{dailyBoard=await communityCall('flipDailyCard',{index:Number(v),revision:dailyBoard.revision});}catch(e){say(e.message);}finally{dailyBusy=false;}if(section==='games')render();return;}
 if(op==='audioFilter'){audioFilter=v;render();return;}
 if(op==='likeVideo'){if(!need())return;try{await communityCall('toggleVideoLike',{videoId:v});say('تم تسجيل إعجابك مرة واحدة لهذا الفيديو');}catch(e){say(e.message);}return;}
 if(op==='shareVideo'){if(!need())return;const video=data.videos.find(x=>x.id===v);if(video){if(!bunnyEmbed(video.url)&&incomingPlayer(video.url)){const link='https://hatemamany-wq.github.io/Miraa/#video='+encodeURIComponent(video.id);try{const share={title:video.title,text:video.title+' — مرآة',url:link};if(window.MIRAA_SHARE_LINK)await window.MIRAA_SHARE_LINK(share);else if(navigator.share)await navigator.share(share);else{await navigator.clipboard.writeText(link);say('تم نسخ رابط الفيديو في مرآة');}}catch(e){if(e.name!=='AbortError')say('تعذرت مشاركة الرابط');}}else openVideoShare(video,{user,logo});}return;}
 if(op==='reportConversation'){if(!need())return;const reason=prompt('سبب البلاغ عن المحادثة');if(!reason?.trim())return;try{await communityCall('reportConversation',{conversationId:v,reason,operationId:crypto.randomUUID()});say('تم حفظ نسخة من المحادثة مع البلاغ للمراجعة');}catch(e){say(e.message);}return;}
 if(op==='reply'){if(!need())return;replyTo=v;$('#comment').placeholder='ردك على القارئ — تكفي كلمة شكرا';$('#replyHint').textContent='رد على تعليق محدد — '+v;$('#comment').focus();return;}
 if(op==='messageAuthor'){if(!need())return;go('messages');$('#messageRecipient').value=v;return;}
 if(op==='conversation'){selectConversation(v);return;}
 if(op==='conversationAccept'||op==='conversationDecline'){if(!need())return;try{await communityCall('answerConversation',{conversationId:v,accept:op==='conversationAccept'});}catch(e){say(e.message);}return;}
 if(op==='contestEnter'){if(!need())return;try{await communityCall('enterCompetition',{competitionId:v,workId:$('#entry-'+v)?.value,accepted:$('#agree-'+v)?.checked===true});say('تم تقديم العمل');}catch(e){say(e.message);}return;}
 if(op==='contestVote'){if(!need())return;try{await communityCall('voteCompetition',{competitionId:rest[0],entryId:rest[1]});say('تم تسجيل صوتك');}catch(e){say(e.message);}return;}
 if(op==='contestOpen'){const [kind,id]=rest;if(kind==='stories')go('home','read',id);else{const a=data.audios.find(a=>a.id===id);audioFilter=a?.category||'story';go('audio');setTimeout(()=>document.getElementById('audio-'+id)?.scrollIntoView({behavior:'smooth'}),0);}return;}
 if(op==='writeType'){if(!['short','novel','children'].includes(v)||!writerNeed())return;storyTab=v;go('write','compose');return;}
 if(op==='audioType'){if(!mediaNeed())return;audioCategory=v;go('audio','uploadAudio');return;}
 if(op==='report'){if(!need())return;const [kind,target]=rest;const reason=prompt('اذكر سبب البلاغ: سب أو تجريح أو إساءة للأديان أو سرقة أو مخالفة أخرى');if(!reason?.trim())return;try{await communityCall('submitReport',{kind,target,reason});say('تم تسجيل البلاغ؛ المعالجة الآلية متوقفة مؤقتًا')}catch(e){say(e.message)}}else if(op==='block'){if(!need())return;if(!confirm('إخفاء محتوى هذا العضو عندك؟ هذا لا يحظر حسابه عند الجميع.'))return;try{await setDoc(doc(fire,'users',user.uid,'blocks',v),{createdAt:serverTimestamp()});}catch(e){say(uploadError(e));}}else if(op==='unblock'){if(!user)return;try{await deleteDoc(doc(fire,'users',user.uid,'blocks',v));}catch(e){say(uploadError(e));}}else if(op==='tab'){storyTab=v;render()}else if(op==='share'){const story=data.stories.find(s=>s.id===v);if(story&&need())openStoryShare(story,{logo,canEdit:user?.uid===story.authorId});}else if(op==='read')go('stories','read',v);else if(op==='chapter')go('stories','chapter',v);else if(op==='addChapter')go('stories','addChapter',v);else if(op==='comments')go(section,'comments',v);else if(op==='listing')go('market','listing',v)
});
function openLinkedStory(){const id=linkedStory();if(!id)return;section='stories';page='read';arg=id;history=[];render();}
window.addEventListener('hashchange',openLinkedStory);
function openLinkedVideo(){if(!linkedVideo())return;section='videos';page='';arg=null;history=[];render();}
window.addEventListener('hashchange',openLinkedVideo);
openLinkedVideo();
openLinkedStory();
if(cloud){
 onSnapshot(doc(fire,'siteSettings','public'),snap=>{siteSettings={...siteSettings,...(snap.data()||{})};document.documentElement.dataset.theme=siteSettings.theme;autoRender();},e=>console.warn('site-settings',e.code));
 /* Rewards paused: no Functions tracking calls.
 startVideoTracker(()=>({user:memberProfile?.status==='active'?user:null}));
 startReadingTracker(()=>({user:memberProfile?.status==='active'&&memberProfile?.memberType==='reader'&&memberProfile?.termsVersion===TERMS_VERSION?user:null,storyId:page==='read'?arg:page==='chapter'?data.chapters.find(c=>c.id===arg)?.storyId:null}));
 */
 startLaunchActivity(fire,()=>memberProfile?.status==='active'?user:null);
 onAuthStateChanged(auth,u=>{
  competitionOwner=false;competitionEntries=competitionEntries.filter(e=>e.approved);dailyBoard=null;user=u;launchActivityUnsub?.();launchSeconds=0;conversationsUnsub?.();preferencesUnsub?.();messagesUnsub?.();conversations=[];privateMessages=[];selectedConversation=null;activityUnsub?.();rewardsUnsub?.();profileUnsub?.();blocksUnsub?.();mineUnsubs.forEach(f=>f());mineUnsubs=[];myActivity=[];myRewards=[];memberProfile=null;profileReady=!u;mineData={};blockedUsers=new Set();render();
  if(u){
   launchActivityUnsub=onSnapshot(doc(fire,'launchActivity',u.uid),snap=>{launchSeconds=snap.data()?.seconds||0;if(section==='account')autoRender();},e=>console.warn(e.code));
   preferencesUnsub=onSnapshot(doc(fire,'messagePreferences',u.uid),snap=>{messagePreferences={receive:snap.data()?.receive!==false};if(section==='account')autoRender();},e=>console.warn(e.code));
   conversationsUnsub=onSnapshot(query(collection(fire,'conversations'),where('members','array-contains',u.uid)),snap=>{conversations=snap.docs.map(d=>({id:d.id,...d.data()}));if(section==='account'){if([...$app.querySelectorAll('textarea,input')].some(i=>i.value))return;render();}},e=>console.warn('messages',e.code));
   profileUnsub=onSnapshot(doc(fire,'memberProfiles',u.uid),snap=>{if(user?.uid!==u.uid)return;memberProfile=snap.exists()?snap.data():null;if(memberProfile?.status==='suspended'&&memberProfile.suspendedUntil<=Date.now())memberProfile={...memberProfile,status:'active'};if(memberProfile?.status==='suspended')setTimeout(()=>{if(user?.uid===u.uid&&memberProfile?.status==='suspended'&&memberProfile.suspendedUntil<=Date.now()){memberProfile={...memberProfile,status:'active'};render();}},Math.min(2147483647,Math.max(0,memberProfile.suspendedUntil-Date.now()+100)));profileReady=true;autoRender()},e=>{profileReady=true;console.warn(e.code);render()});
   activityUnsub=onSnapshot(doc(fire,'activity',u.uid),snap=>{myActivity=snap.exists()?[{id:u.uid,...snap.data()}]:[];if(section==='account')autoRender()},e=>console.warn(e.code));
   rewardsUnsub=onSnapshot(query(collection(fire,'rewards'),where('memberId','==',u.uid)),snap=>{myRewards=snap.docs.map(d=>({id:d.id,...d.data()}));if(section==='account')autoRender()},e=>console.warn(e.code));
   blocksUnsub=onSnapshot(collection(fire,'users',u.uid,'blocks'),snap=>{blockedUsers=new Set(snap.docs.map(d=>d.id));rebuildData()},e=>console.warn(e.code));
   for(const name of Object.keys(data))mineUnsubs.push(onSnapshot(query(collection(fire,name),where('authorId','==',u.uid)),snap=>{mineData[name]=snap.docs.map(d=>({id:d.id,...d.data()}));rebuildData()},e=>console.warn(e.code)));
  }
  rebuildData();if(page==='comments')render();else autoRender();
 });
 for(const name of Object.keys(data))unsubs.push(onSnapshot(query(collection(fire,name),where('moderationStatus','==','published'),where('ageRating','==','general')),snap=>{if(name==='stories')storiesLoaded=true;publicData[name]=snap.docs.map(d=>({id:d.id,...d.data()}));rebuildData()},e=>{console.error(name,e);if(name==='stories')say('تعذر تحميل المحتوى. راجع نشر قواعد المجتمع الجديدة.')}));
}render();

window.addEventListener('miraa:native-back',()=>{const dialog=document.querySelector('dialog[open]');if(dialog){dialog.close();return;}if(page||history.length)back();else if(section!=='videos')go('videos');});

async function deleteAccount(){
 if(!user||pendingAction)return;
 if(!confirm('إرسال طلب للإدارة لحذف حسابك وقصصك وفصولك وتعليقاتك وصوتياتك وفيديوهاتك؟ لن تُحذف البيانات فورًا. قد تبقى أدلة بلاغات أو معاملات مقيدة وفق سياسة الاحتفاظ.'))return;
 const password=prompt('أدخل كلمة مرور حساب مرآة لتأكيد طلب الحذف');if(!password)return;
 pendingAction=true;
 try{await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));await communityCall('deleteOwnAccount',{confirm:true});await signOut(auth);say('تم إرسال طلب الحذف للإدارة. يُحذف الحساب والمحتوى بعد التحقق؛ لم يتم الحذف بعد.');}
 catch(e){say('لم يكتمل الحذف: '+(e.message||'أعد المحاولة'));}
 finally{pendingAction=false;go('account');}
}

window.addEventListener('pagehide',()=>saveWritingDraft(false));

// Keep the incoming file outside rendered HTML: file inputs are replaced by render().
function restoreIncomingVideo(){
 if(page!=='uploadVideo'||!incomingVideoFile)return;
 const input=document.getElementById('mediaFile');
 if(input){try{const files=new DataTransfer();files.items.add(incomingVideoFile);input.files=files.files;}catch{}}
 const title=document.getElementById('mediaTitle');if(title&&!title.value)title.value=incomingVideoTitle;
 const status=document.getElementById('uploadStatus');if(status)status.textContent='فيديو مستلَم جاهز: '+incomingVideoFile.name;
}
window.addEventListener('DOMContentLoaded',()=>installIncomingShare({
 onPause:()=>document.querySelectorAll('video,audio').forEach(v=>v.pause()),
 onPublish:publishIncomingVideo,
 onFile:(file,{title,onAccepted})=>{incomingVideoFile=file;incomingVideoTitle=title;incomingVideoAccepted=onAccepted;if(!mediaNeed())return;go('videos','uploadVideo');}
}),{once:true});
