'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {origin,destinations,day,quote,nowInJapan}=require('../js/rates.js');
const baseline={from:'板橋区',pref:'愛知県',city:'名古屋市',weight:'light',pickDate:'2027-01-12',dropDate:'2027-01-12',pickTime:'08:00',dropTime:'16:30'};
const simulate=(options,now='2027-01-02T07:00')=>quote({...baseline,...options},now);
const expected=[['静岡県','静岡市',28000],['愛知県','名古屋市',35000],['京都府','京都市',44000],['奈良県','奈良市',45000],['大阪府','大阪市',52000]];
const file=rel=>fs.readFileSync(path.join(__dirname,'..',rel),'utf8');
test('料金例・画面の初期表示・計算結果を照合',()=>{
  const html=file('index.html');
  for(const [pref,city,net] of expected){
    assert.match(html,new RegExp('data-pref="'+pref+'" data-city="'+city+'"><span>'+city+'</span><strong>'+net.toLocaleString('ja-JP')+'</strong>'));
    assert.deepEqual(simulate({pref,city}),{status:'ok',freePickup:false,base:net,net,gross:net*11/10,cargo:0,pickup:0});
    assert.equal(simulate({pref,city,weight:'heavy'}).net,net+5000);
  }
});
test('全地域 × 3重量区分。個別確認時に旧概算を返さない',()=>{
  assert.equal(origin.size-1,62);
  assert.deepEqual([...destinations.values()].map(t=>t.size),[35,54,26,39,43,42,19]);
  let combinations=0;
  for (const [from,pickup] of origin) for (const [pref,table] of destinations) for (const [city,base] of table) for (const weight of ['light','heavy','check']){
    const q=simulate({from,city,pref,weight});
    if(base===null || pickup===null || weight==='check'){
      assert.equal(q.status,'manual');assert.ok(!('net' in q));
    }else{
      assert.equal(q.status,'ok');assert.equal(q.net,base+pickup+(weight==='heavy'?5000:0));
      assert.equal(q.gross,q.net*11/10);
    }
    combinations++;
  }
  assert.equal(combinations,48762);
});
test('15分枠の集荷・納品の境界と逆転',()=>{
  const pad=x=>String(x).padStart(2,'0');
  const slot=i=>pad(i>>2)+':'+pad((i%4)*15);
  for(let i=0;i<96;i++) for(let j=0;j<96;j++){
    const q=simulate({pickTime:slot(i),dropTime:slot(j)});
    const expected=j<=i?'invalid':i>=32&&i<48&&j>=60&&j<=72?'ok':'manual';
    assert.equal(q.status,expected);
    if(expected!=='ok')assert.ok(!('net' in q));
  }
});
test('同日・翌日・週末・祝休日・カレンダー未更新',()=>{
  for(const d of ['2027-01-01','2027-01-11','2027-02-11','2027-02-23','2027-03-21','2027-03-22','2027-04-29','2027-05-03','2027-05-04','2027-05-05','2027-07-19','2027-08-11','2027-09-20','2027-09-23','2027-10-11','2027-11-03','2027-11-23']){
    assert.equal(day(d).holiday,true);
    assert.equal(simulate({pickDate:d,dropDate:d},'2026-12-01T00:00').status,'manual');
  }
  for(const d of ['2027-01-17','2028-01-12'])assert.equal(simulate({pickDate:d,dropDate:d}).status,'manual');
  assert.equal(simulate({pickDate:'2027-01-15',dropDate:'2027-01-18'}).status,'manual');
  assert.equal(simulate({dropDate:'2027-01-13',dropTime:'07:00'}).status,'manual');
  assert.equal(simulate({dropDate:'2027-01-11'}).status,'invalid');
  assert.equal(simulate({pickDate:'2027-04-31'}).status,'invalid');
  assert.equal(simulate({pickTime:'08:03'}).status,'invalid');
  assert.equal(simulate({pickTime:'24:00'}).status,'invalid');
});
test('日本時間と日付またぎ・過去日時・曜日',()=>{
  assert.equal(nowInJapan(new Date('2027-01-11T15:00:00Z')),'2027-01-12T00:00');
  assert.equal(day('2027-01-12').label,'火');
  assert.equal(simulate({},'2027-01-12T08:01').status,'invalid');
  assert.equal(simulate({},'2027-01-12T07:59').status,'ok');
});
test('未入力・非対応地域・複数の個別見積り理由',()=>{
  for(const field of ['pickDate','dropDate','pickTime','dropTime'])assert.equal(simulate({[field]:''}).status,'reference');
  assert.equal(simulate({pref:'大阪府'}).status,'invalid');
  assert.equal(simulate({city:''}).status,'invalid');
  assert.equal(simulate({from:'八王子市',weight:'heavy'}).net,44000);
  assert.equal(simulate({from:'小笠原村',weight:'check',pickTime:'07:45',dropTime:'18:15'}).reasons.length,4);
});
test('常温以外の料金選択、旧訴求、旧専用フォームが残っていない',()=>{
  const code=file('index.html')+file('js/main.js')+file('js/rates.js')+file('js/form.js')+file('js/ads.js');
  assert.doesNotMatch(decodeURI(code.replace(/%(?![0-9a-f]{2})/gi,'%25')),/往復|復路|帰り便|冷凍|冷蔵|simTemp|チャーター見積|55,000〜|frozen/);
  assert.match(code,/mos_campaign/);
  assert.match(code,/AW-16540234234/);
});
test('前日集荷の境界・土曜通常・祝日の集荷と納品の区別',()=>{
  const date=(pickDate,dropDate,pickTime='17:00')=>simulate({pickDate,dropDate,pickTime},'2026-12-01T00:00');
  const base=date('2027-01-15','2027-01-16');
  assert.equal(base.freePickup,true);
  assert.equal(base.net,35000);
  assert.equal(date('2027-01-15','2027-01-16','16:45').status,'manual');
  assert.equal(date('2027-01-15','2027-01-16','23:45').net,35000);
  assert.equal(date('2027-01-16','2027-01-16','08:00').net,35000);
  assert.equal(date('2027-01-01','2027-01-02').freePickup,false);
  assert.deepEqual(date('2027-01-01','2027-01-02').reasons,['日曜・祝日の集荷は要相談']);
  assert.deepEqual(date('2027-01-16','2027-01-17').reasons,['日曜・祝日の納品']);
  assert.equal(date('2027-01-17','2027-01-18').status,'manual');
  assert.equal(date('2027-03-22','2027-03-23').status,'manual');
  assert.equal(date('2027-03-31','2027-04-01').freePickup,true);
  assert.equal(date('2027-01-14','2027-01-16').status,'manual');
});
