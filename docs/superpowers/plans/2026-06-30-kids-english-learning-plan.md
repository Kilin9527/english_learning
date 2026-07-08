 # Kids English Learning App — Implementation Plan

 > **For agentic workers:** Use `using-superpowers` → `subagent-driven-development` or `executing-plans` to implement task-by-task.

 **Goal:** Build a kid-friendly English learning app (Expo, React Native) with letter tracing, word flashcards, and multiple-choice quizzes, backed by local SQLite and pre-loaded textbook data.

 **Architecture:** Expo Router for navigation, expo-sqlite for local DB (seeded from bundled JSON on first launch), React built-in state with a thin DAL (`lib/db.ts`). Three activity components share a common activity-play screen that routes by type.

 **Tech Stack:** Expo SDK 52+, TypeScript, expo-router, expo-sqlite, expo-speech (TTS), React Native built-in components.

 ## Global Constraints

 - No backend, no login, pure local app
 - Data seeded from `english_money/u0.json` ~ `u9.json` on first launch
 - Phase 1: English only (letters, vocabulary, choice quiz)
 - 2 tabs: Learn, Points
 - No state management library (useState + DAL)
 - No runtime JSON import UI

 ---

 ### Task 1: Project Initialization

 **Files:**
 - Create: `package.json`, `app.json`, `tsconfig.json`, `app/_layout.tsx`

 **Interfaces:**
 - Produces: Expo project ready with required dependencies installed

 - [ ] **Step 1: Create Expo project**

 ```bash
 cd /Users/kilin/Desktop/workspace/project_2_english_learning
 npx create-expo-app@latest . --template blank-typescript -- --no-install
 ```

 - [ ] **Step 2: Install dependencies**

 ```bash
 cd /Users/kilin/Desktop/workspace/project_2_english_learning
 npm install expo-router expo-sqlite expo-speech expo-constants @expo/vector-icons react-native-safe-area-context react-native-screens react-native-gesture-handler
 ```

 - [ ] **Step 3: Configure app.json for expo-router**

 ```json
 // app.json — ensure these keys exist:
 {
   "expo": {
     "scheme": "kids-english",
     "plugins": ["expo-router"],
     "name": "Kids English",
     "slug": "kids-english"
   }
 }
 ```

 - [ ] **Step 4: Verify install**

 ```bash
 npx expo start --web
 ```
 Expected: App launches in browser showing blank screen (no pages yet).

 ---

 ### Task 2: Database Layer

 **Files:**
 - Create: `lib/db.ts`

 **Interfaces:**
 - Produces:
   - `async function initDb(): Promise<SQLiteDatabase>` — call once at app start
   - `function getUnits(db: SQLiteDatabase): Unit[]`
   - `function getVocabulary(db: SQLiteDatabase, unitId: number): VocabWord[]`
   - `function getQuestionSet(db: SQLiteDatabase, unitId: number, count: number): QuizQuestion[]`
   - `function addPoints(db: SQLiteDatabase, itemType: string, itemId: number, points: number): void`
   - `function getTotalPoints(db: SQLiteDatabase): number`
   - `function getPointsHistory(db: SQLiteDatabase): PointsRecord[]`

 - [ ] **Step 1: Create `lib/db.ts` — schema + seed + query functions**

 ```typescript
 import * as SQLite from 'expo-sqlite';
import u0 from '../english_money/u0.json';
import u1 from '../english_money/u1.json';
import u2 from '../english_money/u2.json';
import u3 from '../english_money/u3.json';
import u4 from '../english_money/u4.json';
import u5 from '../english_money/u5.json';
import u6 from '../english_money/u6.json';
import u7 from '../english_money/u7.json';
import u8 from '../english_money/u8.json';
import u9 from '../english_money/u9.json';
const unitsData = [u0, u1, u2, u3, u4, u5, u6, u7, u8, u9];

 export interface Unit {
   id: number;
   subject_id: number;
   title: string;
   sort_order: number;
 }

 export interface VocabWord {
   id: number;
   unit_id: number;
   en: string;
   zh: string;
   sort_order: number;
 }

 export interface QuizQuestion {
   word: VocabWord;
   options: string[]; // 4 Chinese meanings, index 0 = correct
 }

 export interface PointsRecord {
   id: number;
   item_type: string;
   item_id: number;
   points: number;
   completed_at: string;
 }

 let db: SQLite.Database | null = null;

 export async function initDb(): Promise<SQLite.Database> {
   if (db) return db;
   db = await SQLite.openDatabaseAsync('kids_english.db');

   await db.execAsync(`
     CREATE TABLE IF NOT EXISTS subjects (
       id INTEGER PRIMARY KEY,
       code TEXT NOT NULL,
       name TEXT NOT NULL
     );
     CREATE TABLE IF NOT EXISTS units (
       id INTEGER PRIMARY KEY,
       subject_id INTEGER NOT NULL,
       title TEXT NOT NULL,
       sort_order INTEGER NOT NULL
     );
     CREATE TABLE IF NOT EXISTS vocabulary (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       unit_id INTEGER NOT NULL,
       en TEXT NOT NULL,
       zh TEXT NOT NULL,
       sort_order INTEGER NOT NULL
     );
     CREATE TABLE IF NOT EXISTS letters (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       char TEXT NOT NULL,
       sort_order INTEGER NOT NULL
     );
     CREATE TABLE IF NOT EXISTS points_record (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       item_type TEXT NOT NULL,
       item_id INTEGER NOT NULL,
       points INTEGER NOT NULL,
       completed_at TEXT NOT NULL DEFAULT (datetime('now'))
     );
   `);

   // Seed if empty
   const count = await db.getFirstAsync<{ cnt: number }>(
     'SELECT COUNT(*) as cnt FROM subjects'
   );
   if (count?.cnt === 0) {
     await seedData(db, unitsData);
   }

   return db;
 }

 async function seedData(database: SQLite.Database, data: any[]): Promise<void> {
   // Insert English subject
   await database.runAsync(
     'INSERT INTO subjects (id, code, name) VALUES (1, ?, ?)',
     'english', '英语'
   );

   // Insert letters A-Z
   const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
   for (let i = 0; i < letters.length; i++) {
     await database.runAsync(
       'INSERT INTO letters (char, sort_order) VALUES (?, ?)',
       letters[i], i
     );
   }

   // Seed units + vocabulary from bundled JSON
   for (let unitNum = 0; unitNum < data.length; unitNum++) {
     const json = data[unitNum];
     const unitKey = `unit_${unitNum}`;
     const unitData = json[unitKey];
     if (!unitData) continue;

     await database.runAsync(
       'INSERT INTO units (id, subject_id, title, sort_order) VALUES (?, 1, ?, ?)',
       unitNum, unitData.title || `Unit ${unitNum}`, unitNum
     );

     if (unitData.vocabulary) {
       for (let vi = 0; vi < unitData.vocabulary.length; vi++) {
         const v = unitData.vocabulary[vi];
         await database.runAsync(
           'INSERT INTO vocabulary (unit_id, en, zh, sort_order) VALUES (?, ?, ?, ?)',
           unitNum, v.en, v.zh, vi
         );
       }
     }
   }
 }

 export async function getUnits(database: SQLite.Database): Promise<Unit[]> {
   return database.getAllAsync<Unit>(
     'SELECT * FROM units WHERE subject_id = 1 ORDER BY sort_order'
   );
 }

 export async function getVocabulary(
   database: SQLite.Database, unitId: number
 ): Promise<VocabWord[]> {
   return database.getAllAsync<VocabWord>(
     'SELECT * FROM vocabulary WHERE unit_id = ? ORDER BY sort_order',
     unitId
   );
 }

 export async function getQuestionSet(
   database: SQLite.Database, unitId: number, count: number = 10
 ): Promise<QuizQuestion[]> {
   const words = await getVocabulary(database, unitId);
   if (words.length < 4) return [];

   // Shuffle and pick `count` words
   const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, count);

   return shuffled.map((word, i) => {
     // Pick 3 distractors from the same unit (excluding the correct answer)
     const others = words.filter(w => w.id !== word.id);
     const distractors = [...others]
       .sort(() => Math.random() - 0.5)
       .slice(0, 3)
       .map(w => w.zh);
     // Correct answer first, then shuffle for display
     const options = [word.zh, ...distractors].sort(() => Math.random() - 0.5);
     return { word, options };
   });
 }

 export async function addPoints(
   database: SQLite.Database, itemType: string, itemId: number, points: number
 ): Promise<void> {
   await database.runAsync(
     'INSERT INTO points_record (item_type, item_id, points) VALUES (?, ?, ?)',
     itemType, itemId, points
   );
 }

 export async function getTotalPoints(database: SQLite.Database): Promise<number> {
   const row = await database.getFirstAsync<{ total: number }>(
     'SELECT COALESCE(SUM(points), 0) as total FROM points_record'
   );
   return row?.total ?? 0;
 }

 export async function getPointsHistory(
   database: SQLite.Database
 ): Promise<PointsRecord[]> {
   return database.getAllAsync<PointsRecord>(
     'SELECT * FROM points_record ORDER BY completed_at DESC'
   );
 }
 ```

 - [ ] **Step 2: Verify DB file compiles**

 ```bash
 npx tsc --noEmit lib/db.ts
 ```
 Expected: No type errors.

 ---

 ### Task 3: Navigation Shell

 **Files:**
 - Create: `app/_layout.tsx`, `app/(tabs)/_layout.tsx`

 **Interfaces:**
 - Consumes: `initDb` from `lib/db.ts`
 - Produces: Tab navigation with "学习" and "积分" tabs, DB initialized at app start

 - [ ] **Step 1: Create `app/_layout.tsx` — root layout**

 ```tsx
 import { Stack } from 'expo-router';
 import { useEffect, useState } from 'react';
 import { View, Text, ActivityIndicator } from 'react-native';
 import { initDb } from '../lib/db';

 export default function RootLayout() {
   const [ready, setReady] = useState(false);
   const [error, setError] = useState<string | null>(null);

   useEffect(() => {
     initDb()
       .then(() => setReady(true))
       .catch((e) => setError(e.message));
   }, []);

   if (error) {
     return (
       <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
         <Text>数据库初始化失败: {error}</Text>
       </View>
     );
   }

   if (!ready) {
     return (
       <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
         <ActivityIndicator size="large" />
         <Text style={{ marginTop: 12 }}>加载中...</Text>
       </View>
     );
   }

   return <Stack screenOptions={{ headerShown: false }} />;
 }
 ```

 - [ ] **Step 2: Create `app/(tabs)/_layout.tsx` — tab layout**

 ```tsx
 import { Tabs } from 'expo-router';
 import { Ionicons } from '@expo/vector-icons';

 export default function TabLayout() {
   return (
     <Tabs screenOptions={{ headerShown: false }}>
       <Tabs.Screen
         name="learn"
         options={{
           title: '学习',
           tabBarIcon: ({ color, size }) => (
             <Ionicons name="book-outline" size={size} color={color} />
           ),
         }}
       />
       <Tabs.Screen
         name="points"
         options={{
           title: '积分',
           tabBarIcon: ({ color, size }) => (
             <Ionicons name="star-outline" size={size} color={color} />
           ),
         }}
       />
     </Tabs>
   );
 }
 ```

 - [ ] **Step 3: Verify navigation renders**

 ```bash
 npx expo start --web
 ```
 Expected: Bottom tab bar visible with "学习" and "积分" tabs. Both tabs show blank content (pages not yet created).

 ---

 ### Task 4: Unit List Screen

 **Files:**
 - Create: `app/(tabs)/learn.tsx`

 **Interfaces:**
 - Consumes: `initDb`, `getUnits` from `lib/db.ts`
 - Produces: Scrollable list of units. Tapping a unit navigates to activity list.

 - [ ] **Step 1: Create `app/(tabs)/learn.tsx`**

 ```tsx
 import { useEffect, useState } from 'react';
 import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
 import { router } from 'expo-router';
 import { initDb, getUnits, type Unit } from '../../lib/db';
 import type * as SQLite from 'expo-sqlite';

 export default function LearnScreen() {
   const [units, setUnits] = useState<Unit[]>([]);
   const [db, setDb] = useState<SQLite.Database | null>(null);

   useEffect(() => {
     initDb().then((database) => {
       setDb(database);
       getUnits(database).then(setUnits);
     });
   }, []);

   return (
     <View style={styles.container}>
       <Text style={styles.header}>英语学习</Text>
       <FlatList
         data={units}
         keyExtractor={(item) => item.id.toString()}
         renderItem={({ item }) => (
           <TouchableOpacity
             style={styles.unitCard}
             onPress={() =>
               router.push({ pathname: '/activity-list', params: { unitId: item.id, title: item.title } })
             }
           >
             <Text style={styles.unitTitle}>{item.title}</Text>
           </TouchableOpacity>
         )}
         contentContainerStyle={styles.list}
       />
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, backgroundColor: '#f5f0eb' },
   header: { fontSize: 28, fontWeight: '700', padding: 20, color: '#333' },
   list: { paddingHorizontal: 16 },
   unitCard: {
     backgroundColor: '#fff',
     borderRadius: 12,
     padding: 20,
     marginBottom: 12,
     shadowColor: '#000',
     shadowOpacity: 0.06,
     shadowOffset: { width: 0, height: 2 },
     shadowRadius: 4,
     elevation: 2,
   },
   unitTitle: { fontSize: 18, fontWeight: '600', color: '#333' },
 });
 ```

 - [ ] **Step 2: Verify unit list renders**

 ```bash
 npx expo start --web
 ```
 Expected: "学习" tab shows list of units (Unit 0 through Unit 9). Tapping navigates to blank activity-list page (404 until Task 5).

 ---

 ### Task 5: Activity List Screen

 **Files:**
 - Create: `app/activity-list.tsx`

 **Interfaces:**
 - Consumes: `router` params `{ unitId: string, title: string }`
 - Produces: List of 3 activity types. Tapping navigates to activity-play.

 - [ ] **Step 1: Create `app/activity-list.tsx`**

 ```tsx
 import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
 import { router, useLocalSearchParams } from 'expo-router';
 import { Ionicons } from '@expo/vector-icons';

 const ACTIVITIES = [
   { type: 'letter_trace', label: '字母认读', icon: 'text-outline' as const, color: '#4A90D9' },
   { type: 'flashcard', label: '单词认读', icon: 'copy-outline' as const, color: '#50B86C' },
   { type: 'choice_quiz', label: '词义选择', icon: 'checkbox-outline' as const, color: '#E8953A' },
 ];

 export default function ActivityListScreen() {
   const { unitId, title } = useLocalSearchParams<{ unitId: string; title: string }>();

   return (
     <View style={styles.container}>
       <Text style={styles.header}>{title}</Text>
       {ACTIVITIES.map((act) => (
         <TouchableOpacity
           key={act.type}
           style={[styles.card, { borderLeftColor: act.color }]}
           onPress={() =>
             router.push({
               pathname: '/activity-play',
               params: { unitId, activityType: act.type },
             })
           }
         >
           <Ionicons name={act.icon} size={28} color={act.color} />
           <Text style={styles.cardLabel}>{act.label}</Text>
           <Ionicons name="chevron-forward" size={20} color="#ccc" />
         </TouchableOpacity>
       ))}
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, backgroundColor: '#f5f0eb', padding: 16 },
   header: { fontSize: 24, fontWeight: '700', marginBottom: 20, color: '#333' },
   card: {
     flexDirection: 'row',
     alignItems: 'center',
     backgroundColor: '#fff',
     borderRadius: 12,
     padding: 18,
     marginBottom: 12,
     borderLeftWidth: 4,
     gap: 12,
   },
   cardLabel: { fontSize: 17, fontWeight: '600', flex: 1, color: '#333' },
 });
 ```

 - [ ] **Step 2: Verify activity list renders**

 ```bash
 npx expo start --web
 ```
 Expected: Tapping a unit shows "字母认读", "单词认读", "词义选择" cards. Tapping navigates to activity-play (blank until Task 6).

 ---

 ### Task 6: Activity Play Screen + Letter Trace Component

 **Files:**
 - Create: `app/activity-play.tsx`, `components/LetterTrace.tsx`

 **Interfaces:**
 - Consumes: `router` params `{ unitId, activityType }`, `initDb` from `lib/db.ts`
 - Produces: Letter tracing activity with pronunciation, navigates to result on completion

 - [ ] **Step 1: Create `components/LetterTrace.tsx`**

 ```tsx
 import { useState, useCallback } from 'react';
 import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
 import * as Speech from 'expo-speech';

 const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

 interface Props {
   onComplete: (score: number) => void;
 }

 export default function LetterTrace({ onComplete }: Props) {
   const [index, setIndex] = useState(0);
   const [score, setScore] = useState(0);
   const current = LETTERS[index];

   const speak = useCallback(() => {
     Speech.speak(current, { language: 'en-US', rate: 0.7 });
   }, [current]);

   const next = () => {
     if (index >= LETTERS.length - 1) {
       onComplete(score + LETTERS.length);
     } else {
       setIndex(index + 1);
       setScore(score + 1);
     }
   };

   return (
     <View style={styles.container}>
       <TouchableOpacity onPress={speak} style={styles.letterBox}>
         <Text style={styles.letter}>{current}</Text>
         <Text style={styles.hint}>点击听发音</Text>
       </TouchableOpacity>
       <TouchableOpacity style={styles.nextBtn} onPress={next}>
         <Text style={styles.nextText}>
           {index >= LETTERS.length - 1 ? '完成' : '下一个'}
         </Text>
       </TouchableOpacity>
       <Text style={styles.counter}>
         {index + 1} / {LETTERS.length}
       </Text>
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 },
   letterBox: {
     width: 160, height: 160,
     backgroundColor: '#4A90D9',
     borderRadius: 20,
     alignItems: 'center',
     justifyContent: 'center',
   },
   letter: { fontSize: 72, fontWeight: '700', color: '#fff' },
   hint: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
   nextBtn: {
     backgroundColor: '#50B86C',
     paddingHorizontal: 40, paddingVertical: 14,
     borderRadius: 12,
   },
   nextText: { fontSize: 18, fontWeight: '600', color: '#fff' },
   counter: { fontSize: 14, color: '#999' },
 });
 ```

 - [ ] **Step 2: Create `app/activity-play.tsx` — routes to correct component**

 ```tsx
 import { useLocalSearchParams, router } from 'expo-router';
 import LetterTrace from '../components/LetterTrace';

 // ponytail: Components for flashcard & quiz added in their respective tasks

 export default function ActivityPlayScreen() {
   const { unitId, activityType } = useLocalSearchParams<{
     unitId: string;
     activityType: string;
   }>();

   const handleComplete = (score: number) => {
     router.replace({
       pathname: '/result',
       params: { score: score.toString(), activityType },
     });
   };

   if (activityType === 'letter_trace') {
     return <LetterTrace onComplete={handleComplete} />;
   }

   // Placeholder for other types until their tasks are done
   return null;
 }
 ```

 - [ ] **Step 3: Verify letter trace works**

 ```bash
 npx expo start --web
 ```
 Expected: Navigate to 字母认读, letters display with tap-to-speak, "下一个" button advances through A-Z, "完成" navigates to result (blank).

 ---

 ### Task 7: Flash Card Component

 **Files:**
 - Create: `components/FlashCard.tsx`
 - Modify: `app/activity-play.tsx` (add flashcard route)

 **Interfaces:**
 - Consumes: `getVocabulary` from `lib/db.ts`
 - Produces: `(score: number) => void` callback on completion

 - [ ] **Step 1: Create `components/FlashCard.tsx`**

 ```tsx
 import { useEffect, useState, useCallback } from 'react';
 import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
 import * as Speech from 'expo-speech';
 import { initDb, getVocabulary, addPoints, type VocabWord } from '../lib/db';
 import type * as SQLite from 'expo-sqlite';

 interface Props {
   unitId: number;
   onComplete: (score: number) => void;
 }

 export default function FlashCard({ unitId, onComplete }: Props) {
   const [words, setWords] = useState<VocabWord[]>([]);
   const [index, setIndex] = useState(0);
   const [showZh, setShowZh] = useState(false);
   const [db, setDb] = useState<SQLite.Database | null>(null);

   useEffect(() => {
     initDb().then(async (database) => {
       setDb(database);
       const vocab = await getVocabulary(database, unitId);
       setWords(vocab);
     });
   }, [unitId]);

   const speak = useCallback((word: string) => {
     Speech.speak(word, { language: 'en-US', rate: 0.7 });
   }, []);

   if (words.length === 0) {
     return <Text style={styles.empty}>本单元暂无词汇</Text>;
   }

   const current = words[index];

   const next = async () => {
     if (db) {
       await addPoints(db, 'flashcard', current.id, 1);
     }
     if (index >= words.length - 1) {
       onComplete(words.length);
     } else {
       setIndex(index + 1);
       setShowZh(false);
     }
   };

   return (
     <View style={styles.container}>
       <TouchableOpacity
         style={styles.card}
         onPress={() => {
           speak(current.en);
           setShowZh(!showZh);
         }}
       >
         <Text style={styles.en}>{current.en}</Text>
         {showZh && <Text style={styles.zh}>{current.zh}</Text>}
         <Text style={styles.hint}>点击发音 / 查看中文</Text>
       </TouchableOpacity>
       <TouchableOpacity style={styles.nextBtn} onPress={next}>
         <Text style={styles.nextText}>
           {index >= words.length - 1 ? '完成' : '下一个'}
         </Text>
       </TouchableOpacity>
       <Text style={styles.counter}>
         {index + 1} / {words.length}
       </Text>
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 },
   card: {
     width: 200, minHeight: 160,
     backgroundColor: '#50B86C',
     borderRadius: 16,
     alignItems: 'center',
     justifyContent: 'center',
     padding: 20,
   },
   en: { fontSize: 32, fontWeight: '700', color: '#fff' },
   zh: { fontSize: 22, color: 'rgba(255,255,255,0.9)', marginTop: 12 },
   hint: { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 16 },
   nextBtn: {
     backgroundColor: '#4A90D9',
     paddingHorizontal: 40, paddingVertical: 14,
     borderRadius: 12,
   },
   nextText: { fontSize: 18, fontWeight: '600', color: '#fff' },
   counter: { fontSize: 14, color: '#999' },
   empty: { textAlign: 'center', marginTop: 40, fontSize: 16, color: '#999' },
 });
 ```

 - [ ] **Step 2: Add flashcard route to `app/activity-play.tsx`**

 ```tsx
 import { useLocalSearchParams, router } from 'expo-router';
 import LetterTrace from '../components/LetterTrace';
 import FlashCard from '../components/FlashCard';

 export default function ActivityPlayScreen() {
   const { unitId, activityType } = useLocalSearchParams<{
     unitId: string;
     activityType: string;
   }>();

   const handleComplete = (score: number) => {
     router.replace({
       pathname: '/result',
       params: { score: score.toString(), activityType },
     });
   };

   if (activityType === 'letter_trace') {
     return <LetterTrace onComplete={handleComplete} />;
   }

   if (activityType === 'flashcard' && unitId) {
     return <FlashCard unitId={Number(unitId)} onComplete={handleComplete} />;
   }

   return null;
 }
 ```

 - [ ] **Step 3: Verify flash card works**

 ```bash
 npx expo start --web
 ```
 Expected: Navigate to a unit → 单词认读. Cards show English word, tap to hear pronunciation and reveal Chinese, "下一个" advances through all words.

 ---

 ### Task 8: Choice Quiz Component

 **Files:**
 - Create: `components/ChoiceQuiz.tsx`
 - Modify: `app/activity-play.tsx` (add quiz route)

 **Interfaces:**
 - Consumes: `getQuestionSet`, `addPoints` from `lib/db.ts`
 - Produces: `(score: number) => void` callback on completion

 - [ ] **Step 1: Create `components/ChoiceQuiz.tsx`**

 ```tsx
 import { useEffect, useState } from 'react';
 import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
 import * as Speech from 'expo-speech';
 import { initDb, getQuestionSet, addPoints, type QuizQuestion } from '../lib/db';
 import type * as SQLite from 'expo-sqlite';

 interface Props {
   unitId: number;
   onComplete: (score: number) => void;
 }

 export default function ChoiceQuiz({ unitId, onComplete }: Props) {
   const [questions, setQuestions] = useState<QuizQuestion[]>([]);
   const [index, setIndex] = useState(0);
   const [score, setScore] = useState(0);
   const [selected, setSelected] = useState<string | null>(null);
   const [showResult, setShowResult] = useState(false);
   const [db, setDb] = useState<SQLite.Database | null>(null);

   useEffect(() => {
     initDb().then(async (database) => {
       setDb(database);
       const qs = await getQuestionSet(database, unitId, 10);
       setQuestions(qs);
     });
   }, [unitId]);

   if (questions.length === 0) {
     return <Text style={styles.empty}>本单元词汇不足，无法出题</Text>;
   }

   const q = questions[index];
   if (!q) {
     onComplete(score);
     return null;
   }

   const handleSelect = async (option: string) => {
     setSelected(option);
     setShowResult(true);
     if (option === q.word.zh && db) {
       setScore(score + 1);
       await addPoints(db, 'choice_quiz', q.word.id, 1);
     }
   };

   const next = () => {
     if (index >= questions.length - 1) {
       onComplete(score);
     } else {
       setIndex(index + 1);
       setSelected(null);
       setShowResult(false);
     }
   };

   return (
     <View style={styles.container}>
       <TouchableOpacity onPress={() => Speech.speak(q.word.en, { language: 'en-US', rate: 0.7 })}>
         <Text style={styles.question}>{q.word.en}</Text>
       </TouchableOpacity>
       <Text style={styles.hint}>选出正确的中文意思</Text>

       {q.options.map((opt, i) => {
         let bgColor = '#fff';
         if (showResult) {
           if (opt === q.word.zh) bgColor = '#d4edda';
           else if (opt === selected) bgColor = '#f8d7da';
         }
         return (
           <TouchableOpacity
             key={i}
             style={[styles.option, { backgroundColor: bgColor }]}
             onPress={() => !showResult && handleSelect(opt)}
             disabled={showResult}
           >
             <Text style={styles.optionText}>{opt}</Text>
           </TouchableOpacity>
         );
       })}

       {showResult && (
         <TouchableOpacity style={styles.nextBtn} onPress={next}>
           <Text style={styles.nextText}>
             {index >= questions.length - 1 ? '查看结果' : '下一题'}
           </Text>
         </TouchableOpacity>
       )}

       <Text style={styles.counter}>
         {index + 1} / {questions.length}
       </Text>
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, padding: 20, alignItems: 'center', gap: 16 },
   question: { fontSize: 32, fontWeight: '700', color: '#E8953A', marginTop: 40 },
   hint: { fontSize: 14, color: '#999' },
   option: {
     width: '100%', padding: 16, borderRadius: 12,
     borderWidth: 1, borderColor: '#ddd',
     alignItems: 'center',
   },
   optionText: { fontSize: 18, color: '#333' },
   nextBtn: {
     backgroundColor: '#50B86C',
     paddingHorizontal: 40, paddingVertical: 14,
     borderRadius: 12, marginTop: 8,
   },
   nextText: { fontSize: 18, fontWeight: '600', color: '#fff' },
   counter: { fontSize: 14, color: '#999', marginTop: 8 },
   empty: { textAlign: 'center', marginTop: 40, fontSize: 16, color: '#999' },
 });
 ```

 - [ ] **Step 2: Add quiz route to `app/activity-play.tsx`**

 ```tsx
 import { useLocalSearchParams, router } from 'expo-router';
 import LetterTrace from '../components/LetterTrace';
 import FlashCard from '../components/FlashCard';
 import ChoiceQuiz from '../components/ChoiceQuiz';

 export default function ActivityPlayScreen() {
   const { unitId, activityType } = useLocalSearchParams<{
     unitId: string;
     activityType: string;
   }>();

   const handleComplete = (score: number) => {
     router.replace({
       pathname: '/result',
       params: { score: score.toString(), activityType },
     });
   };

   if (activityType === 'letter_trace') {
     return <LetterTrace onComplete={handleComplete} />;
   }

   if (activityType === 'flashcard' && unitId) {
     return <FlashCard unitId={Number(unitId)} onComplete={handleComplete} />;
   }

   if (activityType === 'choice_quiz' && unitId) {
     return <ChoiceQuiz unitId={Number(unitId)} onComplete={handleComplete} />;
   }

   return null;
 }
 ```

 - [ ] **Step 3: Verify quiz works**

 ```bash
 npx expo start --web
 ```
 Expected: Navigate to a unit → 词义选择. English word displayed with 4 Chinese options. Correct answer highlighted green, wrong answer red. Score counted. Completes after 10 questions.

 ---

 ### Task 9: Result Screen

 **Files:**
 - Create: `app/result.tsx`

 **Interfaces:**
 - Consumes: `router` params `{ score, activityType }`
 - Produces: Score display with navigation buttons

 - [ ] **Step 1: Create `app/result.tsx`**

 ```tsx
 import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
 import { router, useLocalSearchParams } from 'expo-router';

 const LABELS: Record<string, string> = {
   letter_trace: '字母认读',
   flashcard: '单词认读',
   choice_quiz: '词义选择',
 };

 export default function ResultScreen() {
   const { score, activityType } = useLocalSearchParams<{
     score: string;
     activityType: string;
   }>();

   return (
     <View style={styles.container}>
       <Text style={styles.title}>🎉 完成！</Text>
       <Text style={styles.label}>{LABELS[activityType] || activityType}</Text>
       <Text style={styles.score}>获得 {score} 积分</Text>

       <TouchableOpacity
         style={styles.btn}
         onPress={() => router.back()}
       >
         <Text style={styles.btnText}>再来一次</Text>
       </TouchableOpacity>

       <TouchableOpacity
         style={[styles.btn, styles.btnSecondary]}
         onPress={() => router.dismissTo('/learn')}
       >
         <Text style={[styles.btnText, { color: '#333' }]}>返回单元列表</Text>
       </TouchableOpacity>
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 20 },
   title: { fontSize: 32, fontWeight: '700', color: '#333' },
   label: { fontSize: 18, color: '#666' },
   score: { fontSize: 24, fontWeight: '600', color: '#E8953A' },
   btn: {
     backgroundColor: '#50B86C',
     paddingHorizontal: 40, paddingVertical: 14,
     borderRadius: 12, width: 200, alignItems: 'center',
   },
   btnSecondary: { backgroundColor: '#eee' },
   btnText: { fontSize: 18, fontWeight: '600', color: '#fff' },
 });
 ```

 - [ ] **Step 2: Verify result screen**

 ```bash
 npx expo start --web
 ```
 Expected: After completing any activity, result screen shows activity label, score, and two buttons: "再来一次" (back to activity) and "返回单元列表".

 ---

 ### Task 10: Points Screen

 **Files:**
 - Create: `app/(tabs)/points.tsx`

 **Interfaces:**
 - Consumes: `initDb`, `getTotalPoints`, `getPointsHistory` from `lib/db.ts`
 - Produces: Total points display + history list

 - [ ] **Step 1: Create `app/(tabs)/points.tsx`**

 ```tsx
 import { useEffect, useState } from 'react';
 import { View, Text, FlatList, StyleSheet } from 'react-native';
 import { initDb, getTotalPoints, getPointsHistory, type PointsRecord } from '../../lib/db';
 import type * as SQLite from 'expo-sqlite';

 export default function PointsScreen() {
   const [total, setTotal] = useState(0);
   const [history, setHistory] = useState<PointsRecord[]>([]);

   useEffect(() => {
     initDb().then(async (db) => {
       const t = await getTotalPoints(db);
       const h = await getPointsHistory(db);
       setTotal(t);
       setHistory(h);
     });
   }, []);

   return (
     <View style={styles.container}>
       <View style={styles.totalCard}>
         <Text style={styles.totalLabel}>总积分</Text>
         <Text style={styles.totalValue}>{total}</Text>
       </View>

       <Text style={styles.sectionTitle}>积分记录</Text>
       <FlatList
         data={history}
         keyExtractor={(item) => item.id.toString()}
         renderItem={({ item }) => (
           <View style={styles.record}>
             <Text style={styles.recordType}>{item.item_type}</Text>
             <Text style={styles.recordPoints}>+{item.points}</Text>
           </View>
         )}
         ListEmptyComponent={
           <Text style={styles.empty}>暂无积分记录</Text>
         }
       />
     </View>
   );
 }

 const styles = StyleSheet.create({
   container: { flex: 1, backgroundColor: '#f5f0eb' },
   totalCard: {
     backgroundColor: '#E8953A',
     margin: 16,
     borderRadius: 16,
     padding: 24,
     alignItems: 'center',
   },
   totalLabel: { fontSize: 16, color: 'rgba(255,255,255,0.8)' },
   totalValue: { fontSize: 48, fontWeight: '700', color: '#fff' },
   sectionTitle: { fontSize: 18, fontWeight: '600', paddingHorizontal: 16, marginBottom: 8, color: '#333' },
   record: {
     flexDirection: 'row', justifyContent: 'space-between',
     backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 6,
     padding: 14, borderRadius: 10,
   },
   recordType: { fontSize: 16, color: '#333' },
   recordPoints: { fontSize: 16, fontWeight: '600', color: '#50B86C' },
   empty: { textAlign: 'center', marginTop: 40, fontSize: 14, color: '#999' },
 });
 ```

 - [ ] **Step 2: Verify points screen**

 ```bash
 npx expo start --web
 ```
 Expected: "积分" tab shows total points card + history list. After completing activities, points accumulate and records appear.

 ---

 ### Task 11: End-to-End Verification

 **Files:** None (verification only)

 - [ ] **Step 1: Full flow test**

 ```bash
 npx expo start --web
 ```
 Walk through:
 1. App launches, DB initializes, "学习" tab shows Unit 0-9
 2. Tap a unit → 3 activity types shown
 3. Tap 字母认读 → A-Z letters with pronunciation, complete → result screen with score
 4. Tap 单词认读 → flash cards with tap-to-reveal Chinese, complete → points recorded
 5. Tap 词义选择 → 10-question quiz, correct/incorrect feedback, score recorded
 6. Switch to "积分" tab → total points reflects completed activities, history shows records

 - [ ] **Step 2: Edge case checks**
 - Unit with no vocabulary: Activity should show "暂无词汇" or "词汇不足" message, not crash
 - Re-running app: DB should not re-seed, existing points preserved
 - Empty points: shows zero and "暂无积分记录"

 Expected: All flows pass without crashes.
