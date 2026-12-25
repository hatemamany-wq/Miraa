'use strict';
function cents(value){if(!Number.isSafeInteger(value)||value<=0||value>100000000)throw Error('المبلغ يجب أن يكون عدد سنتات صحيحًا وموجبًا');return value;}
function readingIncrement(previous,now,sessionId,storyId){
  const gap=now-(previous.lastAt||0);
  return previous.sessionId===sessionId&&previous.storyId===storyId&&gap>=15000&&gap<=45000?Math.floor(gap/1000):0;
}
function settle(reward,balance){
  if(!reward||reward.status!=='approved')throw Error('المكافأة غير معتمدة أو سبق تسجيل دفعها');
  cents(reward.amountCents);if(!Number.isSafeInteger(balance)||balance<reward.amountCents)throw Error('رصيد صندوق المكافآت لا يكفي');
  return balance-reward.amountCents;
}
module.exports={cents,readingIncrement,settle};
