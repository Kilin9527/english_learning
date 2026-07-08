import { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { speak } from '../lib/speech';
import { initDb, getQuestionSet, addPoints, type QuizQuestion } from '../lib/db';

interface Props {
  unitId: number;
  onComplete: (score: number) => void;
}

export default function ChoiceQuiz({ unitId, onComplete }: Props) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [locked, setLocked] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [wrongOpts, setWrongOpts] = useState<Set<string>>(new Set());
  const shakeValue = useRef(new Animated.Value(0));
  const [shakingOpt, setShakingOpt] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    initDb().then(async () => {
      const qs = await getQuestionSet(unitId, 10);
      setQuestions(qs);
    });
  }, [unitId]);

  const handleSelect = async (option: string) => {
    if (locked || questions.length === 0) return;
    const q = questions[index];
    if (!q) return;

    if (option === q.word.zh) {
      // Correct
      setSelected(option);
      setLocked(true);
      const newScore = score + 1;
      setScore(newScore);
      await addPoints('choice_quiz', q.word.id, 1);
      speak(q.word.en, unitId);

      // User clicks "下一题" to advance (see button below)
    } else {
      // Wrong — shake + mark red
      const newWrong = new Set(wrongOpts);
      newWrong.add(option);
      setWrongOpts(newWrong);

      setShakingOpt(option);
      shakeValue.current.setValue(0);
      Animated.sequence([
        Animated.timing(shakeValue.current, { toValue: -10, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeValue.current, { toValue: 10, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeValue.current, { toValue: -8, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeValue.current, { toValue: 8, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeValue.current, { toValue: 0, duration: 50, useNativeDriver: true }),
      ]).start(() => { setShakingOpt(null); setWrongOpts(new Set()); });
    }
  };

  useEffect(() => {
    if (questions[index]) {
      const t = setTimeout(() => speak(questions[index].word.en, unitId), 400);
      timers.current.push(t);
    }
  }, [index, questions, unitId]);

  if (questions.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>词汇不足，无法出题</Text>
      </View>
    );
  }

  const q = questions[index];
  if (!q) {
    onComplete(score);
    return null;
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => speak(q.word.en, unitId)}>
        <Text style={styles.question}>{q.word.en}</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>选出正确的中文意思</Text>

      {q.options.map((opt) => {
        let bgColor = '#fff';
        if (selected === opt) bgColor = '#d4edda';
        else if (wrongOpts.has(opt)) bgColor = '#f8d7da';

        const isShaking = shakingOpt === opt;

        return (
          <TouchableOpacity
            key={opt}
            onPress={() => handleSelect(opt)}
            disabled={locked}
            activeOpacity={0.7}
            style={styles.optionOuter}
          >
            <Animated.View
              style={[
                styles.option,
                { backgroundColor: bgColor },
                isShaking ? { transform: [{ translateX: shakeValue.current }] } : {},
              ]}
            >
              <Text style={styles.optionText}>{opt}</Text>
            </Animated.View>
          </TouchableOpacity>
        );
      })}

      {locked && (
        <TouchableOpacity
          style={styles.nextBtn}
          onPress={() => {
            if (index >= questions.length - 1) {
              onComplete(score);
            } else {
              setIndex(index + 1);
              setSelected(null);
              setLocked(false);
              setWrongOpts(new Set());
              setShakingOpt(null);
              shakeValue.current.setValue(0);
            }
          }}
        >
          <Text style={styles.nextText}>
            {index >= questions.length - 1 ? '查看结果' : '下一题'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, alignItems: 'center', gap: 16 },
  question: { fontSize: 32, fontWeight: '700', color: '#E8953A', marginTop: 40 },
  hint: { fontSize: 14, color: '#999' },
  optionOuter: { width: '100%' },
  option: {
    padding: 16, borderRadius: 12,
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
  empty: { textAlign: 'center', marginTop: 40, fontSize: 16, color: '#999' },
});
