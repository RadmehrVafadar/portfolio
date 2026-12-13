import { useEffect, useState } from 'react';
import { arcadeAudio } from './arcade-audio.js';

export default function AudioControls() {
  const [settings, setSettings] = useState(arcadeAudio.getSettings);
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) arcadeAudio.pause();
      else arcadeAudio.resume();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', arcadeAudio.pause);
    window.addEventListener('pageshow', visibility);
    const removeUnlock = arcadeAudio.listen(document);
    return () => {
      arcadeAudio.pause();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', arcadeAudio.pause);
      window.removeEventListener('pageshow', visibility);
      removeUnlock();
    };
  }, []);

  function toggle(key) {
    arcadeAudio.set(key, !settings[key]);
    setSettings(arcadeAudio.getSettings());
  }

  return (
    <div className="audio-controls" role="group" aria-label="Arcade audio">
      <button type="button" aria-pressed={settings.effects} onClick={() => toggle('effects')}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
          <path d="M0 6h4V4h2V2h2v14H6v-2H4v-2H0z" />
          <path d={settings.effects
            ? 'M10 6h2v6h-2zm4-2h2v2h-2zm2 2h2v6h-2zm-2 6h2v2h-2z'
            : 'M11 6h2v2h-2zm4 0h2v2h-2zm-2 2h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2z'} />
        </svg>
        Sound FX: {settings.effects ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}
