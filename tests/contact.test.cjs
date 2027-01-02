const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rates=require('../js/rates.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source=read('index.html');
// UI event and link contract using isolated test doubles. No network, mail or analytics requests.
class Field {
  constructor(id) {
    Object.assign(this,{id,value:'',events:{},textContent:'',dataset:{},children:[],classList:{toggle(){}}});
  }
  append(node) { this.children.push(node); }
  add(option) { this.append(option); if(this.children.length===1)this.value=option.value; }
  replaceChildren(){this.children=[];this.value='';}
  querySelector(selector){return this[selector]??=new Field(selector);}
  setAttribute(key,value){this[key]=value;}
  addEventListener(event,fn){(this.events[event]??=[]).push(fn);}
  fire(event,target=this){return Promise.all((this.events[event]||[]).map(fn=>fn({target,preventDefault(){}})));}
  dispatchEvent(event){return this.fire(event.type);}
  focus(){}
  scrollIntoView(){}
  reset(){}
  removeAttribute(key){delete this[key];}
  getBoundingClientRect(){return {top:200};}
}

const intake=require('../js/intake');
const makeAds=require('../js/ads');
const campaignId=require('../js/form');
const ref='MOS-'+'A'.repeat(24);
function load({live=true,accepted=true,failOnce=false}={}) {
  const dom=Object.fromEntries([...source.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Field(id)]));
  const inputs=new Field('inputs'),doc=new Field('document'),win=new Field('window');
  dom.weight.value='light';
  dom.agree.checked=false;
  const cityLinks=[...source.matchAll(/data-pref="([^"]+)" data-city="([^"]+)"/g)].map(([,pref,city])=>Object.assign(new Field(city),{dataset:{pref,city}}));
  Object.assign(doc,{getElementById:id=>dom[id],createElement:t=>new Field(t),querySelector:s=>s==='.inputs'?inputs:{content:'live'},querySelectorAll:s=>s==='[data-city]'?cityLinks:[new Field(),new Field(),new Field()]});
  const calls=[],events=[];
  const saved=new Map();
  win.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  const createPreferences=require('../js/preferences');
  win.CharterPreferences=createPreferences(win,doc);
  // The privacy page is separate from the form. Only the browser's saved preference is shared.
  const policy=Object.fromEntries([...read('privacy.html').matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Field(id)]));
  const policyWin=new Field('policyWindow'),policyDoc=new Field('policyDocument');
  policyDoc.getElementById=id=>policy[id];
  Object.defineProperty(policyWin,'localStorage',{get:()=>win.localStorage});
  createPreferences(policyWin,policyDoc);
  async function choose(value){
    await (value?policy.cookieAllow:policy.cookieDecline).fire('click');
    for(const fn of win.events.storage||[])fn({key:'map.charter.measurement.v1'});
  }
  win.CharterAds=makeAds({active:live,allowed:()=>win.CharterPreferences.allowed(),loadTag(){events.push('tag');},event(...a){events.push(a);}});
  const localRates={...rates,nowInJapan:()=> '2027-01-02T08:00'};
  const context={CharterRates:localRates,CharterIntake:{...intake,validate:b=>intake.validate(b,localRates.nowInJapan())},document:doc,window:win,Option:class {constructor(label,value){Object.assign(this,{label,value});}},
    location:{search:'?gad_campaignid=456',origin:live?'https://medialphaplus.tokyo':'null'},navigator:{clipboard:{async writeText(){}}},Event,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,AbortController,setTimeout,clearTimeout,
    fetch:async(url,init)=>{
      const b=JSON.parse(init.body);
      calls.push({url,init,b});
      if(failOnce&&calls.length===1)throw Error('Timeout');
      return {ok:accepted,status:accepted?201:503,json:async()=>({accepted,ref,mode:'live',measure:b.ads,reply:'sent'})};
    }};
  vm.runInNewContext(read('js/main.js'),context);
  vm.runInNewContext(read('js/form.js'),context);
  const change=(name,value)=>{dom[name].value=value;return inputs.fire('change',dom[name]);};
  async function fill(ads=true){
    await change('dropDate','2027-01-16');
    await change('dropTime','16:00');
    await dom.prevPickup.fire('click');
    await change('origin','板橋区');
    const sample={name:'テスト',phone:'00000000000',email:'demo@example.invalid',company:'テスト企業',goods:'部品',volume:'1箱',pickAddress:'テスト1',dropAddress:'テスト2'};
    for(const [id,v] of Object.entries(sample))dom[id].value=v;
    dom.agree.checked=true;
    if(ads!==null)await choose(ads);
  }
  const review=()=>dom.requestForm.fire('submit');
  const submit=()=>dom.submitRequest.fire('click');
  return {dom,policy,choose,change,cityLinks,calls,events,fill,review,submit,win,doc,context};
}
test('前日集荷の補助、料金と休日の連動、変更後に再確認',async()=>{
  const {dom,change,cityLinks,fill,review,submit,calls}=load();
  assert.equal(dom.total.textContent,'35,000円');
  assert.equal(dom.pickTime.children.length,97);
  await fill();assert.equal(dom.pickDay.textContent,'（金）');
  assert.equal(dom.dropDay.textContent,'（土）');
  assert.equal(dom.pickTime.value,'17:00');
  await review();
  assert.match(dom.reviewText.textContent,/追加料金 0円/);
  await cityLinks[4].fire('click');
  assert.equal(dom.confirmation.hidden,true);
  await submit();
  assert.equal(calls.length,0);
  assert.equal(dom.total.textContent,'52,000円');
  await change('dropDate','2027-01-18');
  assert.equal(dom.pickDate.value,'2027-01-17');
  assert.equal(dom.prevBadge.textContent,'要相談');
  assert.equal(dom.total.textContent,'集荷は要相談');
  await dom.samePickup.fire('click');
  assert.equal(dom.pickTime.value,'08:00');
  assert.equal(dom.total.textContent,'52,000円');
});
test('二重押下の抑止・同意済み送信完了のみ受付番号で計測',async()=>{
  const {dom,calls,events,fill,review,submit}=load();
  await fill();await review();assert.equal(events.length,0);
  await Promise.all([submit(),submit()]);
  assert.equal(calls.length,1);
  const {b,init}=calls[0];
  assert.equal(b.campaign,'456');assert.equal(init.credentials,'omit');
  assert.match(b.key,/^[0-9a-f]{32}$/);
  assert.equal(b.review,intake.validate(b,'2027-01-02T08:00').description);
  assert.equal(dom.done.hidden,false);
  assert.match(dom.doneBody.textContent,/受付番号/);
  assert.deepEqual(events,['tag',['event','conversion',{send_to:'AW-16540234234/MhdjCJmNsZUcEPrj_849',transaction_id:ref}]]);
});
test('同意なし・通信エラー・テストプレビューに広告計測なし',async()=>{
  for(const options of [{live:false},{accepted:false},{live:true}]){
    const {calls,events,fill,review,submit,dom}=load(options);
    await fill(options.live!==true);await review();await submit();
    assert.equal(events.length,0);
    if(options.live===false){
      assert.equal(calls.length,0);assert.match(dom.customerMail.textContent,/配車・ご予約は確定していません/);
      assert.match(dom.officeMail.textContent,/テスト企業/);
    }else if(options.live)assert.equal(calls[0].b.campaign,null);
    else assert.match(dom.formError.textContent,/受付を確認/);
  }
});
test('応答喪失時には同一キーで再試行',async()=>{
  const {calls,events,fill,review,submit}=load({failOnce:true});
  await fill();await review();await submit();assert.equal(events.length,0);
  await submit();assert.equal(calls.length,2);
  assert.equal(calls[0].b.key,calls[1].b.key);assert.equal(events.length,2);
});
test('日祝の個別見積りは自動返信に確定金額を含めない',async()=>{
  const {fill,change,review,submit,dom}=load({live:false});
  await fill();await change('dropDate','2027-01-17');await review();await submit();
  assert.match(dom.customerMail.textContent,/個別見積り/);
  assert.doesNotMatch(dom.customerMail.textContent,/35,000/);
  assert.match(dom.officeMail.textContent,/日曜・祝日の納品/);
});
test('広告の重複・テスト・無効ID・個人情報を除外',()=>{
  const events=[];
  const ads=makeAds({active:true,allowed:()=>true,loadTag(){},event(...a){events.push(a);}});
  const ok={accepted:true,mode:'live',measure:true,ref,email:'test@example.invalid'};
  for(const item of [{mode:'test'},{measure:false},{ref:'invalid'},{accepted:false}])assert.equal(ads.success({...ok,...item}),false);
  assert.equal(ads.success(ok),true);assert.equal(ads.success(ok),false);
  assert.equal(events.length,1);assert.doesNotMatch(JSON.stringify(events),/@/);
  assert.equal(campaignId('?mos_campaign=42',true),'42');
  assert.equal(campaignId('?gad_campaignid=42',false),null);
  assert.equal(campaignId('?utm_source=google&utm_medium=cpc&utm_id=11',true),'11');
  assert.equal(campaignId('?mos_campaign=unverified',true),null);
});

