/** A voice of this computer. Voices from the internet are never used. */
const localVoice = () =>
  window.speechSynthesis
    ?.getVoices()
    .find(({ lang, localService }) => localService && lang.toLowerCase().startsWith("en"));

/** Reads aloud for children who cannot read yet. Tells whether this computer could. */
export function speak(text: string): boolean {
  const voice = localVoice();
  if (!voice) return false;
  const words = new SpeechSynthesisUtterance(text);
  words.voice = voice;
  words.lang = voice.lang;
  words.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(words);
  return true;
}

export const stopSpeaking = () => window.speechSynthesis?.cancel();
