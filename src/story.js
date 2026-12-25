/* 小谷の夏休み — 人物の物語と結末（v2.4）
   「話す」で起きること：物語の章 → 頼みごと → おすそわけ → 世間話（この順に優先）
   人物・組織はすべて架空。方言は広島の言い回しでそろえる */
(function (root) {
  'use strict';
  const AZ = root.AZ, W = root.WORLD;
  const C = AZ.CONFIG;

  // ───── 人物 ─────
  // place：会える場所。cid：協力者なら仲は s.rel[cid] を使う。rel0：はじめの仲
  const PEOPLE = {
    father: { name: '父', look: 'father', place: 'home', rel0: 50 },
    coop: { name: '組合長', look: 'coop', place: 'barn', cid: 'coop' },
    senpai: { name: '先輩', look: 'senpai', place: 'senpai', cid: 'senpai' },
    young: { name: '移住してきた若手', look: 'young', place: 'youngh', cid: 'young', needYoung: true },
    shopkeeper: { name: 'お好み焼き屋のおばちゃん', look: 'shopkeeper', place: 'shop', rel0: 30 },
    priest: { name: '宮司さん', look: 'priest', place: 'shrine', rel0: 20 },
    clerk: { name: 'ホームセンターの店員', look: 'clerk', place: 'town', rel0: 10 },
    angler: { name: '沢の釣り人', look: 'angler', place: 'stream', rel0: 10 },   // v3.7：絵があるのに出ていなかったので、沢に出す（結末には関わらない）
  };
  const ORDER = Object.keys(PEOPLE);

  // ───── 物語の章 ─────
  // 行：[話す人, 表情, 文]。話す人 'n' は地の文、'me' は自分
  // 条件：visit（その帰省）、day（何日目以降）、rel（仲）、need（先に付いている印）、afterEvent（出た行事）
  // choices：{ id, label, rel, rep, flag, money, exp, note }。end:true はその人の物語の最後
  const CH = {
    father: [
      { id: 'father1', visit: 'summer1', day: 2, rel: 0, title: '父の田', lines: [
        ['n', '', '夕方、父が裏の田の畦に腰を下ろしていた。'],
        ['father', 'worry', 'わしの田も、今年は半分しか刈れとらんのよ。'],
        ['father', 'normal', '腰がのう。刈払機を一時間も振ると、次の日は起きられん。'],
      ], choices: [
        { id: 'help', label: '父さんの田も、帰っとる間は刈るよ', rel: 6, flag: 'father_help', note: '父の田を手伝うと約束した' },
        { id: 'vendor', label: '無理せんで、人に頼もう', rel: 2, flag: 'father_vendor', note: '父に、人に頼むことを勧めた' },
      ] },
      { id: 'father2', visit: 'summer1', day: 6, rel: 55, title: '石積み', lines: [
        ['n', '', '父に連れられて、棚田の石積みの前に立った。'],
        ['father', 'smile', 'これはのう、じいさんが積んだんじゃ。大きい石を下に、小さい石で隙間を締める。'],
        ['father', 'normal', '石の顔をそろえると、水が抜けても崩れんのよ。草を刈るときも、ここは鎌で丁寧にの。'],
        ['n', '', '石の一つひとつに、祖父の手の跡があるように見えた。'],
      ], reward: { exp: { skill: 6 } } },
      { id: 'father3', visit: 'newyear', day: 3, rel: 55, title: 'こたつの話', lines: [
        ['n', '', '大みそかの夜。こたつで父がぽつりと言った。'],
        ['father', 'worry', '田を手放すかどうか、考えとるんよ。売れはせんが、貸すか、草だけ刈ってもらうか。'],
      ], choices: [
        { id: 'entrust', label: '窓口で預かろうか', rel: 6, flag: 'father_entrust', note: '父の田を窓口で預かると申し出た' },
        { id: 'yours', label: '父さんが決めたらええ', rel: 3, flag: 'father_free', note: '父の決断を待つことにした' },
      ] },
      { id: 'father4', visit: 'gw', rel: 58, title: '最後の田植えかもしれん', lines: [
        ['father', 'normal', '今年の田植えが、最後になるかもしれんのう。'],
        ['father', 'smile', 'お前が子どもの頃は、泥だらけで苗を運んでくれよった。覚えとるか。'],
      ] },
      { id: 'father5', visit: 'summer2', rel: 60, end: true, title: '父の決断', lines: [
        ['father', 'smile', 'わしの田は、お前の窓口に頼むことにしたわ。'],
        ['father', 'normal', '刈ってもらうだけでええ。あの石積みが草に埋もれんようにしてくれりゃあ、それでええんよ。'],
      ], alt: { need: 'father_free', lines: [
        ['father', 'normal', 'もう少しだけ、自分でやってみるわ。腰と相談しながらの。'],
        ['father', 'smile', 'お前がこうして帰ってくるんなら、まだやれる気がするんよ。'],
      ] } },
    ],
    coop: [
      { id: 'coop1', visit: 'summer1', day: 2, rel: 20, title: '組合の歳', lines: [
        ['coop', 'normal', '組合の者の歳、知っとるか。いちばん若いのが六十八じゃ。'],
        ['coop', 'worry', '頼まれた草刈りを全部は受けきれん。来年は受ける数を減らさんといけんかもしれん。'],
        ['coop', 'smile', '集会所の裏の乗用の草刈機、あれは共同利用の会のもんでの。十五年、皆で部品を持ち寄って直しながら使うとる。'],
      ] },
      { id: 'coop2', visit: 'summer1', day: 6, rel: 40, title: '段取り表', lines: [
        ['n', '', '倉庫の壁に、手書きの作業の段取り表が貼ってあった。'],
        ['coop', 'normal', 'わしの頭の中にしかないんよ、どの田をいつ刈るか。誰かに引き継がんといけん。'],
        ['coop', 'normal', '来年の段取り、ちいと一緒に考えてくれんか。'],
      ], choices: [
        { id: 'yes', label: '手伝います（1時間）', rel: 8, flag: 'coop_plan', min: 60, note: '組合の段取り表づくりを手伝った' },
        { id: 'no', label: '今は手がいっぱいで', rel: -2, note: '組合長の頼みを断った' },
      ] },
      { id: 'coop3', visit: 'newyear', rel: 45, title: '総会のあと', lines: [
        ['coop', 'worry', '総会で決まったわ。来年から、組合の受託は今の七割にする。'],
        ['coop', 'normal', '残りの三割を、誰が引き受けるかじゃのう。'],
        ['coop', 'worry', '共同利用の会も会員が二人やめた。会費だけじゃ、修理代がまかなえんようになってきとる。'],
      ] },
      { id: 'coop4', visit: 'gw', rel: 50, title: '任せられる人', lines: [
        ['coop', 'normal', '段取りを任せられる者がおりゃあ、組合はまだ続けられるんよ。'],
        ['coop', 'smile', 'お前の窓口みたいなのがの。'],
        ['coop', 'worry', 'それと、共同利用の会の草刈機よ。刃を回す部品が割れてしもうて、新しいのは五千円するんじゃ。'],
      ], choices: [
        { id: 'give', label: '部品代を出します（5,000円）', money: -5000, flag: 'share_donate', note: '共同利用の会に部品代を出した' },
        { id: 'no', label: '今は難しい', note: '部品代は出さなかった' },
      ] },
      { id: 'coop5', visit: 'summer2', rel: 55, need: 'coop_plan', end: true, title: '組合からの申し出', lines: [
        ['coop', 'normal', '相談がある。お前の窓口、組合で引き取らせてくれんか。'],
        ['coop', 'smile', '地主さんとの約束も、協力者の名簿も、そのまま受け継ぐ。値段はちゃんと払うけえ。'],
      ], alt: { title: '段取り表のゆくえ', lines: [   // v3.7：段取りを手伝わなかったときの締めくくり
        ['n', '', '倉庫の段取り表は、若い組合員の字で書き直されていた。'],
        ['coop', 'smile', '孫が手伝うてくれての。わしの頭の中のもんを、やっと紙に出せたわ。お前の窓口とも、これからも持ちつ持たれつでいこうや。'],
      ] } },
    ],
    senpai: [
      { id: 'senpai1', visit: 'summer1', day: 1, rel: 0, title: '帰ってこんのか', lines: [
        ['senpai', 'smile', 'おう、帰っとったんか。'],
        ['senpai', 'normal', 'お前は、もう帰ってこんのか。……いや、責めとるんじゃないで。'],
        ['senpai', 'normal', 'そうじゃ、刈払機を使うんなら、刃の左側で刈るんで。右で石に当てたら、跳ね返って危ないけえの。'],
      ] },
      { id: 'senpai2', visit: 'summer1', day: 5, rel: 35, title: '息子のこと', lines: [
        ['senpai', 'worry', 'うちの息子がの、高校を出たら谷を出たい言うんよ。'],
        ['senpai', 'normal', 'お前はどう思う。外に出たもんとして。'],
      ], choices: [
        { id: 'go', label: '一度は外に出てもええと思う', rel: 4, flag: 'senpai_go', note: '先輩に、息子さんを送り出す話をした' },
        { id: 'listen', label: 'まず息子さんの話を聞いてみたら', rel: 6, flag: 'senpai_listen', note: '先輩に、息子さんの話を聞くよう勧めた' },
      ] },
      { id: 'senpai3', visit: 'newyear', day: 4, rel: 40, title: '正月の喧嘩', lines: [
        ['senpai', 'worry', '正月早々、息子と言い合いになってのう。'],
        ['senpai', 'normal', 'わしも若い頃、親父と同じことで揉めたんじゃ。'],
      ] },
      { id: 'senpai4', visit: 'gw', rel: 45, title: '先輩の田', lines: [
        ['senpai', 'worry', '正直、自分の田の草刈りも追いつかんのよ。仕事に、消防団に、地区の役に。'],
      ], choices: [
        { id: 'client', label: 'うちの窓口で受けますよ', rel: 4, flag: 'senpai_client', note: '先輩の田を窓口で受けると申し出た' },
        { id: 'partner', label: '先輩こそ、窓口を手伝ってくださいよ', rel: 6, flag: 'senpai_partner', note: '先輩に窓口の手伝いを頼んだ' },
      ] },
      { id: 'senpai5', visit: 'summer2', rel: 55, end: true, title: '先輩の答え', lines: [
        ['senpai', 'smile', '手伝うわ、お前の窓口。谷のことは、わしのほうが顔が利くけえの。'],
        ['senpai', 'normal', '息子も、夏だけは手伝う言うとる。'],
      ], alt: { notFlag: 'senpai_partner', lines: [
        ['senpai', 'smile', 'うちの田、頼んで正解じゃった。休みの日に、息子と釣りに行けたわ。'],
      ] } },
    ],
    young: [
      { id: 'young1', visit: 'summer1', rel: 0, title: '就農二年目', lines: [
        ['young', 'smile', '就農して二年目です。自分の田の草刈りに追われてます。'],
        ['young', 'normal', '刈った前と後の写真は、毎回撮るようにしてるんです。記録が好きで。'],
      ] },
      { id: 'young2', visit: 'summer1', day: 6, rel: 35, title: '稼ぎの話', lines: [
        ['young', 'worry', '正直、米だけじゃ食べていけません。草刈りの請負で、なんとかつないでます。'],
      ], choices: [
        { id: 'promise', label: '窓口の仕事、回すよ', rel: 6, flag: 'young_promise', note: '若手に、窓口の仕事を回すと約束した' },
        { id: 'care', label: '無理しすぎんようにね', rel: 3, note: '若手の体を気づかった' },
      ] },
      { id: 'young3', visit: 'newyear', rel: 40, title: '春までに', lines: [
        ['young', 'worry', '春までに稼ぎの見込みが立たなかったら、谷を出るかもしれません。'],
        ['young', 'normal', 'せっかく、ここの人たちに慣れてきたんですけどね。'],
      ] },
      { id: 'young4', visit: 'gw', rel: 50, title: 'もっと任せて', lines: [
        ['young', 'normal', '窓口の仕事、もっと任せてもらえませんか。報告も、地主さんへの連絡も、やってみたいんです。'],
      ], choices: [
        { id: 'trust', label: '任せる', rel: 8, flag: 'young_trust', note: '若手に窓口の仕事を任せることにした' },
        { id: 'wait', label: 'もう少し様子を見よう', rel: -2, note: '若手に任せるのは見送った' },
      ] },
      { id: 'young5', visit: 'summer2', rel: 60, need: 'young_trust', end: true, title: '窓口を自分に', lines: [
        ['young', 'normal', 'お願いがあります。この窓口、僕にやらせてもらえませんか。'],
        ['young', 'smile', 'この一年で、谷の田んぼの名前、全部覚えました。'],
      ], alt: { title: 'それぞれの道', lines: [   // v3.7：任せなかったときの締めくくり
        ['young', 'normal', '窓口のこと、任せてもらえなかったのは残念でした。でも、そのぶん自分の田んぼに集中できました。'],
        ['young', 'smile', '来年は、僕も草刈りの代行を少しずつ始めます。困ったときは、声をかけてください。'],
      ] } },
    ],
    shopkeeper: [
      { id: 'shop1', visit: 'summer1', day: 1, rel: 0, title: '駅前の鉄板', lines: [
        ['shopkeeper', 'smile', 'あらまあ、帰っとったんね。大きゅうなって。'],
        ['shopkeeper', 'normal', '昔は駅で降りた人が寄ってくれて、夜まで鉄板が空かんかったんよ。今はお昼だけ。'],
      ] },
      { id: 'shop2', visit: 'summer1', day: 4, rel: 40, title: '店の貼り紙', lines: [
        ['shopkeeper', 'normal', 'あんたの窓口の紙、店に貼っちゃろうか。焼けるのを待つ間、みんな壁を眺めとるけえね。'],
      ], choices: [
        { id: 'yes', label: 'お願いします', rel: 4, flag: 'shop_flyer', rep: 1, note: 'お好み焼き屋に窓口の貼り紙を貼らせてもらった' },
        { id: 'no', label: 'まだ準備ができてなくて', rel: 0, note: '貼り紙は見送った' },
      ] },
      { id: 'shop3', visit: 'newyear', rel: 45, title: '店じまい', lines: [
        ['shopkeeper', 'worry', '春で店を閉めようか、思うとるんよ。鉄板の前に一日立っとると、もう足がね。'],
      ] },
      { id: 'shop4', visit: 'gw', rel: 48, title: '孫', lines: [
        ['shopkeeper', 'smile', '孫がね、週末だけ店を手伝うてくれるようになったんよ。ひっくり返すのは、まだ下手なんじゃけど。'],
      ] },
      { id: 'shop5', visit: 'summer2', rel: 50, end: true, title: '店はつづく', lines: [
        ['shopkeeper', 'smile', '店、もうちいと続けてみることにしたわ。あんたの貼り紙もあるしね。'],
      ] },
    ],
    priest: [
      { id: 'priest1', visit: 'summer1', day: 2, rel: 0, title: '祭りの担い手', lines: [
        ['priest', 'normal', '秋の祭りの担ぎ手が、今年は八人しかおらんのです。昔は三十人おりました。'],
      ] },
      { id: 'priest2', visit: 'summer1', rel: 25, afterEvent: 'festival', orDay: 6, title: '夏祭りのあと', lines: [
        ['priest', 'smile', '夏祭り、来てくださってありがとう。若い顔があると、年寄りが喜びます。'],
        ['priest', 'normal', '持ち主の分からん田は、登記と、お寺の過去帳と、氏子の名簿で探すんです。名簿なら、うちにありますよ。'],
      ], noEvent: [   // v3.11：夏祭りに出なかったとき（ここで名簿の話を聞けないと「地域に託す」に届かなくなっていた）
        ['priest', 'normal', '夏祭りは、また来年ぜひ。担ぎ手は、いつでも足りんのです。'],
        ['priest', 'normal', '持ち主の分からん田は、登記と、お寺の過去帳と、氏子の名簿で探すんです。名簿なら、うちにありますよ。'],
      ], reward: { rep: 2, flag: 'priest_help' } },
      { id: 'priest3', visit: 'newyear', rel: 30, title: 'しめ縄', lines: [
        ['priest', 'normal', 'しめ縄をなう人も減りました。わらの扱いを覚えとる人が、もう何人もおらん。'],
        ['priest', 'normal', '正月は相続した方が帰ってこられます。お墓の花で、誰が来たか分かるもんですよ。'],
      ] },
      { id: 'priest4', visit: 'gw', rel: 40, title: '裏山', lines: [
        ['priest', 'worry', '神社の裏山の草が、参道までかぶってきましてね。'],
        ['priest', 'normal', '田は、売るより貸すほうが話がまとまりやすいそうです。借り手と貸し手の間に、誰か立てば。'],
      ] },
      { id: 'priest5', visit: 'summer2', rel: 65, end: true, title: '祭りはつづく', lines: [
        ['priest', 'smile', '今年は担ぎ手が十二人になりました。草刈りの日に顔を合わせた人たちが、来てくれたんです。'],
      ] },
    ],
    clerk: [
      { id: 'clerk1', visit: 'summer1', rel: 0, title: '地元の店員', lines: [
        ['clerk', 'smile', '実は私も、小谷の隣の地区の出身なんです。'],
        ['clerk', 'normal', '休みの日に、草刈りの代行を始めようかと思ってて。'],
      ] },
      { id: 'clerk2', visit: 'summer1', day: 4, rel: 20, title: '一緒にやるか', lines: [
        ['clerk', 'normal', 'あの、窓口のこと聞きました。私みたいなのが手伝える余地って、ありますか。'],
      ], choices: [
        { id: 'partner', label: 'いつか一緒にやろう', rel: 6, flag: 'clerk_partner', note: '店員と、いつか一緒にやろうと話した' },
        { id: 'rival', label: 'お互い、がんばろう', rel: 2, flag: 'clerk_rival', note: '店員とは、それぞれでやることにした' },
      ] },
      { id: 'clerk3', visit: 'newyear', rel: 25, title: '代行を始めた', lines: [
        ['clerk', 'smile', '秋から、週末だけ代行を始めました。五件、お客さんがつきました。'],
      ] },
      { id: 'clerk4', visit: 'gw', rel: 30, title: '道具の相談', lines: [
        ['clerk', 'normal', 'お客さんが増えて、乗用の草刈機を買うか迷ってるんです。'],
      ] },
      { id: 'clerk5', visit: 'summer2', rel: 35, need: 'clerk_partner', end: true, title: '店員からの申し出', lines: [
        ['clerk', 'normal', 'もしよかったら、窓口を私に譲ってもらえませんか。代行と一緒にやれば、回せると思うんです。'],
      ], alt: { title: 'それぞれの代行', lines: [   // v3.7：それぞれでやると決めたときの締めくくり
        ['clerk', 'smile', '代行、お客さんが十件になりました。'],
        ['clerk', 'normal', 'お互い、谷の草を減らす仲間ですね。手が足りないときは、こっちに回してください。私も回しますから。'],
      ] } },
    ],
    // v3.7：沢の釣り人（短い物語3章。沢の水は上の田んぼを通って下りてくる）
    angler: [
      { id: 'angler1', visit: 'summer1', day: 3, rel: 0, title: '沢の水', lines: [
        ['n', '', '沢の岩に、帽子の男が腰かけて糸を垂らしていた。'],
        ['angler', 'normal', '……この沢の水は、上の田んぼを通って下りてくる。田が荒れると、水が濁るんよ。'],
        ['angler', 'smile', '……あんた、窓口の人か。上の田、頼むで。'],
      ] },
      { id: 'angler2', visit: 'newyear', rel: 15, title: '冬の沢', lines: [
        ['n', '', '冬の沢。釣り人は竿を持たず、岸の枯れ草を見ていた。'],
        ['angler', 'normal', '……昔はこの時期、みんなで水路の泥を上げよった。今は誰もせんけえ、春に水がよう回らん。'],
      ], choices: [
        { id: 'ditch', label: '春の泥上げ、組合長に話してみます', rel: 6, flag: 'angler_ditch', note: '釣り人に、春の泥上げを組合長に話すと約束した' },
        { id: 'listen', label: '昔の話、もっと聞かせてください', rel: 4, note: '釣り人から、昔の沢の話を聞いた' },
      ] },
      { id: 'angler3', visit: 'summer2', rel: 20, end: true, title: '水が澄んだ', lines: [
        ['angler', 'smile', '……今年は水が澄んどる。上の田の草が、刈ってあるけえじゃろう。'],
        ['angler', 'normal', '……アマゴが戻ってきた。わしも来年、田んぼを一枚借りてみようかと思うとる。'],
      ] },
    ],
  };
  // 家族との電話（実家で夜に）
  const FAMILY = [
    { id: 'fam1', visit: 'summer1', title: 'いつ帰るの', lines: [
      ['n', '', '電話の向こうで、子どもが「いつ帰るの」と聞いた。'],
      ['n', '', '妻が笑って言う。「こっちは大丈夫。お父さんによろしくね」'],
    ] },
    { id: 'fam2', visit: 'newyear', title: '谷が好き', lines: [
      ['n', '', '正月、家族を連れて帰った。子どもは霜の降りた田んぼを、一日中走り回っていた。'],
      ['n', '', '帰りの車で「また来たい」と言った。'],
    ] },
    { id: 'fam3', visit: 'gw', title: '本気で考えてるの？', lines: [
      ['n', '', '妻が電話で言った。「ねえ、本気で考えてるの？ 向こうに住むこと」'],
    ], choices: [
      { id: 'talk', label: '家族で話して決めたい', flag: 'fam_talk', note: '移り住むことを、家族で話そうと決めた' },
      { id: 'not', label: '今はまだ考えてない', note: '移り住む話は、まだしないことにした' },
    ] },
    { id: 'fam4', visit: 'summer2', need: 'fam_talk', end: true, title: '家族の答え', lines: [
      ['n', '', '妻が言った。「子どもたちとも話したよ。行ってみようか、って」'],
    ], again: { title: 'もう一度だけ', lines: [   // v3.11：連休に「まだ考えてない」と答えたとき、2年目の夏にもう一度だけ聞かれる
      ['n', '', '電話の向こうで、妻が少し間を置いて言った。'],
      ['n', '', '「春に聞いた話だけど……。子どもたち、また谷に行きたいって。やっぱり、一度ちゃんと話してみる？」'],
    ], choices: [
      { id: 'talk', label: '家族で話してみよう', flag: 'fam_talk', note: '家族で話し、谷へ移ってみようと決めた' },
      { id: 'not', label: '今の暮らしを続けよう', note: '今の暮らしを続けると、家族に伝えた' },
    ] } },
  ];
  // 地主の短い話（2回目に話したとき）
  const OWNER_TALES = {
    8: { title: '施設に入る前に', lines: [['n', '', '森のおばあちゃんは、施設に入る前に田のことを誰かに頼みたいと言った。'], ['n', '', '「主人が開いた田じゃけえ、荒らしとうないんよ」']], effect: { needSoon: true } },
    12: { title: '買い手がいない', lines: [['n', '', '大西さんは田を売りたいが、買い手が見つからないと言った。'], ['n', '', '「せめて草だけでも、と思うとるんじゃが」']], effect: { needSoon: true } },
    4: { title: 'まだ自分で', lines: [['n', '', '松本のおじいちゃんは「まだ自分で刈れる」と笑った。'], ['n', '', 'それでも、畦の端は刈り残しが目立っていた。']], effect: {} },
  };

  // ───── 山場の持ち主のひと言（出来ごと）。持ち主を責めない・事情を添える（仕様書§持ち主の描き方） ─────
  const YAMABA_LINES = {
    7: { who: '石田さんの娘さん', great: '父が元気だったころの田んぼみたい。写真撮って、向こうの家族に送ってもいい？', good: 'きれいにしてもろうて、ありがとね。秋は帰れんのじゃけど、頼めるかな。', ok: 'ありがとう。法面はやっぱり大変じゃね。', poor: '暑い中ありがとね。無理せんでよ。' },
    6: { who: '小川家の相続人（電話で）', great: '写真、見ました。竹やぶの脇まで、こんなにきれいになるんですね。正式にお願いできますか。', good: '送ってもらった写真、母が喜んでました。ありがとうございます。', ok: 'ありがとうございます。遠くて何もできんので、助かります。', poor: '暑い中、すみません。どうか無理はなさらんでください。' },
    9: { who: '上田家の相続人', great: '枯れ草も枝も片付いて、父がおったころの棚田みたいです。春から、お願いできますか。', good: '片付けてもろうて、ありがとうございます。また相談させてください。', ok: 'ありがとうございます。冬の棚田は足もとが悪いけえ、気をつけて。', poor: '寒い中ありがとうございました。風邪ひかんようにね。' },
    4: { who: '松本のおじいちゃん', great: 'わしが若い頃より、ようできとる。今年からは、あんたに頼もうかのう。', good: 'ほう、ぬかるみの中をようやった。助かったわ。', ok: 'ありがとの。お地蔵さんも喜んどられるわ。', poor: '足もとの悪い中、ありがとの。無理はせんでええけえ。' },
  };
  YAMABA_LINES[1] = { who: '岡田さん', great: 'こりゃあ見事じゃ。これなら安心して任せられるわ。', good: 'ようやってくれた。ちゃんと見てもらえるんじゃね。', ok: '刈ってはもろうたけど、端がちいと残っとるのう。', poor: 'うーん、これじゃと、まだ任せられんのう。' };
  YAMABA_LINES[12] = { who: '大西さん', great: 'あの大田が、こがあにきれいになるとはのう。借り手も見つかりそうじゃ。', good: 'すっきりしたのう。これなら人にも見せられる。', ok: 'まあ、草が減っただけでも助かるよ。', poor: 'まだ草が残っとるのう。またにしてもらおうか。' };
  // v3.1：山場の頼み（持ち主の許しがあって、はじめて刈れる）
  const YAMABA_ASK = {
    6: [6, '小川です。竹やぶ脇の畑、相続はしたんですけど、遠くてなかなか行けんのです。一度刈って、写真を送ってもらえませんか。'],
    7: ['father', '石田さんの娘さんから電話があったで。盆に親父さんと三枚田を見に来るけえ、それまでに刈っといてもらえんか、じゃと。'],
    1: [1, '寄り合いで話した大田、試しに一度刈ってみてくれんか。出来を見て、頼むか決めたいんよ。'],
    12: [12, '奥の大田、売るにしても貸すにしても、まず草をどうにかせんといけん。一度刈ってみてくれんか。'],
    9: [9, '父の棚田、枯れ草と枝だけでも片付けてもらえませんか。春からのことは、それを見て考えます。'],
    4: [4, 'わしの腰じゃ、もう田んぼの草はよう刈らん。今年はあんたに頼めんかのう。'],
  };
  function yamabaAsk(pid) { return YAMABA_ASK[pid] || [pid, `${W.OWNER_NAMES[pid]}です。田んぼ、伸びてきたけえ、刈ってもらえんかね。`]; }
  const YAMABA_GENERIC = { great: '見違えたねえ。一年でここまでになるとは思わんかった。', good: 'きれいにしてもろうて、ありがとね。', ok: 'ありがとう。暑い中、ようやってくれたね。', poor: 'ありがとね。無理はせんでよ。' };
  // v3.4：山場の見つけもの（持ち主にまつわる物）。持ち主の種類で決まる
  const FIND = {
    seller: ['境の杭', 'おお、境の杭じゃ。草に埋もれて、どこが境か分からんようになっとったんよ。これがあれば、貸すにも売るにも話が早いわ。'],
    heir: ['ブリキのおもちゃの車', 'それ……子どものころ、この田んぼで遊んで落としたやつです。親父にえらい叱られてね。まだあったんか。'],
    remote: ['古い稲刈り鎌', '親父の鎌じゃ。刃は錆びとるけど、柄は親父が自分で削ったんよ。持って帰らせてもらうわ。'],
    neighbor: ['名前入りの手ぬぐい', 'あら、去年なくした手ぬぐいじゃ。こんなところにあったんね。洗うたらまだ使えるわ。'],
    free: ['ガラスのビー玉', '孫が夏に来たとき、ここで遊んどったビー玉じゃわ。探しよったんよ。ありがとうね。'],
  };
  // v3.7：持ち主の性別（立ち絵）で言い回しを分ける。女性は「父」、男性は「親父」。驚いたときは女性「あら」、男性「ありゃ」
  const femaleOwner = pid => { try { return /woman/.test(root.SCENE.ownerLook(pid, AZ.def(pid).type).look); } catch (e) { return false; } };
  const genderize = (pid, t) => femaleOwner(pid) ? t.replace(/親父/g, '父') : t.replace(/^あら、/, 'ありゃ、');
  function findItem(pid) { return (FIND[AZ.def(pid).type] || FIND.free)[0]; }
  function findLine(pid) { return genderize(pid, (FIND[AZ.def(pid).type] || FIND.free)[1]); }
  // v3.2：「一度、刈らせて」と申し出たときの返事
  const ASK_YES = {
    neighbor: 'ほうか。ほいじゃあ、いっぺん刈ってみんさい。見とるけえね。',
    seller: '助かるわ。売るにしても貸すにしても、荒れとったら話にならんけえ。',
    free: '刈ってくれるん？　そりゃあ、ありがたいわ。',
    remote: '親父の田、ずっと気になっとったんです。お願いします。',
    heir: 'ぜひ。こっちは遠うて、どうにもならんので。',
  };
  function askLines(pid, r) {
    if (r.accepted) return [genderize(pid, ASK_YES[AZ.def(pid).type] || ASK_YES.free), `この帰省のうちは、${AZ.def(pid).name}を刈ってよい。うまく刈れば、契約の話もしやすくなる。`];
    if (r.reason === 'short') return ['このあいだ刈ったばかりじゃけえ、まだええよ。', '草が伸びたころに、また頼もう。'];
    return ['よその人に田を触らせるんは、ちいと気が進まんのう。もうちいと、村の顔なじみになってからにしてくれんか。', '集落の行事に顔を出して、地域の信頼を上げてから、また頼もう。'];
  }
  function yamabaLine(pid, grade) {
    const y = YAMABA_LINES[pid];
    if (y) return { who: y.who, text: y[grade] };
    return { who: W.OWNER_NAMES[pid], text: YAMABA_GENERIC[grade] };
  }

  // ───── 頼みごと・おすそわけ・世間話 ─────
  const REQUESTS = {
    father: { text: '物置の片づけ、手伝うてくれんか。', min: 40, st: 10 },
    coop: { text: { summer: '水路にたまった草を上げるのを、手伝うてくれんか。', winter: '水路にたまった落ち葉を上げるのを、手伝うてくれんか。', spring: '田植えの前に、水路の泥上げを手伝うてくれんか。' }, min: 60, st: 20 },
    senpai: { text: { summer: '消防団の詰所のまわりの草、刈るのを手伝うてくれんか。', winter: '消防団の詰所の、年末の片づけを手伝うてくれんか。', spring: '消防団の詰所のまわりの草、刈るのを手伝うてくれんか。' }, min: 60, st: 20 },
    young: { text: '報告の写真の撮り方、見てもらえませんか。', min: 30, st: 4 },
    shopkeeper: { text: '下の家まで、出前を届けてもらえんかね。', min: 30, st: 8 },
    priest: { text: '境内の掃除を、少し手伝っていただけませんか。', min: 40, st: 10 },
  };
  // v3.11：おすそわけは季節で変える（冬に冷えた麦茶やきゅうりが出ていた）
  const GIFTS = {
    father: { text: { summer: '父が冷えた麦茶を出してくれた。', winter: '父が熱いお茶とみかんを出してくれた。', spring: '父が新茶をいれてくれた。' }, st: 10 },
    shopkeeper: { text: 'おばちゃんが、焼きたてのお好み焼きを包んでくれた。', st: 12 },
    senpai: { text: { summer: '先輩が「飲め」と冷えたラムネをくれた。', winter: '先輩が「飲め」と温かい缶コーヒーをくれた。', spring: '先輩が「飲め」と缶コーヒーをくれた。' }, st: 8 },
    young: { text: { summer: '若手が採れたてのきゅうりをくれた。', winter: '若手が、庭のゆずを三つくれた。', spring: '若手が、掘りたてのたけのこをくれた。' }, st: 8 },
    priest: { text: '宮司さんが、お供えのおさがりをくれた。', st: 6 },
  };
  const seasonOf = s => s.visit ? { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[s.visit.id] : 'summer';
  const bySeason = (s, t) => typeof t === 'string' ? t : t[seasonOf(s)] || t.summer;
  const SEASON_LINES = {
    summer: {
      father: ['今日も暑いのう。昼はおとなしゅう休んどけ。', '夕立が来そうな空じゃ。'],
      coop: ['この時期は草が一晩で伸びる気がするわ。', '盆前には一回刈っとかんといけん。'],
      share: ['草刈機は、朝の涼しいうちに使うんがええ。', 'エンジンも人間も、暑さには弱いんよ。'],
      senpai: ['朝から晩まで草、草、草よ。', '今年の夏は特に暑いのう。'],
      young: ['夏の草の勢い、毎年びっくりします。', '朝五時から刈ってます。昼は無理なんで。'],
      shopkeeper: ['冷たい麦茶、置いとるよ。', '暑い中、ようやるねえ。鉄板の前よりは涼しかろうけど。'],
      priest: ['蝉がよう鳴きますね。', '夕方の境内は、少し涼しいですよ。'],
      angler: ['……水が温うなった。', '……アマゴは、もう少し上におる。'],
      clerk: ['この時期、替え刃と燃料がよく売れるんです。', '朝一番に、農家さんが燃料を買いに来ますよ。'],
    },
    winter: {
      father: ['寒いのう。こたつから出られんわ。', '雪が積もらんとええがのう。'],
      coop: ['冬の間に、来年の段取りを考えとかんとのう。'], share: ['冬は機械の手入れの季節よ。'], senpai: ['正月くらいはゆっくりしたいのう。'],
      young: ['冬は田んぼが静かで、ちょっと寂しいです。'], shopkeeper: ['正月は、餅を入れたお好み焼きを焼くんよ。'], priest: ['初詣の準備で忙しいです。'],
      angler: ['……冬の沢は、音がよう響く。'], clerk: ['冬は草刈りの道具は売れませんね。'],
    },
    spring: {
      father: ['田植えの前は、気が急くのう。'], coop: ['連休は田植えで、どこも人手が足りんのよ。'], share: ['草刈機、冬の間に直しといた。'],
      senpai: ['田植えが済むまでは休みなしよ。'], young: ['田植え、手伝ってもらえると助かります。'], shopkeeper: ['春キャベツが甘いけえ、今がいちばんおいしいんよ。'],
      priest: ['新緑がきれいですね。'], angler: ['……水が戻ってきた。'], clerk: ['春は苗と肥料の季節です。'],
    },
  };
  // 自分のしたことへの反応
  function reactions(s, who) {
    const out = [], g = s.story, recent = g.recent || [];
    const nm = PEOPLE[who].name;
    for (const r of recent.slice(-6).reverse()) {
      if (r.kind === 'mow' && r.pid) {
        const d = AZ.def(r.pid);
        out.push({ k: 'mow' + r.pid, t: who === 'father' ? `${d.name}、刈ったんか。ようやった。` : who === 'shopkeeper' ? `${d.name}のとこ、きれいになったねえ。` : who === 'angler' ? `……${d.name}、見違えた。` : `${d.name}、刈りよったじゃろ。きれいになっとった。` });
      }
      if (r.kind === 'shop' && (r.item === 'buy' || r.item === 'repair')) out.push({ k: 'cutter', t: who === 'senpai' ? (r.item === 'buy' ? 'ええ刈払機を買うたのう。刃は石に当てんようにの。' : '古いのを直したんか。大事に使えよ。刃は石に当てんようにの。') : who === 'father' ? (r.item === 'buy' ? '新しい刈払機、買うたんか。軽そうでええのう。' : 'あの刈払機、動くようになったんか。じいさんも喜ぶわ。') : who === 'clerk' ? (r.item === 'buy' ? 'あの刈払機、使い心地はどうですか。' : '直した刈払機、調子はどうですか。') : '刈払機、手に入れたんじゃね。' });   // v3.11：店の品の名前が 'buy' なのに 'buyCutter' を見ていて、買ったときの反応が出ていなかった
      if (r.kind === 'event' && r.ev === 'gathering' && r.joined) out.push({ k: 'gath', t: who === 'coop' ? '一斉草刈り、来てくれて助かったわ。' : '一斉草刈り、出とったね。' });
      if (r.kind === 'event' && r.ev === 'gathering' && r.joined === false) out.push({ k: 'gathno', t: who === 'coop' ? 'この前の一斉草刈りは、おらんかったのう。' : '一斉草刈り、来んかったね。' });
      if (r.kind === 'help' && r.cid && PEOPLE[who].cid === r.cid) out.push({ k: 'help', t: 'この前は手伝うてくれて、ありがとの。' });
    }
    if (s.rep >= 70) out.push({ k: 'rep70', t: '谷の皆が、あんたの話をしよるよ。' });
    return out;
  }

  // ───── 状態 ─────
  function st(s) {
    if (!s.story) s.story = { rel: {}, done: [], flags: {}, talked: {}, todayCh: {}, req: {}, gift: {}, used: {}, recent: [], tales: {}, phoned: {} };
    for (const k of ORDER) if (!PEOPLE[k].cid && s.story.rel[k] === undefined) s.story.rel[k] = PEOPLE[k].rel0 || 0;
    return s.story;
  }
  // v3：「仲」はやめ、読んだ章の数（物語の進み）だけにする。
  // 協力者に仕事を頼めるか（s.rel）は、読んだ章の数から決める：1章で頼める（30）、3章で頼りになる（60）
  function chaptersRead(s, who) { const list = who === 'family' ? FAMILY : CH[who]; return list.filter(c => st(s).done.includes(c.id)).length; }
  function relFromChapters(n) { return n >= 3 ? 60 : n >= 1 ? 30 : 0; }
  function syncRel(s) {
    if (!s.rel) return;
    const coop = relFromChapters(chaptersRead(s, 'coop'));
    s.rel.coop = coop; s.rel.share = coop;           // 共同利用の会は組合長の物語で決まる
    s.rel.senpai = relFromChapters(chaptersRead(s, 'senpai'));
    s.rel.young = s.youngMet ? relFromChapters(chaptersRead(s, 'young')) : 0;
  }
  function relOf(s, who) { return relFromChapters(chaptersRead(s, who)); }
  function addRelTo(s, who, n) { const p = PEOPLE[who]; if (p.cid) return; else st(s).rel[who] = Math.max(0, Math.min(100, st(s).rel[who] + n)); }
  const dayKey = s => s.visit ? `${s.visit.id}:${s.visit.day}` : 'remote';
  const done = (s, id) => st(s).done.includes(id);
  const flag = (s, f) => !!st(s).flags[f];
  // その人が今いるか（若手は知り合ってから）
  function present(s, who) {
    const p = PEOPLE[who];
    if (p.needYoung && !s.youngMet) return false;
    return true;
  }
  function peopleAt(s, loc) { return ORDER.filter(k => PEOPLE[k].place === loc && present(s, k)); }
  // 次に読める章
  const VORDER = ['summer1', 'newyear', 'gw', 'summer2'];
  // 帰らなかった帰省の章は「見逃した」として飛ばし、物語は次の章から続く
  // v3.11：結末に関わる章（選択肢がある・印が付く）は、その帰省で読み逃しても、次の帰省や電話の夜で読める
  const ROUTE_FLAGS = ['young_trust', 'senpai_partner', 'coop_plan', 'clerk_partner', 'fam_talk', 'priest_help'];   // 結末の条件に使う印
  const decisive = c => !c.end && !!((c.choices && c.choices.some(x => ROUTE_FLAGS.includes(x.flag))) || (c.reward && ROUTE_FLAGS.includes(c.reward.flag)));
  const evJoined = (s, ev) => !!((s.vs && s.vs.events && s.vs.events[ev] === 'joined') || st(s).flags['ev_' + ev]);
  function nextChapter(s, who) {
    const list = CH[who], g = st(s);
    const cur = s.visit ? VORDER.indexOf(s.visit.id) : 99;
    const old = c => VORDER.indexOf(c.visit) < cur;
    const i = list.findIndex(c => !g.done.includes(c.id) && (!old(c) || (decisive(c) && !(g.phoneSkip || []).includes(c.id))));
    if (i < 0) return null;
    const c = list[i];
    if (!s.visit) return null;
    if (!old(c)) {
      if (c.visit !== s.visit.id) return null;
      if (c.day && s.visit.day < c.day) return null;
      if (c.afterEvent && !evJoined(s, c.afterEvent) && !(c.orDay && s.visit.day >= c.orDay)) return null;
    }
    if (c.need && !flag(s, c.need)) return c.alt ? c : null;
    if (g.todayCh[who] === dayKey(s)) return null;      // 1人1日1章まで
    return c;
  }
  // その章で読む行（行事に出なかったとき・条件を満たさなかったときの言いかえ）
  function linesFor(s, c) {
    if (c.alt && ((c.alt.need && flag(s, c.alt.need)) || (c.alt.notFlag && !flag(s, c.alt.notFlag) && !(c.alt.notMember && s.mechs && s.mechs.member)) || (c.need && !flag(s, c.need)))) return c.alt.lines;
    if (c.afterEvent && c.noEvent && !evJoined(s, c.afterEvent)) return c.noEvent;
    return c.lines;
  }
  function hasRequest(s, who) {
    const g = st(s);
    return !!REQUESTS[who] && g.req[who] !== (s.visit ? s.visit.id : '') && g.reqOffer && g.reqOffer[who] === dayKey(s);
  }
  // 地図や場所の絵に出す印：'!'（物語が進む）／'?'（頼みごと）
  function markAt(s, loc) {
    const ps = peopleAt(s, loc);
    if (ps.some(k => nextChapter(s, k))) return '!';
    if (ps.some(k => hasRequest(s, k))) return '?';
    return '';
  }
  // 毎朝、頼みごとを出す人を決める（数日に1回くらい）
  function morning(s) {
    const g = st(s); g.reqOffer = {};
    const rnd = AZ.mulberry32((s.seed || 1) * 7919 + s.visit.day * 131 + s.visit.id.length * 17);
    for (const k of Object.keys(REQUESTS)) if (g.req[k] !== s.visit.id && rnd() < 0.18 && present(s, k)) g.reqOffer[k] = dayKey(s);
  }
  function remember(s, r) { const g = st(s); r.vid = s.visit ? s.visit.id : null; g.recent.push(r); if (g.recent.length > 12) g.recent.shift(); }

  // ───── 話す ─────
  // 戻り値：{ kind, who, lines, choices?, chapter?, min }
  // 「話す」にかかる分（ボタンの表示と、実際に過ぎる時間をそろえる）
  function talkMin(s, who) {
    if (root.TALK && root.TALK.firstPending(s, who)) return 10;
    if (nextChapter(s, who)) return 30;
    if (hasRequest(s, who)) return 10;
    if (root.TALK && root.TALK.has(who)) return root.TALK.talkMin(s, who);
    return st(s).talked[who] !== dayKey(s) ? 10 : 5;
  }
  function phoneMin(s) { const g = st(s); return FAMILY.find(c => !g.done.includes(c.id) && (c.visit === s.visit.id || (decisive(c) && VORDER.indexOf(c.visit) < VORDER.indexOf(s.visit.id))) && (!c.need || flag(s, c.need) || (c.again && c.visit === s.visit.id && done(s, 'fam3')))) ? 15 : 10; }
  function talk(s, who) {
    const g = st(s), p = PEOPLE[who], key = dayKey(s);
    const first = g.talked[who] !== key;
    g.talked[who] = key;
    if (first) { if (p.cid) AZ.visitTalk(s, p.cid); else addRelTo(s, who, C.REL.talk || 4); }
    
    // v3.18：その帰省で最初に交わす会話（「よう帰ったのう」「はじめまして」）は、物語の章より先
    if (root.TALK && root.TALK.firstPending(s, who)) return root.TALK.talk(s, who);
    const ch = nextChapter(s, who);
    if (ch) {
      g.todayCh[who] = key;
      let lines = linesFor(s, ch);
      if (ch.id === 'father3' && s.visit && s.visit.day !== 3) lines = lines.map(l => [l[0], l[1], l[2].replace('大みそかの夜', s.visit.day === 4 ? '元日の夜' : '正月の夜')]);   // v3.3：大みそかに読めなかったとき
      if (!ch.choices) finishChapter(s, who, ch);
      else g.pending = { who, chapter: ch.id };
      return { kind: 'chapter', who, chapter: ch.id, title: (lines === (ch.alt && ch.alt.lines) && ch.alt.title) || ch.title, lines, choices: ch.choices ? ch.choices.map(c => ({ id: c.id, label: c.label })) : null, min: 30, end: !!ch.end };
    }
    if (hasRequest(s, who)) {
      const r = REQUESTS[who];
      g.pending = { who, request: true };
      return { kind: 'request', who, lines: [[who, 'normal', bySeason(s, r.text)]], choices: [{ id: 'accept', label: `引き受ける（${r.min}分・体力${r.st}）` }, { id: 'decline', label: '今日は断る' }], min: 10 };
    }
    if (first && GIFTS[who] && g.gift[who] !== s.visit.id && !(root.TALK && root.TALK.has(who))) {
      const rnd = AZ.mulberry32((s.seed || 1) + s.visit.day * 977 + who.length * 31)();
      const gf = GIFTS[who];
      if (rnd < 0.3) {
        g.gift[who] = s.visit.id;
        if (gf.st) s.vs.stamina = Math.min(root.VISIT.maxSt(s), s.vs.stamina + gf.st);
        return { kind: 'gift', who, lines: [[who, 'smile', pickLine(s, who)], ['n', '', bySeason(s, gf.text)]], min: 10 };
      }
    }
    // v3.18：会話の束がある人は、条件つきの会話（1日5本まで、そのあとはひと言）
    const TK = root.TALK;
    if (TK && TK.has(who)) {
      const t = TK.talk(s, who);
      if (first && !t.choices) {
        if (GIFTS[who] && g.gift[who] !== s.visit.id && AZ.mulberry32((s.seed || 1) + s.visit.day * 977 + who.length * 31)() < 0.3) {
          const gf = GIFTS[who]; g.gift[who] = s.visit.id;
          if (gf.st) s.vs.stamina = Math.min(root.VISIT.maxSt(s), s.vs.stamina + gf.st);
          t.lines.push(['n', '', bySeason(s, gf.text)]); t.gift = true;
        }
        const rumor = rumorOf(s, who); if (rumor) t.lines.push(['n', '', rumor]);
      }
      return t;
    }
    // 世間話：反応 → うわさ → 季節
    const lines = [[who, first ? 'smile' : 'normal', pickLine(s, who)]];
    const rumor = first ? rumorOf(s, who) : null;
    if (rumor) lines.push(['n', '', rumor]);
    return { kind: 'chatter', who, lines, min: first ? 10 : 5 };
  }
  function pickLine(s, who) {
    const g = st(s), used = g.used[who] || (g.used[who] = []);
    const cand = reactions(s, who).filter(r => !used.includes(r.k));
    if (cand.length) { used.push(cand[0].k); return cand[0].t; }
    const season = s.visit ? { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[s.visit.id] : 'summer';
    const pool = (SEASON_LINES[season][who] || ['……。']);
    const k = (g.lineIdx = (g.lineIdx || 0) + 1);
    let line = pool[(k + who.length) % pool.length];
    if (line === g.last && pool.length > 1) line = pool[(k + who.length + 1) % pool.length];
    g.last = line;
    return line;
  }
  // うわさ：持ち主の分からない区画の手がかりや、相談が近い地主の話（商店は出やすい）
  function rumorOf(s, who) {
    const g = st(s);
    const chance = who === 'shopkeeper' ? (flag(s, 'shop_flyer') ? 0.7 : 0.45) : who === 'priest' && flag(s, 'priest_help') ? 0.5 : 0.2;
    const rnd = AZ.mulberry32((s.seed || 3) * 31 + s.visit.day * 53 + who.length * 7 + (s.vs ? s.vs.time : 0))();
    if (rnd > chance) return null;
    const unknown = s.parcels.filter(p => !p.known && AZ.def(p.id).type !== 'heir');
    if (unknown.length) {
      const p = unknown[Math.floor(rnd * 997) % unknown.length];
      const r = AZ.addClue(s, p.id, 1, 'rumor');
      return r && r.known ? `うわさ話から、${AZ.def(p.id).name}の持ち主が分かった。` : `うわさ話で、${AZ.def(p.id).name}の持ち主の手がかりを聞いた。`;
    }
    const soon = s.parcels.find(p => p.met && !p.consulted && p.status !== 'contract');
    if (soon) return `${W.OWNER_NAMES[soon.id]}が、田のことで悩んでいるらしい。`;
    return null;
  }
  function finishChapter(s, who, ch, choice) {
    const g = st(s);
    if (!g.done.includes(ch.id)) g.done.push(ch.id);
    if (ch.reward) applyFx(s, who, ch.reward);
    if (choice) applyFx(s, who, choice);
    if (ch.end) g.flags[who + '_end'] = true;
    syncRel(s);
  }
  function applyFx(s, who, fx) {
    const g = st(s);
    if (fx.rel) addRelTo(s, who, fx.rel);
    if (fx.rep) AZ.addRep(s, fx.rep);
    if (fx.flag) g.flags[fx.flag] = true;
    if (fx.money) { s.money += fx.money; if (fx.money < 0) s.stats.other = (s.stats.other || 0) - fx.money; }
    if (fx.exp) root.VISIT.addExp(s, Object.values(fx.exp).reduce((a, b) => a + b, 0));
  }
  // 選択肢を選ぶ。戻り値：{ ok, note, min, st }
  function choose(s, id) {
    const g = st(s), pd = g.pending;
    if (!pd) return { ok: false };
    g.pending = null;
    if (pd.talk) return root.TALK.choose(s, pd, id);
    if (pd.request) {
      const r = REQUESTS[pd.who];
      g.req[pd.who] = s.visit.id;
      if (id === 'accept') { addRelTo(s, pd.who, 8); AZ.addRep(s, 1); root.VISIT.addExp(s, root.VISIT.VCONF.EXP.request); return { ok: true, note: `${PEOPLE[pd.who].name}の頼みを引き受けた`, min: r.min, st: r.st, accepted: true }; }
      addRelTo(s, pd.who, -3);
      return { ok: true, note: `${PEOPLE[pd.who].name}の頼みを断った`, min: 0, st: 0 };
    }
    const list = pd.who === 'family' ? FAMILY : CH[pd.who];
    if (pd.again) {   // 2年目の夏に、もう一度だけ聞かれた家族の話
      const ch = list.find(x => x.id === pd.chapter), c = ch.again.choices.find(x => x.id === id); if (!c) return { ok: false };
      if (!g.done.includes(ch.id)) g.done.push(ch.id); if (c.flag) g.flags[c.flag] = true; g.flags.fam_end = true;
      return { ok: true, note: c.note, min: 0, st: 0 };
    }
    const ch = list.find(c => c.id === pd.chapter), c = ch.choices.find(x => x.id === id);
    if (!c) return { ok: false };
    if (pd.who === 'family') { if (!g.done.includes(ch.id)) g.done.push(ch.id); if (c.flag) g.flags[c.flag] = true; }
    else finishChapter(s, pd.who, ch, c);
    return { ok: true, note: c.note, min: c.min || 0, st: 0 };
  }
  // 家族に電話する（実家で夜、帰省ごとに1回）
  function canPhone(s) { const g = st(s); return s.visit && g.phoned[s.visit.id] !== true; }
  function phone(s) {
    const g = st(s); g.phoned[s.visit.id] = true;
    const f = FAMILY.find(c => !g.done.includes(c.id) && (c.visit === s.visit.id || (decisive(c) && VORDER.indexOf(c.visit) < VORDER.indexOf(s.visit.id) && !(g.phoneSkip || []).includes(c.id))) && (!c.need || flag(s, c.need) || (c.again && c.visit === s.visit.id && done(s, 'fam3'))));
    if (f && f.need && !flag(s, f.need) && f.again) { g.pending = { who: 'family', chapter: f.id, again: true }; return { kind: 'chapter', who: 'family', chapter: f.id, title: f.again.title, lines: f.again.lines, choices: f.again.choices.map(c => ({ id: c.id, label: c.label })), min: 15 }; }
    if (!f) return { kind: 'chatter', who: 'family', lines: [['n', '', '家族と電話で少し話した。子どもの声が遠くに聞こえた。']], min: 10 };
    if (f.choices) g.pending = { who: 'family', chapter: f.id };
    else { g.done.push(f.id); if (f.end) g.flags.fam_end = true; }
    return { kind: 'chapter', who: 'family', chapter: f.id, title: f.title, lines: f.lines, choices: f.choices ? f.choices.map(c => ({ id: c.id, label: c.label })) : null, min: 15 };
  }
  // v3：帰らなかった帰省の章を、電話の夜に短く届ける（1回に1章まで）。
  // 選択肢のある章（結末の分かれ目）を先に、その次は協力者の章を優先する
  function missedFor(s, vid) {
    const g = st(s), out = [];
    for (const who of ORDER) {
      const c = vid === 'decisive' ? CH[who].find(x => decisive(x) && !g.done.includes(x.id) && !(g.phoneSkip || []).includes(x.id) && (s.visitsDone || []).includes(x.visit))
        : CH[who].find(x => x.visit === vid && !g.done.includes(x.id) && !(g.phoneSkip || []).includes(x.id));
      if (!c || c.end) continue;
      if (who === 'young' && !s.youngMet) continue;
      if (c.need && !flag(s, c.need)) continue;
      out.push({ who, ch: c, w: (c.choices ? 10 : 0) + (PEOPLE[who].cid ? 3 : 0) + (who === 'father' ? 2 : 0) });
    }
    const f = FAMILY.find(x => (vid === 'decisive' ? decisive(x) && (s.visitsDone || []).includes(x.visit) : x.visit === vid) && !g.done.includes(x.id) && !(g.phoneSkip || []).includes(x.id) && (!x.need || flag(s, x.need)));
    if (f && !f.end) out.push({ who: 'family', ch: f, w: (f.choices ? 10 : 0) + 4 });
    return out.sort((a, b) => b.w - a.w);
  }
  // 電話で届いた章を読む（choiceId は選択肢のある章だけ）
  function readByPhone(s, who, chId, choiceId) {
    const g = st(s), list = who === 'family' ? FAMILY : CH[who], ch = list.find(c => c.id === chId);
    if (!ch) return { ok: false };
    const c = ch.choices ? (ch.choices.find(x => x.id === choiceId) || ch.choices[ch.choices.length - 1]) : null;
    if (who === 'family') { if (!g.done.includes(ch.id)) g.done.push(ch.id); if (c && c.flag) g.flags[c.flag] = true; }
    else finishChapter(s, who, ch, c);
    syncRel(s);
    return { ok: true, note: c ? c.note : `${who === 'family' ? '家族' : PEOPLE[who].name}から電話があった` };
  }
  // 届かなかった章は「見逃した」として飛ばす
  function skipMissed(s, vid) { const g = st(s); g.phoneSkip = g.phoneSkip || []; for (const who of ORDER) CH[who].filter(c => c.visit === vid && !g.done.includes(c.id) && !c.end && !decisive(c)).forEach(c => g.phoneSkip.push(c.id)); FAMILY.filter(c => c.visit === vid && !g.done.includes(c.id) && !c.end && !decisive(c)).forEach(c => g.phoneSkip.push(c.id)); }   // 結末に関わる章は飛ばさない（あとの電話の夜や帰省で読める）
  // 地主の短い話（2回目以降に話したとき、1回だけ）
  function ownerTale(s, pid) {
    const g = st(s), t = OWNER_TALES[pid];
    if (!t || g.tales[pid]) return null;
    g.tales[pid] = true;
    const p = AZ.parcel(s, pid);
    if (t.effect.needSoon && p.needAt > s.turn + 1) p.needAt = s.turn + 1;
    return t;
  }
  // 物語の進み具合（ステータス用）
  function progress(s, who) {
    const list = who === 'family' ? FAMILY : CH[who];
    const cur = s.visit ? VORDER.indexOf(s.visit.id) : (s.mode === 'end' ? 4 : VORDER.indexOf(s.pendingVisit || 'summer1'));
    return { done: list.filter(c => done(s, c.id)).length, total: list.length, read: list.filter(c => done(s, c.id)), missed: list.filter(c => !done(s, c.id) && VORDER.indexOf(c.visit) < cur).length };
  }

  // ───── 結末 ─────
  const ENDINGS = {
    continue: { name: '自分で続ける', scene: '埼玉から窓口を続ける。' },
    successor: { name: '後継者に託す', scene: '窓口の看板を掛ける。自分は相談役として電話を受ける側に回る。' },
    sell: { name: '窓口を売る', scene: '契約と協力者の名簿を引き継ぐ。売れたお金が年間収支に足される。' },
    move: { name: '小谷へ移り住む', scene: '往復の費用がなくなり、窓口を谷の中から続ける。父の田を一緒に刈る。' },
    community: { name: '地域に託す', scene: '村の人が集まる草刈りの日。窓口は地域の共同作業に引き継がれる。' },
    close: { name: '窓口を閉じる', scene: '帰りの新幹線で、父と電話で次の手を話す。' },
    fail: { name: '続けられなくなる', scene: '契約した地主一人ひとりに電話をかけ、頭を下げる。' },
  };
  const BIZ_CONTRACTS = 4, BIZ_JOBS = 3;
  const SELL_MIN = 5, MOVE_COST = 0, MOVE_REP = 70, YOUNG_JOBS = 6, SENPAI_JOBS = 4;
  function salePrice(s) { return s.parcels.filter(p => p.status === 'contract').reduce((a, p) => a + (p.fee || 0), 0); }
  // v3.1：主人公の心の声（数字は使わず、きのうの出来事と季節から決める）
  function innerVoice(s) {
    const v = s.vs, d = v && v.diary[v.diary.length - 1], sea = { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[s.visit.id];
    const ev = d ? d.entries : [];
    const has = k => ev.some(e => e.kind === k);
    const y = v && v.yamaba.find(q => !q.done && (Array.isArray(q.day) ? q.day.includes(s.visit.day) : q.day === s.visit.day));
    if (y) return '今日は頼まれた田だ。気が乗らなくても、仕事は仕事。';
    if (d && has('rest')) return 'よく寝た。たまには、何もしない日もいる。';
    if (ev.some(e => e.kind === 'contract' && e.accepted === false)) return 'きのう断られたのが、まだ引っかかっている。';
    if (has('mow') || ev.some(e => e.yamaba)) return sea === 'summer' ? '腕がまだ重い。今日も暑くなりそうだ。……正直、外に出たくない。' : '腕がまだ重い。草のことを考えると、布団から出たくなくなる。';
    if (ev.some(e => (e.kind === 'contract' && e.accepted) || e.story)) return 'きのうは悪くない日だった。今日も少しは動ける気がする。';
    if (v && s.visit.day === (AZ.visitDef(s.visit.id).days)) return '今日で帰る。やり残したことは……考えないことにしよう。';
    const pool = { summer: ['セミの声で目が覚めた。', '父の味噌汁がうまい。今日は何から片付けようか。', '向こうの田で、もう誰かが刈っている音がする。', '埼玉の仕事のメールが気になる。……見ないことにした。'], winter: ['息が白い。こたつから出たくない。', '正月くらい、草のことは忘れたい。'], spring: ['田んぼに水が入る季節だ。少しだけ気分がいい。', '連休なのに、結局ここで草の話をしている。'] }[sea];
    return pool[(s.visit.day + s.turn) % pool.length];
  }
  function diaryVoice(s, d) {
    const ev = d.entries, has = k => ev.some(e => e.kind === k), sea = d.sea || (s.visit ? { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[s.visit.id] : 'summer');   // 最終日の夜は帰省がもう終わっている
    if (has('rest')) return { summer: '何もしない一日だった。父と縁側でスイカを食べた。', winter: '何もしない一日だった。こたつで父とみかんを食べた。', spring: '何もしない一日だった。父と土手でつくしを摘んだ。' }[sea];
    if (has('mow') || ev.some(e => e.yamaba)) return '正直、しんどかった。それでも、刈った田を見ると少しすっとする。';
    if (ev.some(e => e.kind === 'contract' && e.accepted === false)) return '断られるのは、何度目でもこたえる。';
    if (ev.some(e => e.story)) return '話を聞くと、谷のことが少し分かった気がする。';
    return '';
  }
  // v3.1：持ち主の望みと、断るときの言い方（持ち主の言葉で、理由と直し方が分かるように）
  const WISH_LINES = {
    cut: '刈ってもろうたら、それで十分なんよ。',
    watch: '遠くにおるけえ、写真で様子が分かると安心なんじゃが。',
    full: '草のことも、お金のことも、まとめて任せられたら助かるんです。',
  };
  const WISH_SHORT = { cut: '刈ってもらえば十分', watch: '写真で様子を知りたい', full: 'まとめて任せたい' };
  function rejectLines(r) {
    switch (r.reason) {
      case 'timing': return [(r.ready === 'gw' ? '春までは、まだ自分で刈れるけえ。' : '秋までは、まだ自分で刈れるけえ。') + '田んぼの税金は年に千円ちょっとじゃけえ、急がんのよ。' + (r.ready === 'gw' ? '連休のころに、また声をかけてくれんか。' : '正月に帰ったら、また声をかけてくれんか。'), '時期を待つしかなさそうだ。'];
      case 'trust': return ['あんたのことは、まだよう知らんけえね。もうちいと、谷で顔を見てからにさせてもらえんか。', '行事に出たり頼みごとを引き受けたりして、谷の人に顔を覚えてもらおう。'];
      case 'fit':
        if (r.gamble) return [r.want === 'cut' ? 'そこまでは要らんよ。刈ってもろうたら十分なんよ。' : '帳簿までは要らんよ。写真で十分じゃ。', 'この帰省のうちは、もう持ちかけられない。'];
        return [r.want === 'watch' ? '刈るだけじゃと、遠くから様子が分からんのよ。写真で知らせてもらえんかね。' : '草だけじゃのうて、帳簿のことまで任せたいんです。', '望みに合った種類なら、持ちかけ直せる。'];
      case 'price': return ['その値段じゃと、ちょっと手が出んのう。', '安い種類にするか、秋の電話の夜に料金を見直そう。'];
    }
    return ['もう少し考えさせてほしいんよ。', ''];
  }
  // 選べる道の一覧。各道の conds：[満たしたか, 条件のことば]。ok=false の道には why（足りないもの）
  function endingOptions(s) {
    const r = AZ.result(s), contracts = s.parcels.filter(p => p.status === 'contract').length;
    if (!(r.green >= 0)) { const counted = s.parcels.filter(p => p.status !== 'converted'); r.green = counted.filter(p => p.grass < C.TH.rough).length / counted.length; }   // まだ遠隔の記録がないときは、いまの谷の様子
    const jobs = (c) => (s.stats.jobsBy && s.stats.jobsBy[c]) || 0;
    const out = [];
    const add = (id, conds) => { const m = conds.filter(c => !c[0]).map(c => c[1]); out.push(Object.assign({ id, ok: !m.length, why: m, conds: conds.map(c => ({ ok: !!c[0], text: c[1], gauge: c[2] || null, how: c[3] || '' })), next: (conds.find(c => !c[0]) || [])[3] || '' }, ENDINGS[id])); };
    // v3.5：条件ごとに「どうすれば進むか」（4つ目）。残りの章や件数も入れる
    const left = who => { const pg = progress(s, who); return Math.max(0, pg.total - pg.done); };
    const leftTxt = who => left(who) ? `${PEOPLE[who].name}の話をあと${left(who)}章読む` : `${PEOPLE[who].name}の話を読む`;
    const HOW_PROFIT = '電話の夜に値段と人の手配を見直し、赤字の区画を減らす';
    // gauge：{ v, max, mark }（数字は出さず、ゲージと目盛りで見せる）
    add('continue', [[contracts >= 1, '契約を1件以上', null, '持ち主に会って、契約を持ちかける'], [r.profit >= 0, '1年を黒字で終える', null, HOW_PROFIT]]);
    const youngOk = flag(s, 'young_trust') && jobs('young') >= YOUNG_JOBS;
    const senpaiOk = flag(s, 'senpai_partner') && jobs('senpai') >= SENPAI_JOBS;
    const succRead = (youngOk && flag(s, 'young_end')) || (senpaiOk && flag(s, 'senpai_end'));
    const jobRate = Math.max(jobs('young') / YOUNG_JOBS, jobs('senpai') / SENPAI_JOBS);
    const storyConds = [
      [flag(s, 'young_trust') || flag(s, 'senpai_partner'), '若手に任せるか、先輩に手伝いを頼む', null, '移住してきた若手か先輩の話を読み進める（「任せる」「手伝う」の話が出る）'],
      [youngOk || senpaiOk, 'その人に何度も仕事を頼む', { v: Math.min(1, jobRate), max: 1 }, '帰省中や電話の夜に、その人へ区画の草刈りを頼む'],
      [succRead, 'その人の物語を最後まで', null, flag(s, 'senpai_partner') && !flag(s, 'young_trust') ? leftTxt('senpai') : leftTxt('young')],
    ];
    // v3.8：経営の道。契約と実績がそろえば、帳簿を見た若手か先輩のほうから「やらせてほしい」と申し出る（物語を読まなくても届く）
    const helpJobs = jobs('young') + jobs('senpai');
    const bizConds = [
      [contracts >= BIZ_CONTRACTS, `契約を${BIZ_CONTRACTS}件以上`, { v: Math.min(contracts, BIZ_CONTRACTS), max: BIZ_CONTRACTS }, `契約をあと${Math.max(0, BIZ_CONTRACTS - contracts)}件。持ち主を訪ねて契約を持ちかける`],
      [helpJobs >= BIZ_JOBS, '若手や先輩に、草刈りを何度も頼む', { v: Math.min(1, helpJobs / BIZ_JOBS), max: 1 }, '帰省中や電話の夜に、若手や先輩へ区画の草刈りを頼む'],
      [r.profit >= 0, '1年を黒字で終える', null, HOW_PROFIT],
    ];
    const storyOk = storyConds.every(c => c[0]), bizOk = bizConds.every(c => c[0]);
    // v3.11：若手にも先輩にも任せないと決めたら、物語の道は閉じる（経営の道の案内に切りかえる）
    const storyClosed = done(s, 'young4') && !flag(s, 'young_trust') && done(s, 'senpai4') && !flag(s, 'senpai_partner');
    const useBiz = bizOk || storyClosed || (!storyOk && !(flag(s, 'young_trust') || flag(s, 'senpai_partner')) && contracts >= 2);
    add('successor', useBiz ? bizConds : storyConds);
    if (storyOk && useBiz) { const o = out[out.length - 1]; o.ok = true; o.why = []; }
    add('sell', [[contracts >= SELL_MIN, `契約を${SELL_MIN}件以上`, { v: Math.min(contracts, SELL_MIN), max: SELL_MIN }, `契約をあと${Math.max(0, SELL_MIN - contracts)}件。持ち主を訪ねて契約を持ちかける`], [r.profit >= 0, '1年を黒字で終える', null, HOW_PROFIT], [(flag(s, 'coop_end') && flag(s, 'coop_plan')) || (flag(s, 'clerk_end') && flag(s, 'clerk_partner')), '組合長か店員から、窓口を引き取る話が出る', null, !flag(s, 'coop_plan') && !flag(s, 'clerk_partner') ? '組合長の段取り表づくりを手伝うか、店員と「いつか一緒に」と話す' : flag(s, 'coop_plan') ? leftTxt('coop') : leftTxt('clerk')]]);
    add('move', [[flag(s, 'fam_talk'), '家族と、移り住む話をする', null, '電話の夜に、家族と話す'], [flag(s, 'father_end') && flag(s, 'fam_end'), '父と家族の物語を最後まで', null, left('father') ? leftTxt('father') : '電話の夜に家族の話を最後まで聞く'], [s.rep >= MOVE_REP, '谷の人に信頼される', { v: s.rep, max: 100, mark: MOVE_REP }, '行事に出る・頼まれごとをこなす・田畑をきれいに刈って、地域の信頼を上げる']]);
    add('community', [[flag(s, 'priest_help'), '宮司さんと名簿の話をする', null, `神社で宮司さんと話す（${leftTxt('priest')}）`], [r.green >= C.END.green, '谷の草を保つ', { v: Math.max(0, r.green), max: 1, mark: C.END.green }, '荒れた田畑を減らす（自分で刈る・契約して手入れを頼む）'], [flag(s, 'priest_end'), '宮司さんの物語を最後まで', null, leftTxt('priest')]]);
    add('close', []);
    // v3.11：選んだあとに開き直せない道は「この道は閉じた」と出す（もうできない手順を出し続けない）
    const closeRoad = (id, why) => { const o = out.find(x => x.id === id); if (o && !o.ok) { o.closed = true; o.next = `この道は閉じた（${why}）`; o.why = [o.next]; } };
    if (done(s, 'coop2') && !flag(s, 'coop_plan') && done(s, 'clerk2') && !flag(s, 'clerk_partner')) closeRoad('sell', '組合長の段取り表も、店員との話も断った');
    if (done(s, 'fam3') && !flag(s, 'fam_talk') && done(s, 'fam4')) closeRoad('move', '家族と、今の暮らしを続けると決めた');
    if (!flag(s, 'fam_talk') && done(s, 'fam3') && !done(s, 'fam4')) { const o = out.find(x => x.id === 'move'); if (o && !o.ok) { o.conds[0].how = '2年目の夏、実家から家族に電話すると、もう一度だけ聞かれる'; o.next = o.conds[0].ok ? o.next : '2年目の夏、実家から家族に電話する'; } }
    // 手元のお金が赤字で1年を終えると、続けられない（窓口を売れるなら、売ったお金で埋められる）
    if (s.money < 0) {
      const sellOk = out.find(o => o.id === 'sell').ok && s.money + salePrice(s) >= 0;
      for (const o of out) {
        if (o.id === 'sell' && sellOk) continue;
        if (o.id === 'close') { Object.assign(o, ENDINGS.fail, { id: 'fail', ok: true, why: [], conds: [] }); continue; }
        if (o.ok) { o.ok = false; o.why = ['手元のお金が赤字']; }
        o.conds = o.conds.concat([{ ok: false, text: '手元のお金を赤字にしない', how: HOW_PROFIT }]); o.next = o.next || HOW_PROFIT;
      }
    }
    return out;
  }
  // 結末を決める
  function finalize(s, id) {
    const g = st(s);
    if (id === 'sell') { const v = salePrice(s); s.money += v; g.salePrice = v; }
    if (id === 'move') s.money -= MOVE_COST;
    s.ending = id;
    const r = AZ.result(s);
    r.ending = id; r.salePrice = g.salePrice || 0;
    s.result = r;
    return r;
  }

  const STORY = { linesFor, decisive, present, femaleOwner, findItem, findLine, askLines, innerVoice, diaryVoice, yamabaAsk, WISH_LINES, WISH_SHORT, rejectLines, talkMin, phoneMin, YAMABA_LINES, yamabaLine, chaptersRead, syncRel, missedFor, readByPhone, skipMissed, MOVE_COST, PEOPLE, ORDER, CH, FAMILY, OWNER_TALES, REQUESTS, ENDINGS, st, relOf, addRelTo, peopleAt, nextChapter, hasRequest, markAt, morning, remember, talk, choose, canPhone, phone, ownerTale, progress, endingOptions, finalize, salePrice, flag, done };
  root.STORY = STORY;
  if (typeof module !== 'undefined' && module.exports) module.exports = STORY;
})(typeof window !== 'undefined' ? window : globalThis);
