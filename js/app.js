/* ============================================================
   单词小狗 word-pet · v0.7.1
   玩法：背单词 → 赚骨头 → 喂宠物 → 商店买衣服/装饰/玩具 → 升级
   v0.4：人教版 PEP 3-6 词库 + 音标；多宠物（小狗/小猫/小兔，一次陪一只）
   v0.5：答对时把答题页背景换成这个单词的图片（emoji 图形 / 维基首图）
   v0.6：宠物生病（吃太多=积食 / 太饿=饿晕 / 太兴奋=嗨过头 / 太难过=闷闷病），
         背对单词攒疗程换特效药；拖 24 小时变重症，还要打针
   v0.6.1：太兴奋改为「隐藏兴奋热度」过程：心情溢出 100 的部分累积成热度，
         先脸红→再冒汗，热度满了才会「嗨过头」生病（不是心情到 100 就立刻病）
   v0.7：配图补全到 793/793（Twemoji + 自绘 SVG）；新增小仓鼠「球球」、小狐狸「橙橙」；
         新增玩具拔河绳🪢、小风筝🪁；摸摸有随机反应（蹦跳 / 转圈 / 摇摆），新成就「宠物乐园」
   v0.7.1：宠物形象改用 Microsoft Fluent Emoji 3D 免费素材（img/pets/*.png，MIT 许可），
         服装也换成对应 3D 贴图；表情/病容/热度用滤镜与叠加层表现
   数值与规则见 docs/01_产品方案.md、docs/02_数值设计.md
   ============================================================ */
