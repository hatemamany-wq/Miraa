package com.miraa.community;

import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.view.Gravity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.startapp.sdk.ads.banner.Banner;
import com.startapp.sdk.ads.banner.BannerListener;
import com.startapp.sdk.adsbase.Ad;
import com.startapp.sdk.adsbase.StartAppAd;
import com.startapp.sdk.adsbase.StartAppSDK;
import com.startapp.sdk.adsbase.adlisteners.AdDisplayListener;
import com.startapp.sdk.adsbase.adlisteners.AdEventListener;

@CapacitorPlugin(name="MiraaAds")
public class MiraaAdsPlugin extends Plugin {
    private static final String APP_ID="211667361";
    private boolean eligible, enabled, initialized, initStarted, prompting, bannerLoaded, loading, adReady, showing, foreground=true, destroyed;
    private long lastAdAt=0;
    private Banner banner;
    private LinearLayout bannerBox;
    private TextView diagnostic;
    private String lastStatus="not-started";
    private final Handler handler=new Handler(Looper.getMainLooper());
    private boolean bannerRetryScheduled;
    private StartAppAd interstitial;
    private PluginCall pending;
    private SharedPreferences prefs(){return getContext().getSharedPreferences("miraa.ads",0);}
    private int dp(int x){return Math.round(x*getContext().getResources().getDisplayMetrics().density);}
    private JSObject state(){JSObject s=new JSObject();s.put("ready",initialized);s.put("test",BuildConfig.DEBUG);s.put("banner",bannerLoaded);s.put("status",lastStatus);return s;}
    private void report(String status){
        lastStatus=status;
        Log.i("MiraaAds",status+"; init="+initialized+"; banner="+bannerLoaded+"; interstitial="+adReady+"; test="+BuildConfig.DEBUG);
        if(diagnostic!=null)diagnostic.setText("اختبار الإعلان: "+status+" | SDK "+(initialized?"✓":"…")+" | بانر "+(bannerLoaded?"✓":"…")+" | ملء الشاشة "+(adReady?"✓":"…"));
        JSObject s=state();s.put("status",status);notifyListeners("status",s);
    }

