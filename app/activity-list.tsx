import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const ACTIVITIES = [
  { type: 'letter_trace', label: '字母认读', icon: 'text-outline' as const, color: '#4A90D9' },
  { type: 'choice_quiz', label: '词义选择', icon: 'checkbox-outline' as const, color: '#E8953A' },
  { type: 'balloon_pop', label: '气球爆破', icon: 'bonfire-outline' as const, color: '#FF6B6B' },
  { type: 'auditory_swat', label: '听音拍打', icon: 'hand-left-outline' as const, color: '#50B86C' },
  { type: 'letter_builder', label: '字母拼词', icon: 'build-outline' as const, color: '#9B59B6' },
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
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, padding: 18, marginBottom: 12, borderLeftWidth: 4, gap: 12,
  },
  cardLabel: { fontSize: 17, fontWeight: '600', flex: 1, color: '#333' },
});
