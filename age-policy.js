// Editorial guidance only; these labels are not IARC/Google Play ratings.
export const ageLabels={general:'مناسب للجميع',teen13:'١٣ سنة فأكثر',teen16:'١٦ سنة فأكثر',adult18:'١٨ سنة فأكثر'};
export function ageLabel(value){return ageLabels[value]||'لم يُصنّف بعد';}
export function ageSelector(id='ageRating'){return `<label for="${id}">تصنيف العمل</label><select class="field" id="${id}" required><option value="">اختر التصنيف المناسب</option><option value="general">مناسب للجميع</option></select><p class="muted">تُنشر الأعمال المناسبة للجميع مباشرة، وقصص الأطفال بعد مراجعة الإدارة. يجب أن يلتزم النص والغلاف والصوت والفيديو بقواعد مرآة.</p>`;}