    @PluginMethod public void configure(PluginCall call){
        getActivity().runOnUiThread(()->{
            eligible=Boolean.TRUE.equals(call.getBoolean("eligible",false));
            enabled=eligible&&Boolean.TRUE.equals(call.getBoolean("visible",true));
            updateBanner();
            if(eligible&&!initStarted){if(prefs().contains("personalized"))initialize();else consent();}
            call.resolve(state());
        });
    }
    @PluginMethod public void privacy(PluginCall call){getActivity().runOnUiThread(()->{if(eligible)consent();call.resolve();});}
    private void consent(){
        if(prompting||destroyed)return;prompting=true;
        new AlertDialog.Builder(getActivity()).setTitle("إعلانات مرآة")
          .setMessage("تستخدم نسخة أندرويد Start.io لعرض الإعلانات وقياسها، وقد تعالج معرّفات الجهاز وبيانات الاستخدام والشبكة. التفاصيل في سياسة الخصوصية داخل مرآة. هل تسمح بتخصيص الإعلانات؟ يمكنك تغيير اختيارك من حسابي.")
          .setPositiveButton("أسمح بالتخصيص",(d,w)->choice(true))
          .setNegativeButton("إعلانات غير مخصصة",(d,w)->choice(false))
          .setOnCancelListener(d->{prompting=false;}).show();
    }
    private void choice(boolean personalized){
        prompting=false;prefs().edit().putBoolean("personalized",personalized).putLong("consentAt",System.currentTimeMillis()).apply();
        StartAppSDK.setUserConsent(getContext(),"pas",prefs().getLong("consentAt",0),personalized);
        if(!initStarted)initialize();else report("consent-updated");
    }
    private void initialize(){
        if(initStarted||destroyed||!eligible)return;initStarted=true;
        ensureBannerBox();
        report("initializing");updateBanner();
        StartAppSDK.setTestAdsEnabled(BuildConfig.DEBUG);
        StartAppSDK.setUserConsent(getContext(),"pas",prefs().getLong("consentAt",0),prefs().getBoolean("personalized",false));
        StartAppAd.disableAutoInterstitial();
        StartAppSDK.initParams(getContext(),APP_ID).setCallback(()->getActivity().runOnUiThread(()->{
            if(destroyed)return;initialized=true;report("ready");createBanner();preload();
        })).init();
        handler.postDelayed(()->{if(!destroyed&&!initialized)report("initialization-timeout");},20000);
    }
    private void ensureBannerBox(){
        if(bannerBox!=null||destroyed)return;
        View web=getBridge().getWebView();ViewGroup parent=(ViewGroup)web.getParent();
        int index=parent.indexOfChild(web);ViewGroup.LayoutParams original=web.getLayoutParams();parent.removeView(web);
        LinearLayout column=new LinearLayout(getContext());column.setOrientation(LinearLayout.VERTICAL);
        parent.addView(column,index,original);column.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        bannerBox=new LinearLayout(getContext());bannerBox.setGravity(Gravity.CENTER);bannerBox.setOrientation(LinearLayout.VERTICAL);bannerBox.setBackgroundColor(0xff0a1124);bannerBox.setVisibility(View.GONE);
        column.addView(bannerBox,new LinearLayout.LayoutParams(-1,-2));
        TextView label=new TextView(getContext());label.setText("إعلان");label.setTextSize(10);label.setTextColor(0xffb5c6dc);label.setGravity(Gravity.CENTER);bannerBox.addView(label,new LinearLayout.LayoutParams(-1,dp(16)));
        if(BuildConfig.DEBUG){diagnostic=new TextView(getContext());diagnostic.setTextSize(11);diagnostic.setTextColor(0xff45e1cb);diagnostic.setGravity(Gravity.CENTER);bannerBox.addView(diagnostic,new LinearLayout.LayoutParams(-1,-2));}
    }
    private void createBanner(){
        if(banner!=null||destroyed)return;
        ensureBannerBox();
        banner=new Banner(getActivity());
        banner.setBannerListener(new BannerListener(){
            public void onReceiveAd(View v){bannerLoaded=true;updateBanner();report("banner-loaded");}
            public void onFailedToReceiveAd(View v){bannerLoaded=false;updateBanner();report("banner-unavailable");scheduleBannerRetry();}
            public void onImpression(View v){report("banner-impression");}
            public void onClick(View v){}
        });
        banner.setAdTag("miraa-banner");
        bannerBox.addView(banner,new LinearLayout.LayoutParams(dp(320),dp(50)));
        report("banner-requested");
        banner.loadAd(320,50);
        updateBanner();
    }
    private void scheduleBannerRetry(){
        if(bannerRetryScheduled||destroyed)return;bannerRetryScheduled=true;
        handler.postDelayed(()->{
            bannerRetryScheduled=false;
            if(destroyed||bannerLoaded||banner==null)return;
            if(eligible&&enabled&&foreground){report("banner-retry");banner.loadAd(320,50);}
            else if(eligible)scheduleBannerRetry();
        },60000);
    }
    private void updateBanner(){
        if(bannerBox==null)return;
        boolean allowed=enabled&&foreground&&!destroyed;
        boolean visible=allowed&&bannerLoaded;
        bannerBox.setVisibility((visible||(BuildConfig.DEBUG&&allowed))?View.VISIBLE:View.GONE);
        if(banner!=null&&bannerLoaded){if(visible)banner.showBanner();else banner.hideBanner();}
        if(allowed&&initialized&&banner!=null&&!bannerLoaded)scheduleBannerRetry();
    }
    private void preload(){
        if(!initialized||loading||destroyed||!eligible)return;loading=true;adReady=false;report("interstitial-requested");
        interstitial=new StartAppAd(getActivity());interstitial.loadAd(new AdEventListener(){
            public void onReceiveAd(Ad ad){loading=false;adReady=true;report("interstitial-loaded");}
            public void onFailedToReceiveAd(Ad ad){loading=false;report("interstitial-unavailable");}
        });
    }
    @PluginMethod public void show(PluginCall call){getActivity().runOnUiThread(()->{
        String reason=call.getString("reason","");
        if(!reason.equals("video")&&!reason.equals("story")){call.reject("Invalid placement");return;}
        if(!eligible||!enabled||!initialized||!foreground||showing||destroyed||System.currentTimeMillis()-lastAdAt<60000){JSObject s=new JSObject();s.put("shown",false);call.resolve(s);return;}
        if(interstitial==null||!adReady){if(!loading)preload();JSObject s=new JSObject();s.put("shown",false);call.resolve(s);return;}
        showing=true;adReady=false;pending=call;
        boolean accepted=interstitial.showAd(new AdDisplayListener(){
            public void adDisplayed(Ad ad){lastAdAt=System.currentTimeMillis();report("interstitial-displayed");}
            public void adHidden(Ad ad){complete(true);}
            public void adClicked(Ad ad){}
            public void adNotDisplayed(Ad ad){complete(false);}
        });
        if(!accepted)complete(false);
    });}
    private void complete(boolean shown){
        if(!showing)return;showing=false;
        if(pending!=null){JSObject s=new JSObject();s.put("shown",shown);pending.resolve(s);pending=null;}
        preload();
    }
    @Override protected void handleOnPause(){foreground=false;updateBanner();}
    @Override protected void handleOnResume(){foreground=true;updateBanner();}
    @Override protected void handleOnDestroy(){destroyed=true;enabled=false;handler.removeCallbacksAndMessages(null);updateBanner();if(pending!=null){pending.resolve();pending=null;}if(bannerBox!=null)bannerBox.removeAllViews();}
}
