// 東京発 1集荷・1納品／単位は税抜円。null は個別確認。市町村単位の運賃で、距離課金ではない。
const CharterRates = (() => {
  'use strict';
  const makeTable = rows => {
    const table = new Map();
    for (const [amount, names] of rows) {
      for (const name of names.split(' ')) {
        if (!name || table.has(name)) throw new Error('地名の重複または空欄 ' + name);
        table.set(name, amount);
      }
    }
    return table;
  };
  const origin = makeTable([
    [0, '東京23区内 足立区 荒川区 板橋区 江戸川区 大田区 葛飾区 北区 江東区 品川区 渋谷区 新宿区 杉並区 墨田区 世田谷区 台東区 中央区 千代田区 豊島区 中野区 練馬区 文京区 港区 目黒区'],
    [2000, '稲城市 清瀬市 小金井市 国分寺市 小平市 狛江市 調布市 西東京市 東久留米市 東村山市 府中市 三鷹市 武蔵野市'],
    [4000, '昭島市 あきる野市 青梅市 国立市 立川市 多摩市 八王子市 羽村市 東大和市 日野市 福生市 町田市 武蔵村山市 日の出町 瑞穂町'],
    [null, '奥多摩町 檜原村 大島町 利島村 新島村 神津島村 三宅村 御蔵島村 八丈町 青ヶ島村 小笠原村']
  ]);
  const destinations = new Map([
    ['静岡県', makeTable([
      [28000, '静岡市 富士宮市 富士市 焼津市'],
      [26000, '御殿場市 裾野市 沼津市 三島市 小山町 清水町 長泉町'],
      [30000, '島田市 藤枝市 牧之原市 吉田町'],
      [32000, '磐田市 御前崎市 掛川市 菊川市 浜松市 袋井市 森町'],
      [34000, '湖西市 熱海市 伊豆の国市 函南町'],
      [null, '伊豆市 伊東市 下田市 河津町 川根本町 西伊豆町 東伊豆町 松崎町 南伊豆町']
    ])],
    ['愛知県', makeTable([
      [35000, '名古屋市 安城市 大府市 岡崎市 春日井市 刈谷市 清須市 北名古屋市 小牧市 知立市 豊明市 豊田市 長久手市 西尾市 日進市 みよし市 幸田町 東郷町 豊山町'],
      [33000, '蒲郡市 豊川市 豊橋市'],
      [37000, '愛西市 あま市 一宮市 稲沢市 犬山市 岩倉市 尾張旭市 江南市 新城市 瀬戸市 高浜市 知多市 津島市 東海市 半田市 碧南市 弥富市 阿久比町 大口町 大治町 蟹江町 東浦町 扶桑町 飛島村'],
      [40000, '田原市 常滑市 武豊町 美浜町 南知多町'],
      [null, '設楽町 東栄町 豊根村']
    ])],
    ['京都府', makeTable([
      [44000, '京都市 宇治市 京田辺市 城陽市 長岡京市 向日市 八幡市 大山崎町 久御山町'],
      [46000, '木津川市 井手町 宇治田原町 精華町'],
      [48000, '亀岡市'],
      [null, '綾部市 京丹後市 南丹市 福知山市 舞鶴市 宮津市 伊根町 笠置町 京丹波町 与謝野町 和束町 南山城村']
    ])],
    ['奈良県', makeTable([
      [45000, '奈良市 生駒市 天理市 大和郡山市'],
      [47000, '香芝市 橿原市 桜井市 大和高田市 安堵町 斑鳩町 王寺町 上牧町 河合町 川西町 広陵町 三郷町 田原本町 平群町 三宅町'],
      [49000, '葛城市 五條市 御所市 高取町 明日香村 山添村'],
      [null, '宇陀市 大淀町 下市町 吉野町 上北山村 川上村 黒滝村 下北山村 曽爾村 天川村 十津川村 野迫川村 東吉野村 御杖村']
    ])],
    ['大阪府', makeTable([
      [52000, '大阪市 茨木市 門真市 交野市 四條畷市 吹田市 摂津市 大東市 高槻市 豊中市 寝屋川市 東大阪市 枚方市 守口市 八尾市 島本町'],
      [54000, '池田市 大阪狭山市 柏原市 堺市 羽曳野市 藤井寺市 松原市 箕面市'],
      [56000, '泉大津市 和泉市 河内長野市 岸和田市 高石市 富田林市 河南町 太子町 忠岡町 豊能町 千早赤阪村'],
      [59000, '泉佐野市 貝塚市 泉南市 阪南市 熊取町 田尻町 能勢町 岬町']
    ])],
    ['岐阜県', makeTable([
      [35000, '岐阜市 大垣市 各務原市 可児市 多治見市 土岐市 羽島市 瑞穂市 安八町 笠松町 北方町 岐南町 神戸町 輪之内町'],
      [38000, '海津市 関市 瑞浪市 美濃加茂市 池田町 大野町 川辺町 坂祝町 関ケ原町 垂井町 富加町 御嵩町 養老町'],
      [41000, '恵那市 中津川市 美濃市 本巣市 山県市 七宗町 八百津町'],
      [null, '郡上市 下呂市 高山市 飛騨市 揖斐川町 白川町 白川村 東白川村']
    ])],
    ['滋賀県', makeTable([
      [35000, '大津市 近江八幡市 草津市 甲賀市 湖南市 東近江市 彦根市 米原市 守山市 野洲市 栗東市 愛荘町 甲良町 多賀町 豊郷町 日野町 竜王町'],
      [38000, '長浜市'],
      [null, '高島市']
    ])]
  ]);
  const weights = new Map([['light', 0], ['heavy', 5000], ['check', null]]);
  function estimate(from, prefecture, city, weight) {
    const base = destinations.get(prefecture)?.get(city);
    const pickup = origin.get(from);
    const cargo = weights.get(weight);
    if ([base, pickup, cargo].includes(undefined)) return {status: 'incomplete'};
    if (pickup === null || base === null || cargo === null) {
      return {status: 'manual', area: pickup === null || base === null, weight: cargo === null};
    }
    const net = base + pickup + cargo;
    return {status: 'ok', base, pickup, cargo, net, gross: Math.round(net * 1.1)};
  }
  // 内閣府 https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html
  // 未収録年は平日と決めつけず手動確認へ。振替休日・国民の休日を含む。
  const holidays = {
    2026: '01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23'.split(' '),
    2027: '01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23'.split(' ')
  };
  const slots = {previousStart:'17:00', pickupStart:'08:00', pickupEnd:'12:00', dropStart:'15:00', dropEnd:'18:00'};
  function day(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const dt = new Date(iso+'T00:00:00Z');
    if (isNaN(dt.valueOf()) || dt.toISOString().slice(0,10) !== iso) return null;
    const index = dt.getUTCDay();
    const list = holidays[iso.slice(0,4)];
    const holiday = !!list?.includes(iso.slice(5));
    const weekend = index === 0 || index === 6;
    const holidayType = ['2027-03-22','2026-05-06'].includes(iso) ? '振休' : iso==='2026-09-22' ? '休' : '祝';
    const label = '日月火水木金土'[index] + (holiday ? '・'+holidayType : '');
    return {label, holiday, weekend, known: !!list, workday: !!list && !holiday && index!==0};
  }
  function nowInJapan(now = new Date()) {
    return new Date(now.getTime()+9*60*60*1000).toISOString().slice(0,16);
  }
  function shiftDate(iso, offset) {
    if (!day(iso)) return '';
    const date=new Date(iso+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate()+offset);
    return date.toISOString().slice(0,10);
  }
  // JST の日付・時刻を文字列のまま照合。端末の所在地には左右されない。
  function quote({from, pref, city, weight, pickDate, pickTime, dropDate, dropTime}, now=nowInJapan()) {
    const rate=estimate(from, pref, city, weight);
    const depart=day(pickDate), arrive=day(dropDate);
    const slot=t=>/^([01]\d|2[0-3]):(00|15|30|45)$/.test(t);
    const issue=message=>({status:'invalid',message});
    if (rate.status==='incomplete') return issue('納品先の市町村を選んでください。');
    if ((pickDate && !depart) || (dropDate && !arrive)) return issue('日付を確認してください。');
    if ((pickTime && !slot(pickTime)) || (dropTime && !slot(dropTime))) return issue('時刻は15分単位で選んでください。');
    const pickup=pickDate+'T'+pickTime, drop=dropDate+'T'+dropTime;
    if (pickDate && (pickDate < now.slice(0,10) || (pickTime && pickup < now))) return issue('集荷は現在以降の日時を選んでください。');
    if (dropDate && (dropDate < now.slice(0,10) || (dropTime && drop < now))) return issue('納品は現在以降の日時を選んでください。');
    if (pickDate && dropDate && (dropDate < pickDate || (pickTime && dropTime && drop <= pickup))) return issue('納品は集荷より後の日時を選んでください。');
    const reasons=[];
    if (rate.area) reasons.push('個別確認エリア');
    if (rate.weight) reasons.push('重量・積載条件の確認');
    const dated=!!(depart && arrive);
    const prior=dated && pickDate===shiftDate(dropDate,-1);
    const freePickup=Boolean(prior && depart.workday && pickTime && pickTime>=slots.previousStart);
    if (depart && !depart.known) reasons.push('集荷日の休日確認');
    else if (depart && !depart.workday) reasons.push('日曜・祝日の集荷は要相談');
    if (arrive && !arrive.known) reasons.push('納品日の休日確認');
    else if (arrive && !arrive.workday) reasons.push('日曜・祝日の納品');
    if (dated && pickDate!==dropDate && !prior) reasons.push('2日以上前の集荷');
    if (prior && pickTime && pickTime<slots.previousStart) reasons.push('前日17時より早い集荷');
    if (dated && pickDate===dropDate && pickTime && (pickTime<slots.pickupStart || pickTime>=slots.pickupEnd)) reasons.push('当日の基本枠外の集荷');
    if (dropTime && (dropTime<slots.dropStart || dropTime>slots.dropEnd)) reasons.push('基本枠外の納品');
    if (reasons.length) return {status:'manual',reasons,freePickup};
    if (!depart || !arrive || !pickTime || !dropTime) return {...rate,status:'reference',freePickup};
    return {...rate,freePickup};
  }
  return {origin, destinations, weights, slots, shiftDate, estimate, quote, day, nowInJapan};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CharterRates;
