import { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { speak } from '../lib/speech';
import { initDb, getVocabulary, addPoints, type VocabWord } from '../lib/db';

interface Props {
  unitId: number;
  onComplete: (score: number) => void;
}

export default function FlashCard({ unitId, onComplete }: Props) {
  const [words, setWords] = useState<VocabWord[]>([]);
  const [index, setIndex] = useState(0);
  const [showZh, setShowZh] = useState(false);
  

  useEffect(() => {
    initDb().then(async () => {
      const vocab = await getVocabulary(unitId);
      setWords(vocab);
    });
  }, [unitId]);

  const speak = useCallback((word: string) => {
    Speech.speak(word, { language: 'en-US', rate: 0.7 });
  }, []);

  if (words.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>本单元暂无词汇</Text>
      </View>
    );
  }

  const current = words[index];

  const next = async () => {
    await addPoints('flashcard', current.id, 1);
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
        onPress={() => { speak(current.en); setShowZh(!showZh); }}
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
    alignItems: 'center', justifyContent: 'center',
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
  empty: { textAlign: 'center', fontSize: 16, color: '#999' },
});
