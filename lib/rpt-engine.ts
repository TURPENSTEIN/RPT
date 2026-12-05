export type SpatialRelation =
  | 'Left'
  | 'Right'
  | 'Above'
  | 'Below'
  | 'In Front'
  | 'Behind';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Basis3D {
  right: Vec3;
  up: Vec3;
  forward: Vec3;
}

export interface SpatialNode {
  name: string;
  pos: Vec3;
}

export interface Premise {
  subject: string;
  relation: SpatialRelation;
  anchor: string;
  text: string;
  axis: 'x' | 'y' | 'z';
}

export type LevelNumber = 1 | 2 | 3;
export type DimensionMode = '2D-XZ' | '2D-XY' | '3D';
export type QueryPreference = 'mixed' | 'directional' | 'true-false';

export interface PerspectiveShift {
  title: string;
  instruction: string;
  observerNode: string | null;
  basis: Basis3D;
  angleLabel: string;
  accentTone: 'amber' | 'emerald';
  stepsDescription: string[];
}

export interface TrialQuery {
  prompt: string;
  format: 'directional-2' | 'directional-4' | 'directional-6' | 'true-false';
  anchorNode: string;
  targetNode: string;
  options: string[];
  correctAnswer: string;
  isDerivedRelation: boolean;
}

export interface TrialExplanation {
  worldDelta: Vec3;
  localCoords: { right: number; up: number; forward: number };
  steps: string[];
}

export interface RPTTrial {
  id: string;
  level: LevelNumber;
  dimensionMode: DimensionMode;
  nodes: SpatialNode[];
  premises: Premise[];
  shift: PerspectiveShift;
  query: TrialQuery;
  explanation: TrialExplanation;
  fpnComplexity: number;
}

const NODE_POOL = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Sigma', 'Omega'];

export const WORLD_BASIS: Basis3D = {
  right: { x: 1, y: 0, z: 0 },
  up: { x: 0, y: 1, z: 0 },
  forward: { x: 0, y: 0, z: 1 },
};

const RELATION_VECTORS: Record<SpatialRelation, { vec: Vec3; axis: 'x' | 'y' | 'z' }> = {
  Right: { vec: { x: 1, y: 0, z: 0 }, axis: 'x' },
  Left: { vec: { x: -1, y: 0, z: 0 }, axis: 'x' },
  Above: { vec: { x: 0, y: 1, z: 0 }, axis: 'y' },
  Below: { vec: { x: 0, y: -1, z: 0 }, axis: 'y' },
  'In Front': { vec: { x: 0, y: 0, z: 1 }, axis: 'z' },
  Behind: { vec: { x: 0, y: 0, z: -1 }, axis: 'z' },
};

const OPPOSITE_RELATION: Record<SpatialRelation, SpatialRelation> = {
  Left: 'Right',
  Right: 'Left',
  Above: 'Below',
  Below: 'Above',
  'In Front': 'Behind',
  Behind: 'In Front',
};

function addVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function subVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function negVec(v: Vec3): Vec3 {
  return { x: -v.x, y: -v.y, z: -v.z };
}