(function () {
  'use strict';

  // ---------- 数值配置（与 docs/02_数值设计.md 一一对应） ----------
  var CFG = {
    // v0.1 基础
    START_BONES: 20,
    START_FULLNESS: 70,
    FULLNESS_MAX: 100,
    DECAY_PER_HOUR: 1,
    FEED_COST: 10,
    FEED_GAIN: 30,
    FEED_BLOCK_FULLNESS: 100,                   // v0.6：饱食度满 100 才不能再喂（90 及以上再喂会吃撑生病）
    BONES_PER_CORRECT: 2,
    PERFECT_BONUS_BONES: 2,
    XP_PER_CORRECT: 2,
    PERFECT_BONUS_XP: 5,
    WORDS_PER_ROUND: 5,
    RECALL_CORRECT: 3,
    RECALL_FULLNESS: 30,
    LEVEL_XP_BASE: 20,
    // v0.2 新增
    QUEST_ROUND_BONES: 5,
    QUEST_PERFECT_BONES: 5,
    QUEST_FEED_BONES: 3,
    STREAK_MILESTONES: [[3, 10], [7, 20], [14, 40], [30, 80]],
    SR_INTERVALS_DAYS: [0, 1, 3, 7, 14, 30],   // 熟练度 box 0..5 → 隔几天再复习
    MAX_DUE_IN_ROUND: 3,                        // 每轮最多安排几道复习题
    SPELL_TRIES: 2,                             // 拼写题错几次判错
    HISTORY_DAYS: 30,
    // v0.3 新增
    MOOD_START: 75,
    MOOD_MAX: 100,
    MOOD_DECAY_PER_HOUR: 0.5,                   // 心情每 2 小时 -1
    FEED_MOOD_GAIN: 5,
    PET_MOOD_GAIN: 6,                           // 摸摸 +6 心情
    PLAY_MOOD_GAIN: 14,                         // 玩玩具 +14 心情
    PLAY_FULLNESS_COST: 2,                      // 玩一次消耗 2 饱食度
    QUEST_PLAY_BONES: 3,                        // 每日任务：陪宠物玩 1 次
    COMBO_PITCH_STEP: 0.12,                     // 连对音效每多一连升 12% 音高
    // v0.4 新增：多宠物
    UNLOCK_CAT_WORDS: 30,                       // 学会 30 个单词可领养小猫
    UNLOCK_RABBIT_STREAK: 3,                    // 连续打卡 3 天可领养小兔
    // v0.7 新增：多宠物
    UNLOCK_HAMSTER_WORDS: 60,                   // 学会 60 个单词可领养小仓鼠
    UNLOCK_FOX_STREAK: 7,                       // 连续打卡 7 天可领养小狐狸
    IDLE_MIN_MS: 5500,                          // 待机小动作间隔
    IDLE_MAX_MS: 9500,
    // v0.5 新增：答对背景图
    HOLD_CORRECT_MS: 1050,                      // 答对停留（无配图）
    HOLD_CORRECT_PIC_MS: 1600,                  // 答对停留（有配图，多停一会儿看图）
    HOLD_WRONG_MS: 2100,                        // 答错停留
    // v0.6 新增：宠物生病
    SICK_STUFFED_FULLNESS: 90,                  // 吃太多：饱食度 ≥90 还喂 → 积食病
    SICK_SAD_MOOD: 15,                          // 太难过：心情 ≤15 → 闷闷病
    SICK_SEVERE_HOURS: 24,                      // 病拖过 24 小时没好 → 转重症（还要打针）
    CURE_WORDS_MEDICINE: 20,                    // 轻症/重症：答对 20 个单词 → 医生给特效药 💊
    CURE_WORDS_INJECTION: 30,                   // 重症：答对 30 个单词 → 才能打针 💉
    CURE_MOOD_GAIN: 10,                         // 痊愈后心情 +10
    // v0.6.1：太兴奋 = 隐藏的「兴奋热度」过程（不是心情到 100 就立刻生病）
    EXCITE_HEAT_MAX: 100,                       // 隐藏热度满 100 → 嗨过头（生病），清 0
    EXCITE_HEAT_WARM: 30,                       // 热度 ≥30：脸红（冒小汗珠）
    EXCITE_HEAT_HOT: 60,                       // 热度 ≥60：脸红 + 冒汗
    EXCITE_HEAT_COOL_PER_HOUR: 10,              // 不继续摸/玩时，热度每小时 -10
    // v0.7.2 照护试验版：喝水 + 休息（docs/14 需求模型 2.0 的第一小步）
    NEED_MAX: 100,
    NEED_WARN: 30,                              // 水分 / 精力 <30 告急（气泡 + 护理条 + 按钮脉冲）
    HYDRATION_START: 80,                        // 水分初始
    HYDRATION_DECAY_PER_HOUR: 2,                // 水分每小时 -2
    DRINK_GAIN: 30,                             // 喝水 +30 水分
    DRINK_HEAT_COOL: 12,                        // 喝水 -12 兴奋热度
    DRINK_CD_MS: 20000,                         // 喝水冷却 20s
    ENERGY_START: 100,                          // 精力初始
    ENERGY_DECAY_PER_HOUR: 1.5,                 // 精力每小时 -1.5
    REST_GAIN: 45,                              // 休息 +45 精力
    REST_HEAT_COOL: 30,                         // 休息 -30 兴奋热度
    REST_CD_MS: 45000,                          // 休息冷却 45s
    REST_NAP_MS: 4000,                          // 小睡时长 4s
    PLAY_ENERGY_COST: 10,                       // 玩玩具耗精力 10
    PLAY_WATER_COST: 4,                         // 玩玩具耗水分 4
    PLAY_MIN_ENERGY: 10,                        // 精力 <10 不能玩
    PLAY_MIN_WATER: 20,                         // 水分 <20 不能玩
    OFFLINE_FLOOR_HOURS: 6,                     // 单次间隔 >6h 视为离线
    OFFLINE_FLOOR_VALUE: 25,                    // 离线时水分/精力/清洁最多降到 25（不因几天没来而生病）
    // v0.8.0 照护系统 2.0 + 病床/题型/节日（docs/13 / docs/14 / docs/15）
    CLEAN_START: 85,                            // 清洁度初始
    CLEAN_DECAY_PER_HOUR: 1,                    // 清洁度每小时 -1
    CLEAN_WARN: 25,                             // 清洁 <25 脏兮兮（心情收益减半）
    BATH_GAIN: 40,                              // 洗澡 +40 清洁
    BATH_MOOD_GAIN: 6,                          // 洗澡 +6 心情
    BATH_HEAT_COOL: 10,                         // 洗澡 -10 兴奋热度
    BATH_CD_MS: 30000,                          // 洗澡冷却 30s
    BATH_DURATION_MS: 2600,                     // 泡泡澡动画时长
    DIRTY_MOOD_MULT: 0.5,                       // 脏时摸/玩心情收益 ×0.5
    DRINK_CURE_PROGRESS: 5,                     // 渴晕病（轻症）每次喝水疗程 +5
    REST_CURE_PROGRESS: 10,                     // 累倒病（轻症）每次休息疗程 +10
    QUEST_CARE_BONES: 3,                        // 每日任务：照顾宠物 1 次
    SICK_WARD_HOURS: 48,                        // 病拖过 48h → 住院（躺病床 + 打吊瓶）
    CURE_WORDS_DRIP: 40,                        // 住院：答对 40 词 → 拔针出院
    CURE_DRIP_BOTTLES: 3,                       // 吊瓶 3 瓶
    WARD_CURE_MOOD_GAIN: 15,                    // 出院心情 +15
    WARD_CURE_BONES: 15,                        // 出院奖励骨头 +15
    HOLD_SENTENCE_MS: 1800,                     // 句子/对话题答对停留
    FEST_DROP_MAX_DAILY: 30                     // 植树节每日露水上限
  };

  var WORDS = window.WORD_LIST || [];
  var WORD_KEYS = {};
  WORDS.forEach(function (w) { WORD_KEYS[w.en] = true; });
  var SAVE_KEY = 'word_pet_save_v1';

  var BUBBLE = {
    excited: '今天玩得好开心呀！',
    happy: '今天也要一起加油吧！',
    ok: '我在等你的单词哦～',
    sad: '有点无聊…陪我玩一会儿嘛',
    hungry: '肚子咕咕叫…想吃好吃的 🦴',
    away: '我去小伙伴家玩啦，背完一轮单词我就回来～'
  };
  // v0.7.2：需求告急气泡（水分 <30 / 精力 <30）
  var NEED_BUBBLE = {
    thirst: '好渴呀…想喝水 💧',
    tired: '哈欠…眼皮好重 😪',
    dirty: '身上灰扑扑的…想洗澡 🧼'
  };

  // ---------- 生病（v0.6）：4 种病，各有起因/气泡/小贴士 ----------
  var ILLNESSES = {
    stuffed: {
      name: '积食病', icon: '🤢', cause: '吃太多啦',
      bubble: '肚肚好胀…刚才吃太多啦 🤢',
      severeBubble: '肚肚好痛…病得更厉害了，要吃药还要打针 🤢💉',
      tip: '肚子还圆滚滚的时候别再喂啦，吃撑会积食。'
    },
    hungry: {
      name: '饿晕病', icon: '😵', cause: '太饿了',
      bubble: '饿得头好晕…眼前冒星星 😵',
      severeBubble: '饿得站不起来了…病得更厉害了 😵💉',
      tip: '要记得按时喂它，饿到没力气就会饿晕。'
    },
    excited: {
      name: '嗨过头', icon: '🥴', cause: '太兴奋了',
      bubble: '玩得太嗨啦…脑袋嗡嗡的 🥴',
      severeBubble: '开心过头停不下来了…病得更厉害了 🥴💉',
      tip: '心情满满还一直摸、一直玩，小狗会脸红冒汗、越来越热；冒汗了就让它歇一歇。'
    },
    sad: {
      name: '闷闷病', icon: '🤧', cause: '太难过',
      bubble: '心里闷闷的…有点难受 🤧',
      severeBubble: '心里更难受了…病得更厉害了 🤧💉',
      tip: '心情很低的时候多陪陪它，摸摸头、玩一玩就会好起来。'
    },
    thirsty: {
      name: '渴晕病', icon: '🥵', cause: '太渴了',
      bubble: '好渴呀…嗓子快冒烟了 🥵',
      severeBubble: '渴得站不起来了…要吃药还要打针 🥵💉',
      wardBubble: '渴得躺下了…要打吊瓶了 🥵💉',
      tip: '记得经常给它喝水，水碗空了会渴晕的。轻症多喝水就能好，也可以背单词拿特效药。'
    },
    tired: {
      name: '累倒病', icon: '😪', cause: '太累了',
      bubble: '哈欠…眼皮好重，玩不动了 😪',
      severeBubble: '累得睁不开眼了…要吃药还要打针 😪💉',
      wardBubble: '累得下不了床了…要打吊瓶了 😪💉',
      tip: '玩累了就让它休息一会儿，精力耗光会累倒的。轻症多休息就能好，也可以背单词拿特效药。'
    }
  };

  // v0.6.1：兴奋热度阶段的气泡（隐藏热度 ≥30 脸红 / ≥60 冒汗）
  var HEAT_BUBBLE = {
    warm: '脸好烫呀…玩得有点热啦 😳',
    hot: '热得冒汗啦…先歇一歇吧 😅'
  };

  // ---------- 宠物种类（v0.4：多宠物；id 同时作为宠物唯一键） ----------
  var SPECIES = {
    dog: {
      name: '小狗', noun: '小狗', icon: '🐶', defaultName: '豆豆',
      body: '#F7DCA8', belly: '#FFF2D8', paw: '#F2CD92', ear: '#D99A57', earInner: '#FFD9B0',
      collar: '#FF7B6B', nose: '#4A3423', noseRx: 9, noseRy: 7, noseY: 110,
      titles: [[2, '小奶狗'], [4, '顽皮狗'], [7, '聪明狗'], [999, '学霸狗']],
      lines: {
        excited: ['汪汪！最喜欢你啦！', '再摸摸我的肚皮～', '今天真开心！'],
        happy: ['汪汪！最喜欢你啦！', '再摸摸我的头～', '今天学得真棒！'],
        ok: ['嘿嘿，摸摸我～', '背完单词记得来喂我哦', '我在等你呀～'],
        sad: ['摸摸我心情就好啦～', '陪我玩一会儿嘛～', '汪…别走开嘛'],
        hungry: ['肚子好饿…', '先喂我一口吧～', '汪汪…（有气无力）']
      }
    },
    cat: {
      name: '小猫', noun: '小猫', icon: '🐱', defaultName: '咪咪',
      body: '#F8CFA0', belly: '#FFF1DE', paw: '#EFB77C', ear: '#EFA968', earInner: '#FFC2D2',
      collar: '#7EC8E3', nose: '#F27C8D', noseRx: 8, noseRy: 5, noseY: 109,
      titles: [[2, '小奶猫'], [4, '顽皮猫'], [7, '聪明猫'], [999, '学霸猫']],
      lines: {
        excited: ['喵呜～最喜欢你啦！', '再挠挠我的下巴嘛～', '今天好开心喵！'],
        happy: ['喵～摸摸我的头！', '今天学得真棒喵！', '我在等你陪我玩～'],
        ok: ['喵…摸摸我嘛', '背完单词记得喂我哦', '我在这里晒太阳～'],
        sad: ['喵…有点无聊', '陪我玩一会儿毛线团嘛', '别走开嘛…'],
        hungry: ['喵…肚子饿了', '先喂我一口吧～', '喵呜…（没力气）']
      }
    },
    rabbit: {
      name: '小兔', noun: '小兔', icon: '🐰', defaultName: '团团',
      body: '#F4EEE6', belly: '#FFFFFF', paw: '#EADFD2', ear: '#F4EEE6', earInner: '#FFC2D2',
      collar: '#FFB24A', nose: '#F27C8D', noseRx: 7, noseRy: 5, noseY: 109,
      titles: [[2, '小奶兔'], [4, '蹦蹦兔'], [7, '聪明兔'], [999, '学霸兔']],
      lines: {
        excited: ['蹦蹦！最喜欢你啦！', '再摸摸我的长耳朵～', '今天真开心呀！'],
        happy: ['蹦蹦～摸摸我的头！', '今天学得真棒！', '我会乖乖陪你背单词～'],
        ok: ['嘿嘿，摸摸我～', '背完单词记得来喂我哦', '我在等你呀～'],
        sad: ['有点无聊…陪我玩嘛', '摸摸我的耳朵会开心哦', '别走开嘛…'],
        hungry: ['肚子咕咕叫…', '先喂我一根胡萝卜吧～', '蹦不动了…']
      }
    },
    // v0.8：全身宠物改版——小仓鼠换成全身的小鼠「吱吱」，狐狸换成全身的花栗鼠「栗栗」
    mouse: {
      name: '小鼠', noun: '小鼠', icon: '🐭', defaultName: '吱吱',
      body: '#D9D4E3', belly: '#F4F1F8', paw: '#C9C2D6', ear: '#E7B6C8', earInner: '#FFC2D2',
      collar: '#9BD38B', nose: '#F27C8D', noseRx: 6, noseRy: 4.5, noseY: 111,
      titles: [[2, '小奶鼠'], [4, '机灵鼠'], [7, '聪明鼠'], [999, '学霸鼠']],
      lines: {
        excited: ['吱吱！最喜欢你啦！', '再摸摸我的小耳朵～', '今天好开心吱！'],
        happy: ['吱吱～摸摸我的小脑袋！', '今天学得真棒吱！', '我的长尾巴摇给你看～'],
        ok: ['吱吱…摸摸我嘛', '背完单词记得喂我哦', '我在等你呀～'],
        sad: ['吱吱…有点无聊', '陪我玩一会儿嘛～', '别走开嘛…'],
        hungry: ['吱吱…肚子饿了', '先喂我一口吧～', '饿得走不动了…']
      }
    },
    chipmunk: {
      name: '花栗鼠', noun: '花栗鼠', icon: '🐿️', defaultName: '栗栗',
      body: '#F7B267', belly: '#FFE9CC', paw: '#E0904A', ear: '#E39A52', earInner: '#FFDCC2',
      collar: '#7EC8E3', nose: '#4A3423', noseRx: 6, noseRy: 4.5, noseY: 110,
      titles: [[2, '小奶栗'], [4, '机灵栗'], [7, '聪明栗'], [999, '学霸栗']],
      lines: {
        excited: ['吱吱！最喜欢你啦！', '再摸摸我的大尾巴～', '今天好开心呀！'],
        happy: ['吱吱～摸摸我的头！', '今天学得真棒！', '大尾巴摇给你看～'],
        ok: ['吱吱…摸摸我嘛', '背完单词记得喂我哦', '我在等你陪我玩～'],
        sad: ['吱吱…有点无聊', '陪我玩一会儿嘛～', '别走开嘛…'],
        hungry: ['吱吱…肚子饿了', '先喂我一口吧～', '尾巴都垂下来了…']
      }
    }
  };

  // 领养条件（解锁靠学习，不靠付费）
  var PET_DEFS = [
    { id: 'dog', starter: true, unlockDesc: '一开始就陪着你',
      need: function () { return true; }, progress: function () { return ''; } },
    { id: 'cat', starter: false, unlockDesc: '学会 30 个单词后可以领养',
      need: function () { return learnedCount() >= CFG.UNLOCK_CAT_WORDS; },
      progress: function () { return '已学会 ' + Math.min(learnedCount(), CFG.UNLOCK_CAT_WORDS) + ' / ' + CFG.UNLOCK_CAT_WORDS + ' 个单词'; } },
    { id: 'rabbit', starter: false, unlockDesc: '连续打卡 3 天后可以领养',
      need: function () { return (state.streak.best || 0) >= CFG.UNLOCK_RABBIT_STREAK; },
      progress: function () { return '最长连续 ' + Math.min(state.streak.best || 0, CFG.UNLOCK_RABBIT_STREAK) + ' / ' + CFG.UNLOCK_RABBIT_STREAK + ' 天'; } },
    { id: 'mouse', starter: false, unlockDesc: '学会 60 个单词后可以领养',
      need: function () { return learnedCount() >= CFG.UNLOCK_HAMSTER_WORDS; },
      progress: function () { return '已学会 ' + Math.min(learnedCount(), CFG.UNLOCK_HAMSTER_WORDS) + ' / ' + CFG.UNLOCK_HAMSTER_WORDS + ' 个单词'; } },
    { id: 'chipmunk', starter: false, unlockDesc: '连续打卡 7 天后可以领养',
      need: function () { return (state.streak.best || 0) >= CFG.UNLOCK_FOX_STREAK; },
      progress: function () { return '最长连续 ' + Math.min(state.streak.best || 0, CFG.UNLOCK_FOX_STREAK) + ' / ' + CFG.UNLOCK_FOX_STREAK + ' 天'; } }
  ];

  function petDef(id) {
    for (var i = 0; i < PET_DEFS.length; i++) if (PET_DEFS[i].id === id) return PET_DEFS[i];
    return PET_DEFS[0];
  }
  function speciesOf(p) { return SPECIES[(p && p.species) || 'dog'] || SPECIES.dog; }

  // 已达成条件、尚未领养的宠物 id
  function unlockReadyIds() {
    return PET_DEFS.filter(function (d) {
      return !d.starter && !hasPet(d.id) && d.need();
    }).map(function (d) { return d.id; });
  }

  // ---------- 每日任务 ----------
  var QUESTS = [
    { id: 'round', icon: '📖', name: '背 1 轮单词', reward: CFG.QUEST_ROUND_BONES, target: 1, get: function (d) { return d.rounds; } },
    { id: 'perfect', icon: '🎯', name: '一轮全部答对', reward: CFG.QUEST_PERFECT_BONES, target: 1, get: function (d) { return d.perfects; } },
    { id: 'feed', icon: '🍖', name: '喂宠物 1 次', reward: CFG.QUEST_FEED_BONES, target: 1, get: function (d) { return d.feeds; } },
    { id: 'play', icon: '🎾', name: '陪宠物玩 1 次', reward: CFG.QUEST_PLAY_BONES, target: 1, get: function (d) { return d.plays; } },
    { id: 'care', icon: '💧', name: '照顾宠物 1 次（喝水/休息/洗澡）', reward: CFG.QUEST_CARE_BONES, target: 1, get: function (d) { return d.cares || 0; } }
  ];

  // ---------- 商店 ----------
  var SHOP_ITEMS = [
    { id: 'bow', type: 'outfit', icon: '🎀', name: '蝴蝶结', price: 30, desc: '戴在头上的小蝴蝶结' },
    { id: 'hat', type: 'outfit', icon: '🎩', name: '小礼帽', price: 50, desc: '神气的小帽子' },
    { id: 'scarf', type: 'outfit', icon: '🧣', name: '红围巾', price: 60, desc: '暖暖的红围巾' },
    { id: 'glasses', type: 'outfit', icon: '🕶️', name: '酷眼镜', price: 80, desc: '酷酷的墨镜' },
    { id: 'crown', type: 'outfit', icon: '👑', name: '小皇冠', price: 120, desc: '最闪亮的王冠' },
    { id: 'balloon', type: 'deco', icon: '🎈', name: '气球', price: 40, desc: '房间里的红气球' },
    { id: 'flower', type: 'deco', icon: '🌸', name: '小花', price: 40, desc: '墙角的小花' },
    { id: 'star', type: 'deco', icon: '⭐', name: '星星灯', price: 60, desc: '挂着的小星星' },
    { id: 'rainbow', type: 'deco', icon: '🌈', name: '小彩虹', price: 100, desc: '房间里的彩虹' },
    { id: 'ball', type: 'toy', icon: '⚽', name: '小皮球', price: 30, desc: '丢出去，它会追着跑' },
    { id: 'yarn', type: 'toy', icon: '🧶', name: '毛线团', price: 40, desc: '滚来滚去的毛线团' },
    { id: 'frisbee', type: 'toy', icon: '🥏', name: '飞盘', price: 50, desc: '咻——飞得好远' },
    { id: 'bubbles', type: 'toy', icon: '💭', name: '泡泡机', price: 60, desc: '吹出一串彩色泡泡' },
    { id: 'rope', type: 'toy', icon: '🪢', img: 'img/emoji/1faa2.svg', name: '拔河绳', price: 70, desc: '咬着绳子拔呀拔，超开心' },
    { id: 'kite', type: 'toy', icon: '🪁', img: 'img/emoji/1fa81.svg', name: '小风筝', price: 80, desc: '咻——风筝飞得好高' }
  ];

  // 玩具类商品（初始赠送小皮球，保证一上来就能陪小狗玩）
  var TOY_ITEMS = SHOP_ITEMS.filter(function (x) { return x.type === 'toy'; });
  var STARTER_TOY = 'ball';
  // 首页玩具条上的短标签（v0.7：新增拔河绳 / 小风筝）
  var TOY_LABELS = { ball: '玩球', yarn: '毛线团', frisbee: '飞盘', bubbles: '泡泡', rope: '拔河', kite: '放风筝' };

  // ---------- 成就徽章 ----------
  var ACHIEVEMENTS = [
    { id: 'first-perfect', icon: '🎯', name: '第一轮全对', desc: '一轮 5 题全部答对', check: function () { return state.stats.perfects >= 1; } },
    { id: 'correct-50', icon: '📚', name: '答对 50 题', desc: '累计答对 50 题', check: function () { return state.stats.totalCorrect >= 50; } },
    { id: 'correct-200', icon: '💯', name: '答对 200 题', desc: '累计答对 200 题', check: function () { return state.stats.totalCorrect >= 200; } },
    { id: 'learn-50', icon: '⭐', name: '学会 50 词', desc: '学会 50 个单词', check: function () { return learnedCount() >= 50; } },
    { id: 'streak-3', icon: '🔥', name: '连续 3 天', desc: '连续打卡 3 天', check: function () { return state.streak.best >= 3; } },
    { id: 'streak-7', icon: '🏅', name: '连续 7 天', desc: '连续打卡 7 天', check: function () { return state.streak.best >= 7; } },
    { id: 'level-3', icon: '🐶', name: '宠物长大啦', desc: '宠物升到 Lv.3', check: function () { return curPet().level >= 3; } },
    { id: 'first-buy', icon: '🛍️', name: '第一次购物', desc: '在商店买一样东西', check: function () { return state.stats.purchased >= 1; } },
    { id: 'spell-5', icon: '🔤', name: '拼写小达人', desc: '拼对 5 次单词', check: function () { return (state.stats.spellCorrect || 0) >= 5; } },
    { id: 'first-pet', icon: '🤚', name: '第一次摸摸', desc: '摸摸小狗 1 次', check: function () { return (state.stats.pets || 0) >= 1; } },
    { id: 'play-10', icon: '🎾', name: '小狗玩伴', desc: '陪小狗玩 10 次', check: function () { return (state.stats.plays || 0) >= 10; } },
    { id: 'best-friend', icon: '💖', name: '开心伙伴', desc: '把宠物心情逗到 90', check: function () { return curPet().mood >= 90; } },
    { id: 'new-friend', icon: '🐱', name: '新朋友', desc: '领养第二只宠物', check: function () { return state.pets.length >= 2; } },
    { id: 'pet-zoo', icon: '🏡', name: '宠物之家', desc: '集齐 3 只宠物', check: function () { return state.pets.length >= 3; } },
    { id: 'pet-paradise', icon: '🏞️', name: '宠物乐园', desc: '集齐 5 只宠物', check: function () { return state.pets.length >= 5; } },
    { id: 'cured', icon: '🩺', name: '健康小卫士', desc: '治好宠物 1 次生病', check: function () { return (state.stats.cured || 0) >= 1; } },
    { id: 'ward-exit', icon: '🩹', name: '出院啦', desc: '住院后打吊瓶痊愈 1 次', check: function () { return (state.stats.wardCured || 0) >= 1; } },
    { id: 'drink-10', icon: '💧', name: '喝水小达人', desc: '累计喝水 10 次', check: function () { return (state.stats.drinks || 0) >= 10; } },
    { id: 'rest-5', icon: '😴', name: '好梦', desc: '累计休息 5 次', check: function () { return (state.stats.rests || 0) >= 5; } },
    { id: 'bath-3', icon: '🛁', name: '香喷喷', desc: '累计洗澡 3 次', check: function () { return (state.stats.baths || 0) >= 3; } },
    // v0.8：14 个节日限定成就
    { id: 'fest-newyear', icon: '🎆', name: '新年新气象', desc: '参加元旦活动领到新年红包', check: function () { return festAchieved('newyear'); } },
    { id: 'fest-spring', icon: '🧧', name: '新年快乐', desc: '春节活动期领过拜年红包', check: function () { return festAchieved('spring'); } },
    { id: 'fest-lantern', icon: '🏮', name: '灯谜小状元', desc: '元宵节猜对 5 条英文灯谜', check: function () { return festAchieved('lantern'); } },
    { id: 'fest-tree', icon: '🌳', name: '植树小能手', desc: '植树节把一棵小树苗浇成大树', check: function () { return festAchieved('tree'); } },
    { id: 'fest-reading', icon: '📚', name: '阅读之星', desc: '世界读书日学完节日词单', check: function () { return festAchieved('reading'); } },
    { id: 'fest-labour', icon: '🧹', name: '劳动小能手', desc: '劳动节帮宠物大扫除', check: function () { return festAchieved('labour'); } },
    { id: 'fest-children', icon: '🎈', name: '儿童节快乐', desc: '儿童节背一轮拿到双倍骨头', check: function () { return festAchieved('children'); } },
    { id: 'fest-dragon', icon: '🐉', name: '龙舟小桨手', desc: '端午节龙舟冲刺答对 8 题', check: function () { return festAchieved('dragon'); } },
    { id: 'fest-teacher', icon: '💐', name: '感恩小天使', desc: '教师节拼好三句英文祝福', check: function () { return festAchieved('teacher'); } },
    { id: 'fest-midautumn', icon: '🥮', name: '月饼小师傅', desc: '中秋节做月饼并喂给宠物', check: function () { return festAchieved('midautumn'); } },
    { id: 'fest-national', icon: '🎉', name: '国庆快乐', desc: '国庆节学完节日词单', check: function () { return festAchieved('national'); } },
    { id: 'fest-halloween', icon: '🎃', name: '万圣小捣蛋', desc: '万圣节学完节日词单', check: function () { return festAchieved('halloween'); } },
    { id: 'fest-chongyang', icon: '🍂', name: '敬老小孝星', desc: '重阳节拼出给爷爷奶奶的祝福', check: function () { return festAchieved('chongyang'); } },
    { id: 'fest-christmas', icon: '🎄', name: '圣诞快乐', desc: '圣诞节学完节日词单', check: function () { return festAchieved('christmas'); } }
  ];

  // ---------- 新手引导 ----------
  var TUTORIAL_STEPS = [
    { icon: '🐶', title: '这是你的小狗', text: '它叫豆豆，会陪你一起背单词。\n学会单词、连续打卡还能领养更多小伙伴哦～' },
    { icon: '📖', title: '背单词赚骨头', text: '每轮 5 题，答对一题得 2 根骨头 🦴\n一轮全对还能再多拿 2 根！' },
    { icon: '🍖', title: '用骨头喂小狗', text: '点「🍖 喂」花 10 根骨头，\n它就会开心起来。' },
    { icon: '🎾', title: '陪它玩一玩', text: '点宠物摸摸它，或者点下面的小皮球，\n陪它玩心情会变好哦！' },
    { icon: '💧', title: '照顾它的小身体', text: '玩太嗨脸红了？点「💧 喝水」「😴 休息」或「🛁 洗澡」\n给它降降温、歇一歇、洗香香吧～' }
  ];

  function $(id) { return document.getElementById(id); }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  // 'YYYY-MM-DD' 相差多少天（b - a）
  function dayDiff(a, b) {
    var da = new Date(a + 'T00:00:00');
    var db = new Date(b + 'T00:00:00');
    return Math.round((db - da) / 86400000);
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // ============================================================
  // 存档（v4：多宠物）
  // ============================================================
  function makePet(id) {
    var sp = SPECIES[id] || SPECIES.dog;
    return {
      id: id, species: id, name: sp.defaultName,
      fullness: CFG.START_FULLNESS, mood: CFG.MOOD_START,
      xp: 0, level: 1, outfit: 'none', illness: null, heat: 0,
      hydration: CFG.HYDRATION_START, energy: CFG.ENERGY_START, clean: CFG.CLEAN_START
    };
  }

  function curPet() {
    if (!Array.isArray(state.pets) || !state.pets.length) {
      state.pets = [makePet('dog')];
      state.activePet = 'dog';
    }
    for (var i = 0; i < state.pets.length; i++) {
      if (state.pets[i].id === state.activePet) return state.pets[i];
    }
    state.activePet = state.pets[0].id;
    return state.pets[0];
  }

  function hasPet(id) {
    return Array.isArray(state.pets) && state.pets.some(function (p) { return p.id === id; });
  }

  function defaultState() {
    return {
      version: 8,
      bones: CFG.START_BONES,
      lastTick: Date.now(),
      grade: 'all',
      wordMeta: {},
      daily: null,
      streak: { days: 0, lastDate: null, best: 0, milestones: [] },
      owned: [STARTER_TOY],
      pets: [makePet('dog')],
      activePet: 'dog',
      history: {},
      achievements: {},
      stats: {
        totalCorrect: 0, rounds: 0, perfects: 0, feeds: 0, purchased: 0, spellCorrect: 0, pets: 0, plays: 0,
        illnesses: 0, cured: 0, drinks: 0, rests: 0, baths: 0, cares: 0, wardCured: 0,
        sentencesDone: 0, dialoguesDone: 0, byType: {}
      },
      festival: {},
      festivalHiddenDate: '',
      tutorialDone: false,
      notifiedUnlock: {},
      settings: { sound: true, pureMode: false, quizBasic: false }
    };
  }

  // v0.6：存档里的生病对象校验（缺字段补默认值；未知病种当没病）
  function normalizeIllness(o) {
    if (!o || typeof o !== 'object' || !ILLNESSES[o.type]) return null;
    return {
      type: o.type,
      since: typeof o.since === 'number' ? o.since : Date.now(),
      severe: !!o.severe,
      ward: !!o.ward,
      progress: typeof o.progress === 'number' && o.progress > 0 ? Math.floor(o.progress) : 0,
      medTaken: !!o.medTaken,
      injected: !!o.injected
    };
  }

  // v0.6.1：兴奋热度校验（0..100，保留 1 位小数；非法值当 0）
  function clampExciteHeat(v) {
    if (typeof v !== 'number' || !isFinite(v) || v <= 0) return 0;
    return Math.min(CFG.EXCITE_HEAT_MAX, Math.round(v * 10) / 10);
  }

  var state = defaultState();

  // v0.8：旧存档的仓鼠/狐狸映射为全身版小鼠/花栗鼠
  function migratePetId(id) {
    if (id === 'hamster') return 'mouse';
    if (id === 'fox') return 'chipmunk';
    return id;
  }

  function normalizeState(s) {
    var d = defaultState();
    s.version = 8;
    if (typeof s.bones !== 'number') s.bones = d.bones;
    if (typeof s.lastTick !== 'number') s.lastTick = d.lastTick;
    if (!s.wordMeta || typeof s.wordMeta !== 'object') s.wordMeta = {};
    // 词库更换后清掉已不存在的旧词进度（v0.2 329 词 → v0.4 人教版 793 词）
    Object.keys(s.wordMeta).forEach(function (k) { if (!WORD_KEYS[k]) delete s.wordMeta[k]; });
    if (!s.daily || typeof s.daily !== 'object') s.daily = null;
    if (!s.streak || typeof s.streak !== 'object') s.streak = d.streak;
    if (!Array.isArray(s.streak.milestones)) s.streak.milestones = [];
    if (typeof s.streak.best !== 'number') s.streak.best = s.streak.days || 0;
    if (!Array.isArray(s.owned)) s.owned = [];
    // 至少有一只玩具（初始赠送小皮球），v2 老存档自动补发
    if (!s.owned.some(function (id) { return TOY_ITEMS.some(function (t) { return t.id === id; }); })) s.owned.push(STARTER_TOY);
    if (!s.history || typeof s.history !== 'object') s.history = {};
    if (!s.achievements || typeof s.achievements !== 'object') s.achievements = {};
    if (!s.stats || typeof s.stats !== 'object') s.stats = d.stats;
    ['totalCorrect', 'rounds', 'perfects', 'feeds', 'purchased', 'spellCorrect', 'pets', 'plays', 'illnesses', 'cured', 'drinks', 'rests', 'baths', 'cares', 'wardCured', 'sentencesDone', 'dialoguesDone'].forEach(function (k) {
      if (typeof s.stats[k] !== 'number') s.stats[k] = 0;
    });
    if (!s.stats.byType || typeof s.stats.byType !== 'object') s.stats.byType = {};
    if (!s.festival || typeof s.festival !== 'object') s.festival = {};
    if (typeof s.festivalHiddenDate !== 'string') s.festivalHiddenDate = '';
    if (!s.notifiedUnlock || typeof s.notifiedUnlock !== 'object') s.notifiedUnlock = {};
    s.settings = s.settings || {};
    if (typeof s.settings.sound !== 'boolean') s.settings.sound = true;
    if (typeof s.settings.pureMode !== 'boolean') s.settings.pureMode = false;
    if (typeof s.settings.quizBasic !== 'boolean') s.settings.quizBasic = false;
    if (typeof s.grade !== 'string') s.grade = 'all';
    if (typeof s.tutorialDone !== 'boolean') s.tutorialDone = false;

    // 多宠物列表：v1~v3 的顶层字段（name/fullness/mood/xp/level/outfit）收进第一只小狗
    var pets = [];
    if (Array.isArray(s.pets)) {
      s.pets.forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        var rawId = SPECIES[p.id] ? p.id : (SPECIES[p.species] ? p.species : (p.id || p.species || null));
        var id = migratePetId(rawId);
        if (!SPECIES[id]) return;
        if (pets.some(function (x) { return x.id === id; })) return;
        var q = makePet(id);
        if (typeof p.name === 'string' && p.name) {
          q.name = p.name;
          // 旧默认名跟着换新物种（球球→吱吱、橙橙→栗栗）
          if (id === 'mouse' && p.name === '球球') q.name = '吱吱';
          if (id === 'chipmunk' && p.name === '橙橙') q.name = '栗栗';
        }
        if (typeof p.fullness === 'number') q.fullness = p.fullness;
        if (typeof p.mood === 'number' && !isNaN(p.mood)) q.mood = p.mood;
        if (typeof p.xp === 'number' && p.xp >= 0) q.xp = p.xp;
        if (typeof p.level === 'number' && p.level >= 1) q.level = Math.floor(p.level);
        if (typeof p.outfit === 'string') q.outfit = p.outfit;
        q.illness = normalizeIllness(p.illness);
        q.heat = clampExciteHeat(p.heat);
        // v0.7.2：水分 / 精力（旧档缺字段用默认值）
        q.hydration = clampNeed(typeof p.hydration === 'number' ? p.hydration : CFG.HYDRATION_START, CFG.HYDRATION_START);
        q.energy = clampNeed(typeof p.energy === 'number' ? p.energy : CFG.ENERGY_START, CFG.ENERGY_START);
        q.clean = clampNeed(typeof p.clean === 'number' ? p.clean : CFG.CLEAN_START, CFG.CLEAN_START);
        q.fullness = Math.max(0, Math.min(CFG.FULLNESS_MAX, q.fullness));
        q.mood = Math.max(0, Math.min(CFG.MOOD_MAX, q.mood));
        pets.push(q);
      });
    }
    if (!pets.length) {
      var dog = makePet('dog');
      if (typeof s.name === 'string' && s.name) dog.name = s.name;
      if (typeof s.fullness === 'number') dog.fullness = s.fullness;
      if (typeof s.mood === 'number' && !isNaN(s.mood)) dog.mood = s.mood;
      if (typeof s.xp === 'number') dog.xp = s.xp;
      if (typeof s.level === 'number' && s.level >= 1) dog.level = Math.floor(s.level);
      if (typeof s.outfit === 'string') dog.outfit = s.outfit;
      dog.fullness = Math.max(0, Math.min(CFG.FULLNESS_MAX, dog.fullness));
      dog.mood = Math.max(0, Math.min(CFG.MOOD_MAX, dog.mood));
      pets.push(dog);
    }
    if (!pets.some(function (p) { return p.id === 'dog'; })) pets.unshift(makePet('dog'));
    s.pets = pets;
    if (!s.activePet || !pets.some(function (p) { return p.id === s.activePet; })) s.activePet = pets[0].id;
    delete s.name; delete s.fullness; delete s.mood; delete s.xp; delete s.level; delete s.outfit;
    return s;
  }

  // v1 存档迁移（learned / wrong 数组 → wordMeta 间隔重复结构）
  function migrateV1(s) {
    var d = defaultState();
    var now = Date.now();
    var st = {
      version: 3,
      name: (typeof s.name === 'string' && s.name) ? s.name : d.name,
      bones: typeof s.bones === 'number' ? s.bones : d.bones,
      fullness: typeof s.fullness === 'number' ? s.fullness : d.fullness,
      mood: typeof s.mood === 'number' ? s.mood : d.mood,
      lastTick: typeof s.lastTick === 'number' ? s.lastTick : d.lastTick,
      xp: typeof s.xp === 'number' ? s.xp : 0,
      level: typeof s.level === 'number' && s.level >= 1 ? Math.floor(s.level) : 1,
      grade: 'all',
      wordMeta: {},
      daily: null,
      streak: { days: 0, lastDate: null, best: 0, milestones: [] },
      owned: [STARTER_TOY],
      outfit: 'none',
      history: {},
      achievements: {},
      stats: {
        totalCorrect: typeof s.totalCorrect === 'number' ? s.totalCorrect : 0,
        rounds: typeof s.rounds === 'number' ? s.rounds : 0,
        perfects: 0, feeds: 0, purchased: 0, spellCorrect: 0, pets: 0, plays: 0
      },
      tutorialDone: true,
      settings: {
        sound: !(s.settings && s.settings.sound === false),
        pureMode: !!(s.settings && s.settings.pureMode)
      }
    };
    (Array.isArray(s.learned) ? s.learned : []).forEach(function (en) {
      if (WORDS.filter(function (w) { return w.en === en; }).length) {
        st.wordMeta[en] = { box: 1, due: now + 86400000, seen: true, right: 1, wrong: 0 };
      }
    });
    (Array.isArray(s.wrong) ? s.wrong : []).forEach(function (en) {
      if (st.wordMeta[en]) return;
      if (WORDS.filter(function (w) { return w.en === en; }).length) {
        st.wordMeta[en] = { box: 0, due: now, seen: true, right: 0, wrong: 1 };
      }
    });
    return st;
  }

  // v0.7.2：水分 / 精力校验（0..100，保留 1 位小数；非法值用默认值）
  function clampNeed(v, dflt) {
    if (typeof v !== 'number' || !isFinite(v)) return dflt;
    return Math.max(0, Math.min(CFG.NEED_MAX, Math.round(v * 10) / 10));
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version >= 2 && s.version <= 8) return normalizeState(s);
        if (s && s.version === 1) return normalizeState(migrateV1(s));
      }
    } catch (e) { /* 存档损坏：回到初始状态 */ }
    return defaultState();
  }

  function saveState() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* 无痕模式等 */ }
  }

  // ---------- 时间衰减 / 生病（v0.6） ----------
  // 只有「当前陪伴」的宠物会饿/掉心情，其他宠物在小屋休息
  function triggerSickness(p, type) {
    if (!p || p.illness || !ILLNESSES[type]) return;
    var ill = ILLNESSES[type];
    p.illness = { type: type, since: Date.now(), severe: false, progress: 0, medTaken: false, injected: false };
    p.heat = 0; // v0.6.1：生病后兴奋热度清零
    state.stats.illnesses = (state.stats.illnesses || 0) + 1;
    bubbleSession = null;
    renderedSig = null;
    saveState();
    if (!state.settings.pureMode) {
      SND.sick();
      showToast(speciesOf(p).icon + ' ' + p.name + '生病了：' + ill.icon + ' ' + ill.name + '（' + ill.cause + '）——去诊所背单词换特效药吧');
    }
  }

  // 按时辰/数值自动触发的病：太饿（饱食归 0）→ 太渴（水归 0）→ 太累（精力归 0）→ 太难过（心情 ≤15）
  function checkSicknessTriggers(p, now) {
    if (p.illness) return;
    var f = Math.round(p.fullness);
    var md = Math.round(p.mood);
    if (f <= 0) {
      triggerSickness(p, 'hungry');
    } else if (Math.round(p.hydration) <= 0) {
      triggerSickness(p, 'thirsty');
    } else if (Math.round(p.energy) <= 0) {
      triggerSickness(p, 'tired');
    } else if (md <= CFG.SICK_SAD_MOOD) {
      triggerSickness(p, 'sad');
    }
  }

  // 病拖过 24 小时没好 → 转为重症（还要打针）；拖过 48 小时 → 住院（躺病床打吊瓶）
  function checkSeverity(now) {
    state.pets.forEach(function (x) {
      if (!x.illness) return;
      if (!x.illness.severe && now - x.illness.since >= CFG.SICK_SEVERE_HOURS * 3600000) {
        x.illness.severe = true;
        renderedSig = null;
        saveState();
        if (!state.settings.pureMode) {
          SND.sick();
          showToast('⚠️ ' + x.name + '的病拖久了，变成重症！除了特效药还要打针 💉');
        }
      }
      if (x.illness.severe && !x.illness.ward && now - x.illness.since >= CFG.SICK_WARD_HOURS * 3600000) {
        x.illness.ward = true;
        renderedSig = null;
        saveState();
        if (!state.settings.pureMode) {
          SND.sick();
          showToast('🏥 病拖久了要住院了：' + x.name + '躺上病床打吊瓶，背 ' + CFG.CURE_WORDS_DRIP + ' 个单词才能出院');
        }
      }
    });
  }

  // ---------- v0.6.1 兴奋热度（「嗨过头」的过程） ----------
  // 隐藏热度 0..100：心情已经 100 还继续摸摸/玩时，溢出的开心值变成热度；
  // ≥30 脸红、≥60 冒汗，满 100 才会「嗨过头」生病并清零。
  function heatStage(p) {
    var h = (p && p.heat) || 0;
    if (h >= CFG.EXCITE_HEAT_HOT) return 2;
    if (h >= CFG.EXCITE_HEAT_WARM) return 1;
    return 0;
  }

  function heatUp(p, overflow) {
    var res = { sick: false, stageUp: 0 };
    if (!p || p.illness) return res;
    var add = Math.max(0, overflow || 0);
    if (add <= 0) return res;
    var before = heatStage(p);
    p.heat = Math.min(CFG.EXCITE_HEAT_MAX, Math.round(((p.heat || 0) + add) * 10) / 10);
    if (p.heat >= CFG.EXCITE_HEAT_MAX) {
      p.heat = 0;
      res.sick = true;
      return res;
    }
    var after = heatStage(p);
    if (after > before) res.stageUp = after;
    return res;
  }

  function showHeatToast(p, stage) {
    var name = p.name || speciesOf(p).defaultName;
    if (stage >= 2) showToast('🥵 ' + name + '热得冒汗了！再玩就要「太兴奋」生病啦，让它歇一歇吧');
    else showToast('😳 ' + name + '玩得脸红啦…有点热，差不多该歇一歇了');
  }

  // v0.7.2：降温（喝水 / 休息 / 洗澡）——把热度往下压，返回实际降了多少
  function coolHeat(p, n) {
    if (!p || typeof p.heat !== 'number' || p.heat <= 0) return 0;
    var before = p.heat;
    p.heat = clampExciteHeat(p.heat - n);
    return Math.round((before - p.heat) * 10) / 10;
  }

  function tick() {
    var now = Date.now();
    var hours = (now - state.lastTick) / 3600000;
    var p = curPet();
    if (hours > 0 && !state.settings.pureMode) {
      // v0.6：生病时暂停饱食度 / 心情衰减（趴着休息，不会越病越重）
      if (!p.illness) {
        p.fullness = Math.max(0, p.fullness - hours * CFG.DECAY_PER_HOUR);
        p.mood = Math.max(0, p.mood - hours * CFG.MOOD_DECAY_PER_HOUR);
        // v0.7.2：水分 / 精力衰减；单次间隔 >6h 视为离线，最多降到离线保护线 25
        var floor = hours > CFG.OFFLINE_FLOOR_HOURS ? CFG.OFFLINE_FLOOR_VALUE : 0;
        p.hydration = Math.max(floor, (typeof p.hydration === 'number' ? p.hydration : CFG.HYDRATION_START) - hours * CFG.HYDRATION_DECAY_PER_HOUR);
        p.energy = Math.max(floor, (typeof p.energy === 'number' ? p.energy : CFG.ENERGY_START) - hours * CFG.ENERGY_DECAY_PER_HOUR);
        p.clean = Math.max(floor, (typeof p.clean === 'number' ? p.clean : CFG.CLEAN_START) - hours * CFG.CLEAN_DECAY_PER_HOUR);
      }
      // v0.6.1：不继续摸/玩时，兴奋热度自然退下去（生病躺着也会退）
      if (p.heat) p.heat = Math.max(0, Math.round((p.heat - hours * CFG.EXCITE_HEAT_COOL_PER_HOUR) * 10) / 10);
    }
    state.lastTick = now;
    if (p.fullness > CFG.FULLNESS_MAX) p.fullness = CFG.FULLNESS_MAX;
    if (p.fullness < 0) p.fullness = 0;
    if (p.mood > CFG.MOOD_MAX) p.mood = CFG.MOOD_MAX;
    if (p.mood < 0) p.mood = 0;
    p.heat = clampExciteHeat(p.heat);
    p.hydration = clampNeed(p.hydration, CFG.HYDRATION_START);
    p.energy = clampNeed(p.energy, CFG.ENERGY_START);
    p.clean = clampNeed(p.clean, CFG.CLEAN_START);
    if (!state.settings.pureMode) {
      checkSicknessTriggers(p, now);
      checkSeverity(now);
    }
  }

  function currentMood() {
    // 用四舍五入后的值判定，避免 29.99 显示成「30/100」却还是饿的表情
    var p = curPet();
    var f = Math.round(p.fullness);
    if (f <= 0) return 'away';
    if (p.illness) return 'sick';
    if (f < 30) return 'hungry';
    var md = Math.round(p.mood);
    if (md < 30) return 'sad';
    if (f >= 60 && md >= 85) return 'excited';
    if (f >= 60 && md >= 50) return 'happy';
    return 'ok';
  }

  function titleFor(pet, level) {
    var arr = speciesOf(pet).titles;
    for (var i = 0; i < arr.length; i++) {
      if (level <= arr[i][0]) return arr[i][1];
    }
    return arr[arr.length - 1][1];
  }

  function titleOf(level) { return titleFor(curPet(), level); }

  function xpNeeded(level) { return level * CFG.LEVEL_XP_BASE; }

  function learnedCount() {
    var n = 0;
    Object.keys(state.wordMeta).forEach(function (en) {
      if (state.wordMeta[en] && state.wordMeta[en].box >= 1) n++;
    });
    return n;
  }

  function wrongWords() {
    return WORDS.filter(function (w) {
      var m = state.wordMeta[w.en];
      return m && m.wrong > 0 && m.box < 2;
    });
  }

  // ---------- 每日任务 / 历史 ----------
  function ensureDaily() {
    var t = todayStr();
    if (!state.daily || state.daily.date !== t) {
      state.daily = {
        date: t, rounds: 0, perfects: 0, feeds: 0, plays: 0, pets: 0, drinks: 0, rests: 0, baths: 0, cares: 0,
        correct: 0, total: 0, newWords: 0, bonesEarned: 0,
        claimed: { round: false, perfect: false, feed: false, play: false, care: false }
      };
    }
    if (!state.daily.claimed) state.daily.claimed = {};
    ['round', 'perfect', 'feed', 'play', 'care'].forEach(function (k) {
      if (typeof state.daily.claimed[k] !== 'boolean') state.daily.claimed[k] = false;
    });
    if (typeof state.daily.plays !== 'number') state.daily.plays = 0;
    if (typeof state.daily.pets !== 'number') state.daily.pets = 0;
    if (typeof state.daily.drinks !== 'number') state.daily.drinks = 0;
    if (typeof state.daily.rests !== 'number') state.daily.rests = 0;
    if (typeof state.daily.baths !== 'number') state.daily.baths = 0;
    if (typeof state.daily.cares !== 'number') state.daily.cares = 0;
    return state.daily;
  }

  function addHistory(field, delta) {
    var t = todayStr();
    if (!state.history[t]) state.history[t] = { rounds: 0, correct: 0, total: 0, newWords: 0, feeds: 0, cares: 0 };
    state.history[t][field] = (state.history[t][field] || 0) + delta;
    // 只保留最近 N 天
    var keys = Object.keys(state.history).sort();
    while (keys.length > CFG.HISTORY_DAYS) {
      delete state.history[keys.shift()];
    }
  }

  // ---------- 连续打卡 ----------
  function updateStreak() {
    var t = todayStr();
    var s = state.streak;
    var rewardToasts = [];
    if (s.lastDate === t) return rewardToasts;

    if (s.lastDate && dayDiff(s.lastDate, t) === 1) s.days += 1;
    else s.days = 1;
    s.lastDate = t;
    if (s.days > s.best) s.best = s.days;

    CFG.STREAK_MILESTONES.forEach(function (m) {
      if (s.days >= m[0] && s.milestones.indexOf(m[0]) === -1) {
        s.milestones.push(m[0]);
        state.bones += m[1];
        rewardToasts.push('🔥 连续打卡 ' + m[0] + ' 天！奖励 ' + m[1] + ' 🦴');
      }
    });
    return rewardToasts;
  }

  // ---------- 成就 ----------
  function checkAchievements() {
    var newly = [];
    ACHIEVEMENTS.forEach(function (a) {
      if (!state.achievements[a.id] && a.check()) {
        state.achievements[a.id] = Date.now();
        newly.push(a);
      }
    });
    if (newly.length) {
      saveState();
      SND.win();
      newly.forEach(function (a, i) {
        setTimeout(function () { showToast('🏆 解锁成就：' + a.name + ' ' + a.icon); }, 900 + i * 1700);
      });
    }
    return newly;
  }

  // ============================================================
  // 音效（WebAudio 合成，不需要任何音频文件）
  // ============================================================
  var actx = null;

  function playTone(seq) {
    try {
      if (!state.settings.sound) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      seq.forEach(function (pair) {
        var f = pair[0], d = pair[1];
        var o = actx.createOscillator();
        var g = actx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g);
        g.connect(actx.destination);
        o.start(t);
        o.stop(t + d + 0.03);
        t += d * 0.82;
      });
    } catch (e) { /* 静默降级 */ }
  }

  var SND = {
    // 连对时音高逐步升高
    correct: function (combo) {
      var k = 1 + Math.min(Math.max((combo || 1) - 1, 0), 5) * CFG.COMBO_PITCH_STEP;
      playTone([[660 * k, 0.11], [880 * k, 0.16]]);
    },
    wrong: function () { playTone([[240, 0.16], [190, 0.2]]); },
    feed: function () { playTone([[520, 0.09], [660, 0.09], [780, 0.13]]); },
    pet: function () { playTone([[700 + Math.random() * 160, 0.08], [980, 0.1]]); },
    play: function () { playTone([[520, 0.07], [620, 0.07], [700, 0.09]]); },
    win: function () { playTone([[660, 0.1], [880, 0.1], [1100, 0.18]]); },
    buy: function () { playTone([[600, 0.08], [800, 0.08], [1000, 0.12]]); },
    sick: function () { playTone([[330, 0.16], [260, 0.18], [200, 0.24]]); },
    inject: function () { playTone([[620, 0.07], [480, 0.09], [780, 0.18]]); },
    // v0.7.2 照护：水滴声 / 小睡柔和两音 / v0.8 洗澡上行三音
    drink: function () { playTone([[640, 0.06], [520, 0.08], [640, 0.06]]); },
    rest: function () { playTone([[440, 0.16], [392, 0.2]]); },
    bath: function () { playTone([[520, 0.1], [660, 0.1], [780, 0.16]]); }
  };

  function canSpeak() {
    return typeof window.speechSynthesis !== 'undefined';
  }

  // ---------- 发音 ----------
  function speak(word) {
    try {
      if (!canSpeak()) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-US';
      u.rate = 0.82;
      window.speechSynthesis.speak(u);
    } catch (e) { /* 静默降级 */ }
  }

  // ---------- Toast ----------
  var toastTimer = null;
  function showToast(text) {
    var t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  // ============================================================
  // 宠物形象（v0.7.1：改用 Microsoft Fluent Emoji 3D 免费素材，MIT 许可）
  // 素材：web/img/pets/<species>.png（256×256；原图 x=16 y=12 宽 208 缩放 0.8125 铺进 240×240 画布）
  // 服装：web/img/pets/outfit-<id>.png 叠加；表情/热度/病容用滤镜 + 叠加层表现
  // ============================================================
  var PET_IMG = {
    dog: 'img/pets/dog.png',
    cat: 'img/pets/cat.png',
    rabbit: 'img/pets/rabbit.png',
    mouse: 'img/pets/mouse.png',
    chipmunk: 'img/pets/chipmunk.png'
  };
  var OUTFIT_IMG = {
    bow: 'img/pets/outfit-bow.png',
    hat: 'img/pets/outfit-hat.png',
    scarf: 'img/pets/outfit-scarf.png',
    glasses: 'img/pets/outfit-glasses.png',
    crown: 'img/pets/outfit-crown.png'
  };
  // v0.8 全身宠物（Fluent Emoji 3D 全身版，全部侧身朝向左边）：
  // 按 256 原图暗色眼珠实测坐标换算到 240 画布（x=16+0.8125*原x，y=12+0.8125*原y），
  // 腮红/眼泪/眼镜贴单侧可见的眼睛，头饰贴头顶，围巾贴脖子。
  var PET_EYES = {
    dog:      { ex: 65, ey: 84,  cx: 78, cy: 112, hx: 72, hy: 50, nx: 92, ny: 122 },
    cat:      { ex: 58, ey: 90,  cx: 70, cy: 117, hx: 62, hy: 50, nx: 86, ny: 120 },
    rabbit:   { ex: 57, ey: 100, cx: 68, cy: 128, hx: 68, hy: 62, nx: 84, ny: 130 },
    mouse:    { ex: 58, ey: 87,  cx: 70, cy: 114, hx: 68, hy: 58, nx: 87, ny: 120 },
    chipmunk: { ex: 64, ey: 74,  cx: 77, cy: 102, hx: 74, hy: 44, nx: 94, ny: 116 }
  };

  // v0.8 病床 / 吊瓶（docs/13 §2.4）：重症或住院时躺床，住院输液滴随疗程进度变化
  function bedSVG(p, eye) {
    var species = p.species || 'dog';
    var img = PET_IMG[species] || PET_IMG.dog;
    var ward = !!(p.illness && p.illness.ward);
    var ill = ILLNESSES[p.illness.type] || ILLNESSES.hungry;
    var prog = illnessProgress(p), need = cureNeed(p);
    var remain = need ? Math.max(0, Math.min(1, (need - prog) / need)) : 0;
    // 3 瓶吊瓶：住院时液面随疗程进度下降；重症（未住院）显示空瓶挂针
    var totalLeft = ward ? remain * CFG.CURE_DRIP_BOTTLES : 0;
    var bottles = '';
    for (var i = 0; i < CFG.CURE_DRIP_BOTTLES; i++) {
      var fill = Math.max(0, Math.min(1, totalLeft - i));
      var bx = 166 + i * 23;
      var h = Math.round(fill * 28);
      bottles += '<rect x="' + bx + '" y="30" width="19" height="38" rx="7" fill="#EAF7FF" stroke="#9FD0EA" stroke-width="2" opacity="0.95"/>' +
        (h > 0 ? '<rect class="iv-fill" x="' + (bx + 2) + '" y="' + (64 - h) + '" width="15" height="' + h + '" rx="4" fill="#7EC8E3"/>' : '') +
        '<rect x="' + (bx + 6) + '" y="24" width="7" height="7" rx="2" fill="#B8C7D6"/>';
    }
    var activeBottle = Math.min(CFG.CURE_DRIP_BOTTLES - 1, Math.floor(Math.max(0, totalLeft - 0.0001)));
    var dropX = 166 + activeBottle * 23 + 9.5;
    var drip = (ward && remain > 0) ? '<circle class="iv-drop" cx="' + dropX + '" cy="72" r="3" fill="#7EC8E3"/>' : '';
    // 宠物头枕在枕头上：用 clipPath 只露出头部（与顶栏头像同一裁切区域），下半身盖被子
    var photo = '<image class="pet-photo bed-photo" href="' + img + '" x="4.8" y="27.9" width="195.5" height="195.5" clip-path="url(#bedHeadClip)" preserveAspectRatio="xMidYMid meet"/>';
    var marks = '<text class="sick-mark" x="108" y="42" font-size="24">🤒</text>' +
      '<text class="sick-mark" x="4" y="32" font-size="23">' + ill.icon + '</text>';
    if (ward) marks += '<text x="230" y="88" font-size="18">🏥</text><text class="sick-mark" x="66" y="38" font-size="16">🧊</text>';
    else marks += '<text class="sick-mark" x="118" y="40" font-size="19">💉</text>';
    return '<svg class="pet-svg species-' + species + ' mood-sick bed' + (ward ? ' ward' : '') + '" viewBox="0 0 260 200" xmlns="http://www.w3.org/2000/svg" role="img">' +
      '<defs><pattern id="bedStripe" width="20" height="20" patternUnits="userSpaceOnUse">' +
        '<rect width="20" height="20" fill="#BFE3F5"/><rect x="9" width="8" height="20" fill="#E4F5FE"/>' +
      '</pattern>' +
      '<clipPath id="bedHeadClip"><rect x="14" y="34" width="96" height="88" rx="12"/></clipPath></defs>' +
      '<ellipse cx="128" cy="178" rx="112" ry="9" fill="#E3C9A6" opacity="0.4"/>' +
      // 床架：床头板 / 床尾板 / 床垫 / 床腿
      '<rect x="8" y="58" width="18" height="108" rx="8" fill="#C98A55"/>' +
      '<rect x="234" y="82" width="14" height="84" rx="7" fill="#C98A55"/>' +
      '<rect x="18" y="110" width="222" height="52" rx="16" fill="#FFFDF7" stroke="#E8D2B2" stroke-width="3"/>' +
      '<rect x="26" y="156" width="12" height="20" rx="4" fill="#B07545"/>' +
      '<rect x="220" y="156" width="12" height="20" rx="4" fill="#B07545"/>' +
      // 枕头
      '<rect x="14" y="62" width="104" height="56" rx="20" fill="#FFFFFF" stroke="#E7D8C2" stroke-width="3" transform="rotate(-4 66 90)"/>' +
      photo +
      // 被子（呼吸起伏）
      '<g class="bed-blanket-g">' +
        '<path d="M 88 106 Q 130 94 178 100 Q 212 104 238 100 L 238 158 Q 200 164 160 158 Q 120 152 86 158 Z" fill="url(#bedStripe)" stroke="#9ACBE6" stroke-width="3"/>' +
        '<path d="M 92 110 Q 134 99 180 105 Q 212 108 238 105" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.8"/>' +
      '</g>' +
      // 吊瓶架 + 3 瓶药水 + 输液管
      '<line x1="246" y1="20" x2="246" y2="176" stroke="#9AA7B5" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="230" y="174" width="32" height="6" rx="3" fill="#9AA7B5"/>' +
      '<path d="M 246 22 L 160 22" fill="none" stroke="#9AA7B5" stroke-width="4" stroke-linecap="round"/>' +
      bottles +
      '<path d="M ' + dropX + ' 76 Q ' + (dropX - 14) + ' 112 112 104" fill="none" stroke="#9FD0EA" stroke-width="3" stroke-linecap="round"/>' +
      drip +
      marks +
    '</svg>';
  }

  function petSVG(mood) {
    var p = curPet();
    var species = p.species || 'dog';
    var lv = p.level;
    var outfit = p.outfit;
    var img = PET_IMG[species] || PET_IMG.dog;
    var eye = PET_EYES[species] || PET_EYES.dog;
    if (mood === 'sick' && p.illness && p.illness.severe) return bedSVG(p, eye);

    // 等级造型：披风（Lv3+）
    var behind = '';
    if (lv >= 3) behind += '<path d="M 78 132 Q 124 160 168 140 L 194 210 Q 122 236 46 210 Z" fill="#E0453F" opacity="0.82"/>';

    // 房间装饰（已拥有的）
    var deco = '';
    if (state.owned.indexOf('balloon') !== -1) deco += '<text class="deco-float" x="186" y="84" font-size="32">🎈</text>';
    if (state.owned.indexOf('flower') !== -1) deco += '<text x="16" y="220" font-size="28">🌸</text>';
    if (state.owned.indexOf('star') !== -1) deco += '<text class="deco-float" x="12" y="76" font-size="26">⭐</text>';
    if (state.owned.indexOf('rainbow') !== -1) deco += '<text x="180" y="48" font-size="28">🌈</text>';
    // v0.8：节日限定装饰（已获得的进房间）
    var festDeco = [
      ['deco-tree', '🌳'], ['deco-lantern', '🏮'], ['deco-moon', '🌕'], ['deco-dragon', '🐉'],
      ['deco-flag', '🇨🇳'], ['deco-broom', '🧹'], ['deco-flower', '💐'], ['deco-bookmark', '🔖'],
      ['deco-pumpkin', '🎃'], ['deco-fireworks', '🎆'], ['deco-balloon', '🎈'], ['deco-christmas', '🎄'], ['deco-leaf', '🍂']
    ];
    var festPos = [[12, 54], [196, 54], [12, 210], [196, 210], [58, 34], [178, 34]];
    var fp = 0;
    festDeco.forEach(function (d) {
      if (state.owned.indexOf(d[0]) !== -1 && fp < festPos.length) {
        deco += '<text class="deco-float" x="' + festPos[fp][0] + '" y="' + festPos[fp][1] + '" font-size="22">' + d[1] + '</text>';
        fp++;
      }
    });
    // 节日活动期自动挂饰（不永久保存）
    try {
      var fi0 = currentFestivalInfo();
      if (fi0 && fi0.phase === 'on' && fi0.fest.id === 'spring') deco += '<text class="deco-float" x="176" y="96" font-size="26">🧧</text>';
      if (fi0 && fi0.phase === 'on' && fi0.fest.id === 'national') deco += '<text class="deco-float" x="180" y="96" font-size="24">🇨🇳</text>';
    } catch (e0) {}

    // 眼镜（侧脸：左镜片对准可见的眼睛）
    var glasses = '';
    if (outfit === 'glasses') {
      var gw = 86;
      var gx = Math.round(eye.ex - gw * 0.255);
      var gy = Math.round(eye.ey - gw * 0.485);
      glasses = '<image class="outfit-img" href="' + OUTFIT_IMG.glasses + '" x="' + gx + '" y="' + gy + '" width="' + gw + '" height="' + gw + '" preserveAspectRatio="xMidYMid meet"/>';
    }

    // 头部服装：蝴蝶结 / 礼帽 / 皇冠
    var outfitTop = '';
    if (outfit === 'bow') {
      outfitTop = '<image class="outfit-img" href="' + OUTFIT_IMG.bow + '" x="' + Math.round(eye.hx - 31) + '" y="' + Math.round(eye.hy - 26) + '" width="62" height="62" transform="rotate(12 ' + eye.hx + ' ' + (eye.hy + 4) + ')" preserveAspectRatio="xMidYMid meet"/>';
    } else if (outfit === 'hat') {
      outfitTop = '<image class="outfit-img" href="' + OUTFIT_IMG.hat + '" x="' + Math.round(eye.hx - 30) + '" y="' + Math.round(eye.hy - 48) + '" width="60" height="60" preserveAspectRatio="xMidYMid meet"/>';
    } else if (outfit === 'crown') {
      outfitTop = '<image class="outfit-img" href="' + OUTFIT_IMG.crown + '" x="' + Math.round(eye.hx - 33) + '" y="' + Math.round(eye.hy - 44) + '" width="66" height="66" preserveAspectRatio="xMidYMid meet"/>';
    }

    // 围巾（围在脖子上）/ 等级徽章（Lv2+）
    var neck = '';
    if (outfit === 'scarf') {
      neck = '<image class="outfit-img" href="' + OUTFIT_IMG.scarf + '" x="' + Math.round(eye.nx - 30) + '" y="' + Math.round(eye.ny - 24) + '" width="62" height="62" preserveAspectRatio="xMidYMid meet"/>';
    } else if (lv >= 2) {
      neck = '<g class="pet-badge" transform="translate(124 225)">' +
        '<circle r="9" fill="#FFD36B" stroke="#E0A73C" stroke-width="3"/>' +
        '<path d="M 0 -5 L 1.5 -1.6 L 5 -1.3 L 2.4 1 L 3.2 4.6 L 0 2.6 L -3.2 4.6 L -2.4 1 L -5 -1.3 L -1.5 -1.6 Z" fill="#FFF6DA"/>' +
      '</g>';
    }

    // 等级造型：星光（Lv5+）、光环（Lv8+）、心情超好时飘爱心
    var front = '';
    if (lv >= 5) front += '<text class="deco-float" x="196" y="98" font-size="19">✨</text>';
    if (lv >= 8) front += '<ellipse cx="' + eye.hx + '" cy="' + (eye.hy - 16) + '" rx="26" ry="7" fill="none" stroke="#FFD24A" stroke-width="5"/>';
    if (mood === 'excited') front += '<text class="heart-float" x="176" y="112" font-size="22">💕</text>';

    // v0.6 生病：头顶体温计 + 病种小图标，重症再加针筒
    if (mood === 'sick' && p.illness) {
      var illCfg = ILLNESSES[p.illness.type];
      front += '<text class="sick-mark" x="184" y="86" font-size="30">🤒</text>' +
               '<text class="sick-mark" x="6" y="92" font-size="26">' + illCfg.icon + '</text>';
      if (p.illness.severe) front += '<text class="sick-mark" x="172" y="58" font-size="20">💉</text>';
    }

    // v0.6.1 兴奋热度：单侧腮红（跟着可见的眼睛）+ 冒汗珠
    var hs = (mood !== 'sick') ? heatStage(p) : 0;
    var heatBlush = '';
    if (hs >= 1) {
      var op = hs >= 2 ? '0.72' : '0.5';
      heatBlush = '<ellipse class="heat-blush" cx="' + eye.cx + '" cy="' + eye.cy + '" rx="13" ry="8" fill="#FF5A5A" opacity="' + op + '"/>';
    }
    if (hs >= 1) {
      front += '<path class="heat-drop" d="M ' + (eye.ex + 32) + ' ' + (eye.ey - 28) + ' q 6.5 9 0 13 q -6.5 -4 0 -13" fill="#7EC8E3"/>';
      if (hs >= 2) {
        front += '<path class="heat-drop d2" d="M ' + (eye.ex - 22) + ' ' + (eye.ey - 18) + ' q 5.5 8 0 11 q -5.5 -3 0 -11" fill="#7EC8E3"/>' +
                 '<path class="heat-drop d3" d="M ' + (eye.hx + 16) + ' ' + (eye.hy - 22) + ' q 5 7.5 0 10.5 q -5 -3 0 -10.5" fill="#7EC8E3"/>';
      }
    }

    // 难过：眼角泪滴（可见的眼睛下方）
    if (mood === 'sad') {
      var tx = eye.ex + 1, ty = eye.ey + 11;
      front += '<path class="pet-tear" d="M ' + tx + ' ' + ty + ' q 6 8 0 11 q -6 -3 0 -11" fill="#7EC8E3" opacity="0.9"/>';
    }

    return '<svg class="pet-svg species-' + species + ' mood-' + mood + '" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img">' +
      behind +
      '<g class="pet-bob">' +
        '<ellipse class="pet-shadow" cx="120" cy="222" rx="62" ry="9" fill="#E3C9A6" opacity="0.45"/>' +
        '<image class="pet-photo" href="' + img + '" x="16" y="12" width="208" height="208" preserveAspectRatio="xMidYMid meet"/>' +
        heatBlush +
        glasses +
        outfitTop +
        neck +
      '</g>' +
      front + deco +
    '</svg>';
  }

  // 顶栏 / 答题页 / 图鉴的小头像（v0.8：全身素材裁出头部区域，缩小后也看得清脸）
  function miniPetSVG(species) {
    var img = PET_IMG[species] || PET_IMG.dog;
    return '<svg class="mini-dog" viewBox="12 8 124 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<image href="' + img + '" x="0" y="0" width="256" height="256" preserveAspectRatio="xMidYMid meet"/></svg>';
  }

  function awaySVG() {
    return '<svg class="pet-svg away-svg" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img">' +
      '<path d="M 42 128 L 120 62 L 198 128 Z" fill="#D99A57" stroke="#C4853F" stroke-width="5" stroke-linejoin="round"/>' +
      '<rect x="64" y="124" width="112" height="90" rx="12" fill="#F2D7AE"/>' +
      '<path d="M 100 214 L 100 162 Q 100 138 120 138 Q 140 138 140 162 L 140 214 Z" fill="#8A6240"/>' +
      '<circle cx="132" cy="180" r="4" fill="#FFD36B"/>' +
      '<text x="56" y="226" font-size="22">🦴</text>' +
      '<g transform="rotate(-4 120 74)">' +
        '<rect x="54" y="50" width="132" height="48" rx="12" fill="#FFFDF5" stroke="#E5D1AE" stroke-width="2.5"/>' +
        '<text x="120" y="72" text-anchor="middle" font-size="15" font-weight="700" fill="#8A6E54">我去小伙伴家玩啦</text>' +
        '<text x="120" y="91" text-anchor="middle" font-size="13" font-weight="700" fill="#B49B7C">背完一轮单词就回来～</text>' +
      '</g>' +
    '</svg>';
  }

  // ============================================================
  // 首页渲染
  // ============================================================
  var renderedSig = null;
  var renderedMiniSig = null;

  function questProgress() {
    var d = ensureDaily();
    var done = 0, claimable = 0;
    QUESTS.forEach(function (q) {
      var ok = q.get(d) >= q.target;
      if (ok) done++;
      if (ok && !d.claimed[q.id]) claimable++;
    });
    return { done: done, claimable: claimable, total: QUESTS.length };
  }

  function renderHome() {
    tick();
    var pure = state.settings.pureMode;
    var p = curPet();
    var sp = speciesOf(p);
    var species = p.species || 'dog';

    $('pet-name').textContent = p.name || sp.defaultName;
    $('pet-level').textContent = 'Lv.' + p.level + ' ' + titleOf(p.level);
    if (renderedMiniSig !== species) {
      $('mini-pet').innerHTML = miniPetSVG(species);
      renderedMiniSig = species;
    }
    $('bone-count').textContent = state.bones;
    $('streak-days').textContent = state.streak.days || 0;
    $('streak-chip').classList.toggle('zero', !(state.streak.days > 0));
    var petsDot = $('pets-dot');
    if (petsDot) petsDot.hidden = unlockReadyIds().length === 0;

    $('topbar').hidden = pure;
    $('home-inner').hidden = pure;
    $('pure-inner').hidden = !pure;

    if (pure) {
      $('pure-learned').textContent = learnedCount();
      $('pure-rounds').textContent = state.stats.rounds;
      renderedSig = null;
      if ($('festival-banner')) $('festival-banner').hidden = true;
      return;
    }
    // v0.8：节日每日礼物（拜年红包 / 元旦红包 / 儿童节气球）——幂等，按日期只发一次
    maybeFestivalGift(p);

    var m = currentMood();
    var f = Math.round(p.fullness);
    var md = Math.round(p.mood);
    var h = Math.round(p.hydration);
    var en = Math.round(p.energy);
    var cl = Math.round(p.clean);
    var alerts = petAlerts(p);

    $('bubble').textContent = (bubbleSession && Date.now() < bubbleSession.until) ? bubbleSession.text : BUBBLE[m];
    if (p.illness && m === 'sick' && !(bubbleSession && Date.now() < bubbleSession.until)) {
      $('bubble').textContent = p.illness.severe ? ILLNESSES[p.illness.type].severeBubble : ILLNESSES[p.illness.type].bubble;
    }
    // v0.6.1：兴奋热度阶段（脸红 / 冒汗）—— 隐藏数值，只通过表情和气泡表现出来
    var hStage = (!p.illness && m !== 'away') ? heatStage(p) : 0;
    if (hStage && !(bubbleSession && Date.now() < bubbleSession.until)) {
      $('bubble').textContent = HEAT_BUBBLE[hStage === 2 ? 'hot' : 'warm'];
    }
    // v0.7.2：没热也没病时，口渴 / 困了 的气泡优先于普通心情气泡
    if (!hStage && !p.illness && m !== 'away' && alerts.length && !(bubbleSession && Date.now() < bubbleSession.until)) {
      $('bubble').textContent = NEED_BUBBLE[alerts[0]];
    }
    $('fullness-num').textContent = f + ' / 100';
    $('fullness-fill').style.width = f + '%';
    $('fullness-bar').classList.toggle('low', f > 0 && f < 30);
    $('fullness-bar').classList.toggle('away', m === 'away');
    $('mood-num').textContent = md + ' / 100';
    $('mood-fill').style.width = md + '%';
    $('mood-bar').classList.toggle('low', m === 'sad');
    $('mood-bar').classList.toggle('away', m === 'away');
    // v0.7.2：水分 / 精力
    $('hydration-num').textContent = h + ' / 100';
    $('hydration-fill').style.width = h + '%';
    $('hydration-bar').classList.toggle('low', h > 0 && h < CFG.NEED_WARN);
    $('hydration-bar').classList.toggle('away', m === 'away');
    $('energy-num').textContent = en + ' / 100';
    $('energy-fill').style.width = en + '%';
    $('energy-bar').classList.toggle('low', en > 0 && en < CFG.NEED_WARN);
    $('energy-bar').classList.toggle('away', m === 'away');
    // v0.8：清洁条
    if ($('clean-num')) {
      $('clean-num').textContent = cl + ' / 100';
      $('clean-fill').style.width = cl + '%';
      $('clean-bar').classList.toggle('low', cl >= 0 && cl < CFG.CLEAN_WARN);
      $('clean-bar').classList.toggle('away', m === 'away');
    }

    var illSig = p.illness ? (p.illness.type + (p.illness.severe ? 'S' : '') + (p.illness.ward ? 'W' : '')) : '';
    var sig = m + '|' + species + '|' + p.level + '|' + p.outfit + '|' + illSig + '|h' + hStage + '|' + state.owned.join(',');
    if (renderedSig !== sig) {
      $('pet-stage').innerHTML = (m === 'away') ? awaySVG() : petSVG(m);
      renderedSig = sig;
    }
    $('pet-stage').classList.toggle('sick', m === 'sick');
    $('pet-stage').classList.toggle('heat-warm', hStage === 1);
    $('pet-stage').classList.toggle('heat-hot', hStage === 2);
    $('pet-stage').classList.toggle('napping', isNapping());
    $('pet-stage').classList.toggle('bathing', isBathing());
    $('pet-stage').classList.toggle('bed', !!(p.illness && p.illness.severe && m === 'sick'));
    renderSickBanner(p, m);
    renderCareBanner(p, m, hStage, alerts);
    renderFestivalBanner(p, m);
    renderToyBar(m);
    renderPetSwitch();

    // 今日任务条
    var qp = questProgress();
    var qs = $('quest-strip-text');
    if (qp.claimable > 0) {
      qs.textContent = '可领取 ' + qp.claimable + ' 个奖励！';
      qs.className = 'qs-mid claim';
    } else if (qp.done >= qp.total) {
      qs.textContent = '今日任务全部完成 ✓';
      qs.className = 'qs-mid done';
    } else {
      qs.textContent = qp.done + ' / ' + qp.total;
      qs.className = 'qs-mid';
    }

    var feedBtn = $('btn-feed');
    var studyBtn = $('btn-study');
    if (m === 'away') {
      feedBtn.hidden = true;
      studyBtn.textContent = '📖 背单词，把' + sp.noun + '找回来';
    } else if (p.illness) {
      feedBtn.hidden = false;
      feedBtn.disabled = true;
      feedBtn.textContent = '🤒 没胃口';
      studyBtn.textContent = p.illness.ward ? '📖 背单词，给' + sp.noun + '滴完吊瓶' : '📖 背单词，给' + sp.noun + '换特效药';
    } else {
      feedBtn.hidden = false;
      studyBtn.textContent = '📖 开始背单词';
      if (f >= CFG.FEED_BLOCK_FULLNESS) {
        feedBtn.disabled = true;
        feedBtn.textContent = '😋 吃饱啦';
      } else if (f >= CFG.SICK_STUFFED_FULLNESS) {
        feedBtn.disabled = false;
        feedBtn.textContent = '🍖 再喂会吃撑';
      } else if (state.bones < CFG.FEED_COST) {
        feedBtn.disabled = false;
        feedBtn.textContent = '🍖 喂 差' + (CFG.FEED_COST - state.bones) + '🦴';
      } else {
        feedBtn.disabled = false;
        feedBtn.textContent = '🍖 喂 -' + CFG.FEED_COST + '🦴';
      }
    }
    // v0.8：喝水 / 休息 / 洗澡 按钮文字与告急脉冲
    var drinkBtn = $('btn-drink');
    var restBtn = $('btn-rest');
    var bathBtn = $('btn-bath');
    if (drinkBtn) {
      drinkBtn.textContent = (h >= CFG.NEED_MAX && !p.illness) ? '💧 不渴' : '💧 喝水';
      drinkBtn.classList.toggle('care-alert', m !== 'away' && !isNapping() && !isBathing() && (h < CFG.NEED_WARN || hStage >= 1));
    }
    if (restBtn) {
      restBtn.textContent = isNapping() ? '😴 睡觉中…' : '😴 休息';
      restBtn.classList.toggle('care-alert', m !== 'away' && !isNapping() && !isBathing() && (en < CFG.NEED_WARN || hStage >= 1));
    }
    if (bathBtn) {
      bathBtn.textContent = isBathing() ? '🛁 洗澡中…' : '🛁 洗澡';
      bathBtn.disabled = !!p.illness;
      bathBtn.classList.toggle('care-alert', m !== 'away' && !p.illness && !isBathing() && cl < CFG.CLEAN_WARN);
    }
  }

  // v0.8：护理提示条（玩太嗨 / 口渴 / 困了 / 脏了 / 饿了 时出现，快捷按钮直接照顾）
  function renderCareBanner(p, m, hStage, alerts) {
    var banner = $('care-banner');
    if (!banner) return;
    var show = !state.settings.pureMode && m !== 'away' && !p.illness;
    var ico = '', text = '', showDrink = false, showRest = false, showBath = false, showFeed = false;
    var f = Math.round(p.fullness);
    if (show) {
      if (hStage === 2) { ico = '🥵'; text = p.name + '热得冒汗啦！快让它喝口水、歇一会儿'; showDrink = showRest = true; }
      else if (hStage === 1) { ico = '😳'; text = p.name + '玩得脸红啦，喝口水或歇一歇吧'; showDrink = showRest = true; }
      else if (alerts.indexOf('thirst') !== -1) { ico = '💧'; text = p.name + '口渴了，给它喝点水吧'; showDrink = true; }
      else if (alerts.indexOf('tired') !== -1) { ico = '😪'; text = p.name + '困了，让它休息一会儿吧'; showRest = true; }
      else if (alerts.indexOf('dirty') !== -1) { ico = '🧼'; text = p.name + '有点脏了，洗个澡吧'; showBath = true; }
      else if (f < CFG.NEED_WARN && f > 0) { ico = '🍖'; text = p.name + '肚子饿了，喂点东西吧'; showFeed = true; }
    }
    if (!ico) { banner.hidden = true; return; }
    banner.hidden = false;
    $('care-ico').textContent = ico;
    $('care-text').textContent = text;
    $('care-drink').hidden = !showDrink;
    $('care-rest').hidden = !showRest;
    if ($('care-bath')) $('care-bath').hidden = !showBath;
    if ($('care-feed')) $('care-feed').hidden = !showFeed;
  }

  // v0.6：首页生病条（生病时显示；点一下进诊所）
  function renderSickBanner(p, m) {
    var banner = $('sick-banner');
    if (!banner) return;
    var show = !!(p.illness && m !== 'away');
    banner.hidden = !show;
    if (!show) return;
    var ill = ILLNESSES[p.illness.type];
    var need = cureNeed(p);
    var prog = illnessProgress(p);
    $('sick-ico').textContent = p.illness.ward ? '🏥' : (p.illness.severe ? '🤒' : ill.icon);
    $('sick-pet-name').textContent = p.name;
    $('sick-name').textContent = p.illness.ward ? '住院中：' + ill.name : ('生病了：' + ill.name);
    $('sick-sev').hidden = !p.illness.severe;
    if (!$('sick-sev').hidden) $('sick-sev').textContent = p.illness.ward ? '住院' : '重症';
    $('sick-fill').style.width = Math.round(prog / need * 100) + '%';
    $('sick-progress-text').textContent = p.illness.ward ? ('吊瓶疗程 ' + prog + ' / ' + need + ' 词') : ('疗程 ' + prog + ' / ' + need + ' 词');
    var go = $('sick-go');
    if (!p.illness.medTaken && canTakeMedicine(p)) go.textContent = '💊 去拿药';
    else if (p.illness.ward) go.textContent = '🏥 去病房';
    else if (cureNeedsInjection(p) && canInject(p)) go.textContent = '💉 去打针';
    else go.textContent = '🏥 看医生';
  }

  // ---------- 首页宠物切换条（拥有 ≥2 只，或可领养新伙伴时显示） ----------
  var renderedPetSwitchSig = null;

  function renderPetSwitch() {
    var box = $('pet-switch');
    if (!box) return;
    var ready = unlockReadyIds();
    var sig = state.activePet + '|' + state.pets.map(function (x) { return x.id + ':' + x.name + ':' + (x.illness ? (x.illness.severe ? 'S' : 's') : ''); }).join(',') + '|' + ready.join(',');
    if (renderedPetSwitchSig === sig) return;
    renderedPetSwitchSig = sig;
    if (state.pets.length < 2 && !ready.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = '';
    state.pets.forEach(function (pet) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pet-chip' + (pet.id === state.activePet ? ' active' : '');
      b.setAttribute('data-pet', pet.id);
      b.innerHTML = '<span class="pet-chip-ico">' + miniPetSVG(pet.id) + '</span>' + pet.name + (pet.illness ? ' 🤒' : '');
      b.addEventListener('click', function (e) { e.stopPropagation(); switchPet(pet.id); });
      box.appendChild(b);
    });
    if (ready.length) {
      var add = document.createElement('button');
      add.type = 'button';
      add.className = 'pet-chip adopt';
      add.textContent = '＋ 领养新伙伴';
      add.addEventListener('click', function (e) { e.stopPropagation(); openPets(); });
      box.appendChild(add);
    }
  }

  // ---------- 首页玩具条（摸摸 + 已拥有的玩具） ----------
  var renderedToySig = null;

  function renderToyBar(m) {
    var bar = $('toy-bar');
    var sig = m + '|' + state.owned.join(',');
    if (renderedToySig === sig) return;
    renderedToySig = sig;
    bar.innerHTML = '';
    var items = [{ id: 'pet', icon: '🤚', label: '摸摸' }];
    TOY_ITEMS.forEach(function (t) {
      if (state.owned.indexOf(t.id) === -1) return;
      var label = TOY_LABELS[t.id] || t.name;
      items.push({ id: t.id, icon: t.icon, img: t.img, label: label });
    });
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'toy-btn';
      b.setAttribute('data-toy', it.id);
      b.innerHTML = (it.img ? '<img class="toy-ico-img" src="' + it.img + '" alt="">' : '<span class="toy-ico">' + it.icon + '</span>') + it.label;
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (it.id === 'pet') petClick(); else playWithToy(it.id);
      });
      bar.appendChild(b);
    });
    bar.classList.toggle('disabled', m === 'away' || m === 'sick');
  }

  // ============================================================
  // 背单词（v0.2：4 种题型 + 间隔复习）
  // ============================================================
  var round = null;
  var roundSeq = 0;

  function activePool() {
    var pool = WORDS.filter(function (w) {
      return state.grade === 'all' || String(w.g) === String(state.grade);
    });
    return pool.length ? pool : WORDS.slice();
  }

  // 选词：到期的复习词（熟练度低的先）→ 新词 → 随机补
  function pickWords() {
    var pool = activePool();
    var now = Date.now();
    var picked = [], used = {};
    function take(w) {
      if (w && !used[w.en] && picked.length < CFG.WORDS_PER_ROUND) {
        used[w.en] = true;
        picked.push(w);
      }
    }

    var due = pool.filter(function (w) {
      var m = state.wordMeta[w.en];
      return m && m.seen && m.due <= now;
    }).sort(function (a, b) {
      var ma = state.wordMeta[a.en], mb = state.wordMeta[b.en];
      if ((ma.box || 0) !== (mb.box || 0)) return (ma.box || 0) - (mb.box || 0);
      return ma.due - mb.due;
    });
    due.slice(0, CFG.MAX_DUE_IN_ROUND).forEach(take);

    var news = shuffle(pool.filter(function (w) {
      return !state.wordMeta[w.en] || !state.wordMeta[w.en].seen;
    }));
    news.forEach(take);

    shuffle(pool.slice()).forEach(take);
    return picked;
  }

  // ============================================================
  // v0.8 题型扩展（16 种题型）：LESSON_DATA 数据索引与选择
  // ============================================================
  var LESSON = window.LESSON_DATA || {};
  var LESSON_PIC = {};
  (LESSON.picConcrete || []).forEach(function (en) { LESSON_PIC[en] = true; });
  var LESSON_CAT = LESSON.categories || {};
  var LESSON_SENT = LESSON.sentences || {};
  var LESSON_DIALOGUES = LESSON.dialogues || [];
  var RIDDLE_BY_ANS = {};
  (LESSON.riddles || []).forEach(function (r) { if (!RIDDLE_BY_ANS[r.ans]) RIDDLE_BY_ANS[r.ans] = r; });
  var DIALOG_FOCUS = {}, DIALOG_FOCUS4 = {};
  LESSON_DIALOGUES.forEach(function (d, i) {
    (d.focus || []).forEach(function (f) {
      if (!DIALOG_FOCUS[f]) DIALOG_FOCUS[f] = [];
      DIALOG_FOCUS[f].push(i);
      if (d.turns.length === 4) {
        if (!DIALOG_FOCUS4[f]) DIALOG_FOCUS4[f] = [];
        DIALOG_FOCUS4[f].push(i);
      }
    });
  });
  var CAT_WORDS = {};
  WORDS.forEach(function (w) {
    var c = LESSON_CAT[w.en];
    if (!c) return;
    if (!CAT_WORDS[c]) CAT_WORDS[c] = [];
    CAT_WORDS[c].push(w);
  });
  var CAT_NAMES = {
    animal: '动物', food: '食物', drink: '饮品', color: '颜色', number: '数字', body: '身体', family: '家人朋友',
    school: '学校', place: '地点', time: '时间', weather: '天气', clothes: '服装', sport: '运动', job: '职业',
    transport: '交通工具', feeling: '心情', action: '动作', adjective: '形容词', other: '其他'
  };
  var TYPE_NAMES = {
    en2zh: '看英选义', zh2en: '看义选英', listen: '听音选义', spell: '字母拼写', pic2en: '看图选词', en2pic: '看词选图',
    listen2en: '听音选词', fillLetter: '补全字母', pic2spell: '看图拼词', cloze: '句子填词', order: '句子排序',
    dialogPick: '对话补全', dialogOrder: '对话排序', oddOneOut: '找出不同类', match: '词图配对', riddle: '谜语猜词'
  };
  var TYPE_ORDER = ['en2zh', 'zh2en', 'listen', 'spell', 'pic2en', 'en2pic', 'listen2en', 'fillLetter', 'pic2spell', 'cloze', 'order', 'dialogPick', 'dialogOrder', 'oddOneOut', 'match', 'riddle'];
  var HARD_TYPES = { spell: 1, pic2spell: 1, order: 1, dialogOrder: 1, match: 1 };
  var Q_HINTS = {
    en2zh: '选出正确的中文意思', zh2en: '选出正确的英文单词', listen: '听一听，选出它的意思', spell: '点字母，拼出这个单词',
    pic2en: '看图选出正确的单词', en2pic: '看单词，选出对应的图片', listen2en: '听一听，选出你听到的单词', fillLetter: '点字母，把单词补完整',
    pic2spell: '看图片，拼出这个单词', cloze: '选一个词填进句子里', order: '把词块排成一句通顺的话', dialogPick: '想一想，他该怎么回答？',
    dialogOrder: '把对话排成通顺的顺序', oddOneOut: '找出不同类的一个', match: '把单词和图片配成一对', riddle: '读谜语，猜出单词'
  };
  var PIC_SPELL_MIN = 3;

  function hasPicWord(w) { return !!(w && w.pic && LESSON_PIC[w.en]); }
  function canSpellWord(w) { return /^[a-z]+$/.test(w.en) && w.en.length >= 3 && w.en.length <= 12; }
  function canFillWord(w) { return /^[a-z]+$/.test(w.en) && w.en.length >= 4 && w.en.length <= 10; }
  function sentOf(w) {
    var s = LESSON_SENT[w.en];
    if (!s || !s.w || s.w.length < 4 || s.w.length > 8) return null;
    return s;
  }
  function hardCap() { return state.grade === '3' ? 1 : 2; }

  function roundCanType(type) {
    if (!round) return true;
    var n = (round.typeCounts && round.typeCounts[type]) || 0;
    if (n >= 2) return false;
    if (HARD_TYPES[type] && (round.hardCount || 0) >= hardCap()) return false;
    return true;
  }

  function pickTypeV2(word, exclude) {
    var m = state.wordMeta[word.en];
    var isNew = !m || !m.seen;
    var box = m ? (m.box || 0) : 0;
    var pic = hasPicWord(word);
    var basic = !!state.settings.quizBasic;
    var pool = [];
    function add(t) {
      if (pool.indexOf(t) !== -1) return;
      if (exclude && t === exclude) return;
      if (!roundCanType(t)) return;
      pool.push(t);
    }
    if (isNew) {
      // 新词：只出最低门槛（看图选词优先，其次看英选义 / 看义选英 / 听音选词）
      if (pic) add('pic2en');
      add('en2zh'); add('zh2en');
      if (canSpeak()) add('listen2en');
    } else {
      add('en2zh'); add('zh2en');
      if (canSpeak()) { add('listen'); add('listen2en'); }
      if (pic) { add('pic2en'); add('en2pic'); }
      if (!basic && canFillWord(word)) add('fillLetter');
      add('oddOneOut');
      if (box >= 3) {
        if (sentOf(word)) add('cloze');
        if (DIALOG_FOCUS[word.en] && DIALOG_FOCUS[word.en].length) add('dialogPick');
        if (!basic && canSpellWord(word)) add('spell');
        if (!basic && pic && canSpellWord(word)) add('pic2spell');
        if (RIDDLE_BY_ANS[word.en]) add('riddle');
        if (!basic && pic && (CAT_WORDS[LESSON_CAT[word.en]] || []).filter(hasPicWord).length >= 4) add('match');
      }
      if (box >= 5) {
        if (!basic && sentOf(word)) add('order');
        if (!basic && DIALOG_FOCUS4[word.en] && DIALOG_FOCUS4[word.en].length) add('dialogOrder');
      }
    }
    if (!pool.length) {
      var fall = ['en2zh', 'zh2en', 'listen2en', 'pic2en'];
      for (var i = 0; i < fall.length; i++) {
        if (!exclude || fall[i] !== exclude) {
          if (fall[i] === 'pic2en' && !pic) continue;
          if (fall[i] === 'listen2en' && !canSpeak()) continue;
          return fall[i];
        }
      }
      return 'en2zh';
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // 选项生成：preferSameCat 时优先从同话题类抽干扰项（图题专用，避免「图都像」）
  function makeOptions(word, field, preferSameCat) {
    var opts = [word[field]];
    var cat = LESSON_CAT[word.en];
    function fill(list) {
      shuffle(list.slice()).forEach(function (w) {
        if (opts.length < 4 && w[field] !== word[field] && opts.indexOf(w[field]) === -1) opts.push(w[field]);
      });
    }
    var pool = activePool().filter(function (w) { return w[field] !== word[field] && w.en !== word.en; });
    if (preferSameCat && cat) fill(pool.filter(function (w) { return LESSON_CAT[w.en] === cat; }));
    fill(pool);
    if (opts.length < 4) fill(WORDS.filter(function (w) { return w[field] !== word[field]; }));
    return shuffle(opts);
  }

  function pickExtraPicWords(word, n) {
    var cat = LESSON_CAT[word.en];
    var out = [];
    function from(list) {
      shuffle(list.slice()).forEach(function (w) {
        if (out.length >= n) return;
        if (w.en === word.en) return;
        if (!hasPicWord(w)) return;
        if (out.some(function (x) { return x.en === w.en || x.pic === w.pic; })) return;
        if (w.pic === word.pic) return;
        out.push(w);
      });
    }
    from(activePool().filter(function (w) { return LESSON_CAT[w.en] === cat; }));
    from(activePool());
    from(WORDS);
    return out;
  }

  function pickDialogFor(word, needFour) {
    var idxs = (needFour ? DIALOG_FOCUS4 : DIALOG_FOCUS)[word.en];
    if (!idxs || !idxs.length) return null;
    var di = idxs[Math.floor(Math.random() * idxs.length)];
    return { d: LESSON_DIALOGUES[di], idx: di };
  }

  function buildQuestion(word, forcedType) {
    var type = forcedType || pickTypeV2(word);
    var q = { word: word, type: type, tries: 0, sayText: word.en };
    var cat = LESSON_CAT[word.en];
    if (type === 'en2zh' || type === 'listen') {
      q.options = makeOptions(word, 'zh');
      q.answer = q.options.indexOf(word.zh);
    } else if (type === 'zh2en' || type === 'listen2en') {
      q.options = makeOptions(word, 'en');
      q.answer = q.options.indexOf(word.en);
    } else if (type === 'pic2en') {
      q.options = makeOptions(word, 'en', true);
      q.answer = q.options.indexOf(word.en);
    } else if (type === 'en2pic') {
      var extras = pickExtraPicWords(word, 3);
      if (extras.length < 3) { return buildQuestion(word, 'en2zh'); }
      var pw = [word].concat(extras);
      shuffle(pw);
      q.picWords = pw;
      q.answer = pw.map(function (w) { return w.en; }).indexOf(word.en);
    } else if (type === 'spell' || type === 'pic2spell') {
      if (!canSpellWord(word)) return buildQuestion(word, 'en2zh');
      q.letters = shuffle(word.en.split(''));
      if (word.en.length > 1 && q.letters.join('') === word.en) q.letters.push(q.letters.shift());
      q.tiles = q.letters.map(function (ch) { return { ch: ch, used: false }; });
      q.filled = [];
      if (type === 'pic2spell' && !hasPicWord(word)) return buildQuestion(word, 'spell');
    } else if (type === 'fillLetter') {
      if (!canFillWord(word)) return buildQuestion(word, 'en2zh');
      var en = word.en;
      var nBlanks = en.length <= 5 ? 1 : 2;
      var positions = [];
      while (positions.length < nBlanks) {
        var pos = 1 + Math.floor(Math.random() * (en.length - 1));
        if (positions.indexOf(pos) === -1 && !positions.some(function (p) { return Math.abs(p - pos) === 1; })) positions.push(pos);
      }
      positions.sort(function (a, b) { return a - b; });
      q.blankPos = positions;
      q.pattern = en.split('');
      positions.forEach(function (p) { q.pattern[p] = '_'; });
      q.filled = {};
      q.fillPos = 0;
      var letterOpts = positions.map(function (p) { return { ch: en[p], used: false }; });
      var usedChs = letterOpts.map(function (o) { return o.ch; });
      var alphabet = 'abcdefghijklmnopqrstuvwxyz';
      var guard = 0;
      while (letterOpts.length < 4 + (nBlanks - 1) && guard++ < 60) {
        var c = alphabet[Math.floor(Math.random() * 26)];
        if (usedChs.indexOf(c) === -1) { letterOpts.push({ ch: c, used: false }); usedChs.push(c); }
      }
      q.letterOpts = shuffle(letterOpts);
    } else if (type === 'cloze') {
      var sc = sentOf(word);
      if (!sc) return buildQuestion(word, 'en2zh');
      q.sentence = sc;
      q.sayText = sc.en;
      q.options = makeOptions(word, 'en', true);
      q.answer = q.options.indexOf(word.en);
      q.feedbackOk = '✅ ' + sc.en + ' · ' + sc.zh;
      q.feedbackNo = '正确答案：' + sc.en + ' · ' + word.en + ' = ' + word.zh;
    } else if (type === 'order') {
      var so = sentOf(word);
      if (!so) return buildQuestion(word, 'en2zh');
      q.sentence = so;
      q.sayText = so.en;
      q.original = so.w.slice();
      var idxs = q.original.map(function (_, i) { return i; });
      shuffle(idxs);
      if (idxs.join(',') === q.original.map(function (_, i) { return i; }).join(',')) idxs.push(idxs.shift());
      q.chunks = idxs.map(function (i) { return q.original[i]; });
      q.chunkOrder = idxs;
      q.slots = [];
      q.tileUsed = [];
      q.feedbackOk = '✅ ' + so.en + ' · ' + so.zh;
      q.feedbackNo = '正确句序：' + so.en + ' · ' + so.zh;
    } else if (type === 'dialogPick') {
      var dp = pickDialogFor(word, false);
      if (!dp) return buildQuestion(word, 'en2zh');
      var turns = dp.d.turns;
      var target = -1;
      for (var i = 0; i < turns.length; i++) {
        if (turns[i].en.toLowerCase().indexOf(word.en.toLowerCase()) !== -1) target = i;
      }
      if (target <= 0) target = 1;
      if (target >= turns.length) target = turns.length - 1;
      q.dialog = dp.d;
      q.targetTurn = target;
      q.priorTurns = turns.slice(0, target);
      var correctTurn = turns[target];
      q.correctTurn = correctTurn;
      var optTurns = [correctTurn.en];
      var optZh = {};
      optZh[correctTurn.en] = correctTurn.zh;
      var poolTurns = [];
      LESSON_DIALOGUES.forEach(function (d2) {
        if (d2.id === dp.d.id) return;
        d2.turns.forEach(function (t2) {
          if (t2.en !== correctTurn.en && optTurns.indexOf(t2.en) === -1) poolTurns.push({ en: t2.en, zh: t2.zh, same: d2.scene === dp.d.scene });
        });
      });
      shuffle(poolTurns.filter(function (t2) { return t2.same; })).forEach(function (t2) {
        if (optTurns.length < 4) { optTurns.push(t2.en); optZh[t2.en] = t2.zh; }
      });
      shuffle(poolTurns).forEach(function (t2) {
        if (optTurns.length < 4) { optTurns.push(t2.en); optZh[t2.en] = t2.zh; }
      });
      q.options = shuffle(optTurns);
      q.optZh = optZh;
      q.answer = q.options.indexOf(correctTurn.en);
      q.sayText = correctTurn.en;
      q.feedbackOk = '✅ ' + correctTurn.en + ' · ' + correctTurn.zh;
      q.feedbackNo = '正确回答：' + correctTurn.en + ' · ' + correctTurn.zh;
    } else if (type === 'dialogOrder') {
      var dq = pickDialogFor(word, true);
      if (!dq) return buildQuestion(word, 'en2zh');
      q.dialog = dq.d;
      q.original = dq.d.turns.map(function (t) { return t.en; });
      q.whoList = dq.d.turns.map(function (t) { return t.who; });
      q.zhMap = {};
      dq.d.turns.forEach(function (t) { q.zhMap[t.en] = t.zh; });
      var ord = q.original.map(function (_, i) { return i; });
      shuffle(ord);
      if (ord.join(',') === '0,1,2,3') ord.push(ord.shift());
      q.chunks = ord.map(function (i) { return q.original[i]; });
      q.slots = [];
      q.tileUsed = [];
      q.feedbackOk = '✅ 对话顺序排对啦！';
      q.feedbackNo = '正确顺序：' + dq.d.turns.map(function (t) { return t.who + ': ' + t.en; }).join(' → ');
    } else if (type === 'oddOneOut') {
      var hostCat = null;
      var hostList = [];
      Object.keys(CAT_WORDS).forEach(function (c) {
        if (c === cat || c === 'other') return;
        var ws = CAT_WORDS[c].filter(function (w) { return w.en !== word.en && w.zh !== word.zh; });
        if (ws.length >= 3 && (!hostCat || ws.length > hostList.length)) { hostCat = c; hostList = ws; }
      });
      if (!hostCat) return buildQuestion(word, 'en2zh');
      var three = shuffle(hostList.slice()).slice(0, 3);
      var four = three.concat([word]);
      shuffle(four);
      q.options = four.map(function (w) { return w.en; });
      q.answer = q.options.indexOf(word.en);
      q.explain = four.map(function (w) { return w.en; }).join(' / ') + '：' + three.map(function (w) { return w.en; }).join('、') + ' 都是' + (CAT_NAMES[hostCat] || hostCat) + '；' + word.en + '（' + word.zh + '）是' + (CAT_NAMES[cat] || cat) + '。';
      q.feedbackOk = q.explain;
      q.feedbackNo = q.explain;
    } else if (type === 'riddle') {
      var rd = RIDDLE_BY_ANS[word.en];
      if (!rd) return buildQuestion(word, 'en2zh');
      q.riddle = rd;
      q.sayText = rd.en;
      q.options = makeOptions(word, 'en', true);
      q.answer = q.options.indexOf(word.en);
      q.feedbackOk = '✅ 谜底是 ' + word.en + ' = ' + word.zh;
      q.feedbackNo = '谜底是 ' + word.en + '（' + word.zh + '）';
    } else if (type === 'match') {
      var ex = pickExtraPicWords(word, 3);
      if (ex.length < 3) return buildQuestion(word, 'en2zh');
      var mw = [word].concat(ex);
      q.matchWords = shuffle(mw.slice());
      q.matchPics = shuffle(mw.slice());
      q.matchSel = -1;
      q.matchDone = 0;
      q.matchErrors = 0;
      q.feedbackOk = '✅ 全部配对成功！';
      q.feedbackNo = mw.map(function (w) { return w.en + ' = ' + w.zh; }).join('，');
    } else {
      // spell（以及任何未知类型回退）
      if (!canSpellWord(word)) {
        q.type = 'en2zh';
        q.options = makeOptions(word, 'zh');
        q.answer = q.options.indexOf(word.zh);
      } else {
        q.type = 'spell';
        q.letters = shuffle(word.en.split(''));
        if (word.en.length > 1 && q.letters.join('') === word.en) q.letters.push(q.letters.shift());
        q.tiles = q.letters.map(function (ch) { return { ch: ch, used: false }; });
        q.filled = [];
      }
    }
    return q;
  }

  function showScreen(name) {
    $('study').hidden = (name !== 'study');
    $('result').hidden = (name !== 'result');
    if (name === 'study') {
      $('feedback').textContent = '';
      $('feedback').className = 'feedback';
    } else {
      $('fx-layer').innerHTML = '';
      clearStudyBg();
      var buddy = $('study-buddy');
      if (buddy) buddy.classList.remove('cheer', 'oops');
    }
  }

  function noteRoundType(type, delta) {
    if (!round) return;
    if (!round.typeCounts) round.typeCounts = {};
    var n = (round.typeCounts[type] || 0) + delta;
    if (n <= 0) delete round.typeCounts[type]; else round.typeCounts[type] = n;
    if (HARD_TYPES[type]) round.hardCount = Math.max(0, (round.hardCount || 0) + delta);
  }

  function startRound() {
    if (!WORDS.length) { showToast('词库是空的哦～'); return; }
    tick();
    roundSeq++;
    round = {
      seq: roundSeq,
      qs: [],
      idx: 0,
      correct: 0,
      combo: 0,
      maxCombo: 0,
      locked: false,
      typeCounts: {},
      hardCount: 0,
      wasAway: !state.settings.pureMode && currentMood() === 'away'
    };
    var picked = pickWords();
    picked.forEach(function (w) {
      var q = buildQuestion(w);
      round.qs.push(q);
      noteRoundType(q.type, 1);
    });
    // 每轮至少 2 种题型：若全是同一种，把最后一题重建成别的题型
    var used = {};
    round.qs.forEach(function (q) { used[q.type] = true; });
    if (Object.keys(used).length < 2 && round.qs.length >= 2) {
      var last = round.qs[round.qs.length - 1];
      var only = last.type;
      noteRoundType(only, -1);
      var alt = null;
      for (var i = 0; i < 6; i++) {
        var cand = pickTypeV2(last.word, only);
        if (cand !== only) { alt = cand; break; }
      }
      if (!alt) alt = (only === 'pic2en') ? 'en2zh' : (hasPicWord(last.word) ? 'pic2en' : 'zh2en');
      var nq = buildQuestion(last.word, alt);
      round.qs[round.qs.length - 1] = nq;
      noteRoundType(nq.type, 1);
    }
    showScreen('study');
    renderQuestion();
  }

  function renderQuestion() {
    var q = round.qs[round.idx];
    $('study-progress-text').textContent = '第 ' + (round.idx + 1) + ' / ' + round.qs.length + ' 题';
    $('study-progress-fill').style.width = ((round.idx + 1) / round.qs.length * 100) + '%';
    $('float-layer').innerHTML = '';
    $('fx-layer').innerHTML = '';
    clearStudyBg();
    $('feedback').textContent = '';
    $('feedback').className = 'feedback';

    var wd = $('word-display'), sp = $('btn-speak'), hint = $('q-hint'), phEl = $('word-phonetic');
    $('spell-area').hidden = true;
    $('spell-slots').innerHTML = '';
    $('spell-tiles').innerHTML = '';
    $('options').hidden = false;
    $('options').innerHTML = '';
    $('options').className = 'options';
    $('pic-quiz').hidden = true;
    $('pic-quiz').innerHTML = '';
    $('pic-quiz').className = 'pic-quiz';
    $('cloze-box').hidden = true;
    $('cloze-box').innerHTML = '';
    $('chat-box').hidden = true;
    $('chat-box').innerHTML = '';
    $('order-area').hidden = true;
    $('order-slots').innerHTML = '';
    $('order-tiles').innerHTML = '';
    $('order-check').disabled = true;
    $('match-area').hidden = true;
    $('match-words').innerHTML = '';
    $('match-pics').innerHTML = '';
    wd.hidden = false;
    wd.className = 'word-en';
    wd.textContent = '';
    phEl.textContent = '';
    phEl.hidden = true;
    sp.hidden = true;
    sp.textContent = '🔊 听一听';

    // 答题页右上角的小头像跟着当前宠物换
    var buddyBox = $('study-buddy-svg');
    if (buddyBox) {
      var bs = curPet().species || 'dog';
      if (buddyBox.getAttribute('data-sp') !== bs) {
        buddyBox.innerHTML = miniPetSVG(bs);
        buddyBox.setAttribute('data-sp', bs);
      }
    }

    hint.textContent = Q_HINTS[q.type] || '选出正确答案';
    var t = q.type;
    if (t === 'en2zh') {
      wd.textContent = q.word.en;
      sp.hidden = !canSpeak();
      sp.textContent = '🔊 听一听';
      if (q.word.ph) { phEl.textContent = '/' + q.word.ph + '/'; phEl.hidden = false; }
      renderOptions(q);
    } else if (t === 'zh2en') {
      wd.textContent = q.word.zh;
      renderOptions(q);
    } else if (t === 'listen') {
      hint.textContent = Q_HINTS.listen;
      wd.hidden = true;
      sp.hidden = false;
      sp.textContent = '🔊 再听一遍';
      renderOptions(q);
      speak(q.word.en);
    } else if (t === 'listen2en') {
      wd.hidden = true;
      sp.hidden = false;
      sp.textContent = '🔊 再听一遍';
      renderOptions(q);
      speak(q.word.en);
    } else if (t === 'pic2en') {
      wd.hidden = true;
      showPicQuiz(q.word);
      renderOptions(q);
    } else if (t === 'en2pic') {
      wd.textContent = q.word.en;
      sp.hidden = !canSpeak();
      sp.textContent = '🔊 听一听';
      if (q.word.ph) { phEl.textContent = '/' + q.word.ph + '/'; phEl.hidden = false; }
      renderPicOptions(q);
    } else if (t === 'pic2spell') {
      wd.hidden = true;
      showPicQuiz(q.word);
      $('options').hidden = true;
      $('spell-area').hidden = false;
      renderSpell(q);
    } else if (t === 'fillLetter') {
      hint.textContent = '「' + q.word.zh + '」点字母，把单词补完整';
      wd.textContent = q.pattern.join(' ');
      wd.classList.add('letter-word');
      renderLetterOptions(q);
    } else if (t === 'cloze') {
      wd.hidden = true;
      renderCloze(q);
      sp.hidden = !canSpeak();
      sp.textContent = '🔊 读句子';
      renderOptions(q);
    } else if (t === 'order') {
      hint.textContent = '把词块排成一句通顺的话：' + q.sentence.zh;
      wd.hidden = true;
      $('options').hidden = true;
      $('order-area').hidden = false;
      renderOrder(q);
    } else if (t === 'dialogPick') {
      hint.textContent = '👋 ' + q.dialog.scene + ' · 想一想，他该怎么回答？';
      wd.hidden = true;
      renderChatPick(q);
      sp.hidden = true;
      renderDialogOptions(q);
    } else if (t === 'dialogOrder') {
      hint.textContent = '👋 ' + q.dialog.scene + ' · 把对话排成通顺的顺序';
      wd.hidden = true;
      $('options').hidden = true;
      $('order-area').hidden = false;
      renderOrder(q);
    } else if (t === 'oddOneOut') {
      wd.hidden = true;
      renderOptions(q);
    } else if (t === 'match') {
      wd.hidden = true;
      $('options').hidden = true;
      $('match-area').hidden = false;
      renderMatch(q);
    } else if (t === 'riddle') {
      wd.textContent = q.riddle.en;
      wd.classList.add('small');
      phEl.textContent = q.riddle.zh;
      phEl.hidden = false;
      sp.hidden = !canSpeak();
      sp.textContent = '🔊 读谜语';
      renderOptions(q);
    } else {
      // spell
      hint.textContent = Q_HINTS.spell;
      wd.textContent = q.word.zh;
      $('options').hidden = true;
      $('spell-area').hidden = false;
      renderSpell(q);
    }
    playQuestionEnter();
  }

  // 题目 / 选项入场动画
  function playQuestionEnter() {
    ['.word-area', '#options', '#spell-area'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el || el.hidden) return;
      el.classList.remove('q-enter');
      void el.offsetWidth;
      el.classList.add('q-enter');
    });
  }

  function renderOptions(q) {
    var box = $('options');
    q.options.forEach(function (opt, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'option';
      b.textContent = opt;
      b.addEventListener('click', function () { onAnswer(i, b); });
      box.appendChild(b);
    });
  }

  // ---------- v0.8 新题型渲染：图题 / 补字母 / 句子填词 / 排序 / 对话 / 配对 ----------
  function showPicQuiz(word) {
    var box = $('pic-quiz');
    box.innerHTML = '';
    var img = document.createElement('img');
    img.alt = '';
    img.src = word.pic || '';
    img.addEventListener('error', function () { box.hidden = true; });
    box.appendChild(img);
    box.hidden = false;
  }

  function renderPicOptions(q) {
    var box = $('options');
    box.className = 'options pic-opts';
    box.innerHTML = '';
    box.hidden = false;
    q.picWords.forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pic-opt';
      var img = document.createElement('img');
      img.alt = '';
      img.src = w.pic || '';
      b.appendChild(img);
      b.addEventListener('click', function () { onPicAnswer(i, b); });
      box.appendChild(b);
    });
  }

  function onPicAnswer(i, btn) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'en2pic') return;
    round.locked = true;
    var btns = Array.prototype.slice.call(document.querySelectorAll('#options .pic-opt'));
    btns.forEach(function (b) { b.disabled = true; });
    if (btns[q.answer]) btns[q.answer].classList.add('right');
    if (i !== q.answer) {
      btn.classList.add('wrong');
      if (btns[q.answer]) btns[q.answer].classList.add('reveal');
    }
    applyAnswerFeedback(q, i === q.answer, round.seq, btn);
  }

  function renderLetterOptions(q) {
    var box = $('options');
    box.innerHTML = '';
    box.className = 'options letter-opts';
    box.hidden = false;
    q.letterOpts.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'option letter-opt';
      b.textContent = o.ch;
      b.addEventListener('click', function () { onFillLetter(i, b); });
      box.appendChild(b);
    });
  }

  function fillPatternStr(q) {
    return q.pattern.map(function (c, i) { return c === '_' ? (q.filled[i] || '_') : c; }).join(' ');
  }

  function onFillLetter(idx, btn) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'fillLetter') return;
    if (btn.disabled || q.letterOpts[idx].used) return;
    var needPos = q.blankPos[q.fillPos];
    var ch = q.letterOpts[idx].ch;
    if (ch === q.word.en[needPos]) {
      q.letterOpts[idx].used = true;
      btn.classList.add('right');
      btn.disabled = true;
      q.filled[needPos] = ch;
      q.fillPos++;
      $('word-display').textContent = fillPatternStr(q);
      if (q.fillPos >= q.blankPos.length) {
        round.locked = true;
        applyAnswerFeedback(q, true, round.seq, btn);
      }
    } else {
      q.tries++;
      btn.classList.add('wrong');
      btn.disabled = true;
      if (q.tries >= CFG.SPELL_TRIES) {
        round.locked = true;
        applyAnswerFeedback(q, false, round.seq, btn);
      } else {
        SND.wrong();
        $('feedback').textContent = '不对哦，再选一个字母试试～';
        $('feedback').className = 'feedback no';
      }
    }
  }

  function renderCloze(q) {
    var box = $('cloze-box');
    box.innerHTML = '';
    var s = q.sentence;
    var en = s.en;
    var idx = en.toLowerCase().indexOf(q.word.en.toLowerCase());
    var before = idx >= 0 ? en.slice(0, idx) : en;
    var after = idx >= 0 ? en.slice(idx + q.word.en.length) : '';
    var sent = document.createElement('div');
    sent.className = 'cloze-sent';
    sent.appendChild(document.createTextNode(before));
    var blank = document.createElement('span');
    blank.id = 'cloze-blank';
    blank.className = 'cloze-blank';
    blank.textContent = '___';
    q.blankEl = blank;
    sent.appendChild(blank);
    sent.appendChild(document.createTextNode(after));
    var zh = document.createElement('div');
    zh.className = 'cloze-zh';
    zh.textContent = s.zh;
    box.appendChild(sent);
    box.appendChild(zh);
    box.hidden = false;
  }

  // ---------- 排序题（句子排序 / 对话排序共用） ----------
  function orderChunkText(q, raw) {
    if (q.type === 'dialogOrder') {
      var who = '?';
      if (q.dialog && q.dialog.turns) {
        for (var i = 0; i < q.dialog.turns.length; i++) {
          if (q.dialog.turns[i].en === raw) { who = q.dialog.turns[i].who; break; }
        }
      }
      return who + ': ' + raw;
    }
    return raw;
  }

  function renderOrder(q) {
    var slots = $('order-slots');
    var tiles = $('order-tiles');
    slots.innerHTML = '';
    tiles.innerHTML = '';
    q.slots = [];
    q.tileUsed = [];
    for (var i = 0; i < q.chunks.length; i++) {
      (function (pos) {
        var s = document.createElement('button');
        s.type = 'button';
        s.className = 'chunk-slot';
        s.setAttribute('data-pos', String(pos));
        s.addEventListener('click', function () { onChunkSlotClick(pos); });
        slots.appendChild(s);
      })(i);
    }
    q.chunks.forEach(function (raw, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chunk-tile';
      b.textContent = orderChunkText(q, raw);
      if (q.type === 'dialogOrder' && q.zhMap && q.zhMap[raw]) {
        var sm = document.createElement('small');
        sm.textContent = q.zhMap[raw];
        b.appendChild(sm);
      }
      b.addEventListener('click', function () { onChunkTileClick(idx); });
      tiles.appendChild(b);
    });
    $('order-check').disabled = true;
    syncOrder(q);
  }

  function syncOrder(q) {
    var slotEls = Array.prototype.slice.call($('order-slots').children);
    slotEls.forEach(function (el, i) {
      var idx = q.slots[i];
      if (idx === undefined) {
        el.textContent = '';
        el.classList.remove('filled');
      } else {
        el.textContent = orderChunkText(q, q.chunks[idx]);
        el.classList.add('filled');
      }
    });
    var tileEls = Array.prototype.slice.call($('order-tiles').children);
    tileEls.forEach(function (el, i) { el.classList.toggle('used', !!q.tileUsed[i]); });
    $('order-check').disabled = !(q.slots.length === q.chunks.length);
  }

  function onChunkTileClick(idx) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'order' && q.type !== 'dialogOrder') return;
    if (q.tileUsed[idx] || q.slots.length >= q.chunks.length) return;
    q.tileUsed[idx] = true;
    q.slots.push(idx);
    syncOrder(q);
  }

  function onChunkSlotClick(pos) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'order' && q.type !== 'dialogOrder') return;
    if (pos !== q.slots.length - 1) return;
    var idx = q.slots.pop();
    if (idx !== undefined) q.tileUsed[idx] = false;
    syncOrder(q);
  }

  function onChunkCheck() {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'order' && q.type !== 'dialogOrder') return;
    if (q.slots.length !== q.chunks.length) return;
    var built = q.slots.map(function (i) { return q.chunks[i]; }).join('\u0001');
    var want = q.original.join('\u0001');
    if (built === want) {
      round.locked = true;
      applyAnswerFeedback(q, true, round.seq, $('order-area'));
      return;
    }
    q.tries++;
    if (q.tries >= 2) {
      round.locked = true;
      applyAnswerFeedback(q, false, round.seq, $('order-area'));
      return;
    }
    SND.wrong();
    $('feedback').textContent = '再看看顺序哦～还能再试一次';
    $('feedback').className = 'feedback no';
    var area = $('order-area');
    area.classList.remove('shake');
    void area.offsetWidth;
    area.classList.add('shake');
    q.slots = [];
    q.tileUsed = [];
    syncOrder(q);
  }

  function renderChatPick(q) {
    var box = $('chat-box');
    box.innerHTML = '';
    (q.priorTurns || []).forEach(function (t) {
      var row = document.createElement('div');
      row.className = 'chat-row ' + (t.who === 'A' ? 'left' : 'right');
      var av = document.createElement('span');
      av.className = 'chat-avatar';
      av.textContent = t.who;
      var bub = document.createElement('div');
      bub.className = 'chat-bubble';
      var en = document.createElement('span'); en.className = 'chat-en'; en.textContent = t.en;
      var zh = document.createElement('small'); zh.className = 'chat-zh'; zh.textContent = t.zh;
      bub.appendChild(en); bub.appendChild(zh);
      row.appendChild(av); row.appendChild(bub);
      box.appendChild(row);
    });
    var tr = document.createElement('div');
    var tw = q.correctTurn.who;
    tr.className = 'chat-row ' + (tw === 'A' ? 'left' : 'right');
    var av2 = document.createElement('span'); av2.className = 'chat-avatar'; av2.textContent = tw;
    var bub2 = document.createElement('div'); bub2.className = 'chat-bubble waiting';
    bub2.id = 'chat-target';
    bub2.textContent = '? ? ?';
    tr.appendChild(av2); tr.appendChild(bub2);
    box.appendChild(tr);
    box.hidden = false;
  }

  function renderDialogOptions(q) {
    var box = $('options');
    box.innerHTML = '';
    box.className = 'options chat-opts';
    box.hidden = false;
    q.options.forEach(function (opt, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'option chat-opt';
      var en = document.createElement('span'); en.className = 'opt-en'; en.textContent = opt;
      var zh = document.createElement('small'); zh.className = 'opt-zh'; zh.textContent = q.optZh[opt] || '';
      b.appendChild(en); b.appendChild(zh);
      b.addEventListener('click', function () { onAnswer(i, b); });
      box.appendChild(b);
    });
  }

  function renderMatch(q) {
    var wbox = $('match-words');
    var pbox = $('match-pics');
    wbox.innerHTML = '';
    pbox.innerHTML = '';
    q.matchSel = -1;
    q.matchWords.forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'match-word';
      b.textContent = w.en;
      b.addEventListener('click', function () { onMatchWord(i, b); });
      wbox.appendChild(b);
    });
    q.matchPics.forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'match-pic';
      var img = document.createElement('img');
      img.alt = '';
      img.src = w.pic || '';
      b.appendChild(img);
      b.addEventListener('click', function () { onMatchPic(i, b); });
      pbox.appendChild(b);
    });
  }

  function onMatchWord(i, btn) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'match' || btn.disabled) return;
    var btns = Array.prototype.slice.call(document.querySelectorAll('#match-words .match-word'));
    btns.forEach(function (b) { b.classList.remove('sel'); });
    if (q.matchSel === i) { q.matchSel = -1; return; }
    q.matchSel = i;
    btn.classList.add('sel');
  }

  function onMatchPic(j, btn) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'match' || btn.disabled) return;
    if (q.matchSel < 0) {
      $('feedback').textContent = '先点一个单词，再点它的图片～';
      $('feedback').className = 'feedback';
      return;
    }
    var sel = q.matchSel;
    var wordBtn = document.querySelectorAll('#match-words .match-word')[sel];
    if (q.matchWords[sel].en === q.matchPics[j].en) {
      btn.classList.add('done');
      btn.disabled = true;
      if (wordBtn) { wordBtn.classList.remove('sel'); wordBtn.classList.add('done'); wordBtn.disabled = true; }
      q.matchSel = -1;
      q.matchDone++;
      SND.pet();
      if (q.matchDone >= 4) {
        round.locked = true;
        applyAnswerFeedback(q, q.matchErrors === 0, round.seq, $('match-area'));
      }
    } else {
      q.matchErrors++;
      q.matchSel = -1;
      if (wordBtn) wordBtn.classList.remove('sel');
      btn.classList.remove('shake');
      void btn.offsetWidth;
      btn.classList.add('shake');
      SND.wrong();
      $('feedback').textContent = '配错啦，再想一想～';
      $('feedback').className = 'feedback no';
    }
  }

  // 作答后揭晓正确答案（填空 / 对话气泡 / 排序 / 补字母）
  function revealAnswer(q) {
    if (q.type === 'cloze' && q.blankEl) {
      q.blankEl.textContent = q.word.en;
      q.blankEl.classList.add('filled');
    }
    if (q.type === 'dialogPick') {
      var tgt = $('chat-target');
      if (tgt) {
        tgt.classList.remove('waiting');
        tgt.classList.add('right');
        tgt.innerHTML = '';
        var en = document.createElement('span'); en.className = 'chat-en'; en.textContent = q.correctTurn.en;
        var zh = document.createElement('small'); zh.className = 'chat-zh'; zh.textContent = q.correctTurn.zh;
        tgt.appendChild(en); tgt.appendChild(zh);
      }
    }
    if (q.type === 'order' || q.type === 'dialogOrder') {
      var slots = $('order-slots');
      slots.innerHTML = '';
      q.original.forEach(function (raw) {
        var s = document.createElement('span');
        s.className = 'chunk-slot filled right-ans';
        s.textContent = orderChunkText(q, raw);
        slots.appendChild(s);
      });
      $('order-check').disabled = true;
      var tiles = Array.prototype.slice.call($('order-tiles').children);
      tiles.forEach(function (b) { b.disabled = true; });
    }
    if (q.type === 'fillLetter') {
      $('word-display').textContent = q.word.en.split('').join(' ');
      $('word-display').classList.remove('letter-word');
    }
  }

  // ---------- 拼写题 ----------
  function renderSpell(q) {
    var slots = $('spell-slots');
    var tiles = $('spell-tiles');
    q.filled = [];
    q.tiles.forEach(function (t, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile';
      b.textContent = t.ch;
      b.addEventListener('click', function () { onTileClick(idx); });
      tiles.appendChild(b);
    });
    for (var i = 0; i < q.tiles.length; i++) {
      var s = document.createElement('button');
      s.type = 'button';
      s.className = 'slot';
      s.setAttribute('data-pos', String(i));
      s.addEventListener('click', function () { onSlotClick(Number(this.getAttribute('data-pos'))); });
      slots.appendChild(s);
    }
  }

  function onTileClick(idx) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'spell' && q.type !== 'pic2spell') return;
    if (q.tiles[idx].used) return;
    if (q.filled.length >= q.tiles.length) return;
    q.tiles[idx].used = true;
    q.filled.push(idx);
    syncSpell(q);
    if (q.filled.length === q.tiles.length) onSpellComplete(q);
  }

  function onSlotClick(pos) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'spell' && q.type !== 'pic2spell') return;
    if (pos !== q.filled.length - 1) return;   // 只能撤回最后一个
    var idx = q.filled.pop();
    if (idx !== undefined) q.tiles[idx].used = false;
    syncSpell(q);
  }

  function syncSpell(q) {
    var slotEls = Array.prototype.slice.call($('spell-slots').children);
    slotEls.forEach(function (el, i) {
      var idx = q.filled[i];
      el.textContent = (idx === undefined) ? '' : q.tiles[idx].ch;
      el.classList.toggle('filled', idx !== undefined);
    });
    var tileEls = Array.prototype.slice.call($('spell-tiles').children);
    tileEls.forEach(function (el, i) { el.classList.toggle('used', q.tiles[i].used); });
  }

  function onSpellComplete(q) {
    var seq = round.seq;
    var word = q.filled.map(function (i) { return q.tiles[i].ch; }).join('');
    if (word === q.word.en) {
      round.locked = true;
      applyAnswerFeedback(q, true, seq, $('spell-slots'));
      return;
    }
    q.tries++;
    if (q.tries >= CFG.SPELL_TRIES) {
      round.locked = true;
      applyAnswerFeedback(q, false, seq, $('spell-slots'));
      return;
    }
    SND.wrong();
    $('feedback').textContent = '差一点点，再拼一次试试～';
    $('feedback').className = 'feedback no';
    var slotsEl = $('spell-slots');
    slotsEl.classList.remove('shake');
    void slotsEl.offsetWidth;
    slotsEl.classList.add('shake');
    setTimeout(function () {
      if (!round || round.seq !== seq) return;
      q.filled = [];
      q.tiles.forEach(function (t) { t.used = false; });
      syncSpell(q);
    }, 450);
  }

  // ---------- 判题 ----------
  function recordAnswer(q, correct) {
    var w = q.word;
    var m = state.wordMeta[w.en];
    if (!m) m = state.wordMeta[w.en] = { box: 0, due: 0, seen: false, right: 0, wrong: 0 };
    var wasNew = !m.seen;
    m.seen = true;
    var now = Date.now();
    if (correct) {
      m.right = (m.right || 0) + 1;
      m.box = Math.min(5, (m.box || 0) + 1);
      m.due = now + CFG.SR_INTERVALS_DAYS[m.box] * 86400000;
      if (wasNew) {
        ensureDaily().newWords++;
        addHistory('newWords', 1);
      }
      if (q.type === 'spell') state.stats.spellCorrect = (state.stats.spellCorrect || 0) + 1;
      m.lastType = q.type;
    } else {
      m.wrong = (m.wrong || 0) + 1;
      m.box = 0;
      m.due = now;   // 立即到期，下一轮优先复习
      m.lastType = q.type;
    }
    // v0.8：按题型统计 + 句子/对话练习计数
    if (!state.stats.byType) state.stats.byType = {};
    var bt = state.stats.byType[q.type] || (state.stats.byType[q.type] = { n: 0, ok: 0 });
    bt.n = (bt.n || 0) + 1;
    if (correct) bt.ok = (bt.ok || 0) + 1;
    if (correct) {
      if (q.type === 'cloze' || q.type === 'order') state.stats.sentencesDone = (state.stats.sentencesDone || 0) + 1;
      if (q.type === 'dialogPick' || q.type === 'dialogOrder') state.stats.dialoguesDone = (state.stats.dialoguesDone || 0) + 1;
    }
  }

  function floatText(txt, combo) {
    var layer = $('float-layer');
    layer.innerHTML = '';
    var el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = txt;
    layer.appendChild(el);
    if (combo && combo >= 2) {
      var c = document.createElement('div');
      c.className = 'float-combo';
      c.textContent = '连对 ×' + combo + ' 🔥';
      layer.appendChild(c);
    }
  }

  // ---------- v0.3 答题反馈特效：粒子 / 光环 / 小狗头像联动 ----------
  function studyPointOf(el) {
    var study = $('study');
    var sr = study.getBoundingClientRect();
    if (el && el.getBoundingClientRect) {
      var r = el.getBoundingClientRect();
      return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, w: r.width, h: r.height };
    }
    return { x: sr.width / 2, y: sr.height * 0.42, w: 140, h: 60 };
  }

  function burstAt(pt, kind) {
    var layer = $('fx-layer');
    layer.innerHTML = '';
    var ok = (kind === 'ok');
    var emojis = ok ? ['⭐', '✨', '🌟', '💛', '✨', '⭐'] : ['💥', '💧', '💢'];
    var n = ok ? 10 : 6;
    var ring = document.createElement('div');
    ring.className = 'fx-ring ' + kind;
    ring.style.left = pt.x + 'px';
    ring.style.top = pt.y + 'px';
    ring.style.width = Math.max(60, Math.min(pt.w, 300)) + 'px';
    ring.style.height = Math.max(44, pt.h) + 'px';
    layer.appendChild(ring);
    for (var i = 0; i < n; i++) {
      var el = document.createElement('span');
      el.className = 'fx-particle ' + kind;
      el.textContent = emojis[i % emojis.length];
      el.style.left = pt.x + 'px';
      el.style.top = pt.y + 'px';
      var ang = (Math.PI * 2 * i / n) + (Math.random() - 0.5) * 0.6;
      var dist = 46 + Math.random() * 52;
      el.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      el.style.setProperty('--dy', Math.round(Math.sin(ang) * dist - 18) + 'px');
      el.style.setProperty('--rot', Math.round(Math.random() * 220 - 110) + 'deg');
      el.style.setProperty('--dur', (0.65 + Math.random() * 0.3) + 's');
      el.style.fontSize = (ok ? 18 : 16) + Math.random() * 10 + 'px';
      layer.appendChild(el);
    }
    setTimeout(function () { if (layer) layer.innerHTML = ''; }, 1000);
  }

  function buddyReact(ok) {
    var b = $('study-buddy');
    if (!b) return;
    b.classList.remove('cheer', 'oops');
    void b.offsetWidth;
    b.classList.add(ok ? 'cheer' : 'oops');
    setTimeout(function () { b.classList.remove('cheer', 'oops'); }, 650);
  }

  // ---------- v0.5 答对背景图：把当前单词的配图淡入铺在答题页底层 ----------
  function clearStudyBg() {
    var bg = $('study-bg');
    if (!bg) return;
    bg.classList.remove('show');
    bg.removeAttribute('data-kind');
    bg.innerHTML = '';
  }

  function showStudyBg(word) {
    var bg = $('study-bg');
    if (!bg || !word || !word.pic) return;
    var isPhoto = !/\.svg(\?|$)/i.test(word.pic);
    bg.innerHTML = '';
    var img = document.createElement('img');
    img.className = 'study-bg-pic ' + (isPhoto ? 'is-photo' : 'is-emoji');
    img.alt = '';
    img.decoding = 'async';
    img.addEventListener('error', function () {
      bg.classList.remove('show');
      bg.innerHTML = '';
    });
    img.src = word.pic;
    bg.appendChild(img);
    bg.setAttribute('data-kind', isPhoto ? 'photo' : 'emoji');
    bg.classList.remove('show');
    void bg.offsetWidth;
    bg.classList.add('show');
  }

  function applyAnswerFeedback(q, correct, seq, srcEl) {
    // v0.8：节日词小测 / 龙舟冲刺轮不占每日任务与 SRS 统计，走独立反馈流程
    if (round.festId || round.isSprint) { applyFestRoundFeedback(q, correct, seq, srcEl); return; }
    var daily = ensureDaily();
    daily.total++;
    revealAnswer(q);
    if (correct) {
      round.combo = (round.combo || 0) + 1;
      if (round.combo > (round.maxCombo || 0)) round.maxCombo = round.combo;
      round.correct++;
      daily.correct++;
      state.stats.totalCorrect++;
      recordAnswer(q, true);
      var cureGain = addCureProgress(1);
      festivalOnCorrect(q);
      SND.correct(round.combo);
      burstAt(studyPointOf(srcEl), 'ok');
      buddyReact(true);
      if (['pic2en', 'en2pic', 'pic2spell', 'match'].indexOf(q.type) === -1) showStudyBg(q.word);
      var combo = round.combo;
      if (q.feedbackOk) {
        $('feedback').textContent = '✅ ' + q.feedbackOk.replace(/^✅\s*/, '') + ' · +' + CFG.BONES_PER_CORRECT + ' 🦴' + (cureGain ? ' · 💊+1' : '');
      } else {
        $('feedback').textContent = (combo >= 2 ? '太棒了！连对 ×' + combo + ' 🔥 ' : '太棒了！') + '+' + CFG.BONES_PER_CORRECT + ' 🦴' + (cureGain ? ' · 💊+1' : '');
      }
      $('feedback').className = 'feedback ok';
      floatText('+' + CFG.BONES_PER_CORRECT + ' 🦴', combo);
    } else {
      round.combo = 0;
      recordAnswer(q, false);
      SND.wrong();
      burstAt(studyPointOf(srcEl), 'no');
      buddyReact(false);
      $('feedback').textContent = q.feedbackNo || ('没关系，记住它！ ' + q.word.en + (q.word.ph ? ' /' + q.word.ph + '/' : '') + ' = ' + q.word.zh);
      $('feedback').className = 'feedback no';
    }
    saveState();
    var sentenceType = (q.type === 'cloze' || q.type === 'order' || q.type === 'dialogPick' || q.type === 'dialogOrder');
    var holdMs = correct ? (sentenceType ? CFG.HOLD_SENTENCE_MS : (['pic2en', 'en2pic', 'pic2spell', 'match'].indexOf(q.type) === -1 && q.word.pic ? CFG.HOLD_CORRECT_PIC_MS : CFG.HOLD_CORRECT_MS)) : CFG.HOLD_WRONG_MS;
    setTimeout(function () {
      if (!round || round.seq !== seq) return;
      round.idx++;
      round.locked = false;
      if (round.idx >= round.qs.length) finishRound();
      else renderQuestion();
    }, holdMs);
  }

  function onAnswer(i, btn) {
    if (!round || round.locked) return;
    round.locked = true;
    var q = round.qs[round.idx];
    var correct = (i === q.answer);
    var btns = Array.prototype.slice.call(document.querySelectorAll('#options .option'));
    btns.forEach(function (b) { b.disabled = true; });
    btns[q.answer].classList.add('right');
    if (!correct) {
      btn.classList.add('wrong');
      btns[q.answer].classList.add('reveal');
    }
    applyAnswerFeedback(q, correct, round.seq, btn);
  }

  // ---------- 结算 ----------
  var confettiTimer = null;
  function confetti() {
    var box = $('confetti');
    box.innerHTML = '';
    var colors = ['#FFB24A', '#FF7B6B', '#6FD3A8', '#7EC8E3', '#FFD36B', '#C58BF2'];
    for (var i = 0; i < 28; i++) {
      var p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.5) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 1.2) + 's';
      box.appendChild(p);
    }
    clearTimeout(confettiTimer);
    confettiTimer = setTimeout(function () { box.innerHTML = ''; }, 3400);
  }

  function finishRound() {
    if (round.festId) { finishFestWordRound(); return; }
    if (round.isSprint) { finishSprintRound(); return; }
    var total = round.qs.length;
    var correct = round.correct;
    var perfect = (correct === total);

    var bones = correct * CFG.BONES_PER_CORRECT + (perfect ? CFG.PERFECT_BONUS_BONES : 0);
    var xp = correct * CFG.XP_PER_CORRECT + (perfect ? CFG.PERFECT_BONUS_XP : 0);
    var pet = curPet();
    // v0.8：儿童节等节日轮次奖励（双倍骨头等）
    var festBonus = festivalRoundBonus(bones);
    var festBonusMsg = festBonus > 0 ? ('🎈 儿童节双倍骨头 +' + festBonus + ' 🦴') : '';
    bones += festBonus;

    state.bones += bones;
    pet.xp += xp;
    state.stats.rounds++;
    if (perfect) state.stats.perfects++;
    var d = ensureDaily();
    d.rounds++;
    d.bonesEarned += bones;
    if (perfect) d.perfects++;
    addHistory('rounds', 1);
    addHistory('correct', correct);
    addHistory('total', total);

    var levelsUp = 0;
    while (pet.xp >= xpNeeded(pet.level)) {
      pet.xp -= xpNeeded(pet.level);
      pet.level++;
      levelsUp++;
    }

    var recalled = false;
    if (round.wasAway && correct >= CFG.RECALL_CORRECT) {
      pet.fullness = CFG.RECALL_FULLNESS;
      recalled = true;
    }

    var streakToasts = updateStreak();
    tick();
    checkAchievements();
    // 新宠物解锁提示（只提醒一次）
    var readyPets = unlockReadyIds();
    var freshReady = readyPets.filter(function (id) { return !state.notifiedUnlock[id]; });
    if (freshReady.length) {
      freshReady.forEach(function (id) { state.notifiedUnlock[id] = true; });
      setTimeout(function () {
        showToast('🎉 可以领养' + SPECIES[freshReady[0]].name + '啦！点「宠物」带它回家～');
      }, 2300);
    }
    saveState();

    $('result-stars').textContent = new Array(correct + 1).join('⭐') + new Array(total - correct + 1).join('☆');
    $('result-stars').style.fontSize = '';
    document.querySelector('.result-title').textContent = '一轮完成！';
    $('result-score').textContent = '答对 ' + correct + ' / ' + total + ' 题';
    $('result-bones').textContent = '+' + bones;
    $('result-xp').textContent = '+' + xp;
    var recEl = $('result-recalled');
    recEl.textContent = speciesOf(pet).icon + ' ' + pet.name + '回来啦！' + (pet.illness ? '（饿晕生病了，快去诊所拿特效药）' : '');
    recEl.hidden = !recalled;
    var ratio = total ? correct / total : 0;
    var rEmoji = perfect ? '🎉' : (ratio >= 0.8 ? '😄' : (ratio >= 0.6 ? '🙂' : '🤗'));
    var rEmojiEl = document.querySelector('.result-emoji');
    if (rEmojiEl) rEmojiEl.textContent = rEmoji;
    $('result-extra').textContent = levelsUp
      ? '升级啦！' + pet.name + '现在是 Lv.' + pet.level + ' ' + titleOf(pet.level)
      : (perfect ? '全对！你真厉害！' : '');
    $('result-extra').classList.toggle('levelup', levelsUp > 0);

    var qp = questProgress();
    var hintParts = [];
    if (round.maxCombo >= 3) hintParts.push('🔥 最高连对 ×' + round.maxCombo);
    if (pet.illness && !state.settings.pureMode) {
      var illCfg = ILLNESSES[pet.illness.type];
      var needW = cureNeed(pet), progW = illnessProgress(pet);
      hintParts.push('🏥 ' + illCfg.name + '疗程 ' + progW + ' / ' + needW + ' 词');
      if (canTakeMedicine(pet)) hintParts.push('💊 去诊所拿特效药吧！');
      else if (cureNeedsInjection(pet) && canInject(pet)) hintParts.push('💉 可以去诊所打针啦！');
    }
    if (readyPets.length > 0) hintParts.push('🐾 可以领养新伙伴啦！');
    if (qp.claimable > 0) hintParts.push('📋 今日任务有 ' + qp.claimable + ' 个奖励可以领～');
    if (festBonusMsg) hintParts.push(festBonusMsg);
    if (round.festTip) hintParts.push(round.festTip);
    $('result-hint').textContent = hintParts.join('  ');

    showScreen('result');
    if (perfect || levelsUp) {
      SND.win();
      if (perfect) confetti();
    }
    if (streakToasts.length) showToast(streakToasts[0]);
  }

  function closeStudy() {
    roundSeq++;
    round = null;
    showScreen('');
    renderHome();
  }

  // ============================================================
  // 喂食 / 互动
  // ============================================================
  function feed() {
    tick();
    if (state.settings.pureMode) return;
    var p = curPet();
    var sp = speciesOf(p);

    var m = currentMood();
    if (m === 'away') {
      showToast(sp.noun + '去小伙伴家玩了，先背一轮单词吧～');
      return;
    }
    if (p.illness) {
      showToast(sp.noun + '生病了没胃口，先去诊所治好病再喂吧～');
      return;
    }
    if (Math.round(p.fullness) >= CFG.FEED_BLOCK_FULLNESS) {
      showToast('吃得圆滚滚的啦～');
      return;
    }
    if (state.bones < CFG.FEED_COST) {
      showToast('骨头不够啦，去背单词赚吧～');
      setTimeout(function () { if (!round) startRound(); }, 800);
      return;
    }

    // v0.6：肚子还撑（≥90）还硬喂 → 吃太多，积食病
    var stuffed = Math.round(p.fullness) >= CFG.SICK_STUFFED_FULLNESS;

    state.bones -= CFG.FEED_COST;
    p.fullness = Math.min(CFG.FULLNESS_MAX, p.fullness + CFG.FEED_GAIN);
    p.mood = clampMood(p.mood + CFG.FEED_MOOD_GAIN);
    ensureDaily().feeds++;
    state.stats.feeds++;
    addHistory('feeds', 1);
    saveState();
    checkAchievements();
    if (stuffed) {
      triggerSickness(p, 'stuffed');
    } else {
      SND.feed();
      showToast(p.species === 'cat' ? '喵呜喵呜～真好吃！' : (p.species === 'rabbit' ? '咔嚓咔嚓～真好吃！' : '啊呜啊呜～真好吃！'));
      heartsAround(5, ['💖', '🦴', '✨']);
      floatStageText('+' + CFG.FEED_MOOD_GAIN + ' 💖', 'heart');
    }

    var stage = $('pet-stage');
    stage.classList.remove('eating');
    void stage.offsetWidth;
    stage.classList.add('eating');
    setTimeout(function () { stage.classList.remove('eating'); }, 950);

    renderHome();
  }

  // ============================================================
  // v0.6 生病治疗 / 宠物诊所
  // ============================================================
  function cureNeed(pet) {
    if (!pet || !pet.illness) return CFG.CURE_WORDS_MEDICINE;
    if (pet.illness.ward) return CFG.CURE_WORDS_DRIP;
    return pet.illness.severe ? CFG.CURE_WORDS_INJECTION : CFG.CURE_WORDS_MEDICINE;
  }
  function illnessProgress(pet) {
    return (pet && pet.illness) ? Math.min(pet.illness.progress || 0, cureNeed(pet)) : 0;
  }
  function cureNeedsInjection(pet) {
    return !!(pet && pet.illness && pet.illness.severe && !pet.illness.ward);
  }
  function canTakeMedicine(pet) {
    return !!(pet && pet.illness && !pet.illness.medTaken && (pet.illness.progress || 0) >= CFG.CURE_WORDS_MEDICINE);
  }
  function canInject(pet) {
    return !!(pet && pet.illness && pet.illness.severe && !pet.illness.ward && pet.illness.medTaken && !pet.illness.injected &&
      (pet.illness.progress || 0) >= CFG.CURE_WORDS_INJECTION);
  }
  function canDischarge(pet) {
    return !!(pet && pet.illness && pet.illness.ward && pet.illness.medTaken &&
      (pet.illness.progress || 0) >= CFG.CURE_WORDS_DRIP);
  }

  // 答对 1 个单词，当前陪伴的生病的宠物疗程 +1（纯背词模式不推进）
  function addCureProgress(n) {
    var p = curPet();
    if (state.settings.pureMode || !p.illness) return false;
    var before = p.illness.progress || 0;
    p.illness.progress = Math.min(cureNeed(p), before + (n || 1));
    return p.illness.progress > before;
  }

  // v0.8：照料型病（渴晕/累倒）的照料自愈：轻症时喝水/休息也能涨疗程，满 20 自动痊愈
  function addCareCure(p, n) {
    if (!p || !p.illness || p.illness.severe || p.illness.ward) return false;
    var t = p.illness.type;
    if (t !== 'thirsty' && t !== 'tired') return false;
    var before = p.illness.progress || 0;
    p.illness.progress = Math.min(CFG.CURE_WORDS_MEDICINE, before + (n || 0));
    return p.illness.progress > before;
  }

  function curePet(p, how) {
    var ill = p.illness ? ILLNESSES[p.illness.type] : null;
    var wasWard = !!(p.illness && p.illness.ward);
    p.illness = null;
    var moodGain = (how === 'drip') ? CFG.WARD_CURE_MOOD_GAIN : CFG.CURE_MOOD_GAIN;
    p.mood = clampMood(p.mood + moodGain);
    state.stats.cured = (state.stats.cured || 0) + 1;
    if (how === 'drip') {
      state.stats.wardCured = (state.stats.wardCured || 0) + 1;
      state.bones += CFG.WARD_CURE_BONES;
    }
    renderedSig = null;
    bubbleSession = null;
    saveState();
    checkAchievements();
    SND.win();
    var tail = how === 'inject' ? '打完针精神好多了～'
      : (how === 'water' ? '多喝水就好起来啦～'
      : (how === 'rest' ? '好好休息，精神恢复啦～'
      : (how === 'drip' ? '🩹 拔针出院啦！精神好多了～' : '吃了特效药好多了～')));
    if (how === 'drip') {
      showToast('🎉 ' + p.name + '出院啦！' + (ill ? '告别' + ill.name + '，' : '') + '奖励 +' + CFG.WARD_CURE_BONES + ' 🦴');
    } else {
      showToast('🎉 ' + p.name + '痊愈啦！' + (ill ? '告别' + ill.name + '，' : '') + tail);
    }
    heartsAround(wasWard ? 10 : 8, ['💖', '✨', '🍀', '🎉']);
    if (!$('doctor').hidden) renderDoctor();
    renderHome();
  }

  function doctorTakeMedicine() {
    var p = curPet();
    if (!p.illness || !canTakeMedicine(p)) return;
    p.illness.medTaken = true;
    if (!p.illness.severe) {
      curePet(p, 'medicine');
      return;
    }
    saveState();
    SND.feed();
    if (p.illness.ward) showToast('💊 吃了特效药好多了！不过还在住院，要打完 ' + CFG.CURE_WORDS_DRIP + ' 词吊瓶才能出院 🩹');
    else showToast('💊 吃了特效药好多了！不过病得重，还要打一针才行 💉');
    renderDoctor();
    renderHome();
  }

  function doctorInject() {
    var p = curPet();
    if (!p.illness || !canInject(p)) return;
    p.illness.injected = true;
    SND.inject();
    curePet(p, 'inject');
  }

  function doctorDischarge() {
    var p = curPet();
    if (!p.illness || !canDischarge(p)) return;
    p.illness.injected = true;
    SND.inject();
    curePet(p, 'drip');
  }

  function openDoctor() {
    renderDoctor();
    $('doctor').hidden = false;
  }

  function renderDoctor() {
    var box = $('doctor-body');
    if (!box) return;
    var p = curPet();
    var sp = speciesOf(p);
    box.innerHTML = '';

    // 病人卡
    var head = document.createElement('div');
    head.className = 'doc-patient';
    var av = document.createElement('div');
    av.className = 'doc-avatar';
    av.innerHTML = miniPetSVG(p.species || 'dog');
    var info = document.createElement('div');
    info.className = 'doc-patient-info';
    var nm = document.createElement('div');
    nm.className = 'doc-patient-name';
    nm.textContent = p.name + ' ';
    var sm = document.createElement('small');
    sm.textContent = sp.name + ' · Lv.' + p.level;
    nm.appendChild(sm);
    var sub = document.createElement('div');
    sub.className = 'doc-patient-sub';
    var illKey = p.illness && p.illness.type;
    var lightCareHint = (illKey === 'thirsty') ? '轻症：多喝水就能好，也可以背单词拿特效药' : (illKey === 'tired' ? '轻症：多休息一会儿就能好，也可以背单词拿特效药' : '🤒 轻症：背单词拿到特效药就能治好');
    sub.textContent = p.illness
      ? (p.illness.ward ? '🏥 住院：躺病床打吊瓶，背 ' + CFG.CURE_WORDS_DRIP + ' 个单词才能出院' : (p.illness.severe ? '🤒 重症：先吃特效药，再打一针才会好' : lightCareHint))
      : '😄 现在很健康，不用看医生';
    info.appendChild(nm); info.appendChild(sub);
    head.appendChild(av); head.appendChild(info);
    box.appendChild(head);

    if (!p.illness) {
      var okCard = document.createElement('div');
      okCard.className = 'doc-card';
      okCard.innerHTML = '<div class="doc-ill-head"><span class="doc-ill-icon">😄</span><div><div class="doc-ill-name">健健康康</div>' +
        '<div class="doc-ill-cause">记得按时喂它、多陪它玩，别吃撑也别饿着哦</div></div></div>' +
        '<div class="doc-ill-tip">💡 六种病：吃太多→积食；太饿→饿晕；太渴→渴晕；太累→累倒；太兴奋→嗨过头；太难过→闷闷病。轻症可以背单词换特效药，渴晕/累倒轻症还能多喝水/多休息自愈；拖 24 小时变重症要打针，拖 48 小时要住院打吊瓶（40 词）。</div>';
      box.appendChild(okCard);
      return;
    }

    var ill = ILLNESSES[p.illness.type];
    var need = cureNeed(p);
    var prog = illnessProgress(p);

    // 病情卡
    var card = document.createElement('div');
    card.className = 'doc-card';
    var head2 = document.createElement('div');
    head2.className = 'doc-ill-head';
    var ico = document.createElement('span');
    ico.className = 'doc-ill-icon'; ico.textContent = ill.icon;
    var txt = document.createElement('div');
    var name = document.createElement('div');
    name.className = 'doc-ill-name';
    name.textContent = ill.name + ' ';
    var sev = document.createElement('span');
    sev.className = 'doc-sev' + (p.illness.severe ? ' severe' : '');
    sev.textContent = p.illness.ward ? '住院' : (p.illness.severe ? '重症' : '轻症');
    name.appendChild(sev);
    var cause = document.createElement('div');
    cause.className = 'doc-ill-cause';
    cause.textContent = '因为' + ill.cause;
    txt.appendChild(name); txt.appendChild(cause);
    head2.appendChild(ico); head2.appendChild(txt);
    var tip = document.createElement('div');
    tip.className = 'doc-ill-tip';
    tip.textContent = '💡 ' + ill.tip;
    card.appendChild(head2); card.appendChild(tip);
    box.appendChild(card);

    // 疗程进度
    var pc = document.createElement('div');
    pc.className = 'doc-card';
    var pt = document.createElement('div');
    pt.className = 'doc-prog-title';
    var ptL = document.createElement('span'); ptL.textContent = '🏥 疗程进度';
    var ptR = document.createElement('span'); ptR.textContent = prog + ' / ' + need + ' 词';
    pt.appendChild(ptL); pt.appendChild(ptR);
    var bar = document.createElement('div'); bar.className = 'doc-prog-bar';
    var fill = document.createElement('i'); fill.style.width = Math.round(prog / need * 100) + '%';
    bar.appendChild(fill);
    var pn = document.createElement('div');
    pn.className = 'doc-prog-note';
    pn.textContent = '带在身边时，每答对 1 个单词疗程 +1（一轮全对 +5）。';
    pc.appendChild(pt); pc.appendChild(bar); pc.appendChild(pn);
    box.appendChild(pc);

    // 两步治疗：特效药 / 打针
    var steps = document.createElement('div');
    steps.className = 'doc-steps';
    function addStep(icon, nameTxt, reqTxt, stateTxt, cls) {
      var st = document.createElement('div');
      st.className = 'doc-step' + (cls ? ' ' + cls : '');
      var ic = document.createElement('span'); ic.className = 'doc-step-ico'; ic.textContent = icon;
      var inf = document.createElement('div'); inf.className = 'doc-step-info';
      var nm2 = document.createElement('div'); nm2.className = 'doc-step-name'; nm2.textContent = nameTxt;
      var rq = document.createElement('div'); rq.className = 'doc-step-req'; rq.textContent = reqTxt;
      inf.appendChild(nm2); inf.appendChild(rq);
      var sta = document.createElement('span'); sta.className = 'doc-step-state'; sta.textContent = stateTxt;
      st.appendChild(ic); st.appendChild(inf); st.appendChild(sta);
      return st;
    }
    var medState, medCls;
    if (p.illness.medTaken) { medState = '已服用 ✓'; medCls = 'done'; }
    else if (prog >= CFG.CURE_WORDS_MEDICINE) { medState = '可以领取！'; medCls = 'ready'; }
    else { medState = '还差 ' + (CFG.CURE_WORDS_MEDICINE - prog) + ' 词'; medCls = ''; }
    steps.appendChild(addStep('💊', '特效药', '答对 ' + CFG.CURE_WORDS_MEDICINE + ' 个单词，医生就给特效药', medState, medCls));
    var injReq, injState, injCls;
    if (!p.illness.severe) {
      injReq = (p.illness.type === 'thirsty' || p.illness.type === 'tired')
        ? '轻症照料自愈：' + (p.illness.type === 'thirsty' ? '每次喝水疗程 +5（4 次就好）' : '每次休息疗程 +10（2 次就好）') + '；也可以背 20 词拿特效药'
        : '轻症不用打针；拖过 ' + CFG.SICK_SEVERE_HOURS + ' 小时没好才会变重症';
      injState = '不需要'; injCls = 'off';
    } else if (p.illness.ward) {
      injReq = '🏥 住院打吊瓶：' + CFG.CURE_DRIP_BOTTLES + ' 瓶药水，累计答对 ' + CFG.CURE_WORDS_DRIP + ' 个单词就能拔针出院';
      if (p.illness.injected) { injState = '已出院 ✓'; injCls = 'done'; }
      else if (!p.illness.medTaken) { injState = '先吃特效药'; injCls = ''; }
      else if (prog >= CFG.CURE_WORDS_DRIP) { injState = '可以拔针出院！'; injCls = 'ready'; }
      else { injState = '还差 ' + (CFG.CURE_WORDS_DRIP - prog) + ' 词'; injCls = ''; }
    } else {
      injReq = '病得厉害要打针：答对 ' + CFG.CURE_WORDS_INJECTION + ' 个单词';
      if (p.illness.injected) { injState = '已打针 ✓'; injCls = 'done'; }
      else if (!p.illness.medTaken) { injState = '先吃特效药'; injCls = ''; }
      else if (prog >= CFG.CURE_WORDS_INJECTION) { injState = '可以打针！'; injCls = 'ready'; }
      else { injState = '还差 ' + (CFG.CURE_WORDS_INJECTION - prog) + ' 词'; injCls = ''; }
    }
    steps.appendChild(addStep(p.illness.ward ? '🩹' : '💉', p.illness.ward ? '打吊瓶' : '打一针', injReq, injState, injCls));
    box.appendChild(steps);

    // 操作按钮
    var acts = document.createElement('div');
    acts.className = 'doc-actions';
    if (!p.illness.medTaken) {
      var b1 = document.createElement('button');
      b1.type = 'button';
      b1.className = 'btn btn-primary btn-block';
      if (prog >= CFG.CURE_WORDS_MEDICINE) {
        b1.textContent = '💊 领取特效药，喂它吃下';
        b1.addEventListener('click', doctorTakeMedicine);
      } else {
        b1.disabled = true;
        b1.textContent = '💊 还要背对 ' + (CFG.CURE_WORDS_MEDICINE - prog) + ' 个单词才能拿药';
      }
      acts.appendChild(b1);
      if (p.illness.severe) {
        var n1 = document.createElement('div');
        n1.className = 'doc-note';
        n1.textContent = p.illness.ward ? '住院中：吃完特效药还要打完 ' + CFG.CURE_WORDS_DRIP + ' 词吊瓶才能出院哦' : '病得厉害：吃完特效药还要再打一针，才完全好哦';
        acts.appendChild(n1);
      }
    } else if (p.illness.ward && !p.illness.injected) {
      var bW = document.createElement('button');
      bW.type = 'button';
      bW.className = 'btn btn-secondary btn-block';
      if (prog >= CFG.CURE_WORDS_DRIP) {
        bW.textContent = '🩹 拔针出院（+' + CFG.WARD_CURE_MOOD_GAIN + ' 心情 · +' + CFG.WARD_CURE_BONES + ' 🦴）';
        bW.addEventListener('click', doctorDischarge);
      } else {
        bW.disabled = true;
        bW.textContent = '🩹 还要背对 ' + (CFG.CURE_WORDS_DRIP - prog) + ' 个单词才能拔针出院';
      }
      acts.appendChild(bW);
      var nW = document.createElement('div');
      nW.className = 'doc-note';
      nW.textContent = '吊瓶还剩 ' + Math.max(0, CFG.CURE_WORDS_DRIP - prog) + ' 词，每天背一轮就会慢慢好起来～';
      acts.appendChild(nW);
    } else if (p.illness.severe && !p.illness.injected) {
      var b2 = document.createElement('button');
      b2.type = 'button';
      b2.className = 'btn btn-secondary btn-block';
      if (prog >= CFG.CURE_WORDS_INJECTION) {
        b2.textContent = '💉 让医生打一针';
        b2.addEventListener('click', doctorInject);
      } else {
        b2.disabled = true;
        b2.textContent = '💉 还要背对 ' + (CFG.CURE_WORDS_INJECTION - prog) + ' 个单词才能打针';
      }
      acts.appendChild(b2);
      var n2 = document.createElement('div');
      n2.className = 'doc-note';
      n2.textContent = '打完针就会痊愈啦，再坚持一下！';
      acts.appendChild(n2);
    }
    box.appendChild(acts);
  }

  // ---------- v0.3 小狗互动：摸摸 / 玩玩具 / 舞台特效 ----------
  var lastPetAt = 0;
  var lastPlayAt = 0;
  // v0.7.2 照护：喝水 / 休息 冷却与小睡计时
  var lastDrinkAt = 0;
  var lastRestAt = 0;
  var lastBathAt = 0;
  var napUntil = 0;
  var bathUntil = 0;
  var bubbleSession = null;

  function clampMood(v) { return Math.max(0, Math.min(CFG.MOOD_MAX, v)); }

  function floatStageText(txt, cls) {
    var fx = $('stage-fx');
    var el = document.createElement('div');
    el.className = 'stage-float ' + (cls || '');
    el.textContent = txt;
    fx.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1100);
  }

  function heartsAround(n, emojis) {
    var fx = $('stage-fx');
    var emo = emojis || ['💖', '💕', '💗', '❤️', '✨'];
    for (var i = 0; i < n; i++) {
      var el = document.createElement('span');
      el.className = 'stage-particle';
      el.textContent = emo[i % emo.length];
      el.style.left = (50 + (Math.random() * 44 - 22)) + '%';
      el.style.top = (48 + Math.random() * 16) + '%';
      el.style.setProperty('--dx', Math.round(Math.random() * 60 - 30) + 'px');
      el.style.setProperty('--dy', Math.round(-50 - Math.random() * 50) + 'px');
      el.style.setProperty('--rot', Math.round(Math.random() * 50 - 25) + 'deg');
      el.style.setProperty('--dur', (0.75 + Math.random() * 0.35) + 's');
      el.style.fontSize = (16 + Math.random() * 10) + 'px';
      fx.appendChild(el);
      (function (e) {
        setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 1250);
      })(el);
    }
  }

  // v0.7：摸摸时的随机反应（蹦一下 / 转个圈 / 扭一扭）
  var PET_REACTIONS = ['jump', 'twirl', 'wiggle'];

  function petClick() {
    tick();
    if (state.settings.pureMode) return;
    var now = Date.now();
    if (now - lastPetAt < 350) return;
    lastPetAt = now;
    var p = curPet();
    var sp = speciesOf(p);
    var m = currentMood();
    if (m === 'away') {
      showToast(sp.noun + '不在家，背一轮单词把它找回来吧～');
      return;
    }
    if (isNapping()) {
      showToast('嘘…' + sp.noun + '在睡觉呢');
      return;
    }
    if (isBathing()) {
      showToast('🧼 ' + sp.noun + '正在搓泡泡洗澡呢');
      return;
    }
    if (p.illness) {
      showToast(sp.noun + '生病了，没力气蹭你了～去背单词换特效药吧');
      return;
    }
    var moodGain = (p.clean < CFG.CLEAN_WARN) ? Math.round(CFG.PET_MOOD_GAIN * CFG.DIRTY_MOOD_MULT) : CFG.PET_MOOD_GAIN;
    var beforeMood = p.mood;
    p.mood = clampMood(p.mood + moodGain);
    var overflow = Math.max(0, beforeMood + moodGain - CFG.MOOD_MAX);
    var heatRes = heatUp(p, overflow);
    state.stats.pets = (state.stats.pets || 0) + 1;
    ensureDaily().pets++;
    saveState();
    checkAchievements();
    if (heatRes.sick) {
      // v0.6.1：隐藏兴奋热度满 100 → 太兴奋，嗨过头
      bubbleSession = null;
      triggerSickness(p, 'excited');
      renderHome();
      return;
    }
    if (heatRes.stageUp) showHeatToast(p, heatRes.stageUp);
    SND.pet();

    var lines = sp.lines;
    var arr = lines[m] || lines.ok;
    bubbleSession = { until: Date.now() + 2200, text: arr[Math.floor(Math.random() * arr.length)] };
    floatStageText('+' + moodGain + ' 💖', 'heart');
    heartsAround(6);

    var stage = $('pet-stage');
    var react = PET_REACTIONS[Math.floor(Math.random() * PET_REACTIONS.length)];
    stage.classList.remove('jump', 'twirl', 'wiggle');
    void stage.offsetWidth;
    stage.classList.add(react);
    setTimeout(function () { stage.classList.remove(react); }, react === 'twirl' ? 780 : 560);

    renderHome();
    setTimeout(renderHome, 2300);
  }

  function playWithToy(id) {
    tick();
    if (state.settings.pureMode) return;
    if (state.owned.indexOf(id) === -1) {
      showToast('还没有这个玩具，去商店看看吧～');
      return;
    }
    var p = curPet();
    var sp = speciesOf(p);
    var m = currentMood();
    if (m === 'away') {
      showToast(sp.noun + '不在家，背一轮单词把它找回来吧～');
      return;
    }
    if (p.illness) {
      showToast(sp.noun + '生病了，没力气玩玩具～先治好病吧');
      return;
    }
    if (Math.round(p.fullness) < 30) {
      showToast(sp.noun + '饿得没力气玩了，先喂点东西吧～');
      return;
    }
    // v0.7.2 照护：小睡中 / 精力不足 / 口渴 不能玩
    if (isNapping()) {
      showToast('嘘…' + sp.noun + '在睡觉呢，等它睡醒再玩吧');
      return;
    }
    if (isBathing()) {
      showToast('🧼 ' + sp.noun + '正在洗澡呢，洗完再玩吧');
      return;
    }
    if (Math.round(p.energy) < CFG.PLAY_MIN_ENERGY) {
      showToast(sp.noun + '太累了玩不动，让它休息一会儿吧～');
      return;
    }
    if (Math.round(p.hydration) < CFG.PLAY_MIN_WATER) {
      showToast(sp.noun + '渴得没力气玩了，先喝点水吧～');
      return;
    }
    var now = Date.now();
    if (now - lastPlayAt < 900) return;
    lastPlayAt = now;

    var moodGain = (p.clean < CFG.CLEAN_WARN) ? Math.round(CFG.PLAY_MOOD_GAIN * CFG.DIRTY_MOOD_MULT) : CFG.PLAY_MOOD_GAIN;
    var beforeMood = p.mood;
    p.mood = clampMood(p.mood + moodGain);
    p.fullness = Math.max(0, p.fullness - CFG.PLAY_FULLNESS_COST);
    p.energy = Math.max(0, p.energy - CFG.PLAY_ENERGY_COST);
    p.hydration = Math.max(0, p.hydration - CFG.PLAY_WATER_COST);
    var overflow = Math.max(0, beforeMood + moodGain - CFG.MOOD_MAX);
    var heatRes = heatUp(p, overflow);
    state.stats.plays = (state.stats.plays || 0) + 1;
    ensureDaily().plays++;
    // v0.8：玩玩具把精力/水分耗到 0 → 立刻累倒病 / 渴晕病
    if (!p.illness && heatRes.sick) {
      bubbleSession = null;
      triggerSickness(p, 'excited');
      renderHome();
      setTimeout(renderHome, 1400);
      return;
    }
    if (!p.illness && Math.round(p.energy) <= 0) {
      bubbleSession = null;
      triggerSickness(p, 'tired');
      renderHome();
      setTimeout(renderHome, 1400);
      return;
    }
    if (!p.illness && Math.round(p.hydration) <= 0) {
      bubbleSession = null;
      triggerSickness(p, 'thirsty');
      renderHome();
      setTimeout(renderHome, 1400);
      return;
    }
    saveState();
    checkAchievements();
    if (heatRes.stageUp) showHeatToast(p, heatRes.stageUp);
    SND.play();

    var species = p.species || 'dog';
    var line;
    if (id === 'ball') {
      line = species === 'cat' ? '小球球！我要扑住它！⚽' : (species === 'rabbit' ? '球弹起来啦，蹦蹦去追！⚽' : '球滚过来啦，我去追！⚽');
    } else if (id === 'yarn') {
      line = species === 'cat' ? '毛线团滚呀滚～我最喜欢啦！🧶' : '毛线团滚呀滚～🧶';
    } else if (id === 'frisbee') {
      line = species === 'rabbit' ? '飞盘！我跳起来接住它！🥏' : '飞盘！我要接住它！🥏';
    } else if (id === 'rope') {
      line = species === 'dog' ? '咬住绳子，拔呀拔！汪！🪢' : (species === 'chipmunk' ? '拔河我可不会输，吱吱！🪢' : '咬住绳子，一起拔呀拔！🪢');
    } else if (id === 'kite') {
      line = species === 'rabbit' ? '风筝飞得好高！我蹦起来够它！🪁' : (species === 'mouse' ? '风筝飞得好高呀，吱吱！🪁' : '风筝飞得好高！我要追它！🪁');
    } else {
      line = species === 'cat' ? '泡泡真漂亮呀～喵！💭' : '泡泡真漂亮呀～💭';
    }
    bubbleSession = { until: Date.now() + 2000, text: line };
    toyFx(id);
    floatStageText('+' + moodGain + ' 💖', 'heart');

    renderHome();
    setTimeout(renderHome, 1400);
    setTimeout(renderHome, 2150);
  }

  function toyFx(id) {
    var fx = $('stage-fx');
    fx.innerHTML = '';
    var stage = $('pet-stage');
    stage.classList.remove('chasing');
    void stage.offsetWidth;
    if (id === 'bubbles') {
      for (var i = 0; i < 9; i++) {
        var b = document.createElement('div');
        b.className = 'bubble-fx';
        var sz = 12 + Math.random() * 20;
        b.style.width = sz + 'px';
        b.style.height = sz + 'px';
        b.style.left = (18 + Math.random() * 64) + '%';
        b.style.animationDelay = (Math.random() * 0.5) + 's';
        b.style.animationDuration = (1.1 + Math.random() * 0.7) + 's';
        fx.appendChild(b);
        (function (e) {
          setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 2400);
        })(b);
      }
      stage.classList.add('jump');
      setTimeout(function () { stage.classList.remove('jump'); }, 700);
      return;
    }
    // v0.7 新玩具：拔河绳（来回拉锯） / 小风筝（飞到高处）
    if (id === 'rope') {
      var rope = document.createElement('div');
      rope.className = 'toy-fx toy-fx-rope';
      rope.innerHTML = '<img class="toy-fx-img" src="img/emoji/1faa2.svg" alt="">';
      fx.appendChild(rope);
      stage.classList.add('tug');
      setTimeout(function () {
        stage.classList.remove('tug');
        if (rope.parentNode) rope.parentNode.removeChild(rope);
      }, 1300);
      return;
    }
    if (id === 'kite') {
      var kite = document.createElement('div');
      kite.className = 'toy-fx toy-fx-kite';
      kite.innerHTML = '<img class="toy-fx-img" src="img/emoji/1fa81.svg" alt="">';
      fx.appendChild(kite);
      stage.classList.add('jump');
      setTimeout(function () {
        stage.classList.remove('jump');
        if (kite.parentNode) kite.parentNode.removeChild(kite);
      }, 1300);
      return;
    }
    var el = document.createElement('div');
    el.className = 'toy-fx toy-fx-' + id;
    el.textContent = id === 'ball' ? '⚽' : (id === 'yarn' ? '🧶' : '🥏');
    fx.appendChild(el);
    stage.classList.add('chasing');
    setTimeout(function () {
      stage.classList.remove('chasing');
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1300);
  }

  // v0.7：toyFx 内已增加 rope / kite 两个专属分支（拔河绳 / 小风筝）

  // ---------- v0.8 照护系统 2.0：喝水 / 休息 / 洗澡 ----------
  function isNapping() { return Date.now() < napUntil; }
  function isBathing() { return Date.now() < bathUntil; }

  // 需求告急（水分 <30 / 精力 <30 / 清洁 <25）；按优先级返回 ['thirst','tired','dirty'] 的子集
  function petAlerts(p) {
    var out = [];
    if (!p || p.illness) return out;
    if (Math.round(p.hydration) < CFG.NEED_WARN) out.push('thirst');
    if (Math.round(p.energy) < CFG.NEED_WARN) out.push('tired');
    if (Math.round(p.clean) < CFG.CLEAN_WARN) out.push('dirty');
    return out;
  }

  // 记一次照护（喝水/休息/洗澡）——同时计入累计 + 每日 + 今日任务「照顾宠物 1 次」
  function recordCare(p, kind) {
    var d = ensureDaily();
    var statKey = kind === 'drinks' ? 'drinks' : (kind === 'rests' ? 'rests' : 'baths');
    state.stats[statKey] = (state.stats[statKey] || 0) + 1;
    state.stats.cares = (state.stats.cares || 0) + 1;
    d[statKey] = (d[statKey] || 0) + 1;
    d.cares = (d.cares || 0) + 1;
    addHistory('cares', 1);
  }

  // 喝水时的小水珠特效
  function waterFx() {
    var fx = $('stage-fx');
    if (!fx) return;
    for (var i = 0; i < 3; i++) {
      var el = document.createElement('span');
      el.className = 'fx-water';
      el.textContent = '💧';
      el.style.left = (44 + i * 7) + '%';
      el.style.animationDelay = (i * 0.12) + 's';
      fx.appendChild(el);
      (function (e) {
        setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 1200);
      })(el);
    }
  }

  // 洗澡时的泡泡特效
  function bubbleFx() {
    var fx = $('stage-fx');
    if (!fx) return;
    for (var i = 0; i < 10; i++) {
      var b = document.createElement('div');
      b.className = 'bubble-fx bath-bubble';
      var sz = 10 + Math.random() * 20;
      b.style.width = sz + 'px';
      b.style.height = sz + 'px';
      b.style.left = (16 + Math.random() * 68) + '%';
      b.style.animationDelay = (Math.random() * 0.9) + 's';
      b.style.animationDuration = (1.1 + Math.random() * 0.8) + 's';
      fx.appendChild(b);
      (function (e) {
        setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 2900);
      })(b);
    }
    var em = document.createElement('span');
    em.className = 'stage-float water';
    em.style.left = '72%';
    em.style.top = '12%';
    em.textContent = '🧼';
    fx.appendChild(em);
    setTimeout(function () { if (em.parentNode) em.parentNode.removeChild(em); }, 2400);
  }

  function drinkWater() {
    tick();
    if (state.settings.pureMode) return;
    var now = Date.now();
    var p = curPet();
    var sp = speciesOf(p);
    var m = currentMood();
    if (now - lastDrinkAt < CFG.DRINK_CD_MS) {
      showToast('刚喝过水，慢一点点～');
      return;
    }
    if (m === 'away') {
      showToast(sp.noun + '不在家，背一轮单词把它找回来吧～');
      return;
    }
    if (isNapping()) {
      showToast('嘘…' + p.name + '在睡觉呢，等它睡醒再喝吧');
      return;
    }
    if (isBathing()) {
      showToast('🧼 ' + p.name + '正在洗澡呢，等一下下～');
      return;
    }
    // v0.8：生病时也允许喝水（降热、照料感）；渴晕病轻症喝水还能涨疗程（+5，4 次自愈）
    if (p.illness) {
      lastDrinkAt = now;
      var beforeH0 = Math.round(p.hydration);
      p.hydration = clampNeed(p.hydration + CFG.DRINK_GAIN, CFG.HYDRATION_START);
      var cooled0 = coolHeat(p, CFG.DRINK_HEAT_COOL);
      recordCare(p, 'drinks');
      SND.drink();
      waterFx();
      var lightCare = !p.illness.severe && !p.illness.ward && p.illness.type === 'thirsty';
      if (lightCare) {
        addCareCure(p, CFG.DRINK_CURE_PROGRESS);
        var progNow = p.illness.progress || 0;
        if (progNow >= CFG.CURE_WORDS_MEDICINE) {
          saveState();
          curePet(p, 'water');
          return;
        }
        saveState();
        bubbleSession = { until: now + 2200, text: '咕嘟咕嘟…嗓子舒服多啦！' };
        showToast('💧 喝水疗程 +' + CFG.DRINK_CURE_PROGRESS + '（' + progNow + ' / ' + CFG.CURE_WORDS_MEDICINE + '，多喝水就会好）');
      } else {
        saveState();
        bubbleSession = { until: now + 1800, text: '咕嘟咕嘟…舒服一点了' };
        var tip = (p.illness.type === 'tired' && !p.illness.severe && !p.illness.ward)
          ? '💧 喝水舒服一点～累倒病要多休息，或背单词攒疗程'
          : '💧 它现在更需要看医生，背单词攒疗程吧～' + (cooled0 > 0 ? '（热度降了）' : '');
        showToast(tip);
      }
      renderedSig = null;
      renderHome();
      setTimeout(renderHome, 2100);
      return;
    }
    var beforeH = Math.round(p.hydration);
    if (beforeH >= CFG.NEED_MAX) {
      if (heatStage(p) >= 1) showToast('💧 ' + p.name + '喝不下啦，让它歇一歇吧～');
      else showToast('💧 ' + p.name + '不渴啦～');
      return;
    }
    lastDrinkAt = now;
    p.hydration = clampNeed(p.hydration + CFG.DRINK_GAIN, CFG.HYDRATION_START);
    var cooled = coolHeat(p, CFG.DRINK_HEAT_COOL);
    recordCare(p, 'drinks');
    saveState();
    SND.drink();
    var species = p.species || 'dog';
    bubbleSession = {
      until: now + 2200,
      text: species === 'cat' ? '咕嘟咕嘟～好凉快，喵！' : (species === 'rabbit' ? '咕嘟咕嘟～好清爽呀！' : '咕嘟咕嘟～好凉快！')
    };
    waterFx();
    floatStageText('+' + Math.max(0, Math.round(p.hydration) - beforeH) + ' 💧', 'water');
    if (cooled > 0) showToast('💧 喝点水凉快多啦！');
    renderedSig = null;
    renderHome();
    setTimeout(renderHome, 2100);
  }

  function restPet() {
    tick();
    if (state.settings.pureMode) return;
    var now = Date.now();
    var p = curPet();
    var sp = speciesOf(p);
    var m = currentMood();
    if (isNapping()) {
      showToast('嘘…' + p.name + '正在睡觉呢');
      return;
    }
    if (isBathing()) {
      showToast('🧼 ' + p.name + '正在洗澡呢，等一下下～');
      return;
    }
    if (now - lastRestAt < CFG.REST_CD_MS) {
      showToast('刚歇过啦，一会儿再休息吧～');
      return;
    }
    if (m === 'away') {
      showToast(sp.noun + '不在家，背一轮单词把它找回来吧～');
      return;
    }
    var lightTired = !!(p.illness && !p.illness.severe && !p.illness.ward && p.illness.type === 'tired');
    if (p.illness && !lightTired) {
      // 其他病/重症：可以休息降热、恢复精神，但不涨疗程
    } else if (Math.round(p.energy) >= 90 && heatStage(p) === 0) {
      showToast('😴 ' + p.name + '还不困呢，想玩吗？');
      return;
    }
    lastRestAt = now;
    napUntil = now + CFG.REST_NAP_MS;
    bubbleSession = { until: napUntil, text: '呼…呼…💤' };
    var stage = $('pet-stage');
    if (stage) {
      stage.classList.remove('jump', 'twirl', 'wiggle');
      void stage.offsetWidth;
      stage.classList.add('napping');
    }
    SND.rest();
    renderHome();
    setTimeout(function () {
      if (Date.now() < napUntil - 50) return;
      var p2 = curPet();
      p2.energy = clampNeed(p2.energy + CFG.REST_GAIN, CFG.ENERGY_START);
      var cooled = coolHeat(p2, CFG.REST_HEAT_COOL);
      recordCare(p2, 'rests');
      var stillLightTired = !!(p2.illness && !p2.illness.severe && !p2.illness.ward && p2.illness.type === 'tired');
      if (stillLightTired) {
        addCareCure(p2, CFG.REST_CURE_PROGRESS);
        var progNow = p2.illness.progress || 0;
        if (progNow >= CFG.CURE_WORDS_MEDICINE) {
          saveState();
          curePet(p2, 'rest');
          return;
        }
        saveState();
        bubbleSession = { until: Date.now() + 1900, text: '呼…睡了一觉，舒服多啦' };
        showToast('😴 休息疗程 +' + CFG.REST_CURE_PROGRESS + '（' + progNow + ' / ' + CFG.CURE_WORDS_MEDICINE + '，多休息就会好）');
      } else if (p2.illness) {
        saveState();
        bubbleSession = { until: Date.now() + 1900, text: '呼…歇了一会儿…' };
        showToast('😴 歇了一会儿～它现在更需要看医生，背单词攒疗程吧' + (cooled > 0 ? '（热度降了）' : ''));
      } else {
        saveState();
        bubbleSession = { until: Date.now() + 1900, text: '呼…歇了一会儿，精神多啦！' };
        showToast('😴 ' + p2.name + '歇了一会儿，精神多啦！' + (cooled > 0 ? '也不那么热了～' : ''));
      }
      floatStageText('+' + CFG.REST_GAIN + ' ⚡', 'heart');
      renderedSig = null;
      renderHome();
      setTimeout(renderHome, 2000);
    }, CFG.REST_NAP_MS);
  }

  // v0.8 新增：洗澡（清洁 +40、心情 +6、热度 -10；泡泡特效 2.6s）
  function bathPet() {
    tick();
    if (state.settings.pureMode) return;
    var now = Date.now();
    var p = curPet();
    var sp = speciesOf(p);
    var m = currentMood();
    if (m === 'away') {
      showToast(sp.noun + '不在家，背一轮单词把它找回来吧～');
      return;
    }
    if (p.illness) {
      showToast('生病了先别洗澡，好了再洗～');
      return;
    }
    if (isNapping()) {
      showToast('嘘…' + p.name + '在睡觉呢，等它睡醒再洗吧');
      return;
    }
    if (isBathing()) {
      showToast('🧼 正在搓泡泡呢～');
      return;
    }
    if (now - lastBathAt < CFG.BATH_CD_MS) {
      showToast('刚洗过澡，一会儿再洗吧～');
      return;
    }
    if (Math.round(p.clean) >= 95) {
      showToast('🛁 ' + p.name + '已经香喷喷啦～');
      return;
    }
    lastBathAt = now;
    bathUntil = now + CFG.BATH_DURATION_MS;
    bubbleSession = { until: bathUntil, text: '搓搓泡泡…🧼' };
    var stage = $('pet-stage');
    if (stage) {
      stage.classList.remove('jump', 'twirl', 'wiggle');
      void stage.offsetWidth;
      stage.classList.add('bathing');
    }
    bubbleFx();
    SND.bath();
    renderHome();
    setTimeout(function () {
      if (Date.now() < bathUntil - 50) return;
      var p2 = curPet();
      p2.clean = clampNeed(p2.clean + CFG.BATH_GAIN, CFG.CLEAN_START);
      p2.mood = clampMood(p2.mood + CFG.BATH_MOOD_GAIN);
      var cooled = coolHeat(p2, CFG.BATH_HEAT_COOL);
      recordCare(p2, 'baths');
      saveState();
      checkAchievements();
      bubbleSession = { until: Date.now() + 2000, text: '香喷喷～好舒服呀！' };
      showToast('🛁 搓搓泡泡，香喷喷啦！' + (cooled > 0 ? '也不那么热了～' : ''));
      floatStageText('+' + CFG.BATH_GAIN + ' 🧼', 'water');
      renderedSig = null;
      renderHome();
      setTimeout(renderHome, 2000);
    }, CFG.BATH_DURATION_MS);
  }

  // ============================================================
  // 宠物 / 图鉴（v0.4：多宠物）
  // ============================================================
  function openPets() {
    renderPets();
    $('pets').hidden = false;
  }

  function renderPets() {
    var list = $('pet-list');
    list.innerHTML = '';
    $('pets-summary').textContent = '已领养 ' + state.pets.length + ' / ' + PET_DEFS.length + ' 只宠物 · 骨头和衣柜大家共用';
    PET_DEFS.forEach(function (def) {
      var sp = SPECIES[def.id];
      var owned = hasPet(def.id);
      var pet = null;
      state.pets.forEach(function (x) { if (x.id === def.id) pet = x; });
      var active = owned && state.activePet === def.id;
      var canAdopt = !owned && def.need();

      var card = document.createElement('div');
      card.className = 'pet-card' + (active ? ' active' : '') + (owned ? '' : (canAdopt ? ' can-adopt' : ' locked'));

      var av = document.createElement('div');
      av.className = 'pet-card-av';
      av.innerHTML = owned ? miniPetSVG(def.id) : '<span class="pet-card-lock">' + (canAdopt ? '🎁' : '🔒') + '</span>';

      var info = document.createElement('div');
      info.className = 'pet-card-info';
      var nm = document.createElement('div');
      nm.className = 'pet-card-name';
      nm.textContent = owned ? pet.name : sp.name;
      var st = document.createElement('div');
      st.className = 'pet-card-sub';
      if (owned) {
        st.textContent = 'Lv.' + pet.level + ' ' + titleFor(pet, pet.level) + (pet.illness ? ' · 🤒 ' + ILLNESSES[pet.illness.type].name + (pet.illness.severe ? '（重症）' : '') : '');
      } else {
        st.textContent = canAdopt ? '✅ 条件达成，可以领养啦！' : def.unlockDesc;
      }
      var pg = document.createElement('div');
      pg.className = 'pet-card-prog';
      if (owned) {
        pg.textContent = '🍖 ' + Math.round(pet.fullness) + ' · 💧 ' + Math.round(pet.hydration) + ' · ⚡ ' + Math.round(pet.energy) + ' · 🧼 ' + Math.round(pet.clean) +
          (pet.illness ? ' · 💊 ' + illnessProgress(pet) + ' / ' + cureNeed(pet) : '');
      } else if (!canAdopt) pg.textContent = def.progress();
      info.appendChild(nm); info.appendChild(st); info.appendChild(pg);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pet-card-btn';
      if (active) {
        btn.className += ' current';
        btn.textContent = '陪伴中 ✓';
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = '带它玩';
        btn.addEventListener('click', function () { switchPet(def.id); renderPets(); });
      } else if (canAdopt) {
        btn.className += ' adopt';
        btn.textContent = '🎉 领养';
        btn.addEventListener('click', function () { adoptPet(def.id); });
      } else {
        btn.textContent = '未解锁';
        btn.disabled = true;
      }

      card.appendChild(av); card.appendChild(info); card.appendChild(btn);
      list.appendChild(card);
    });
  }

  function adoptPet(id) {
    var def = petDef(id);
    if (hasPet(id)) return;
    if (!def.need()) {
      showToast('还没达成领养条件哦～');
      return;
    }
    tick();
    var pet = makePet(id);
    state.pets.push(pet);
    state.activePet = id;
    renderedSig = null;
    renderedMiniSig = null;
    renderedToySig = null;
    renderedPetSwitchSig = null;
    bubbleSession = null;
    saveState();
    checkAchievements();
    SND.win();
    heartsAround(8, ['💖', '🎉', '✨', '🐾']);
    showToast('🎉 领养成功：' + speciesOf(pet).icon + ' ' + pet.name + ' 来啦！');
    renderPets();
    renderHome();
  }

  function switchPet(id) {
    if (!hasPet(id) || id === state.activePet) return;
    tick();
    state.activePet = id;
    renderedSig = null;
    renderedMiniSig = null;
    renderedToySig = null;
    renderedPetSwitchSig = null;
    bubbleSession = null;
    saveState();
    SND.play();
    showToast(speciesOf(curPet()).icon + ' 现在由 ' + curPet().name + ' 陪你啦～');
    renderHome();
  }

  // ============================================================
  // 待机小动作（参考 mypet：闲时打哈欠 / 伸懒腰 / 抖抖 / 蹦一下）
  // ============================================================
  var IDLE_ACTS = ['yawn', 'stretch', 'shake', 'hop'];
  var idleTimer = null;

  function scheduleIdle() {
    clearTimeout(idleTimer);
    var wait = CFG.IDLE_MIN_MS + Math.random() * (CFG.IDLE_MAX_MS - CFG.IDLE_MIN_MS);
    idleTimer = setTimeout(function () {
      maybeIdleAct();
      scheduleIdle();
    }, wait);
  }

  function ambientSpark() {
    var fx = $('stage-fx');
    if (!fx) return;
    var el = document.createElement('span');
    el.className = 'stage-particle ambient';
    el.textContent = (Math.random() < 0.5) ? '✨' : '🐾';
    el.style.left = (25 + Math.random() * 50) + '%';
    el.style.top = (55 + Math.random() * 18) + '%';
    el.style.setProperty('--dx', Math.round(Math.random() * 30 - 15) + 'px');
    el.style.setProperty('--dy', '-46px');
    el.style.setProperty('--rot', '0deg');
    el.style.setProperty('--dur', '1.2s');
    el.style.fontSize = '16px';
    fx.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1400);
  }

  function maybeIdleAct() {
    if (document.hidden || state.settings.pureMode) return;
    if (!$('study').hidden || !$('result').hidden || !$('tutorial').hidden || !$('settings').hidden ||
        !$('quests-modal').hidden || !$('shop').hidden || !$('achievements').hidden || !$('report').hidden ||
        !$('pets').hidden || !$('wrongbook').hidden || !$('doctor').hidden) return;
    var m = currentMood();
    if (m === 'away' || m === 'sick') return;
    var stage = $('pet-stage');
    var act = IDLE_ACTS[Math.floor(Math.random() * IDLE_ACTS.length)];
    stage.classList.remove('idle-yawn', 'idle-stretch', 'idle-shake', 'idle-hop');
    void stage.offsetWidth;
    stage.classList.add('idle-' + act);
    if (act === 'yawn' && (m === 'happy' || m === 'excited')) floatStageText('💤', 'zzz');
    if (act === 'hop' && (m === 'happy' || m === 'excited')) ambientSpark();
    setTimeout(function () { stage.classList.remove('idle-' + act); }, 1350);
  }

  // ============================================================
  // 今日任务
  // ============================================================
  function openQuests() {
    renderQuests();
    $('quests-modal').hidden = false;
  }

  function renderQuests() {
    var d = ensureDaily();
    $('q-streak').textContent = state.streak.days || 0;
    $('q-best').textContent = state.streak.best || 0;
    var box = $('quest-list');
    box.innerHTML = '';
    QUESTS.forEach(function (q) {
      var cur = Math.min(q.target, q.get(d));
      var done = cur >= q.target;
      var claimed = !!d.claimed[q.id];

      var item = document.createElement('div');
      item.className = 'quest-item';
      var ico = document.createElement('div');
      ico.className = 'quest-ico'; ico.textContent = q.icon;
      var info = document.createElement('div');
      info.className = 'quest-info';
      var nm = document.createElement('div');
      nm.className = 'quest-name'; nm.textContent = q.name;
      var pg = document.createElement('div');
      pg.className = 'quest-prog';
      pg.textContent = '进度 ' + cur + ' / ' + q.target + ' · 奖励 ' + q.reward + ' 🦴';
      info.appendChild(nm); info.appendChild(pg);

      var btn = document.createElement('button');
      btn.type = 'button';
      if (claimed) {
        btn.className = 'quest-btn done'; btn.textContent = '已领取 ✓'; btn.disabled = true;
      } else if (done) {
        btn.className = 'quest-btn can'; btn.textContent = '领取 +' + q.reward + ' 🦴';
        btn.addEventListener('click', function () { claimQuest(q.id); });
      } else {
        btn.className = 'quest-btn wait'; btn.textContent = '还没完成'; btn.disabled = true;
      }
      item.appendChild(ico); item.appendChild(info); item.appendChild(btn);
      box.appendChild(item);
    });
  }

  function claimQuest(id) {
    var d = ensureDaily();
    var q = null;
    QUESTS.forEach(function (x) { if (x.id === id) q = x; });
    if (!q || d.claimed[id]) return;
    if (q.get(d) < q.target) return;
    d.claimed[id] = true;
    state.bones += q.reward;
    saveState();
    SND.feed();
    showToast('领取成功！+' + q.reward + ' 🦴');
    renderQuests();
    renderHome();
  }

  // ============================================================
  // 商店
  // ============================================================
  function renderShop() {
    $('shop-bones').textContent = state.bones;
    var list = $('shop-list');
    list.innerHTML = '';
    [['outfit', '🎽 服装（可以穿在宠物身上）'], ['deco', '🏠 装饰（摆在房间里）'], ['toy', '🎾 玩具（陪宠物玩）']].forEach(function (grp) {
      var type = grp[0];
      var title = document.createElement('div');
      title.className = 'shop-group-title'; title.textContent = grp[1];
      list.appendChild(title);

      var grid = document.createElement('div');
      grid.className = 'shop-grid';
      SHOP_ITEMS.filter(function (x) { return x.type === type; }).forEach(function (item) {
        var owned = state.owned.indexOf(item.id) !== -1;
        var equipped = curPet().outfit === item.id;

        var card = document.createElement('div');
        card.className = 'shop-item' + (owned ? ' owned' : '');
        var ic = document.createElement('div');
        ic.className = 'shop-icon';
        if (item.img) ic.innerHTML = '<img class="shop-ico-img" src="' + item.img + '" alt="">';
        else ic.textContent = item.icon;
        var nm = document.createElement('div');
        nm.className = 'shop-name'; nm.textContent = item.name;
        var ds = document.createElement('div');
        ds.className = 'shop-desc'; ds.textContent = item.desc;

        var btn = document.createElement('button');
        btn.type = 'button';
        if (!owned) {
          btn.className = 'shop-btn' + (state.bones < item.price ? ' poor' : '');
          btn.textContent = item.price + ' 🦴';
          btn.addEventListener('click', function () { buyItem(item.id); });
        } else if (item.type === 'outfit') {
          btn.className = 'shop-btn equip';
          btn.textContent = equipped ? '脱下来' : '穿上';
          btn.addEventListener('click', function () { toggleOutfit(item.id); });
        } else {
          btn.className = 'shop-btn ownedbtn';
          btn.textContent = '已拥有 ✓';
          btn.disabled = true;
        }
        card.appendChild(ic); card.appendChild(nm); card.appendChild(ds); card.appendChild(btn);
        grid.appendChild(card);
      });
      list.appendChild(grid);
    });
  }

  function toggleOutfit(id) {
    var p = curPet();
    p.outfit = (p.outfit === id) ? 'none' : id;
    saveState();
    renderedSig = null;
    renderShop();
    renderHome();
  }

  function buyItem(id) {
    var item = null;
    SHOP_ITEMS.forEach(function (x) { if (x.id === id) item = x; });
    if (!item || state.owned.indexOf(id) !== -1) return;
    if (state.bones < item.price) {
      showToast('骨头不够，还差 ' + (item.price - state.bones) + ' 🦴');
      return;
    }
    state.bones -= item.price;
    state.owned.push(id);
    state.stats.purchased++;
    if (item.type === 'outfit') curPet().outfit = id;
    saveState();
    SND.buy();
    checkAchievements();
    showToast('买到啦：' + item.icon + ' ' + item.name);
    renderShop();
    renderHome();
  }

  // ============================================================
  // 成就
  // ============================================================
  function renderAchievements() {
    var list = $('ach-list');
    list.innerHTML = '';
    var unlocked = 0;
    ACHIEVEMENTS.forEach(function (a) {
      var has = !!state.achievements[a.id];
      if (has) unlocked++;
      var card = document.createElement('div');
      card.className = 'ach-item' + (has ? '' : ' locked');
      var ic = document.createElement('div');
      ic.className = 'ach-ico'; ic.textContent = a.icon;
      var nm = document.createElement('div');
      nm.className = 'ach-name'; nm.textContent = a.name;
      var ds = document.createElement('div');
      ds.className = 'ach-desc'; ds.textContent = a.desc;
      card.appendChild(ic); card.appendChild(nm); card.appendChild(ds);
      list.appendChild(card);
    });
    $('ach-summary').textContent = '已解锁 ' + unlocked + ' / ' + ACHIEVEMENTS.length;
  }

  // ============================================================
  // 学习报告 / 错题本
  // ============================================================
  function renderReport() {
    var d = ensureDaily();
    var rate = d.total ? Math.round(d.correct / d.total * 100) : 0;

    var hCorrect = 0, hTotal = 0;
    Object.keys(state.history).forEach(function (k) {
      hCorrect += state.history[k].correct || 0;
      hTotal += state.history[k].total || 0;
    });
    var cumRate = hTotal ? Math.round(hCorrect / hTotal * 100) : 0;

    var box = $('report-body');
    box.innerHTML = '';

    // 今日
    var today = document.createElement('div');
    today.className = 'rep-card';
    today.innerHTML = '<h4>今天</h4>' +
      '<div class="rep-stats">' +
        '<div class="rep-stat"><b>' + (d.rounds || 0) + '</b><span>背了几轮</span></div>' +
        '<div class="rep-stat"><b>' + rate + '%</b><span>正确率</span></div>' +
        '<div class="rep-stat"><b>' + (d.newWords || 0) + '</b><span>新学单词</span></div>' +
      '</div>' +
      '<div class="rep-stats" style="margin-top:8px">' +
        '<div class="rep-stat"><b>' + (d.correct || 0) + '</b><span>答对题数</span></div>' +
        '<div class="rep-stat"><b>' + (d.feeds || 0) + '</b><span>喂了几次</span></div>' +
        '<div class="rep-stat"><b>+' + (d.bonesEarned || 0) + '</b><span>今日赚的骨头</span></div>' +
      '</div>' +
      '<div class="rep-note">🐾 今天摸摸小狗 ' + (d.pets || 0) + ' 次 · 陪它玩 ' + (d.plays || 0) + ' 次 · 照顾 ' + (d.cares || 0) + ' 次（喝水 ' + (d.drinks || 0) + ' / 休息 ' + (d.rests || 0) + ' / 洗澡 ' + (d.baths || 0) + '）</div>';
    box.appendChild(today);

    // 累计
    var total = document.createElement('div');
    total.className = 'rep-card';
    total.innerHTML = '<h4>累计</h4>' +
      '<div class="rep-stats">' +
        '<div class="rep-stat"><b>' + state.stats.rounds + '</b><span>总轮数</span></div>' +
        '<div class="rep-stat"><b>' + state.stats.totalCorrect + '</b><span>累计答对</span></div>' +
        '<div class="rep-stat"><b>' + learnedCount() + '</b><span>学会的单词</span></div>' +
      '</div>' +
      '<div class="rep-stats" style="margin-top:8px">' +
        '<div class="rep-stat"><b>' + cumRate + '%</b><span>总正确率</span></div>' +
        '<div class="rep-stat"><b>' + (state.streak.best || 0) + '</b><span>最长连续天数</span></div>' +
        '<div class="rep-stat"><b>Lv.' + curPet().level + '</b><span>' + speciesOf(curPet()).name + '等级</span></div>' +
      '</div>' +
      '<div class="rep-note">🐾 累计摸摸 ' + (state.stats.pets || 0) + ' 次 · 陪玩 ' + (state.stats.plays || 0) + ' 次 · 照顾 ' + (state.stats.cares || 0) + ' 次（💧' + (state.stats.drinks || 0) + ' / 😴' + (state.stats.rests || 0) + ' / 🛁' + (state.stats.baths || 0) + '）· 已领养 ' + state.pets.length + ' / ' + PET_DEFS.length + ' 只宠物</div>';
    box.appendChild(total);

    // 近 7 天
    var week = document.createElement('div');
    week.className = 'rep-card';
    var h4 = document.createElement('h4');
    h4.textContent = '近 7 天答对的题数';
    week.appendChild(h4);
    var bars = document.createElement('div');
    bars.className = 'rep-bars';
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var dt = new Date();
      dt.setDate(dt.getDate() - i);
      days.push(dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate()));
    }
    var maxVal = 1;
    days.forEach(function (k) {
      maxVal = Math.max(maxVal, (state.history[k] && state.history[k].correct) || 0);
    });
    days.forEach(function (k) {
      var v = (state.history[k] && state.history[k].correct) || 0;
      var col = document.createElement('div');
      col.className = 'rep-bar-col';
      var bar = document.createElement('div');
      bar.className = 'rep-bar';
      if (v > 0) {
        bar.style.height = Math.max(6, Math.round(v / maxVal * 60)) + 'px';
      } else {
        bar.style.height = '0px';
        bar.style.background = 'transparent';
      }
      var lab = document.createElement('div');
      lab.className = 'rep-bar-lab';
      lab.textContent = k.slice(5).replace('-', '/');
      col.appendChild(bar); col.appendChild(lab);
      bars.appendChild(col);
    });
    week.appendChild(bars);
    box.appendChild(week);

    // 各年级进度
    var gp = document.createElement('div');
    gp.className = 'rep-card';
    var h4g = document.createElement('h4');
    h4g.textContent = '各年级学习进度（学会 / 总数）';
    gp.appendChild(h4g);
    ['3', '4', '5', '6'].forEach(function (g) {
      var all = WORDS.filter(function (w) { return String(w.g) === g; });
      var ok = all.filter(function (w) {
        return state.wordMeta[w.en] && state.wordMeta[w.en].box >= 1;
      }).length;
      var pct = all.length ? Math.round(ok / all.length * 100) : 0;
      var row = document.createElement('div');
      row.className = 'grade-prog-row';
      row.innerHTML = '<span class="gname">' + g + ' 年级</span>' +
        '<span class="gbar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="gnum">' + ok + ' / ' + all.length + '</span>';
      gp.appendChild(row);
    });
    box.appendChild(gp);

    // v0.8：题型表现（16 种题型正确率）
    var btCard = document.createElement('div');
    btCard.className = 'rep-card';
    var h4t = document.createElement('h4');
    h4t.textContent = '题型表现（练了几次 · 正确率）';
    btCard.appendChild(h4t);
    var btBox = document.createElement('div');
    btBox.className = 'type-stats';
    var byType = state.stats.byType || {};
    var anyType = false;
    TYPE_ORDER.forEach(function (tp) {
      var st = byType[tp];
      if (!st || !st.n) return;
      anyType = true;
      var pct = Math.round((st.ok || 0) / st.n * 100);
      var row = document.createElement('div');
      row.className = 'type-stat-row';
      row.innerHTML = '<span class="ts-name">' + (TYPE_NAMES[tp] || tp) + '</span>' +
        '<span class="ts-bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="ts-num">' + (st.ok || 0) + '/' + st.n + ' · ' + pct + '%</span>';
      btBox.appendChild(row);
    });
    if (!anyType) {
      var none = document.createElement('div');
      none.className = 'rep-note';
      none.textContent = '还没有做题记录，背一轮单词就能看到各题型的表现啦～';
      btBox.appendChild(none);
    }
    btCard.appendChild(btBox);
    var sentNote = document.createElement('div');
    sentNote.className = 'rep-note';
    sentNote.textContent = '✍️ 句子练习 ' + (state.stats.sentencesDone || 0) + ' 次 · 对话练习 ' + (state.stats.dialoguesDone || 0) + ' 次';
    btCard.appendChild(sentNote);
    box.appendChild(btCard);

    // 错题本入口
    var wbtn = document.createElement('button');
    wbtn.type = 'button';
    wbtn.className = 'rep-link';
    wbtn.textContent = '📝 错题本（' + wrongWords().length + ' 个待复习）';
    wbtn.addEventListener('click', openWrongbook);
    box.appendChild(wbtn);
  }

  function openWrongbook() {
    renderWrongbook();
    $('wrongbook').hidden = false;
  }

  function renderWrongbook() {
    var list = $('wrongbook-list');
    list.innerHTML = '';
    var ws = wrongWords();
    var tip = document.createElement('div');
    tip.className = 'wrong-tip';
    tip.textContent = ws.length
      ? '这些词上次答错了，下次背单词会优先再考你一遍～'
      : '';
    list.appendChild(tip);
    if (!ws.length) {
      var e = document.createElement('div');
      e.className = 'wrong-empty';
      e.textContent = '还没有错题，真厉害！👏';
      list.appendChild(e);
      return;
    }
    ws.forEach(function (w) {
      var m = state.wordMeta[w.en] || {};
      var item = document.createElement('div');
      item.className = 'wrong-item';
      var en = document.createElement('div');
      en.className = 'wrong-en'; en.textContent = w.en;
      var zh = document.createElement('div');
      zh.className = 'wrong-zh'; zh.textContent = (w.ph ? '/' + w.ph + '/ ' : '') + w.zh + (m.lastType ? ' · 上次题型：' + (TYPE_NAMES[m.lastType] || m.lastType) : '');
      var bx = document.createElement('div');
      bx.className = 'wrong-box';
      bx.textContent = '熟练度 ' + (m.box || 0) + ' / 5';
      item.appendChild(en); item.appendChild(zh); item.appendChild(bx);
      list.appendChild(item);
    });
    var go = document.createElement('button');
    go.type = 'button';
    go.className = 'rep-link';
    go.textContent = '📖 去背一轮，复习这些词';
    go.addEventListener('click', function () {
      $('wrongbook').hidden = true;
      $('report').hidden = true;
      startRound();
    });
    list.appendChild(go);
  }

  // ============================================================
  // v0.8 节日系统（docs/13 §3 / §8）：14 个节日，公历 + 农历离线查表
  // 横幅（预热 / 进行中）→ 弹层玩法 → 限定装饰 deco-* + 成就 fest-*
  // ============================================================
  var LUNAR_FEST_DATES = {
    2024: { spring: '2024-02-10', lantern: '2024-02-24', dragon: '2024-06-10', midautumn: '2024-09-17', chongyang: '2024-10-11' },
    2025: { spring: '2025-01-29', lantern: '2025-02-12', dragon: '2025-05-31', midautumn: '2025-10-06', chongyang: '2025-10-29' },
    2026: { spring: '2026-02-17', lantern: '2026-03-03', dragon: '2026-06-19', midautumn: '2026-09-25', chongyang: '2026-10-18' },
    2027: { spring: '2027-02-06', lantern: '2027-02-20', dragon: '2027-06-09', midautumn: '2027-09-15', chongyang: '2027-10-08' },
    2028: { spring: '2028-01-26', lantern: '2028-02-09', dragon: '2028-05-28', midautumn: '2028-10-03', chongyang: '2028-10-26' },
    2029: { spring: '2029-02-13', lantern: '2029-02-27', dragon: '2029-06-16', midautumn: '2029-09-22', chongyang: '2029-10-16' },
    2030: { spring: '2030-02-03', lantern: '2030-02-17', dragon: '2030-06-05', midautumn: '2030-09-12', chongyang: '2030-10-05' },
    2031: { spring: '2031-01-23', lantern: '2031-02-06', dragon: '2031-06-24', midautumn: '2031-10-01', chongyang: '2031-10-24' },
    2032: { spring: '2032-02-11', lantern: '2032-02-25', dragon: '2032-06-12', midautumn: '2032-09-19', chongyang: '2032-10-12' },
    2033: { spring: '2033-01-31', lantern: '2033-02-14', dragon: '2033-06-01', midautumn: '2033-09-08', chongyang: '2033-10-01' },
    2034: { spring: '2034-02-19', lantern: '2034-03-05', dragon: '2034-06-20', midautumn: '2034-09-27', chongyang: '2034-10-20' },
    2035: { spring: '2035-02-08', lantern: '2035-02-22', dragon: '2035-06-10', midautumn: '2035-09-16', chongyang: '2035-10-09' },
    2036: { spring: '2036-01-28', lantern: '2036-02-11', dragon: '2036-05-30', midautumn: '2036-10-04', chongyang: '2036-10-27' }
  };

  function fw(list) { return list.map(function (p) { return { en: p[0], zh: p[1] }; }); }

  var FESTIVALS = [
    { id: 'newyear', name: '元旦', icon: '🎆', solar: [1, 1], before: 0, days: 1, preheat: 1,
      intro: '1 月 1 日是元旦，新的一年开始啦！领个新年红包、看看你的年度报告，再许一个新年愿望吧 🎆',
      banner: '领新年红包 · 看年度报告 · 许新年愿望',
      deco: 'deco-fireworks', decoName: '🎆 烟花', achName: '新年新气象',
      words: fw([['New Year\'s Day', '元旦'], ['new year', '新年'], ['wish', '愿望'], ['fireworks', '烟花'], ['year', '年'], ['hope', '希望'], ['start', '开始'], ['family', '家人'], ['happy', '快乐的'], ['thank', '感谢']]) },
    { id: 'spring', name: '春节', icon: '🧧', lunar: 'spring', before: 1, days: 6, preheat: 3,
      intro: '春节是农历新年，是一家人团圆的日子！活动期间每天来拜年领红包，答题还能集「福」字换红灯笼 🧧',
      banner: '每天拜年领红包 · 答题集福换灯笼',
      deco: 'deco-lantern', decoName: '🏮 红灯笼', achName: '新年快乐',
      words: fw([['Spring Festival', '春节'], ['Chinese New Year', '农历新年'], ['dumpling', '饺子'], ['red packet', '红包'], ['lantern', '灯笼'], ['fireworks', '烟花'], ['lucky', '幸运的'], ['family', '家人'], ['reunion', '团圆'], ['new year', '新年']]) },
    { id: 'lantern', name: '元宵节', icon: '🏮', lunar: 'lantern', before: 0, days: 1, preheat: 1,
      intro: '正月十五是元宵节，看花灯、猜灯谜、吃汤圆！猜对 5 条英文灯谜就能点亮 5 盏灯笼 🏮',
      banner: '猜英文灯谜，点亮 5 盏灯笼',
      deco: 'deco-lantern', decoName: '🏮 红灯笼', achName: '灯谜小状元',
      words: fw([['Lantern Festival', '元宵节'], ['lantern', '灯笼'], ['riddle', '谜语'], ['rice ball', '汤圆'], ['sweet', '甜的'], ['light', '点亮'], ['moon', '月亮'], ['guess', '猜'], ['round', '圆的'], ['happy', '快乐的']]) },
    { id: 'tree', name: '植树节', icon: '🌳', solar: [3, 12], before: 3, days: 4, preheat: 3,
      intro: '3 月 12 日是植树节，多植树能让空气更新鲜 🌳 活动期间背单词得露水，用骨头买树苗、浇水，把树苗养成大树吧！',
      banner: '背单词得露水，把树苗浇成大树',
      deco: 'deco-tree', decoName: '🌳 大树', achName: '植树小能手',
      words: fw([['Tree Planting Day', '植树节'], ['tree', '树'], ['plant', '种植'], ['water', '浇水'], ['earth', '地球'], ['green', '绿色的'], ['leaf', '叶子'], ['grow', '生长'], ['forest', '森林'], ['sapling', '树苗']]) },
    { id: 'reading', name: '世界读书日', icon: '📚', solar: [4, 23], before: 0, days: 1, preheat: 1,
      intro: '4 月 23 日是世界读书日，多读书能让我们更聪明 📚 学完节日词单就能拿到书签装饰哦～',
      banner: '学阅读主题节日词单，领书签装饰',
      deco: 'deco-bookmark', decoName: '🔖 书签', achName: '阅读之星',
      words: fw([['World Book Day', '世界读书日'], ['book', '书'], ['read', '读'], ['story', '故事'], ['library', '图书馆'], ['knowledge', '知识'], ['bookmark', '书签'], ['writer', '作家'], ['page', '页'], ['learn', '学习']]) },
    { id: 'labour', name: '劳动节', icon: '🧹', solar: [5, 1], before: 0, days: 3, preheat: 1,
      intro: '5 月 1 日是劳动节，劳动最光荣！帮宠物来一次大扫除，把清洁度拉满吧 🧹',
      banner: '帮宠物大扫除，清洁度拉满',
      deco: 'deco-broom', decoName: '🧹 小扫把', achName: '劳动小能手',
      words: fw([['Labour Day', '劳动节'], ['work', '工作'], ['clean', '打扫'], ['broom', '扫把'], ['help', '帮助'], ['tidy', '整洁的'], ['sweat', '汗水'], ['worker', '劳动者'], ['busy', '忙碌的'], ['home', '家']]) },
    { id: 'children', name: '儿童节', icon: '🎈', solar: [6, 1], before: 0, days: 1, preheat: 1,
      intro: '6 月 1 日是儿童节，祝你节日快乐！送你一个气球装饰，今天背一轮单词还能拿双倍骨头 🎈',
      banner: '领气球装饰 · 背一轮拿双倍骨头',
      deco: 'deco-balloon', decoName: '🎈 气球', achName: '儿童节快乐',
      words: fw([['Children\'s Day', '儿童节'], ['child', '孩子'], ['balloon', '气球'], ['toy', '玩具'], ['play', '玩'], ['happy', '快乐的'], ['smile', '微笑'], ['candy', '糖果'], ['friend', '朋友'], ['game', '游戏']]) },
    { id: 'dragon', name: '端午节', icon: '🐉', lunar: 'dragon', before: 1, days: 2, preheat: 1,
      intro: '农历五月初五是端午节，赛龙舟、吃粽子！来参加「龙舟冲刺」10 题小挑战吧 🐉',
      banner: '龙舟冲刺 10 题 · 答对 8 题过关',
      deco: 'deco-dragon', decoName: '🐉 龙舟', achName: '龙舟小桨手',
      words: fw([['Dragon Boat Festival', '端午节'], ['dragon boat', '龙舟'], ['race', '比赛'], ['zongzi', '粽子'], ['leaf', '粽叶'], ['rice', '米'], ['river', '河'], ['row', '划船'], ['team', '团队'], ['festival', '节日']]) },
    { id: 'teacher', name: '教师节', icon: '💐', solar: [9, 10], before: 0, days: 1, preheat: 1,
      intro: '9 月 10 日是教师节，谢谢老师教我们知识和道理！拼好三句英文祝福，做成贺卡送给老师吧 💐',
      banner: '拼三句英文祝福，做成教师节贺卡',
      deco: 'deco-flower', decoName: '💐 花束', achName: '感恩小天使',
      words: fw([['Teachers\' Day', '教师节'], ['teacher', '老师'], ['card', '贺卡'], ['flower', '花'], ['thank', '感谢'], ['best', '最好的'], ['learn', '学习'], ['school', '学校'], ['class', '课堂'], ['love', '爱']]) },
    { id: 'midautumn', name: '中秋节', icon: '🥮', lunar: 'midautumn', before: 0, days: 1, preheat: 3,
      intro: '农历八月十五是中秋节，赏月、吃月饼、一家人团圆 🌕 背单词收集材料，做个月饼喂给宠物吧！',
      banner: '收集材料做月饼，喂宠物赏月亮',
      deco: 'deco-moon', decoName: '🌕 月亮挂饰', achName: '月饼小师傅',
      words: fw([['Mid-Autumn Festival', '中秋节'], ['mooncake', '月饼'], ['moon', '月亮'], ['round', '圆的'], ['family', '家人'], ['reunion', '团圆'], ['sweet', '甜的'], ['sky', '天空'], ['bright', '明亮的'], ['festival', '节日']]) },
    { id: 'national', name: '国庆节', icon: '🎉', solar: [10, 1], before: 0, days: 3, preheat: 1,
      intro: '10 月 1 日是国庆节，祝祖国妈妈生日快乐！学完国庆主题词单，房间会自动挂起小旗子 🎉',
      banner: '学国庆主题词单，领小旗装饰',
      deco: 'deco-flag', decoName: '🇨🇳 小旗', achName: '国庆快乐',
      words: fw([['National Day', '国庆节'], ['China', '中国'], ['flag', '旗子'], ['Beijing', '北京'], ['great', '伟大的'], ['country', '国家'], ['red', '红色的'], ['celebrate', '庆祝'], ['holiday', '假期'], ['proud', '自豪的']]) },
    { id: 'halloween', name: '万圣节', icon: '🎃', solar: [10, 31], before: 0, days: 1, preheat: 1,
      intro: '10 月 31 日是万圣节，南瓜灯、糖果和「不给糖就捣蛋」！学完万圣节英语词单吧 🎃',
      banner: '学万圣节英语词单，领南瓜灯装饰',
      deco: 'deco-pumpkin', decoName: '🎃 南瓜灯', achName: '万圣小捣蛋',
      words: fw([['Halloween', '万圣节'], ['pumpkin', '南瓜'], ['ghost', '幽灵'], ['candy', '糖果'], ['mask', '面具'], ['trick or treat', '不给糖就捣蛋'], ['witch', '女巫'], ['spooky', '吓人的'], ['costume', '装扮'], ['orange', '橙色']]) },
    { id: 'chongyang', name: '重阳节', icon: '🍂', lunar: 'chongyang', before: 0, days: 1, preheat: 1,
      intro: '农历九月初九是重阳节，要敬老爱老、登高望远！把给爷爷奶奶的祝福拼完整吧 🍂',
      banner: '拼出给爷爷奶奶的英文祝福',
      deco: 'deco-leaf', decoName: '🍂 落叶', achName: '敬老小孝星',
      words: fw([['Double Ninth Festival', '重阳节'], ['grandpa', '爷爷'], ['grandma', '奶奶'], ['respect', '尊敬'], ['old', '年老的'], ['climb', '登高'], ['mountain', '山'], ['healthy', '健康的'], ['love', '爱'], ['family', '家人']]) },
    { id: 'christmas', name: '圣诞节', icon: '🎄', solar: [12, 25], before: 0, days: 1, preheat: 1,
      intro: '12 月 25 日是圣诞节，圣诞老人会送礼物哦！学完圣诞英语词单，房间多一棵圣诞树 🎄',
      banner: '学圣诞英语词单，领圣诞树装饰',
      deco: 'deco-christmas', decoName: '🎄 圣诞树', achName: '圣诞快乐',
      words: fw([['Christmas', '圣诞节'], ['Santa', '圣诞老人'], ['gift', '礼物'], ['tree', '圣诞树'], ['snow', '雪'], ['reindeer', '驯鹿'], ['star', '星星'], ['bell', '铃铛'], ['stocking', '袜子'], ['merry', '快乐的']]) }
  ];
  var FEST_BY_ID = {};
  FESTIVALS.forEach(function (f) { FEST_BY_ID[f.id] = f; });
  var FEST_WORDS_ONLY = { reading: 1, national: 1, halloween: 1, christmas: 1 };
  var FEST_TEACHER = ['Thank you, Miss Li!', 'Happy Teachers\' Day!', 'You are the best!'];
  var FEST_TEACHER_ZH = ['谢谢您，李老师！', '教师节快乐！', '您是最棒的！'];
  var FEST_CHONGYANG = 'I love you, Grandpa and Grandma!';
  var FEST_CHONGYANG_ZH = '我爱你们，爷爷奶奶！';
  var WORD_BY_EN = {};
  WORDS.forEach(function (w) { WORD_BY_EN[w.en] = w; });
  var festTodayOverride = null;
  var festUi = {};

  function festToday() { return festTodayOverride || todayStr(); }
  function festDateFromStr(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function festFmtDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function festAddDays(s, n) { var d = festDateFromStr(s); d.setDate(d.getDate() + n); return festFmtDate(d); }
  function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function festDateOf(f, year) {
    if (f.solar) return year + '-' + pad2(f.solar[0]) + '-' + pad2(f.solar[1]);
    var tbl = LUNAR_FEST_DATES[year];
    if (tbl && tbl[f.lunar]) return tbl[f.lunar];
    var base = (LUNAR_FEST_DATES[2026] || {})[f.lunar] || '2026-01-01';
    return year + base.slice(4);
  }

  function festivalInfoFor(f, year, today) {
    var dayStr = festDateOf(f, year);
    var startStr = festAddDays(dayStr, -(f.before || 0));
    var endStr = festAddDays(dayStr, (f.days || 1) - 1);
    var preStr = festAddDays(startStr, -(f.preheat || 1));
    if (today >= startStr && today <= endStr) {
      return { fest: f, phase: 'on', today: today, year: year, dayStr: dayStr, startStr: startStr, endStr: endStr,
        dayNo: dayDiff(startStr, today) + 1, totalDays: (f.before || 0) + (f.days || 1), daysLeft: dayDiff(today, endStr) };
    }
    if (today >= preStr && today < startStr) {
      return { fest: f, phase: 'pre', today: today, year: year, dayStr: dayStr, startStr: startStr, endStr: endStr,
        daysToStart: dayDiff(today, startStr) };
    }
    return null;
  }

  function currentFestivalInfo() {
    var today = festToday();
    var y = parseInt(today.slice(0, 4), 10);
    var infos = [];
    [y - 1, y, y + 1].forEach(function (yy) {
      FESTIVALS.forEach(function (f) {
        var info = festivalInfoFor(f, yy, today);
        if (info) infos.push(info);
      });
    });
    if (!infos.length) return null;
    var on = infos.filter(function (x) { return x.phase === 'on'; });
    var pool = on.length ? on : infos;
    pool.sort(function (a, b) { return (a.daysToStart || 0) - (b.daysToStart || 0); });
    return pool[0];
  }

  function festAchieved(id) {
    var fs = state.festival && state.festival[id];
    return !!(fs && fs.ach);
  }

  // 取当年节日状态（按年重置，保留已达成成就与植树的树）
  function fstate(id, year) {
    if (!state.festival || typeof state.festival !== 'object') state.festival = {};
    var y = year || parseInt(festToday().slice(0, 4), 10);
    var old = state.festival[id];
    if (!old || typeof old !== 'object' || old.year !== y) {
      var keepAch = !!(old && old.ach);
      var keepTrees = (old && Array.isArray(old.trees)) ? old.trees : [];
      old = { year: y, ach: keepAch };
      if (id === 'tree') old.trees = keepTrees;
      state.festival[id] = old;
    }
    if (id === 'tree') {
      if (!Array.isArray(old.trees)) old.trees = [];
      if (typeof old.drops !== 'number') old.drops = 0;
      if (typeof old.bought !== 'number') old.bought = 0;
      if (typeof old.dropToday !== 'number') old.dropToday = 0;
      if (typeof old.dropDay !== 'string') old.dropDay = '';
    } else if (id === 'spring') {
      if (!old.gift || typeof old.gift !== 'object') old.gift = {};
      if (typeof old.fu !== 'number') old.fu = 0;
      if (typeof old.fuToday !== 'number') old.fuToday = 0;
      if (typeof old.fuAns !== 'number') old.fuAns = 0;
      if (typeof old.fuDay !== 'string') old.fuDay = '';
    } else if (id === 'lantern') {
      if (!Array.isArray(old.solved)) old.solved = [];
      if (typeof old.litToday !== 'number') old.litToday = 0;
      if (typeof old.litDay !== 'string') old.litDay = '';
      if (typeof old.tangyuan !== 'number') old.tangyuan = 0;
      if (typeof old.fedDay !== 'string') old.fedDay = '';
    } else if (id === 'midautumn') {
      if (typeof old.matA !== 'number') old.matA = 0;
      if (typeof old.matB !== 'number') old.matB = 0;
      if (typeof old.matC !== 'number') old.matC = 0;
      if (typeof old.matCount !== 'number') old.matCount = 0;
      if (typeof old.cakes !== 'number') old.cakes = 0;
      if (typeof old.fedDay !== 'string') old.fedDay = '';
    } else if (id === 'dragon') {
      if (typeof old.leaves !== 'number') old.leaves = 0;
      if (typeof old.zongzi !== 'number') old.zongzi = 0;
      if (typeof old.sprintDay !== 'string') old.sprintDay = '';
      if (typeof old.sprintBest !== 'number') old.sprintBest = 0;
      if (typeof old.fedDay !== 'string') old.fedDay = '';
    } else if (id === 'teacher') {
      if (!Array.isArray(old.teacherDone)) old.teacherDone = [];
    } else if (id === 'chongyang') {
      if (typeof old.done !== 'boolean') old.done = false;
    } else if (id === 'newyear') {
      if (typeof old.wish !== 'string') old.wish = '';
      if (typeof old.giftDate !== 'string') old.giftDate = '';
    } else if (id === 'children') {
      if (typeof old.balloon !== 'string') old.balloon = '';
      if (typeof old.doubleUsed !== 'string') old.doubleUsed = '';
    } else if (id === 'labour') {
      if (typeof old.cleaned !== 'boolean') old.cleaned = false;
    }
    if (typeof old.wordsDone !== 'boolean') old.wordsDone = false;
    if (typeof old.wordsBonus !== 'boolean') old.wordsBonus = false;
    return old;
  }

  function grantFestDeco(decoId) {
    if (state.owned.indexOf(decoId) === -1) {
      state.owned.push(decoId);
      renderedSig = null;
      return true;
    }
    return false;
  }

  // 首页节日横幅（预热：还有 N 天；进行中：活动玩法提示）
  function renderFestivalBanner(p, m) {
    var banner = $('festival-banner');
    if (!banner) return;
    var info = currentFestivalInfo();
    if (!info || state.settings.pureMode || m === 'away') { banner.hidden = true; return; }
    var f = info.fest;
    banner.hidden = false;
    $('fest-ico').textContent = f.icon;
    if (info.phase === 'on') {
      $('fest-title').textContent = f.name + ' · 进行中';
      $('fest-sub').textContent = f.banner || f.intro;
    } else {
      $('fest-title').textContent = f.name + ' · 还有 ' + info.daysToStart + ' 天';
      $('fest-sub').textContent = '预热中：' + (f.banner || f.intro);
    }
  }

  // 每日礼物型节日（春节拜年红包 / 元旦红包 / 儿童节气球）——按日期幂等
  function maybeFestivalGift(p) {
    if (state.settings.pureMode) return;
    var info = currentFestivalInfo();
    if (!info || info.phase !== 'on') return;
    var f = info.fest, today = info.today;
    var fs = fstate(f.id, info.year);
    if (f.id === 'spring') {
      if (!fs.gift[today]) {
        var r = Math.random();
        var amt = r < 0.5 ? 5 : (r < 0.85 ? 8 : 10);
        fs.gift[today] = amt;
        state.bones += amt;
        fs.ach = true;
        bubbleSession = { text: '新年快乐！恭喜发财 🧧', until: Date.now() + 8000 };
        saveState();
        showToast('🧧 ' + p.name + '给你拜年啦！红包 +' + amt + ' 🦴');
        checkAchievements();
      }
    } else if (f.id === 'newyear') {
      if (!fs.giftDate) {
        fs.giftDate = today;
        state.bones += 8;
        fs.ach = true;
        grantFestDeco('deco-fireworks');
        bubbleSession = { text: '新年快乐！新的一年也要一起加油 🎆', until: Date.now() + 8000 };
        saveState();
        showToast('🎆 元旦快乐！新年红包 +8 🦴，烟花装饰已放进房间');
        checkAchievements();
      }
    } else if (f.id === 'children') {
      if (!fs.balloon) {
        fs.balloon = today;
        grantFestDeco('deco-balloon');
        bubbleSession = { text: '儿童节快乐！今天背一轮拿双倍骨头 🎈', until: Date.now() + 8000 };
        saveState();
        showToast('🎈 儿童节快乐！送你一个气球装饰');
        checkAchievements();
      }
    }
  }

  // 普通答题答对时的节日掉落（植树露水 / 春节集福 / 中秋材料轮转）
  function festivalOnCorrect(q) {
    if (state.settings.pureMode) return;
    var info = currentFestivalInfo();
    if (!info || info.phase !== 'on') return;
    var f = info.fest, today = info.today;
    var fs = fstate(f.id, info.year);
    if (f.id === 'tree') {
      if (fs.dropDay !== today) { fs.dropDay = today; fs.dropToday = 0; }
      if (fs.dropToday < CFG.FEST_DROP_MAX_DAILY) {
        fs.dropToday++;
        fs.drops = (fs.drops || 0) + 1;
      }
    } else if (f.id === 'spring') {
      if (fs.fuDay !== today) { fs.fuDay = today; fs.fuToday = 0; }
      fs.fuAns = (fs.fuAns || 0) + 1;
      if (fs.fuAns >= 5) {
        fs.fuAns -= 5;
        if (fs.fuToday < 2 && (fs.fu || 0) < 5) {
          fs.fuToday++;
          fs.fu = (fs.fu || 0) + 1;
          if (fs.fu >= 5 && !fs.lantern) {
            fs.lantern = true;
            grantFestDeco('deco-lantern');
            showToast('🏮 集满 5 个福字，换到一盏红灯笼！');
          } else {
            showToast('🧧 集到第 ' + fs.fu + ' 个福字（集满 5 个换红灯笼）');
          }
        }
      }
    } else if (f.id === 'midautumn') {
      var which = (fs.matCount || 0) % 3;
      fs.matCount = (fs.matCount || 0) + 1;
      if (which === 0) fs.matA++;
      else if (which === 1) fs.matB++;
      else fs.matC++;
    }
  }

  // 普通轮次结算时的节日奖励（目前：儿童节双倍骨头，每年 1 次）
  function festivalRoundBonus(bones) {
    if (state.settings.pureMode) return 0;
    var info = currentFestivalInfo();
    if (!info || info.phase !== 'on') return 0;
    var f = info.fest;
    var fs = fstate(f.id, info.year);
    if (f.id === 'children' && !fs.doubleUsed) {
      fs.doubleUsed = info.today;
      fs.ach = true;
      return bones;
    }
    return 0;
  }

  // 节日词小测 / 龙舟冲刺轮的答题反馈（不写 SRS、不占每日任务、不推疗程）
  function applyFestRoundFeedback(q, correct, seq, srcEl) {
    revealAnswer(q);
    if (correct) {
      round.combo = (round.combo || 0) + 1;
      if (round.combo > (round.maxCombo || 0)) round.maxCombo = round.combo;
      round.correct++;
      SND.correct(round.combo);
      burstAt(studyPointOf(srcEl), 'ok');
      buddyReact(true);
      if (['pic2en', 'en2pic', 'pic2spell', 'match'].indexOf(q.type) === -1) showStudyBg(q.word);
      if (round.isSprint) {
        $('feedback').textContent = '🐉 答对啦！龙舟前进一格！';
      } else {
        $('feedback').textContent = '🎉 答对啦！' + q.word.en + ' = ' + q.word.zh;
      }
      $('feedback').className = 'feedback ok';
    } else {
      round.combo = 0;
      SND.wrong();
      burstAt(studyPointOf(srcEl), 'no');
      buddyReact(false);
      $('feedback').textContent = q.feedbackNo || ('没关系，记住它！ ' + q.word.en + ' = ' + q.word.zh);
      $('feedback').className = 'feedback no';
    }
    saveState();
    var holdMs = correct ? (CFG.HOLD_CORRECT_MS + 150) : CFG.HOLD_WRONG_MS;
    setTimeout(function () {
      if (!round || round.seq !== seq) return;
      round.idx++;
      round.locked = false;
      if (round.idx >= round.qs.length) finishRound();
      else renderQuestion();
    }, holdMs);
  }

  var FEST_WISHES = ['每天背一轮单词', '学会 100 个单词', '每天照顾好宠物'];

  function openFestival() {
    var info = currentFestivalInfo();
    if (!info) { showToast('现在没有节日活动，下次节日再来玩吧～'); return; }
    maybeFestivalGift(curPet());
    festUi = { picked: [] };
    $('festival').hidden = false;
    renderFestival();
  }

  function renderFestival() {
    var box = $('festival-body');
    if (!box) return;
    var info = currentFestivalInfo();
    if (!info) { box.innerHTML = '<div class="fest-empty">现在没有节日活动，下次节日再来玩吧～</div>'; return; }
    var f = info.fest;
    var fs = fstate(f.id, info.year);
    if (!festUi || typeof festUi !== 'object') festUi = { picked: [] };
    var status = info.phase === 'on'
      ? ('第 ' + info.dayNo + ' / ' + info.totalDays + ' 天 · 到 ' + info.endStr.slice(5) + ' 结束')
      : ('还有 ' + info.daysToStart + ' 天开始（' + info.startStr.slice(5) + ' 开始）');
    var html = '<div class="fest-hero">' +
      '<div class="fest-hero-ico">' + f.icon + '</div>' +
      '<div class="fest-hero-main"><div class="fest-hero-name">' + escHtml(f.name) + '</div>' +
      '<div class="fest-hero-status">' + status + '</div></div></div>' +
      '<div class="fest-intro">' + escHtml(f.intro) + '</div>';
    if (info.phase === 'pre') {
      html += '<div class="fest-pre">⏳ 活动还没开始，先点下面的节日词听一听发音吧～</div>';
    } else {
      html += renderFestMain(f, fs, info);
    }
    html += renderFestWords(f, fs, info);
    html += '<div class="fest-reward-note">🎁 限定奖励：房间装饰「' + escHtml(f.decoName) + '」+ 成就「' + escHtml(f.achName) + '」' +
      (fs.ach ? ' <b class="fest-done">已达成 ✓</b>' : '') + '</div>';
    box.innerHTML = html;
  }

  function renderFestMain(f, fs, info) {
    if (f.id === 'tree') return renderFestTree(fs, info);
    if (f.id === 'spring') return renderFestSpring(fs, info);
    if (f.id === 'lantern') return renderFestLantern(fs, info);
    if (f.id === 'midautumn') return renderFestMidautumn(fs, info);
    if (f.id === 'dragon') return renderFestDragon(fs, info);
    if (f.id === 'labour') return renderFestLabour(fs, info);
    if (f.id === 'children') return renderFestChildren(fs, info);
    if (f.id === 'teacher') return renderFestTeacher(fs, info);
    if (f.id === 'newyear') return renderFestNewyear(fs, info);
    if (f.id === 'chongyang') return renderFestChongyang(fs, info);
    var html = '<div class="fest-card"><div class="fest-card-title">' + f.icon + ' 学习节日词单</div>' +
      '<div class="fest-tip">' + (fs.wordsDone ? '✅ 已经学完节日词单，奖励已领到～' : '做对下面的 5 题节日词小测（答对 4 题过关），就能领到限定装饰「' + escHtml(f.decoName) + '」和成就「' + escHtml(f.achName) + '」！') + '</div></div>';
    return html;
  }

  function renderFestWords(f, fs, info) {
    var html = '<div class="fest-card fest-words"><div class="fest-card-title">📖 节日词单（点单词可听发音）</div><div class="fest-word-grid">';
    (f.words || []).forEach(function (w) {
      html += '<button class="fest-word" type="button" data-act="speak" data-en="' + escHtml(w.en) + '"><b>' + escHtml(w.en) + '</b><span>' + escHtml(w.zh) + '</span></button>';
    });
    html += '</div>';
    if (info.phase === 'on') {
      html += '<button class="fest-btn wide" type="button" data-act="word-quiz" data-fest="' + f.id + '">🎯 节日词小测（5 题）' +
        (fs.wordsDone ? ' · 已完成 ✓（可再练）' : ' · 答对 4 题过关 +5 🦴') + '</button>';
    } else {
      html += '<div class="fest-tip">活动开始后才能做节日词小测哦～</div>';
    }
    html += '</div>';
    return html;
  }

  // ---------- 植树节 ----------
  function renderFestTree(fs, info) {
    var today = info.today;
    var nextCost = fs.bought === 0 ? 20 : 40;
    var dropToday = fs.dropDay === today ? fs.dropToday : 0;
    var html = '<div class="fest-card fest-garden">';
    html += '<div class="fest-row"><span>💧 露水：<b>' + (fs.drops || 0) + '</b> 滴</span><span class="fest-sub">今日答题得露水 ' + dropToday + ' / ' + CFG.FEST_DROP_MAX_DAILY + '</span></div>';
    html += '<div class="fest-trees">';
    if (!fs.trees.length) html += '<div class="fest-empty-small">还没有树苗，用骨头买一棵种下吧 🌱</div>';
    fs.trees.forEach(function (t, i) {
      var d = t.drops || 0;
      var matured = d >= 20;
      var stage = matured ? '🌳' : (d >= 15 ? '🌳' : (d >= 10 ? '🪴' : (d >= 5 ? '🌿' : '🌱')));
      html += '<div class="fest-tree' + (matured ? ' mature' : '') + '">' +
        '<div class="ft-emoji">' + stage + (matured ? '✨' : '') + '</div>' +
        '<div class="ft-info"><div class="ft-name">树苗 #' + (i + 1) + (matured ? ' · 已长成大树' : '') + '</div>' +
        '<div class="ft-prog"><span class="ft-bar"><i style="width:' + Math.min(100, d / 20 * 100) + '%"></i></span><span>' + Math.min(d, 20) + ' / 20 滴</span></div></div>' +
        '<div class="ft-acts">' +
        (matured ? '' : '<button class="fest-btn small" type="button" data-act="water" data-idx="' + i + '"' + ((fs.drops || 0) < 1 ? ' disabled' : '') + '>💧 浇 1 滴</button>' +
          '<button class="fest-btn small ghost" type="button" data-act="water-all" data-idx="' + i + '"' + ((fs.drops || 0) < 1 ? ' disabled' : '') + '>全浇</button>') +
        '</div></div>';
    });
    html += '</div>';
    html += '<div class="fest-row space"><button class="fest-btn" type="button" data-act="buy-tree"' +
      ((state.bones < nextCost || fs.bought >= 3) ? ' disabled' : '') + '>' +
      (fs.bought >= 3 ? '今年已种 3 棵树苗' : ('🌱 买树苗（' + nextCost + ' 🦴）')) + '</button>' +
      '<span class="fest-sub">今年已种 ' + fs.bought + ' / 3 棵</span></div>';
    html += '<div class="fest-tip">每答对 1 个单词得 1 滴露水（每天最多 ' + CFG.FEST_DROP_MAX_DAILY + ' 滴）；每 5 滴长一个阶段，20 滴长成大树！成熟奖励 +50 🦴 和房间装饰 🌳。</div>';
    html += '</div>';
    return html;
  }

  // ---------- 春节 ----------
  function renderFestSpring(fs, info) {
    var giftToday = fs.gift[info.today];
    var fu = fs.fu || 0;
    var html = '<div class="fest-card"><div class="fest-card-title">🧧 每日拜年红包</div>';
    if (giftToday) html += '<div class="fest-ok">今日已领到拜年红包 +' + giftToday + ' 🦴，明天再来拜年吧～</div>';
    else html += '<button class="fest-btn wide" type="button" data-act="gift">🧧 领拜年红包（5 / 8 / 10 🦴）</button>';
    html += '</div><div class="fest-card"><div class="fest-card-title">福字收集（集满 5 个换红灯笼）</div><div class="fest-fu-row">';
    for (var i = 0; i < 5; i++) html += '<span class="fest-fu' + (i < fu ? ' on' : '') + '">福</span>';
    html += '</div><div class="fest-sub">已集 ' + fu + ' / 5 个 · 今日已得 ' + (fs.fuDay === info.today ? fs.fuToday : 0) + ' / 2 个 · 本组进度 ' + fs.fuAns + ' / 5 题</div>';
    html += '<div class="fest-tip">活动期每答对 5 题得 1 个「福」字（每天最多 2 个），集满 5 个换一盏房间红灯笼 🏮' + (fs.lantern ? '（已换到 ✓）' : '') + '。</div></div>';
    return html;
  }

  // ---------- 元宵节 ----------
  function pickLanternRiddle(fs) {
    var solved = fs.solved || [];
    var cands = (LESSON.riddles || []).filter(function (r) { return solved.indexOf(r.ans) === -1 && WORD_BY_EN[r.ans]; });
    if (!cands.length) return null;
    return cands[Math.floor(Math.random() * cands.length)];
  }

  function renderFestLantern(fs, info) {
    var solved = fs.solved || [];
    var lit = Math.min(5, solved.length);
    var html = '<div class="fest-card"><div class="fest-card-title">🏮 猜英文灯谜，点亮 5 盏灯笼</div><div class="fest-lantern-row">';
    for (var i = 0; i < 5; i++) html += '<span class="fest-lantern' + (i < lit ? ' on' : '') + '">🏮</span>';
    html += '</div>';
    if (lit >= 5) {
      html += '<div class="fest-ok">5 盏灯笼全亮啦！获得 🏮 红灯笼装饰 + 一碗汤圆 🥣</div>';
    } else if ((fs.litToday || 0) >= 5 && fs.litDay === info.today) {
      html += '<div class="fest-tip">今天的 5 条灯谜已经猜完啦，明天再来～</div>';
    } else {
      if (!festUi.riddle || solved.indexOf(festUi.riddle.ans) !== -1) festUi.riddle = pickLanternRiddle(fs);
      var r = festUi.riddle;
      if (r) {
        var word = WORD_BY_EN[r.ans];
        var opts = word ? makeOptions(word, 'en', true) : [r.ans];
        html += '<div class="fest-riddle"><div class="fest-riddle-text">🔍 ' + escHtml(r.en) + '</div><div class="fest-riddle-zh">' + escHtml(r.zh) + '</div></div><div class="fest-opt-grid">';
        opts.forEach(function (o) { html += '<button class="fest-opt" type="button" data-act="lantern-opt" data-en="' + escHtml(o) + '">' + escHtml(o) + '</button>'; });
        html += '</div><div class="fest-tip">答对 1 条点亮 1 盏灯笼（+2 🦴），每天最多猜 5 条；答错可以再想想～</div>';
      } else {
        html += '<div class="fest-tip">谜语都猜完啦～</div>';
      }
    }
    html += '<div class="fest-row space"><span>🥣 汤圆：<b>' + (fs.tangyuan || 0) + '</b> 碗</span>' +
      '<button class="fest-btn small" type="button" data-act="feed-tangyuan"' + ((fs.tangyuan || 0) < 1 || fs.fedDay === info.today ? ' disabled' : '') + '>喂汤圆（心情 +15）</button></div>';
    html += '</div>';
    return html;
  }

  // ---------- 中秋节 ----------
  function renderFestMidautumn(fs, info) {
    var html = '<div class="fest-card"><div class="fest-card-title">🥮 做月饼（三种材料各 1 份）</div>';
    html += '<div class="fest-mats">' +
      '<span class="fest-mat">🌾 面粉 <b>' + fs.matA + '</b></span>' +
      '<span class="fest-mat">🍬 馅料 <b>' + fs.matB + '</b></span>' +
      '<span class="fest-mat">🔲 模具 <b>' + fs.matC + '</b></span>' +
      '<span class="fest-mat">🥮 月饼 <b>' + fs.cakes + '</b></span></div>';
    html += '<div class="fest-row space"><button class="fest-btn" type="button" data-act="make-mooncake"' + ((fs.matA < 1 || fs.matB < 1 || fs.matC < 1) ? ' disabled' : '') + '>🥮 做一个月饼</button>' +
      '<button class="fest-btn" type="button" data-act="feed-mooncake"' + ((fs.cakes || 0) < 1 || fs.fedDay === info.today ? ' disabled' : '') + '>喂宠物月饼（心情 +15）</button></div>';
    html += '<div class="fest-tip">活动期每答对 1 个单词，按顺序得 1 份材料（面粉 → 馅料 → 模具 轮流）；做成月饼喂给宠物，心情 +15 不会吃撑，每天 1 次。喂过月饼就能拿到房间月亮挂饰 🌕。</div></div>';
    return html;
  }

  // ---------- 端午节 ----------
  function renderFestDragon(fs, info) {
    var doneToday = fs.sprintDay === info.today;
    var html = '<div class="fest-card"><div class="fest-card-title">🐉 龙舟冲刺（不限时 10 题）</div>';
    html += '<div class="fest-sub">今日最好：答对 ' + (fs.sprintBest || 0) + ' / 10 题（每天 1 次免费冲刺）</div>';
    html += '<button class="fest-btn wide" type="button" data-act="sprint"' + (doneToday ? ' disabled' : '') + '>' +
      (doneToday ? '今天已经冲刺过啦，明天再来 🚣' : '🐉 开始龙舟冲刺') + '</button>';
    html += '<div class="fest-tip">答对 1 题龙舟前进一格，答对 8 题过关 → 房间装饰 🐉 龙舟 + 成就；每答对 3 题得 1 片粽叶，3 片粽叶包 1 个粽子喂宠物（心情 +15，每天 1 次）。</div></div>';
    html += '<div class="fest-card"><div class="fest-card-title">🍙 包粽子</div>';
    html += '<div class="fest-mats"><span class="fest-mat">🍃 粽叶 <b>' + fs.leaves + '</b></span><span class="fest-mat">🍙 粽子 <b>' + fs.zongzi + '</b></span></div>';
    html += '<div class="fest-row space"><button class="fest-btn" type="button" data-act="make-zongzi"' + (fs.leaves < 3 ? ' disabled' : '') + '>🍙 用 3 片粽叶包粽子</button>' +
      '<button class="fest-btn" type="button" data-act="feed-zongzi"' + ((fs.zongzi || 0) < 1 || fs.fedDay === info.today ? ' disabled' : '') + '>喂宠物粽子（心情 +15）</button></div>';
    html += '</div>';
    return html;
  }

  // ---------- 劳动节 ----------
  function renderFestLabour(fs, info) {
    var p = curPet();
    var html = '<div class="fest-card"><div class="fest-card-title">🧹 帮宠物大扫除</div>';
    html += '<div class="fest-mats"><span class="fest-mat">🧼 清洁度 <b>' + Math.round(p.clean) + '</b> / 100</span></div>';
    html += '<button class="fest-btn wide" type="button" data-act="labour"' + (fs.cleaned ? ' disabled' : '') + '>' +
      (fs.cleaned ? '今天已经打扫得干干净净 ✓' : '🧹 大扫除（清洁度拉满 100）') + '</button>';
    html += '<div class="fest-tip">劳动最光荣！打扫完房间焕然一新，还能拿到 🧹 小扫把装饰和「劳动小能手」成就（每年 1 次）。</div></div>';
    return html;
  }

  // ---------- 儿童节 ----------
  function renderFestChildren(fs, info) {
    var html = '<div class="fest-card"><div class="fest-card-title">🎈 儿童节礼物</div>';
    html += '<div class="fest-ok">' + (fs.balloon ? '气球装饰已送到房间 🎈' : '打开活动页就送气球装饰 🎈') + '</div>';
    html += '<div class="fest-row space"><span>🦴 双倍骨头：<b>' + (fs.doubleUsed ? '今天已领 ✓' : '未领') + '</b></span>' +
      (fs.doubleUsed ? '' : '<button class="fest-btn small" type="button" data-act="gift">🎈 领气球</button>') + '</div>';
    html += '<div class="fest-tip">今天去背一轮单词（5 题），结算时骨头会翻倍（一年 1 次），还能拿到「儿童节快乐」成就！</div></div>';
    return html;
  }

  // ---------- 教师节 ----------
  function renderFestTeacher(fs, info) {
    if (!festUi.order) {
      festUi.order = FEST_TEACHER.map(function (s, si) {
        var chunks = s.split(' ');
        var idxs = chunks.map(function (_, i) { return i; });
        var done = !!(fs.teacherDone && fs.teacherDone[si]);
        if (!done) {
          shuffle(idxs);
          if (idxs.join(',') === chunks.map(function (_, i) { return i; }).join(',')) idxs.push(idxs.shift());
        }
        return idxs;
      });
    }
    if (!Array.isArray(festUi.picked) || festUi.picked.length !== 3) festUi.picked = [[], [], []];
    var html = '<div class="fest-card"><div class="fest-card-title">💐 拼出三句英文祝福，做成贺卡</div>';
    FEST_TEACHER.forEach(function (s, si) {
      var chunks = s.split(' ');
      var done = !!(fs.teacherDone && fs.teacherDone[si]);
      var picked = festUi.picked[si] || [];
      html += '<div class="fest-sent' + (done ? ' done' : '') + '">';
      html += '<div class="fest-sent-zh">' + (done ? '✅ ' : '') + FEST_TEACHER_ZH[si] + '</div>';
      html += '<div class="fest-slot' + (picked.length ? '' : ' empty') + '">' + (done ? chunks.join(' ') : (picked.length ? picked.map(function (ci) { return chunks[ci]; }).join(' ') : '点下面的词块排成一句话…')) + '</div>';
      if (!done) {
        html += '<div class="fest-chunks">';
        var used = picked;
        festUi.order[si].forEach(function (orig) {
          var u = used.indexOf(orig) !== -1;
          html += '<button class="chunk-tile" type="button" data-act="teacher-tile" data-si="' + si + '" data-ci="' + orig + '"' + (u ? ' disabled' : '') + '>' + escHtml(chunks[orig]) + '</button>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    var allDone = fs.teacherDone && fs.teacherDone.length >= 3 && fs.teacherDone[0] && fs.teacherDone[1] && fs.teacherDone[2];
    if (allDone) html += '<div class="fest-card-inside">🎉 三句祝福拼好啦！贺卡做好啦，可以拿去给老师看：<br><b>Thank you! Happy Teachers\' Day!</b></div>';
    html += '<div class="fest-tip">按正确顺序点词块（点错会重置这一句哦）。三句都拼对 → 奖励 +10 🦴 + 💐 花束装饰 + 成就。</div></div>';
    return html;
  }

  // ---------- 重阳节 ----------
  function renderFestChongyang(fs, info) {
    if (!festUi.order) {
      var chunks = FEST_CHONGYANG.split(' ');
      var idxs = chunks.map(function (_, i) { return i; });
      if (!fs.done) {
        shuffle(idxs);
        if (idxs.join(',') === chunks.map(function (_, i) { return i; }).join(',')) idxs.push(idxs.shift());
      }
      festUi.order = idxs;
    }
    if (!Array.isArray(festUi.picked)) festUi.picked = [];
    var parts = FEST_CHONGYANG.split(' ');
    var done = !!fs.done;
    var picked = festUi.picked || [];
    var html = '<div class="fest-card"><div class="fest-card-title">🍂 给爷爷奶奶拼一句祝福</div><div class="fest-sent' + (done ? ' done' : '') + '">';
    html += '<div class="fest-sent-zh">' + (done ? '✅ ' : '') + FEST_CHONGYANG_ZH + '</div>';
    html += '<div class="fest-slot' + (picked.length ? '' : ' empty') + '">' + (done ? parts.join(' ') : (picked.length ? picked.map(function (ci) { return parts[ci]; }).join(' ') : '点下面的词块排成一句话…')) + '</div>';
    if (!done) {
      html += '<div class="fest-chunks">';
      festUi.order.forEach(function (orig) {
        var u = picked.indexOf(orig) !== -1;
        html += '<button class="chunk-tile" type="button" data-act="chongyang-tile" data-ci="' + orig + '"' + (u ? ' disabled' : '') + '>' + escHtml(parts[orig]) + '</button>';
      });
      html += '</div>';
    }
    html += '<div class="fest-tip">按正确顺序点词块，拼出「' + FEST_CHONGYANG_ZH + '」。拼对 → 奖励 +10 🦴 + 🍂 落叶装饰 + 成就。</div></div>';
    return html;
  }

  // ---------- 元旦（年度报告 + 愿望） ----------
  function renderFestNewyear(fs, info) {
    var pet = curPet();
    var html = '<div class="fest-card"><div class="fest-card-title">🎆 新年红包</div>';
    if (fs.giftDate) html += '<div class="fest-ok">已领到新年红包 +8 🦴，烟花装饰 🎆 已放进房间～</div>';
    else html += '<button class="fest-btn wide" type="button" data-act="gift">🎆 领新年红包（+8 🦴）</button>';
    html += '</div><div class="fest-card"><div class="fest-card-title">📊 我的年度学习报告</div><div class="fest-report">' +
      '<div class="fest-stat"><span>📚 学会的单词</span><b>' + learnedCount() + ' 个</b></div>' +
      '<div class="fest-stat"><span>📖 背单词轮数</span><b>' + state.stats.rounds + ' 轮</b></div>' +
      '<div class="fest-stat"><span>✅ 累计答对</span><b>' + state.stats.totalCorrect + ' 题</b></div>' +
      '<div class="fest-stat"><span>🔥 最长连续打卡</span><b>' + (state.streak.best || 0) + ' 天</b></div>' +
      '<div class="fest-stat"><span>🐾 最爱的伙伴</span><b>' + speciesOf(pet).icon + ' ' + escHtml(pet.name) + ' Lv.' + pet.level + '</b></div>' +
      '</div></div><div class="fest-card"><div class="fest-card-title">🌟 新年愿望（选 1 个）</div><div class="fest-wish-row">';
    FEST_WISHES.forEach(function (w) {
      html += '<button class="fest-wish' + (fs.wish === w ? ' on' : '') + '" type="button" data-act="wish" data-w="' + escHtml(w) + '">' + (fs.wish === w ? '✓ ' : '') + escHtml(w) + '</button>';
    });
    html += '</div>';
    if (fs.wish) html += '<div class="fest-ok">今年的愿望记下啦：' + escHtml(fs.wish) + '</div>';
    html += '<div class="fest-tip">元旦活动期间领红包、写愿望就能拿到 🎆 烟花装饰和「新年新气象」成就。</div></div>';
    return html;
  }

  // ---------- 节日弹层：事件委派 ----------
  function onFestivalClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act');
    if (act === 'speak') { speak(el.getAttribute('data-en')); return; }
    if (act === 'buy-tree') { festBuyTree(); return; }
    if (act === 'water') { festWater(parseInt(el.getAttribute('data-idx'), 10), false); return; }
    if (act === 'water-all') { festWater(parseInt(el.getAttribute('data-idx'), 10), true); return; }
    if (act === 'gift') { maybeFestivalGift(curPet()); saveState(); renderHome(); renderFestival(); return; }
    if (act === 'lantern-opt') { festLanternAnswer(el.getAttribute('data-en')); return; }
    if (act === 'feed-tangyuan') { festFeedTreat('tangyuan'); return; }
    if (act === 'make-mooncake') { festMakeMooncake(); return; }
    if (act === 'feed-mooncake') { festFeedTreat('mooncake'); return; }
    if (act === 'sprint') { festStartSprint(); return; }
    if (act === 'make-zongzi') { festMakeZongzi(); return; }
    if (act === 'feed-zongzi') { festFeedTreat('zongzi'); return; }
    if (act === 'labour') { festLabourClean(); return; }
    if (act === 'teacher-tile') { festTeacherClick(parseInt(el.getAttribute('data-si'), 10), parseInt(el.getAttribute('data-ci'), 10)); return; }
    if (act === 'chongyang-tile') { festChongyangClick(parseInt(el.getAttribute('data-ci'), 10)); return; }
    if (act === 'wish') { festChooseWish(el.getAttribute('data-w')); return; }
    if (act === 'word-quiz') { startFestWordRound(el.getAttribute('data-fest')); return; }
  }

  function festOnInfo() {
    var info = currentFestivalInfo();
    if (!info || info.phase !== 'on') return null;
    return info;
  }

  // ---------- 植树节玩法 ----------
  function festBuyTree() {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'tree') return;
    var fs = fstate('tree', info.year);
    if (fs.bought >= 3) { showToast('今年已经种了 3 棵树苗啦，明年再种吧～'); return; }
    var cost = fs.bought === 0 ? 20 : 40;
    if (state.bones < cost) { showToast('骨头不够啦，去背单词赚 🦴 吧～'); return; }
    state.bones -= cost;
    fs.bought++;
    fs.trees.push({ drops: 0 });
    SND.buy();
    saveState();
    showToast('🌱 种下一棵小树苗！背单词得露水，给它浇水吧');
    renderHome(); renderFestival();
  }

  function festWater(idx, all) {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'tree') return;
    var fs = fstate('tree', info.year);
    var t = fs.trees[idx];
    if (!t) return;
    if ((t.drops || 0) >= 20) { renderFestival(); return; }
    if ((fs.drops || 0) < 1) { showToast('还没有露水，去背单词攒露水吧 💧'); return; }
    var use = all ? Math.min(fs.drops, 20 - t.drops) : 1;
    fs.drops -= use;
    t.drops = (t.drops || 0) + use;
    SND.drink();
    if (t.drops >= 20) {
      if (!fs.treeDone) {
        fs.treeDone = true;
        state.bones += 50;
        grantFestDeco('deco-tree');
        fs.ach = true;
        saveState();
        showToast('🌳 小树长成大树啦！奖励 +50 🦴，房间多了棵大树');
        checkAchievements();
      } else {
        saveState();
        showToast('🌳 这棵树也长成大树啦！');
      }
    } else {
      saveState();
    }
    renderHome(); renderFestival();
  }

  // ---------- 元宵灯谜 / 节日食物 ----------
  function festLanternAnswer(en) {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'lantern') return;
    var fs = fstate('lantern', info.year);
    var r = festUi.riddle;
    if (!r) return;
    if (en !== r.ans) { SND.wrong(); showToast('不对哦，再想想～'); return; }
    if (fs.solved.indexOf(r.ans) === -1) fs.solved.push(r.ans);
    if (fs.litDay !== info.today) { fs.litDay = info.today; fs.litToday = 0; }
    fs.litToday++;
    state.bones += 2;
    SND.correct(1);
    festUi.riddle = null;
    if (fs.solved.length >= 5 && !fs.ach) {
      grantFestDeco('deco-lantern');
      fs.tangyuan = (fs.tangyuan || 0) + 1;
      fs.ach = true;
      showToast('🏮 5 盏灯笼全亮！获得红灯笼装饰 + 一碗汤圆');
    } else {
      showToast('🏮 猜对啦！' + r.ans + ' · 点亮一盏灯笼 +2 🦴');
    }
    saveState();
    checkAchievements();
    renderHome(); renderFestival();
  }

  // 节日食物：汤圆 / 月饼 / 粽子（心情 +15，不吃撑，每天 1 次）
  function festFeedTreat(kind) {
    var info = festOnInfo();
    if (!info) return;
    var fs = fstate(info.fest.id, info.year);
    if (fs.fedDay === info.today) { showToast('今天已经吃过啦，明天再吃吧～'); return; }
    if (kind === 'tangyuan') {
      if ((fs.tangyuan || 0) < 1) return;
      fs.tangyuan--;
    } else if (kind === 'mooncake') {
      if ((fs.cakes || 0) < 1) return;
      fs.cakes--;
    } else if (kind === 'zongzi') {
      if ((fs.zongzi || 0) < 1) return;
      fs.zongzi--;
    }
    fs.fedDay = info.today;
    var p = curPet();
    p.mood = clampMood(p.mood + 15);
    var label = kind === 'tangyuan' ? '🥣 汤圆' : (kind === 'mooncake' ? '🥮 月饼' : '🍙 粽子');
    SND.feed();
    heartsAround(4, ['💖', '✨']);
    if (kind === 'mooncake' && !fs.ach) {
      fs.ach = true;
      grantFestDeco('deco-moon');
      showToast(label + '真好吃！' + p.name + '心情 +15，拿到房间月亮挂饰 🌕');
    } else {
      showToast(label + '真好吃！' + p.name + '心情 +15 💖');
    }
    saveState();
    checkAchievements();
    renderHome(); renderFestival();
  }

  // ---------- 中秋做月饼 ----------
  function festMakeMooncake() {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'midautumn') return;
    var fs = fstate('midautumn', info.year);
    if (fs.matA < 1 || fs.matB < 1 || fs.matC < 1) return;
    fs.matA--; fs.matB--; fs.matC--;
    fs.cakes++;
    SND.feed();
    saveState();
    showToast('🥮 做好了一个月饼！快喂给宠物吧');
    renderHome(); renderFestival();
  }

  // ---------- 端午龙舟冲刺 ----------
  function festStartSprint() {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'dragon') return;
    var fs = fstate('dragon', info.year);
    if (fs.sprintDay === info.today) { showToast('今天的龙舟冲刺已经划过啦，明天再来～'); return; }
    fs.sprintDay = info.today;
    saveState();
    tick();
    roundSeq++;
    var pool = activePool().slice();
    if (pool.length < 10) pool = WORDS.slice();
    shuffle(pool);
    var types = ['en2zh', 'zh2en', 'pic2en', 'en2pic'];
    round = {
      seq: roundSeq, qs: [], idx: 0, correct: 0, combo: 0, maxCombo: 0, locked: false,
      typeCounts: {}, hardCount: 0, wasAway: false, isSprint: true
    };
    var n = 0;
    for (var i = 0; i < pool.length && n < 10; i++) {
      var w = pool[i];
      var t = types[n % types.length];
      if ((t === 'pic2en' || t === 'en2pic') && !hasPicWord(w)) t = (n % 2 === 0) ? 'en2zh' : 'zh2en';
      var q = buildQuestion(w, t);
      round.qs.push(q);
      noteRoundType(q.type, 1);
      n++;
    }
    $('festival').hidden = true;
    showScreen('study');
    renderQuestion();
  }

  function finishSprintRound() {
    var r = round;
    var total = r.qs.length, correct = r.correct;
    var info = currentFestivalInfo();
    var year = info ? info.year : parseInt(festToday().slice(0, 4), 10);
    var fs = fstate('dragon', year);
    var bones = correct * CFG.BONES_PER_CORRECT;
    state.bones += bones;
    fs.sprintBest = Math.max(fs.sprintBest || 0, correct);
    var leaves = Math.floor(correct / 3);
    fs.leaves = (fs.leaves || 0) + leaves;
    var pass = correct >= 8;
    if (pass && !fs.ach) {
      fs.ach = true;
      grantFestDeco('deco-dragon');
    }
    saveState();
    checkAchievements();
    $('result-stars').textContent = new Array(correct + 1).join('⭐') + new Array(total - correct + 1).join('☆');
    $('result-stars').style.fontSize = '20px';
    document.querySelector('.result-title').textContent = '龙舟冲刺完成！';
    $('result-score').textContent = '答对 ' + correct + ' / ' + total + ' 题';
    $('result-bones').textContent = '+' + bones;
    $('result-xp').textContent = '+0';
    var recEl = $('result-recalled');
    if (recEl) recEl.hidden = true;
    var rEmojiEl = document.querySelector('.result-emoji');
    if (rEmojiEl) rEmojiEl.textContent = pass ? '🐉' : '🚣';
    $('result-extra').textContent = pass ? '🐉 龙舟冲刺过关！获得 🐉 龙舟装饰' : '🐉 答对 8 题就能过关，明天再来冲刺吧～';
    $('result-extra').classList.toggle('levelup', !!pass);
    $('result-hint').textContent = '🐉 龙舟冲刺：答对 ' + correct + ' / ' + total + ' 题 · 粽叶 +' + leaves + (leaves ? '' : '（答对 3 题得 1 片粽叶）') +
      (pass ? ' · 成就「龙舟小桨手」已达成' : '');
    showScreen('result');
    if (pass) { SND.win(); if (correct === total) confetti(); }
  }

  function festMakeZongzi() {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'dragon') return;
    var fs = fstate('dragon', info.year);
    if (fs.leaves < 3) return;
    fs.leaves -= 3;
    fs.zongzi = (fs.zongzi || 0) + 1;
    SND.buy();
    saveState();
    showToast('🍙 包好了一个粽子！喂给宠物吧');
    renderHome(); renderFestival();
  }

  // ---------- 劳动节大扫除 ----------
  function festLabourClean() {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'labour') return;
    var fs = fstate('labour', info.year);
    if (fs.cleaned) return;
    var p = curPet();
    p.clean = 100;
    fs.cleaned = true;
    fs.ach = true;
    grantFestDeco('deco-broom');
    SND.bath();
    saveState();
    showToast('🧹 大扫除完成！' + p.name + '干干净净，拿到 🧹 小扫把装饰');
    checkAchievements();
    renderHome(); renderFestival();
  }

  // ---------- 教师节 / 重阳节：词块排序 ----------
  function festTeacherClick(si, ci) {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'teacher') return;
    var fs = fstate('teacher', info.year);
    if (fs.teacherDone[si]) return;
    if (!Array.isArray(festUi.picked) || festUi.picked.length !== 3) festUi.picked = [[], [], []];
    if (!Array.isArray(festUi.picked[si])) festUi.picked[si] = [];
    var picked = festUi.picked[si];
    var chunks = FEST_TEACHER[si].split(' ');
    if (ci !== picked.length) {
      festUi.picked[si] = [];
      SND.wrong();
      showToast('顺序不太对，再试试～');
      renderFestival();
      return;
    }
    festUi.picked[si] = picked.concat([ci]);
    if (festUi.picked[si].length === chunks.length) {
      fs.teacherDone[si] = true;
      festUi.picked[si] = [];
      SND.correct(1);
      if (fs.teacherDone[0] && fs.teacherDone[1] && fs.teacherDone[2]) {
        fs.ach = true;
        grantFestDeco('deco-flower');
        state.bones += 10;
        showToast('💐 三句祝福拼好啦！贺卡做好啦，奖励 +10 🦴 和 💐 花束装饰');
        checkAchievements();
      } else {
        showToast('✅ 拼好一句啦！继续下一句～');
      }
      saveState();
      renderHome();
    }
    renderFestival();
  }

  function festChongyangClick(ci) {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'chongyang') return;
    var fs = fstate('chongyang', info.year);
    if (fs.done) return;
    if (!Array.isArray(festUi.picked)) festUi.picked = [];
    var picked = festUi.picked;
    var parts = FEST_CHONGYANG.split(' ');
    if (ci !== picked.length) {
      festUi.picked = [];
      SND.wrong();
      showToast('顺序不太对，再试试～');
      renderFestival();
      return;
    }
    festUi.picked = picked.concat([ci]);
    if (festUi.picked.length === parts.length) {
      fs.done = true;
      fs.ach = true;
      grantFestDeco('deco-leaf');
      state.bones += 10;
      festUi.picked = [];
      SND.correct(1);
      showToast('🍂 祝福拼好啦！爷爷奶奶一定很开心 +10 🦴 和 🍂 落叶装饰');
      saveState();
      checkAchievements();
      renderHome();
    }
    renderFestival();
  }

  // ---------- 元旦愿望 ----------
  function festChooseWish(w) {
    var info = festOnInfo();
    if (!info || info.fest.id !== 'newyear') return;
    if (FEST_WISHES.indexOf(w) === -1) return;
    var fs = fstate('newyear', info.year);
    fs.wish = w;
    saveState();
    showToast('🌟 新年愿望记下啦：' + w);
    renderFestival();
  }

  // ---------- 节日词小测（5 题，走 study 屏，不占 SRS / 每日任务） ----------
  function startFestWordRound(festId) {
    var f = FEST_BY_ID[festId];
    if (!f) return;
    var info = festOnInfo();
    if (!info || info.fest.id !== festId) { showToast('节日活动还没开始哦～'); return; }
    if (!f.words || !f.words.length) return;
    tick();
    roundSeq++;
    var picked = [];
    for (var i = 0; i < 5; i++) picked.push(f.words[i % f.words.length]);
    round = {
      seq: roundSeq, qs: [], idx: 0, correct: 0, combo: 0, maxCombo: 0, locked: false,
      typeCounts: {}, hardCount: 0, wasAway: false, festId: festId, festYear: info.year
    };
    picked.forEach(function (fw, i) {
      var w = { en: fw.en, zh: fw.zh, g: 0, ph: '', pic: '' };
      var t = (i % 2 === 0) ? 'en2zh' : 'zh2en';
      var q = buildQuestion(w, t);
      q.festWord = true;
      round.qs.push(q);
      noteRoundType(q.type, 1);
    });
    $('festival').hidden = true;
    showScreen('study');
    renderQuestion();
  }

  function finishFestWordRound() {
    var r = round;
    var total = r.qs.length, correct = r.correct, perfect = (correct === total);
    var festId = r.festId;
    var f = FEST_BY_ID[festId];
    var fs = fstate(festId, r.festYear);
    var pass = correct >= 4;
    var bonus = 0;
    var msgs = [];
    if (pass) {
      if (!fs.wordsDone) {
        fs.wordsDone = true;
        bonus += 5;
        msgs.push('节日词单完成 +5 🦴');
      }
      if (FEST_WORDS_ONLY[festId]) {
        var gotNew = grantFestDeco(f.deco);
        if (gotNew) msgs.push('获得限定装饰 ' + f.decoName);
        if (!fs.ach) { fs.ach = true; msgs.push('成就「' + f.achName + '」达成'); }
      }
      if (!fs.wordsBonus) {
        fs.wordsBonus = true;
        if (festId === 'tree') { fs.drops = (fs.drops || 0) + 5; msgs.push('露水 +5 滴'); }
        else if (festId === 'spring') { fs.fu = Math.min(5, (fs.fu || 0) + 1); msgs.push('福字 +1'); }
        else if (festId === 'midautumn') { fs.matA++; fs.matB++; fs.matC++; msgs.push('月饼材料各 +1'); }
        else if (festId === 'dragon') { fs.leaves = (fs.leaves || 0) + 2; msgs.push('粽叶 +2'); }
      }
    }
    state.bones += bonus;
    saveState();
    checkAchievements();
    $('result-stars').textContent = new Array(correct + 1).join('⭐') + new Array(total - correct + 1).join('☆');
    $('result-stars').style.fontSize = '';
    document.querySelector('.result-title').textContent = f.name + '节日词小测';
    $('result-score').textContent = '答对 ' + correct + ' / ' + total + ' 题';
    $('result-bones').textContent = '+' + bonus;
    $('result-xp').textContent = '+0';
    var recEl = $('result-recalled');
    if (recEl) recEl.hidden = true;
    var rEmojiEl = document.querySelector('.result-emoji');
    if (rEmojiEl) rEmojiEl.textContent = pass ? f.icon : '🤗';
    $('result-extra').textContent = pass ? (f.icon + ' ' + f.name + '节日词小测过关！') : '答对 4 题就能过关，再试试吧～';
    $('result-extra').classList.toggle('levelup', !!pass);
    $('result-hint').textContent = msgs.length ? ('🎉 ' + msgs.join(' · ')) : (pass ? '小测过关！' : '');
    showScreen('result');
    if (pass) { SND.win(); if (perfect) confetti(); }
  }

  // 测试用小钩子：假日期（离线测试节日窗口）/ 读状态 / 强制出题（仅供自动化测试）
  window.__WP__ = {
    setToday: function (s) { festTodayOverride = s; renderedSig = null; },
    getToday: function () { return festToday(); },
    getState: function () { return state; },
    getRound: function () { return round; },
    festInfo: function () { return currentFestivalInfo(); },
    festRiddle: function () { return festUi && festUi.riddle; },
    simCorrect: function (n) { for (var i = 0; i < n; i++) festivalOnCorrect({ word: { en: 'apple' } }); saveState(); },
    pickStats: function (en, box, n) {
      var w = WORD_BY_EN[en];
      if (!w) return null;
      if (box === 'new') delete state.wordMeta[en];
      else { state.wordMeta[en] = state.wordMeta[en] || {}; state.wordMeta[en].seen = true; state.wordMeta[en].box = box; }
      var oldRound = round;
      round = null;
      var out = {};
      for (var i = 0; i < n; i++) { var t = pickTypeV2(w); out[t] = (out[t] || 0) + 1; }
      round = oldRound;
      return out;
    },
    buildQ: function (en, type) {
      var w = WORD_BY_EN[en];
      if (!w) return null;
      var q = buildQuestion(w, type || undefined);
      var o = { type: q.type, answer: q.answer, nOpts: q.options ? q.options.length : 0, hasOpts: !!q.options };
      return o;
    },
    startForcedRound: function (ens, types) {
      roundSeq++;
      round = { seq: roundSeq, qs: [], idx: 0, correct: 0, combo: 0, maxCombo: 0, locked: false, typeCounts: {}, hardCount: 0, wasAway: false };
      for (var i = 0; i < ens.length; i++) {
        var w = WORD_BY_EN[ens[i]];
        if (!w) continue;
        var q = buildQuestion(w, types && types[i]);
        round.qs.push(q);
        noteRoundType(q.type, 1);
      }
      $('festival').hidden = true;
      $('settings').hidden = true;
      showScreen('study');
      renderQuestion();
      return round.qs.length;
    }
  };

  // ============================================================
  // 新手引导
  // ============================================================
  var tutStep = 0;

  function showTutorial() {
    tutStep = 0;
    renderTutorial();
    $('tutorial').hidden = false;
  }

  function renderTutorial() {
    var s = TUTORIAL_STEPS[tutStep];
    $('tut-icon').textContent = s.icon;
    $('tut-title').textContent = s.title;
    $('tut-text').textContent = s.text;
    var dots = $('tut-dots').children;
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === tutStep);
    $('tut-next').textContent = (tutStep === TUTORIAL_STEPS.length - 1) ? '开始背单词' : '下一步';
  }

  function finishTutorial(goStudy) {
    state.tutorialDone = true;
    saveState();
    $('tutorial').hidden = true;
    renderHome();
    if (goStudy) startRound();
  }

  function tutorialNext() {
    if (tutStep < TUTORIAL_STEPS.length - 1) {
      tutStep++;
      renderTutorial();
    } else {
      finishTutorial(true);
    }
  }

  // ============================================================
  // 设置
  // ============================================================
  var GRADE_NAMES = { '3': '三年级', '4': '四年级', '5': '五年级', '6': '六年级', 'all': '全部' };

  function renderGradeChips() {
    Array.prototype.slice.call(document.querySelectorAll('#grade-chips .chip')).forEach(function (c) {
      c.classList.toggle('on', c.getAttribute('data-grade') === state.grade);
    });
  }

  function openSettings() {
    $('input-name').value = curPet().name || '';
    var nl = $('name-label');
    if (nl) nl.textContent = speciesOf(curPet()).name + '名字';
    $('switch-sound').checked = !!state.settings.sound;
    $('switch-pure').checked = !!state.settings.pureMode;
    $('switch-quiz-basic').checked = !!state.settings.quizBasic;
    renderGradeChips();
    $('settings').hidden = false;
  }

  function closeSettings() {
    $('settings').hidden = true;
    renderHome();
  }

  function onNameInput(e) {
    var v = (e.target.value || '').trim();
    var p = curPet();
    p.name = v || speciesOf(p).defaultName;
    saveState();
    $('pet-name').textContent = p.name;
  }

  function onSoundChange(e) {
    state.settings.sound = !!e.target.checked;
    saveState();
  }

  function onQuizBasicChange(e) {
    state.settings.quizBasic = !!e.target.checked;
    saveState();
  }

  function onPureChange(e) {
    state.settings.pureMode = !!e.target.checked;
    state.lastTick = Date.now();   // 切模式时冻结/解冻衰减
    saveState();
    renderHome();
  }

  function onGradeClick(e) {
    var g = e.currentTarget.getAttribute('data-grade');
    state.grade = g;
    saveState();
    renderGradeChips();
    showToast('词库范围：' + (GRADE_NAMES[g] || '全部'));
  }

  function resetAll() {
    if (!window.confirm('真的要重新开始吗？小狗、骨头、商店和已学会的单词都会清空哦。')) return;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    state = defaultState();
    renderedSig = null;
    renderedMiniSig = null;
    renderedToySig = null;
    renderedPetSwitchSig = null;
    bubbleSession = null;
    $('doctor').hidden = true;
    saveState();
    $('input-name').value = curPet().name;
    $('switch-sound').checked = state.settings.sound;
    $('switch-pure').checked = state.settings.pureMode;
    $('switch-quiz-basic').checked = state.settings.quizBasic;
    renderGradeChips();
    $('settings').hidden = true;
    renderHome();
    showToast('重新开始啦，和小狗打个招呼吧！');
    showTutorial();
  }

  // ============================================================
  // 初始化
  // ============================================================
  function init() {
    state = loadState();
    tick();
    saveState();

    if (!canSpeak()) {
      var sb = $('btn-speak');
      sb.disabled = true;
      sb.textContent = '🔇 暂时不能朗读';
    }

    $('btn-study').addEventListener('click', startRound);
    $('btn-study-pure').addEventListener('click', startRound);
    $('btn-feed').addEventListener('click', feed);
    // v0.7.2 照护：喝水 / 休息（底部按钮 + 护理条快捷按钮）
    $('btn-drink').addEventListener('click', drinkWater);
    $('btn-rest').addEventListener('click', restPet);
    $('care-drink').addEventListener('click', drinkWater);
    $('care-rest').addEventListener('click', restPet);
    // v0.8 照护：洗澡 / 护理条快捷喂食 / 节日入口 / 题型开关
    $('btn-bath').addEventListener('click', bathPet);
    $('care-bath').addEventListener('click', bathPet);
    $('care-feed').addEventListener('click', feed);
    $('festival-banner').addEventListener('click', openFestival);
    if ($('festival-body')) $('festival-body').addEventListener('click', onFestivalClick);
    $('switch-quiz-basic').addEventListener('change', onQuizBasicChange);
    $('pet-stage').addEventListener('click', petClick);
    $('quest-strip').addEventListener('click', openQuests);
    $('sick-banner').addEventListener('click', openDoctor);

    $('btn-pets').addEventListener('click', openPets);
    $('pet-id').addEventListener('click', openPets);
    $('btn-shop').addEventListener('click', function () { renderShop(); $('shop').hidden = false; });
    $('btn-achievements').addEventListener('click', function () { renderAchievements(); $('achievements').hidden = false; });
    $('btn-report').addEventListener('click', function () { renderReport(); $('report').hidden = false; });
    $('btn-settings').addEventListener('click', openSettings);

    // 各个 sheet 的 ✖ 关闭
    Array.prototype.slice.call(document.querySelectorAll('.sheet-close')).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-close');
        var el = $(id);
        if (el) el.hidden = true;
        renderHome();
      });
    });

    $('btn-close-settings').addEventListener('click', closeSettings);
    $('btn-close-quests').addEventListener('click', function () {
      $('quests-modal').hidden = true;
      renderHome();
    });
    $('btn-reset').addEventListener('click', resetAll);
    $('btn-close-study').addEventListener('click', closeStudy);
    $('btn-home').addEventListener('click', function () { showScreen(''); renderHome(); });
    $('btn-again').addEventListener('click', startRound);
    $('btn-speak').addEventListener('click', function () {
      var q = round && round.qs[round.idx];
      if (q) speak(q.sayText || q.word.en);
    });
    $('order-check').addEventListener('click', onChunkCheck);
    $('input-name').addEventListener('input', onNameInput);
    $('switch-sound').addEventListener('change', onSoundChange);
    $('switch-pure').addEventListener('change', onPureChange);
    Array.prototype.slice.call(document.querySelectorAll('#grade-chips .chip')).forEach(function (c) {
      c.addEventListener('click', onGradeClick);
    });

    // 点弹窗暗色背景关闭
    ['settings', 'quests-modal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target === $(id)) {
          $(id).hidden = true;
          renderHome();
        }
      });
    });

    // 新手引导按钮
    $('tut-next').addEventListener('click', tutorialNext);
    $('tut-skip').addEventListener('click', function () { finishTutorial(false); });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { tick(); saveState(); renderHome(); }
    });

    // 页面开着也会慢慢饿：每 30 秒结算一次
    setInterval(function () {
      tick();
      saveState();
      var busy = !$('study').hidden || !$('result').hidden || !$('settings').hidden ||
        !$('quests-modal').hidden || !$('shop').hidden || !$('achievements').hidden ||
        !$('report').hidden || !$('wrongbook').hidden || !$('pets').hidden || !$('tutorial').hidden || !$('doctor').hidden ||
        !$('festival').hidden;
      if (!busy) renderHome();
    }, 30000);

    renderHome();
    scheduleIdle();
    if (!state.tutorialDone) showTutorial();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
