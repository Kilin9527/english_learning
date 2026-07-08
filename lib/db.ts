import u0 from '../english_money/u0.json';
import u1 from '../english_money/u1.json';
import u2 from '../english_money/u2.json';
import u3 from '../english_money/u3.json';
import u4 from '../english_money/u4.json';
import u5 from '../english_money/u5.json';
import u6 from '../english_money/u6.json';
import u7 from '../english_money/u7.json';
import u8 from '../english_money/u8.json';
import u9 from '../english_money/u9.json';

const unitsData = [u0, u1, u2, u3, u4, u5, u6, u7, u8, u9];

export interface Unit {
  id: number;
  subject_id: number;
  title: string;
  sort_order: number;
}

export interface VocabWord {
  id: number;
  unit_id: number;
  en: string;
  zh: string;
  sort_order: number;
}

export interface QuizQuestion {
  word: VocabWord;
  options: string[];
}

export interface PointsRecord {
  id: number;
  item_type: string;
  item_id: number;
  points: number;
  completed_at: string;
}

// -- Build-time data (loaded from JSON, no DB needed) --

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function buildUnits(): Unit[] {
  const units: Unit[] = [];
  for (let i = 0; i < unitsData.length; i++) {
    const key = `unit_${i}`;
    const data = unitsData[i][key];
    if (data) {
      units.push({ id: i, subject_id: 1, title: data.title || `Unit ${i}`, sort_order: i });
    }
  }
  return units;
}

function buildVocab(): VocabWord[] {
  const all: VocabWord[] = [];
  let id = 1;
  for (let i = 0; i < unitsData.length; i++) {
    const key = `unit_${i}`;
    const data = unitsData[i][key];
    if (data?.vocabulary) {
      for (let vi = 0; vi < data.vocabulary.length; vi++) {
        const v = data.vocabulary[vi];
        all.push({ id: id++, unit_id: i, en: v.en, zh: v.zh, sort_order: vi });
      }
    }
  }
  return all;
}

const _units = buildUnits();
const _vocab = buildVocab();

export function getUnits(): Unit[] {
  return _units;
}

export function getVocabulary(unitId: number): VocabWord[] {
  return _vocab.filter(v => v.unit_id === unitId);
}

export function getLetters(): string[] {
  return LETTERS;
}

export function getQuestionSet(unitId: number, count: number = 10): QuizQuestion[] {
  const words = getVocabulary(unitId);
  if (words.length < 4) return [];

  const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, count);

  return shuffled.map((word) => {
    const others = words.filter(w => w.id !== word.id);
    const distractors = [...others]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(w => w.zh);
    const options = [word.zh, ...distractors].sort(() => Math.random() - 0.5);
    return { word, options };
  });
}

// -- Points persistence (only thing that needs storage) --

function getStore(): Storage {
  if (typeof window !== 'undefined') return window.localStorage;
  // Native: will use AsyncStorage when needed
  return { getItem: () => null, setItem: () => {} } as Storage;
}

export async function initDb(): Promise<void> {}

export async function addPoints(itemType: string, itemId: number, points: number): Promise<void> {
  const store = getStore();
  const pts: PointsRecord[] = JSON.parse(store.getItem('kids_points') || '[]');
  pts.push({
    id: pts.length > 0 ? Math.max(...pts.map(p => p.id)) + 1 : 0,
    item_type: itemType,
    item_id: itemId,
    points,
    completed_at: new Date().toISOString(),
  });
  store.setItem('kids_points', JSON.stringify(pts));
}

export async function getTotalPoints(): Promise<number> {
  const pts: PointsRecord[] = JSON.parse(getStore().getItem('kids_points') || '[]');
  return pts.reduce((s, p) => s + p.points, 0);
}

export async function getPointsHistory(): Promise<PointsRecord[]> {
  const pts: PointsRecord[] = JSON.parse(getStore().getItem('kids_points') || '[]');
  return pts.sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime());
}
