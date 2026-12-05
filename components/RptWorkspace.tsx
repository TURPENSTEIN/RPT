'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RotateCw,
  Orbit,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  BarChart3,
  SlidersHorizontal,
  Zap,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import {
  generateTrial,
  WORLD_BASIS,
  type LevelNumber,
  type QueryPreference,
  type RPTTrial,
} from '@/lib/rpt-engine';
import SpatialVisualizer, { type TrialRecord } from './SpatialVisualizer';
import SessionSummaryModal from './SessionSummaryModal';

const SEED_TRIAL: RPTTrial = {
  id: 'rpt-seed-001',
  level: 1,
  dimensionMode: '2D-XZ',
  nodes: [
    { name: 'Alpha', pos: { x: 0, y: 0, z: 0 } },
    { name: 'Beta', pos: { x: 0, y: 0, z: 1 } },
    { name: 'Gamma', pos: { x: 1, y: 0, z: 0 } },
  ],
  premises: [
    {
      subject: 'Beta',
      relation: 'In Front',
      anchor: 'Alpha',
      text: 'Beta is IN FRONT of Alpha',
      axis: 'z',
    },
    {
      subject: 'Gamma',
      relation: 'Right',
      anchor: 'Alpha',
      text: 'Gamma is RIGHT of Alpha',
      axis: 'x',
    },
  ],
  shift: {
    title: '90° Observer Turn',
    instruction: 'From the perspective of Alpha, turn to face Gamma (90° RIGHT).',
    observerNode: 'Alpha',
    basis: {
      right: { x: 0, y: 0, z: -1 },
      up: WORLD_BASIS.up,
      forward: { x: 1, y: 0, z: 0 },
    },
    angleLabel: '90° Shift',
    accentTone: 'amber',
    stepsDescription: [
      'Observer stands at Alpha and rotates 90° RIGHT to face Gamma.',
      'New Forward points toward world Right (+X).',
      'New Right points toward world Behind (-Z).',
    ],
  },
  query: {
    prompt: 'From your inverted perspective at Alpha, where is Beta?',
    format: 'directional-4',
    anchorNode: 'Alpha',
    targetNode: 'Beta',
    options: ['Left', 'Right', 'In Front', 'Behind'],
    correctAnswer: 'Left',
    isDerivedRelation: false,
  },
  explanation: {
    worldDelta: { x: 0, y: 0, z: 1 },
    localCoords: { right: -1, up: 0, forward: 0 },
    steps: [
      'World displacement (Beta − Alpha): 1 In Front.',
      'Observer stands at Alpha and rotates 90° RIGHT to face Gamma.',
      'Projected onto inverted frame: 1 Left relative to your position (Alpha).',
      'Verified answer: Left.',
    ],
  },
  fpnComplexity: 4.35,
};

const RELATION_TOKENS = ['ABOVE', 'BELOW', 'LEFT', 'RIGHT', 'IN FRONT', 'BEHIND'];

