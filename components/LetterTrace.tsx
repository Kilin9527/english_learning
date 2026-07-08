import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { speak } from '../lib/speech';

// ponytail: shuffle on mount so each session is a different order
const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

interface Props {
  onComplete: (score: number) => void;
}

export default function LetterTrace({ onComplete }: Props) {
  const [index, setIndex] = useState(0);
  const [letters, setLetters] = useState(() => shuffle(ALL_LETTERS));
  const [score, setScore] = useState(0);
  const current = letters[index];

  const sayLetter = useCallback(() => {
    speak(current);
  }, [current]);

  const next = () => {
    if (index >= letters.length - 1) {
      onComplete(letters.length);
    } else {
      setIndex(index + 1);
      setScore(score + 1);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={sayLetter} style={styles.letterBox}>
        <Text style={styles.letter}>{current}</Text>
        <Text style={styles.hint}>点击听发音</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.nextBtn} onPress={next}>
        <Text style={styles.nextText}>
          {index >= letters.length - 1 ? '完成' : '下一个'}
        </Text>
      </TouchableOpacity>
      <Text style={styles.counter}>
        {index + 1} / {letters.length}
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
    alignItems: 'center', justifyContent: 'center',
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
