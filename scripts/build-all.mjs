import {cp,mkdir,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-community.mjs'],{stdio:'inherit'});
// Root source files are authoritative. All deployment copies are generated here.
execFileSync(process.execPath,['scripts/build-mobile.mjs'],{stdio:'inherit'});
const webFiles=['incoming-share.js','index.html','app.js','community-gateway.js','launch-config.js','feed-order.js','video-feed.js','ad-policy.js','launch-community.js','launch-activity.js','media-gateway.js','age-policy.js','publication-policy.js','community-ui.js','firebase-config.js','manifest.webmanifest','media-utils.js','reading-tracker.js','reward-metrics.mjs','story-share.js','video-share.js','video-brand.js','competitions-ui.js','chess-ui.js','chess-pieces.js','daily-games-ui.js','live-chess-ui.js','competition-calendar.mjs','support.html','privacy.html','delete-account.html'];
await mkdir('public',{recursive:true});
for(const f of webFiles)await cp(f,`public/${f}`);
for(const f of ['assets','vendor'])await cp(f,`public/${f}`,{recursive:true});
await cp('competition-calendar.mjs','functions/competition-calendar.mjs');await cp('reward-metrics.mjs','functions/reward-metrics.mjs');await cp('reward-metrics.mjs','admin-app/reward-metrics.mjs');
for(const dir of ['android/app/src/main/assets/public','ios/App/App/public']){
 await rm(dir,{recursive:true,force:true});await mkdir(dir,{recursive:true});await cp('native-web',dir,{recursive:true});
}
await cp('admin-app','public/admin-app',{recursive:true});
console.log('Updated web, Android and iOS from the same source.');
