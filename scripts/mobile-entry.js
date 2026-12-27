import {Capacitor,registerPlugin} from '@capacitor/core';
import {startNativeAds} from '../ad-policy.js';
import {App} from '@capacitor/app';
import {Keyboard} from '@capacitor/keyboard';
import {StatusBar,Style} from '@capacitor/status-bar';
import '../app.js';
if(Capacitor.isNativePlatform()){
 if(Capacitor.getPlatform()==='android')startNativeAds(registerPlugin('MiraaAds'));
 document.documentElement.classList.add('native');
 App.addListener('backButton',()=>window.dispatchEvent(new Event('miraa:native-back')));
 App.addListener('appStateChange',({isActive})=>{
  window.MIRAA_NATIVE_ACTIVE=isActive;window.dispatchEvent(new Event('miraa:native-active'));
  if(!isActive)document.querySelectorAll('video').forEach(v=>v.pause());
 });
 App.addListener('appUrlOpen',({url})=>{try{const u=new URL(url);if(u.protocol==='miraa:'&&u.hostname==='story'){location.hash='story='+encodeURIComponent(u.pathname.slice(1));}}catch{}});
 if(Capacitor.getPlatform()==='ios'){
  Keyboard.addListener('keyboardWillShow',()=>document.documentElement.classList.add('keyboard-open'));
  Keyboard.addListener('keyboardWillHide',()=>document.documentElement.classList.remove('keyboard-open'));
 }
 StatusBar.setStyle({style:Style.Dark}).catch(()=>{});
}
import {Share} from '@capacitor/share';
import {Filesystem,Directory} from '@capacitor/filesystem';
if(Capacitor.isNativePlatform()){
 if(Capacitor.getPlatform()==='android')startNativeAds(registerPlugin('MiraaAds'));
 Filesystem.rmdir({path:'share',directory:Directory.Cache,recursive:true}).catch(()=>{});
 window.MIRAA_SHARE_FILE=async(file,options)=>{
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
  const extension=file.type==='video/mp4'?'mp4':'png';
  const path=`share/miraa-${crypto.randomUUID()}.${extension}`;
  const saved=await Filesystem.writeFile({path,data,directory:Directory.Cache,recursive:true});
  await Share.share({...options,files:[saved.uri]}); // Keep until next app launch so the receiving app can read it.
 };
 window.MIRAA_SHARE_LINK=options=>Share.share(options);
}
