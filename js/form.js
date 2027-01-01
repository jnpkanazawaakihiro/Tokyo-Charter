// The API recalculates the fare. Only a confirmed, live receipt can trigger measurement.
function campaignId(query,ads) {
  if(!ads)return null;
  const params=new URLSearchParams(query);
  const paid=(params.get('utm_source')||'').toLowerCase()==='google' && /^(cpc|ppc|paidsearch)$/i.test(params.get('utm_medium'));
  return [params.get('gad_campaignid'),params.get('mos_campaign'),paid&&params.get('utm_id')].find(v=>typeof v==='string'&&/^[1-9]\d{0,23}$/.test(v))||null;
}
if(typeof module!=='undefined'&&module.exports)module.exports=campaignId;
else (()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const live=location.origin==='https://medialphaplus.tokyo'&&document.querySelector('meta[name="charter-mode"]').content==='live';
  const endpoint='https://map-operation-system-production.up.railway.app/public/charter/v1';
  const form=$('requestForm'), panels=[form,$('confirmation'),$('done')];
  const stages=document.querySelectorAll('.progress li');
  const {validate,letters,size}=CharterIntake;
  const {render,current,fillCities}=window.charterRoute;
  let stage=0, sending=false, approved='', key='', retryFor='';
  function display(n,focus=true){
    stage=n;
    panels.forEach((p,i)=>{p.hidden=i!==n;});
    stages.forEach((s,i)=>{if(n===i)s.setAttribute('aria-current','step');else s.removeAttribute('aria-current');});
    $('formError').textContent='';
    if(n!==1){approved='';$('reviewText').textContent='';}
    if(focus){
      const el=n===0?$('company'):panels[n];
      el.focus({preventScroll:true});
      $('intake').scrollIntoView({block:'start'});
    }
  }
  function showError(msg){
    $('formError').textContent=msg;
    $('formError').scrollIntoView({block:'center'});
  }
  function canMeasure(){
    try{return window.CharterPreferences?.allowed()===true;}
    catch{return false;}
  }
  function read(){
    const contact=Object.fromEntries(Object.keys(size).map(k=>[k,$(k).value]));
    return {route:current(),contact,agree:$('agree').checked,trap:$('trap').value};
  }
  function check(){
    render();
    const b=read(), data=validate(b);
    if(!data.ok){
      if(stage===1)display(0,false);
      showError(data.message);
      const el=$(data.field);
      if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'center'});}
      return null;
    }
    b.review=data.description;
    return {data,body:JSON.stringify(b)};
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(sending||stage!==0)return;
    const result=check();
    if(!result)return;
    approved=result.body;
    const {contact:c,description,s}=result.data;
    $('reviewText').textContent=[description,'',c.company+'　'+c.name+' 様',c.email,c.phone,'',
      '集荷先　東京都'+s.from+c.pickAddress,'納品先　'+s.pref+s.city+c.dropAddress,'お荷物　'+c.goods+' ／ '+c.volume,
      c.notes?'ご要望　'+c.notes:null].filter(x=>x!==null).join('\n');
    display(1);
  });
  function revision(){
    if(stage===1&&!sending){
      display(0,false);
      $('formError').textContent='内容が変更されました。もう一度ご確認ください。';
    }
  }
  document.addEventListener('route-edit',revision);
  form.addEventListener('input',revision);
  $('backToForm').addEventListener('click',()=>{if(!sending)display(0);});
  const button=$('submitRequest');
  function lock(on){
    sending=on;
    button.disabled=$('backToForm').disabled=on;
    button.textContent=on?'送信しています…':live?'見積りを依頼する':'送信せずにメール例を見る';
    $('confirmation').setAttribute('aria-busy',String(on));
  }
  button.addEventListener('click',async()=>{
    if(stage!==1||sending)return;
    const result=check();
    if(!result)return;
    if(result.body!==approved){revision();return;}
    if(!live){
      const sample=letters(result.data,'DEMO-0001');
      $('doneTitle').textContent='自動メールのプレビュー';
      $('doneBody').textContent='確認用です。送信・広告計測は行っていません。';
      $('customerMail').textContent=sample.recipient.subject+'\n\n'+sample.recipient.body;
      $('officeMail').textContent=sample.office.subject+'\n\n'+sample.office.body;
      $('examples').hidden=false;
      display(2);
      return;
    }
    $('formError').textContent='';
    lock(true);
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000);
    try{
      if(retryFor!==approved){
        key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
        retryFor=approved;
      }
      // Only attach campaign information at dispatch. Changing a preference is not a new quote.
      const ads=canMeasure();
      const campaign=campaignId(location.search,ads);
      const res=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({...JSON.parse(approved),ads,campaign,key}),signal:ctrl.signal});
      const ack=await res.json();
      if(!res.ok){
        if(res.status===429)return showError('送信回数が上限に達しました。時間をおくか、お電話でご相談ください。');
        if(res.status===409&&ack.error==='duplicate')return showError('受付済みの可能性があります。確認メールをご覧いただくか、0120-843-297 にお問い合わせください。');
        if([409,422].includes(res.status)){display(0);return showError(ack.message||'最新の料金とご希望の日時を確認して、もう一度お試しください。');}
        return showError('現在、受付を確認できません。時間をおいて再試行するか、0120-843-297 にご相談ください。');
      }
      if(ack.mode!=='live'||ack.accepted!==true||!/^MOS-[A-F0-9]{24}$/.test(ack.ref))throw Error('No receipt');
      $('doneTitle').textContent='お見積りの依頼を受け付けました';
      $('doneBody').textContent='受付番号　'+ack.ref+'\n\n'+(ack.reply==='sent'?'受付確認メールを送信しました。':'メールの送信を確認できませんでした。再送信せず、受付番号をお控えください。')+
        '\n担当者が運行の可否と正式な料金をご連絡します。配車はまだ確定していません。';
      $('restart').textContent='別の見積りを依頼する';
      if(ads&&canMeasure()){try{window.CharterAds?.success(ack);}catch{/* Measurement cannot change the receipt. */}}
      form.reset();
      key=retryFor='';
      display(2);
    }catch{
      showError('通信が中断され、受付結果を確認できません。同じ内容のまま再試行できます。受付メールが届いた場合は再送信不要です。');
    }finally{clearTimeout(timer);lock(false);}
  });
  $('restart').addEventListener('click',()=>{
    $('examples').hidden=true;
    for(const id of ['doneBody','officeMail','customerMail'])$(id).textContent='';
    display(0,false);
    $('pricing').scrollIntoView({block:'start'});
  });
  if(!live){
    $('demoTools').hidden=false;
    $('sample').addEventListener('click',()=>{
      display(0,false);
      const {nowInJapan,day,shiftDate}=CharterRates;
      let date=shiftDate(nowInJapan().slice(0,10),2);
      for(let i=0;i<10&&(!day(date).workday||!day(shiftDate(date,-1)).workday);i++)date=shiftDate(date,1);
      fillCities('愛知県','名古屋市');
      const sample={origin:'板橋区',weight:'light',dropDate:date,dropTime:'16:00',pickDate:shiftDate(date,-1),pickTime:'17:00',
        company:'株式会社サンプル',name:'見本 太郎',email:'preview@example.invalid',phone:'00000000000',pickAddress:'テスト町1-2',dropAddress:'中区サンプル町3-4',goods:'交換部品',volume:'100サイズ 2箱',notes:''};
      for(const [id,value] of Object.entries(sample))$(id).value=value;
      render();
    });
  }
  lock(false);
  $('review').disabled=false;
})();