/* 小谷の夏休み — 村の地図と人物（計算と描画の両方が使う） */
(function (root) {
  'use strict';
  // 地区：0 入口、1 中ほど、2 奥、3 町（軽トラで片道30分）
  const PLACES = [
    { id: 'home', area: 0, name: '実家', gx: 3.5, gy: 1.5, kind: 'house' },
    { id: 'hall', area: 0, name: '集会所', gx: 2.8, gy: 3.6, kind: 'center' },
    { id: 'shop', area: 0, name: 'お好み焼き屋', gx: 17.2, gy: 3.2, kind: 'shop' },
    { id: 'pond', area: 0, name: 'ため池', gx: 12.0, gy: 6.2, kind: null },
    { id: 'houses0', area: 0, name: '入口の家々', gx: 17.4, gy: 6.6, kind: 'houses' },
    { id: 'barn', area: 1, name: '営農組合の倉庫', gx: 17.4, gy: 10.4, kind: 'barn' },
    { id: 'senpai', area: 1, name: '先輩の家', gx: 17.5, gy: 14.5, kind: 'house' },
    { id: 'shrine', area: 1, name: '神社', gx: 4.2, gy: 10.6, kind: 'torii' },
    { id: 'houses1', area: 1, name: '中ほどの家々', gx: 12.6, gy: 14.7, kind: 'houses' },
    { id: 'youngh', area: 2, name: '移住者の家', gx: 4.2, gy: 21.5, kind: 'house2' },
    { id: 'stream', area: 2, name: '沢', gx: 15.4, gy: 19.5, kind: null },
    { id: 'pass', area: 2, name: '峠道', gx: 18.2, gy: 22.8, kind: null },
    { id: 'houses2', area: 2, name: '奥の家々', gx: 15.2, gy: 23.0, kind: 'houses' },
    { id: 'town', area: 3, name: '町（ホームセンター・市役所）', gx: 6.5, gy: -1.6, kind: null },
  ];
  // 区画の中心（描画の格子座標）。描画側の LAYOUT と同じ配置
  const PARCEL_POS = {
    1: { gx: 10, gy: 2.5 }, 2: { gx: 15, gy: 2 }, 3: { gx: 9, gy: 6.5 }, 4: { gx: 4.5, gy: 6.5 },
    5: { gx: 13, gy: 11 }, 6: { gx: 8.5, gy: 10.5 }, 7: { gx: 4, gy: 14 }, 8: { gx: 8.5, gy: 14 },
    9: { gx: 4, gy: 18.5 }, 10: { gx: 13.5, gy: 17 }, 11: { gx: 18, gy: 20 }, 12: { gx: 10, gy: 21.5 },
  };
  // 協力者がいる場所
  const CONTRACTOR_PLACE = { coop: 'barn', share: 'hall', senpai: 'senpai', young: 'youngh' };
  // 聞き込みの相手（地区ごと）
  const VILLAGERS = [
    { id: 'shopkeeper', name: 'お好み焼き屋のおばちゃん', place: 'shop', area: 0 },
    { id: 'priest', name: '神社の宮司さん', place: 'shrine', area: 1 },
    { id: 'angler', name: '沢の釣り人', place: 'stream', area: 2 },
  ];
  // 地主の名前（架空）
  const OWNER_NAMES = {
    1: '岡田さん', 2: '中村さん', 3: '藤井さんの息子さん', 4: '松本のおじいちゃん', 5: '山本さん', 6: '小川家の相続人',
    7: '石田さんの娘さん', 8: '森のおばあちゃん', 9: '上田家の相続人', 10: '原さんの息子さん', 11: '西村家の相続人', 12: '大西さん',
  };
  function placeOf(id) { return PLACES.find(p => p.id === id); }
  function areaOfLoc(loc) { if (typeof loc === 'number') return root.AZ.def(loc).area; return placeOf(loc).area; }
  // 歩く時間（分）：同じ地区10分、隣の地区20分、入口と奥30分。町は軽トラで片道30分（実家から）
  function walkMinutes(from, to) {
    if (from === to) return 0;
    const a = areaOfLoc(from), b = areaOfLoc(to);
    if (a === 3 || b === 3) { const other = a === 3 ? to : from; return 30 + (other === 'home' ? 0 : walkMinutes(other, 'home')); }
    const d = Math.abs(a - b);
    return d === 0 ? 10 : d === 1 ? 20 : 30;
  }
  const WORLD = { PLACES, PARCEL_POS, CONTRACTOR_PLACE, VILLAGERS, OWNER_NAMES, placeOf, areaOfLoc, walkMinutes };
  root.WORLD = WORLD;
  if (typeof module !== 'undefined' && module.exports) module.exports = WORLD;
})(typeof window !== 'undefined' ? window : globalThis);
