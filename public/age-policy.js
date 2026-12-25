// Editorial guidance only; these labels are not IARC/Google Play ratings.
export const ageLabels={general:'مناسب للجميع',teen13:'١٣ سنة فأكثر',teen16:'١٦ سنة فأكثر',adult18:'١٨ سنة فأكثر'};
export function ageLabel(value){return ageLabels[value]||'لم يُصنّف بعد';}
export function ageSelector(id='ageRating'){return `<label for="${id}">العمر المقترح للعمل — تراجعه الإدارة</label><select class="field" id="${id}" required><option value="">اختر التصنيف المناسب</option>${Object.entries(ageLabels).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select><p class="muted">التصنيف يشمل النص والغلاف والصوت والفيديو. التصنيف ليس تصريحًا بنشر محتوى مخالف. في المرحلة الحالية يُنشر المحتوى المناسب للجميع فقط؛ الباقي يظل للمراجعة حتى تجهيز حماية الأعمار.</p>`;}
