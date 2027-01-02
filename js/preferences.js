'use strict';
// The quote page reads the same versioned preference as the separate privacy page.
function createPreferences(win, doc, now=Date.now) {
  const storageKey='map.charter.measurement.v1', lifetime=180*24*60*60*1000;
  const get=id=>doc.getElementById(id);
  const panel=get('cookieOptions'), label=get('cookieState');
  const accept=get('cookieAllow'), decline=get('cookieDecline');
  const settings=!!(panel&&label&&accept&&decline);
  let last;
  function read(){
    try{
      const item=JSON.parse(win.localStorage.getItem(storageKey));
      if(!item||typeof item.allowed!=='boolean'||!Number.isSafeInteger(item.until))return null;
      const t=now();
      if(item.until<=t||item.until>t+lifetime){
        win.localStorage.removeItem(storageKey);
        return null;
      }
      return item.allowed;
    }catch{return null;}
  }
  function refresh(){
    const allowed=read();
    if(settings){
      panel.hidden=false;
      accept.setAttribute('aria-pressed',String(allowed===true));
      decline.setAttribute('aria-pressed',String(allowed===false));
      label.textContent=allowed===null?'未選択（計測は無効です）':'現在の選択　'+(allowed?'許可する':'許可しない');
    }
    if(allowed!==last){
      last=allowed;
      win.CharterAds?.updateConsent?.(allowed===true);
    }
    return allowed===true;
  }
  if(settings){
    function choose(allowed){
      try{win.localStorage.setItem(storageKey,JSON.stringify({allowed,until:now()+lifetime}));}
      catch{
        try{win.localStorage.removeItem(storageKey);}catch{}
      }
      refresh();
      if(read()!==allowed)label.textContent='設定を保存できません。ブラウザのサイトデータ設定をご確認ください。';
    }
    accept.addEventListener('click',()=>choose(true));
    decline.addEventListener('click',()=>choose(false));
  }
  win.addEventListener('storage',event=>{
    if(event.key===storageKey||event.key===null)refresh();
  });
  win.addEventListener('pageshow',refresh);
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
  refresh();
  return {allowed:refresh};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createPreferences;
else window.CharterPreferences=createPreferences(window,document);
