'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, RotateCcw, Play, Activity, Zap, Target, Award } from 'lucide-react';
import type { TrialRecord } from './SpatialVisualizer';

interface SessionSummaryModalProps {
  open: boolean;
  onClose: () => void;
  onNewSession: () => void;
  history: TrialRecord[];
  bestStreak: number;
  fpnLoadIndex: number;
}

export default function SessionSummaryModal({
  open,
  onClose,
  onNewSession,
  history,
  bestStreak,
  fpnLoadIndex,
}: SessionSummaryModalProps) {
  const total = history.length;
  const correctCount = history.filter((h) => h.isCorrect).length;
  const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const avgRt =
    total > 0
      ? Math.round(history.reduce((sum, h) => sum + h.reactionMs, 0) / total)
      : 0;
  const fastestCorrect = history
    .filter((h) => h.isCorrect)
    .reduce((min, h) => (h.reactionMs < min ? h.reactionMs : min), Infinity);

  // Cognitive velocity: correct responses per minute of active solving time
  const totalActiveMinutes =
    history.reduce((sum, h) => sum + h.reactionMs, 0) / 60000;
  const cognitiveVelocity =
    totalActiveMinutes > 0
      ? (correctCount / totalActiveMinutes).toFixed(1)
      : '0.0';

  const levelBreakdown = ([1, 2, 3] as const).map((lvl) => {
    const items = history.filter((h) => h.level === lvl);
    const hits = items.filter((h) => h.isCorrect).length;
    const pct = items.length > 0 ? Math.round((hits / items.length) * 100) : null;
    const meanMs =
      items.length > 0
        ? Math.round(items.reduce((s, h) => s + h.reactionMs, 0) / items.length)
        : null;
    return { level: lvl, count: items.length, hits, pct, meanMs };
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-summary-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl rounded-xl bg-[#0e1422] border border-slate-700/80 p-6 md:p-7 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h2
                  id="session-summary-title"
                  className="text-xl font-semibold tracking-tight text-slate-100"
                >
                  Session Performance Summary
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Fronto-Parietal spatial transformation &amp; cognitive flexibility readout
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                aria-label="Close session summary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Primary KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
              <div className="rounded-lg bg-[#090d16] border border-slate-800/90 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                  <Target className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Total Trials</span>
                </div>
                <div className="mt-1.5 text-2xl font-mono font-bold text-slate-100 tabular-nums">
                  {total}
                </div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                  {correctCount} correct
                </div>
              </div>

              <div className="rounded-lg bg-[#090d16] border border-slate-800/90 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Accuracy</span>
                </div>
                <div className="mt-1.5 text-2xl font-mono font-bold text-emerald-400 tabular-nums">
                  {accuracy}%
                </div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                  Peak streak {bestStreak}
                </div>
              </div>

              <div className="rounded-lg bg-[#090d16] border border-slate-800/90 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>Cognitive Velocity</span>
                </div>
                <div className="mt-1.5 text-2xl font-mono font-bold text-amber-300 tabular-nums">
                  {cognitiveVelocity}
                  <span className="text-xs font-normal text-slate-400 ml-1">/min</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                  Avg {avgRt} ms
                </div>
              </div>

              <div className="rounded-lg bg-[#090d16] border border-slate-800/90 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                  <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  <span>FPN Load Index</span>
                </div>
                <div className="mt-1.5 text-2xl font-mono font-bold text-indigo-300 tabular-nums">
                  {fpnLoadIndex.toFixed(2)}
                </div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                  Best {fastestCorrect === Infinity ? '—' : `${fastestCorrect} ms`}
                </div>
              </div>
            </div>

            {/* Level-by-Level Accuracy Breakdown */}
            <div className="rounded-lg bg-[#090d16] border border-slate-800/90 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Difficulty Tier Breakdown
                </h3>
                <span className="text-[11px] font-mono text-slate-500">
                  Accuracy &amp; Mean Latency
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {levelBreakdown.map((row) => (
                  <div key={row.level} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        Level {row.level}{' '}
                        <span className="text-slate-500 font-normal">
                          ·{' '}
                          {row.level === 1
                            ? '2 Premises, 90° Shift'
                            : row.level === 2
                              ? '3 Premises, 180° Inversion'
                              : '4–5 Premises, 3D Flip'}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {row.count > 0
                          ? `${row.hits}/${row.count} (${row.pct}%) · ${row.meanMs} ms`
                          : 'No trials'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full bg-cyan-500 transition-all duration-300"
                        style={{ width: `${row.pct ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onNewSession}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset &amp; Start New Session</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Play className="w-4 h-4" />
                <span>Continue Training</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
