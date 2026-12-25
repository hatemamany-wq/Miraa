export const literary=['short','novel','children'];
export const categoryNames={short:'القصص القصيرة',novel:'الروايات',children:'قصص الأطفال',story:'القصص الصوتية',poetry:'الشعر',singing:'الغناء'};
const at=(y,m,d)=>Date.UTC(y,m-1,d)-7200000;
export function calendar(year,category){
 const isLiterary=literary.includes(category);
 return isLiterary?{registration:[at(year,7,1),at(year,10,16)],rounds:[[at(year,11,20),at(year,12,6)],[at(year,12,13),at(year,12,29)],[at(year+1,1,6),at(year+1,1,22)]],newWorkDeadlines:[0,at(year,12,13),at(year+1,1,6)],announceAt:at(year+1,1,27)}:
 {registration:[at(year,2,1),at(year,3,2)],rounds:[[at(year,3,15),at(year,3,31)],[at(year,4,7),at(year,4,23)],[at(year,5,1),at(year,5,16)]],newWorkDeadlines:[0,at(year,4,7),at(year,4,30)],announceAt:at(year,5,20)};
}
export function phaseFor(c,now=Date.now()){
 const t=calendar(c.year,c.category);if(now<t.registration[0])return {id:'upcoming',title:'قريبًا',round:0};if(now<t.registration[1])return {id:'registration',title:'التقديم مفتوح',round:0};
 for(let i=0;i<3;i++){if(now<t.rounds[i][0])return {id:i?'preparation':'review',title:i?'تجهيز المرحلة التالية':'مراجعة واختيار ١٠٠',round:i+1,deadline:t.newWorkDeadlines[i]};if(now<t.rounds[i][1])return {id:'voting',title:['١٠٠ إلى ٣٠','٣٠ إلى ١٠','ترتيب العشرة'][i],round:i+1};}
 return now<t.announceAt?{id:'pendingResults',title:'بانتظار إعلان النتيجة',round:3}:{id:'finished',title:'انتهت',round:3};
}
