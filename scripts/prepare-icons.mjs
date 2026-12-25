import sharp from 'sharp';
import {writeFile,readdir,rm} from 'node:fs/promises';
const original='assets/miraa-icon.png';
await sharp(original).resize(1024,1024,{fit:'contain',background:'#0a1124'}).flatten({background:'#0a1124'}).png().toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
for(const [density,size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192}))for(const name of ['ic_launcher','ic_launcher_round','ic_launcher_foreground'])await sharp(original).resize(size,size,{fit:'contain',background:'#0a1124'}).flatten({background:'#0a1124'}).png().toFile(`android/app/src/main/res/mipmap-${density}/${name}.png`);
// Remove the template adaptive icon so Android uses Miraa's original logo.
for(const name of ['ic_launcher.xml','ic_launcher_round.xml'])await rm(`android/app/src/main/res/mipmap-anydpi-v26/${name}`,{force:true});
const splash=await sharp(original).resize(460,460,{fit:'contain',background:'#0a1124'}).png().toBuffer();
const launch=await sharp({create:{width:2732,height:2732,channels:3,background:'#0a1124'}}).composite([{input:splash,gravity:'centre'}]).png().toBuffer();
for(const file of await readdir('ios/App/App/Assets.xcassets/Splash.imageset'))if(file.endsWith('.png'))await writeFile(`ios/App/App/Assets.xcassets/Splash.imageset/${file}`,launch);
for(const folder of await readdir('android/app/src/main/res'))if(folder.startsWith('drawable')){const file=`android/app/src/main/res/${folder}/splash.png`;try{const meta=await sharp(file).metadata();const side=Math.round(Math.min(meta.width,meta.height)*.24);await sharp({create:{width:meta.width,height:meta.height,channels:3,background:'#0a1124'}}).composite([{input:await sharp(original).resize(side,side).png().toBuffer(),gravity:'centre'}]).png().toFile(file+'.new');await rm(file);await (await import('node:fs/promises')).rename(file+'.new',file);}catch(e){if(e.code!=='ENOENT'&&!e.message.includes('Input file is missing'))throw e;}}
