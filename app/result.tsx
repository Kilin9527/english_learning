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
      <Text style={styles.title}>完成!</Text>
      <Text style={styles.label}>{LABELS[activityType] || activityType}</Text>
      <Text style={styles.score}>获得 {score} 积分</Text>

      <TouchableOpacity style={styles.btn} onPress={() => router.back()}>
        <Text style={styles.btnText}>再来一次</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.btn, styles.btnSecondary]}
        onPress={() => router.navigate('/learn')}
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
