'use client';

import React from 'react';
import { Compass, Layers } from 'lucide-react';
import type { RPTTrial, Vec3 } from '@/lib/rpt-engine';

export interface TrialRecord {
  trialId: string;
  level: 1 | 2 | 3;
  isCorrect: boolean;
  timedOut: boolean;
  reactionMs: number;
  fpnComplexity: number;
  queryFormat: string;
}

interface SpatialVisualizerProps {
  trial: RPTTrial;
  revealed: boolean;
  history: TrialRecord[];
  practiceMode: boolean;
}

function projectIso(v: Vec3, scale = 38): { x: number; y: number; depth: number } {
  // Isometric 3D projection: +X goes down-right, +Z goes up-right (deeper ahead), +Y goes straight up
  const cos30 = 0.866;
  const sin30 = 0.5;
  const x = (v.x + v.z * 0.72) * cos30 * scale;
  const y = (-v.y + (v.x * 0.35 - v.z * 0.52) * sin30) * scale;
  const depth = v.z * 10 - v.y * 2 + v.x;
  return { x, y, depth };
}

export default function SpatialVisualizer({
  trial,
  revealed,
  history,
  practiceMode,
}: SpatialVisualizerProps) {
  const { nodes, premises, shift, query, dimensionMode } = trial;

  // Compute bounding box & normalized SVG points when revealed
  const renderMatrixProjection = () => {
    const rawPoints = nodes.map((n) => {
      if (dimensionMode === '2D-XY') {
        return { name: n.name, pos: n.pos, x: n.pos.x * 54, y: -n.pos.y * 54, depth: 0 };
      }
      if (dimensionMode === '2D-XZ') {
        return { name: n.name, pos: n.pos, x: n.pos.x * 54, y: -n.pos.z * 54, depth: 0 };
      }
      const iso = projectIso(n.pos, 46);
      return { name: n.name, pos: n.pos, x: iso.x, y: iso.y, depth: iso.depth };
    });

    const xs = rawPoints.map((p) => p.x);
    const ys = rawPoints.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const spanX = Math.max(maxX - minX, 80);
    const spanY = Math.max(maxY - minY, 80);
    const fitScale = Math.min(200 / spanX, 155 / spanY, 1.18);

    const viewCenterX = 160;
    const viewCenterY = 128;

    const mapped = new Map<string, { x: number; y: number; pos: Vec3; depth: number }>();
    for (const p of rawPoints) {
      mapped.set(p.name, {
        x: viewCenterX + (p.x - cx) * fitScale,
        y: viewCenterY + (p.y - cy) * fitScale,
        pos: p.pos,
        depth: p.depth,
      });
    }

    const anchorPt = mapped.get(query.anchorNode);
    const targetPt = mapped.get(query.targetNode);

    // Project inverted basis triad onto corner mini-compass (origin at 268, 206)
    const triadOrigin = { x: 266, y: 204 };
    const projectTriadVec = (vec: Vec3) => {
      if (dimensionMode === '2D-XY') {
        return { dx: vec.x * 26, dy: -vec.y * 26 };
      }
      if (dimensionMode === '2D-XZ') {
        return { dx: vec.x * 26, dy: -vec.z * 26 };
      }
      const iso = projectIso(vec, 28);
      return { dx: iso.x, dy: iso.y };
    };

    const fwdDelta = projectTriadVec(shift.basis.forward);
    const rightDelta = projectTriadVec(shift.basis.right);
    const upDelta = projectTriadVec(shift.basis.up);

    return (
      <svg
        viewBox="0 0 320 256"
        className="w-full h-auto rounded-lg bg-[#070b13] border border-slate-800/90"
        role="img"
        aria-label="Spatial matrix coordinate projection"
      >
        <defs>
          <marker
            id="arrow-target"
            markerWidth="7"
            markerHeight="7"
            refX="5"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 7 3.5, 0 7" fill="#06b6d4" />
          </marker>
          <marker
            id="arrow-fwd"
            markerWidth="6"
            markerHeight="6"
            refX="4.5"
            refY="3"
            orient="auto"
          >
            <polygon points="0 0, 6 3, 0 6" fill="#f59e0b" />
          </marker>
          <marker
            id="arrow-right"
            markerWidth="6"
            markerHeight="6"
            refX="4.5"
            refY="3"
            orient="auto"
          >
            <polygon points="0 0, 6 3, 0 6" fill="#10b981" />
          </marker>
        </defs>

        {/* Subtle reference grid */}
        <g stroke="rgba(51,65,85,0.28)" strokeWidth="1">
          <line x1="0" y1="64" x2="320" y2="64" />
          <line x1="0" y1="128" x2="320" y2="128" />
          <line x1="0" y1="192" x2="320" y2="192" />
          <line x1="80" y1="0" x2="80" y2="256" />
          <line x1="160" y1="0" x2="160" y2="256" />
          <line x1="240" y1="0" x2="240" y2="256" />
        </g>

        {/* Plane indicator label */}
        <text
          x="12"
          y="20"
          fill="#64748b"
          fontSize="10"
          fontFamily="var(--font-mono)"
          letterSpacing="0.06em"
        >
          {dimensionMode === '2D-XZ'
            ? 'TOP-DOWN HORIZONTAL (X / Z)'
            : dimensionMode === '2D-XY'
              ? 'FRONTAL VERTICAL (X / Y)'
              : 'ISOMETRIC 3D LATTICE (X / Y / Z)'}
        </text>

        {/* Premise connection edges */}
        {premises.map((p, idx) => {
          const from = mapped.get(p.anchor);
          const to = mapped.get(p.subject);
          if (!from || !to) return null;
          return (
            <line
              key={idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="rgba(100,116,139,0.55)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          );
        })}

        {/* Query vector: Anchor -> Target */}
        {anchorPt && targetPt && (
          <line
            x1={anchorPt.x}
            y1={anchorPt.y}
            x2={targetPt.x}
            y2={targetPt.y}
            stroke="#06b6d4"
            strokeWidth="2.2"
            markerEnd="url(#arrow-target)"
          />
        )}

        {/* Nodes */}
        {[...mapped.entries()]
          .sort((a, b) => a[1].depth - b[1].depth)
          .map(([name, pt]) => {
            const isObserver = shift.observerNode === name;
            const isAnchor = query.anchorNode === name;
            const isTarget = query.targetNode === name;

            let fill = '#1e293b';
            let stroke = '#64748b';
            if (isTarget) {
              fill = '#083344';
              stroke = '#06b6d4';
            } else if (isAnchor || isObserver) {
              fill = '#451a03';
              stroke = '#f59e0b';
            }

            return (
              <g key={name}>
                {(isTarget || isAnchor || isObserver) && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="15"
                    fill="none"
                    stroke={isTarget ? 'rgba(6,182,212,0.35)' : 'rgba(245,158,11,0.35)'}
                    strokeWidth="1.5"
                  />
                )}
                <circle cx={pt.x} cy={pt.y} r="10" fill={fill} stroke={stroke} strokeWidth="2" />
                <text
                  x={pt.x}
                  y={pt.y - 16}
                  textAnchor="middle"
                  fill={isTarget ? '#67e8f9' : isAnchor || isObserver ? '#fcd34d' : '#cbd5e1'}
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                >
                  {name}
                </text>
                <text
                  x={pt.x}
                  y={pt.y + 3.5}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {name.slice(0, 2).toUpperCase()}
                </text>
              </g>
            );
          })}

        {/* Inverted Observer Basis Mini-Triad */}
        <g>
          <rect
            x="216"
            y="162"
            width="96"
            height="84"
            rx="6"
            fill="rgba(15, 23, 42, 0.92)"
            stroke="rgba(51, 65, 85, 0.8)"
          />
          <text
            x="224"
            y="176"
            fill="#94a3b8"
            fontSize="8.5"
            fontFamily="var(--font-mono)"
          >
            SHIFTED AXES
          </text>
          {/* Forward' */}
          <line
            x1={triadOrigin.x}
            y1={triadOrigin.y}
            x2={triadOrigin.x + fwdDelta.dx}
            y2={triadOrigin.y + fwdDelta.dy}
            stroke="#f59e0b"
            strokeWidth="2"
            markerEnd="url(#arrow-fwd)"
          />
          <text
            x={triadOrigin.x + fwdDelta.dx * 1.32}
            y={triadOrigin.y + fwdDelta.dy * 1.32 + 3}
            textAnchor="middle"
            fill="#fbbf24"
            fontSize="8.5"
            fontFamily="var(--font-mono)"
          >
            FWD
          </text>
          {/* Right' */}
          <line
            x1={triadOrigin.x}
            y1={triadOrigin.y}
            x2={triadOrigin.x + rightDelta.dx}
            y2={triadOrigin.y + rightDelta.dy}
            stroke="#10b981"
            strokeWidth="1.8"
            markerEnd="url(#arrow-right)"
          />
          <text
            x={triadOrigin.x + rightDelta.dx * 1.32}
            y={triadOrigin.y + rightDelta.dy * 1.32 + 3}
            textAnchor="middle"
            fill="#34d399"
            fontSize="8.5"
            fontFamily="var(--font-mono)"
          >
            RGT
          </text>
          {/* Up' (only show in 3D or 2D-XY) */}
          {dimensionMode !== '2D-XZ' && (
            <>
              <line
                x1={triadOrigin.x}
                y1={triadOrigin.y}
                x2={triadOrigin.x + upDelta.dx * 0.85}
                y2={triadOrigin.y + upDelta.dy * 0.85}
                stroke="#818cf8"
                strokeWidth="1.6"
                strokeDasharray="2 2"
              />
              <text
                x={triadOrigin.x + upDelta.dx * 1.15}
                y={triadOrigin.y + upDelta.dy * 1.15 + 3}
                textAnchor="middle"
                fill="#a5b4fc"
                fontSize="8"
                fontFamily="var(--font-mono)"
              >
                UP
              </text>
            </>
          )}
        </g>
      </svg>
    );
  };

  // Reaction velocity sparkline for recent 12 trials
  const recent = history.slice(-12);
  const maxRt = Math.max(3000, ...recent.map((r) => r.reactionMs));

  return (
    <aside className="flex flex-col gap-4 rounded-xl bg-[#0e1422] border border-slate-800/90 p-5">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          {revealed ? (
            <Layers className="w-4 h-4 text-cyan-400" />
          ) : (
            <Compass className="w-4 h-4 text-cyan-400" />
          )}
          <h2 className="text-sm font-semibold tracking-tight text-slate-100">
            {revealed ? 'Spatial Matrix Breakdown' : 'Canonical Reference Frame'}
          </h2>
        </div>
        <span className="text-xs font-mono text-slate-400 tabular-nums">
          {dimensionMode}
        </span>
      </div>

      {revealed ? (
        <div className="flex flex-col gap-3">
          {renderMatrixProjection()}
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1">
            <span className="text-amber-400">Anchor: {query.anchorNode}</span>
            <span className="text-cyan-400">Target: {query.targetNode}</span>
          </div>
          {practiceMode && (
            <ol className="flex flex-col gap-1.5 text-xs text-slate-300 bg-[#090d16] border border-slate-800/80 rounded-lg p-3">
              {trial.explanation.steps.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  <span className="font-mono text-cyan-400 mr-1.5">0{i + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Pre-answer non-spoiling world frame compass */}
          <svg
            viewBox="0 0 320 180"
            className="w-full h-auto rounded-lg bg-[#070b13] border border-slate-800/90"
            role="img"
            aria-label="Canonical initial observer orientation"
          >
            <g stroke="rgba(51,65,85,0.28)" strokeWidth="1">
              <line x1="0" y1="90" x2="320" y2="90" />
              <line x1="160" y1="0" x2="160" y2="180" />
            </g>
            {/* Isometric canonical axes */}
            <circle cx="160" cy="94" r="46" fill="none" stroke="rgba(30,41,59,0.9)" strokeDasharray="3 3" />
            {/* +Y Above */}
            <line x1="160" y1="94" x2="160" y2="30" stroke="#818cf8" strokeWidth="2" />
            <polygon points="160,24 156,33 164,33" fill="#818cf8" />
            <text x="160" y="18" textAnchor="middle" fill="#a5b4fc" fontSize="10" fontFamily="var(--font-mono)">
              +Y ABOVE
            </text>
            {/* +X Right */}
            <line x1="160" y1="94" x2="236" y2="94" stroke="#06b6d4" strokeWidth="2" />
            <polygon points="242,94 233,90 233,98" fill="#06b6d4" />
            <text x="248" y="97" textAnchor="start" fill="#67e8f9" fontSize="10" fontFamily="var(--font-mono)">
              +X RIGHT
            </text>
            {/* -X Left */}
            <line x1="160" y1="94" x2="88" y2="94" stroke="rgba(148,163,184,0.45)" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x="80" y="97" textAnchor="end" fill="#94a3b8" fontSize="9.5" fontFamily="var(--font-mono)">
              LEFT
            </text>
            {/* +Z In Front (deeper forward) */}
            <line x1="160" y1="94" x2="210" y2="54" stroke="#10b981" strokeWidth="2" />
            <polygon points="215,50 205,52 211,59" fill="#10b981" />
            <text x="218" y="48" textAnchor="start" fill="#34d399" fontSize="10" fontFamily="var(--font-mono)">
              +Z IN FRONT
            </text>
            {/* -Z Behind */}
            <line x1="160" y1="94" x2="112" y2="132" stroke="rgba(148,163,184,0.45)" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x="108" y="144" textAnchor="end" fill="#94a3b8" fontSize="9.5" fontFamily="var(--font-mono)">
              BEHIND
            </text>
            {/* Origin */}
            <circle cx="160" cy="94" r="4.5" fill="#f8fafc" />
          </svg>
          <p className="text-xs text-slate-400 leading-relaxed">
            Construct the mental model in the canonical world frame above, then execute the{' '}
            <span className="text-amber-400 font-medium">Perspective Shift</span> transformation before evaluating the query.
          </p>
        </div>
      )}

      {/* Recent Reaction Velocity Sparkline */}
      <div className="border-t border-slate-800/80 pt-3 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Recent Trial Velocity</span>
          <span className="font-mono tabular-nums text-slate-300">
            {recent.length > 0 ? `${recent.length} logged` : 'Awaiting trial 01'}
          </span>
        </div>
        {recent.length > 0 ? (
          <div className="flex items-end gap-1.5 h-12 px-2 py-1.5 rounded-lg bg-[#090d16] border border-slate-800/80">
            {recent.map((r, idx) => {
              const heightPct = Math.max(16, Math.min(100, Math.round((r.reactionMs / maxRt) * 100)));
              return (
                <div
                  key={r.trialId + idx}
                  title={`L${r.level} · ${(r.reactionMs / 1000).toFixed(2)}s · ${r.isCorrect ? 'Correct' : r.timedOut ? 'Timeout' : 'Incorrect'}`}
                  className="flex-1 h-full flex items-end"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-sm transition-colors ${
                      r.isCorrect
                        ? 'bg-cyan-500/80'
                        : r.timedOut
                          ? 'bg-amber-500/75'
                          : 'bg-rose-500/75'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="h-12 rounded-lg bg-[#090d16] border border-slate-800/80 flex items-center justify-center text-[11px] font-mono text-slate-500">
            Latency telemetry activates on first response
          </div>
        )}
      </div>
    </aside>
  );
}
