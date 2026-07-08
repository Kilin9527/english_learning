# Kids English Learning App — 实现总结

> 状态：Phase 1 已完成（2026-07-03）
>
> 原始实现计划 (`2026-06-30-...`) 中的数据库+SQLite+expo-speech方案与实际实现有较大偏差，此文件为实际状态的记录。

## 实际架构变更（vs 原始计划）

| 原始计划 | 实际实现 | 原因 |
|----------|----------|------|
| expo-sqlite + 本地 DB | 无数据库，JSON 直接 import 到内存 | 数据量小（< 200 词），不需要 SQL |
| expo-speech (TTS) | 预录制 WAV 文件 | Chrome TTS 不稳定，WAV 更可靠 |
| 积分用 SQLite | 积分用 localStorage | 只有 INSERT + SUM 操作 |
| 4 个活动（含 flashcard） | 3 个活动（去掉 flashcard） | 小朋友不识字 |
| 选择题自动换题 | 点击「下一题」按钮手动换题 | 用户要求 |
| 答案错误变红 + 锁定 | 抖动 + 短暂红色 + 可重试 | 用户要求 |
| Python HTTP server | Node.js server (/tmp/server.mjs) | Python 进程不稳定 |

## 已实现活动

### 1. 字母认读 (LetterTrace)
- 文件：`components/LetterTrace.tsx`
- 26 字母随机排序，逐字母学习，点击听 WAV 发音

### 2. 词义选择 (ChoiceQuiz)  
- 文件：`components/ChoiceQuiz.tsx`
- 选对绿色高亮 + 下一题按钮；选错抖动 + 淡红背景 + 可重试

### 3. 气球爆破 (BalloonPop)
- 文件：`components/BalloonPop.tsx`
- 贝塞尔曲线路径运动（俯视图），英文单词显示
- 动画：Animated API + useNativeDriver

## 构建与运行

```bash
# 构建
npx expo export --platform web
cp -r resources dist/

# 运行（先安装 serve）
npm install -g serve
serve dist -s -p 3000

# 或使用 Node.js server
node /tmp/server.mjs
```

## 数据流

```
english_money/u*.json  ──import──→  lib/db.ts (内存)
                                          │
                        getUnits() ───────┼→ app/ 页面
                        getVocabulary() ──┼→ components/
                        getQuestionSet() ─┘
                        
积分: points_record  ──→  localStorage
音频: resources/*.wav ──→  <audio> / new Audio()
```

## 后续计划

- **语文/数学学科**：类似 JSON 数据格式 + 对应活动组件
- **养成模块**：虚拟小人换装，积分购买
- **商城模块**：积分消费
- **expo-sqlite**：需要复杂查询时恢复使用
