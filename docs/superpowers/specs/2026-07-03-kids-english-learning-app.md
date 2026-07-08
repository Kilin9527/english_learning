# 儿童英语学习平台 — 完整设计文档

> 基于 Phase 1（英语学科）实现，后续扩展语文、数学。

## 技术选型

- **框架：** Expo (React Native)，支持 Web + iOS + Android
- **导航：** Expo Router（文件系统路由），底栏 2 Tab（学习 / 积分）
- **数据层：** 无数据库。词汇数据构建时从 JSON 直接 import 到内存，积分用 `localStorage` / `AsyncStorage`
- **音频：** 预录制 WAV 文件，Web 端用 `new Audio()` 播放
- **语音** ~~`expo-speech`~~ → 已移除（浏览器兼容问题），改用 WAV 文件

## 项目结构

```
project_2_english_learning/
├── app/                          # Expo Router 页面
│   ├── _layout.tsx               # 根布局
│   ├── index.tsx                 # 重定向到 /learn
│   ├── (tabs)/
│   │   ├── _layout.tsx           # Tab 布局（学习 / 积分）
│   │   ├── learn.tsx             # 单元列表
│   │   └── points.tsx            # 积分历史
│   ├── activity-list.tsx         # 活动选择（每个单元可选择活动）
│   ├── activity-play.tsx         # 活动路由分发
│   └── result.tsx                # 完成页
├── components/
│   ├── LetterTrace.tsx           # 字母认读
│   ├── ChoiceQuiz.tsx            # 词义选择
│   └── BalloonPop.tsx            # 气球爆破
├── lib/
│   ├── db.ts                     # 数据访问层（导入 JSON → 内存，积分 → localStorage）
│   └── speech.ts                 # 语音播放 WAV + TTS 回退
├── resources/
│   ├── unit_0/ ~ unit_9/         # 词汇 WAV 音频
│   ├── alphabet/                 # 字母 WAV 音频
│   └── english_money/            # JSON 数据备份
├── english_money/                # 结构化数据（JSON，构建时 import）
├── dist/                         # Web 构建产物（静态导出）
└── docs/superpowers/
    ├── specs/                    # 设计文档
    └── plans/                    # 实现计划
```

## 数据模型

结构化数据来自 `english_money/u0.json` ~ `u9.json`，每单元包含：

```json
{
  "unit_N": {
    "title": "Unit N",
    "vocabulary": [{ "en": "word", "zh": "翻译" }],
    "sentences": [{ "en": "sentence", "zh": "翻译" }],
    "text_dialogue": [{ "speaker": "...", "en": "...", "zh": "..." }],
    "numbers": [{ "value": 1, "en": "one", "zh": "一" }],
    "colours": [{ "en": "red", "zh": "红色" }]
  }
}
```

## 学习活动

### 1. 字母认读 (`letter_trace`)

- 26 个字母随机排序
- 点击字母卡片播放 `resources/alphabet/{letter}.wav`
- 逐个浏览，完成 26 个后结算积分（每字母 +1）
- 数据源：内置数组

### 2. 词义选择 (`choice_quiz`)

- 显示英文单词 + 4 个中文选项
- **选对**：绿色高亮 + 「下一题」按钮手动换题
- **选错**：抖动动画 + 短暂淡红背景，结束后恢复白色，不锁定可继续选
- 每轮 10 题，答对 +1 分
- 首次进入自动发音，点击英文单词可重放
- 干扰项从同一单元随机抽取

### 3. 气球爆破 (`balloon_pop`)

- 气球显示英文单词，播放发音后匹配点击
- 运动轨迹：**贝塞尔曲线**（俯视图），每条路径由 4 段曲线拼接成连续环路
- **选对**：气球爆破（放大 + 淡出），进入下一题
- **选错**：抖动，可继续选择
- 每轮 10 题，答对 +1 分
- 数据源：`getVocabulary(unitId)` 随机组题

## 积分系统

- 每次答对 +1 积分，记录到 `localStorage`
- 积分页面展示总积分 + 历史明细
- 用于未来商城模块购买虚拟人物装扮

## 音频资源规范

```
resources/unit_{unitId}/{word}.wav     — 词汇发音（word 为英文小写）
resources/alphabet/{letter}.wav        — 字母发音（letter 为 a-z）
```

## 已解决的问题

- ~~`expo-sqlite`~~ → localStorage（浏览器无原生 SQLite）
- ~~`expo-speech`~~ → 预录制 WAV 文件（Chrome TTS 不稳定）
- SPA 路由刷新 404 → 自定义 server 回退到 `index.html`
- `registerWebModule` 模块注册崩溃 → `arguments[1]` 后备
- `getUnits()` 同步/异步不匹配 → 统一改为同步

## Phase 2 计划

- 语文（拼音 + 汉字认读）、数学（运算 + 应用题）
- 养成模块（虚拟小人 + 换装）
- 商城模块（积分购买服装）
- expo-sqlite 可恢复用于复杂数据查询
