import { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { speak } from '../lib/speech';
import { initDb, getVocabulary, addPoints, type VocabWord } from '../lib/db';

const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#DDA0DD'];
const BALLOON_SIZE = 90;

interface BalloonData {
  word: string;
  color: string;
  translateX: Animated.Value;
  translateY: Animated.Value;
  scale: Animated.Value;
  opacity: Animated.Value;
  shakeX: Animated.Value;
}

interface Props {
  unitId: number;
  onComplete: (score: number) => void;
}

export default function BalloonPop({ unitId, onComplete }: Props) {
  const [words, setWords] = useState<VocabWord[]>([]);
  const [rounds, setRounds] = useState<{target: VocabWord; options: string[]}[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [locked, setLocked] = useState(false);
  const [showListen, setShowListen] = useState(true);
  const [balloonsState, setBalloonsState] = useState<BalloonData[]>([]);
  const balloons = useRef<BalloonData[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopDrift = useRef(false);

  function buildRounds(vocab: VocabWord[]): {target: VocabWord; options: string[]}[] {
    if (vocab.length < 4) return [];
    const shuffled = [...vocab].sort(() => Math.random() - 0.5);
    const count = Math.min(10, shuffled.length);
    const result: {target: VocabWord; options: string[]}[] = [];
    for (let i = 0; i < count; i++) {
      const target = shuffled[i];
      const others = shuffled.filter(w => w.id !== target.id);
      const distractorWords = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
      const options = [target.en, ...distractorWords.map(w => w.en)].sort(() => Math.random() - 0.5);
      result.push({target, options});
    }
    return result;
  }

  // Cleanup timers on unmount
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    initDb().then(async () => {
      const vocab = await getVocabulary(unitId);
      setWords(vocab);
      setRounds(buildRounds(vocab));
    });
  }, [unitId]);

  const playVoice = useCallback((word: string) => {
    setShowListen(true);
    speak(word, unitId);
  }, [unitId]);

  // Generate balloon layout for current question
  useEffect(() => {
    if (rounds.length === 0) return;
    const r = rounds[index];
    if (!r) return;

    // Reset any running animations
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setLocked(false);
    stopDrift.current = false;

    // Build balloon data with shuffled options
    const shuffledOpts = [...r.options].sort(() => Math.random() - 0.5);
    const balloonsArr: BalloonData[] = shuffledOpts.map((word, i) => ({
      word,
      color: COLORS[i % COLORS.length],
      translateX: new Animated.Value(0),
    translateY: new Animated.Value(0),
      scale: new Animated.Value(1),
      opacity: new Animated.Value(0),
      shakeX: new Animated.Value(0),
    }));
    balloons.current = balloonsArr;
    setBalloonsState(balloonsArr);

                // Bezier curve paths — balloons float smoothly along random curves (top-down view)
    function bezierPoint(t: number, a: number, b: number, c: number, d: number): number {
      const mt = 1 - t;
      return mt*mt*mt*a + 3*mt*mt*t*b + 3*mt*t*t*c + t*t*t*d;
    }
    function generatePath(): {x: number; y: number}[] {
      const pts = [];
      for (let k = 0; k < 4; k++) {
        const cp = [
          {x: (Math.random()-0.5)*120, y: (Math.random()-0.5)*120},
          {x: (Math.random()-0.5)*120, y: (Math.random()-0.5)*120},
          {x: (Math.random()-0.5)*120, y: (Math.random()-0.5)*120},
          {x: (Math.random()-0.5)*120, y: (Math.random()-0.5)*120},
        ];
        for (let t = 0; t <= 1.01; t += 0.125) {
          pts.push({
            x: bezierPoint(t, cp[0].x, cp[1].x, cp[2].x, cp[3].x),
            y: bezierPoint(t, cp[0].y, cp[1].y, cp[2].y, cp[3].y),
          });
        }
      }
      return pts;
    }

    function followPath(b: BalloonData, path: {x:number;y:number}[], idx: number) {
      if (stopDrift.current || idx >= path.length) {
        if (!stopDrift.current) followPath(b, generatePath(), 0);
        return;
      }
      Animated.parallel([
        Animated.timing(b.translateX, { toValue: path[idx].x, duration: 500, useNativeDriver: true }),
        Animated.timing(b.translateY, { toValue: path[idx].y, duration: 500, useNativeDriver: true }),
      ]).start(() => followPath(b, path, idx + 1));
    }

    // Fade in + start following Bezier paths
    balloonsArr.forEach((b, i) => {
      Animated.timing(b.opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      const t = setTimeout(() => followPath(b, generatePath(), 0), 300 + i * 200);
      timers.current.push(t);
    });
    
// Play voice after// Play voice after a short delay
    const t = setTimeout(() => playVoice(r.target.en), 600);
    timers.current.push(t);

    // Reset listen button
    setShowListen(true);
  }, [rounds, index, playVoice]);

  const handleTap = async (balloonIdx: number) => {
    if (locked || rounds.length === 0) return;
    setLocked(true);

    const r = rounds[index];
    const balloon = balloons.current[balloonIdx];
    const isCorrect = balloon.word === r.target.en;

    if (isCorrect) {
      // Pop animation
      Animated.parallel([
        Animated.timing(balloon.scale, { toValue: 1.8, duration: 200, useNativeDriver: true }),
        Animated.timing(balloon.opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();

      await addPoints('balloon_pop', r.target.id, 1);
      const newScore = score + 1;
      setScore(newScore);

      // Advance after delay
      const t = setTimeout(() => {
        if (index >= rounds.length - 1) {
          onComplete(newScore);
        } else {
          setIndex(index + 1);
        }
      }, 800);
      timers.current.push(t);
    } else {
      // Shake animation
      Animated.sequence([
        Animated.timing(balloon.shakeX, { toValue: -8, duration: 50, useNativeDriver: true }),
        Animated.timing(balloon.shakeX, { toValue: 8, duration: 50, useNativeDriver: true }),
        Animated.timing(balloon.shakeX, { toValue: -6, duration: 50, useNativeDriver: true }),
        Animated.timing(balloon.shakeX, { toValue: 6, duration: 50, useNativeDriver: true }),
        Animated.timing(balloon.shakeX, { toValue: 0, duration: 50, useNativeDriver: true }),
      ]).start(() => setLocked(false));
    }
  };

  if (rounds.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>词汇不足，无法开始</Text>
      </View>
    );
  }

  const r = rounds[index];
  if (!r) {
    onComplete(score);
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <Text style={styles.header}>
        {index + 1} / {rounds.length} 得分: {score}
      </Text>

      {/* Balloons area */}
      <View style={styles.balloonArea}>
        {balloonsState.map((b, i) => {
          // Calculate grid position
          const col = i % 2;
          const row = Math.floor(i / 2);
          return (
            <Animated.View
              key={`${index}-${i}`}
              style={[
                styles.balloonWrapper,
                {
                  left: col === 0 ? '8%' : '52%',
                  top: row === 0 ? '5%' : '40%',
                  transform: [
                    { translateY: b.translateY },
                    { translateX: Animated.add(b.translateX, b.shakeX) },
                    { scale: b.scale },
                  ],
                  opacity: b.opacity,
                },
              ]}
            >
              <TouchableOpacity
                onPress={() => handleTap(i)}
                disabled={locked}
                activeOpacity={0.7}
              >
                {/* Balloon body */}
                <View style={[styles.balloonBody, { backgroundColor: b.color }]}>
                  <Text style={styles.word} numberOfLines={2}>
                    {b.word}
                  </Text>
                </View>
                {/* Balloon knot */}
                <View style={[styles.knot, { borderTopColor: b.color }]} />
                {/* String */}
                <View style={styles.string} />
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>

      {/* Listen button */}
      {showListen && (
        <TouchableOpacity style={styles.listenBtn} onPress={() => playVoice(r.target.en)}>
          <Text style={styles.listenText}>听发音</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#87CEEB',
    paddingTop: 40,
  },
  header: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
    textShadowColor: 'rgba(0,0,0,0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  balloonArea: {
    flex: 1,
    position: 'relative',
  },
  balloonWrapper: {
    position: 'absolute',
    width: BALLOON_SIZE + 20,
    alignItems: 'center',
  },
  balloonBody: {
    width: BALLOON_SIZE,
    height: BALLOON_SIZE - 10,
    borderRadius: BALLOON_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  word: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  knot: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    alignSelf: 'center',
    marginTop: -2,
  },
  string: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignSelf: 'center',
  },
  listenBtn: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  listenText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
    color: '#fff',
  },
});
