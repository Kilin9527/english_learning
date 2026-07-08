# Kids English New Games Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two new learning games (听音拍打 `auditory_swat` and 字母拼词 `letter_builder`) to the existing kids English learning app.

**Architecture:** Two new React Native components in `components/`, each consuming `getVocabulary(unitId)` from `lib/db.ts` and `speak(word, unitId)` from `lib/speech.ts`. Routing updated in `activity-list.tsx` (2 new activity entries) and `activity-play.tsx` (2 new if-branch imports). No data layer changes needed.

**Tech Stack:** Expo (React Native) with TypeScript, Expo Router, localStorage for points.

## Global Constraints

- All component files in `components/` with .tsx extension
- Components receive `{ unitId: number; onComplete: (score: number) => void }` props
- Use `speak(word, unitId)` from `lib/speech.ts` for audio playback
- Use `getVocabulary(unitId)` from `lib/db.ts` for word data
- Each round = 10 questions
- Activity type identifiers use snake_case: `auditory_swat`, `letter_builder`
- Score callback: `onComplete(score)` → result page

---

### Task 1: Update Routing — activity-list.tsx + activity-play.tsx

**Files:**
- Modify: `app/activity-list.tsx`
- Modify: `app/activity-play.tsx`

**Interfaces:**
- Consumes: Existing `ACTIVITIES` array pattern, existing `activityType` routing pattern
- Produces: Two new routing entries pointing to `<AuditorySwat>` and `<LetterBuilder>`

**Dependency:** None (imports from components created in Tasks 2/3 — placeholders can be added early)

- [ ] **Step 1: Add activity entries to activity-list.tsx**

