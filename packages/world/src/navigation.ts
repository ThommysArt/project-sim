export interface NavData {
  width: number;
  height: number;
  cell: number;
  cols: number;
  rows: number;
  grid: string;
}
export interface Point {
  x: number;
  y: number;
}
export interface NavRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export class Navigation {
  private sealed: Uint8Array;
  constructor(public data: NavData) {
    this.sealed = new Uint8Array(data.grid.length);
  }
  // Rooms that are locked or finished become impassable: every nav cell whose
  // centre falls inside one of these rectangles is blocked for pathfinding,
  // nearest-cell snapping and movement collision alike.
  setSealed(rects: NavRect[]) {
    this.sealed.fill(0);
    const d = this.data;
    for (const r of rects) {
      const c0 = Math.max(0, Math.floor(r.x / d.cell));
      const c1 = Math.min(d.cols - 1, Math.floor((r.x + r.w - 1) / d.cell));
      const r0 = Math.max(0, Math.floor(r.y / d.cell));
      const r1 = Math.min(d.rows - 1, Math.floor((r.y + r.h - 1) / d.cell));
      for (let cy = r0; cy <= r1; cy++) {
        const py = (cy + 0.5) * d.cell;
        if (py < r.y || py >= r.y + r.h) continue;
        for (let cx = c0; cx <= c1; cx++) {
          const px = (cx + 0.5) * d.cell;
          if (px >= r.x && px < r.x + r.w) this.sealed[cy * d.cols + cx] = 1;
        }
      }
    }
  }
  isSealed(x: number, y: number) {
    const d = this.data;
    if (x < 0 || y < 0 || x >= d.width || y >= d.height) return false;
    return (
      this.sealed[Math.floor(y / d.cell) * d.cols + Math.floor(x / d.cell)] ===
      1
    );
  }
  private cellOpen(index: number) {
    return this.data.grid[index] === "1" && !this.sealed[index];
  }
  open(x: number, y: number) {
    const d = this.data;
    return (
      x >= 0 &&
      y >= 0 &&
      x < d.width &&
      y < d.height &&
      this.cellOpen(Math.floor(y / d.cell) * d.cols + Math.floor(x / d.cell))
    );
  }
  point(index: number) {
    return {
      x: ((index % this.data.cols) + 0.5) * this.data.cell,
      y: (Math.floor(index / this.data.cols) + 0.5) * this.data.cell,
    };
  }
  nearest(point: Point) {
    const d = this.data;
    let best = -1,
      dist = Infinity;
    for (let i = 0; i < d.grid.length; i++) {
      if (!this.cellOpen(i)) continue;
      const p = this.point(i);
      const delta = (p.x - point.x) ** 2 + (p.y - point.y) ** 2;
      if (delta < dist) {
        best = i;
        dist = delta;
      }
    }
    return best;
  }
  path(start: Point, end: Point) {
    const d = this.data,
      a = this.nearest(start),
      b = this.nearest(end);
    if (a < 0 || b < 0) return [];
    const parents = new Int32Array(d.grid.length).fill(-1),
      queue = [a];
    parents[a] = a;
    let cursor = 0;
    while (cursor < queue.length && parents[b] === -1) {
      const i = queue[cursor++],
        x = i % d.cols,
        y = Math.floor(i / d.cols);
      for (const n of [
        x > 0 ? i - 1 : -1,
        x < d.cols - 1 ? i + 1 : -1,
        y > 0 ? i - d.cols : -1,
        y < d.rows - 1 ? i + d.cols : -1,
      ])
        if (n >= 0 && this.cellOpen(n) && parents[n] === -1) {
          parents[n] = i;
          queue.push(n);
        }
    }
    if (parents[b] === -1) return [];
    const path: Point[] = [];
    for (let i = b; i !== a; i = parents[i]) path.push(this.point(i));
    path.push(this.point(a));
    return path.reverse();
  }
  move(point: Point, dx: number, dy: number) {
    let x = point.x,
      y = point.y;
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(dx, dy) / (this.data.cell * 0.7)),
    );
    for (let i = 0; i < steps; i++) {
      if (this.open(x + dx / steps, y)) x += dx / steps;
      if (this.open(x, y + dy / steps)) y += dy / steps;
    }
    return { x, y };
  }
}