test('見積依頼はポリシーの同意1つのみ。広告欄・確認表示なし',async()=>{
  const markup=source.match(/<form id="requestForm"[\s\S]*?<\/form>/)[0];
  assert.equal((markup.match(/type="checkbox"/g)||[]).length,1);
  assert.match(markup,/id="agree"[^>]* required/);
  assert.match(markup,/href="privacy.html"[^>]*>プライバシーポリシー<\/a>/);
  assert.doesNotMatch(markup,/Google|Cookie|広告|id="ads"/);
  assert.match(read('privacy.html'),/id="measurement"/);
  const a=load();
  await a.fill(true);a.dom.agree.checked=false;
  await a.review();await a.submit();
  assert.equal(a.calls.length,0);
  a.dom.agree.checked=true;
  await a.review();
  assert.doesNotMatch(a.dom.reviewText.textContent,/計測|広告|Google|同意しない/);
});
test('選択しなくても依頼完了。広告タグとキャンペーンを送信しない',async()=>{
  for(const state of [null,false]){
    const a=load();await a.fill(state);await a.review();await a.submit();
    assert.equal(a.dom.done.hidden,false);
    assert.equal(a.calls[0].b.agree,true);
    assert.equal(a.calls[0].b.ads,false);
    assert.equal(a.calls[0].b.campaign,null);
    assert.deepEqual(a.events,[]);
  }
});
test('見積確認後の選択変更で入力を失わず、送信時の選択を反映',async()=>{
  for(const optIn of [true,false]){
    const a=load();await a.fill(!optIn);await a.review();
    await a.choose(optIn);
    assert.equal(a.policy.cookieOptions.hidden,false);
    assert.equal(a.dom.cookieOptions,undefined);
    assert.equal(a.dom.confirmation.hidden,false);
    await a.submit();
    assert.equal(a.calls[0].b.ads,optIn);
    assert.equal(a.calls[0].b.campaign,optIn?'456':null);
    assert.equal(a.events.length,optIn?2:0);
  }
});
test('受付応答を待つ間に許可が取り消された場合も成果計測を停止',async()=>{
  const a=load();await a.fill();await a.review();
  const inflight=a.submit();
  await a.choose(false);
  await inflight;
  assert.equal(a.dom.done.hidden,false);
  assert.equal(a.calls[0].b.ads,true);
  assert.deepEqual(a.events,[]);
});
test('選択はブラウザ内のみで、有効期限・別タブでの変更・拒否を反映',async()=>{
  const createPreferences=require('../js/preferences');
  let t=Date.now();
  const a=load();
  await a.fill(true);
  const b=load();
  b.win.localStorage=a.win.localStorage;
  const prefs=createPreferences(b.win,b.doc,()=>Math.max(Date.now(),t));
  assert.equal(prefs.allowed(),true);
  assert.equal(b.dom.cookieOptions,undefined);
  await a.choose(false);
  assert.equal(prefs.allowed(),false);
  await a.choose(true);
  assert.equal(prefs.allowed(),true);
  t=Date.now()+180*86400000+1;
  assert.equal(prefs.allowed(),false);
  assert.equal(b.dom.cookieOptions,undefined);
  assert.equal(a.win.CharterPreferences.allowed(),false);
});
test('設定を保存できない場合も未計測で依頼を継続',async()=>{
  for(const optIn of [true,false,null]){
    const a=load();
    Object.defineProperty(a.win,'localStorage',{get(){throw Error('storage unavailable');}});
    await a.fill(optIn);await a.review();await a.submit();
    assert.equal(a.calls[0].b.ads,false);
    assert.equal(a.dom.done.hidden,false);
    assert.equal(a.events.length,0);
    if(optIn!==null)assert.match(a.policy.cookieState.textContent,/保存できません/);
  }
});
test('Googleタグの実装は同意済みの本番受付でのみ読み込み、受付番号で重複防止',async()=>{
  for(const state of [true,false,null]){
    const a=load();
    const loaded=[];
    a.doc.head={append:tag=>loaded.push(tag.src)};
    vm.runInNewContext(read('js/ads.js'),a.context);
    await a.fill(state);await a.review();
    assert.equal(loaded.length,0);
    await a.submit();
    if(!state){
      assert.equal(loaded.length,0);assert.equal(a.win.dataLayer,undefined);
      continue;
    }
    assert.deepEqual(loaded,['https://www.googletagmanager.com/gtag/js?id=AW-16540234234']);
    assert.equal(a.win.CharterAds.success({accepted:true,ref,mode:'live',measure:true}),false);
    const entries=a.win.dataLayer.map(x=>Array.from(x));
    assert.equal(entries[0][2].ad_storage,'denied');
    assert.equal(entries[1][2].ad_storage,'granted');
    assert.equal(entries[0][2].ad_personalization,'denied');
    const conversions=entries.filter(x=>x[1]==='conversion');
    assert.equal(conversions.length,1);
    assert.equal(conversions[0][2].transaction_id,ref);
    assert.equal(conversions[0][2].send_to,'AW-16540234234/MhdjCJmNsZUcEPrj_849');
    assert.doesNotMatch(JSON.stringify(entries),/example.invalid|テスト企業|00000000000|1箱|部品/);
    await a.choose(false);
    assert.equal(a.win.dataLayer.at(-1)[2].ad_user_data,'denied');
    assert.equal(a.win.dataLayer.at(-1)[2].ad_storage,'denied');
    assert.equal(a.win.CharterAds.success({accepted:true,ref:'MOS-'+'B'.repeat(24),mode:'live',measure:true}),false);
  }
});

