import { useEffect, useRef, useState } from "react";
import { ArrowRight, Play, Volume2, VolumeX } from "lucide-react";

const INTRO_SRC = "/media/alien-force-intro.mp4";

export function IntroSplash({ onFinish }: { onFinish: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const playMutedInstead = () => {
      video.muted = true;
      setMuted(true);
      return video.play();
    };
    video.play()
      .catch((error: unknown) => {
        // Browsers block sound before a user gesture, so fall back to muted playback.
        if (error instanceof DOMException && error.name === "NotAllowedError") return playMutedInstead();
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "NotAllowedError") setNeedsTap(true);
      });
    // A detached <video> can keep playing audio, so stop it explicitly when the intro unmounts.
    return () => video.pause();
  }, []);

  const startWithSound = () => {
    setMuted(false);
    if (videoRef.current) videoRef.current.muted = false;
    videoRef.current?.play().catch(onFinish);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onFinish(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onFinish]);

  return <section className="intro-splash" aria-label="Alien Arena intro video">
    <video
      ref={videoRef}
      className="intro-video"
      src={INTRO_SRC}
      muted={muted}
      playsInline
      preload="auto"
      onPlaying={() => setNeedsTap(false)}
      onEnded={onFinish}
      onError={onFinish}
    />
    {needsTap && <button className="button button-primary intro-play" onClick={startWithSound}><Play size={16} fill="currentColor" /> TAP TO PLAY</button>}
    <div className="intro-controls">
      <button className="button button-secondary" onClick={() => setMuted((value) => !value)}>
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />} {muted ? "UNMUTE" : "MUTE"}
      </button>
      <button className="button button-primary" onClick={onFinish}>SKIP INTRO <ArrowRight size={15} /></button>
    </div>
  </section>;
}