Add 2 new entries to the `ACTIVITIES` array. The `letter_trace` entry has no `unitId` requirement (letter tracing doesn't need unit data), but new games do — so they go after the `balloon_pop` entry but their `activityType` already uses `unitId` in the play screen.

```typescript
const ACTIVITIES = [
  { type: 'letter_trace', label: '字母认读', icon: 'text-outline' as const, color: '#4A90D9' },
  { type: 'choice_quiz', label: '词义选择', icon: 'checkbox-outline' as const, color: '#E8953A' },
  { type: 'balloon_pop', label: '气球爆破', icon: 'bonfire-outline' as const, color: '#FF6B6B' },
  { type: 'auditory_swat', label: '听音拍打', icon: 'hand-left-outline' as const, color: '#50B86C' },
  { type: 'letter_builder', label: '字母拼词', icon: 'build-outline' as const, color: '#9B59B6' },
];
```

- [ ] **Step 2: Add imports and route cases to activity-play.tsx**

Add imports at top:

```typescript
import AuditorySwat from '../components/AuditorySwat';
import LetterBuilder from '../components/LetterBuilder';
```

Add routing cases after the `balloon_pop` block:

```typescript
if (activityType === 'auditory_swat' && unitId) {
  return <AuditorySwat unitId={Number(unitId)} onComplete={handleComplete} />;
}

if (activityType === 'letter_builder' && unitId) {
  return <LetterBuilder unitId={Number(unitId)} onComplete={handleComplete} />;
}
```

**Important:** Add `LetterBuilder` import too (both files will exist by end of plan — but adding the import now won't break anything if the file doesn't exist yet only at build time; Expo/RN bundler resolves lazily).

Actually, Expo will error if the import target doesn't exist. So create placeholder files first:

```bash
touch /Users/kilin/Desktop/workspace/project_2_english_learning/components/AuditorySwat.tsx
touch /Users/kilin/Desktop/workspace/project_2_english_learning/components/LetterBuilder.tsx
```

With minimal content:

```typescript
import { View } from 'react-native';
export default function AuditorySwat({ unitId, onComplete }: { unitId: number; onComplete: (score: number) => void }) {
  return <View />;
}
```

```typescript
import { View } from 'react-native';
export default function LetterBuilder({ unitId, onComplete }: { unitId: number; onComplete: (score: number) => void }) {
  return <View />;
}
```

Then add the routing cases.

- [ ] **Step 3: Verify routing changes**

Run: `cd /Users/kilin/Desktop/workspace/project_2_english_learning && npx tsc --noEmit`
Expected: TypeScript compiles without errors (placeholder components exist with correct props)

- [ ] **Step 4: Commit**

```bash
cd /Users/kilin/Desktop/workspace/project_2_english_learning
git add app/activity-list.tsx app/activity-play.tsx components/AuditorySwat.tsx components/LetterBuilder.tsx
git commit -m "feat: add routing entries for auditory_swat and letter_builder games"
```

---

### Task 2: Create AuditorySwat Component (听音拍打)

**Files:**
- Create: `components/AuditorySwat.tsx`

**Interfaces:**
- Consumes: `getVocabulary(unitId) → VocabWord[]` from `lib/db.ts`, `speak(word, unitId)` from `lib/speech.ts`
- Produces: Rendered component calling `onComplete(score)` on finish

**Dependency:** Task 1 (routing), but the component itself has zero routing dependency — it's a pure presentational+dumb component.

- [ ] **Step 1: Write the full AuditorySwat.tsx**

```typescript
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getVocabulary, type VocabWord } from '../lib/db';
import { speak } from '../lib/speech';

const QUESTIONS_PER_ROUND = 10;
const OPTIONS_COUNT = 4;
const COLORS = ['#4A90D9', '#E8953A', '#50B86C', '#E87EA0'];

interface Props {
  unitId: number;
  onComplete: (score: number) => void;
}

export default function AuditorySwat({ unitId, onComplete }: Props) {
  const [questions, setQuestions] = useState<VocabWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [options, setOptions] = useState<{ word: VocabWord; label: string }[]>([]);
  const [score, setScore] = useState(0);
  const [selectedWrong, setSelectedWrong] = useState<number | null>(null);
  const [correctId, setCorrectId] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const shakeAnims = useRef(options.map(() => new Animated.Value(0))).current;
  const scaleAnims = useRef(options.map(() => new Animated.Value(1))).current;
  const hasAutoPlayed = useRef(false);

  // Initialize: pick 10 random words from unit
  useEffect(() => {
    const allWords = getVocabulary(unitId);
    if (allWords.length < 4) {
      setFinished(true);
      onComplete(0);
      return;
    }
    const shuffled = [...allWords].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, QUESTIONS_PER_ROUND);
    setQuestions(picked);
  }, [unitId, onComplete]);

  // Build options for current question (pick 3 distractors from same unit)
  const buildOptions = useCallback((correct: VocabWord) => {
    const allWords = getVocabulary(unitId);
    const others = allWords.filter(w => w.id !== correct.id);
    const distractors = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
    const combined = [...distractors, correct].sort(() => Math.random() - 0.5);
    return combined.map(w => ({ word: w, label: w.zh }));
  }, [unitId]);

  // When question index changes, build new options and auto-play audio
  useEffect(() => {
    if (questions.length === 0) return;
    const current = questions[currentIndex];
    const opts = buildOptions(current);
    setOptions(opts);
    setCorrectId(current.id);
    setSelectedWrong(null);
    hasAutoPlayed.current = false;

    // Auto-play on new question
    const timer = setTimeout(() => {
      speak(current.en, unitId);
      hasAutoPlayed.current = true;
    }, 300);
    return () => clearTimeout(timer);
  }, [currentIndex, questions, buildOptions]);

  const handlePress = (word: VocabWord, index: number) => {
    if (word.id === correctId) {
      // Correct: scale animation + green check
      Animated.spring(scaleAnims[index], {
        toValue: 0.85,
        useNativeDriver: true,
      }).start(() => {
        Animated.spring(scaleAnims[index], {
          toValue: 1,
          useNativeDriver: true,
        }).start();
      });

      // Mark answer green and advance
      setScore(s => s + 1);
      setTimeout(() => {
        if (currentIndex + 1 >= questions.length) {
          setFinished(true);
          onComplete(score + 1);
        } else {
          setCurrentIndex(i => i + 1);
        }
      }, 600);

    } else {
      // Wrong: shake animation + red flash
      setSelectedWrong(index);
      Animated.sequence([
        Animated.timing(shakeAnims[index], {
          toValue: 1, duration: 100, useNativeDriver: true,
        }),
        Animated.timing(shakeAnims[index], {
          toValue: -1, duration: 100, useNativeDriver: true,
        }),
        Animated.timing(shakeAnims[index], {
          toValue: 0, duration: 100, useNativeDriver: true,
        }),
      ]).start(() => setSelectedWrong(null));
    }
  };

  if (finished) return null;

  const current = questions[currentIndex];
  if (!current) return null;

  return (
    <View style={styles.container}>
      {/* Progress bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${((currentIndex) / questions.length) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>{currentIndex + 1}/{questions.length}</Text>
      </View>

      {/* Prompt area */}
      <View style={styles.promptArea}>
        <TouchableOpacity onPress={() => speak(current.en, unitId)} style={styles.speakerBtn}>
          <Ionicons name="volume-high" size={36} color="#333" />
        </TouchableOpacity>
        <Text style={styles.hintText}>点击对应的中文词</Text>
      </View>

      {/* Card grid */}
      <View style={styles.grid}>
        {options.map((opt, idx) => {
          const shakeInterpolate = shakeAnims[idx].interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [-8, 0, 8],
          });
          const isWrong = selectedWrong === idx;

          return (
            <Animated.View
              key={`${current.id}-${opt.word.id}`}
              style={[
                styles.cardWrapper,
                { transform: [{ translateX: shakeInterpolate }, { scale: scaleAnims[idx] }] },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.card,
                  { backgroundColor: COLORS[idx % COLORS.length] },
                  isWrong && styles.cardWrong,
                ]}
                onPress={() => handlePress(opt.word, idx)}
                activeOpacity={0.8}
              >
                <Text style={styles.cardText}>{opt.label}</Text>
                <Ionicons
                  name="volume-medium-outline"
                  size={18}
                  color="rgba(255,255,255,0.6)"
                  style={styles.cardSpeaker}
                />
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f0eb', padding: 16 },
  progressContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 12 },
  progressBg: { flex: 1, height: 8, backgroundColor: '#ddd', borderRadius: 4 },
  progressFill: { height: '100%', backgroundColor: '#50B86C', borderRadius: 4 },
  progressText: { fontSize: 14, color: '#666', fontWeight: '600' },
  promptArea: { alignItems: 'center', marginBottom: 32 },
  speakerBtn: { padding: 12, marginBottom: 8 },
  hintText: { fontSize: 15, color: '#999' },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
    gap: 12,
  },
  cardWrapper: { width: '46%', aspectRatio: 1.6 },
  card: {
    flex: 1, borderRadius: 16, justifyContent: 'center', alignItems: 'center',
    padding: 12, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6, elevation: 4, position: 'relative',
  },
  cardWrong: { opacity: 0.7 },
  cardText: { fontSize: 20, fontWeight: '700', color: '#fff', textAlign: 'center' },
  cardSpeaker: { position: 'absolute', top: 8, right: 8 },
});
```

Use a local variable to avoid stale closure:

```typescript
  const handlePress = (word: VocabWord, index: number) => {
    if (word.id === correctId) {
      // Correct: compress animation
      Animated.spring(scaleAnims[index], {
        toValue: 0.85, useNativeDriver: true,
      }).start(() => {
        Animated.spring(scaleAnims[index], {
          toValue: 1, useNativeDriver: true,
        }).start();
      });

      const newScore = score + 1;
      setScore(newScore);

      setTimeout(() => {
        if (currentIndex + 1 >= questions.length) {
          setFinished(true);
          onComplete(newScore);
        } else {
          setCurrentIndex(i => i + 1);
        }
      }, 600);
    } else {
      // Wrong: shake
      setSelectedWrong(index);
      Animated.sequence([
        Animated.timing(shakeAnims[index], { toValue: 1, duration: 80, useNativeDriver: true }),
        Animated.timing(shakeAnims[index], { toValue: -1, duration: 80, useNativeDriver: true }),
        Animated.timing(shakeAnims[index], { toValue: 0, duration: 80, useNativeDriver: true }),
      ]).start(() => setSelectedWrong(null));
    }
  };
```

- [ ] **Step 2: Verify compilation**

Run: `cd /Users/kilin/Desktop/workspace/project_2_english_learning && npx tsc --noEmit`
Expected: TypeScript compiles without errors

- [ ] **Step 3: Commit**

```bash
cd /Users/kilin/Desktop/workspace/project_2_english_learning
git add components/AuditorySwat.tsx
git commit -m "feat: add AuditorySwat (听音拍打) component for listening comprehension"
```

---

### Task 3: Create LetterBuilder Component (字母拼词)

**Files:**
- Create: `components/LetterBuilder.tsx`

**Interfaces:**
- Consumes: `getVocabulary(unitId) → VocabWord[]` from `lib/db.ts`, `speak(word, unitId)` from `lib/speech.ts`
- Produces: Rendered component calling `onComplete(score)` on finish

**Dependency:** Task 1 (routing), but component is independent.

- [ ] **Step 1: Write the full LetterBuilder.tsx**

```typescript
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getVocabulary, type VocabWord } from '../lib/db';
import { speak } from '../lib/speech';

const QUESTIONS_PER_ROUND = 10;
const MAX_WORD_LENGTH = 8;

interface Props {
  unitId: number;
  onComplete: (score: number) => void;
}

function shuffleArray<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

export default function LetterBuilder({ unitId, onComplete }: Props) {
  const [questions, setQuestions] = useState<VocabWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  // Letter builder state
  const [scrambled, setScrambled] = useState<{ letter: string; id: number }[]>([]);
  const [builtLetters, setBuiltLetters] = useState<string[]>([]);
  const [usedIds, setUsedIds] = useState<Set<number>>(new Set());
  const [wrongId, setWrongId] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const celebrateAnim = useRef(new Animated.Value(0)).current;
  const shakeAnims = useRef<Animated.Value[]>([]).current;
  const hasAutoPlayed = useRef(false);

  // Pick words (length <= 8)
  useEffect(() => {
    const allWords = getVocabulary(unitId);
    const shortWords = allWords.filter(w => w.en.length <= MAX_WORD_LENGTH);
    if (shortWords.length === 0) {
      setFinished(true);
      onComplete(0);
      return;
    }
    const shuffled = shuffleArray(shortWords);
    setQuestions(shuffled.slice(0, QUESTIONS_PER_ROUND));
  }, [unitId, onComplete]);

  // Setup current question
  const setupQuestion = useCallback((word: VocabWord) => {
    const letters = word.en.toLowerCase().split('');
    const letterObjects = letters.map((l, i) => ({ letter: l, id: i }));
    setScrambled(shuffleArray(letterObjects));
    setBuiltLetters([]);
    setUsedIds(new Set());
    setWrongId(null);
    setCelebrate(false);
    hasAutoPlayed.current = false;
    celebrateAnim.setValue(0);

    // Auto play audio
    setTimeout(() => {
      speak(word.en, unitId);
      hasAutoPlayed.current = true;
    }, 300);
  }, [unitId, celebrateAnim]);

  useEffect(() => {
    if (questions.length === 0) return;
    setupQuestion(questions[currentIndex]);
  }, [currentIndex, questions, setupQuestion]);

  const handleLetterPress = (letter: string, id: number) => {
    if (usedIds.has(id) || celebrate) return;

    const expectedWord = questions[currentIndex].en.toLowerCase();
    const nextPos = builtLetters.length;

    if (letter === expectedWord[nextPos]) {
      // Correct letter
      const newBuilt = [...builtLetters, letter];
      const newUsed = new Set(usedIds);
      newUsed.add(id);
      setBuiltLetters(newBuilt);
      setUsedIds(newUsed);

      // Check if word complete
      if (newBuilt.length === expectedWord.length) {
        // Celebration!
        setCelebrate(true);
        const newScore = score + 1;
        setScore(newScore);

        Animated.spring(celebrateAnim, {
          toValue: 1, friction: 3, tension: 40, useNativeDriver: true,
        }).start();

        setTimeout(() => {
          if (currentIndex + 1 >= questions.length) {
            setFinished(true);
            onComplete(newScore);
          } else {
            setCurrentIndex(i => i + 1);
          }
        }, 1200);
      }
    } else {
      // Wrong letter
      setWrongId(id);
      if (!shakeAnims[id]) {
        shakeAnims[id] = new Animated.Value(0);
      }
      Animated.sequence([
        Animated.timing(shakeAnims[id], { toValue: 1, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnims[id], { toValue: -1, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnims[id], { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start(() => setWrongId(null));
    }
  };

  const handleReplay = () => {
    speak(questions[currentIndex].en, unitId);
  };

  if (finished) return null;

  const current = questions[currentIndex];
  if (!current) return null;

  const wordLetters = current.en.toLowerCase().split('');
  const isComplete = builtLetters.length === wordLetters.length;

  // Celebration interpolations
  const celebrateScale = celebrateAnim.interpolate({
    inputRange: [0, 1], outputRange: [1, 1.15],
  });

  return (
    <View style={styles.container}>
      {/* Progress */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${(currentIndex / questions.length) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>{currentIndex + 1}/{questions.length}</Text>
      </View>

      {/* Prompt */}
      <View style={styles.promptArea}>
        <Text style={styles.zhText}>{current.zh}</Text>
        <TouchableOpacity onPress={handleReplay} style={styles.replayBtn}>
          <Ionicons name="volume-high" size={28} color="#555" />
          <Text style={styles.replayText}>听发音</Text>
        </TouchableOpacity>
      </View>

      {/* Word progress indicator */}
      <Text style={styles.wordProgress}>已拼 {builtLetters.length}/{wordLetters.length} 个字母</Text>

      {/* Built word display */}
      <View style={styles.builtRow}>
        {wordLetters.map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.letterSlot,
              builtLetters[idx] && styles.letterSlotFilled,
              isComplete && styles.letterSlotComplete,
            ]}
          >
            {builtLetters[idx] && (
              <Text style={[styles.letterSlotText, isComplete && styles.letterSlotTextComplete]}>
                {builtLetters[idx].toUpperCase()}
              </Text>
            )}
          </View>
        ))}
      </View>

      {/* Scrambled letter buttons */}
      <View style={styles.scrambledRow}>
        {scrambled.map((item) => {
          const isUsed = usedIds.has(item.id);
          const isWrong = wrongId === item.id;
          const shake = shakeAnims[item.id] || new Animated.Value(0);
          const shakeInterp = shake.interpolate({
            inputRange: [-1, 0, 1], outputRange: [-6, 0, 6],
          });

          return (
            <Animated.View
              key={item.id}
              style={{ transform: [{ translateX: shakeInterp }] }}
            >
              <TouchableOpacity
                style={[
                  styles.letterBtn,
                  isUsed && styles.letterBtnUsed,
                  isWrong && styles.letterBtnWrong,
                ]}
                onPress={() => handleLetterPress(item.letter, item.id)}
                disabled={isUsed}
                activeOpacity={0.7}
              >
                <Text style={[styles.letterBtnText, isUsed && styles.letterBtnTextUsed]}>
                  {item.letter.toUpperCase()}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>

      {/* Celebration overlay on complete */}
      {isComplete && (
        <Animated.View style={[styles.celebrateOverlay, { transform: [{ scale: celebrateScale }] }]}>
          <Ionicons name="checkmark-circle" size={64} color="#50B86C" />
          <Text style={styles.celebrateText}>太棒了!</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f0eb', padding: 16, alignItems: 'center' },
  progressContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 12, width: '100%' },
  progressBg: { flex: 1, height: 8, backgroundColor: '#ddd', borderRadius: 4 },
  progressFill: { height: '100%', backgroundColor: '#9B59B6', borderRadius: 4 },
  progressText: { fontSize: 14, color: '#666', fontWeight: '600' },
  promptArea: { alignItems: 'center', marginBottom: 16 },
  zhText: { fontSize: 28, fontWeight: '700', color: '#333', marginBottom: 8 },
  replayBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  replayText: { fontSize: 14, color: '#555' },
  wordProgress: { fontSize: 13, color: '#999', marginBottom: 16 },
  builtRow: { flexDirection: 'row', gap: 6, marginBottom: 32, flexWrap: 'wrap', justifyContent: 'center' },
  letterSlot: {
    width: 40, height: 44, borderRadius: 8,
    backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#ddd', borderStyle: 'dashed',
  },
  letterSlotFilled: { backgroundColor: '#E8F5E9', borderColor: '#81C784', borderStyle: 'solid' },
  letterSlotComplete: { backgroundColor: '#C8E6C9', borderColor: '#4CAF50' },
  letterSlotText: { fontSize: 22, fontWeight: '700', color: '#2E7D32' },
  letterSlotTextComplete: { fontSize: 26 },
  scrambledRow: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
    gap: 10, marginBottom: 40,
  },
  letterBtn: {
    width: 48, height: 48, borderRadius: 12,
    backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4, elevation: 3, borderWidth: 1, borderColor: '#e0e0e0',
  },
  letterBtnUsed: { backgroundColor: '#E8F5E9', borderColor: '#81C784', opacity: 0.5 },
  letterBtnWrong: { backgroundColor: '#FFEBEE', borderColor: '#E57373' },
  letterBtnText: { fontSize: 22, fontWeight: '700', color: '#333' },
  letterBtnTextUsed: { color: '#2E7D32' },
  celebrateOverlay: {
    position: 'absolute', top: '40%', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 32, paddingVertical: 24, borderRadius: 20,
    shadowColor: '#000', shadowOpacity: 0.15, shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8, elevation: 6,
  },
  celebrateText: { fontSize: 22, fontWeight: '700', color: '#2E7D32', marginTop: 8 },
});
```

- [ ] **Step 2: Verify compilation**

Run: `cd /Users/kilin/Desktop/workspace/project_2_english_learning && npx tsc --noEmit`
Expected: TypeScript compiles without errors

- [ ] **Step 3: Commit**

```bash
cd /Users/kilin/Desktop/workspace/project_2_english_learning
git add components/LetterBuilder.tsx
git commit -m "feat: add LetterBuilder (字母拼词) component for spelling practice"
```

---

### Task 4: Web Export and Verification (Optional)

If deploying to web:

- [ ] **Step 1: Export web build**

```bash
cd /Users/kilin/Desktop/workspace/project_2_english_learning
npx expo export --platform web
cp -r resources dist/
```

- [ ] **Step 2: Verify start server and open**

```bash
cd /Users/kilin/Desktop/workspace/project_2_english_learning
npx serve dist -s -p 3001 &
open http://localhost:3001
```

Expected: App loads, unit list visible, entering any unit shows 5 activities, both new games playable.
