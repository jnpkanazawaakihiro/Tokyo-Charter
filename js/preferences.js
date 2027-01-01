'use strict';
// Optional site-wide measurement is independent of the required quotation terms.
function createPreferences(win, doc, now=Date.now) {
  const storageKey='map.charter.measurement.v1', lifetime=180*24*60*60*1000;
  const get=id=>doc.getElementById(id);
  const panel=get('cookieOptions'), edit=get('cookieEdit'), label=get('cookieState');
  const accept=get('cookieAllow'), decline=get('cookieDecline');
  let cached=null, memoryOnly=false, editing=false;
  function read(){
    let item=cached;
    if(!memoryOnly){
      try{item=JSON.parse(win.localStorage.getItem(storageKey));}
      catch{item=null;}
    }
    if(!item||typeof item.allowed!=='boolean'||!Number.isSafeInteger(item.until))return null;
    const t=now();
    if(item.until<=t||item.until>t+lifetime){
      try{win.localStorage.removeItem(storageKey);}catch{}
      cached=null;return null;
    }
    return item.allowed;
  }
  let last;
  function refresh(){
    const allowed=read();
    panel.hidden=!!edit&&!editing&&allowed!==null;
    accept.setAttribute('aria-pressed',String(allowed===true));
    decline.setAttribute('aria-pressed',String(allowed===false));
    label.textContent=allowed===null?'':('現在の選択　'+(allowed?'許可する':'許可しない')+(memoryOnly?'（このページのみ）':''));
    label.hidden=allowed===null;
    if(edit){
      edit.hidden=false;
      edit.setAttribute('aria-expanded',String(!panel.hidden));
    }
    if(allowed!==last){
      last=allowed;
      win.CharterAds?.updateConsent?.(allowed===true);
    }
    return allowed===true;
  }
  function choose(allowed){
    cached={allowed,until:now()+lifetime};
    try{win.localStorage.setItem(storageKey,JSON.stringify(cached));memoryOnly=false;}
    catch{
      memoryOnly=true;
      try{win.localStorage.removeItem(storageKey);}catch{}
    }
    const back=editing;
    editing=false;
    refresh();
    if(edit){
      const feedback=get('cookieFeedback');
      feedback.textContent=(allowed?'計測を許可しました。':'計測を許可しない設定にしました。')+
        (memoryOnly?'このページでのみ有効です。':'');
      if(back)edit.focus();
      else get('pricing').focus({preventScroll:true});
    }
  }
  if(edit)edit.addEventListener('click',()=>{
    editing=true;
    refresh();
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'center'});
  });
  accept.addEventListener('click',()=>choose(true));
  decline.addEventListener('click',()=>choose(false));
  win.addEventListener('storage',event=>{
    if(event.key===storageKey||event.key===null){
      memoryOnly=false;cached=null;editing=false;
      if(edit)get('cookieFeedback').textContent='';
      refresh();
    }
  });
  win.addEventListener('pageshow',refresh);
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
  refresh();
  return {allowed:refresh};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createPreferences;
else window.CharterPreferences=createPreferences(window,document);
