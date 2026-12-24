/* ============================================================
   单词小狗 word-pet · v0.7
   玩法：背单词 → 赚骨头 → 喂宠物 → 商店买衣服/装饰/玩具 → 升级
   v0.4：人教版 PEP 3-6 词库 + 音标；多宠物（小狗/小猫/小兔，一次陪一只）
   v0.5：答对时把答题页背景换成这个单词的图片（emoji 图形 / 维基首图）
   v0.6：宠物生病（吃太多=积食 / 太饿=饿晕 / 太兴奋=嗨过头 / 太难过=闷闷病），
         背对单词攒疗程换特效药；拖 24 小时变重症，还要打针
   v0.6.1：太兴奋改为「隐藏兴奋热度」过程：心情溢出 100 的部分累积成热度，
         先脸红→再冒汗，热度满了才会「嗨过头」生病（不是心情到 100 就立刻病）
   v0.7：配图补全到 793/793（Twemoji + 自绘 SVG）；宠物全部重绘成 Q 版更可爱，
         新增小仓鼠「球球」、小狐狸「橙橙」；新增玩具拔河绳🪢、小风筝🪁；
         摸摸有随机反应（蹦跳 / 转圈 / 摇摆），新成就「宠物乐园」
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
    EXCITE_HEAT_HOT: 60,                        // 热度 ≥60：脸红 + 冒汗
    EXCITE_HEAT_COOL_PER_HOUR: 10               // 不继续摸/玩时，热度每小时 -10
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
    // v0.7 新增：小仓鼠「球球」
    hamster: {
      name: '小仓鼠', noun: '小仓鼠', icon: '🐹', defaultName: '球球',
      body: '#F8DDB0', belly: '#FFF7E8', paw: '#F0C690', ear: '#F2C38C', earInner: '#FFC2D2',
      collar: '#9BD38B', nose: '#F27C8D', noseRx: 6, noseRy: 4.5, noseY: 111,
      titles: [[2, '小奶鼠'], [4, '贪吃鼠'], [7, '聪明鼠'], [999, '学霸鼠']],
      lines: {
        excited: ['吱吱！最喜欢你啦！', '再把我的小肚皮挠一挠～', '今天好开心吱！'],
        happy: ['吱吱～摸摸我的小脑袋！', '今天学得真棒吱！', '我把好吃的分你一半～'],
        ok: ['吱吱…摸摸我嘛', '背完单词记得喂我哦', '我在腮帮子里藏了好吃的～'],
        sad: ['吱吱…有点无聊', '陪我玩一会儿嘛～', '别走开嘛…'],
        hungry: ['吱吱…肚子饿了', '先喂我一口吧～', '腮帮子都空了…']
      }
    },
    // v0.7 新增：小狐狸「橙橙」
    fox: {
      name: '小狐狸', noun: '小狐狸', icon: '🦊', defaultName: '橙橙',
      body: '#F9A55C', belly: '#FFF3E0', paw: '#7A4A2B', ear: '#E8853F', earInner: '#FFE0C2',
      collar: '#7EC8E3', nose: '#3F2A1E', noseRx: 7, noseRy: 5.5, noseY: 110,
      titles: [[2, '小奶狐'], [4, '机灵狐'], [7, '聪明狐'], [999, '学霸狐']],
      lines: {
        excited: ['嗷呜～最喜欢你啦！', '再摸摸我的大尾巴～', '今天好开心嗷！'],
        happy: ['嗷呜～摸摸我的头！', '今天学得真棒嗷！', '大尾巴摇给你看～'],
        ok: ['嗷呜…摸摸我嘛', '背完单词记得喂我哦', '我在等你陪我玩～'],
        sad: ['嗷呜…有点无聊', '陪我玩一会儿嘛～', '别走开嘛…'],
        hungry: ['嗷呜…肚子饿了', '先喂我一口吧～', '尾巴都垂下来了…']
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
    { id: 'hamster', starter: false, unlockDesc: '学会 60 个单词后可以领养',
      need: function () { return learnedCount() >= CFG.UNLOCK_HAMSTER_WORDS; },
      progress: function () { return '已学会 ' + Math.min(learnedCount(), CFG.UNLOCK_HAMSTER_WORDS) + ' / ' + CFG.UNLOCK_HAMSTER_WORDS + ' 个单词'; } },
    { id: 'fox', starter: false, unlockDesc: '连续打卡 7 天后可以领养',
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
    { id: 'play', icon: '🎾', name: '陪宠物玩 1 次', reward: CFG.QUEST_PLAY_BONES, target: 1, get: function (d) { return d.plays; } }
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
    { id: 'cured', icon: '🩺', name: '健康小卫士', desc: '治好宠物 1 次生病', check: function () { return (state.stats.cured || 0) >= 1; } }
  ];

  // ---------- 新手引导 ----------
  var TUTORIAL_STEPS = [
    { icon: '🐶', title: '这是你的小狗', text: '它叫豆豆，会陪你一起背单词。\n学会单词、连续打卡还能领养更多小伙伴哦～' },
    { icon: '📖', title: '背单词赚骨头', text: '每轮 5 题，答对一题得 2 根骨头 🦴\n一轮全对还能再多拿 2 根！' },
    { icon: '🍖', title: '用骨头喂小狗', text: '点「喂小狗」花 10 根骨头，\n它就会开心起来。' },
    { icon: '🎾', title: '陪它玩一玩', text: '点宠物摸摸它，或者点下面的小皮球，\n陪它玩心情会变好哦！' }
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
      xp: 0, level: 1, outfit: 'none', illness: null, heat: 0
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
      version: 6,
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
      stats: { totalCorrect: 0, rounds: 0, perfects: 0, feeds: 0, purchased: 0, spellCorrect: 0, pets: 0, plays: 0, illnesses: 0, cured: 0 },
      tutorialDone: false,
      notifiedUnlock: {},
      settings: { sound: true, pureMode: false }
    };
  }

  // v0.6：存档里的生病对象校验（缺字段补默认值；未知病种当没病）
  function normalizeIllness(o) {
    if (!o || typeof o !== 'object' || !ILLNESSES[o.type]) return null;
    return {
      type: o.type,
      since: typeof o.since === 'number' ? o.since : Date.now(),
      severe: !!o.severe,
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

  function normalizeState(s) {
    var d = defaultState();
    s.version = 6;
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
    ['totalCorrect', 'rounds', 'perfects', 'feeds', 'purchased', 'spellCorrect', 'pets', 'plays', 'illnesses', 'cured'].forEach(function (k) {
      if (typeof s.stats[k] !== 'number') s.stats[k] = 0;
    });
    if (!s.notifiedUnlock || typeof s.notifiedUnlock !== 'object') s.notifiedUnlock = {};
    s.settings = s.settings || {};
    if (typeof s.settings.sound !== 'boolean') s.settings.sound = true;
    if (typeof s.settings.pureMode !== 'boolean') s.settings.pureMode = false;
    if (typeof s.grade !== 'string') s.grade = 'all';
    if (typeof s.tutorialDone !== 'boolean') s.tutorialDone = false;

    // 多宠物列表：v1~v3 的顶层字段（name/fullness/mood/xp/level/outfit）收进第一只小狗
    var pets = [];
    if (Array.isArray(s.pets)) {
      s.pets.forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        var id = SPECIES[p.id] ? p.id : (SPECIES[p.species] ? p.species : null);
        if (!id) return;
        if (pets.some(function (x) { return x.id === id; })) return;
        var q = makePet(id);
        if (typeof p.name === 'string' && p.name) q.name = p.name;
        if (typeof p.fullness === 'number') q.fullness = p.fullness;
        if (typeof p.mood === 'number' && !isNaN(p.mood)) q.mood = p.mood;
        if (typeof p.xp === 'number' && p.xp >= 0) q.xp = p.xp;
        if (typeof p.level === 'number' && p.level >= 1) q.level = Math.floor(p.level);
        if (typeof p.outfit === 'string') q.outfit = p.outfit;
        q.illness = normalizeIllness(p.illness);
        q.heat = clampExciteHeat(p.heat);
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

  function loadState() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version >= 2 && s.version <= 6) return normalizeState(s);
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

  // 按时辰/数值自动触发的病：太饿（饱食度归 0）、太难过（心情 ≤15）
  function checkSicknessTriggers(p, now) {
    if (p.illness) return;
    var f = Math.round(p.fullness);
    var md = Math.round(p.mood);
    if (f <= 0) {
      triggerSickness(p, 'hungry');
    } else if (md <= CFG.SICK_SAD_MOOD) {
      triggerSickness(p, 'sad');
    }
  }

  // 病拖过 24 小时没好 → 转为重症（还要打针）
  function checkSeverity(now) {
    state.pets.forEach(function (x) {
      if (x.illness && !x.illness.severe && now - x.illness.since >= CFG.SICK_SEVERE_HOURS * 3600000) {
        x.illness.severe = true;
        renderedSig = null;
        saveState();
        if (!state.settings.pureMode) {
          SND.sick();
          showToast('⚠️ ' + x.name + '的病拖久了，变成重症！除了特效药还要打针 💉');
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

  function tick() {
    var now = Date.now();
    var hours = (now - state.lastTick) / 3600000;
    var p = curPet();
    if (hours > 0 && !state.settings.pureMode) {
      // v0.6：生病时暂停饱食度 / 心情衰减（趴着休息，不会越病越重）
      if (!p.illness) {
        p.fullness = Math.max(0, p.fullness - hours * CFG.DECAY_PER_HOUR);
        p.mood = Math.max(0, p.mood - hours * CFG.MOOD_DECAY_PER_HOUR);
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
        date: t, rounds: 0, perfects: 0, feeds: 0, plays: 0, pets: 0,
        correct: 0, total: 0, newWords: 0, bonesEarned: 0,
        claimed: { round: false, perfect: false, feed: false, play: false }
      };
    }
    if (!state.daily.claimed) state.daily.claimed = {};
    ['round', 'perfect', 'feed', 'play'].forEach(function (k) {
      if (typeof state.daily.claimed[k] !== 'boolean') state.daily.claimed[k] = false;
    });
    if (typeof state.daily.plays !== 'number') state.daily.plays = 0;
    if (typeof state.daily.pets !== 'number') state.daily.pets = 0;
    return state.daily;
  }

  function addHistory(field, delta) {
    var t = todayStr();
    if (!state.history[t]) state.history[t] = { rounds: 0, correct: 0, total: 0, newWords: 0, feeds: 0 };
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
    inject: function () { playTone([[620, 0.07], [480, 0.09], [780, 0.18]]); }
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
  // 宠物 SVG（v0.7：Q 版重绘——大头圆脸、大眼睛双高光、软腮红，表情 + 服装 + 装饰 + 等级造型）
  // 坐标基准：头圆心 (120,100) r62；身椭圆 (120,174) rx56 ry44；脚 (90,212)/(150,212)
  // ============================================================
  function eyesSVG(mood) {
    if (mood === 'sick') {
      return '<path d="M 86 90 L 106 98 L 86 106" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
             '<path d="M 154 90 L 134 98 L 154 106" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
             '<path d="M 84 80 Q 94 84 102 88" fill="none" stroke="#4A3423" stroke-width="3.5" stroke-linecap="round"/>' +
             '<path d="M 156 80 Q 146 84 138 88" fill="none" stroke="#4A3423" stroke-width="3.5" stroke-linecap="round"/>';
    }
    if (mood === 'happy' || mood === 'excited') {
      return '<path d="M 86 100 Q 98 84 110 100" fill="none" stroke="#4A3423" stroke-width="6" stroke-linecap="round"/>' +
             '<path d="M 130 100 Q 142 84 154 100" fill="none" stroke="#4A3423" stroke-width="6" stroke-linecap="round"/>';
    }
    if (mood === 'hungry') {
      return '<circle cx="98" cy="97" r="12" fill="#4A3423"/><circle cx="94" cy="92.5" r="4" fill="#fff"/><circle cx="102" cy="101" r="1.8" fill="#fff" opacity="0.8"/>' +
             '<circle cx="142" cy="97" r="12" fill="#4A3423"/><circle cx="138" cy="92.5" r="4" fill="#fff"/><circle cx="146" cy="101" r="1.8" fill="#fff" opacity="0.8"/>' +
             '<path d="M 84 81 Q 94 77 104 83" fill="none" stroke="#4A3423" stroke-width="4" stroke-linecap="round"/>' +
             '<path d="M 136 83 Q 146 77 156 81" fill="none" stroke="#4A3423" stroke-width="4" stroke-linecap="round"/>' +
             '<path d="M 110 109 q 7 9 0 13 q -7 -4 0 -13" fill="#7EC8E3"/>';
    }
    if (mood === 'sad') {
      return '<circle cx="98" cy="98" r="9.5" fill="#4A3423"/><circle cx="94.8" cy="94" r="3.4" fill="#fff"/><circle cx="102" cy="102" r="1.6" fill="#fff" opacity="0.8"/>' +
             '<circle cx="142" cy="98" r="9.5" fill="#4A3423"/><circle cx="138.8" cy="94" r="3.4" fill="#fff"/><circle cx="146" cy="102" r="1.6" fill="#fff" opacity="0.8"/>' +
             '<path d="M 86 88 Q 98 81 110 86" fill="none" stroke="#4A3423" stroke-width="4" stroke-linecap="round"/>' +
             '<path d="M 130 86 Q 142 81 154 88" fill="none" stroke="#4A3423" stroke-width="4" stroke-linecap="round"/>' +
             '<path d="M 152 104 q 4 8 0 11 q -4 -3 0 -11" fill="#7EC8E3" opacity="0.9"/>';
    }
    return '<circle cx="98" cy="96" r="11" fill="#4A3423"/><circle cx="94" cy="91.5" r="4" fill="#fff"/><circle cx="102.5" cy="101" r="2" fill="#fff" opacity="0.85"/>' +
           '<circle cx="142" cy="96" r="11" fill="#4A3423"/><circle cx="138" cy="91.5" r="4" fill="#fff"/><circle cx="146.5" cy="101" r="2" fill="#fff" opacity="0.85"/>';
  }

  function mouthSVG(mood, species) {
    if (mood === 'sick') {
      return '<path d="M 108 132 Q 114 125 120 132 Q 126 139 132 132" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round"/>' +
             '<path d="M 152 108 q 4 8 0 11 q -4 -3 0 -11" fill="#7EC8E3" opacity="0.9"/>';
    }
    if (mood === 'happy' || mood === 'excited') {
      return '<path d="M 102 119 Q 120 144 138 119 Z" fill="#8C4A3C"/>' +
             '<path d="M 112 131 Q 120 143 128 131 Z" fill="#FF8A9A"/>';
    }
    if (mood === 'hungry') {
      return '<path d="M 109 131 Q 120 121 131 131" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round"/>';
    }
    if (mood === 'sad') {
      return '<path d="M 108 135 Q 120 122 132 135" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round"/>';
    }
    if (species === 'cat') {
      return '<path d="M 105 122 Q 112 131 120 122 Q 128 131 135 122" fill="none" stroke="#4A3423" stroke-width="4.5" stroke-linecap="round"/>';
    }
    if (species === 'rabbit') {
      return '<path d="M 110 123 Q 120 131 130 123" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round"/>';
    }
    if (species === 'hamster') {
      return '<path d="M 111 124 Q 115.5 130 120 124 Q 124.5 130 129 124" fill="none" stroke="#4A3423" stroke-width="4.5" stroke-linecap="round"/>' +
             '<rect x="115" y="128.5" width="4.5" height="6" rx="1.6" fill="#FFFFFF" stroke="#4A3423" stroke-width="1.2"/>' +
             '<rect x="120.5" y="128.5" width="4.5" height="6" rx="1.6" fill="#FFFFFF" stroke="#4A3423" stroke-width="1.2"/>';
    }
    return '<path d="M 107 121 Q 120 133 133 121" fill="none" stroke="#4A3423" stroke-width="5" stroke-linecap="round"/>';
  }

  function tailSVG(species, sp) {
    if (species === 'cat') {
      return '<path class="tail" d="M 174 176 Q 228 176 222 118 Q 218 92 200 82" fill="none" stroke="' + sp.ear + '" stroke-width="12" stroke-linecap="round"/>';
    }
    if (species === 'rabbit') {
      return '<circle class="tail" cx="182" cy="180" r="16" fill="#FFFFFF" stroke="#E8DDCF" stroke-width="2"/>' +
             '<circle class="tail" cx="186" cy="176" r="5" fill="#F3EBE1"/>';
    }
    if (species === 'hamster') {
      return '<circle class="tail" cx="178" cy="186" r="9" fill="' + sp.paw + '"/>';
    }
    if (species === 'fox') {
      return '<g class="tail">' +
               '<path d="M 174 178 Q 234 174 228 116 Q 224 88 200 78" fill="none" stroke="' + sp.body + '" stroke-width="26" stroke-linecap="round"/>' +
               '<circle cx="202" cy="84" r="14" fill="#FFF6E8"/>' +
             '</g>';
    }
    return '<path class="tail" d="M 174 172 Q 212 152 204 112" fill="none" stroke="' + sp.paw + '" stroke-width="16" stroke-linecap="round"/>';
  }

  function earsSVG(mood, species, sp) {
    var up = (mood === 'happy' || mood === 'excited');
    var droop = (mood === 'hungry' || mood === 'sad' || mood === 'sick');
    if (species === 'cat') {
      var ang = droop ? 18 : (up ? 0 : 5);
      return '<g transform="rotate(-' + ang + ' 86 66)"><path d="M 58 86 L 64 18 Q 66 6 78 12 L 112 44 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="6" stroke-linejoin="round"/><path d="M 74 68 L 76 37 L 98 51 Z" fill="#FFB3B3"/></g>' +
             '<g transform="rotate(' + ang + ' 154 66)"><path d="M 182 86 L 176 18 Q 174 6 162 12 L 128 44 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="6" stroke-linejoin="round"/><path d="M 166 68 L 164 37 L 142 51 Z" fill="#FFB3B3"/></g>';
    }
    if (species === 'rabbit') {
      var rAng = droop ? 32 : (up ? 4 : 9);
      var dy = droop ? 8 : 0;
      return '<ellipse cx="84" cy="' + (48 + dy) + '" rx="16" ry="46" fill="' + sp.ear + '" stroke="#E8DDCF" stroke-width="1.5" transform="rotate(-' + rAng + ' 84 66)"/>' +
             '<ellipse cx="84" cy="' + (50 + dy) + '" rx="8" ry="33" fill="' + sp.earInner + '" transform="rotate(-' + rAng + ' 84 66)"/>' +
             '<ellipse cx="156" cy="' + (48 + dy) + '" rx="16" ry="46" fill="' + sp.ear + '" stroke="#E8DDCF" stroke-width="1.5" transform="rotate(' + rAng + ' 156 66)"/>' +
             '<ellipse cx="156" cy="' + (50 + dy) + '" rx="8" ry="33" fill="' + sp.earInner + '" transform="rotate(' + rAng + ' 156 66)"/>';
    }
    if (species === 'hamster') {
      var hAng = droop ? 16 : (up ? 0 : 4);
      var hdy = droop ? 8 : 0;
      return '<g transform="translate(0,' + hdy + ') rotate(-' + hAng + ' 74 58)"><circle cx="74" cy="58" r="23" fill="' + sp.ear + '"/><circle cx="74" cy="60" r="13" fill="' + sp.earInner + '" opacity="0.9"/></g>' +
             '<g transform="translate(0,' + hdy + ') rotate(' + hAng + ' 166 58)"><circle cx="166" cy="58" r="23" fill="' + sp.ear + '"/><circle cx="166" cy="60" r="13" fill="' + sp.earInner + '" opacity="0.9"/></g>';
    }
    if (species === 'fox') {
      var fAng = droop ? 20 : (up ? 0 : 6);
      return '<g transform="rotate(-' + fAng + ' 88 68)"><path d="M 54 86 L 62 14 Q 64 6 72 10 L 114 44 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="6" stroke-linejoin="round"/>' +
               '<path d="M 60 42 L 62 14 Q 64 6 72 10 L 88 22 Z" fill="#5C3A22"/>' +
               '<path d="M 76 68 L 76 38 L 100 52 Z" fill="' + sp.earInner + '"/></g>' +
             '<g transform="rotate(' + fAng + ' 152 68)"><path d="M 186 86 L 178 14 Q 176 6 168 10 L 126 44 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="6" stroke-linejoin="round"/>' +
               '<path d="M 180 42 L 178 14 Q 176 6 168 10 L 152 22 Z" fill="#5C3A22"/>' +
               '<path d="M 164 68 L 164 38 L 140 52 Z" fill="' + sp.earInner + '"/></g>';
    }
    // 小狗垂耳（更圆更软）
    var rot = up ? 10 : (mood === 'hungry' ? 42 : (mood === 'sad' ? 50 : 22));
    var cy = droop ? 100 : 94;
    return '<g transform="rotate(-' + rot + ' 60 ' + cy + ')"><ellipse cx="60" cy="' + cy + '" rx="21" ry="40" fill="' + sp.ear + '"/><ellipse cx="62" cy="' + (cy + 3) + '" rx="10" ry="24" fill="' + sp.earInner + '" opacity="0.75"/></g>' +
           '<g transform="rotate(' + rot + ' 180 ' + cy + ')"><ellipse cx="180" cy="' + cy + '" rx="21" ry="40" fill="' + sp.ear + '"/><ellipse cx="178" cy="' + (cy + 3) + '" rx="10" ry="24" fill="' + sp.earInner + '" opacity="0.75"/></g>';
  }

  function petSVG(mood) {
    var p = curPet();
    var sp = speciesOf(p);
    var species = p.species || 'dog';
    var lv = p.level;
    var outfit = p.outfit;

    // 等级造型：披风（Lv3+）
    var behind = '';
    if (lv >= 3) behind += '<path d="M 72 142 Q 120 160 168 142 L 190 212 Q 120 236 50 212 Z" fill="#E0453F" opacity="0.9"/>';

    // 房间装饰（已拥有的）
    var deco = '';
    if (state.owned.indexOf('balloon') !== -1) deco += '<text class="deco-float" x="186" y="84" font-size="32">🎈</text>';
    if (state.owned.indexOf('flower') !== -1) deco += '<text x="16" y="220" font-size="28">🌸</text>';
    if (state.owned.indexOf('star') !== -1) deco += '<text class="deco-float" x="12" y="76" font-size="26">⭐</text>';
    if (state.owned.indexOf('rainbow') !== -1) deco += '<text x="180" y="48" font-size="28">🌈</text>';

    // 服装：头部
    var outfitTop = '';
    if (outfit === 'bow') outfitTop = '<path d="M 86 46 L 68 32 L 68 60 Z" fill="#FF7B9C"/><path d="M 86 46 L 104 32 L 104 60 Z" fill="#FF7B9C"/><circle cx="86" cy="46" r="7" fill="#FF5C85"/>';
    else if (outfit === 'hat') outfitTop = '<rect x="99" y="12" width="42" height="36" rx="4" fill="#5B4B8A"/><rect x="80" y="42" width="80" height="10" rx="5" fill="#5B4B8A"/><rect x="99" y="32" width="42" height="8" fill="#FFD36B"/>';
    else if (outfit === 'crown') outfitTop = '<path d="M 84 46 L 92 18 L 106 34 L 120 10 L 134 34 L 148 18 L 156 46 Z" fill="#FFD24A" stroke="#E0A73C" stroke-width="3" stroke-linejoin="round"/>';

    // 项圈 / 围巾（v0.7 随新头型下移 8px，系在头与身子交界处）
    var neck = '';
    if (outfit === 'scarf') {
      neck = '<path d="M 84 150 Q 120 172 156 150" fill="none" stroke="#E0453F" stroke-width="14" stroke-linecap="round"/>' +
             '<path d="M 102 160 L 96 204 L 116 204 L 116 164 Z" fill="#E0453F"/>';
    } else {
      neck = '<path d="M 84 152 Q 120 174 156 152" fill="none" stroke="' + sp.collar + '" stroke-width="10" stroke-linecap="round"/>' +
        (lv >= 2
          ? '<path d="M 120 158 L 123.5 165 L 131 166 L 125.5 171.5 L 127 179 L 120 175.5 L 113 179 L 114.5 171.5 L 109 166 L 116.5 165 Z" fill="#FFD36B" stroke="#E0A73C" stroke-width="2" stroke-linejoin="round"/>'
          : '<circle cx="120" cy="166" r="9" fill="#FFD36B" stroke="#E0A73C" stroke-width="3"/>');
    }

    // 眼镜
    var glasses = '';
    if (outfit === 'glasses') {
      glasses = '<g stroke="#3B2A20" stroke-width="4.5" fill="rgba(255,255,255,0.3)">' +
                '<circle cx="98" cy="96" r="17"/><circle cx="142" cy="96" r="17"/><line x1="115" y1="96" x2="125" y2="96"/></g>';
    }

    // 等级造型：星光（Lv5+）、光环（Lv8+）、心情超好时飘爱心
    var front = '';
    if (lv >= 5) front += '<text class="deco-float" x="196" y="98" font-size="19">✨</text>';
    if (lv >= 8) front += '<ellipse cx="120" cy="30" rx="30" ry="8" fill="none" stroke="#FFD24A" stroke-width="5"/>';
    if (mood === 'excited') front += '<text class="heart-float" x="176" y="112" font-size="22">💕</text>';
    // v0.6 生病：头顶体温计 + 病种小图标，重症再加针筒
    if (mood === 'sick' && p.illness) {
      var illCfg = ILLNESSES[p.illness.type];
      front += '<text class="sick-mark" x="184" y="86" font-size="30">🤒</text>' +
               '<text class="sick-mark" x="6" y="92" font-size="26">' + illCfg.icon + '</text>';
      if (p.illness.severe) front += '<text class="sick-mark" x="172" y="58" font-size="20">💉</text>';
    }

    // v0.6.1 兴奋热度：脸红（在头里，跟着身体一起动）+ 冒汗（飘在外面）
    var hs = (mood !== 'sick') ? heatStage(p) : 0;
    var heatBlush = '';
    if (hs >= 1) {
      heatBlush = '<ellipse class="heat-blush" cx="74" cy="124" rx="15" ry="9" fill="#FF5A5A" opacity="' + (hs >= 2 ? '0.72' : '0.5') + '"/>' +
                  '<ellipse class="heat-blush" cx="166" cy="124" rx="15" ry="9" fill="#FF5A5A" opacity="' + (hs >= 2 ? '0.72' : '0.5') + '"/>';
    }
    // v0.6.1 兴奋热度：冒汗珠（≥30 冒一颗，≥60 冒三颗）
    if (hs >= 1) {
      front += '<path class="heat-drop" d="M 164 62 q 6.5 9 0 13 q -6.5 -4 0 -13" fill="#7EC8E3"/>';
      if (hs >= 2) {
        front += '<path class="heat-drop d2" d="M 42 86 q 5.5 8 0 11 q -5.5 -3 0 -11" fill="#7EC8E3"/>' +
                 '<path class="heat-drop d3" d="M 142 48 q 5 7.5 0 10.5 q -5 -3 0 -10.5" fill="#7EC8E3"/>';
      }
    }

    // 嘴周浅色毛（小狐狸 / 小兔）
    var muzzle = '';
    if (species === 'fox' || species === 'rabbit') {
      muzzle = '<ellipse cx="120" cy="124" rx="27" ry="19" fill="' + sp.belly + '"/>';
    }
    // 猫咪胡须 / 小狐狸腮边胡须
    var face = '';
    if (species === 'cat') {
      face = '<g stroke="#B08A62" stroke-width="2.2" stroke-linecap="round">' +
        '<line x1="56" y1="110" x2="86" y2="114"/><line x1="54" y1="122" x2="86" y2="122"/><line x1="58" y1="134" x2="88" y2="129"/>' +
        '<line x1="184" y1="110" x2="154" y2="114"/><line x1="186" y1="122" x2="154" y2="122"/><line x1="182" y1="134" x2="152" y2="129"/>' +
        '</g>';
    } else if (species === 'fox') {
      face = '<g stroke="#B0895C" stroke-width="2.2" stroke-linecap="round">' +
        '<line x1="56" y1="116" x2="80" y2="120"/><line x1="56" y1="128" x2="82" y2="126"/>' +
        '<line x1="184" y1="116" x2="160" y2="120"/><line x1="184" y1="128" x2="158" y2="126"/>' +
        '</g>';
    }

    return '<svg class="pet-svg species-' + species + ' mood-' + mood + '" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img">' +
      behind +
      '<g class="pet-bob">' +
        tailSVG(species, sp) +
        '<ellipse cx="90" cy="212" rx="23" ry="11" fill="' + sp.paw + '"/>' +
        '<ellipse cx="150" cy="212" rx="23" ry="11" fill="' + sp.paw + '"/>' +
        '<ellipse cx="120" cy="174" rx="56" ry="44" fill="' + sp.body + '"/>' +
        '<ellipse cx="120" cy="186" rx="32" ry="25" fill="' + sp.belly + '"/>' +
        earsSVG(mood, species, sp) +
        '<circle cx="120" cy="100" r="62" fill="' + sp.body + '"/>' +
        '<ellipse cx="94" cy="58" rx="15" ry="8" fill="#FFFFFF" opacity="0.35" transform="rotate(-22 94 58)"/>' +
        muzzle +
        neck +
        '<ellipse cx="76" cy="120" rx="11" ry="6.5" fill="#FFB3B3" opacity="0.75"/>' +
        '<ellipse cx="164" cy="120" rx="11" ry="6.5" fill="#FFB3B3" opacity="0.75"/>' +
        heatBlush +
        '<g class="eyes">' + eyesSVG(mood) + '</g>' +
        face +
        '<ellipse cx="120" cy="' + sp.noseY + '" rx="' + sp.noseRx + '" ry="' + sp.noseRy + '" fill="' + sp.nose + '"/>' +
        mouthSVG(mood, species) +
        glasses +
        outfitTop +
      '</g>' +
      front + deco +
    '</svg>';
  }

  // 顶栏 / 答题页的小头像（按种类画；v0.7 重绘成更可爱的 Q 版头像）
  function miniPetSVG(species) {
    var sp = SPECIES[species] || SPECIES.dog;
    var eyes = '<circle cx="15" cy="21.5" r="2.5" fill="#4A3423"/><circle cx="14.2" cy="20.6" r="0.9" fill="#fff"/>' +
               '<circle cx="25" cy="21.5" r="2.5" fill="#4A3423"/><circle cx="24.2" cy="20.6" r="0.9" fill="#fff"/>';
    var blush = '<ellipse cx="11.6" cy="25.4" rx="2.2" ry="1.3" fill="#FFB3B3" opacity="0.85"/>' +
                '<ellipse cx="28.4" cy="25.4" rx="2.2" ry="1.3" fill="#FFB3B3" opacity="0.85"/>';
    if (species === 'cat') {
      return '<svg class="mini-dog" viewBox="0 0 40 40" aria-hidden="true">' +
        '<path d="M 6 17 L 9 5 L 18 11 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M 34 17 L 31 5 L 22 11 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="20" cy="22" r="14" fill="' + sp.body + '"/>' +
        eyes + blush +
        '<path d="M 18 25.5 L 22 25.5 L 20 27.6 Z" fill="' + sp.nose + '"/>' +
        '<path d="M 17.5 28 Q 18.8 30 20 28.4 Q 21.2 30 22.5 28" fill="none" stroke="#4A3423" stroke-width="1.2" stroke-linecap="round"/>' +
        '<g stroke="#B08A62" stroke-width="1.1" stroke-linecap="round">' +
          '<line x1="3" y1="23" x2="9" y2="24"/><line x1="4" y1="27" x2="9" y2="26"/>' +
          '<line x1="37" y1="23" x2="31" y2="24"/><line x1="36" y1="27" x2="31" y2="26"/>' +
        '</g></svg>';
    }
    if (species === 'rabbit') {
      return '<svg class="mini-dog" viewBox="0 0 40 40" aria-hidden="true">' +
        '<ellipse cx="14" cy="10" rx="4.5" ry="10.5" fill="' + sp.ear + '" stroke="#E8DDCF" stroke-width="1"/><ellipse cx="14" cy="11" rx="2.2" ry="7" fill="' + sp.earInner + '"/>' +
        '<ellipse cx="26" cy="10" rx="4.5" ry="10.5" fill="' + sp.ear + '" stroke="#E8DDCF" stroke-width="1"/><ellipse cx="26" cy="11" rx="2.2" ry="7" fill="' + sp.earInner + '"/>' +
        '<circle cx="20" cy="24" r="13.5" fill="' + sp.body + '" stroke="#E8DDCF" stroke-width="1"/>' +
        eyes + blush +
        '<path d="M 18 27 L 22 27 L 20 29 Z" fill="' + sp.nose + '"/>' +
        '</svg>';
    }
    if (species === 'hamster') {
      return '<svg class="mini-dog" viewBox="0 0 40 40" aria-hidden="true">' +
        '<circle cx="9.5" cy="12" r="5.5" fill="' + sp.ear + '"/><circle cx="9.5" cy="12.5" r="3" fill="' + sp.earInner + '"/>' +
        '<circle cx="30.5" cy="12" r="5.5" fill="' + sp.ear + '"/><circle cx="30.5" cy="12.5" r="3" fill="' + sp.earInner + '"/>' +
        '<circle cx="20" cy="23" r="14" fill="' + sp.body + '"/>' +
        '<circle cx="15" cy="22" r="2.6" fill="#4A3423"/><circle cx="14.2" cy="21.1" r="0.9" fill="#fff"/>' +
        '<circle cx="25" cy="22" r="2.6" fill="#4A3423"/><circle cx="24.2" cy="21.1" r="0.9" fill="#fff"/>' +
        '<ellipse cx="11.2" cy="26" rx="2.6" ry="1.6" fill="#FFB3B3" opacity="0.85"/>' +
        '<ellipse cx="28.8" cy="26" rx="2.6" ry="1.6" fill="#FFB3B3" opacity="0.85"/>' +
        '<ellipse cx="20" cy="27" rx="2" ry="1.5" fill="' + sp.nose + '"/>' +
        '<path d="M 18.6 28.6 Q 19.3 29.8 20 28.9 Q 20.7 29.8 21.4 28.6" fill="none" stroke="#4A3423" stroke-width="1.1" stroke-linecap="round"/>' +
        '</svg>';
    }
    if (species === 'fox') {
      return '<svg class="mini-dog" viewBox="0 0 40 40" aria-hidden="true">' +
        '<path d="M 5 19 L 9 4 L 19 11 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M 6.5 12 L 9 4 L 13 7.5 Z" fill="#5C3A22"/>' +
        '<path d="M 35 19 L 31 4 L 21 11 Z" fill="' + sp.ear + '" stroke="' + sp.ear + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M 33.5 12 L 31 4 L 27 7.5 Z" fill="#5C3A22"/>' +
        '<circle cx="20" cy="23" r="14" fill="' + sp.body + '"/>' +
        '<ellipse cx="20" cy="27" rx="8" ry="5.5" fill="' + sp.belly + '"/>' +
        eyes + blush +
        '<ellipse cx="20" cy="25.6" rx="2.4" ry="1.8" fill="' + sp.nose + '"/>' +
        '</svg>';
    }
    return '<svg class="mini-dog" viewBox="0 0 40 40" aria-hidden="true">' +
      '<ellipse cx="8" cy="17" rx="5.5" ry="9.5" fill="' + sp.ear + '" transform="rotate(-20 8 17)"/>' +
      '<ellipse cx="32" cy="17" rx="5.5" ry="9.5" fill="' + sp.ear + '" transform="rotate(20 32 17)"/>' +
      '<circle cx="20" cy="22" r="14" fill="' + sp.body + '"/>' +
      eyes + blush +
      '<ellipse cx="20" cy="26" rx="2.8" ry="2.1" fill="' + sp.nose + '"/>' +
      '<path d="M 17 29 Q 20 32 23 29" fill="none" stroke="#4A3423" stroke-width="1.4" stroke-linecap="round"/>' +
      '</svg>';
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
      return;
    }

    var m = currentMood();
    var f = Math.round(p.fullness);
    var md = Math.round(p.mood);

    $('bubble').textContent = (bubbleSession && Date.now() < bubbleSession.until) ? bubbleSession.text : BUBBLE[m];
    if (p.illness && m === 'sick' && !(bubbleSession && Date.now() < bubbleSession.until)) {
      $('bubble').textContent = p.illness.severe ? ILLNESSES[p.illness.type].severeBubble : ILLNESSES[p.illness.type].bubble;
    }
    // v0.6.1：兴奋热度阶段（脸红 / 冒汗）—— 隐藏数值，只通过表情和气泡表现出来
    var hStage = (!p.illness && m !== 'away') ? heatStage(p) : 0;
    if (hStage && !(bubbleSession && Date.now() < bubbleSession.until)) {
      $('bubble').textContent = HEAT_BUBBLE[hStage === 2 ? 'hot' : 'warm'];
    }
    $('fullness-num').textContent = f + ' / 100';
    $('fullness-fill').style.width = f + '%';
    $('fullness-bar').classList.toggle('low', f > 0 && f < 30);
    $('fullness-bar').classList.toggle('away', m === 'away');
    $('mood-num').textContent = md + ' / 100';
    $('mood-fill').style.width = md + '%';
    $('mood-bar').classList.toggle('low', m === 'sad');
    $('mood-bar').classList.toggle('away', m === 'away');

    var illSig = p.illness ? (p.illness.type + (p.illness.severe ? 'S' : '')) : '';
    var sig = m + '|' + species + '|' + p.level + '|' + p.outfit + '|' + illSig + '|h' + hStage + '|' + state.owned.join(',');
    if (renderedSig !== sig) {
      $('pet-stage').innerHTML = (m === 'away') ? awaySVG() : petSVG(m);
      renderedSig = sig;
    }
    $('pet-stage').classList.toggle('sick', m === 'sick');
    $('pet-stage').classList.toggle('heat-warm', hStage === 1);
    $('pet-stage').classList.toggle('heat-hot', hStage === 2);
    renderSickBanner(p, m);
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
      feedBtn.textContent = '🤒 生病了，没胃口';
      studyBtn.textContent = '📖 背单词，给' + sp.noun + '换特效药';
    } else {
      feedBtn.hidden = false;
      studyBtn.textContent = '📖 开始背单词';
      if (f >= CFG.FEED_BLOCK_FULLNESS) {
        feedBtn.disabled = true;
        feedBtn.textContent = '😋 吃得圆滚滚啦';
      } else if (f >= CFG.SICK_STUFFED_FULLNESS) {
        feedBtn.disabled = false;
        feedBtn.textContent = '🍖 再喂会吃撑（-' + CFG.FEED_COST + ' 🦴）';
      } else if (state.bones < CFG.FEED_COST) {
        feedBtn.disabled = false;
        feedBtn.textContent = '🍖 喂' + sp.noun + '（还差 ' + (CFG.FEED_COST - state.bones) + ' 🦴）';
      } else {
        feedBtn.disabled = false;
        feedBtn.textContent = '🍖 喂' + sp.noun + '（-' + CFG.FEED_COST + ' 🦴）';
      }
    }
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
    $('sick-ico').textContent = p.illness.severe ? '🤒' : ill.icon;
    $('sick-pet-name').textContent = p.name;
    $('sick-name').textContent = '生病了：' + ill.name;
    $('sick-sev').hidden = !p.illness.severe;
    $('sick-fill').style.width = Math.round(prog / need * 100) + '%';
    $('sick-progress-text').textContent = '疗程 ' + prog + ' / ' + need + ' 词';
    var go = $('sick-go');
    if (!p.illness.medTaken && canTakeMedicine(p)) go.textContent = '💊 去拿药';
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

  function pickType(word) {
    var m = state.wordMeta[word.en];
    if (!m || !m.seen) return 'en2zh';   // 新词先认英文
    var types = ['en2zh', 'zh2en'];
    if (canSpeak()) types.push('listen');
    if (/^[a-z]+$/.test(word.en) && word.en.length >= 3) types.push('spell');
    return types[Math.floor(Math.random() * types.length)];
  }

  function makeOptions(word, field) {
    var opts = [word[field]];
    function fill(src) {
      shuffle(src.slice()).forEach(function (w) {
        if (opts.length < 4 && opts.indexOf(w[field]) === -1) opts.push(w[field]);
      });
    }
    fill(activePool().filter(function (w) { return w[field] !== word[field]; }));
    if (opts.length < 4) {
      fill(WORDS.filter(function (w) { return w[field] !== word[field]; }));
    }
    return shuffle(opts);
  }

  function buildQuestion(word) {
    var type = pickType(word);
    var q = { word: word, type: type, tries: 0 };
    if (type === 'en2zh' || type === 'listen') {
      q.options = makeOptions(word, 'zh');
      q.answer = q.options.indexOf(word.zh);
    } else if (type === 'zh2en') {
      q.options = makeOptions(word, 'en');
      q.answer = q.options.indexOf(word.en);
    } else {
      q.letters = shuffle(word.en.split(''));
      if (word.en.length > 1 && q.letters.join('') === word.en) {
        // 打乱后还是原词：轮转一下
        q.letters.push(q.letters.shift());
      }
      q.tiles = q.letters.map(function (ch) { return { ch: ch, used: false }; });
      q.filled = [];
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

  function startRound() {
    if (!WORDS.length) { showToast('词库是空的哦～'); return; }
    tick();
    roundSeq++;
    round = {
      seq: roundSeq,
      qs: pickWords().map(buildQuestion),
      idx: 0,
      correct: 0,
      combo: 0,
      maxCombo: 0,
      locked: false,
      wasAway: !state.settings.pureMode && currentMood() === 'away'
    };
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
    $('options').hidden = false;
    $('options').innerHTML = '';
    $('spell-slots').innerHTML = '';
    $('spell-tiles').innerHTML = '';
    phEl.textContent = '';
    phEl.hidden = true;

    // 答题页右上角的小头像跟着当前宠物换
    var buddyBox = $('study-buddy-svg');
    if (buddyBox) {
      var bs = curPet().species || 'dog';
      if (buddyBox.getAttribute('data-sp') !== bs) {
        buddyBox.innerHTML = miniPetSVG(bs);
        buddyBox.setAttribute('data-sp', bs);
      }
    }

    if (q.type === 'en2zh') {
      hint.textContent = '选出正确的中文意思';
      wd.textContent = q.word.en; wd.hidden = false;
      sp.hidden = !canSpeak();
      sp.textContent = '🔊 听一听';
      if (q.word.ph) {
        phEl.textContent = '/' + q.word.ph + '/';
        phEl.hidden = false;
      }
      renderOptions(q);
    } else if (q.type === 'zh2en') {
      hint.textContent = '选出正确的英文单词';
      wd.textContent = q.word.zh; wd.hidden = false;
      sp.hidden = true;
      renderOptions(q);
    } else if (q.type === 'listen') {
      hint.textContent = '听一听，选出它的意思';
      wd.textContent = ''; wd.hidden = true;
      sp.hidden = false;
      sp.textContent = '🔊 再听一遍';
      renderOptions(q);
      speak(q.word.en);
    } else {
      hint.textContent = '点字母，拼出这个单词';
      wd.textContent = q.word.zh; wd.hidden = false;
      sp.hidden = true;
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
    if (q.type !== 'spell' || q.tiles[idx].used) return;
    if (q.filled.length >= q.tiles.length) return;
    q.tiles[idx].used = true;
    q.filled.push(idx);
    syncSpell(q);
    if (q.filled.length === q.tiles.length) onSpellComplete(q);
  }

  function onSlotClick(pos) {
    if (!round || round.locked) return;
    var q = round.qs[round.idx];
    if (q.type !== 'spell') return;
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
    } else {
      m.wrong = (m.wrong || 0) + 1;
      m.box = 0;
      m.due = now;   // 立即到期，下一轮优先复习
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
    var daily = ensureDaily();
    daily.total++;
    if (correct) {
      round.combo = (round.combo || 0) + 1;
      if (round.combo > (round.maxCombo || 0)) round.maxCombo = round.combo;
      round.correct++;
      daily.correct++;
      state.stats.totalCorrect++;
      recordAnswer(q, true);
      var cureGain = addCureProgress(1);
      SND.correct(round.combo);
      burstAt(studyPointOf(srcEl), 'ok');
      buddyReact(true);
      showStudyBg(q.word);
      var combo = round.combo;
      $('feedback').textContent = (combo >= 2 ? '太棒了！连对 ×' + combo + ' 🔥 ' : '太棒了！') + '+' + CFG.BONES_PER_CORRECT + ' 🦴' + (cureGain ? ' · 💊+1' : '');
      $('feedback').className = 'feedback ok';
      floatText('+' + CFG.BONES_PER_CORRECT + ' 🦴', combo);
    } else {
      round.combo = 0;
      recordAnswer(q, false);
      SND.wrong();
      burstAt(studyPointOf(srcEl), 'no');
      buddyReact(false);
      $('feedback').textContent = '没关系，记住它！ ' + q.word.en + (q.word.ph ? ' /' + q.word.ph + '/' : '') + ' = ' + q.word.zh;
      $('feedback').className = 'feedback no';
    }
    saveState();
    var holdMs = correct ? (q.word.pic ? CFG.HOLD_CORRECT_PIC_MS : CFG.HOLD_CORRECT_MS) : CFG.HOLD_WRONG_MS;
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
    var total = round.qs.length;
    var correct = round.correct;
    var perfect = (correct === total);

    var bones = correct * CFG.BONES_PER_CORRECT + (perfect ? CFG.PERFECT_BONUS_BONES : 0);
    var xp = correct * CFG.XP_PER_CORRECT + (perfect ? CFG.PERFECT_BONUS_XP : 0);
    var pet = curPet();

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
    return (pet && pet.illness && pet.illness.severe) ? CFG.CURE_WORDS_INJECTION : CFG.CURE_WORDS_MEDICINE;
  }
  function illnessProgress(pet) {
    return (pet && pet.illness) ? Math.min(pet.illness.progress || 0, cureNeed(pet)) : 0;
  }
  function cureNeedsInjection(pet) {
    return !!(pet && pet.illness && pet.illness.severe);
  }
  function canTakeMedicine(pet) {
    return !!(pet && pet.illness && !pet.illness.medTaken && (pet.illness.progress || 0) >= CFG.CURE_WORDS_MEDICINE);
  }
  function canInject(pet) {
    return !!(pet && pet.illness && pet.illness.severe && pet.illness.medTaken && !pet.illness.injected &&
      (pet.illness.progress || 0) >= CFG.CURE_WORDS_INJECTION);
  }

  // 答对 1 个单词，当前陪伴的生病的宠物疗程 +1（纯背词模式不推进）
  function addCureProgress(n) {
    var p = curPet();
    if (state.settings.pureMode || !p.illness) return false;
    var before = p.illness.progress || 0;
    p.illness.progress = Math.min(cureNeed(p), before + (n || 1));
    return p.illness.progress > before;
  }

  function curePet(p, how) {
    var ill = p.illness ? ILLNESSES[p.illness.type] : null;
    p.illness = null;
    p.mood = clampMood(p.mood + CFG.CURE_MOOD_GAIN);
    state.stats.cured = (state.stats.cured || 0) + 1;
    renderedSig = null;
    bubbleSession = null;
    saveState();
    checkAchievements();
    SND.win();
    showToast('🎉 ' + p.name + '痊愈啦！' + (ill ? '告别' + ill.name + '，' : '') + (how === 'inject' ? '打完针精神好多了～' : '吃了特效药好多了～'));
    heartsAround(8, ['💖', '✨', '🍀', '🎉']);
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
    showToast('💊 吃了特效药好多了！不过病得重，还要打一针才行 💉');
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
    sub.textContent = p.illness
      ? (p.illness.severe ? '🤒 重症：先吃特效药，再打一针才会好' : '🤒 轻症：背单词拿到特效药就能治好')
      : '😄 现在很健康，不用看医生';
    info.appendChild(nm); info.appendChild(sub);
    head.appendChild(av); head.appendChild(info);
    box.appendChild(head);

    if (!p.illness) {
      var okCard = document.createElement('div');
      okCard.className = 'doc-card';
      okCard.innerHTML = '<div class="doc-ill-head"><span class="doc-ill-icon">😄</span><div><div class="doc-ill-name">健健康康</div>' +
        '<div class="doc-ill-cause">记得按时喂它、多陪它玩，别吃撑也别饿着哦</div></div></div>' +
        '<div class="doc-ill-tip">💡 四种病：吃太多→积食；太饿→饿晕；太兴奋→嗨过头；太难过→闷闷病。生病要靠背单词换特效药；拖 24 小时变重症还要打针。</div>';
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
    sev.textContent = p.illness.severe ? '重症' : '轻症';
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
      injReq = '轻症不用打针；拖过 ' + CFG.SICK_SEVERE_HOURS + ' 小时没好才会变重症';
      injState = '不需要'; injCls = 'off';
    } else {
      injReq = '病得厉害要打针：答对 ' + CFG.CURE_WORDS_INJECTION + ' 个单词';
      if (p.illness.injected) { injState = '已打针 ✓'; injCls = 'done'; }
      else if (!p.illness.medTaken) { injState = '先吃特效药'; injCls = ''; }
      else if (prog >= CFG.CURE_WORDS_INJECTION) { injState = '可以打针！'; injCls = 'ready'; }
      else { injState = '还差 ' + (CFG.CURE_WORDS_INJECTION - prog) + ' 词'; injCls = ''; }
    }
    steps.appendChild(addStep('💉', '打一针', injReq, injState, injCls));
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
        n1.textContent = '病得厉害：吃完特效药还要再打一针，才完全好哦';
        acts.appendChild(n1);
      }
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
    if (p.illness) {
      showToast(sp.noun + '生病了，没力气蹭你了～去背单词换特效药吧');
      return;
    }
    var beforeMood = p.mood;
    p.mood = clampMood(p.mood + CFG.PET_MOOD_GAIN);
    var overflow = Math.max(0, beforeMood + CFG.PET_MOOD_GAIN - CFG.MOOD_MAX);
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
    floatStageText('+' + CFG.PET_MOOD_GAIN + ' 💖', 'heart');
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
    var now = Date.now();
    if (now - lastPlayAt < 900) return;
    lastPlayAt = now;

    var beforeMood = p.mood;
    p.mood = clampMood(p.mood + CFG.PLAY_MOOD_GAIN);
    p.fullness = Math.max(0, p.fullness - CFG.PLAY_FULLNESS_COST);
    var overflow = Math.max(0, beforeMood + CFG.PLAY_MOOD_GAIN - CFG.MOOD_MAX);
    var heatRes = heatUp(p, overflow);
    state.stats.plays = (state.stats.plays || 0) + 1;
    ensureDaily().plays++;
    saveState();
    checkAchievements();
    if (heatRes.sick) {
      // v0.6.1：隐藏兴奋热度满 100 → 太兴奋，嗨过头
      bubbleSession = null;
      triggerSickness(p, 'excited');
      renderHome();
      setTimeout(renderHome, 1400);
      return;
    }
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
      line = species === 'dog' ? '咬住绳子，拔呀拔！汪！🪢' : (species === 'fox' ? '拔河我可不会输，嗷呜！🪢' : '咬住绳子，一起拔呀拔！🪢');
    } else if (id === 'kite') {
      line = species === 'rabbit' ? '风筝飞得好高！我蹦起来够它！🪁' : (species === 'hamster' ? '风筝飞得好高呀，吱吱！🪁' : '风筝飞得好高！我要追它！🪁');
    } else {
      line = species === 'cat' ? '泡泡真漂亮呀～喵！💭' : '泡泡真漂亮呀～💭';
    }
    bubbleSession = { until: Date.now() + 2000, text: line };
    toyFx(id);
    floatStageText('+' + CFG.PLAY_MOOD_GAIN + ' 💖', 'heart');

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
        pg.textContent = '🍖 ' + Math.round(pet.fullness) + ' · 💖 ' + Math.round(pet.mood) +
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
      '<div class="rep-note">🐾 今天摸摸小狗 ' + (d.pets || 0) + ' 次 · 陪它玩 ' + (d.plays || 0) + ' 次</div>';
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
      '<div class="rep-note">🐾 累计摸摸 ' + (state.stats.pets || 0) + ' 次 · 陪玩 ' + (state.stats.plays || 0) + ' 次 · 已领养 ' + state.pets.length + ' / ' + PET_DEFS.length + ' 只宠物</div>';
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
      zh.className = 'wrong-zh'; zh.textContent = (w.ph ? '/' + w.ph + '/ ' : '') + w.zh;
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
      if (round && round.qs[round.idx]) speak(round.qs[round.idx].word.en);
    });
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
        !$('report').hidden || !$('wrongbook').hidden || !$('pets').hidden || !$('tutorial').hidden || !$('doctor').hidden;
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
