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
  return {activity,success};
}
if(typeof module!=='undefined' && module.exports)module.exports=makeCharterAds;
else {
  const active=location.origin==='https://medialphaplus.tokyo' && document.querySelector('meta[name="charter-mode"]').content==='live';
  function gtag(){(window.dataLayer=window.dataLayer||[]).push(arguments);}
  window.CharterAds=makeCharterAds({active,event:gtag,allowed:()=>document.getElementById('ads').checked,
    loadTag(){
      window.gtag=gtag;
      gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'denied',analytics_storage:'denied'});
      gtag('js',new Date());
      gtag('set','allow_enhanced_conversions',false);
      gtag('config', 'AW-16540234234');
      const tag=document.createElement('script');
      tag.async=true;tag.src='https://www.googletagmanager.com/gtag/js?id=AW-16540234234';
      document.head.append(tag);
    }});
}