function renderHighlightedPremise(text: string) {
  const regex = new RegExp(`\\b(${RELATION_TOKENS.join('|')})\\b`, 'g');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    RELATION_TOKENS.includes(part) ? (
      <span
        key={idx}
        className="font-mono font-semibold text-cyan-300 tracking-wide"
      >
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export default function RptWorkspace() {
  // Core Mode & Configuration State
  const [mode, setMode] = useState<'practice' | 'timed'>('practice');
  const [timerSeconds, setTimerSeconds] = useState<10 | 15 | 20>(15);
  const [level, setLevel] = useState<LevelNumber>(1);
  const [adaptiveMode, setAdaptiveMode] = useState<boolean>(true);
  const [queryPref, setQueryPref] = useState<QueryPreference>('mixed');
  const [blockTarget, setBlockTarget] = useState<0 | 10 | 20>(0); // 0 = Endless

  // Trial & Answer State
  const [trial, setTrial] = useState<RPTTrial>(SEED_TRIAL);
  const [trialNumber, setTrialNumber] = useState<number>(1);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);

  // Performance Telemetry State
  const [history, setHistory] = useState<TrialRecord[]>([]);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [consecutiveMisses, setConsecutiveMisses] = useState<number>(0);
  const [summaryOpen, setSummaryOpen] = useState<boolean>(false);

  // Precision Timer State
  const [remainingMs, setRemainingMs] = useState<number>(15000);
  const trialStartRef = useRef<number>(0);

  const isAnswered = selectedOption !== null || timedOut;
  const isCorrect = selectedOption === trial.query.correctAnswer;

  // Sync start timestamp on mount and on each new trial / mode / timer change
  useEffect(() => {
    trialStartRef.current = performance.now();
  }, [trial.id, timerSeconds, mode]);

  const recordOutcome = useCallback(
    (chosen: string | null, didTimeout: boolean, elapsedMs: number) => {
      const hit = !didTimeout && chosen === trial.query.correctAnswer;

      const record: TrialRecord = {
        trialId: trial.id,
        level: trial.level,
        isCorrect: hit,
        timedOut: didTimeout,
        reactionMs: Math.max(120, Math.round(elapsedMs)),
        fpnComplexity: trial.fpnComplexity,
        queryFormat: trial.query.format,
      };

      setHistory((prev) => {
        const next = [...prev, record];
        if (blockTarget > 0 && next.length % blockTarget === 0) {
          setTimeout(() => setSummaryOpen(true), 550);
        }
        return next;
      });

      if (hit) {
        setStreak((prev) => {
          const nextStreak = prev + 1;
          setBestStreak((b) => Math.max(b, nextStreak));
          if (adaptiveMode && nextStreak > 0 && nextStreak % 3 === 0) {
            setLevel((curr) => (curr < 3 ? ((curr + 1) as LevelNumber) : curr));
          }
          return nextStreak;
        });
        setConsecutiveMisses(0);
      } else {
        setStreak(0);
        setConsecutiveMisses((prev) => {
          const nextMisses = prev + 1;
          if (adaptiveMode && nextMisses >= 2) {
            setLevel((curr) => (curr > 1 ? ((curr - 1) as LevelNumber) : curr));
            return 0;
          }
          return nextMisses;
        });
      }
    },
    [trial, adaptiveMode, blockTarget]
  );

  // Countdown Loop in Timed Focus Mode
  useEffect(() => {
    if (mode !== 'timed' || isAnswered || summaryOpen) return;

    const totalMs = timerSeconds * 1000;
    const interval = window.setInterval(() => {
      const elapsed = performance.now() - trialStartRef.current;
      const left = Math.max(0, totalMs - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(interval);
        setTimedOut(true);
        setLastReactionMs(totalMs);
        recordOutcome(null, true, totalMs);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [mode, timerSeconds, isAnswered, summaryOpen, trial.id, recordOutcome]);

  const handleSelectOption = useCallback(
    (option: string) => {
      if (isAnswered) return;
      const elapsed = performance.now() - trialStartRef.current;
      setSelectedOption(option);
      setLastReactionMs(Math.round(elapsed));
      recordOutcome(option, false, elapsed);
    },
    [isAnswered, recordOutcome]
  );

  const loadNextTrial = useCallback(
    (overrideLevel?: LevelNumber, overridePref?: QueryPreference) => {
      const targetLevel = overrideLevel ?? level;
      const targetPref = overridePref ?? queryPref;
      const next = generateTrial(targetLevel, targetPref);
      setTrial(next);
      setTrialNumber((n) => n + 1);
      setSelectedOption(null);
      setTimedOut(false);
      setLastReactionMs(null);
      setRemainingMs(timerSeconds * 1000);
    },
    [level, queryPref, timerSeconds]
  );

  const handleModeSwitch = (nextMode: 'practice' | 'timed') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (!isAnswered) {
      setRemainingMs(timerSeconds * 1000);
    }
  };

  const handleTimerSecondsChange = (sec: 10 | 15 | 20) => {
    setTimerSeconds(sec);
    if (!isAnswered) {
      setRemainingMs(sec * 1000);
    }
  };

  const handleManualLevel = (lvl: LevelNumber) => {
    setLevel(lvl);
    setAdaptiveMode(false);
    const next = generateTrial(lvl, queryPref);
    setTrial(next);
    setSelectedOption(null);
    setTimedOut(false);
    setLastReactionMs(null);
    setRemainingMs(timerSeconds * 1000);
  };

  const handleQueryPrefChange = (pref: QueryPreference) => {
    setQueryPref(pref);
    if (!isAnswered) {
      const next = generateTrial(level, pref);
      setTrial(next);
      setSelectedOption(null);
      setTimedOut(false);
      setLastReactionMs(null);
      setRemainingMs(timerSeconds * 1000);
    }
  };

  const handleResetSession = () => {
    setHistory([]);
    setStreak(0);
    setBestStreak(0);
    setConsecutiveMisses(0);
    setTrialNumber(1);
    setSummaryOpen(false);
    const firstLevel: LevelNumber = adaptiveMode ? 1 : level;
    if (adaptiveMode) setLevel(1);
    setTrial(generateTrial(firstLevel, queryPref));
    setSelectedOption(null);
    setTimedOut(false);
    setLastReactionMs(null);
    setRemainingMs(timerSeconds * 1000);
  };

  // Keyboard shortcuts: 1-6 or A-F to answer; Enter or Space for next trial
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (summaryOpen) {
        if (e.key === 'Escape') setSummaryOpen(false);
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const key = e.key.toLowerCase();

      if (!isAnswered) {
        const numIdx = ['1', '2', '3', '4', '5', '6'].indexOf(key);
        const alphaIdx = ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(key);
        const idx = numIdx !== -1 ? numIdx : alphaIdx;
        if (idx !== -1 && idx < trial.query.options.length) {
          e.preventDefault();
          handleSelectOption(trial.query.options[idx]);
        }
      } else if (key === 'enter' || key === ' ') {
        e.preventDefault();
        loadNextTrial();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [summaryOpen, isAnswered, trial.query.options, handleSelectOption, loadNextTrial]);

  // Derived Telemetry Metrics
  const totalTrials = history.length;
  const correctTrials = history.filter((h) => h.isCorrect).length;
  const accuracyPct = totalTrials > 0 ? Math.round((correctTrials / totalTrials) * 100) : 0;
  const avgReactionMs =
    totalTrials > 0
      ? Math.round(history.reduce((sum, h) => sum + h.reactionMs, 0) / totalTrials)
      : 0;

  const avgComplexity =
    totalTrials > 0
      ? history.reduce((sum, h) => sum + h.fpnComplexity, 0) / totalTrials
      : trial.fpnComplexity;
  const speedFactor =
    avgReactionMs > 0 ? Math.max(0.75, Math.min(1.35, 4500 / avgReactionMs)) : 1;
  const fpnLoadIndex =
    totalTrials > 0
      ? Number(
          Math.min(
            10,
            avgComplexity * (0.65 + 0.35 * (accuracyPct / 100)) * speedFactor
          ).toFixed(2)
        )
      : trial.fpnComplexity;

  const timerRatio = Math.max(0, Math.min(1, remainingMs / (timerSeconds * 1000)));
  const levelSubtitle =
    level === 1
      ? '90° Shift'
      : level === 2
        ? '180° Inversion'
        : '3D Flip';

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] bg-precision-grid text-slate-200">
      {/* STRICT HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090d16]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <h1 className="text-sm sm:text-base md:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            RPT <span className="text-cyan-400 font-mono">{'//'}</span> RELATIONAL PERSPECTIVE TRAINING
          </h1>

          <a
            href="https://discord.gg/brain"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/40 hover:border-cyan-400/70 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span>Join Mindbuilding Discord 🧠</span>
          </a>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        {/* LIVE PERFORMANCE DASHBOARD */}
        <section
          aria-label="Live performance metrics"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
        >
          <div className="rounded-xl bg-[#0e1422] border border-slate-800/90 px-4 py-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Current Level
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-mono font-bold text-cyan-300 tabular-nums">
                L{level}
              </span>
              <span className="text-xs text-slate-400 truncate">{levelSubtitle}</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0e1422] border border-slate-800/90 px-4 py-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Streak
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-mono font-bold text-amber-300 tabular-nums">
                {streak}
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                best {bestStreak}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0e1422] border border-slate-800/90 px-4 py-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Accuracy
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-mono font-bold text-emerald-400 tabular-nums">
                {totalTrials > 0 ? `${accuracyPct}%` : '—'}
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {correctTrials}/{totalTrials}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0e1422] border border-slate-800/90 px-4 py-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Avg Reaction
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-mono font-bold text-slate-100 tabular-nums">
                {totalTrials > 0 ? avgReactionMs : '—'}
              </span>
              {totalTrials > 0 && (
                <span className="text-xs font-mono text-slate-400">ms</span>
              )}
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#0e1422] border border-slate-800/90 px-4 py-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              FPN Load Index
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-mono font-bold text-indigo-300 tabular-nums">
                {fpnLoadIndex.toFixed(2)}
              </span>
              <span className="text-xs font-mono text-slate-500">
                {totalTrials === 0 ? 'baseline' : 'active'}
              </span>
            </div>
          </div>
        </section>

        {/* WORKSPACE CONTROLS BAR */}
        <section
          aria-label="Training configuration controls"
          className="rounded-xl bg-[#0e1422] border border-slate-800/90 p-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mode Switch */}
            <div
              className="inline-flex items-center p-1 rounded-lg bg-[#090d16] border border-slate-800"
              role="group"
              aria-label="Training mode"
            >
              <button
                type="button"
                onClick={() => handleModeSwitch('practice')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'practice'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Practice Mode
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('timed')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'timed'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Timed Focus</span>
              </button>
            </div>

            {/* Countdown Duration Selector (Timed Mode) */}
            {mode === 'timed' && (
              <div
                className="inline-flex items-center p-1 rounded-lg bg-[#090d16] border border-slate-800"
                role="group"
                aria-label="Timer duration"
              >
                {([10, 15, 20] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => handleTimerSecondsChange(sec)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      timerSeconds === sec
                        ? 'bg-slate-800 text-amber-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            )}

            {/* Difficulty Selector + Adaptive Toggle */}
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090d16] border border-slate-800">
              <button
                type="button"
                onClick={() => setAdaptiveMode((a) => !a)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  adaptiveMode
                    ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
                title="Automatically scale level up after 3 consecutive hits, down after 2 misses"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Adaptive</span>
              </button>
              {([1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleManualLevel(lvl)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    level === lvl
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  L{lvl}
                </button>
              ))}
            </div>

            {/* Query Format Filter */}
            <div className="hidden md:inline-flex items-center p-1 rounded-lg bg-[#090d16] border border-slate-800">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 mx-2" />
              {(['mixed', 'directional', 'true-false'] as const).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => handleQueryPrefChange(pref)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    queryPref === pref
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pref === 'mixed'
                    ? 'Mixed'
                    : pref === 'directional'
                      ? 'Directional'
                      : 'True / False'}
                </button>
              ))}
            </div>
          </div>

          {/* Session Block & Summary Controls */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:inline-flex items-center p-1 rounded-lg bg-[#090d16] border border-slate-800">
              {([0, 10, 20] as const).map((blk) => (
                <button
                  key={blk}
                  type="button"
                  onClick={() => setBlockTarget(blk)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                    blockTarget === blk
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {blk === 0 ? 'Endless' : `${blk}T`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Session Summary</span>
            </button>

            <button
              type="button"
              onClick={handleResetSession}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
              title="Reset session"
              aria-label="Reset session"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* CORE TRIAL GRID (2-Column Desktop Console) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT / MAIN TRIAL COLUMN */}
          <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
            {/* Timed Focus Countdown Bar */}
            {mode === 'timed' && (
              <div className="rounded-xl bg-[#0e1422] border border-slate-800/90 px-4 py-3 flex items-center gap-4">
                <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full origin-left transition-colors ${
                      timerRatio > 0.35
                        ? 'bg-cyan-400'
                        : timerRatio > 0.16
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ transform: `scaleX(${timerRatio})` }}
                  />
                </div>
                <span
                  className={`text-sm font-mono font-bold tabular-nums min-w-[54px] text-right ${
                    timerRatio > 0.35
                      ? 'text-cyan-300'
                      : timerRatio > 0.16
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }`}
                >
                  {(remainingMs / 1000).toFixed(1)}s
                </span>
              </div>
            )}

            {/* PREMISE STAGE + PERSPECTIVE SHIFT + QUERY CARD */}
            <AnimatePresence mode="wait">
              <motion.div
                key={trial.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-xl bg-[#0e1422] border border-slate-800/90 p-5 sm:p-7 flex flex-col gap-6"
              >
                {/* Unboxed Metadata Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400 border-b border-slate-800/80 pb-3">
                  <span>
                    Trial {String(trialNumber).padStart(2, '0')}
                    <span className="mx-2 text-slate-600">·</span>
                    Level {trial.level}
                    <span className="mx-2 text-slate-600">·</span>
                    {trial.premises.length} Premises
                  </span>
                  <span>
                    {trial.shift.angleLabel}
                    <span className="mx-2 text-slate-600">·</span>
                    FPN Weight {trial.fpnComplexity.toFixed(2)}
                  </span>
                </div>

                {/* 1. PREMISE DISPLAY CONTAINER */}
                <div className="flex flex-col gap-2.5">
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                    Spatial Premises
                  </div>
                  <div className="rounded-lg bg-[#090d16] border border-slate-800/90 p-4 flex flex-col gap-2.5">
                    {trial.premises.map((premise, idx) => (
                      <div
                        key={idx}
                        className="flex items-baseline gap-3 text-base sm:text-lg font-medium text-slate-100"
                      >
                        <span className="text-xs font-mono text-slate-500 tabular-nums select-none">
                          0{idx + 1}
                        </span>
                        <span>{renderHighlightedPremise(premise.text)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. HIGHLIGHTED PERSPECTIVE SHIFT BANNER */}
                <div
                  className={`rounded-lg border p-4 sm:p-5 flex items-start gap-3.5 ${
                    trial.shift.accentTone === 'emerald'
                      ? 'bg-emerald-500/[0.08] border-emerald-500/45'
                      : 'bg-amber-500/[0.08] border-amber-500/45'
                  }`}
                >
                  <div
                    className={`mt-0.5 p-2 rounded-lg shrink-0 ${
                      trial.shift.accentTone === 'emerald'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {trial.level === 3 ? (
                      <Orbit className="w-5 h-5" />
                    ) : (
                      <RotateCw className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <div
                      className={`text-xs font-mono font-bold uppercase tracking-widest ${
                        trial.shift.accentTone === 'emerald'
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }`}
                    >
                      PERSPECTIVE SHIFT · {trial.shift.title}
                    </div>
                    <p className="text-base sm:text-lg font-semibold text-slate-100 leading-snug">
                      {trial.shift.instruction}
                    </p>
                  </div>
                </div>

                {/* 3. RELATIONAL QUERY & RESPONSE OPTIONS GRID */}
                <div className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-semibold text-slate-100 leading-snug">
                      {trial.query.prompt}
                    </h2>
                    <span className="hidden sm:inline text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                      Keys 1–{trial.query.options.length}
                    </span>
                  </div>

                  <div
                    className={`grid gap-3 ${
                      trial.query.options.length === 2
                        ? 'grid-cols-2'
                        : trial.query.options.length === 6
                          ? 'grid-cols-2 sm:grid-cols-3'
                          : 'grid-cols-2'
                    }`}
                  >
                    {trial.query.options.map((option, idx) => {
                      const shortcutNum = idx + 1;
                      const shortcutAlpha = String.fromCharCode(65 + idx);
                      const isSelected = selectedOption === option;
                      const isAnswer = option === trial.query.correctAnswer;

                      let btnStyle =
                        'bg-[#090d16] border-slate-700/80 text-slate-100 hover:border-cyan-400/70 hover:bg-cyan-500/[0.06]';

                      if (isAnswered) {
                        if (isAnswer) {
                          btnStyle =
                            'bg-emerald-500/15 border-emerald-400/80 text-emerald-200';
                        } else if (isSelected && !isAnswer) {
                          btnStyle =
                            'bg-rose-500/15 border-rose-400/80 text-rose-200';
                        } else {
                          btnStyle =
                            'bg-[#090d16]/60 border-slate-800/70 text-slate-500 opacity-65';
                        }
                      }

                      return (
                        <motion.button
                          key={option}
                          type="button"
                          disabled={isAnswered}
                          whileTap={!isAnswered ? { scale: 0.98 } : undefined}
                          onClick={() => handleSelectOption(option)}
                          className={`relative min-h-[54px] px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${btnStyle}`}
                        >
                          <span className="text-sm sm:text-base font-semibold">
                            {option}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/70 shrink-0">
                            {shortcutNum}/{shortcutAlpha}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. POST-ANSWER VERDICT & NEXT TRIAL ACTION */}
                {isAnswered && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15 }}
                    className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isCorrect
                        ? 'bg-emerald-500/[0.08] border-emerald-500/40'
                        : 'bg-rose-500/[0.08] border-rose-500/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {isCorrect ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-400 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-mono font-bold uppercase tracking-wide ${
                              isCorrect ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {timedOut
                              ? 'TIMEOUT'
                              : isCorrect
                                ? 'CORRECT'
                                : 'INCORRECT'}
                          </span>
                          {lastReactionMs !== null && (
                            <span className="text-xs font-mono text-slate-400 tabular-nums">
                              · {lastReactionMs} ms
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mt-1">
                          {isCorrect
                            ? 'Inverted spatial matrix verified.'
                            : `Verified spatial relation: ${trial.query.correctAnswer}.`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => loadNextTrial()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      <span>Next Trial</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* COGNITIVE PROTOCOL NOTE */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-500/70" />
                <span>
                  Targets Fronto-Parietal Network (FPN) spatial remapping &amp; spontaneous perspective-taking.
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-500">
                Enter / Space → Next Trial
              </span>
            </div>
          </section>

          {/* RIGHT / VISUALIZER & TELEMETRY COLUMN */}
          <div className="lg:col-span-5 xl:col-span-4">
            <SpatialVisualizer
              trial={trial}
              revealed={isAnswered}
              history={history}
              practiceMode={mode === 'practice'}
            />
          </div>
        </div>
      </main>

      {/* STRICT FOOTER */}
      <footer className="border-t border-slate-800/70 py-5 px-4 text-center">
        <p className="text-xs font-mono tracking-[0.28em] text-slate-300 drop-shadow-[0_0_10px_rgba(34,211,238,0.45)]">
          ENGINEERED BY TURPENSTEIN
        </p>
      </footer>

      {/* END-OF-SESSION SUMMARY MODAL */}
      <SessionSummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        onNewSession={handleResetSession}
        history={history}
        bestStreak={bestStreak}
        fpnLoadIndex={fpnLoadIndex}
      />
    </div>
  );
}
