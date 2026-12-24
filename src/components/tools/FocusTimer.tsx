import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface FocusTimerProps {
  completedSessions: number;
  onCompleteSession: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

type NoiseMode = 'off' | 'brown' | 'pink' | 'rain';
type Phase = 'focus' | 'break';

const PRESETS = [
  { label: '25 / 5', focus: 25, brk: 5 },
  { label: '50 / 10', focus: 50, brk: 10 },
  { label: '15 / 3', focus: 15, brk: 3 },
];

export default function FocusTimer({
  completedSessions,
  onCompleteSession,
  onNotify,
}: FocusTimerProps) {
  const [focusMins, setFocusMins] = useState(25);
  const [breakMins, setBreakMins] = useState(5);
  const [phase, setPhase] = useState<Phase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  // Web Audio ambient noise engine
  const [noiseMode, setNoiseMode] = useState<NoiseMode>('off');
  const [volume, setVolume] = useState(0.45);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const totalSeconds = (phase === 'focus' ? focusMins : breakMins) * 60;
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;

  const stopNoise = useCallback(() => {
    try {
      sourceNodeRef.current?.stop();
      sourceNodeRef.current?.disconnect();
      sourceNodeRef.current = null;
    } catch {
      // ignore if already stopped
    }
  }, []);

  const playChime = useCallback(() => {
    try {
      const ctx = audioCtxRef.current || new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.15);
    } catch {
      // ignore audio errors in restricted environments
    }
  }, []);

  const startNoise = useCallback(
    (mode: NoiseMode) => {
      stopNoise();
      if (mode === 'off') return;
      try {
        const ctx = audioCtxRef.current || new AudioContext();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') ctx.resume();

        const sampleRate = ctx.sampleRate;
        const length = sampleRate * 4;
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);

        if (mode === 'brown') {
          let lastOut = 0.0;
          for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            data[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = data[i];
            data[i] *= 3.2;
          }
        } else if (mode === 'pink' || mode === 'rain') {
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
            b6 = white * 0.115926;
          }
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const gain = gainNodeRef.current || ctx.createGain();
        gain.gain.value = volume * 0.5;
        gainNodeRef.current = gain;

        if (mode === 'rain') {
          // Gentle bandpass + soft lowpass for warm soft rain texture
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 1150;
          source.connect(filter);
          filter.connect(gain);
        } else if (mode === 'brown') {
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 480;
          source.connect(filter);
          filter.connect(gain);
        } else {
          source.connect(gain);
        }

        gain.connect(ctx.destination);
        source.start();
        sourceNodeRef.current = source;
      } catch {
        onNotify('Web Audio is blocked by your browser settings.', 'warning');
      }
    },
    [onNotify, stopNoise, volume],
  );

  // Sync volume slider smoothly
  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(
        volume * 0.5,
        audioCtxRef.current.currentTime,
        0.04,
      );
    }
  }, [volume]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      stopNoise();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [stopNoise]);

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playChime();
          if (phase === 'focus') {
            onCompleteSession();
            onNotify('Focus session done! Time for a short break.', 'success');
            setPhase('break');
            return breakMins * 60;
          } else {
            onNotify('Break finished — ready to focus again?', 'info');
            setPhase('focus');
            setRunning(false);
            return focusMins * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breakMins, focusMins, onCompleteSession, onNotify, phase, playChime, running]);

  const applyPreset = (f: number, b: number) => {
    setRunning(false);
    setFocusMins(f);
    setBreakMins(b);
    setPhase('focus');
    setSecondsLeft(f * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const radius = 94;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - pct);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
      {/* Timer Dial */}
      <div className="flex flex-col items-center lg:col-span-7 space-y-6">
        {/* Preset tabs */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.focus, p.brk)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                focusMins === p.focus && breakMins === p.brk
                  ? 'bg-slate-900 dark:bg-indigo-500 text-white'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p.label} min
            </button>
          ))}
        </div>

        {/* SVG Progress Ring */}
        <div className="relative flex h-[230px] w-[230px] items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 220 220">
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              className="stroke-slate-200 dark:stroke-zinc-800"
              strokeWidth="10"
            />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke={phase === 'focus' ? '#6366F1' : '#14B8A6'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {phase === 'focus' ? 'Deep Focus' : 'Short Break'}
            </span>
            <span className="mt-1 font-mono text-5xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
              {mins}:{secs}
            </span>
            <span className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedSessions} session{completedSessions === 1 ? '' : 's'} logged
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-colors ${
              phase === 'focus'
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? 'Pause' : 'Start Timer'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft((phase === 'focus' ? focusMins : breakMins) * 60);
            }}
            aria-label="Reset timer"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        {/* Custom duration inputs */}
        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <label className="flex items-center gap-1.5">
            Focus
            <input
              type="number"
              min={1}
              max={120}
              value={focusMins}
              onChange={(e) => {
                const v = Math.max(1, Math.min(120, Number(e.target.value) || 25));
                setFocusMins(v);
                if (phase === 'focus' && !running) setSecondsLeft(v * 60);
              }}
              className="w-14 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-center font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
            m
          </label>
          <label className="flex items-center gap-1.5">
            Break
            <input
              type="number"
              min={1}
              max={60}
              value={breakMins}
              onChange={(e) => {
                const v = Math.max(1, Math.min(60, Number(e.target.value) || 5));
                setBreakMins(v);
                if (phase === 'break' && !running) setSecondsLeft(v * 60);
              }}
              className="w-14 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-center font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
            m
          </label>
        </div>
      </div>

      {/* Web Audio Noise Synthesizer */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 p-5 space-y-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Ambient Sound Synthesizer
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generated live with the browser Web Audio API. Zero streaming, zero MP3 downloads.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'off', label: 'Silence', desc: 'Audio off' },
            { id: 'brown', label: 'Brown Noise', desc: 'Deep warm hum' },
            { id: 'pink', label: 'Pink Noise', desc: 'Balanced hush' },
            { id: 'rain', label: 'Soft Rain', desc: 'Filtered rainfall' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                const mode = opt.id as NoiseMode;
                setNoiseMode(mode);
                startNoise(mode);
              }}
              className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
                noiseMode === opt.id
                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100'
                  : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
              }`}
            >
              <span className="block text-xs font-bold">{opt.label}</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</span>
            </button>
          ))}
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              {noiseMode === 'off' || volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              Volume
            </span>
            <span className="font-mono tabular-nums">{Math.round(volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Ambient noise volume"
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
