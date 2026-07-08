import { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { initDb, getTotalPoints, getPointsHistory, type PointsRecord } from '../../lib/db';

export default function PointsScreen() {
  const [total, setTotal] = useState(0);
  const [history, setHistory] = useState<PointsRecord[]>([]);

  useEffect(() => {
    initDb().then(async () => {
      const t = await getTotalPoints();
      const h = await getPointsHistory();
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
    margin: 16, borderRadius: 16, padding: 24, alignItems: 'center',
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
