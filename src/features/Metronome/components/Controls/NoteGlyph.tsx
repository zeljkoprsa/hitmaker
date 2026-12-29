import React from 'react';

import { NoteValue, SubdivisionType } from '../../../../core/types/MetronomeTypes';
import { parseNotes } from '../../../../core/utils/notePattern';

/* Drawn on a 42 high canvas: note heads at the bottom, beams at the top */
const GAP: Record<NoteValue, number> = { quarter: 0, eighth: 12, triplet: 10.5, sixteenth: 10.5 };
const MARGIN = 9;
const TOP = 13;
const HEAD = 26.5;
const BEAM = 1.9;
const STEM = 3; // from the middle of the head to its stem

const Rest: React.FC<{ x: number; hooks: number }> = ({ x, hooks }) => (
  <g
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    transform={`translate(0 ${hooks - 1})`}
  >
    <path d={`M${x + 2.6} 18.8L${x - 0.2} 28.6`} />
    {Array.from({ length: hooks }, (_, i) => {
      const shift = { x: x - i * 1, y: 20 + i * 3.6 };
      return (
        <g key={i}>
          <circle cx={shift.x - 1.8} cy={shift.y} r="1.1" fill="currentColor" stroke="none" />
          <path d={`M${shift.x - 1.8} ${shift.y + 1}q2.4 0.7 4 -1.8`} />
        </g>
      );
    })}
  </g>
);

/** The notes and rests of one beat, written out as music. */
export const NoteGlyph: React.FC<{ value: SubdivisionType; height: number }> = ({
  value,
  height,
}) => {
  const { note, steps } = parseNotes(value);
  const beams = note === 'quarter' ? 0 : note === 'sixteenth' ? 2 : 1;
  const x = (step: number) => MARGIN + step * GAP[note];
  const width = x(steps.length - 1) + MARGIN;
  const first = steps.indexOf(true);
  const last = steps.lastIndexOf(true);

  return (
    <svg
      width={(width / 42) * height}
      height={height}
      viewBox={`0 0 ${width} 42`}
      fill="currentColor"
      aria-hidden="true"
    >
      {steps.map((sounds, step) =>
        sounds ? (
          <g key={step}>
            <ellipse
              cx={x(step)}
              cy={HEAD}
              rx="3.5"
              ry="2.4"
              transform={`rotate(-22 ${x(step)} ${HEAD})`}
            />
            <rect x={x(step) + STEM - 0.9} y={TOP} width="1" height={HEAD - TOP - 0.8} />
          </g>
        ) : (
          <Rest key={step} x={x(step)} hooks={beams} />
        )
      )}
      {Array.from({ length: beams }, (_, i) => {
        const y = TOP + i * 3.1;
        const start = x(first) + STEM - 0.9;
        return first === last ? (
          <path key={i} d={`M${start} ${y}c0.6 3.2 5.4 3.6 3.4 8.4c0.4 -3 -1.6 -4 -3.4 -4.6z`} />
        ) : (
          <rect key={i} x={start} y={y} width={x(last) - x(first) + 1} height={BEAM} />
        );
      })}
      {note === 'triplet' && (
        <text x={width / 2 + 1} y="9.5" fontSize="8" textAnchor="middle" fontFamily="inherit">
          3
        </text>
      )}
    </svg>
  );
};
