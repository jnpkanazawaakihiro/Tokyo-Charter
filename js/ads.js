// Conversion target shared by the existing MAP lead forms. No form data is forwarded.
function makeCharterAds({active, loadTag, event, allowed}) {
  let loaded=false;
  const seen=new Set();
  function enabled(){return active && allowed()===true;}
  function start(){
    if(!enabled())return false;
    if(!loaded){loadTag();loaded=true;}
    return true;
  }
  function success(result){
    if(!result || result.mode!=='live'||result.accepted!==true||result.measure!==true||
       !/^MOS-[A-F0-9]{24}$/.test(result.ref)||seen.has(result.ref)||!start())return false;
    seen.add(result.ref);
    event('event','conversion',{send_to:'AW-16540234234/MhdjCJmNsZUcEPrj_849',transaction_id:result.ref});
    return true;
  }
  function activity(action){
    if(!loaded||!enabled()||!['estimate_start','phone_click','quote_open','route_select','form_review'].includes(action))return;
    event('event','map_charter_'+action,{lp_site:'charter',lp_action:action});
  }
  function updateConsent(allow){
    if(!loaded)return;
    const flag=allow?'granted':'denied';
    event('consent','update',{ad_storage:flag,ad_user_data:flag,ad_personalization:'denied',analytics_storage:'denied'});
  }
  return {activity,success,updateConsent};
}
if(typeof module!=='undefined' && module.exports)module.exports=makeCharterAds;
else {
  const active=location.origin==='https://medialphaplus.tokyo' && document.querySelector('meta[name="charter-mode"]').content==='live';
  function gtag(){(window.dataLayer=window.dataLayer||[]).push(arguments);}
  window.CharterAds=makeCharterAds({active,event:gtag,allowed:()=>window.CharterPreferences?.allowed()===true,
    loadTag(){
      window.gtag=gtag;
      gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});
      gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted'});
      gtag('js',new Date());
      gtag('set','allow_enhanced_conversions',false);
      gtag('config', 'AW-16540234234', {allow_ad_personalization_signals:false,send_page_view:false});
      const tag=document.createElement('script');
      tag.async=true;tag.src='https://www.googletagmanager.com/gtag/js?id=AW-16540234234';
      document.head.append(tag);
    }});
}
