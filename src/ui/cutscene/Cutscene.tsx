import { useEffect, useRef, useState } from 'react';
import { playBeats, sfxState } from '../sfx/player';
import { cutscenePref, setCutscenesEnabled } from './useCutscene';

// How long the panel sits black before the clip rolls.
const BLACK_MS = 2000;
// How long it sits black again after the clip, before the window leaves.
const TAIL_MS = 750;

// The cutscene window. Covers the whole screen so nothing behind it can be clicked, and
// offers no way out: it leaves when the clip ends.
export function Cutscene(props: { sources: string[]; onDone: () => void }) {
  const { sources, onDone } = props;
  const video = useRef<HTMLVideoElement>(null);
  const [rolling, setRolling] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const tail = useRef(0);
  useEffect(() => () => window.clearTimeout(tail.current), []);
  // Control goes back to the player on the same cue that opens their turn.
  const leave = () => {
    setLeaving(true);
    playBeats([{ cue: 'turn.start', at: 0 }]);
  };

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    // Plays straight from the element at the sound control's level, not through Web Audio:
    // a context still waiting on its first gesture would swallow the clip's sound whole.
    el.volume = sfxState.volume;
    el.muted = sfxState.muted;
    // Sound is refused until the page has had a gesture: roll silent, unmute on the first.
    const unmute = () => {
      el.muted = sfxState.muted;
    };
    const id = window.setTimeout(() => {
      setRolling(true);
      el.play().catch(() => {
        el.muted = true;
        window.addEventListener('pointerdown', unmute, { once: true });
        window.addEventListener('keydown', unmute, { once: true });
        el.play().catch(leave);
      });
    }, BLACK_MS);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('pointerdown', unmute);
      window.removeEventListener('keydown', unmute);
      el.pause();
    };
  }, [sources]);

  return (
    <div
      className={`cutscene${leaving ? ' cutscene--out' : ''}`}
      onAnimationEnd={(e) => leaving && e.target === e.currentTarget && onDone()}
    >
      <div className="cutscene-panel">
        <video
          ref={video}
          className={rolling ? 'rolling' : undefined}
          preload="auto"
          playsInline
          onEnded={() => {
            setRolling(false);
            tail.current = window.setTimeout(leave, TAIL_MS);
          }}
          onError={(e) => e.target === e.currentTarget && leave()}
        >
          {/* The browser tries each source in turn, and React bubbles every failure up to the
              video: only the last source failing ends the cutscene. */}
          {sources.map((src, i) => (
            <source key={src} src={src} onError={i === sources.length - 1 ? leave : undefined} />
          ))}
        </video>
      </div>
    </div>
  );
}

// Cutscenes on/off, stacked on the sound control in the corner of every screen.
export function CutsceneControl() {
  const [on, setOn] = useState(cutscenePref.enabled);
  return (
    <button
      className={`cutscene-control${on ? '' : ' cutscene-control--off'}`}
      aria-label={on ? 'Disable cutscenes' : 'Enable cutscenes'}
      title={on ? 'Cutscenes on' : 'Cutscenes off'}
      onClick={() => {
        setCutscenesEnabled(!on);
        setOn(!on);
      }}
    >
      🎬
    </button>
  );
}
