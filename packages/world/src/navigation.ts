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
export class Navigation {
  constructor(public data: NavData) {}
  open(x: number, y: number) {
    const d = this.data;
    return (
      x >= 0 &&
      y >= 0 &&
      x < d.width &&
      y < d.height &&
      d.grid[Math.floor(y / d.cell) * d.cols + Math.floor(x / d.cell)] === "1"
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
      if (d.grid[i] !== "1") continue;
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
        if (n >= 0 && d.grid[n] === "1" && parents[n] === -1) {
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
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7));
    for (let i = 0; i < steps; i++) {
      if (this.open(x + dx / steps, y)) x += dx / steps;
      if (this.open(x, y + dy / steps)) y += dy / steps;
    }
    return { x, y };
  }
}
