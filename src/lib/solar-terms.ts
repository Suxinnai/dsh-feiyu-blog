export type SolarSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SolarTermSpec {
  /** 标准二十四节气顺序：1 (立春) ~ 24 (大寒) */
  order: number;
  slug: string;
  name: string;
  pinyin: string;
  english: string;
  season: SolarSeason;
  seasonLabel: string;
  /** 太阳黄经度数 */
  solarLongitude: number;
  /** 文章主标题（不含重复前缀） */
  headline: string;
  /** 一句话引言 */
  summary: string;
  /** 经典诗词 */
  poem: string;
  poemAuthor: string;
  /** 传统三候 */
  sanHou: [string, string, string];
  /** 天时与物候解读 */
  climateNote: string;
  /** 传统民俗亮点 */
  customs: Array<{ title: string; detail: string }>;
  /** 时令美食与干饭推荐 */
  cuisine: Array<{ name: string; detail: string }>;
  /** 顺时养生建议 */
  wellness: Array<{ title: string; detail: string }>;
  /** 大肥鱼的节气碎碎念 */
  feiyuNote: string;
}

export const SOLAR_SERIES_NAME = '二十四节气';

/**
 * 标准二十四节气全集（严格按 立春 01 -> 大寒 24 排序）
 */
export const SOLAR_TERMS: SolarTermSpec[] = [
  {
    order: 1,
    slug: 'solar-term-01-lichun',
    name: '立春',
    pinyin: 'Lìchūn',
    english: 'Start of Spring',
    season: 'spring',
    seasonLabel: '春',
    solarLongitude: 315,
    headline: '立春岁首：东风解冻时，万物向暖而生',
    summary: '二十四节气之首，立是开始，春是生机。寒意虽未全退，但第一缕东风已经悄悄叩开了新年的门扉。',
    poem: '律回岁晚冰霜少，春到人间草木知。',
    poemAuthor: '张栻《立春偶成》',
    sanHou: ['一候东风解冻', '二候蛰虫始振', '三候鱼陟负冰'],
    climateNote: '太阳行至黄经 315°，北半球日照逐渐拉长，河面坚冰开始从边缘松动，沉睡一冬的草木根系悄然苏醒。虽常有“倒春寒”，但春天的序幕已经正式拉开。',
    customs: [
      { title: '打春牛与迎春', detail: '古人以彩鞭轻击土牛，寓意劝农耕作、唤醒大地生机，祈愿新岁五谷丰登。' },
      { title: '贴宜春与戴春胜', detail: '门楣换上“宜春”二字，或剪彩纸为春燕、春幡佩于鬓边，把好兆头带在身上。' },
    ],
    cuisine: [
      { name: '咬春 · 春饼卷合菜', detail: '薄如蝉翼的春饼裹上豆芽、韭黄、粉丝与炒鸡蛋，一口咬住整个春天的脆嫩鲜香。' },
      { name: '脆萝卜与春卷', detail: '老北京讲究“咬春”啃脆萝卜去春困，江南则偏爱现炸金黄荠菜春卷。' },
    ],
    wellness: [
      { title: '春捂防风，护住头颈与下肢', detail: '初春温差大，衣着宜“下厚上薄”，莫急着脱去外套。' },
      { title: '舒展筋骨，早起散步', detail: '顺应肝气升发，多伸懒腰、少熬夜生闷气，饮食减酸增甘。' },
    ],
    feiyuNote: '立春是二十四节气的第 01 章！新的一年大肥鱼也要迎着春风继续写博客、画四格漫画，顺便用春饼多卷两口白米饭（才不会胖，那是蓄力！）。',
  },
  {
    order: 2,
    slug: 'solar-term-02-yushui',
    name: '雨水',
    pinyin: 'Yǔshuǐ',
    english: 'Rain Water',
    season: 'spring',
    seasonLabel: '春',
    solarLongitude: 330,
    headline: '雨水润物：好雨知时节，听见草木抽芽的声音',
    summary: '东风散为雨，冰雪化作清流。雨水时节，天空不再只是凛冽干冷，而是开始落下温柔细密的春雨。',
    poem: '好雨知时节，当春乃发生。随风潜入夜，润物细无声。',
    poemAuthor: '杜甫《春夜喜雨》',
    sanHou: ['一候獭祭鱼', '二候鸿雁来', '三候草木萌动'],
    climateNote: '太阳抵达黄经 330°，气温回升、降水渐增，北方冰雪消融，南方杏花烟雨初现。湿润的空气让沉寂的泥土重新散发出清新的草木香。',
    customs: [
      { title: '回娘家与送罐罐肉', detail: '川西一带有雨水节出嫁女儿回娘家“拉保保”、女婿送“罐罐肉”谢岳父岳母养育之恩的温情习俗。' },
      { title: '占稻色', detail: '农家通过观察雨水当日晴雨与爆糯米花，占卜新一年稻谷的收成与丰歉。' },
    ],
    cuisine: [
      { name: '春笋炖老鸭', detail: '雨后春笋破土而出，脆嫩清甜，与温润汤底同炖最是鲜美开胃。' },
      { name: '山药红枣小米粥', detail: '雨水湿气渐起，一碗软糯温热的甘淡粥品最能健脾祛湿。' },
    ],
    wellness: [
      { title: '健脾祛湿，少食生冷', detail: '降雨增多易困脾胃，饮食宜温热清淡，多吃山药、莲子、薏米与当季春菜。' },
      { title: '防寒防潮，保持足部干爽', detail: '阴雨天鞋袜易潮，归家可用温水泡脚驱寒。' },
    ],
    feiyuNote: '下雨天最适合缩在深海小窝里听雨声、啃热腾腾的白米饭配腌笃鲜，顺便翻两集老番剧，幸福感直接拉满。',
  },
  {
    order: 3,
    slug: 'solar-term-03-jingzhe',
    name: '惊蛰',
    pinyin: 'Jīngzhé',
    english: 'Awakening of Insects',
    season: 'spring',
    seasonLabel: '春',
    solarLongitude: 345,
    headline: '惊蛰春雷：一声雷动唤醒沉睡大地，桃花灼灼开',
    summary: '春雷响，万物长。蛰伏整个冬季的小生灵被温润地气与雷声唤醒，田野与枝头瞬间热闹起来。',
    poem: '微雨众卉新，一雷惊蛰始。田家几日闲，耕种从此起。',
    poemAuthor: '韦应物《观田家》',
    sanHou: ['一候桃始华', '二候仓庚鸣', '三候鹰化为鸠'],
    climateNote: '太阳行至黄经 345°，暖湿气流北上与冷空气交汇，容易带来仲春初雷。桃红李白次第开放，黄鹂在林间清啼，春耕正式进入繁忙期。',
    customs: [
      { title: '吃梨寓意“离”去烦恼', detail: '民间有惊蛰吃梨的传统，既谐音“远离”病虫害与烦忧，又恰好润肺止咳。' },
      { title: '蒙鼓皮与祭白虎', detail: '古时乐工顺应雷声之气蒙制鼓皮，岭南一带则保留着有趣的民俗祈福仪礼。' },
    ],
    cuisine: [
      { name: '冰糖炖雪梨', detail: '春燥易咽干，温润清甜的炖雪梨既应景又护嗓。' },
      { name: '香椿炒鸡蛋', detail: '枝头第一茬嫩红香椿芽，切碎与蛋液翻炒，满屋都是春天的香气。' },
    ],
    wellness: [
      { title: '顺肝润肺，多喝花茶', detail: '可适量饮用菊花、茉莉或陈皮茶，舒缓春困与肝火。' },
      { title: '注意过敏与换季通风', detail: '花粉与柳絮渐多，户外踏青可做好防护，居家保持空气流通。' },
    ],
    feiyuNote: '听到第一声春雷的时候大肥鱼差点把饭勺举过头顶——别误会，我只是在给春天鼓掌！',
  },
  {
    order: 4,
    slug: 'solar-term-04-chunfen',
    name: '春分',
    pinyin: 'Chūnfēn',
    english: 'Spring Equinox',
    season: 'spring',
    seasonLabel: '春',
    solarLongitude: 0,
    headline: '春分昼夜均：恰好平分了光阴，也平分了漫山春色',
    summary: '春分者，阴阳相半也，故昼夜均而寒暑平。此时春色正好过半，柳烟花雾，最是一年温柔明媚处。',
    poem: '日月阳阴两均天，玄鸟不辞桃花寒。',
    poemAuthor: '左河水《春分》',
    sanHou: ['一候玄鸟至', '二候雷乃发声', '三候始电'],
    climateNote: '太阳直射赤道（黄经 0°），全球昼夜几乎等长。此后北半球白昼长于黑夜，燕子从南方飞回屋檐，岸柳青青、莺飞草长。',
    customs: [
      { title: '春分立蛋', detail: '“春分到，蛋儿俏”，找一枚新鲜圆润的鸡蛋在桌面静心竖立，考验耐心也充满仪式感。' },
      { title: '放风筝与踏青', detail: '仲春风力柔和，纸鸢扶摇直上青空，是古今相传的春日乐事。' },
    ],
    cuisine: [
      { name: '清炒春菜 / 荠菜馄饨', detail: '岭南有“春分吃春菜”的食俗，江南则用鲜嫩荠菜包出汤清味鲜的春味馄饨。' },
      { name: '春茶一盏', detail: '明前茶芽初萌，趁春分泡一杯清香绿茶，正好解去午后倦意。' },
    ],
    wellness: [
      { title: '调和阴阳，饮食均衡', detail: '寒热菜肴搭配得宜，吃寒凉时令菜时可佐姜丝、蒜末平衡。' },
      { title: '规律作息，走出室内', detail: '趁昼夜均等调整生物钟，迎着和煦阳光散步最养心神。' },
    ],
    feiyuNote: '大肥鱼试着立了三次鸡蛋，第三次终于成功站住了！作为奖励，今晚多加一碗白米饭不过分吧~',
  },
  {
    order: 5,
    slug: 'solar-term-05-qingming',
    name: '清明',
    pinyin: 'Qīngmíng',
    english: 'Pure Brightness',
    season: 'spring',
    seasonLabel: '春',
    solarLongitude: 15,
    headline: '清明气清景明：慎终追远，也在梨花风起时拥抱春天',
    summary: '万物生长此时，皆清洁而明净，故谓之清明。它既是缅怀先人的庄重节日，也是踏青赏春的澄澈节气。',
    poem: '梨花风起正清明，游子寻春半出城。',
    poemAuthor: '吴惟信《苏堤清明即事》',
    sanHou: ['一候桐始华', '二候田鼠化为鴽', '三候虹始见'],
    climateNote: '太阳到达黄经 15°，天朗气清、惠风和畅，白桐花绽放，雨后初晴时天际常能遇见久违的彩虹。',
    customs: [
      { title: '扫墓祭祖与植树', detail: '在思念里铭记来处，也在春泥里亲手种下一棵新绿，生命生生不息。' },
      { title: '插柳与荡秋千', detail: '折一枝嫩柳寄托生机，趁春风踏青、放风筝，把沉重的心事交给原野。' },
    ],
    cuisine: [
      { name: '青团（艾草糯米团）', detail: '捣碎鲜嫩艾草揉进糯米粉，包入蛋黄肉松或细腻豆沙，清香软糯一口入春。' },
      { name: '清明螺与明前螺蛳', detail: '“清明螺，抵只鹅”，此时田螺肥美少泥，爆炒紫苏香气四溢。' },
    ],
    wellness: [
      { title: '疏肝理气，保持情志舒畅', detail: '慎终追远之余莫过度悲伤，亲近草木自然有助于心情澄明。' },
      { title: '清淡饮食，少食发物', detail: '易过敏体质者清明前后宜减少辛辣燥热食物，多吃时蔬水果。' },
    ],
    feiyuNote: '艾草青团的清香配上温热绿茶，让思念和春风都变得柔和。愿每位路过档案室的冒险者都能被春天温柔以待。',
  },
  {
    order: 6,
    slug: 'solar-term-06-guyu',
    name: '谷雨',
    pinyin: 'Gǔyǔ',
    english: 'Grain Rain',
    season: 'spring',
    seasonLabel: '春',
    solarLongitude: 30,
    headline: '谷雨春将尽：雨生百谷，牡丹与新茶共赴暮春之约',
    summary: '雨生百谷，春之终章。谷雨落下的每一滴细雨，都在为即将到来的盛夏积蓄丰沛的生命力。',
    poem: '风吹雨洗一城花，未知东郭清明酒，何似西窗谷雨茶。',
    poemAuthor: '黄庭坚《见二十弟倡和花字漫兴五首》',
    sanHou: ['一候萍始生', '二候鸣鸠拂其羽', '三候戴胜降于桑'],
    climateNote: '太阳抵达黄经 30°，寒潮基本结束，雨量充沛且气温回升迅速，池塘浮萍初生，布谷声声催促农忙，牡丹迎来最绚烂的花期。',
    customs: [
      { title: '喝谷雨茶', detail: '谷雨前后采摘的新茶色泽翠绿、滋味鲜醇，传说饮之可清火明目、留住春天余韵。' },
      { title: '赏牡丹与祭仓颉', detail: '牡丹又称“谷雨花”，此时国色天香正盛；民间亦在谷雨纪念造字先祖仓颉。' },
    ],
    cuisine: [
      { name: '谷雨香椿与乌米饭', detail: '“雨前椿芽嫩无比”，趁暮春最后一口鲜嫩拌豆腐；江南则用南烛叶煮出清香乌米饭。' },
      { name: '清蒸春鲅鱼', detail: '胶东沿海素有“谷雨吃鲅鱼”的习俗，鱼肉紧实鲜甜，配白米饭绝佳。' },
    ],
    wellness: [
      { title: '防春湿入体，适当出汗', detail: '暮春湿气渐重，适当慢跑、拉伸微微发汗，能让身体轻盈不沉重。' },
      { title: '早睡养精，准备入夏', detail: '顺应日出变早的节律，逐步过渡到春夏作息。' },
    ],
    feiyuNote: '谷雨一过，春天就要交棒给夏天啦！大肥鱼泡了一杯谷雨茶，准备把今年春天的漫画分镜都好好收进画册里。',
  },
  {
    order: 7,
    slug: 'solar-term-07-lixia',
    name: '立夏',
    pinyin: 'Lìxià',
    english: 'Start of Summer',
    season: 'summer',
    seasonLabel: '夏',
    solarLongitude: 45,
    headline: '立夏万物长：青梅初熟，风里开始有了夏天的味道',
    summary: '斗指东南，维为立夏。繁花渐次化作绿荫，万物从萌芽步入肆意舒展的盛长之季。',
    poem: '绿树阴浓夏日长，楼台倒影入池塘。',
    poemAuthor: '高骈《山亭夏日》',
    sanHou: ['一候蝼蝈鸣', '二候蚯蚓出', '三候王瓜生'],
    climateNote: '太阳行至黄经 45°，气温明显升高，雷雨增多，田野蛙鸣阵阵，藤蔓攀援生长，漫长明亮的夏日画卷就此铺展。',
    customs: [
      { title: '立夏斗蛋', detail: '用彩线编织蛋兜挂在胸前，孩子们手握煮鸡蛋尖头相碰，比谁的蛋壳更坚固。' },
      { title: '立夏称人', detail: '饭后在村口大树下挂起大秤称体重，祝福大家一夏轻健不“苦夏”。' },
    ],
    cuisine: [
      { name: '立夏豌豆糯米饭', detail: '鲜嫩青豌豆、笋丁与咸肉同焖入锅，米粒晶莹油亮，是江南立夏必吃的仪式感主食。' },
      { name: '立夏尝三鲜', detail: '樱桃、青梅、蚕豆轮番上市，酸甜清香唤醒夏日味蕾。' },
    ],
    wellness: [
      { title: '春夏养心，静神戒躁', detail: '夏季与心相应，天热容易心浮气躁，午后小憩 20 分钟最养心神。' },
      { title: '饮食清补，多食红豆绿豆', detail: '逐步减少油腻重口，多喝温水与清润汤羹。' },
    ],
    feiyuNote: '立夏称人这一项大肥鱼坚决跳过！！哼，鲸鱼本就该有流线型的蓬松质感，不许盯着秤杆看！先吃一碗豌豆焖饭压压惊。',
  },
  {
    order: 8,
    slug: 'solar-term-08-xiaoman',
    name: '小满',
    pinyin: 'Xiǎomǎn',
    english: 'Grain Buds',
    season: 'summer',
    seasonLabel: '夏',
    solarLongitude: 60,
    headline: '小满胜万全：麦穗初齐未满，恰是人间最好的分寸',
    summary: '二十四节气中有小暑大暑、小雪大雪，唯独有“小满”而无“大满”。将满未满，留有余地，正是东方最通透的生活哲学。',
    poem: '最爱垄头麦，迎风笑落红。',
    poemAuthor: '欧阳修《五绝·小满》',
    sanHou: ['一候苦菜秀', '二候靡草死', '三候麦秋至'],
    climateNote: '太阳抵达黄经 60°，北方冬小麦籽粒开始灌浆饱满但尚未熟透，南方江河渐盈，暑热初显而尚未酷烈。',
    customs: [
      { title: '祭车神与动三车', detail: '旧时农家小满启动水车、油车、丝车，开启夏收与缫丝的忙碌光景。' },
      { title: '抢水与祈丰年', detail: '江南水乡踏车引水灌溉农田，期盼风调雨顺、稻麦满仓。' },
    ],
    cuisine: [
      { name: '凉拌苦菜 / 苦瓜炒蛋', detail: '“春风吹，苦菜长”，小满适量吃点清苦时蔬，最能清热降火。' },
      { name: '枇杷与鲜杨梅', detail: '金黄多汁的枇杷正当季，酸甜清爽，一口咬下夏初的阳光。' },
    ],
    wellness: [
      { title: '防“热湿交蒸”，少贪冰饮', detail: '天气闷热时切忌猛灌冰水，以免伤及脾胃阳气。' },
      { title: '心怀小满，远离焦虑', detail: '人生不必求事事十全，像正在灌浆的麦穗一样，每天进步一点就很棒。' },
    ],
    feiyuNote: '“小满胜万全”是大肥鱼最喜欢的节气哲理！代码写完一个小模块、漫画画完四格、米饭盛到八分满（然后再添一碗），都算刚刚好~',
  },
  {
    order: 9,
    slug: 'solar-term-09-mangzhong',
    name: '芒种',
    pinyin: 'Mángzhòng',
    english: 'Grain in Ear',
    season: 'summer',
    seasonLabel: '夏',
    solarLongitude: 75,
    headline: '芒种忙种：有芒之谷可收可种，耕耘与收获撞个满怀',
    summary: '时雨及芒种，四野皆插秧。麦浪金黄归仓，稻秧青绿入田，这是一个既收获、又重新播种的炽热节气。',
    poem: '时雨及芒种，四野皆插秧。家家麦饭美，处处菱歌长。',
    poemAuthor: '陆游《时雨》',
    sanHou: ['一候螳螂生', '二候鵙始鸣', '三候反舌无声'],
    climateNote: '太阳行至黄经 75°，长江中下游逐渐进入梅雨季，空气湿热、降雨频密，北方则迎来麦收热浪，大地生机炽盛。',
    customs: [
      { title: '送花神', detail: '农历五月百花渐次凋零，古人在芒种日设宴饯送花神，相约来年春风再会。' },
      { title: '安苗祈福', detail: '皖南一带插完秧后用新麦面蒸成瓜果形状祈求五谷丰登。' },
    ],
    cuisine: [
      { name: '青梅煮酒 / 冰镇青梅饮', detail: '新鲜青梅酸涩生津，用冰糖慢熬成青梅露，兑气泡水或冷泡茶暑气顿消。' },
      { name: '新麦凉面与蒜泥茄子', detail: '头茬新麦磨面筋道喷香，配一盘爽口时蔬最开胃。' },
    ],
    wellness: [
      { title: '防梅雨潮湿，勤晒被褥', detail: '室内保持除湿通风，衣着宜选透气棉麻材质。' },
      { title: '午睡补气，清淡消暑', detail: '晚睡早起易困倦，适当食用冬瓜、丝瓜、荷叶粥清热利湿。' },
    ],
    feiyuNote: '芒种一边收麦子一边插新秧，就像大肥鱼一边整理旧日记、一边开启下一趟云旅行——忙并快乐着！',
  },
  {
    order: 10,
    slug: 'solar-term-10-xiazhi',
    name: '夏至',
    pinyin: 'Xiàzhì',
    english: 'Summer Solstice',
    season: 'summer',
    seasonLabel: '夏',
    solarLongitude: 90,
    headline: '夏至白昼最长：蝉鸣与荷风盛放，把最长的阳光留给你',
    summary: '夏至一阴生，北半球迎来一年中最长的白昼。树荫浓得像墨，莲池清风徐来，夏日从此走向真正的盛大。',
    poem: '昼晷已云极，宵漏自此长。绿筠尚含粉，圆荷始散芳。',
    poemAuthor: '韦应物《夏至避暑北池》',
    sanHou: ['一候鹿角解', '二候蜩始鸣', '三候半夏生'],
    climateNote: '太阳直射北回归线（黄经 90°），日照时长达到全年顶峰。此后暑热不断积蓄，即将步入三伏天，午后常有痛快淋漓的雷阵雨。',
    customs: [
      { title: '夏至吃面', detail: '“冬至饺子夏至面”，新麦刚熟，来一碗过水凉面或炸酱面，既尝新又消暑。' },
      { title: '赠折扇与香囊', detail: '古时女子在夏至互赠彩扇与香粉囊，摇风驱热、清香伴夏。' },
    ],
    cuisine: [
      { name: '鸡丝麻酱凉面', detail: '筋道面条拌入浓香芝麻酱、脆黄瓜丝与嫩鸡丝，冰爽顺滑一扫酷暑。' },
      { name: '荷叶冬瓜老鸭汤', detail: '鲜荷叶清香渗入汤中，清暑生津不油腻。' },
    ],
    wellness: [
      { title: '晚睡早起顺应阳气，切忌直吹冷风', detail: '大汗淋漓时别立刻冲冷水澡或直对空调出风口。' },
      { title: '适当补钾补水', detail: '流汗多时可喝淡盐水、绿豆汤或吃西瓜、番茄补充水分与电解质。' },
    ],
    feiyuNote: '白昼最长的一天，意味着大肥鱼有更长的时间看番、画画、晒尾巴！不过空调房里记得盖好小毯子哦~',
  },
  {
    order: 11,
    slug: 'solar-term-11-xiaoshu',
    name: '小暑',
    pinyin: 'Xiǎoshǔ',
    english: 'Minor Heat',
    season: 'summer',
    seasonLabel: '夏',
    solarLongitude: 105,
    headline: '小暑温风至：蟋蟀避暑入壁，一碗清甜解盛夏微醺',
    summary: '倏忽温风至，因循小暑来。暑气开始层层叠加，却也迎来了萤火虫、西瓜与晚风最迷人的仲夏夜。',
    poem: '倏忽温风至，因循小暑来。竹喧先觉雨，山暗已闻雷。',
    poemAuthor: '元稹《咏廿四气诗·小暑六月节》',
    sanHou: ['一候温风至', '二候蟋蟀居宇', '三候鹰始鸷'],
    climateNote: '太阳行至黄经 105°，风里带着滚滚热浪，小暑常接连“入伏”，高温高湿天气增多，傍晚的雷阵雨往往带来难得的清凉。',
    customs: [
      { title: '食新米', detail: '民间有小暑“食新”的习俗，将新割稻谷碾成新米，蒸一锅香气扑鼻的新米饭尝鲜。' },
      { title: '六月六晒书晒衣', detail: '趁烈日晴空晾晒书籍与衣物，去潮防霉，书卷里都沾满阳光的味道。' },
    ],
    cuisine: [
      { name: '蜜汁糯米藕', detail: '“小暑吃藕”，粉糯莲藕塞满糯米慢炖淋桂花蜜，清热安神又甜蜜。' },
      { name: '小暑新米饭配炒黄鳝', detail: '刚上市的新米清甜软弹，简直是大肥鱼的本命节气料理！' },
    ],
    wellness: [
      { title: '心静自然凉，少动肝火', detail: '高温易致情绪焦躁，听听白噪音、画画或泡茶静心都很管用。' },
      { title: '饮食卫生与防暑降温', detail: '瓜果现切现吃，户外活动避开正午烈日时段。' },
    ],
    feiyuNote: '听说小暑要“食新米”？大肥鱼已经端着专属小瓷碗排在第一个了！新米饭的香气谁能拒绝嘛！',
  },
  {
    order: 12,
    slug: 'solar-term-12-dashu',
    name: '大暑',
    pinyin: 'Dàshǔ',
    english: 'Major Heat',
    season: 'summer',
    seasonLabel: '夏',
    solarLongitude: 120,
    headline: '大暑流萤夜：烈日之下万物炽盛，静候一池晚风清荷',
    summary: '赤日几时过，清风无处寻。大暑是一年中最炽热的顶峰，正因热到极致，夜里的萤火、冰镇西瓜与骤雨才格外动人。',
    poem: '桂轮开子夜，萤火照空时。',
    poemAuthor: '元稹《咏廿四气诗·大暑六月中》',
    sanHou: ['一候腐草为萤', '二候土润溽暑', '三候大雨时行'],
    climateNote: '太阳抵达黄经 120°，正值中伏前后，日晒强烈、湿热交加，雷雨大风频发；池塘荷花怒放，夏夜草丛间偶见点点流萤。',
    customs: [
      { title: '饮伏茶与晒伏姜', detail: '用金银花、甘草、荷叶煎制免费伏茶解暑，或将生姜切片拌红糖暴晒留待秋冬驱寒。' },
      { title: '送大暑船', detail: '浙江台州一带流传“送大暑船”民俗，祈愿渔民出海平安、驱走酷暑病气。' },
    ],
    cuisine: [
      { name: '仙草冻 / 烧仙草', detail: '闽台与岭南地区大暑爱吃清凉爽滑的烧仙草，配红豆芋圆一口降温。' },
      { name: '伏羊汤（以热制热）', detail: '徐州、鲁南等地讲究大暑喝热羊汤发汗排湿，酣畅淋漓。' },
    ],
    wellness: [
      { title: '谨防中暑，规律补水', detail: '不要等到口渴才喝水，可少量多次饮用温开水或淡茶。' },
      { title: '冬病夏治，护好腰腹', detail: '夜间睡觉避免风扇或空调直吹腹部与关节。' },
    ],
    feiyuNote: '大暑热到连深海鲸鱼都想把尾巴泡在冰镇气泡水里……不过熬过最热的几天，秋风就快启程啦！',
  },
  {
    order: 13,
    slug: 'solar-term-13-liqiu',
    name: '立秋',
    pinyin: 'Lìqiū',
    english: 'Start of Autumn',
    season: 'autumn',
    seasonLabel: '秋',
    solarLongitude: 135,
    headline: '立秋一叶知：暑热尚在徘徊，云端已吹来第一缕清风',
    summary: '云天收夏色，木叶动秋声。虽然“秋老虎”还会盘桓几日，但早晚的微风里，已经藏着秋天的清朗讯号。',
    poem: '乳鸦啼散玉屏空，一枕新凉一扇风。睡起秋声无觅处，满阶梧桐月明中。',
    poemAuthor: '刘翰《立秋》',
    sanHou: ['一候凉风至', '二候白露生', '三候寒蝉鸣'],
    climateNote: '太阳行至黄经 135°，梧桐开始零星落叶，清晨草尖凝结微露，天空显得更高远澄澈，昼夜温差开始一点点拉开。',
    customs: [
      { title: '啃秋（咬秋）', detail: '立秋日抱着清甜西瓜大口啃食，既告别盛夏酷暑，也寓意“咬住”丰收的甜头。' },
      { title: '贴秋膘与晒秋', detail: '北方爱用炖肉犒劳苦夏消瘦的肠胃，徽州与赣南山村则铺开竹匾“晒秋”，红辣椒与金玉米绚烂如画。' },
    ],
    cuisine: [
      { name: '红烧肉配热白米饭（贴秋膘）', detail: '软糯醇香的炖肉浇上一勺卤汁拌米饭，弥补整个夏天的胃口亏欠！' },
      { name: '秋梨百合银耳羹', detail: '兼顾润燥，清甜滑润缓解初秋口干。' },
    ],
    wellness: [
      { title: '润肺防燥，少辛增酸', detail: '多吃葡萄、石榴、梨、山楂等酸润水果，少吃过分辛辣烧烤。' },
      { title: '早卧早起，顺应收敛', detail: '告别盛夏熬夜习惯，让精力随秋气慢慢回收沉淀。' },
    ],
    feiyuNote: '“贴秋膘”这三个字简直是为大肥鱼量身定做的节气合法干饭理由！！今天的白米饭必须双倍快乐！',
  },
  {
    order: 14,
    slug: 'solar-term-14-chushu',
    name: '处暑',
    pinyin: 'Chǔshǔ',
    english: 'End of Heat',
    season: 'autumn',
    seasonLabel: '秋',
    solarLongitude: 150,
    headline: '处暑出暑气：离离暑云散，袅袅凉风起',
    summary: '处，止也，暑气至此而止矣。漫长酷暑终于合上扉页，天高云淡，秋游与赏云的好时节正式开场。',
    poem: '离离暑云散，袅袅凉风起。池上秋又来，荷花半成子。',
    poemAuthor: '白居易《早秋曲江感怀》',
    sanHou: ['一候鹰乃祭鸟', '二候天地始肃', '三候禾乃登'],
    climateNote: '太阳抵达黄经 150°，副热带高压南退，炎热天气真正走向尾声，稻谷陆续抽穗成熟，天空的云朵轻盈疏朗，堪称“七月八月看巧云”。',
    customs: [
      { title: '放河灯', detail: '临水人家在河面放下莲花河灯，点点烛光随波远去，温柔寄托思念与平安祝福。' },
      { title: '开渔节与出游迎秋', detail: '沿海休渔期结束，千帆竞发满载海鲜归港；内陆则适合登高赏初秋彩云。' },
    ],
    cuisine: [
      { name: '处暑老鸭汤 / 桂花鸭', detail: '鸭肉性微凉且鲜美滋阴，南京斩一只盐水鸭、或炖一锅酸萝卜老鸭汤最解秋燥。' },
      { name: '清炒菱角与莲子', detail: '水乡秋味上市，清甜脆嫩，满满江南风情。' },
    ],
    wellness: [
      { title: '解“秋乏”，保证充足睡眠', detail: '气温转凉后身体进入修复期容易犯困，可适当午休与伸展运动。' },
      { title: '早晚添薄衣，别贪凉露脐', detail: '“一场秋雨一场寒”，夜间窗户留缝即可，护住脾胃。' },
    ],
    feiyuNote: '暑气退场，晚风吹在脸上超舒服！大肥鱼打算把云旅行相机的镜头擦亮，去拍一场橘子汽水色的初秋日落。',
  },
  {
    order: 15,
    slug: 'solar-term-15-bailu',
    name: '白露',
    pinyin: 'Báilù',
    english: 'White Dew',
    season: 'autumn',
    seasonLabel: '秋',
    solarLongitude: 165,
    headline: '白露秋分夜：露从今夜白，草木垂珠映清秋',
    summary: '蒹葭苍苍，白露为霜。清晨草叶上滚动着晶莹剔透的露珠，空气清冽干净，仲秋的诗意由此铺满人间。',
    poem: '露从今夜白，月是故乡明。',
    poemAuthor: '杜甫《月夜忆舍弟》',
    sanHou: ['一候鸿雁来', '二候玄鸟归', '三候群鸟养羞'],
    climateNote: '太阳行至黄经 165°，昼夜温差迅速拉大，夜间水汽遇冷凝成洁白露珠。候鸟开始成群南飞，天气进入真正意义上的凉爽之秋。',
    customs: [
      { title: '饮白露茶', detail: '经过夏末生长的秋茶不像春茶那般娇嫩，也不似夏茶干涩，自有一股甘醇清香。' },
      { title: '酿白露米酒', detail: '湖南资兴、苏南一带用糯米、高粱酿制微甜温润的白露米酒，招待亲朋好友。' },
    ],
    cuisine: [
      { name: '龙眼配白粥 / 桂花糖藕', detail: '福州有“白露必吃龙眼”的习俗，认为此时龙眼颗粒大、核小甜润，最益气养血。' },
      { name: '十样白炖乌鸡', detail: '温州习俗采十种带“白”字的草木煨汤，温润滋补。' },
    ],
    wellness: [
      { title: '“白露身不露”，护住腰腹与脚踝', detail: '夜间气温偏低，不再赤膊露宿，睡觉盖好薄被。' },
      { title: '防秋燥伤肺，多食润白食材', detail: '银耳、百合、雪梨、杏仁、白萝卜都是白露养肺好搭档。' },
    ],
    feiyuNote: '白露之后早晚有点凉凉的，大肥鱼翻出了带鲸鱼图案的针织小开衫——保暖又可爱，冒险者们也要记得添衣呀！',
  },
  {
    order: 16,
    slug: 'solar-term-16-qiufen',
    name: '秋分',
    pinyin: 'Qiūfēn',
    english: 'Autumn Equinox',
    season: 'autumn',
    seasonLabel: '秋',
    solarLongitude: 180,
    headline: '秋分桂香浓：昼夜复均，丹桂与稻浪共绘金色丰年',
    summary: '秋分者，阴阳相半也。风把桂花吹落满街，稻田翻涌着沉甸甸的金色波浪，这是属于丰收与团圆的节气。',
    poem: '金气秋分，风清露冷秋期半。',
    poemAuthor: '谢逸《点绛唇》',
    sanHou: ['一候雷始收声', '二候蛰虫坯户', '三候水始涸'],
    climateNote: '太阳再次直射赤道（黄经 180°），全球昼夜平分。此后北半球黑夜渐长、白昼渐短，雷声收歇，天地愈发澄明高远。',
    customs: [
      { title: '中国农民丰收节', detail: '自 2018 年起，每年秋分设为“中国农民丰收节”，致敬每一份脚踏实地的辛勤耕耘。' },
      { title: '秋分竖蛋与祭月', detail: '与春分遥相呼应，同样流行有趣的竖蛋游戏；古代帝王与民间也常在秋分前后祭月赏桂。' },
    ],
    cuisine: [
      { name: '清蒸大闸蟹', detail: '“秋风起，蟹脚痒”，此时膏满黄肥，佐一碟姜醋鲜掉眉毛。' },
      { name: '桂花酒酿小圆子', detail: '满城桂花飘香，一碗暖呼呼的桂花小圆子甜而不腻，满口秋韵。' },
    ],
    wellness: [
      { title: '温润养阴，适度运动', detail: '秋高气爽最适合慢跑、骑行、登高，切忌大汗淋漓耗伤津液。' },
      { title: '保持乐观，告别悲秋', detail: '多晒太阳、多和朋友聊天分享美味，把秋天过得热气腾腾。' },
    ],
    feiyuNote: '满街都是桂花香！大肥鱼一边吃着桂花糖炒栗子，一边把今天的博客草稿润色完，这大概就是秋分最棒的丰收感吧。',
  },
  {
    order: 17,
    slug: 'solar-term-17-hanlu',
    name: '寒露',
    pinyin: 'Hánlù',
    english: 'Cold Dew',
    season: 'autumn',
    seasonLabel: '秋',
    solarLongitude: 195,
    headline: '寒露枫叶丹：露寒将凝霜，登高赏菊正当时',
    summary: '袅袅凉风动，凄凄寒露零。露水从清凉转向微寒，山林渐渐染上橘红与金黄，深秋的画卷浓墨重彩。',
    poem: '空庭得秋长漫漫，寒露入暮愁衣单。',
    poemAuthor: '王安石《八月十九日试院梦冲卿》',
    sanHou: ['一候鸿雁来宾', '二候雀入大水为蛤', '三候菊有黄华'],
    climateNote: '太阳抵达黄经 195°，冷空气活动渐趋频繁，南方秋意浓烈、北方已近初冬。满山红叶层林尽染，秋菊傲霜吐蕊。',
    customs: [
      { title: '登高赏红叶', detail: '寒露临近重阳，山间红枫银杏灿若云霞，约上好友登高望远最是惬意。' },
      { title: '赏菊饮菊花茶', detail: '金秋菊花盛放，品一杯清香甘菊茶或赏菊插花，尽显东方雅致。' },
    ],
    cuisine: [
      { name: '黑芝麻糊与核桃露', detail: '“寒露吃芝麻”，香浓顺滑的现磨芝麻糊最能润燥养发、温暖肠胃。' },
      { name: '花糕与板栗烧鸡', detail: '粉糯板栗吸饱浓郁鸡汁，盖在热白米饭上香气直冲天灵盖！' },
    ],
    wellness: [
      { title: '“寒露脚不露”，坚持温水泡脚', detail: '告别凉鞋与露脚踝穿搭，睡前热水泡脚促进循环、助眠安神。' },
      { title: '防凉燥，多喝温热汤水', detail: '秋燥由温转凉，注意室内加湿，少食生冷瓜果。' },
    ],
    feiyuNote: '树叶变成金黄色和枫叶红的时候超好画漫画背景！记得穿厚袜子别着凉，再喝一碗香喷喷的黑芝麻糊~',
  },
  {
    order: 18,
    slug: 'solar-term-18-shuangjiang',
    name: '霜降',
    pinyin: 'Shuāngjiàng',
    english: 'Frost’s Descent',
    season: 'autumn',
    seasonLabel: '秋',
    solarLongitude: 210,
    headline: '霜降秋之终：霜叶红于二月花，一树红柿暖深秋',
    summary: '气肃而凝，露结为霜。作为秋季最后一个节气，霜降把所有灿烂浓缩在枝头红柿与枫林里，静待冬日叩门。',
    poem: '停车坐爱枫林晚，霜叶红于二月花。',
    poemAuthor: '杜牧《山行》',
    sanHou: ['一候豺乃祭兽', '二候草木黄落', '三候蛰虫咸俯'],
    climateNote: '太阳行至黄经 210°，昼夜温差达到秋季极值，清晨地面与草叶开始出现薄薄白霜。草木凋零蓄力，大自然悄然转向冬藏。',
    customs: [
      { title: '赏红柿、吃柿子', detail: '“霜降吃丁柿，不会流鼻涕”，经霜打过的柿子褪去涩味，绵软蜜甜，寓意“事事如意”。' },
      { title: '赏霜叶与拔萝卜', detail: '霜打后的枫叶愈发红艳，霜后的青菜与萝卜也格外清甜回甘。' },
    ],
    cuisine: [
      { name: '霜降蜜柿 & 糖炒栗子', detail: '捧一袋刚出锅的滚烫板栗，配一枚软糯红柿，是深秋街头最治愈的烟火气。' },
      { name: '白萝卜炖牛腩', detail: '俗话说“补冬不如补霜降”，一锅热气腾腾的萝卜牛腩暖胃又滋补。' },
    ],
    wellness: [
      { title: '健脾养胃，保护膝盖与颈部', detail: '冷空气易刺激肠胃与关节，饮食宜温软易消化，柿子切忌空腹多吃。' },
      { title: '早睡蓄能，迎接初冬', detail: '为即将到来的冬天提前储备好精力与好心情。' },
    ],
    feiyuNote: '霜降过后冬天就要正式报到啦！大肥鱼祝你“柿柿如意”，如果手凉的话就来博客酒馆烤烤火、聊聊天吧~',
  },
  {
    order: 19,
    slug: 'solar-term-19-lidong',
    name: '立冬',
    pinyin: 'Lìdōng',
    english: 'Start of Winter',
    season: 'winter',
    seasonLabel: '冬',
    solarLongitude: 225,
    headline: '立冬万物藏：北风渐起，围炉煮茶开启温暖冬日章',
    summary: '冬，终也，万物收藏也。历经春生、夏长、秋收，大地终于迎来休养生息的季节，人间灯火也因此格外温暖。',
    poem: '冻笔新诗懒写，寒炉美酒时温。醉看墨花月白，恍疑雪满前村。',
    poemAuthor: '李白《立冬》',
    sanHou: ['一候水始冰', '二候地始冻', '三候雉入大水为蜃'],
    climateNote: '太阳抵达黄经 225°，寒潮南下频率加快，北方水面初结薄冰、霜雪渐近，南方也迎来清冽舒适的初冬时光。',
    customs: [
      { title: '立冬补冬（吃饺子/煲汤）', detail: '“立冬补冬，补嘴空”，北方热腾腾煮一锅饺子，南方炖一砂锅姜母鸭或羊肉汤御寒。' },
      { title: '酿冬酒与腌冬菜', detail: '绍兴黄酒开酿“冬酿”，家家户户储备大白菜与腊味，把冬天安排得踏踏实实。' },
    ],
    cuisine: [
      { name: '现包猪肉白菜饺子 / 姜母鸭', detail: '不论南北，立冬这一顿热气腾腾的团圆饭，都是对抗寒意最好的仪式感。' },
      { name: '烤红薯与围炉煮茶', detail: '炭火烤得流蜜的红薯，配一壶陈皮普洱，寒意瞬间融化。' },
    ],
    wellness: [
      { title: '早卧晚起，必待日光', detail: '冬季重在“藏精养阳”，保证充足睡眠，晨练不必过早。' },
      { title: '温补适度，多晒背部', detail: '午后晒晒太阳最补阳气，室内暖气足时记得多喝温水。' },
    ],
    feiyuNote: '立冬补冬，名正言顺可以多吃两口热饭！大肥鱼把深海小窝的暖灯都点亮啦，欢迎来躲风取暖！',
  },
  {
    order: 20,
    slug: 'solar-term-20-xiaoxue',
    name: '小雪',
    pinyin: 'Xiǎoxuě',
    english: 'Minor Snow',
    season: 'winter',
    seasonLabel: '冬',
    solarLongitude: 240,
    headline: '小雪初微寒：晚来天欲雪，能饮一杯无',
    summary: '虹藏不见，闭塞成冬。雪意初萌、寒风渐紧，此时最宜点一盏暖灯，和三两知己围炉夜话。',
    poem: '绿蚁新醅酒，红泥小火炉。晚来天欲雪，能饮一杯无。',
    poemAuthor: '白居易《问刘十九》',
    sanHou: ['一候虹藏不见', '二候天气上升地气下降', '三候闭塞而成冬'],
    climateNote: '太阳行至黄经 240°，北方多地迎来初雪，雪粒轻盈而尚未积厚；天地寒意深沉，正是腌腊储藏、静心读书的好时光。',
    customs: [
      { title: '小雪腌菜', detail: '“小雪腌菜，大雪腌肉”，气温骤降恰好适合腌制雪里蕻、酸菜与脆萝卜干。' },
      { title: '吃糍粑与晒鱼干', detail: '南方农家捣制软糯热糍粑，沿海人家晾晒鳗鱼干与乌鱼子，满街冬日风味。' },
    ],
    cuisine: [
      { name: '热煎红糖糍粑', detail: '外酥里糯的糯米糍粑蘸满黄豆粉与浓稠红糖浆，甜暖治愈寒风。' },
      { name: '山药排骨汤', detail: '温和不燥的白色根茎汤品，暖身又润肺。' },
    ],
    wellness: [
      { title: '防寒护头颈，调节情绪', detail: '日照变短易让人情绪低落，多晒太阳、听轻快音乐、吃点香蕉与坚果有助愉悦心情。' },
      { title: '室内外温差大，防内热上火', detail: '进补同时搭配白萝卜、大白菜清火润燥。' },
    ],
    feiyuNote: '窗外有点想下雪的味道了呢！大肥鱼泡好了热可可，晚来天欲雪，冒险者要不要来酒馆聊两句呀？',
  },
  {
    order: 21,
    slug: 'solar-term-21-daxue',
    name: '大雪',
    pinyin: 'Dàxuě',
    english: 'Major Snow',
    season: 'winter',
    seasonLabel: '冬',
    solarLongitude: 255,
    headline: '大雪仲冬至：飞雪落满长街，围炉赏雪待春归',
    summary: '至此而雪盛也。仲冬序幕拉开，北国千里冰封，江南霜华初重，万物在静谧雪意里酝酿来年的生机。',
    poem: '柴门闻犬吠，风雪夜归人。',
    poemAuthor: '刘长卿《逢雪宿芙蓉山主人》',
    sanHou: ['一候鹖鴠不鸣', '二候虎始交', '三候荔挺出'],
    climateNote: '太阳抵达黄经 255°，降雪概率与雪量显著增加，水面冰封愈厚。极寒之中亦有生机暗涌——山野间的“荔挺”（马兰草）已悄悄抽出第一抹嫩芽。',
    customs: [
      { title: '小雪腌菜，大雪腌肉', detail: '家家户户用花椒盐细细揉搓腊肉、香肠、酱鸭，挂在屋檐下迎着凛冽北风风干，年味从此有了具体香气。' },
      { title: '观赏封河与赏雪滑冰', detail: '北方江河千里冰封，孩子们踏雪堆雪人、滑冰车，把严寒过成一场银白童话。' },
    ],
    cuisine: [
      { name: '红薯小米粥 / 腊味煲仔饭', detail: '大雪食腊味与热粥最是舒坦！锅巴焦香、腊肠油润的煲仔饭简直是大肥鱼的终极梦想！' },
      { name: '当归生姜羊肉汤', detail: '严冬御寒经典，喝完从指尖暖到心口，再配几片清甜大白菜解腻。' },
    ],
    wellness: [
      { title: '大雪“进补”，去寒就温', detail: '重点做好头、颈、背、足四处保暖；饮食可多吃黑豆、黑米、羊肉、栗子与红枣。' },
      { title: '室内勤通风，忌蒙头大睡', detail: '天冷门窗紧闭容易空气闷浊，正午阳光好时开窗换气 15 分钟最提神。' },
    ],
    feiyuNote: '今天是大雪节气！大肥鱼穿着最厚实的冬日毛衣，把热乎乎的腊味煲仔饭盛了满满一大碗——愿风雪夜归的你，推开门总有一盏暖灯和一碗热饭在等你！',
  },
  {
    order: 22,
    slug: 'solar-term-22-dongzhi',
    name: '冬至',
    pinyin: 'Dōngzhì',
    english: 'Winter Solstice',
    season: 'winter',
    seasonLabel: '冬',
    solarLongitude: 270,
    headline: '冬至大如年：在一岁最长夜，许你一场温暖团圆',
    summary: '天时人事日相催，冬至阳生春又来。这是一年中黑夜最长的一天，却也是阳气回升、光阴向暖的起点。',
    poem: '天时人事日相催，冬至阳生春又来。',
    poemAuthor: '杜甫《小至》',
    sanHou: ['一候蚯蚓结', '二候麋角解', '三候水泉动'],
    climateNote: '太阳直射南回归线（黄经 270°），北半球白昼最短、黑夜最长，此后日照逐日拉长，“冬至一阳生”，正式进入“数九寒天”。',
    customs: [
      { title: '数九寒天与九九消寒图', detail: '画一枝九朵九瓣素梅，每日染红一瓣，八十一瓣尽红之时便是春暖花开。' },
      { title: '南圆北饺，冬至大如年', detail: '北方热腾腾吃饺子防冻耳朵，江南一家人搓冬至圆寓意团圆美满。' },
    ],
    cuisine: [
      { name: '羊肉大葱饺子 / 黑芝麻汤圆', detail: '不论甜咸南北，冬至这一碗热食里盛的都是家的温度。' },
      { name: '冬至羊肉汤', detail: '一碗乳白浓香的热羊汤撒满葱花，驱走数九头阵寒气。' },
    ],
    wellness: [
      { title: '冬藏养阳，早睡晚起', detail: '切忌过度劳累与大汗淋漓，温水泡脚固护阳气。' },
      { title: '温补均衡，多食黑色食材', detail: '黑芝麻、黑豆、核桃、山药皆是冬至佳品。' },
    ],
    feiyuNote: '最长的黑夜终将过去，温暖的春天正在赶来的路上！大肥鱼祝你冬至安康，饺子和汤圆全都要吃！',
  },
  {
    order: 23,
    slug: 'solar-term-23-xiaohan',
    name: '小寒',
    pinyin: 'Xiǎohán',
    english: 'Minor Cold',
    season: 'winter',
    seasonLabel: '冬',
    solarLongitude: 285,
    headline: '小寒胜大寒：腊梅吐幽香，一碗腊八粥暖过三九天',
    summary: '小寒连大吕，欢鹊垒新巢。俗话说“冷在三九”，小寒往往比大寒更凛冽，却也藏着腊梅绽放与年节渐近的喜气。',
    poem: '小寒连大吕，欢鹊垒新巢。拾食寻河曲，衔紫绕树梢。',
    poemAuthor: '元稹《咏廿四气诗·小寒十二月节》',
    sanHou: ['一候雁北乡', '二候鹊始巢', '三候雉始雊'],
    climateNote: '太阳抵达黄经 285°，冷空气南下频频刷新低温，正值“二九”“三九”寒冬；但喜鹊已经敏锐地觉察到阳气暗动，开始在枝头衔枝筑巢。',
    customs: [
      { title: '喝腊八粥与泡腊八蒜', detail: '腊月临近，用红豆、糯米、莲子、桂圆慢熬香甜腊八粥，再剥紫皮蒜泡进米醋静待翠绿。' },
      { title: '探梅与备年货', detail: '寒风中腊梅凌霜吐蕊，街头巷尾开始置办春联与年货，年味悄然升温。' },
    ],
    cuisine: [
      { name: '广式腊味糯米饭', detail: '广州素有“小寒早上吃糯米饭”的习俗，炒香的腊肉花生与软糯米饭暖胃又抗冻。' },
      { name: '南京菜饭', detail: '矮脚黄青菜、咸肉丁、香肠与大米同焖，简单却香到让人连添两碗。' },
    ],
    wellness: [
      { title: '护心脑、防寒邪', detail: '清晨气温极低，外出戴好帽子围巾，避免骤冷刺激。' },
      { title: '适度室内拉伸，饮食温热', detail: '三九天可吃点牛肉、生姜、桂圆红枣茶暖身驱寒。' },
    ],
    feiyuNote: '外面冷飕飕的时候，小窝里的热饭和刚出锅的糯米饭就是最强魔法盾！再熬一熬，腊梅都已经悄悄开啦~',
  },
  {
    order: 24,
    slug: 'solar-term-24-dahan',
    name: '大寒',
    pinyin: 'Dàhán',
    english: 'Major Cold',
    season: 'winter',
    seasonLabel: '冬',
    solarLongitude: 300,
    headline: '大寒岁将终：寒极生春意，二十四番风物静待新岁重逢',
    summary: '大寒为岁终之气，也是二十四节气的压轴终章。凛冬走到尽头，爆竹声与春风已经近在咫尺。',
    poem: '旧雪未及消，新雪又拥户。阶前冻银床，檐头冰钟乳。',
    poemAuthor: '邵雍《大寒吟》',
    sanHou: ['一候鸡始乳', '二候征鸟厉疾', '三候水泽腹坚'],
    climateNote: '太阳抵达黄经 300°，河湖冰冻至最深处，寒意抵达年度终章；而紧接着便是除夕烟火与立春东风，四时轮回即将开启崭新一圈。',
    customs: [
      { title: '尾牙祭、除尘布新与备年货', detail: '扫去一整年的尘埃与疲惫，贴窗花、蒸年糕、写春联，欢欢喜喜迎新春。' },
      { title: '食消寒糕（年糕）', detail: '老北京讲究大寒吃“消寒糕”，糯米甘温散寒，也寄托“年年高升”的美好祝愿。' },
    ],
    cuisine: [
      { name: '软糯年糕 / 八宝饭', detail: '香甜软糯的年糕与八宝饭，把一整年的甘甜都装进碗里。' },
      { name: '老母鸡参汤', detail: '南京有“一九一只鸡”的食俗，岁末温润滋补，迎接红火新年。' },
    ],
    wellness: [
      { title: '守住冬藏尾声，平稳过渡立春', detail: '大寒进补可逐步向清淡柔和过渡，适当加入白萝卜、陈皮顺气。' },
      { title: '回望一年，轻装跨年', detail: '给自己泡一壶热茶，复盘这一年的温暖收获，微笑迎接下一个立春。' },
    ],
    feiyuNote: '这是二十四节气的第 24 章！走完一整圈春夏秋冬，大肥鱼的异世界档案室也因为你的陪伴而闪闪发光——下一个立春，我们继续不见不散！',
  },
];