function dotVec(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function crossVec(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function sameVec(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Orthonormal rotations preserving R = U x F
function yawCW90(b: Basis3D): Basis3D {
  return {
    right: negVec(b.forward),
    up: b.up,
    forward: b.right,
  };
}

function yawCCW90(b: Basis3D): Basis3D {
  return {
    right: b.forward,
    up: b.up,
    forward: negVec(b.right),
  };
}

function yaw180(b: Basis3D): Basis3D {
  return {
    right: negVec(b.right),
    up: b.up,
    forward: negVec(b.forward),
  };
}

function rollCW90(b: Basis3D): Basis3D {
  // Tilt head 90 deg right: top-of-head points old right; right points old below
  const nextUp = b.right;
  const nextForward = b.forward;
  return {
    right: crossVec(nextUp, nextForward),
    up: nextUp,
    forward: nextForward,
  };
}

function rollCCW90(b: Basis3D): Basis3D {
  // Tilt head 90 deg left: top-of-head points old left; right points old above
  const nextUp = negVec(b.right);
  const nextForward = b.forward;
  return {
    right: crossVec(nextUp, nextForward),
    up: nextUp,
    forward: nextForward,
  };
}

function roll180(b: Basis3D): Basis3D {
  return {
    right: negVec(b.right),
    up: negVec(b.up),
    forward: b.forward,
  };
}

function pitchUp90(b: Basis3D): Basis3D {
  return {
    right: b.right,
    up: negVec(b.forward),
    forward: b.up,
  };
}

function pitchDown90(b: Basis3D): Basis3D {
  return {
    right: b.right,
    up: b.forward,
    forward: negVec(b.up),
  };
}

export function projectToBasis(v: Vec3, b: Basis3D): { right: number; up: number; forward: number } {
  return {
    right: dotVec(v, b.right),
    up: dotVec(v, b.up),
    forward: dotVec(v, b.forward),
  };
}

function formatPremiseText(subject: string, relation: SpatialRelation, anchor: string): string {
  switch (relation) {
    case 'Above':
      return `${subject} is ABOVE ${anchor}`;
    case 'Below':
      return `${subject} is BELOW ${anchor}`;
    case 'Left':
      return `${subject} is LEFT of ${anchor}`;
    case 'Right':
      return `${subject} is RIGHT of ${anchor}`;
    case 'In Front':
      return `${subject} is IN FRONT of ${anchor}`;
    case 'Behind':
      return `${subject} is BEHIND ${anchor}`;
  }
}

function vectorToSingleRelation(local: { right: number; up: number; forward: number }): SpatialRelation | null {
  const nonZero =
    (local.right !== 0 ? 1 : 0) +
    (local.up !== 0 ? 1 : 0) +
    (local.forward !== 0 ? 1 : 0);
  if (nonZero !== 1) return null;
  if (local.right > 0) return 'Right';
  if (local.right < 0) return 'Left';
  if (local.up > 0) return 'Above';
  if (local.up < 0) return 'Below';
  if (local.forward > 0) return 'In Front';
  if (local.forward < 0) return 'Behind';
  return null;
}

function vecToWorldDirectionName(v: Vec3): string {
  const parts: string[] = [];
  if (v.x > 0) parts.push(`${v.x} Right`);
  if (v.x < 0) parts.push(`${Math.abs(v.x)} Left`);
  if (v.y > 0) parts.push(`${v.y} Above`);
  if (v.y < 0) parts.push(`${Math.abs(v.y)} Below`);
  if (v.z > 0) parts.push(`${v.z} In Front`);
  if (v.z < 0) parts.push(`${Math.abs(v.z)} Behind`);
  return parts.length ? parts.join(', ') : 'Same Position';
}

function relationListForMode(mode: DimensionMode): SpatialRelation[] {
  if (mode === '2D-XZ') return ['Left', 'Right', 'In Front', 'Behind'];
  if (mode === '2D-XY') return ['Left', 'Right', 'Above', 'Below'];
  return ['Left', 'Right', 'Above', 'Below', 'In Front', 'Behind'];
}

function buildSpatialGraph(
  premiseCount: number,
  mode: DimensionMode
): { nodes: SpatialNode[]; premises: Premise[]; edgeSet: Set<string> } {
  const nodeCount = premiseCount + 1;
  const names = shuffle(NODE_POOL).slice(0, nodeCount);
  const allowedRelations = relationListForMode(mode);

  for (let attempt = 0; attempt < 60; attempt++) {
    const nodes: SpatialNode[] = [{ name: names[0], pos: { x: 0, y: 0, z: 0 } }];
    const premises: Premise[] = [];
    const edgeSet = new Set<string>();
    const usedAxes = new Set<'x' | 'y' | 'z'>();
    let failed = false;

    for (let i = 1; i < nodeCount; i++) {
      const subject = names[i];
      let placed = false;

      // Prefer attaching to a random existing node with an underused axis so layout spans dimensions
      const anchorIndices = shuffle(Array.from({ length: nodes.length }, (_, idx) => idx));
      for (const anchorIdx of anchorIndices) {
        const anchorNode = nodes[anchorIdx];
        const candidateRels = shuffle(allowedRelations).sort((a, b) => {
          const aUsed = usedAxes.has(RELATION_VECTORS[a].axis) ? 1 : 0;
          const bUsed = usedAxes.has(RELATION_VECTORS[b].axis) ? 1 : 0;
          return aUsed - bUsed;
        });

        for (const rel of candidateRels) {
          const step = RELATION_VECTORS[rel];
          const nextPos = addVec(anchorNode.pos, step.vec);
          const collides = nodes.some((n) => sameVec(n.pos, nextPos));
          if (!collides) {
            nodes.push({ name: subject, pos: nextPos });
            premises.push({
              subject,
              relation: rel,
              anchor: anchorNode.name,
              text: formatPremiseText(subject, rel, anchorNode.name),
              axis: step.axis,
            });
            edgeSet.add(`${subject}->${anchorNode.name}`);
            edgeSet.add(`${anchorNode.name}->${subject}`);
            usedAxes.add(step.axis);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }

      if (!placed) {
        failed = true;
        break;
      }
    }

    if (failed) continue;

    // Validate axis coverage
    if (mode === '3D' && usedAxes.size < 3) continue;
    if ((mode === '2D-XZ' || mode === '2D-XY') && usedAxes.size < 2) continue;

    return { nodes, premises, edgeSet };
  }

  // Deterministic fallback guaranteed valid
  const fallbackNodes: SpatialNode[] = [
    { name: names[0], pos: { x: 0, y: 0, z: 0 } },
    { name: names[1], pos: { x: 0, y: 1, z: 0 } },
    { name: names[2], pos: { x: -1, y: 1, z: 0 } },
  ];
  const fallbackPremises: Premise[] = [
    {
      subject: names[1],
      relation: 'Above',
      anchor: names[0],
      text: formatPremiseText(names[1], 'Above', names[0]),
      axis: 'y',
    },
    {
      subject: names[2],
      relation: 'Left',
      anchor: names[1],
      text: formatPremiseText(names[2], 'Left', names[1]),
      axis: 'x',
    },
  ];
  const edgeSet = new Set<string>([
    `${names[1]}->${names[0]}`,
    `${names[0]}->${names[1]}`,
    `${names[2]}->${names[1]}`,
    `${names[1]}->${names[2]}`,
  ]);
  return { nodes: fallbackNodes, premises: fallbackPremises, edgeSet };
}

function generateShiftForLevel(
  level: LevelNumber,
  mode: DimensionMode,
  nodes: SpatialNode[]
): PerspectiveShift {
  if (level === 1) {
    if (mode === '2D-XZ') {
      // Find a pair aligned purely along X (Left/Right) for natural "Stand at A facing B" shifts
      const xPairs: Array<{ from: SpatialNode; to: SpatialNode; cw: boolean }> = [];
      for (const a of nodes) {
        for (const b of nodes) {
          if (a.name === b.name) continue;
          const d = subVec(b.pos, a.pos);
          if (d.y === 0 && d.z === 0 && d.x !== 0) {
            xPairs.push({ from: a, to: b, cw: d.x > 0 });
          }
        }
      }

      if (xPairs.length > 0 && Math.random() < 0.55) {
        const pair = pickRandom(xPairs);
        const basis = pair.cw ? yawCW90(WORLD_BASIS) : yawCCW90(WORLD_BASIS);
        const turnDir = pair.cw ? '90° RIGHT' : '90° LEFT';
        return {
          title: '90° Observer Turn',
          instruction: `From the perspective of ${pair.from.name}, turn to face ${pair.to.name} (${turnDir}).`,
          observerNode: pair.from.name,
          basis,
          angleLabel: '90° Shift',
          accentTone: 'amber',
          stepsDescription: [
            `Observer stands at ${pair.from.name} and rotates ${turnDir} to face ${pair.to.name}.`,
            `New Forward points toward ${pair.cw ? 'world Right (+X)' : 'world Left (-X)'}.`,
            `New Right points toward ${pair.cw ? 'world Behind (-Z)' : 'world In Front (+Z)'}.`,
          ],
        };
      }

      const isCW = Math.random() < 0.5;
      return {
        title: '90° Planar Rotation',
        instruction: isCW
          ? 'Rotate your perspective 90° CLOCKWISE (turning to face world RIGHT).'
          : 'Rotate your perspective 90° COUNTER-CLOCKWISE (turning to face world LEFT).',
        observerNode: null,
        basis: isCW ? yawCW90(WORLD_BASIS) : yawCCW90(WORLD_BASIS),
        angleLabel: '90° Shift',
        accentTone: 'amber',
        stepsDescription: isCW
          ? [
              '90° Clockwise horizontal turn.',
              'New Forward = world Right (+X); New Right = world Behind (-Z).',
            ]
          : [
              '90° Counter-Clockwise horizontal turn.',
              'New Forward = world Left (-X); New Right = world In Front (+Z).',
            ],
      };
    }

    // 2D-XY vertical plane 90 deg roll
    const isCW = Math.random() < 0.5;
    return {
      title: '90° Vertical Tilt',
      instruction: isCW
        ? 'Tilt your mental frame 90° CLOCKWISE (so world ABOVE becomes your LEFT, and world RIGHT becomes BELOW).'
        : 'Tilt your mental frame 90° COUNTER-CLOCKWISE (so world ABOVE becomes your RIGHT, and world LEFT becomes BELOW).',
      observerNode: null,
      basis: isCW ? rollCW90(WORLD_BASIS) : rollCCW90(WORLD_BASIS),
      angleLabel: '90° Shift',
      accentTone: 'amber',
      stepsDescription: isCW
        ? [
            'Frame rolled 90° clockwise in the vertical plane.',
            'World Right (+X) maps to Above; World Above (+Y) maps to Left.',
          ]
        : [
            'Frame rolled 90° counter-clockwise in the vertical plane.',
            'World Left (-X) maps to Above; World Above (+Y) maps to Right.',
          ],
    };
  }

  if (level === 2) {
    if (mode === '2D-XY') {
      return {
        title: '180° Axis Inversion',
        instruction:
          'Flip the vertical matrix 180° upside-down (ABOVE/BELOW and LEFT/RIGHT both invert).',
        observerNode: null,
        basis: roll180(WORLD_BASIS),
        angleLabel: '180° Inversion',
        accentTone: 'amber',
        stepsDescription: [
          '180° Roll inversion in the XY plane.',
          'New Right = world Left (-X); New Above = world Below (-Y).',
        ],
      };
    }

    // Look for pair where b is Behind a along Z
    const zBackPairs: Array<{ from: SpatialNode; to: SpatialNode }> = [];
    for (const a of nodes) {
      for (const b of nodes) {
        if (a.name === b.name) continue;
        const d = subVec(b.pos, a.pos);
        if (d.x === 0 && d.y === 0 && d.z < 0) {
          zBackPairs.push({ from: a, to: b });
        }
      }
    }

    if (zBackPairs.length > 0 && Math.random() < 0.5) {
      const pair = pickRandom(zBackPairs);
      return {
        title: '180° Perspective Inversion',
        instruction: `Stand at ${pair.from.name} and turn 180° to face ${pair.to.name} (looking back from the opposite side).`,
        observerNode: pair.from.name,
        basis: yaw180(WORLD_BASIS),
        angleLabel: '180° Inversion',
        accentTone: 'amber',
        stepsDescription: [
          `Observer rotates 180° at ${pair.from.name} to face ${pair.to.name} (-Z).`,
          'Left/Right invert AND In Front/Behind invert.',
        ],
      };
    }

    const pivot = pickRandom(nodes);
    const usePivot = Math.random() < 0.6;
    return {
      title: '180° Orbital Inversion',
      instruction: usePivot
        ? `If the observer rotates 180° horizontally around ${pivot.name} (facing the opposite direction)...`
        : 'Looking from BEHIND the formation facing back (180° horizontal inversion)...',
      observerNode: usePivot ? pivot.name : null,
      basis: yaw180(WORLD_BASIS),
      angleLabel: '180° Inversion',
      accentTone: 'amber',
      stepsDescription: [
        '180° Horizontal yaw rotation.',
        'New Forward = world Behind (-Z); New Right = world Left (-X).',
        mode === '3D' ? 'Vertical Above/Below (+Y / -Y) remain unchanged.' : 'Planar depth and lateral axes both invert.',
      ],
    };
  }

  // Level 3: 3D Perspective Flip (compound transformation across 3 axes)
  const xOrZPairs: Array<{ from: SpatialNode; to: SpatialNode; dir: 'right' | 'left' | 'back' | 'front' }> = [];
  for (const a of nodes) {
    for (const b of nodes) {
      if (a.name === b.name) continue;
      const d = subVec(b.pos, a.pos);
      if (d.y === 0 && d.z === 0 && d.x > 0) xOrZPairs.push({ from: a, to: b, dir: 'right' });
      if (d.y === 0 && d.z === 0 && d.x < 0) xOrZPairs.push({ from: a, to: b, dir: 'left' });
      if (d.y === 0 && d.x === 0 && d.z < 0) xOrZPairs.push({ from: a, to: b, dir: 'back' });
      if (d.y === 0 && d.x === 0 && d.z > 0) xOrZPairs.push({ from: a, to: b, dir: 'front' });
    }
  }

  const l3Templates: Array<() => PerspectiveShift> = [
    () => {
      const cw = Math.random() < 0.5;
      const step1 = cw ? yawCW90(WORLD_BASIS) : yawCCW90(WORLD_BASIS);
      const step2 = pitchDown90(step1);
      return {
        title: '3D Compound Flip (Yaw + Pitch)',
        instruction: cw
          ? 'Rotate 90° RIGHT (clockwise), then pitch gaze straight DOWN 90° (bird’s-eye view).'
          : 'Rotate 90° LEFT (counter-clockwise), then pitch gaze straight DOWN 90° (bird’s-eye view).',
        observerNode: null,
        basis: step2,
        angleLabel: '3D Pitch-Yaw Flip',
        accentTone: 'emerald',
        stepsDescription: [
          `Step 1: Turn 90° ${cw ? 'Right' : 'Left'} (facing ${cw ? '+X' : '-X'}).`,
          'Step 2: Pitch gaze straight down (-Y becomes In Front; previous Forward becomes Above).',
        ],
      };
    },
    () => {
      const cw = Math.random() < 0.5;
      const step1 = cw ? yawCW90(WORLD_BASIS) : yawCCW90(WORLD_BASIS);
      const step2 = roll180(step1);
      const anchor = pickRandom(nodes);
      return {
        title: '3D Inverted Frame (Yaw + Roll)',
        instruction: `From ${anchor.name}, turn 90° ${cw ? 'RIGHT' : 'LEFT'} and flip upside-down (180° roll).`,
        observerNode: anchor.name,
        basis: step2,
        angleLabel: '3D Inverted Roll',
        accentTone: 'emerald',
        stepsDescription: [
          `Step 1: Turn 90° ${cw ? 'Right' : 'Left'} at ${anchor.name}.`,
          'Step 2: Flip 180° upside-down (both local Above/Below and Left/Right invert).',
        ],
      };
    },
    () => {
      const up = Math.random() < 0.5;
      const step1 = up ? pitchUp90(WORLD_BASIS) : pitchDown90(WORLD_BASIS);
      const step2 = yawCW90(step1);
      return {
        title: '3D Orthogonal Remap',
        instruction: up
          ? 'Look straight UP 90° (toward world ABOVE), then turn 90° RIGHT relative to that tilted frame.'
          : 'Look straight DOWN 90° (toward world BELOW), then turn 90° RIGHT relative to that tilted frame.',
        observerNode: null,
        basis: step2,
        angleLabel: '3D 2-Axis Shift',
        accentTone: 'emerald',
        stepsDescription: [
          up
            ? 'Step 1: Gaze pitches 90° Up (Forward = +Y, Above = -Z, Right = +X).'
            : 'Step 1: Gaze pitches 90° Down (Forward = -Y, Above = +Z, Right = +X).',
          'Step 2: Yaw 90° right around the new local Up axis.',
        ],
      };
    },
    () => {
      const step1 = yaw180(WORLD_BASIS);
      const step2 = roll180(step1);
      const pivot = pickRandom(nodes);
      return {
        title: '3D Dual-Axis Inversion',
        instruction: `Looking from BEHIND ${pivot.name} (180° turn), invert vertically upside-down (180° roll).`,
        observerNode: pivot.name,
        basis: step2,
        angleLabel: '3D Dual Inversion',
        accentTone: 'emerald',
        stepsDescription: [
          `Step 1: 180° horizontal turn at ${pivot.name} (Forward = -Z, Right = -X).`,
          'Step 2: 180° upside-down roll (Right flips back to +X, Above flips to -Y).',
          'Net result: Left/Right stay world-aligned, while Above/Below and In Front/Behind both invert.',
        ],
      };
    },
  ];

  if (xOrZPairs.length > 0) {
    l3Templates.push(() => {
      const pair = pickRandom(xOrZPairs);
      let step1 = WORLD_BASIS;
      if (pair.dir === 'right') step1 = yawCW90(WORLD_BASIS);
      else if (pair.dir === 'left') step1 = yawCCW90(WORLD_BASIS);
      else if (pair.dir === 'back') step1 = yaw180(WORLD_BASIS);
      const step2 = roll180(step1);
      return {
        title: '3D Egocentric Flip',
        instruction: `From the perspective of ${pair.from.name} facing ${pair.to.name}, invert upside-down (180° roll).`,
        observerNode: pair.from.name,
        basis: step2,
        angleLabel: '3D Egocentric Flip',
        accentTone: 'emerald',
        stepsDescription: [
          `Step 1: Stand at ${pair.from.name} facing ${pair.to.name} (${pair.dir.toUpperCase()} in world frame).`,
          'Step 2: Invert 180° upside-down around your gaze line.',
        ],
      };
    });
  }

  return pickRandom(l3Templates)();
}

export function generateTrial(
  level: LevelNumber,
  queryPreference: QueryPreference = 'mixed'
): RPTTrial {
  let premiseCount = 2;
  let mode: DimensionMode = '2D-XZ';

  if (level === 1) {
    premiseCount = 2;
    mode = Math.random() < 0.6 ? '2D-XZ' : '2D-XY';
  } else if (level === 2) {
    premiseCount = 3;
    const r = Math.random();
    mode = r < 0.45 ? '2D-XZ' : r < 0.8 ? '2D-XY' : '3D';
  } else {
    premiseCount = Math.random() < 0.5 ? 4 : 5;
    mode = '3D';
  }

  const { nodes, premises, edgeSet } = buildSpatialGraph(premiseCount, mode);
  const shift = generateShiftForLevel(level, mode, nodes);

  interface CandidatePair {
    anchor: SpatialNode;
    target: SpatialNode;
    worldDelta: Vec3;
    local: { right: number; up: number; forward: number };
    singleRelation: SpatialRelation | null;
    isDerived: boolean;
    usesObserverAnchor: boolean;
  }

  const candidates: CandidatePair[] = [];
  for (const anchor of nodes) {
    for (const target of nodes) {
      if (anchor.name === target.name) continue;
      const worldDelta = subVec(target.pos, anchor.pos);
      const local = projectToBasis(worldDelta, shift.basis);
      const singleRelation = vectorToSingleRelation(local);
      const isDerived = !edgeSet.has(`${anchor.name}->${target.name}`);
      const usesObserverAnchor = shift.observerNode === anchor.name;
      candidates.push({
        anchor,
        target,
        worldDelta,
        local,
        singleRelation,
        isDerived,
        usesObserverAnchor,
      });
    }
  }

  // Score candidates: prefer observer anchor, derived non-adjacent pairs, and pure single-axis relations
  const sortedCandidates = shuffle(candidates).sort((a, b) => {
    const score = (c: CandidatePair) =>
      (c.singleRelation ? 10 : 0) +
      (c.isDerived ? 5 : 0) +
      (c.usesObserverAnchor ? 4 : 0);
    return score(b) - score(a);
  });

  const chosen = sortedCandidates[0];
  const worldDelta = chosen.worldDelta;
  const local = chosen.local;

  const useTrueFalse =
    queryPreference === 'true-false' ||
    (queryPreference === 'mixed' && Math.random() < 0.28);

  const anchorLabel =
    shift.observerNode === chosen.anchor.name
      ? `your position (${chosen.anchor.name})`
      : chosen.anchor.name;

  let query: TrialQuery;

  if (useTrueFalse) {
    // Pick a non-zero axis in local coordinates
    const activeEntries: Array<{ rel: SpatialRelation; val: number }> = [];
    if (local.right !== 0) activeEntries.push({ rel: local.right > 0 ? 'Right' : 'Left', val: Math.abs(local.right) });
    if (local.up !== 0) activeEntries.push({ rel: local.up > 0 ? 'Above' : 'Below', val: Math.abs(local.up) });
    if (local.forward !== 0) activeEntries.push({ rel: local.forward > 0 ? 'In Front' : 'Behind', val: Math.abs(local.forward) });

    const actualRel = pickRandom(activeEntries).rel;
    const isStatementTrue = Math.random() < 0.5;
    let claimedRel: SpatialRelation = actualRel;

    if (!isStatementTrue) {
      // Pick opposite most often, or an orthogonal relation from active mode
      const allRels = relationListForMode(mode).filter((r) => r !== actualRel);
      claimedRel = Math.random() < 0.65 ? OPPOSITE_RELATION[actualRel] : pickRandom(allRels);
    }

    const statementPhrase =
      shift.observerNode === chosen.anchor.name
        ? claimedRel === 'Above' || claimedRel === 'Below'
          ? `${chosen.target.name} is ${claimedRel.toUpperCase()} you`
          : claimedRel === 'In Front'
            ? `${chosen.target.name} is IN FRONT of you`
            : claimedRel === 'Behind'
              ? `${chosen.target.name} is BEHIND you`
              : `${chosen.target.name} is to your ${claimedRel.toUpperCase()}`
        : formatPremiseText(chosen.target.name, claimedRel, chosen.anchor.name);

    query = {
      prompt: `True or False: From this inverted perspective, ${statementPhrase}.`,
      format: 'true-false',
      anchorNode: chosen.anchor.name,
      targetNode: chosen.target.name,
      options: ['True', 'False'],
      correctAnswer: isStatementTrue ? 'True' : 'False',
      isDerivedRelation: chosen.isDerived,
    };
  } else if (chosen.singleRelation) {
    const correctRel = chosen.singleRelation;
    const allRels = relationListForMode(mode);
    const options =
      allRels.length === 6 && level === 3
        ? ['Left', 'Right', 'Above', 'Below', 'In Front', 'Behind']
        : allRels.length === 4
          ? allRels
          : ['Left', 'Right', 'Above', 'Below'];

    // Ensure correctRel is inside options
    if (!options.includes(correctRel)) {
      options[options.length - 1] = correctRel;
    }

    const questionText =
      shift.observerNode === chosen.anchor.name
        ? `From your inverted perspective at ${chosen.anchor.name}, where is ${chosen.target.name}?`
        : `From this inverted perspective, where is ${chosen.target.name} relative to ${chosen.anchor.name}?`;

    query = {
      prompt: questionText,
      format: options.length === 6 ? 'directional-6' : 'directional-4',
      anchorNode: chosen.anchor.name,
      targetNode: chosen.target.name,
      options,
      correctAnswer: correctRel,
      isDerivedRelation: chosen.isDerived,
    };
  } else {
    // Multi-axis displacement: ask clean single-axis binary discrimination
    const axisCandidates: Array<{ pair: [SpatialRelation, SpatialRelation]; correct: SpatialRelation }> = [];
    if (local.right !== 0) {
      axisCandidates.push({
        pair: ['Left', 'Right'],
        correct: local.right > 0 ? 'Right' : 'Left',
      });
    }
    if (local.up !== 0) {
      axisCandidates.push({
        pair: ['Above', 'Below'],
        correct: local.up > 0 ? 'Above' : 'Below',
      });
    }
    if (local.forward !== 0) {
      axisCandidates.push({
        pair: ['In Front', 'Behind'],
        correct: local.forward > 0 ? 'In Front' : 'Behind',
      });
    }

    const pickedAxis = pickRandom(axisCandidates);
    const [optA, optB] = pickedAxis.pair;
    const questionText =
      shift.observerNode === chosen.anchor.name
        ? `From your inverted perspective at ${chosen.anchor.name}, is ${chosen.target.name} ${optA.toUpperCase()} or ${optB.toUpperCase()}?`
        : `From this inverted perspective, is ${chosen.target.name} ${optA.toUpperCase()} or ${optB.toUpperCase()} relative to ${chosen.anchor.name}?`;

    query = {
      prompt: questionText,
      format: 'directional-2',
      anchorNode: chosen.anchor.name,
      targetNode: chosen.target.name,
      options: [optA, optB],
      correctAnswer: pickedAxis.correct,
      isDerivedRelation: chosen.isDerived,
    };
  }

  const worldRelText = vecToWorldDirectionName(worldDelta);
  const localSummaryParts: string[] = [];
  if (local.right > 0) localSummaryParts.push(`${local.right} Right`);
  if (local.right < 0) localSummaryParts.push(`${Math.abs(local.right)} Left`);
  if (local.up > 0) localSummaryParts.push(`${local.up} Above`);
  if (local.up < 0) localSummaryParts.push(`${Math.abs(local.up)} Below`);
  if (local.forward > 0) localSummaryParts.push(`${local.forward} In Front`);
  if (local.forward < 0) localSummaryParts.push(`${Math.abs(local.forward)} Behind`);

  const steps: string[] = [
    `World displacement (${chosen.target.name} − ${chosen.anchor.name}): ${worldRelText}.`,
    ...shift.stepsDescription,
    `Projected onto inverted frame: ${localSummaryParts.join(', ')} relative to ${anchorLabel}.`,
    `Verified answer: ${query.correctAnswer}.`,
  ];

  // Fronto-Parietal cognitive load weight (1.0 - 10.0 scale baseline per trial)
  const axisCount = mode === '3D' ? 3 : 2;
  const fpnComplexity = Number(
    (
      level * 1.8 +
      premiseCount * 0.55 +
      axisCount * 0.6 +
      (chosen.isDerived ? 0.85 : 0.25)
    ).toFixed(2)
  );

  return {
    id: `rpt-${Date.now()}-${randInt(1000, 9999)}`,
    level,
    dimensionMode: mode,
    nodes,
    premises,
    shift,
    query,
    explanation: {
      worldDelta,
      localCoords: local,
      steps,
    },
    fpnComplexity,
  };
}