test('見積ページには同意の帯を表示せず、フッターからのみ設定ページを案内する',()=>{
  assert.doesNotMatch(source,/cookieOptions|cookieAllow|cookieDecline|cookieEdit|許可する|許可しない|Google広告の効果測定/);
  assert.match(source,/<footer>[\s\S]+href="privacy.html#settings"[^>]*>Cookie設定<\/a>/);
  assert.match(source,/id="pricing"[^>]*>\s*<div class="eyebrow">QUICK ESTIMATE/);
  const a=load();
  assert.equal(a.win.CharterPreferences.allowed(),false);
  assert.equal(a.dom.cookieOptions,undefined);
  assert.equal(a.policy.cookieOptions.hidden,false);
  assert.match(read('privacy.html'),/<section id="settings">/);
});
test('既存の許可・拒否を保持し、破損した設定を許可とみなさない',async()=>{
  for(const allowed of [true,false,'yes',null]){
    const a=load();
    const key='map.charter.measurement.v1';
    a.win.localStorage.setItem(key,JSON.stringify({allowed,until:Date.now()+86400000}));
    await a.fill(null);await a.review();await a.submit();
    assert.equal(a.calls[0].b.ads,allowed===true);
    assert.equal(a.calls[0].b.campaign,allowed===true?'456':null);
    assert.equal(a.events.length,allowed===true?2:0);
  }
});