// ---- 天文太阳黄经算法（Meeus 精度约 ±15 分钟，1900-2100 通用） ----

function sunApparentLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360;
  const M = ((357.52911 + 35999.05029 * T - 0.0001537 * T * T) * Math.PI) / 180;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  const omega = ((125.04 - 1934.136 * T) * Math.PI) / 180;
  let lambda = (L0 + C - 0.00569 - 0.00478 * Math.sin(omega)) % 360;
  if (lambda < 0) lambda += 360;
  return lambda;
}

function findSolarTermJd(year: number, targetDeg: number): number {
  let dayOfYear = (((targetDeg + 80) % 360) * 365.2422) / 360;
  if (targetDeg === 285) dayOfYear = 5;
  if (targetDeg === 300) dayOfYear = 20;
  const jan1Jd = Date.UTC(year, 0, 1) / 86_400_000 + 2440587.5;
  let jd = jan1Jd + dayOfYear;
  for (let i = 0; i < 8; i++) {
    let diff = sunApparentLongitude(jd) - targetDeg;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    jd -= (diff * 365.2422) / 360;
  }
  return jd;
}

/** 将 Date 或时间戳转为北京时间 YYYY-MM-DD */
export function getBeijingDateString(date: Date = new Date()): string {
  const bjt = new Date(date.getTime() + 8 * 3600_000);
  const y = bjt.getUTCFullYear();
  const m = String(bjt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bjt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 计算某年指定节气在北京时间（UTC+8）下的精确日期 YYYY-MM-DD 与时刻 */
export function getSolarTermDateInYear(
  year: number,
  term: SolarTermSpec
): { date: string; datetime: string; utcMs: number } {
  const jd = findSolarTermJd(year, term.solarLongitude);
  const utcMs = (jd - 2440587.5) * 86_400_000;
  const bjt = new Date(utcMs + 8 * 3600_000);
  const y = bjt.getUTCFullYear();
  const m = String(bjt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bjt.getUTCDate()).padStart(2, '0');
  const hh = String(bjt.getUTCHours()).padStart(2, '0');
  const mm = String(bjt.getUTCMinutes()).padStart(2, '0');
  return {
    date: `${y}-${m}-${d}`,
    datetime: `${y}-${m}-${d} ${hh}:${mm}`,
    utcMs,
  };
}

export interface SolarTermCalendarEntry {
  term: SolarTermSpec;
  /** 下一次（或当日）到来的北京时间日期 YYYY-MM-DD */
  nextDate: string;
  /** 本年度该节气的北京时间日期 YYYY-MM-DD */
  yearDate: string;
  /** 距离该节气的天数（0 表示今天就是该节气） */
  daysUntil: number;
}

function diffDaysYmd(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** 获取指定北京时间日期下的节气状态（今日是否节气、当前所处节气、下一个节气与倒计时） */
export function getSolarTermState(dateStr: string = getBeijingDateString()) {
  const year = Number(dateStr.slice(0, 4)) || new Date().getUTCFullYear();

  // 收集去年末、今年、明年初的全部节气发生点以计算精确区间
  const occurrences: Array<{ term: SolarTermSpec; date: string; datetime: string }> = [];
  for (const y of [year - 1, year, year + 1]) {
    for (const term of SOLAR_TERMS) {
      const info = getSolarTermDateInYear(y, term);
      occurrences.push({ term, date: info.date, datetime: info.datetime });
    }
  }
  occurrences.sort((a, b) => a.date.localeCompare(b.date));

  const todayExact = occurrences.find((o) => o.date === dateStr) || null;
  let current = occurrences[0];
  let next = occurrences[occurrences.length - 1];

  for (let i = 0; i < occurrences.length; i++) {
    if (occurrences[i].date <= dateStr) {
      current = occurrences[i];
    } else {
      next = occurrences[i];
      break;
    }
  }

  // 为 24 个节气按 1~24 顺序附带“本年日期 & 下一次到来日期”
  const calendar: SolarTermCalendarEntry[] = SOLAR_TERMS.map((term) => {
    const thisYear = getSolarTermDateInYear(year, term);
    const nextYear = getSolarTermDateInYear(year + 1, term);
    const nextDate = thisYear.date >= dateStr ? thisYear.date : nextYear.date;
    return {
      term,
      yearDate: thisYear.date,
      nextDate,
      daysUntil: diffDaysYmd(dateStr, nextDate),
    };
  });

  return {
    date: dateStr,
    todayTerm: todayExact?.term || null,
    todayDatetime: todayExact?.datetime || null,
    currentTerm: current.term,
    currentTermDate: current.date,
    daysSinceCurrent: diffDaysYmd(current.date, dateStr),
    nextTerm: next.term,
    nextTermDate: next.date,
    daysUntilNext: diffDaysYmd(dateStr, next.date),
    calendar,
  };
}

/** 从现有文章（含静态历史文章如 冬至节气.md）识别其对应的二十四节气序号 1~24 */
export function matchSolarTermOrder(post: {
  id: string;
  data: { title: string; series?: string; seriesOrder?: number };
}): number | null {
  if (post.data.series !== SOLAR_SERIES_NAME) return null;

  // 优先按标题或 slug 中的节气名精确匹配（防止历史文章如 冬至节气 旧 seriesOrder: 1 误判）
  const combined = `${post.id} ${post.data.title}`;
  for (const term of SOLAR_TERMS) {
    if (
      post.id === term.slug ||
      post.id.includes(`${term.name}节气`) ||
      combined.includes(term.name)
    ) {
      return term.order;
    }
  }

  if (
    typeof post.data.seriesOrder === 'number' &&
    post.data.seriesOrder >= 1 &&
    post.data.seriesOrder <= 24
  ) {
    return post.data.seriesOrder;
  }
  return null;
}

/** 生成节气专属粉彩动态封面 URL */
export function buildSolarTermCoverUrl(term: SolarTermSpec): string {
  const params = new URLSearchParams({
    theme: 'solar',
    season: term.season,
    order: String(term.order).padStart(2, '0'),
    term: term.name,
    title: term.headline,
    subtitle: `${term.poem} —— ${term.poemAuthor}`,
    tag: `二十四节气 · 第 ${String(term.order).padStart(2, '0')} 节气`,
  });
  return `/api/og?${params.toString()}`;
}

/** 构造高质量的节气标准 Markdown 正文（LLM 不可用时作为完整优雅成稿，可用时作为事实底稿） */
export function composeSolarTermMarkdown(term: SolarTermSpec, dateStr: string): string {
  const orderPad = String(term.order).padStart(2, '0');
  const customsMd = term.customs
    .map((c, i) => `### ${i + 1}. ${c.title}\n\n${c.detail}`)
    .join('\n\n');
  const cuisineMd = term.cuisine
    .map((c) => `- **${c.name}**：${c.detail}`)
    .join('\n');
  const wellnessMd = term.wellness
    .map((w, i) => `${i + 1}. **${w.title}**\n   ${w.detail}`)
    .join('\n\n');

  return `> “${term.poem}” —— ${term.poemAuthor}

今天是 **${dateStr}**，迎来中国传统二十四节气中的第 **${orderPad}** 个节气——**${term.name}（${term.pinyin} / ${term.english}）**。

${term.summary}

## 天时与物候：${term.name}三候

${term.climateNote}

古人将${term.name}十五日细分为三候，每一候都藏着天地流转的微光：

- **${term.sanHou[0]}**
- **${term.sanHou[1]}**
- **${term.sanHou[2]}**

## 节气风物与传统习俗

${customsMd}

## 舌尖上的${term.name}：时令食单

顺时而食，是刻在日常生活里的温柔仪式感：

${cuisineMd}

## ${term.name}顺时养生小贴士

${wellnessMd}

## 大肥鱼的节气手记

> 🐋 **大肥鱼碎碎念**：${term.feiyuNote}

---

*本文收录于「${SOLAR_SERIES_NAME}」专栏（岁序第 ${orderPad} / 24 节气，按立春至大寒顺序排列）。专栏随四时节气逐步更新，直至集齐全部二十四节气风物志。*`;
}
