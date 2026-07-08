import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { initDb, getUnits, type Unit } from '../../lib/db';

export default function LearnScreen() {
  const [units, setUnits] = useState<Unit[]>([]);

  useEffect(() => {
    initDb().then(() => setUnits(getUnits()));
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
              router.push({
                pathname: '/activity-list',
                params: { unitId: item.id, title: item.title },
              })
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
    backgroundColor: '#fff', borderRadius: 12, padding: 20, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4, elevation: 2,
  },
  unitTitle: { fontSize: 18, fontWeight: '600', color: '#333' },
});
