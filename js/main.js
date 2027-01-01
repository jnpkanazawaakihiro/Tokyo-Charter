(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {origin, destinations, estimate, nowInJapan, day, quote} = CharterRates;
  const amount = value => value.toLocaleString('ja-JP')+'円';
  const text = (id, content) => { $(id).textContent=content; };
  const option = (el, label, value=label) => el.add(new Option(label, value));
  const pad = n => String(n).padStart(2, '0');
  const times = Array.from({length:96}, (_, i) => pad(Math.floor(i/4))+':'+pad(i%4*15));
  const track=action=>window.CharterAds?.activity(action);
  document.addEventListener('click', event => {
    const link=event.target.closest('a[href]');
    if(link?.protocol==='tel:')track('phone_click');
    if(link?.id==='next')track('quote_open');
  },true);
  for (const field of ['pickTime','dropTime']) {
    option($(field),'時刻を選択','');
    for (const time of times) option($(field),time);
  }
  // A date is never assumed to be a reservation or silently copied after the user edits it.
  const group = (selector, name, values) => {
    if (!values.length) return;
    const optgroup=document.createElement('optgroup');
    optgroup.label=name;
    for (const value of values) optgroup.append(new Option(value, value));
    $(selector).append(optgroup);
  };
  const byZone = (table, fee) => [...table].filter(([,rate])=>rate===fee).map(([place])=>place);
  option($('origin'),'東京23区内（区未定）','東京23区内');
  group('origin','東京23区',byZone(origin,0).slice(1));
  group('origin','多摩地域 ＋2,000円',byZone(origin,2000));
  group('origin','多摩地域 ＋4,000円',byZone(origin,4000));
  group('origin','個別見積り',byZone(origin,null));
  for (const place of destinations.keys()) option($('pref'),place);
  function fillCities(pref, choice='') {
    $('pref').value=pref;
    $('city').replaceChildren();
    option($('city'),'市町村を選択','');
    const table=destinations.get(pref);
    if (!table) return;
    for (const cost of [...new Set(table.values())].sort((a,b)=>(a??Infinity)-(b??Infinity))) {
      group('city',cost===null ? '個別見積り' : '基本運賃 '+amount(cost),byZone(table,cost));
    }
    $('city').value=choice;
  }
  fillCities('愛知県','名古屋市');
  for (const link of document.querySelectorAll('[data-city]')) {
    const {pref, city}=link.dataset;
    link.querySelector('strong').textContent=estimate('東京23区内',pref,city,'light').net.toLocaleString('ja-JP');
    link.addEventListener('click',()=>{
      fillCities(pref,city);
      document.dispatchEvent(new Event('route-edit'));
      render();
      track('route_select');
    });
  }
  function dayText(iso, slot) {
    const info=day(iso);
    text(slot,info?'（'+info.label+'）':'');
    $(slot).classList.toggle('special',Boolean(info && !info.workday));
    return (info ? iso.replaceAll('-','/')+'（'+info.label+'）' : '日付未定');
  }
  const getValues = () => Object.fromEntries(['pickDate','pickTime','dropDate','dropTime','origin','pref','city','weight'].map(k=>[k,$(k).value]));
  function updateQuickLink() {
    const box=$('pricing').getBoundingClientRect();
    const showResult=box.top<=165 && $('result').getBoundingClientRect().top>120;
    const state=$('output').dataset.state;
    const label=state==='invalid'?'入力を確認':state==='manual'?'個別見積り':(state==='reference'?'参考 ':'概算 ')+$('total').textContent;
    text('quickText',showResult?label:'料金を試算する');
    $('quick').setAttribute('href',showResult?'#result':'#pricing');
  }
  window.addEventListener('scroll',updateQuickLink,{passive:true});
  window.addEventListener('resize',updateQuickLink);

  function current(){
    const values=getValues();
    values.from=values.origin;
    delete values.origin;
    return values;
  }
  function render() {
    const values=getValues();
    const now=nowInJapan();
    $('pickDate').min=now.slice(0,10);
    $('dropDate').min=now.slice(0,10);
    dayText(values.pickDate,'pickDay');
    dayText(values.dropDate,'dropDay');
    const q=quote({...values,from:values.origin},now);
    const invalid=q.status==='invalid', manual=q.status==='manual', reference=q.status==='reference';
    const priced=!invalid && !manual;
    const previous=CharterRates.shiftDate(values.dropDate,-1);
    const tooLate=previous && previous+'T23:45'<now;
    $('prevPickup').disabled=!previous||!!tooLate;
    $('samePickup').disabled=!previous||values.dropDate+'T11:45'<now;
    const consult=!!previous&&!day(previous).workday;
    text('prevBadge',!previous?'17時〜':tooLate?'受付終了':consult?'要相談':'追加0円');
    text('pickTip',!previous?'納品日を先に選ぶと、集荷日時を簡単に入力できます。':tooLate?'この納品日の前日集荷は受付時間を過ぎています。':previous.slice(5).replace('-','/')+'（'+day(previous).label+'）'+(consult?'の集荷は別途ご相談ください。':'17:00以降の集荷は追加0円です。'));
    $('prevLine').hidden=!q.freePickup;
    const to=values.pref+(values.city||'（市町村未選択）');
    const from=values.origin==='東京23区内'?values.origin:'東京都'+values.origin;
    text('from',values.origin);
    text('to',values.city || values.pref);
    $('output').dataset.state=q.status;
    $('details').hidden=!priced;
    $('next').hidden=invalid;
    text('feedback','');
    text('areaError','');
    text('status',invalid?'入力の確認':manual?'ご希望の条件':reference?'基本枠の参考料金（税抜）':'概算料金（税抜）');
    text('total',invalid?'条件をご確認ください':manual?(q.reasons.length===1 && q.reasons[0].includes('要相談')?'集荷は要相談':'個別見積り'):amount(q.net));
    text('tax',priced?'税込 '+amount(q.gross):'');
    let message='';
    if (invalid) message=q.message;
    else if (manual) message=q.reasons.join(' ／ ')+'。運行可否と料金を担当者がご案内します。';
    else if (reference) message='希望日時をすべて選ぶと、基本枠の対象か確認できます。';
    else message='基本料金の対象です。ご希望の到着時刻に間に合うか、担当者が移動時間を確認します。';
    if(q.freePickup) message='前日集荷の追加料金は0円です。'+message;
    text('message',message);
    text('timeError',invalid && values.city ? message : '');
    for (const k of ['base','pickup','cargo']) text(k,priced?amount(q[k]):'');
    text('summary',CharterIntake.summary(current(),q));
    $('copy').hidden=invalid;
    text('pickupPrefix',from);
    text('dropPrefix',to);
    const missing=!values.pickDate||!values.pickTime||!values.dropDate||!values.dropTime;
    const prompt=invalid?q.message:missing?'ご希望の集荷・納品日時を選択してください。':values.origin==='東京23区内'?'集荷する区を選択してください。':'';
    text('needsRoute',prompt);
    if(prompt){
      const a=document.createElement('a');
      a.href='#pricing';
      a.textContent=' 配送条件へ戻る';
      $('needsRoute').append(a);
    }
    updateQuickLink();
  }
  $('next').addEventListener('click',event=>{
    render();
    const order=['dropDate','dropTime','pickDate','pickTime','origin','pref','city'];
    const missing=order.find(k=>!$(k).value||$(k).value==='東京23区内');
    if(!missing)return;
    event.preventDefault();
    const target=$(missing);
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
    text(missing==='origin'?'areaError':'timeError',missing==='origin'?'見積依頼に進むには、集荷先の区を選んでください。':'見積依頼に進むには、希望日時と市区町村を選択してください。');
  });
  window.charterRoute={current,render,fillCities};
  let dropEdited=false, tracked=false, shortcut='';
  function setPickup(mode){
    const date=$('dropDate').value;
    if(!date)return;
    shortcut=mode;
    dropEdited=true;
    $('pickDate').value=mode==='prev'?CharterRates.shiftDate(date,-1):date;
    const base=mode==='prev'?'17:00':'08:00';
    const now=nowInJapan();
    $('pickTime').value=times.find(t=>t>=base && $('pickDate').value+'T'+t>=now)||'';
    render();
    document.dispatchEvent(new Event('route-edit'));
  }
  $('prevPickup').addEventListener('click',()=>setPickup('prev'));
  $('samePickup').addEventListener('click',()=>setPickup('same'));

  function handle(event) {
    const field=event.target.id;
    if (field==='pref') fillCities($('pref').value);
    if(field==='pickDate'||field==='pickTime')shortcut='';
    if(field==='dropDate') {
      dropEdited=Boolean($('dropDate').value);
      if(shortcut && dropEdited)setPickup(shortcut);
    }
    document.dispatchEvent(new Event('route-edit'));
    if (field==='pickDate' && !dropEdited) $('dropDate').value=$('pickDate').value;
    render();
    if (!tracked) {track('estimate_start'); tracked=true;}
  }
  document.querySelector('.inputs').addEventListener('change',handle);
  for (const slot of ['pickDate','dropDate']) $(slot).addEventListener('input',handle);
  $('copy').addEventListener('click',async()=>{
    render();
    if ($('copy').hidden) return;
    const value=$('summary').textContent;
    try {
      await navigator.clipboard.writeText(value);
      if ($('summary').textContent===value) text('feedback','試算内容をコピーしました。');
    } catch {
      const range=document.createRange();range.selectNodeContents($('summary'));
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      text('feedback','選択した内容を、端末のコピー操作でコピーしてください。');
    }
  });
  window.addEventListener('pageshow',render);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
  render();
})();
