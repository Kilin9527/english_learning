// Play pre-recorded WAV files from resources/. Fallback to TTS.
export function speak(text: string, unitId?: number): void {
  if (typeof window === 'undefined') return;

  // Try unit audio (words)
  if (unitId !== undefined) {
    const url = `resources/unit_${unitId}/${text.toLowerCase()}.wav`;
    try { new Audio(url).play().catch(() => {}); return; } catch {}
  }

  // Try alphabet audio (single letters)
  if (text.length === 1) {
    const url = `resources/alphabet/${text.toLowerCase()}.wav`;
    try { new Audio(url).play().catch(() => {}); return; } catch {}
  }

  // TTS fallback
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.8;
    window.speechSynthesis.speak(u);
  }
}
