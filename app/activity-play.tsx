import { useLocalSearchParams, router } from 'expo-router';
import LetterTrace from '../components/LetterTrace';
import FlashCard from '../components/FlashCard';
import ChoiceQuiz from '../components/ChoiceQuiz';
import BalloonPop from '../components/BalloonPop';
import AuditorySwat from '../components/AuditorySwat';
import LetterBuilder from '../components/LetterBuilder';

export default function ActivityPlayScreen() {
  const { unitId, activityType } = useLocalSearchParams<{
    unitId: string;
    activityType: string;
  }>();

  const handleComplete = (score: number) => {
    router.replace({
      pathname: '/result',
      params: { score: score.toString(), activityType },
    });
  };

  if (activityType === 'letter_trace') {
    return <LetterTrace onComplete={handleComplete} />;
  }

  if (activityType === 'flashcard' && unitId) {
    return <FlashCard unitId={Number(unitId)} onComplete={handleComplete} />;
  }

  if (activityType === 'choice_quiz' && unitId) {
    return <ChoiceQuiz unitId={Number(unitId)} onComplete={handleComplete} />;
  }

  if (activityType === 'balloon_pop' && unitId) {
    return <BalloonPop unitId={Number(unitId)} onComplete={handleComplete} />;
  }

  if (activityType === 'auditory_swat' && unitId) {
    return <AuditorySwat unitId={Number(unitId)} onComplete={handleComplete} />;
  }

  if (activityType === 'letter_builder' && unitId) {
    return <LetterBuilder unitId={Number(unitId)} onComplete={handleComplete} />;
  }

  return null;
}
