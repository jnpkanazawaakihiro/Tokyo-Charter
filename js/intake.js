/* Browser and server share the same business rules. The server recomputes every fare. */
const CharterIntake = ((rates) => {
  'use strict';
  const org='株式会社MEDI ALPHA PLUS';
  const info='info@medialphaplus.com';
  const size={company:80,name:48,email:160,phone:22,pickAddress:125,dropAddress:125,goods:90,volume:90,notes:250};
  const labels={company:'会社名',name:'ご担当者名',email:'メールアドレス',phone:'電話番号',pickAddress:'集荷先の住所',dropAddress:'納品先の住所',goods:'品名',volume:'数量・サイズ',notes:'ご要望'};
  const routeKeys=['from','pref','city','weight','pickDate','dropDate','pickTime','dropTime'];
  const weight={light:'50kg以内',heavy:'50kg超・軽貨物1台分',check:'重量・積載条件を相談'};
  const yen=n=>n.toLocaleString('ja-JP')+'円';
  const date=(d,t)=>(rates.day(d)?d.replaceAll('-','/')+'（'+rates.day(d).label+'）':'日付未定')+' '+(t||'時刻未定');
  const from=s=>s.from==='東京23区内'?s.from:'東京都'+s.from;
  function summary(s,q) {
    if(q.status==='invalid') return q.message;
    return [
      '常温専用・1台貸切　'+weight[s.weight],
      '集荷　'+from(s)+'　'+date(s.pickDate,s.pickTime),
      '納品　'+s.pref+s.city+'　'+date(s.dropDate,s.dropTime),
      q.freePickup?'前日17時以降の集荷　追加料金 0円':'',
      q.status==='manual'?'個別見積り（'+q.reasons.join('・')+'）':(q.status==='reference'?'基本枠の参考額':'概算')+'　税抜 '+yen(q.net)+'／税込 '+yen(q.gross)+'（高速代・燃料費込み）'
    ].filter(Boolean).join('\n');
  }
  const bad=(message,field='')=>({ok:false,message,field});
  function validate(b,now=rates.nowInJapan()) {
    if(!b || typeof b!=='object'|| b.trap!=='' || !b.route || !b.contact) return bad('内容を確認してください。');
    const s={};
    for(const k of routeKeys) {
      if(typeof b.route[k]!=='string'||!b.route[k]||b.route[k].length>32) return bad('集荷・納品の日時と市区町村を選択してください。','pricing');
      s[k]=b.route[k];
    }
    if(s.from==='東京23区内')return bad('集荷先の区を選択してください。','origin');
    const q=rates.quote(s,now);
    if(q.status==='invalid'||q.status==='reference')return bad(q.message||'日時を選択してください。','pricing');
    const contact={};
    for(const [field,limit] of Object.entries(size)){
      const value=b.contact[field];
      if(typeof value!=='string'||value.length>limit||(!value.trim()&&field!=='notes')||/[\u0000-\u001F\u007F\u2028\u2029]/.test(value.replace(field==='notes'?/\r?\n/g:/$^/g,'')))return bad(labels[field]+'を確認してください。',field);
      contact[field]=value.trim();
    }
    const {email,phone}=contact;
    if(!/^[a-zA-Z0-9_+%-]+(?:\.[a-zA-Z0-9_+%-]+)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/.test(email)||email.split('@')[0].length>64)return bad('メールアドレスを確認してください。','email');
    contact.email=email.toLowerCase();
    contact.phone=phone.normalize('NFKC').replace(/[\s()ー-]/g,'').replace(/^\+81/,'0');
    if(!/^0\d{9,10}$/.test(contact.phone))return bad('国内の電話番号を市外局番から入力してください。','phone');
    if(b.agree!==true)return bad('個人情報の取り扱いをご確認ください。','agree');
    const ads=b.ads===true;
    const campaign=ads && typeof b.campaign==='string' && /^[1-9]\d{0,23}$/.test(b.campaign)?b.campaign:null;
    return {ok:true,s,q,contact,ads,campaign,description:summary(s,q)};
  }
  function letters(order,ref){
    const {contact:c,description,s,q}=order;
    const price=q.status==='manual'?'個別見積り':yen(q.net)+'（税抜・概算）';
    const details=description+'\n集荷先　'+from(s)+c.pickAddress+'\n納品先　'+s.pref+s.city+c.dropAddress+'\n品名　'+c.goods+'\n数量・サイズ　'+c.volume+(c.notes?'\nご要望　'+c.notes:'');
    const recipient={
      to:c.email,subject:'【MEDI ALPHA PLUS】チャーター便のお見積りを受け付けました '+ref,
      body:['長距離チャーター便のお問い合わせありがとうございます。','受付番号　'+ref,'','ご希望の内容',date(s.pickDate,s.pickTime)+' 集荷 → '+date(s.dropDate,s.dropTime)+' 納品',from(s)+' → '+s.pref+s.city+'　常温・'+weight[s.weight],
        q.freePickup?'前日17時以降の集荷による追加料金はありません。':'',price,'','このメールはお問い合わせの受付確認です。配車・ご予約は確定していません。','運行の可否と正式な総額は、担当者が確認してご連絡します。','お心当たりがない場合は、このメールを破棄してください。','',org,'0120-843-297（平日9:00〜18:00）',info].join('\n').replace(/\n{3,}/g,'\n\n')
    };
    const office={to:info,subject:'【東京発チャーター】新規見積依頼 '+ref,
      body:[ref,c.company+'　'+c.name,c.phone,c.email,'',details,'','運行可否と正式見積りの連絡が必要です。配車未確定。'].join('\n')};
    return {recipient,office,details};
  }
  return {size,routeKeys,info,summary,validate,letters};
})(typeof module!=='undefined' && module.exports ? require('./rates.js') : CharterRates);
if(typeof module!=='undefined' && module.exports)module.exports=CharterIntake;
