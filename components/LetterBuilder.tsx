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
  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timerRefs.current.forEach(clearTimeout), []);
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
  }, [unitId]);

  // Setup current question
  const setupQuestion = useCallback((word: VocabWord) => {
    const letters = word.en.toLowerCase().split('');
    const letterObjects = letters.map((l, i) => ({ letter: l, id: i }));
    setScrambled(shuffleArray(letterObjects));
    setBuiltLetters([]);
    setUsedIds(new Set());
    setWrongId(null);
    setCelebrate(false);
    celebrateAnim.setValue(0);

    // Auto play audio
    timerRefs.current.push(setTimeout(() => {
      speak(word.en, unitId);
    }, 300));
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

        timerRefs.current.push(setTimeout(() => {
          if (currentIndex + 1 >= questions.length) {
            setFinished(true);
            onComplete(newScore);
          } else {
            setCurrentIndex(i => i + 1);
          }
        }, 1200));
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
          <View style={[styles.progressFill, { width: `${((currentIndex + 1) / questions.length) * 100}%` }]} />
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
