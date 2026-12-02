// The circuit itself: a closed Catmull-Rom spline through the control
// points, sampled into a dense centreline, with every query a racer needs —
// where the road is, which way it points, how sharp the corner ahead is,
// and how far along the lap a car has travelled.
import { CHECKPOINT_SAMPLE, TRACK_HALF_WIDTH, TRACK_POINTS, TRACK_SAMPLES } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample the closed spline into `TRACK_SAMPLES` evenly spaced points. */
function sampleCentreline() {
  const points = [];
  const count = TRACK_POINTS.length;
  const perSegment = TRACK_SAMPLES / count;
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    for (let j = 0; j < perSegment; j += 1) {
      points.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  return points;
}

export class Track {
  constructor() {
    this.points = sampleCentreline();
    this.count = this.points.length;
    // Cumulative distance along the centreline, for lap progress.
    this.distances = new Float64Array(this.count + 1);
    for (let i = 1; i <= this.count; i += 1) {
      const a = this.points[i - 1];
      const b = this.points[i % this.count];
      this.distances[i] = this.distances[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    this.length = this.distances[this.count];
    // Bounding box, for the minimap and the camera.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of this.points) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    this.bounds = { minX, minY, maxX, maxY };
  }

  /** Centreline point at sample `i` (wraps around the loop). */
  pointAt(i) {
    return this.points[((i % this.count) + this.count) % this.count];
  }

  /** Distance along the lap at sample `i`. */
  distanceAt(i) {
    const wrapped = ((i % this.count) + this.count) % this.count;
    return this.distances[wrapped];
  }

  /** Direction of the road at sample `i`, as a unit vector. */
  directionAt(i) {
    const a = this.pointAt(i - 2);
    const b = this.pointAt(i + 2);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  }

  /** Heading angle of the road at sample `i`. */
  angleAt(i) {
    const [dx, dy] = this.directionAt(i);
    return Math.atan2(dy, dx);
  }

  /**
   * How sharply the road bends `ahead` samples past `i`: the angle between
   * the road now and the road there, in radians. The AI brakes on this.
   */
  bendAhead(i, ahead) {
    const a = this.angleAt(i);
    const b = this.angleAt(i + ahead);
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff);
  }

  /**
   * The nearest centreline sample to (x, y), searching outward from `hint`
   * (a car's last known sample) so the search stays cheap and never jumps
   * across the loop. Returns { index, distance, lateral } where lateral is
   * the signed distance off the centreline (positive = left of travel).
   */
  nearest(x, y, hint) {
    const window = 60;
    let best = hint;
    let bestDist = Infinity;
    for (let offset = -window; offset <= window; offset += 1) {
      const i = ((hint + offset) % this.count + this.count) % this.count;
      const p = this.points[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    const p = this.points[best];
    const [dx, dy] = this.directionAt(best);
    const lateral = (x - p[0]) * -dy + (y - p[1]) * dx;
    return { index: best, distance: Math.sqrt(bestDist), lateral };
  }

  /** True when (x, y) is on the asphalt (inside the road's half width). */
  onRoad(x, y, hint) {
    return this.nearest(x, y, hint).distance <= TRACK_HALF_WIDTH;
  }

  /** A point `lateral` pixels off the centreline at sample `i`. */
  offsetPoint(i, lateral) {
    const p = this.pointAt(i);
    const [dx, dy] = this.directionAt(i);
    return [p[0] - dy * lateral, p[1] + dx * lateral];
  }
}
