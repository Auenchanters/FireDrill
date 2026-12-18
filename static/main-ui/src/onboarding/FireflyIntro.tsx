import { useEffect, useRef } from 'react';

const seenKey = 'firedrill.intro.v1';
const reduced = '(prefers-reduced-motion: reduce)';

export function shouldShowIntro() {
  if (window.matchMedia(reduced).matches) return false;
  try {
    return !sessionStorage.getItem(seenKey);
  } catch {
    // Embedded browsers can disable storage. Never block access to the app.
    return false;
  }
}

export function FireflyIntro({ onFinish }: { onFinish: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    try { sessionStorage.setItem(seenKey, 'seen'); } catch { /* optional preference */ }
    const motion = window.matchMedia(reduced);
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onFinish(); };
    const timer = window.setTimeout(onFinish, 3400);
    const el = video.current;
    if (el) {
      el.playbackRate = 1.3;
      void el.play().catch(onFinish);
    }
    window.addEventListener('keydown', escape);
    motion.addEventListener('change', onFinish);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', escape);
      motion.removeEventListener('change', onFinish);
    };
  }, [onFinish]);

  return (
    <main className="fd-intro" aria-label="Opening FireDrill">
      <video ref={video} aria-hidden="true" muted playsInline disablePictureInPicture
        src={new URL('./fireflies.webm', import.meta.url).href} onEnded={onFinish} onError={onFinish} />
      <div className="fd-intro-name">FireDrill</div>
      <button type="button" onClick={onFinish}>Skip animation</button>
    </main>
  );
}
