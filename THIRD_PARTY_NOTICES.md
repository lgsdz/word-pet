# 第三方开源与数据声明（THIRD_PARTY_NOTICES）

`word-pet`（单词小狗）自身代码为原创；v0.4 / v0.5 / v0.7 / v0.7.1 引入/参考了以下第三方成果，按许可证登记。

## 1. RealKai42/qwerty-learner（词表数据）

- 仓库：https://github.com/RealKai42/qwerty-learner
- 许可证：GPL-3.0
- 用途：**只取词单数据**——`public/dicts/PEPXiaoXue3_1_T.json` ~ `PEPXiaoXue6_2_T.json`（人教版 PEP 小学英语 3–6 年级共 8 册）中的「英文 / 中文释义 / 音标」，清洗整理后生成 `js/words.js`。
- 未使用其任何程序代码。
- 提示：词单来源仓库为 GPL-3.0；若本游戏后续商用或上架微信小游戏，建议自行对照人教版教材重新核对/整理词表，以规避许可证与教材数据版权风险。

## 2. skywind3000/ECDICT（词典数据）

- 仓库：https://github.com/skywind3000/ECDICT
- 许可证：MIT
- 用途：用其中的 `phonetic` 为词单中缺失音标的单词/短语（按组成词拼接）补充音标。
- 本仓库与网页端**不打包** ECDICT 完整 CSV（约 66 MB）；仅生成结果中的音标字段受益。

## 3. qiqikuaidianpao/mypet（交互设计参考）

- 仓库：https://github.com/qiqikuaidianpao/mypet
- 许可证：MIT
- 用途：v0.4 的待机小动作（打哈欠 / 伸懒腰 / 抖抖 / 蹦一下、闲时氛围粒子）参考其浏览器电子宠物的交互模式，使用本项目自己的内联 SVG + CSS/JS 重写（`js/app.js` 中 `scheduleIdle` / `maybeIdleAct` / `ambientSpark` 与 `css/style.css` 中 `idle-*` 动画），未直接拷贝其源码文件。

## 4. jdecked/twemoji（v0.5 答对配图 + v0.7 补全：emoji 图形）

- 仓库：https://github.com/jdecked/twemoji （Twitter Twemoji 的维护分支）
- 许可证：图形 **CC-BY 4.0**（代码 MIT）
- 用途：v0.5 中 471 个词条的 emoji 配图；v0.7 补全后共 **680** 个词条用 emoji 配图、另有 2 个玩具图标（拔河绳 `1faa2.svg` / 小风筝 `1fa81.svg`），去重后共 **484 个 SVG**，存于 `img/emoji/<codepoint>.svg`。
- 署名：图形版权归 Twitter, Inc. 及其他贡献者（Twemoji），许可全文 https://creativecommons.org/licenses/by/4.0/ 。本仓库保留本署名与许可链接。

> v0.7 新增的 `img/custom/*.svg`（52 个：数字键帽 / 序数卡 / 楼层卡 / 星期卡 / 月份卡 / 方位示意图）为本项目自绘原创图形（记录见 `pic_sources.json` 的 `custom` 段），其中数字键帽内部引用了 Twemoji 键帽 SVG（同为 CC-BY 4.0，已在 `img/emoji/` 中）。

## 5. 英文维基百科 / 维基共享资源（v0.5 答对配图：实物/场景照片）

- 来源：英文维基百科条目的首图（缩略图约 500px），文件托管于 Wikimedia Commons；共 61 个词条 → 60 张图片，存于 `img/words/<slug>.<jpg|png>`。
- 许可证：逐张不同（Public domain 12、CC0 3、CC BY 9、CC BY-SA 35、FAL 1），完整记录见 [`pic_sources.json`](pic_sources.json)（每张含 `wiki_title` / `page_url` / `file` / `license` / `license_url` / `artist` / `credit`）。
- 署名：已按 `pic_sources.json` 逐张保留作者署名、来源链接与许可声明；CC BY-SA 图片的衍生作品需以相同许可共享。

## 6. microsoft/fluentui-emoji（v0.7.1 / v0.8.0 宠物形象与服装：3D emoji 图形）

- 仓库：https://github.com/microsoft/fluentui-emoji
- 许可证：**MIT**（图形与代码均为 MIT，Copyright (c) Microsoft Corporation）
- 用途：v0.7.1 起宠物形象与服装改用该项目的 3D PNG 素材（原图直接使用、未修改内容，仅在页面中缩放/叠加；**v0.8.0 起 5 只宠物全部换成 3D 全身图**，旧的脸谱图 `hamster.png` / `fox.png` 已删除）：
  - 宠物 5 个（全身）：`img/pets/dog.png`（`assets/Dog/3D/dog_3d.png`）、`cat.png`（`assets/Cat/3D/cat_3d.png`）、`rabbit.png`（`assets/Rabbit/3D/rabbit_3d.png`）、`mouse.png`（`assets/Mouse/3D/mouse_3d.png`）、`chipmunk.png`（`assets/Chipmunk/3D/chipmunk_3d.png`），均 256×256。
  - 服装 5 个：`outfit-bow.png`（`Ribbon`）、`outfit-hat.png`（`Top hat`）、`outfit-scarf.png`（`Scarf`）、`outfit-glasses.png`（`Sunglasses`）、`outfit-crown.png`（`Crown`），均 `3D/*.png`。
- 署名：图形版权归 Microsoft Corporation（Fluent Emoji，MIT License）。本仓库保留本声明与下方 MIT 许可文本。

> v0.8.0 新增的 `js/lessons.js`（句子/对话/分类/谜语数据）与病床/吊瓶内联 SVG 为本项目原创。

## 7. 未使用但调研过的项目

- ts-fsrs（MIT）、Fluent Emoji Animated（MIT 动画版，未用其 Lottie 动画）、Petdex、krepagotchi-game（MIT）、couple-home（MIT）、petos、web-mascot 等：v0.4 / v0.5 均未引入代码或素材。
- 复习算法仍为本项目自写的间隔盒子；后续若接入 ts-fsrs，再在此登记。

## MIT 许可证要点

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

（完整条款以各项目仓库 LICENSE 文件为准。）
