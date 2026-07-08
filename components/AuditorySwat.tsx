import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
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
  const [locked, setLocked] = useState(false);
  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timerRefs.current.forEach(clearTimeout), []);

  // Fix: Initialize animation refs with fixed OPTIONS_COUNT, not from empty options state
  const shakeAnims = useRef(Array.from({ length: OPTIONS_COUNT }, () => new Animated.Value(0))).current;
  const scaleAnims = useRef(Array.from({ length: OPTIONS_COUNT }, () => new Animated.Value(1))).current;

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
  }, [unitId]);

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

    // Auto-play on new question
    const timer = setTimeout(() => {
      speak(current.en, unitId);
    }, 300);
    return () => clearTimeout(timer);
  }, [currentIndex, questions, buildOptions]);

  const handlePress = (word: VocabWord, index: number) => {
    if (locked) return;
    if (word.id === correctId) {
      setLocked(true);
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

      const newScore = score + 1;
      setScore(newScore);

      timerRefs.current.push(setTimeout(() => {
        if (currentIndex + 1 >= questions.length) {
          setFinished(true);
          onComplete(newScore);
        } else {
          setCurrentIndex(i => i + 1);
        }
      }, 600));
    } else {
      // Wrong: shake animation + red flash
      setSelectedWrong(index);
      Animated.sequence([
        Animated.timing(shakeAnims[index], {
          toValue: 1, duration: 80, useNativeDriver: true,
        }),
        Animated.timing(shakeAnims[index], {
          toValue: -1, duration: 80, useNativeDriver: true,
        }),
        Animated.timing(shakeAnims[index], {
          toValue: 0, duration: 80, useNativeDriver: true,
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
          <View style={[styles.progressFill, { width: `${((currentIndex + 1) / questions.length) * 100}%` }]} />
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
  cardWrong: { opacity: 0.7, backgroundColor: '#E57373' },
  cardText: { fontSize: 20, fontWeight: '700', color: '#fff', textAlign: 'center' },
  cardSpeaker: { position: 'absolute', top: 8, right: 8 },
});
