import { walkingSheet } from "./crew";
import Phaser from "phaser";
import { roomName } from "@aspen/core";
import { Navigation, type NavRect, type Point } from "./navigation";
import { departments, departmentInfo, shipRooms } from "./rooms";
import type { RoomBoardEntry, RoomStatus } from "./stations";
export { shipRooms };
export type { RoomStatus };
export interface WorldTask {
  id: string;
  room: string;
  name: string;
  status: string;
  decision?: boolean;
  progress?: number;
  ready?: boolean;
}
export interface WorldHazards {
  overBudget: boolean;
  steam: string[];
  sparks: string[];
}
export interface WorldHandle {
  destroy: () => void;
  setTasks: (tasks: WorldTask[]) => void;
  setRooms: (rooms: Record<string, RoomBoardEntry>) => void;
  setAlarm: (room: string | null) => void;
  setHazards: (hazards: WorldHazards) => void;
  setPaused: (value: boolean) => void;
  setDirection: (x: number, y: number) => void;
  setControllerDirection: (x: number, y: number) => void;
  interact: () => boolean;
  setStationHint: (hint: string) => void;
  locate: (room: string) => void;
  setZoom: (zoom: number) => void;
  setAudio: (enabled: boolean) => void;
  setSpeed: (value: number) => void;
}
interface Worker {
  sprite: Phaser.GameObjects.Sprite;
  ring: Phaser.GameObjects.Graphics;
  taskId: string;
  room: string;
  texture: string;
  phase: number;
  working: boolean;
  progress: number;
  lastClank: number;
}
interface Ambient {
  sprite: Phaser.GameObjects.Sprite;
  dept: string;
  path: Point[];
  wait: number;
}
interface DoorPanel {
  group: Phaser.GameObjects.Container;
  light: Phaser.GameObjects.Rectangle;
  closedY: number;
  openY: number;
  closed: boolean;
}
interface RoomProps {
  group: Phaser.GameObjects.Container;
  powered: boolean;
}
const sealedStatuses: RoomStatus[] = ["locked", "done"];
const WORKER_OFFSETS: Point[] = [
  { x: -170, y: -70 },
  { x: 170, y: -70 },
  { x: 0, y: 90 },
  { x: -170, y: 120 },
  { x: 170, y: 120 },
];
export function createShip(
  parent: HTMLElement,
  onRoom: (room: string) => void,
  onInteract: (taskId: string) => void,
  onReady: () => void,
): WorldHandle {
  let scene: ShipScene | undefined;
  let tasks: WorldTask[] = [],
    rooms: Record<string, RoomBoardEntry> = {},
    paused = false;
  let alarmRoom: string | null = null;
  let hazardSteam: string[] = [],
    hazardSparks: string[] = [],
    overBudget = false;
  let direction = { x: 0, y: 0 };
  let controllerDirection = { x: 0, y: 0 };
  let stationHint = "E";
  const pressed = new Set<string>();
  let audio = true;
  let moveSpeed = 1.5;
  const steps = [1, 2, 3].map((i) => {
    const sound = new Audio(`/assets/audio/step${i}.wav`);
    sound.volume = 0.11;
    return sound;
  });
  const chime = new Audio("/assets/audio/complete.wav");
  chime.volume = 0.5;
  let lastStep = 0,
    stepIndex = 0,
    lastBump = 0;
  // Synthesized sound effects: seal clangs, unlock whooshes, room power
  // transitions, worker clanks, door bumps, alarm two-tones and spark
  // crackles — the world reacts audibly without new assets.
  let actx: AudioContext | null = null,
    noiseBuf: AudioBuffer | null = null;
  const tone = (
    freq: number,
    dur: number,
    type: OscillatorType = "square",
    vol = 0.05,
    slide = 0,
    delay = 0,
  ) => {
    if (!audio) return;
    try {
      actx ??= new AudioContext();
      const t0 = actx.currentTime + delay;
      const osc = actx.createOscillator(),
        gain = actx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide)
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(30, slide),
          t0 + dur,
        );
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(actx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      /* audio unavailable */
    }
  };
  const noiseBurst = (dur = 0.2, vol = 0.06, freq = 2400) => {
    if (!audio) return;
    try {
      actx ??= new AudioContext();
      noiseBuf ??= (() => {
        const buf = actx!.createBuffer(
          1,
          actx!.sampleRate * 0.3,
          actx!.sampleRate,
        );
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return buf;
      })();
      const src = actx.createBufferSource();
      src.buffer = noiseBuf;
      const filt = actx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = freq;
      filt.Q.value = 0.8;
      const gain = actx.createGain(),
        t0 = actx.currentTime;
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt).connect(gain).connect(actx.destination);
      src.start(t0);
      src.stop(t0 + dur);
    } catch {
      /* audio unavailable */
    }
  };
  const sfx = {
    seal: () => {
      const d = Math.random() * 0.12;
      tone(210, 0.2, "square", 0.04, 60, d);
      tone(140, 0.26, "triangle", 0.05, 45, d + 0.03);
      noiseBurst(0.12, 0.025, 2400);
    },
    unlock: () => {
      tone(180, 0.22, "sine", 0.045, 540);
      tone(360, 0.18, "triangle", 0.03, 720, 0.06);
    },
    powerUp: () => {
      tone(140, 0.55, "sawtooth", 0.03, 620);
      tone(280, 0.4, "triangle", 0.025, 840, 0.08);
      noiseBurst(0.45, 0.018, 800);
    },
    powerDown: () => {
      tone(480, 0.5, "sawtooth", 0.028, 90);
      noiseBurst(0.35, 0.015, 500);
    },
    clank: () => {
      tone(1150 + Math.random() * 350, 0.05, "square", 0.016, 620);
      noiseBurst(0.05, 0.01, 4200);
    },
    thunk: () => {
      tone(92, 0.17, "sine", 0.055, 50);
      noiseBurst(0.09, 0.018, 320);
    },
    done: () => void chime.play().catch(() => {}),
    alarm: (hi: boolean) => tone(hi ? 760 : 587, 0.13, "square", 0.028),
    spark: () => noiseBurst(0.16, 0.04, 3200),
  };
  const typing = () =>
    ["INPUT", "TEXTAREA", "SELECT"].includes(
      document.activeElement?.tagName || "",
    );
  const interact = () => {
    if (paused || !scene?.nearest) return false;
    onInteract(scene.nearest);
    return true;
  };
  const keyDown = (event: KeyboardEvent) => {
    if (paused || typing()) return;
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
        event.code,
      )
    )
      event.preventDefault();
    pressed.add(event.code);
    if (event.code === "KeyE" && !event.repeat) interact();
  };
  const keyUp = (event: KeyboardEvent) => pressed.delete(event.code);
  const clearKeys = () => {
    pressed.clear();
    direction = { x: 0, y: 0 };
    controllerDirection = { x: 0, y: 0 };
  };
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", clearKeys);
  class ShipScene extends Phaser.Scene {
    nav!: Navigation;
    player!: Phaser.GameObjects.Sprite;
    label!: Phaser.GameObjects.Container;
    stationText!: Phaser.GameObjects.Text;
    stationBubble!: Phaser.GameObjects.Graphics;
    shadow!: Phaser.GameObjects.Ellipse;
    facing = 0;
    path: Point[] = [];
    markers: Phaser.GameObjects.Container[] = [];
    roomLayer!: Phaser.GameObjects.Container;
    roomFx = new Map<
      string,
      {
        shade: Phaser.GameObjects.Rectangle;
        edge: Phaser.GameObjects.Graphics;
        sweep: Phaser.GameObjects.Rectangle;
        tag: Phaser.GameObjects.Text;
      }
    >();
    doors = new Map<string, DoorPanel[]>();
    props = new Map<string, RoomProps>();
    workers = new Map<string, Worker>();
    ambients: Ambient[] = [];
    ambientSignature = "";
    prevStatus: Partial<Record<string, RoomStatus>> = {};
    roomsPrimed = false;
    sealedNear = false;
    alarmBeacon: Phaser.GameObjects.Container | null = null;
    alarmRoomName = "";
    alarmClock = 0;
    alarmHi = false;
    emitters = new Map<
      string,
      Phaser.GameObjects.Particles.ParticleEmitter
    >();
    alertFrame: Phaser.GameObjects.Graphics | null = null;
    room = "";
    clock = 0;
    nearest: string | null = null;
    constructor() {
      super("ship");
      scene = this;
    }
    preload() {
      this.load.image("ship", "/assets/hq-floor.svg");
      this.load.json("nav", "/assets/navigation.json");
      this.load.spritesheet("unit", walkingSheet(), {
        frameWidth: 192,
        frameHeight: 256,
      });
      this.load.spritesheet("crew1", walkingSheet(1), {
        frameWidth: 192,
        frameHeight: 256,
      });
      this.load.spritesheet("crew2", walkingSheet(2), {
        frameWidth: 192,
        frameHeight: 256,
      });
      this.load.spritesheet("crew3", walkingSheet(4), {
        frameWidth: 192,
        frameHeight: 256,
      });
    }
    // Finds the real doorway openings of a room: nav cells inside the room
    // box that touch open floor outside it. Each contiguous cluster becomes
    // one blast door.
    doorways(room: (typeof shipRooms)[number]) {
      const d = this.nav.data,
        g = d.grid,
        cols = d.cols,
        cell = d.cell,
        [bx, by, bw, bh] = room.box;
      const inside = (px: number, py: number) =>
        px >= bx && px < bx + bw && py >= by && py < by + bh;
      const cx0 = Math.max(0, Math.floor(bx / cell));
      const cx1 = Math.min(d.cols - 1, Math.floor((bx + bw - 1) / cell));
      const cy0 = Math.max(0, Math.floor(by / cell));
      const cy1 = Math.min(d.rows - 1, Math.floor((by + bh - 1) / cell));
      const open = (cx: number, cy: number) =>
        cx >= 0 &&
        cy >= 0 &&
        cx < d.cols &&
        cy < d.rows &&
        g[cy * cols + cx] === "1";
      const threshold = new Map<
        number,
        { cx: number; cy: number; dirs: Set<"N" | "S" | "E" | "W"> }
      >();
      for (let cy = cy0; cy <= cy1; cy++)
        for (let cx = cx0; cx <= cx1; cx++) {
          const i = cy * cols + cx;
          if (g[i] !== "1") continue;
          const px = (cx + 0.5) * cell,
            py = (cy + 0.5) * cell;
          if (!inside(px, py)) continue;
          const dirs = new Set<"N" | "S" | "E" | "W">();
          for (const [dx, dy, name] of [
            [1, 0, "E"],
            [-1, 0, "W"],
            [0, 1, "S"],
            [0, -1, "N"],
          ] as const) {
            const nx = cx + dx,
              ny = cy + dy;
            if (
              open(nx, ny) &&
              !inside((nx + 0.5) * cell, (ny + 0.5) * cell)
            )
              dirs.add(name);
          }
          if (dirs.size) threshold.set(i, { cx, cy, dirs });
        }
      const seen = new Set<number>(),
        doors: { x: number; y: number; w: number; h: number; vertical: boolean }[] = [];
      for (const start of threshold.keys()) {
        if (seen.has(start)) continue;
        const stack = [start],
          cluster: number[] = [];
        seen.add(start);
        while (stack.length) {
          const i = stack.pop()!,
            cx = i % cols,
            cy = Math.floor(i / cols);
          cluster.push(i);
          for (const n of [i - 1, i + 1, i - cols, i + cols]) {
            const nx = n % cols,
              ny = Math.floor(n / cols);
            if (
              threshold.has(n) &&
              !seen.has(n) &&
              Math.abs(nx - cx) + Math.abs(ny - cy) === 1
            ) {
              seen.add(n);
              stack.push(n);
            }
          }
        }
        const cells = cluster.map((i) => threshold.get(i)!);
        const xs = cells.map((c) => (c.cx + 0.5) * cell);
        const ys = cells.map((c) => (c.cy + 0.5) * cell);
        const minX = Math.min(...xs),
          maxX = Math.max(...xs),
          minY = Math.min(...ys),
          maxY = Math.max(...ys);
        const counts: Record<"N" | "S" | "E" | "W", number> = {
          N: 0,
          S: 0,
          E: 0,
          W: 0,
        };
        for (const c of cells) for (const dir of c.dirs) counts[dir]++;
        const vertical = counts.E + counts.W > counts.N + counts.S;
        // Slide the panel toward the corridor side of the opening.
        const outward =
          counts.S > counts.N
            ? 16
            : counts.N > counts.S
              ? -16
              : counts.E > counts.W
                ? 16
                : -16;
        if (vertical) {
          doors.push({
            x: (minX + maxX) / 2 + outward,
            y: (minY + maxY) / 2,
            w: 84,
            h: maxY - minY + cell + 26,
            vertical: true,
          });
        } else {
          doors.push({
            x: (minX + maxX) / 2,
            y: (minY + maxY) / 2 + outward,
            w: maxX - minX + cell + 26,
            h: 84,
            vertical: false,
          });
        }
      }
      return doors;
    }
    buildDoor(door: {
      x: number;
      y: number;
      w: number;
      h: number;
      vertical: boolean;
    }): DoorPanel {
      const { x, y, w, h } = door;
      const frame = this.add.rectangle(0, 0, w + 14, h + 14, 0x0a0f1e);
      frame.setStrokeStyle(3, 0x2c3a5c);
      const panelRect = this.add.rectangle(0, 0, w, h, 0x1d2a47);
      panelRect.setStrokeStyle(3, 0x48608c);
      const vents = this.add.graphics();
      vents.lineStyle(4, 0x0d1526);
      const slots = Math.max(2, Math.floor((door.vertical ? h : w) / 34));
      for (let i = 1; i <= slots; i++) {
        const t = i / (slots + 1);
        if (door.vertical) {
          vents.lineBetween(-w / 2 + 10, -h / 2 + h * t, w / 2 - 10, -h / 2 + h * t);
        } else {
          vents.lineBetween(-w / 2 + w * t, -h / 2 + 10, -w / 2 + w * t, h / 2 - 10);
        }
      }
      const light = this.add
        .rectangle(0, -h / 2 + 14, 12, 12, 0xff4455)
        .setStrokeStyle(2, 0x0a0f1e);
      const group = this.add.container(x, y, [frame, panelRect, vents, light]);
      group.setDepth(8.5);
      const slide = h + 26;
      return {
        group,
        light,
        closedY: y,
        openY: y - slide,
        closed: true,
      };
    }
    // Department equipment that powers on when work starts and dims when
    // finished. Each department draws its own furniture set along the walls so
    // the walking lanes in the middle stay clear.
    drawProps(room: (typeof shipRooms)[number]) {
      const [bx, by, bw, bh] = room.box;
      const g = this.add.graphics();
      const info = departmentInfo(room.name);
      const accent = info ? parseInt(info.accent.slice(1), 16) : 0x57e6ff;
      const desk = (dx: number, dy: number, w = 110, h = 56) => {
        g.fillStyle(0x1c2a47, 1)
          .fillRoundedRect(dx, dy, w, h, 8)
          .lineStyle(3, 0x3a5079, 1)
          .strokeRoundedRect(dx, dy, w, h, 8);
        g.fillStyle(0x0e2a3a, 1)
          .fillRoundedRect(dx + w * 0.14, dy + h * 0.16, w * 0.72, h * 0.34, 4)
          .lineStyle(2, accent, 0.9)
          .strokeRoundedRect(dx + w * 0.14, dy + h * 0.16, w * 0.72, h * 0.34, 4)
          .fillStyle(accent, 0.5)
          .fillRect(dx + w * 0.2, dy + h * 0.26, w * 0.6, 4);
      };
      const crate = (dx: number, dy: number, s: number) => {
        g.fillStyle(0x2a2418, 1)
          .fillRect(dx, dy, s, s)
          .lineStyle(3, 0x6b5636, 1)
          .strokeRect(dx, dy, s, s)
          .lineBetween(dx, dy, dx + s, dy + s)
          .lineBetween(dx + s, dy, dx, dy + s);
      };
      const tank = (dx: number, dy: number, w: number, h: number) => {
        g.fillStyle(0x16233c, 1)
          .fillRoundedRect(dx, dy, w, h, w / 2)
          .lineStyle(3, 0x0a0f1e, 1)
          .strokeRoundedRect(dx, dy, w, h, w / 2);
        g.fillStyle(accent, 0.4).fillRoundedRect(
          dx + 6,
          dy + h * 0.5,
          w - 12,
          h * 0.42,
          w / 3,
        );
      };
      const sofa = (dx: number, dy: number, w: number) => {
        g.fillStyle(0x3a2418, 1)
          .fillRoundedRect(dx, dy, w, 64, 14)
          .lineStyle(3, 0x0a0f1e, 1)
          .strokeRoundedRect(dx, dy, w, 64, 14);
        g.fillStyle(accent, 0.45)
          .fillRoundedRect(dx + 8, dy + 8, w - 16, 22, 10);
      };
      const screen = (dx: number, dy: number, w: number, h: number) => {
        g.fillStyle(0x0a1626, 1)
          .fillRoundedRect(dx, dy, w, h, 6)
          .lineStyle(3, 0x0a0f1e, 1)
          .strokeRoundedRect(dx, dy, w, h, 6);
        g.lineStyle(3, accent, 0.9);
        for (let i = 1; i <= 3; i++)
          g.lineBetween(dx + w * 0.15, dy + (h * i) / 4, dx + w * 0.85, dy + (h * i) / 4);
      };
      switch (info?.furniture) {
        case "desks": {
          // Open Space: shared desk rows up top and bottom, Kanban wall right.
          for (let r = 0; r < 2; r++)
            for (let c = 0; c < 5; c++)
              desk(bx + 60 + c * ((bw - 320) / 4), by + 70 + r * 150);
          for (let c = 0; c < 4; c++)
            desk(bx + 120 + c * ((bw - 400) / 3), by + bh - 260);
          for (let b = 0; b < 3; b++)
            screen(bx + bw - 150, by + 90 + b * 120, 90, 70);
          break;
        }
        case "screens": {
          // Control Center: monitoring wall and ops consoles.
          for (let i = 0; i < 6; i++)
            screen(bx + 50 + i * ((bw - 140) / 6), by + 60, (bw - 140) / 6 - 30, 90);
          for (let i = 0; i < 4; i++)
            desk(bx + 70 + i * ((bw - 240) / 3), by + bh - 140, 130, 70);
          // Emergency button on the console row.
          g.fillStyle(0xff4455, 1)
            .fillCircle(bx + bw / 2, by + bh - 105, 16)
            .lineStyle(3, 0x0a0f1e, 1)
            .strokeCircle(bx + bw / 2, by + bh - 105, 16);
          break;
        }
        case "conference": {
          // Client room: presentation wall, conference table and seats.
          screen(bx + bw / 2 - 220, by + 55, 440, 110);
          g.fillStyle(0x2a2350, 1)
            .fillRoundedRect(bx + bw / 2 - 330, by + bh / 2 - 60, 660, 120, 16)
            .lineStyle(3, 0x0a0f1e, 1)
            .strokeRoundedRect(bx + bw / 2 - 330, by + bh / 2 - 60, 660, 120, 16);
          for (let i = 0; i < 6; i++) {
            const cx = bx + bw / 2 - 270 + i * 108;
            g.fillStyle(0x2a3a5f, 1)
              .fillCircle(cx, by + bh / 2 - 95, 20)
              .lineStyle(3, 0x0a0f1e, 1)
              .strokeCircle(cx, by + bh / 2 - 95, 20);
            g.fillCircle(cx, by + bh / 2 + 95, 20).strokeCircle(cx, by + bh / 2 + 95, 20);
          }
          break;
        }
        case "boardroom": {
          // Executive suite: board table, chairs and a sideboard.
          g.fillStyle(0x2b2416, 1)
            .fillRoundedRect(bx + bw / 2 - 260, by + bh / 2 - 80, 520, 160, 20)
            .lineStyle(3, 0x0a0f1e, 1)
            .strokeRoundedRect(bx + bw / 2 - 260, by + bh / 2 - 80, 520, 160, 20);
          for (let i = 0; i < 5; i++) {
            const cx = bx + bw / 2 - 200 + i * 100;
            g.fillStyle(0x2a3a5f, 1)
              .fillCircle(cx, by + bh / 2 - 125, 22)
              .strokeCircle(cx, by + bh / 2 - 125, 22)
              .fillCircle(cx, by + bh / 2 + 125, 22)
              .strokeCircle(cx, by + bh / 2 + 125, 22);
          }
          crate(bx + 60, by + 70, 60);
          crate(bx + 130, by + 90, 46);
          screen(bx + bw - 220, by + 60, 160, 90);
          break;
        }
        case "terminals": {
          // Finance: terminal rows, ledger cabinets and a vault.
          for (let r = 0; r < 3; r++)
            for (let c = 0; c < 2; c++)
              desk(bx + 60 + c * 330, by + 80 + r * 190, 280, 90);
          for (let i = 0; i < 3; i++) {
            g.fillStyle(0x1d2418, 1)
              .fillRoundedRect(bx + bw - 130, by + 70 + i * 110, 80, 84, 8)
              .lineStyle(3, 0x0a0f1e, 1)
              .strokeRoundedRect(bx + bw - 130, by + 70 + i * 110, 80, 84, 8);
            g.lineStyle(3, accent, 0.9).strokeCircle(bx + bw - 90, by + 112 + i * 110, 18);
          }
          break;
        }
        case "hr": {
          // HR: paired interview desks, a waiting bench and filing.
          desk(bx + bw / 2 - 330, by + bh / 2 - 90, 240, 90);
          desk(bx + bw / 2 + 90, by + bh / 2 - 90, 240, 90);
          sofa(bx + 50, by + bh - 120, bw - 100);
          crate(bx + bw - 170, by + 60, 56);
          crate(bx + bw - 110, by + 76, 44);
          break;
        }
        case "break": {
          // Break room: sofas, coffee machine and a snack counter.
          sofa(bx + 50, by + 70, 380);
          sofa(bx + bw - 430, by + bh - 134, 380);
          g.fillStyle(0x241a12, 1)
            .fillRoundedRect(bx + bw / 2 - 60, by + bh - 160, 120, 80, 10)
            .lineStyle(3, 0x0a0f1e, 1)
            .strokeRoundedRect(bx + bw / 2 - 60, by + bh - 160, 120, 80, 10);
          g.fillStyle(accent, 1).fillRoundedRect(bx + bw / 2 - 34, by + bh - 146, 68, 26, 6);
          desk(bx + 60, by + bh / 2 - 40, 200, 80);
          break;
        }
        case "lab": {
          // Innovation lab: benches, prototype tanks and a robot arm.
          for (let i = 0; i < 3; i++)
            desk(bx + 50 + i * 220, by + bh - 160, 190, 90);
          for (let i = 0; i < 3; i++) tank(bx + 60 + i * 110, by + 80, 64, 150);
          g.lineStyle(10, 0x3a5079, 1);
          g.lineBetween(bx + bw - 140, by + bh - 80, bx + bw - 60, by + bh - 190);
          g.lineBetween(bx + bw - 60, by + bh - 190, bx + bw - 20, by + bh - 150);
          g.fillStyle(accent, 1)
            .fillCircle(bx + bw - 20, by + bh - 150, 20)
            .lineStyle(3, 0x0a0f1e, 1)
            .strokeCircle(bx + bw - 20, by + bh - 150, 20);
          break;
        }
        default: {
          desk(bx + 70, by + bh * 0.22);
          desk(bx + bw - 170, by + bh * 0.58);
          crate(bx + bw * 0.46, by + bh * 0.78, 46);
          crate(bx + bw * 0.46 + 52, by + bh * 0.78 + 8, 38);
        }
      }
      // Ceiling light strips on every department.
      g.lineStyle(8, 0x141d33, 1).lineBetween(bx + 40, by + 26, bx + bw - 40, by + 26);
      g.lineStyle(3, accent, 0.55).lineBetween(bx + 40, by + 22, bx + bw - 40, by + 22);
      const group = this.add.container(0, 0, [g]);
      group.setDepth(7);
      group.setAlpha(0);
      return { group, powered: false };
    }
    create() {
      this.nav = new Navigation(this.cache.json.get("nav"));
      // hq-floor.svg rasterizes at 2x its viewBox, so 1.5 lands on 4608x3072.
      this.add.image(0, 0, "ship").setOrigin(0).setScale(1.5);
      this.roomLayer = this.add.container(0, 0).setDepth(8);
      const puff = this.make.graphics();
      puff
        .fillStyle(0xffffff, 0.9)
        .fillCircle(12, 12, 9)
        .fillStyle(0xffffff, 0.35)
        .fillCircle(12, 12, 12);
      puff.generateTexture("puff", 24, 24);
      puff.destroy();
      for (const room of shipRooms) {
        const [x, y, w, h] = room.box;
        const shade = this.add
          .rectangle(x, y, w, h, 0x04060f, 0)
          .setOrigin(0);
        const edge = this.add.graphics();
        const sweep = this.add
          .rectangle(x, y, w, 30, 0xbfe3ff, 0)
          .setOrigin(0)
          .setVisible(false);
        const tag = this.add
          .text(x + w / 2, y + h / 2, "", {
            fontFamily: "Outfit, sans-serif",
            fontSize: "34px",
            fontStyle: "bold",
          })
          .setOrigin(0.5)
          .setAlpha(0);
        this.roomLayer.add([shade, edge, sweep, tag]);
        this.roomFx.set(room.name, { shade, edge, sweep, tag });
        const panel = this.doors.get(room.name) ?? [];
        for (const door of this.doorways(room)) {
          const built = this.buildDoor(door);
          panel.push(built);
          this.roomLayer.add(built.group);
        }
        this.doors.set(room.name, panel);
        this.props.set(room.name, this.drawProps(room));
      }
      for (const tex of ["crew1", "crew2", "crew3"]) {
        for (const start of [0, 4, 8]) {
          this.anims.create({
            key: `${tex}-walk-${start}`,
            frames: this.anims.generateFrameNumbers(tex, {
              start,
              end: start + 3,
            }),
            frameRate: 8,
            repeat: -1,
          });
        }
        this.anims.create({
          key: `${tex}-work`,
          frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 3 }),
          frameRate: 5,
          repeat: -1,
        });
      }
      for (const start of [0, 4, 8]) {
        this.anims.create({
          key: `walk-${start}`,
          frames: this.anims.generateFrameNumbers("unit", {
            start,
            end: start + 3,
          }),
          frameRate: 8,
          repeat: -1,
        });
      }
      const spawnDept =
        departmentInfo("Project Control Center") ?? departments[0];
      const spawn = this.nav.point(this.nav.nearest(spawnDept));
      this.shadow = this.add
        .ellipse(spawn.x, spawn.y, 105, 30, 0x060b25, 0.28)
        .setDepth(9);
      this.player = this.add
        .sprite(spawn.x, spawn.y, "unit", 1)
        .setDisplaySize(123, 164)
        .setOrigin(0.5, 0.97)
        .setDepth(10);
      this.stationText = this.add
        .text(0, 0, "", {
          fontFamily: "Outfit, sans-serif",
          fontStyle: "bold",
          fontSize: "22px",
          color: "#fffdf1",
        })
        .setOrigin(0.5);
      this.stationBubble = this.add.graphics();
      this.updateStationHint();
      this.label = this.add
        .container(spawn.x, spawn.y - 213, [
          this.stationBubble,
          this.stationText,
        ])
        .setDepth(12)
        .setVisible(false);
      this.cameras.main.setBounds(0, 0, 4608, 3072);
      this.cameras.main.setZoom(this.scale.width > 1000 ? 0.63 : 0.55);
      this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
      this.scale.on(Phaser.Scale.Events.RESIZE, () => this.drawAlertFrame());
      this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
        if (paused) return;
        const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.path = this.nav.path(this.player, p);
      });
      this.input.on(
        "wheel",
        (_p: unknown, _o: unknown, _x: number, y: number) => {
          if (!paused)
            this.cameras.main.setZoom(
              Phaser.Math.Clamp(
                this.cameras.main.zoom - y * 0.0005,
                0.35,
                1.15,
              ),
            );
        },
      );
      this.renderRooms();
      this.renderTasks();
      this.renderWorkers();
      this.syncAlarm();
      this.syncHazards();
      onReady();
    }
    sweepRoom(
      room: (typeof shipRooms)[number],
      direction: "down" | "up",
    ) {
      const fx = this.roomFx.get(room.name);
      if (!fx) return;
      const [x, y, w, h] = room.box;
      const sweep = fx.sweep;
      sweep
        .setVisible(true)
        .setAlpha(0.85)
        .setPosition(x, direction === "down" ? y : y + h - 30);
      this.tweens.add({
        targets: sweep,
        y: direction === "down" ? y + h - 30 : y,
        alpha: 0,
        duration: 500,
        ease: "Cubic.easeIn",
        onComplete: () => sweep.setVisible(false),
      });
      if (direction === "down") sfx.seal();
      else sfx.unlock();
      const cx = x + w / 2,
        cy = y + h / 2;
      if (
        Phaser.Math.Distance.Between(this.player.x, this.player.y, cx, cy) <
        1000
      )
        this.cameras.main.shake(140, 0.0025);
    }
    // Slides every blast door of a room between its open and sealed poses.
    setDoors(room: (typeof shipRooms)[number], closed: boolean) {
      for (const door of this.doors.get(room.name) ?? []) {
        if (door.closed === closed) continue;
        door.closed = closed;
        this.tweens.add({
          targets: door.group,
          y: closed ? door.closedY : door.openY,
          duration: 620,
          ease: closed ? "Cubic.easeIn" : "Cubic.easeOut",
        });
        this.tweens.add({
          targets: door.light,
          fillColor: closed ? 0xff4455 : 0x51e08a,
          duration: 200,
        });
      }
    }
    // If the player is standing inside a room that just sealed, move them to
    // the nearest reachable room that is still open so nobody gets trapped
    // behind a blast door.
    ejectIfSealed() {
      if (!this.player) return;
      const trapped = shipRooms.find((room) => {
        const status = rooms[room.name]?.status || "open";
        if (!sealedStatuses.includes(status)) return false;
        const [x, y, w, h] = room.box;
        return (
          this.player.x >= x &&
          this.player.y >= y &&
          this.player.x < x + w &&
          this.player.y < y + h
        );
      });
      if (!trapped) return;
      let spot: Point | null = null,
        best = Infinity;
      for (const room of shipRooms) {
        const status = rooms[room.name]?.status || "open";
        if (sealedStatuses.includes(status)) continue;
        const candidate = this.nav.point(
          this.nav.nearest({ x: room.x, y: room.y }),
        );
        if (!candidate) continue;
        const [x, y, w, h] = room.box;
        const inside =
          candidate.x >= x &&
          candidate.y >= y &&
          candidate.x < x + w &&
          candidate.y < y + h;
        if (!inside) continue;
        const dist = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          candidate.x,
          candidate.y,
        );
        if (dist < best) {
          best = dist;
          spot = candidate;
        }
      }
      spot ??= this.nav.point(this.nav.nearest(this.player));
      if (!spot) return;
      this.player.setPosition(spot.x, spot.y);
      this.shadow.setPosition(spot.x, spot.y);
      this.label.setPosition(spot.x, spot.y - 213);
      this.path = [];
      sfx.thunk();
      this.cameras.main.shake(120, 0.0018);
    }
    renderRooms() {
      if (!this.roomFx.size) return;
      const first = !this.roomsPrimed;
      this.roomsPrimed = true;
      const sealedRects: NavRect[] = [];
      for (const room of shipRooms) {
        const info = rooms[room.name];
        const status: RoomStatus = info?.status || "open";
        if (sealedStatuses.includes(status))
          sealedRects.push({
            x: room.box[0],
            y: room.box[1],
            w: room.box[2],
            h: room.box[3],
          });
        const prev = this.prevStatus[room.name];
        const fx = this.roomFx.get(room.name)!;
        const [x, y, w, h] = room.box;
        const cx = x + w / 2,
          cy = y + h / 2;
        fx.edge.clear();
        if (status === "active")
          fx.edge
            .lineStyle(5, 0x78deff, 0.55)
            .strokeRect(x + 3, y + 3, w - 6, h - 6);
        let shadeColor = 0x04060f,
          shadeAlpha = 0,
          tagText = "",
          tagColor = "#8ea0c8";
        if (status === "locked") {
          shadeAlpha = 0.68;
          tagText = "SEALED";
        } else if (status === "done") {
          shadeColor = 0x0d2b1c;
          shadeAlpha = 0.4;
          tagText = "✓";
          tagColor = "#7be3ae";
        }
        fx.shade.setFillStyle(shadeColor, fx.shade.fillAlpha);
        this.tweens.add({
          targets: fx.shade,
          fillAlpha: shadeAlpha,
          duration: first ? 0 : 400,
          ease: "Sine.easeOut",
        });
        fx.tag.setText(tagText).setColor(tagColor);
        this.tweens.add({
          targets: fx.tag,
          alpha: tagText ? 1 : 0,
          duration: first ? 0 : 380,
        });
        // Doors and room power follow the same locked/done boundary.
        const closed = sealedStatuses.includes(status);
        const props = this.props.get(room.name);
        if (props) {
          const target =
            status === "active" ? 1 : status === "done" ? 0.3 : 0.55;
          if (props.powered !== (status === "active")) {
            props.powered = status === "active";
            if (!first && status === "active") sfx.powerUp();
            if (!first && status === "done") sfx.powerDown();
          }
          this.tweens.add({
            targets: props.group,
            alpha: target,
            scale: status === "active" ? 1 : 0.85,
            duration: first ? 0 : 600,
            ease: "Sine.easeOut",
          });
        }
        if (!first) this.setDoors(room, closed);
        else {
          for (const door of this.doors.get(room.name) ?? []) {
            door.closed = closed;
            door.group.setY(closed ? door.closedY : door.openY);
            door.light.setFillStyle(closed ? 0xff4455 : 0x51e08a);
          }
        }
        if (!first && prev !== undefined && prev !== status) {
          if (status === "locked" || status === "done")
            this.sweepRoom(room, "down");
          else if (prev === "locked" || prev === "done")
            this.sweepRoom(room, "up");
          if (status === "done" && prev !== "done") sfx.done();
        }
        this.prevStatus[room.name] = status;
      }
      this.nav.setSealed(sealedRects);
      this.ejectIfSealed();
      this.syncAmbients();
    }
    syncAlarm() {
      const target = alarmRoom
        ? shipRooms.find((r) => r.name === alarmRoom)
        : undefined;
      if (!target) {
        this.alarmBeacon?.destroy(true);
        this.alarmBeacon = null;
        this.alarmRoomName = "";
        return;
      }
      if (this.alarmRoomName === target.name) return;
      this.alarmBeacon?.destroy(true);
      const [x, y, w] = target.box;
      const cx = x + w / 2,
        cy = y + 120;
      const glow = this.add
        .circle(cx, cy, 56, 0xff4455, 0.35)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(11);
      const bar = this.add
        .rectangle(cx, cy, 10, 66, 0xff5566, 0.9)
        .setDepth(11);
      this.tweens.add({
        targets: [glow, bar],
        alpha: { from: 0.9, to: 0.2 },
        duration: 620,
        yoyo: true,
        repeat: -1,
      });
      this.tweens.add({ targets: bar, angle: 360, duration: 1500, repeat: -1 });
      this.alarmBeacon = this.add.container(0, 0, [glow, bar]);
      this.alarmRoomName = target.name;
      this.alarmClock = 0;
      this.alarmHi = false;
    }
    drawAlertFrame() {
      if (!this.alertFrame) return;
      const w = this.scale.width,
        h = this.scale.height,
        t = 12;
      this.alertFrame.clear();
      this.alertFrame
        .lineStyle(t, 0xff2d3f, 0.85)
        .strokeRect(t / 2, t / 2, w - t, h - t);
    }
    syncHazards() {
      if (overBudget && !this.alertFrame) {
        this.alertFrame = this.add
          .graphics()
          .setScrollFactor(0)
          .setDepth(30);
        this.drawAlertFrame();
        this.tweens.add({
          targets: this.alertFrame,
          alpha: { from: 0.2, to: 0.65 },
          duration: 850,
          yoyo: true,
          repeat: -1,
        });
      } else if (!overBudget && this.alertFrame) {
        this.alertFrame.destroy();
        this.alertFrame = null;
      }
      const wanted = new Map<string, "steam" | "spark">();
      for (const name of hazardSteam) wanted.set(`steam:${name}`, "steam");
      for (const name of hazardSparks) wanted.set(`spark:${name}`, "spark");
      for (const [key, emitter] of this.emitters)
        if (!wanted.has(key)) {
          emitter.destroy();
          this.emitters.delete(key);
        }
      for (const [key, kind] of wanted) {
        if (this.emitters.has(key)) continue;
        const name = key.slice(key.indexOf(":") + 1);
        const room = shipRooms.find((r) => r.name === name);
        if (!room) continue;
        const [x, y, w, h] = room.box;
        const steam = kind === "steam";
        const emitter = this.add.particles(0, 0, "puff", {
          emitZone: {
            type: "random",
            source: {
              getRandomPoint: (point: { x: number; y: number }) => {
                point.x = x + 40 + Math.random() * (w - 80);
                point.y = y + 40 + Math.random() * (h - 80);
              },
            },
          },
          lifespan: steam
            ? { min: 1500, max: 2800 }
            : { min: 500, max: 900 },
          speedX: steam ? { min: -14, max: 14 } : { min: -8, max: 8 },
          speedY: steam ? { min: -48, max: -18 } : { min: -90, max: -40 },
          scale: steam
            ? { start: 0.4, end: 1.7 }
            : { start: 0.25, end: 0.8 },
          alpha: steam ? { start: 0.45, end: 0 } : { start: 0.9, end: 0 },
          tint: steam ? 0x9fc2e8 : 0xffb066,
          blendMode: steam ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD,
          frequency: steam ? 750 : 420,
        });
        emitter.setDepth(11);
        this.emitters.set(key, emitter);
      }
    }
    workerSpot(room: (typeof shipRooms)[number], index: number): Point {
      const [bx, by, bw, bh] = room.box;
      const inside = (p: Point) =>
        p.x >= bx && p.y >= by && p.x < bx + bw && p.y < by + bh;
      const off = WORKER_OFFSETS[index % WORKER_OFFSETS.length];
      const target = {
        x: bx + bw / 2 + off.x,
        y: by + bh / 2 + off.y,
      };
      const spot = this.nav.point(this.nav.nearest(target));
      if (spot && inside(spot)) return spot;
      return this.nav.point(this.nav.nearest({ x: bx + bw / 2, y: by + bh / 2 }));
    }
    drawRing(worker: Worker) {
      const g = worker.ring;
      g.clear();
      const r = 26;
      g.lineStyle(5, 0x0c142e, 0.9).strokeCircle(0, -168, r);
      g.lineStyle(5, 0x22314f, 1).strokeCircle(0, -168, r);
      if (worker.progress > 0.01) {
        const color = worker.working ? 0x9adcff : 0xffd166;
        g.lineStyle(6, color, 0.95)
          .beginPath()
          .arc(0, -168, r, -Math.PI / 2, -Math.PI / 2 + worker.progress * Math.PI * 2)
          .strokePath();
      }
    }
    renderWorkers() {
      if (!this.player) return;
      const desired = new Map<string, { task: WorldTask; room: string }>();
      const perRoom = new Map<string, number>();
      for (const task of tasks) {
        if (task.status === "done") continue;
        // Only staffed work shows a crew member: active tasks work, ready
        // tasks stand by. Blocked predecessors have nobody on shift.
        if (task.status !== "active" && !task.ready) continue;
        const name = roomName(task.room);
        const status = rooms[name]?.status || "open";
        if (sealedStatuses.includes(status)) continue;
        const room = shipRooms.find((r) => r.name === name);
        if (!room) continue;
        const count = perRoom.get(name) ?? 0;
        if (count >= 3) continue;
        perRoom.set(name, count + 1);
        desired.set(task.id, { task, room: name });
      }
      for (const [id, worker] of this.workers)
        if (!desired.has(id)) {
          this.tweens.add({
            targets: [worker.sprite, worker.ring],
            alpha: 0,
            y: "+=26",
            duration: 450,
            ease: "Sine.easeIn",
            onComplete: () => {
              worker.sprite.destroy();
              worker.ring.destroy();
            },
          });
          this.workers.delete(id);
        }
      const textures = ["crew1", "crew2", "crew3"];
      for (const [id, { task, room }] of desired) {
        let worker = this.workers.get(id);
        const status = rooms[room]?.status || "open";
        const working =
          task.status === "active" && status !== "done" && room !== alarmRoom;
        if (!worker) {
          const roomDef = shipRooms.find((r) => r.name === room)!;
          const index = [...this.workers.values()].filter(
            (w) => w.room === room,
          ).length;
          const spot = this.workerSpot(roomDef, index);
          const texture = textures[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 3];
          const sprite = this.add
            .sprite(spot.x, spot.y, texture, 1)
            .setDisplaySize(96, 128)
            .setOrigin(0.5, 0.97)
            .setDepth(9);
          const ring = this.add.graphics().setDepth(9);
          ring.setPosition(spot.x, spot.y);
          worker = {
            sprite,
            ring,
            taskId: id,
            room,
            texture,
            phase: Math.random() * Math.PI * 2,
            working: false,
            progress: -1,
            lastClank: 0,
          };
          this.workers.set(id, worker);
        }
        worker.working = working;
        const progress = task.progress ?? 0;
        if (worker.progress !== progress) {
          worker.progress = progress;
          this.drawRing(worker);
        }
        if (working) {
          if (worker.sprite.anims.currentAnim?.key !== `${worker.texture}-work`)
            worker.sprite.play(`${worker.texture}-work`, true);
        } else {
          worker.sprite.stop().setFrame(1);
        }
      }
    }
    updateWorkers(_delta: number) {
      for (const worker of this.workers.values()) {
        const s = worker.sprite;
        if (worker.working) {
          if (this.clock - worker.lastClank > 1400 + worker.phase * 900) {
            worker.lastClank = this.clock;
            const dist = Phaser.Math.Distance.Between(
              this.player.x,
              this.player.y,
              s.x,
              s.y,
            );
            if (dist < 850) sfx.clank();
          }
        }
        worker.ring.setPosition(s.x, s.y);
      }
    }
    // Staff populate every accessible department: executives hold court in the
    // boardroom, engineers tinker in the lab, everyone mingles in the break
    // room. Sealed departments empty out; reopened ones refill.
    ambientSpot(dept: (typeof departments)[number]): Point | null {
      const [bx, by, bw, bh] = dept.box;
      for (let i = 0; i < 14; i++) {
        const target = {
          x: bx + 100 + Math.random() * (bw - 200),
          y: by + 100 + Math.random() * (bh - 200),
        };
        const index = this.nav.nearest(target);
        if (index < 0) continue;
        const p = this.nav.point(index);
        if (p.x >= bx && p.x < bx + bw && p.y >= by && p.y < by + bh)
          return p;
      }
      return null;
    }
    syncAmbients() {
      const signature = departments
        .map((d) =>
          sealedStatuses.includes(rooms[d.name]?.status || "open") ? "0" : "1",
        )
        .join("");
      if (signature === this.ambientSignature) return;
      this.ambientSignature = signature;
      for (const ambient of this.ambients) ambient.sprite.destroy();
      this.ambients = [];
      const textures = ["crew1", "crew2", "crew3"];
      departments.forEach((dept, di) => {
        const status = rooms[dept.name]?.status || "open";
        if (sealedStatuses.includes(status)) return;
        for (let i = 0; i < dept.staff; i++) {
          const spot = this.ambientSpot(dept);
          if (!spot) continue;
          const texture = textures[(di * 5 + i * 3) % textures.length];
          const sprite = this.add
            .sprite(spot.x, spot.y, texture, 1)
            .setDisplaySize(80, 106)
            .setOrigin(0.5, 0.97)
            .setDepth(9);
          if (dept.name === "Executive Management")
            sprite.setTint(0xdfe6f5);
          this.ambients.push({
            sprite,
            dept: dept.name,
            path: [],
            wait: 600 + Math.random() * 2400,
          });
          sprite.play(`${texture}-work`, true);
        }
      });
    }
    updateAmbients(delta: number) {
      for (const ambient of this.ambients) {
        const s = ambient.sprite;
        if (ambient.wait > 0) {
          ambient.wait -= delta;
          continue;
        }
        if (!ambient.path.length) {
          const dept = departmentInfo(ambient.dept);
          if (!dept) continue;
          const [bx, by, bw, bh] = dept.box;
          for (let tries = 0; tries < 10 && !ambient.path.length; tries++) {
            const target = {
              x: bx + 90 + Math.random() * (bw - 180),
              y: by + 90 + Math.random() * (bh - 180),
            };
            const path = this.nav.path(s, target);
            if (path.length > 1) ambient.path = path;
          }
          if (!ambient.path.length) {
            ambient.wait = 1500;
            continue;
          }
        }
        const next = ambient.path[0];
        const dx = next.x - s.x,
          dy = next.y - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 12) {
          ambient.path.shift();
          if (!ambient.path.length) {
            ambient.wait = 1600 + Math.random() * 3800;
            s.play(`${s.texture.key}-work`, true);
          }
          continue;
        }
        const step = Math.min((150 * Math.min(delta, 100)) / 1000, dist);
        const moved = this.nav.move(
          { x: s.x, y: s.y },
          (dx / dist) * step,
          (dy / dist) * step,
        );
        s.setPosition(moved.x, moved.y);
        s.setFlipX(dx < 0);
        const facing =
          Math.abs(dx) > Math.abs(dy) ? 4 : dy < 0 ? 8 : 0;
        const key = `${s.texture.key}-walk-${facing}`;
        if (s.anims.currentAnim?.key !== key) s.play(key, true);
      }
    }
    updateStationHint() {
      if (!this.stationText) return;
      this.stationText.setText(
        this.sealedNear
          ? `${stationHint}  ·  Sealed`
          : `${stationHint}  ·  Use station`,
      );
      const width = this.stationText.width + 38;
      this.stationBubble
        .clear()
        .fillStyle(0x0c142e)
        .fillRoundedRect(-width / 2, -23, width, 46, 22)
        .fillTriangle(-10, 21, 10, 21, 0, 32);
    }
    renderTasks() {
      if (!this.player) return;
      this.markers.forEach((m) => {
        this.tweens.killTweensOf(m);
        m.destroy();
      });
      this.markers = [];
      const unique = new Set<string>();
      for (const task of tasks.filter((t) => t.status !== "done")) {
        const name = roomName(task.room);
        if (unique.has(name)) continue;
        unique.add(name);
        const room = shipRooms.find((r) => r.name === name);
        if (!room) continue;
        const entry = rooms[name];
        const sealed = sealedStatuses.includes(entry?.status || "open");
        const fill = entry?.fill ?? 0;
        const nearest = this.nav.point(this.nav.nearest(room));
        const dial = this.add.graphics();
        dial
          .lineStyle(5, 0xfff9e3, 0.9)
          .strokeCircle(0, 0, 32);
        if (!task.decision && fill > 0.01)
          dial
            .lineStyle(6, sealed ? 0x8ea0c8 : 0x9adcff, sealed ? 0.5 : 0.95)
            .beginPath()
            .arc(
              0,
              0,
              23,
              -Math.PI / 2,
              -Math.PI / 2 + fill * Math.PI * 2,
            )
            .strokePath();
        const mark = this.add
          .text(0, -2, task.decision ? "!" : "i", {
            fontFamily: "Outfit, sans-serif",
            fontSize: "47px",
            fontStyle: "bold",
            color: sealed ? "#7d8db5" : "#11394b",
          })
          .setOrigin(0.5);
        const marker = this.add
          .container(nearest.x, nearest.y, [dial, mark])
          .setDepth(9);
        marker.setData("task", task.id);
        marker.setData("sealed", sealed);
        if (sealed) marker.setAlpha(0.6);
        if (task.decision)
          this.tweens.add({
            targets: marker,
            alpha: { from: 0.7, to: 1 },
            duration: 700,
            yoyo: true,
            repeat: -1,
          });
        this.markers.push(marker);
      }
    }
    update(_time: number, delta: number) {
      if (!this.player) return;
      this.clock += delta;
      this.updateWorkers(delta);
      this.updateAmbients(delta);
      if (this.alarmRoomName && audio) {
        this.alarmClock += delta;
        if (this.alarmClock > 560) {
          this.alarmClock = 0;
          this.alarmHi = !this.alarmHi;
          sfx.alarm(this.alarmHi);
        }
      }
      let walking = false;
      let dx = 0,
        dy = 0;
      let speed = 1;
      this.nearest = null;
      this.sealedNear = false;
      if (!paused && !typing()) {
        dx =
          Number(pressed.has("KeyD") || pressed.has("ArrowRight")) -
          Number(pressed.has("KeyA") || pressed.has("ArrowLeft")) +
          direction.x;
        dy =
          Number(pressed.has("KeyS") || pressed.has("ArrowDown")) -
          Number(pressed.has("KeyW") || pressed.has("ArrowUp")) +
          direction.y;
        if (!dx && !dy && (controllerDirection.x || controllerDirection.y)) {
          dx = controllerDirection.x;
          dy = controllerDirection.y;
          speed = Math.hypot(dx, dy);
        }
        if (dx || dy) this.path = [];
        else if (this.path.length) {
          const next = this.path[0];
          dx = next.x - this.player.x;
          dy = next.y - this.player.y;
          if (Math.hypot(dx, dy) < 8) {
            this.path.shift();
            dx = 0;
            dy = 0;
          }
        }
      }
      const length = Math.hypot(dx, dy);
      if (length) {
        const distance = Math.min(
          (340 * moveSpeed * speed * Math.min(delta, 100)) / 1000,
          this.path.length ? length : Infinity,
        );
        const before = { x: this.player.x, y: this.player.y };
        const next = this.nav.move(
          before,
          (dx / length) * distance,
          (dy / length) * distance,
        );
        this.player.setPosition(next.x, next.y);

        if (Math.hypot(next.x - before.x, next.y - before.y) > 0.1) {
          walking = true;
          this.facing = Math.abs(dx) > Math.abs(dy) ? 4 : dy < 0 ? 8 : 0;
          this.player.setFlipX(this.facing === 4 && dx < 0);
          this.player.play(`walk-${this.facing}`, true);
          if (audio && this.clock - lastStep > 260 / moveSpeed) {
            lastStep = this.clock;
            const sound = steps[stepIndex++ % steps.length];
            sound.currentTime = 0;
            void sound.play().catch(() => {});
          }
        } else if (this.clock - lastBump > 480) {
          // Pushing against a sealed blast door gives a dull thunk.
          lastBump = this.clock;
          sfx.thunk();
        }
      }
      if (!walking && (!this.path.length || paused)) {
        this.player.stop().setFrame(this.facing + 1);
      }
      this.shadow.setPosition(this.player.x, this.player.y);
      this.label.setPosition(this.player.x, this.player.y - 213);
      const room =
        shipRooms.find(
          (r) =>
            this.player.x >= r.box[0] &&
            this.player.y >= r.box[1] &&
            this.player.x < r.box[0] + r.box[2] &&
            this.player.y < r.box[1] + r.box[3],
        )?.name || "Atrium";
      if (room !== this.room) {
        this.room = room;
        onRoom(room);
      }
      for (const marker of this.markers) {
        const close =
          Phaser.Math.Distance.Between(
            this.player.x,
            this.player.y,
            marker.x,
            marker.y,
          ) < 155;
        marker.setVisible(!close);
        if (close) {
          this.nearest = marker.getData("task");
          this.sealedNear = Boolean(marker.getData("sealed"));
        }
      }
      this.label.setVisible(Boolean(this.nearest));
      this.updateStationHint();
    }
  }
  const game = new Phaser.Game({
    // This scene uses only 2D drawing. Avoid WebGL contexts that browsers can
    // evict when several project tabs are open, leaving the world blank.
    type: Phaser.CANVAS,
    parent,
    backgroundColor: "#05070d",
    width: parent.clientWidth,
    height: parent.clientHeight,
    scene: ShipScene,
    render: { antialias: true, roundPixels: false },
    fps: { target: 60, smoothStep: false },
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    audio: { noAudio: true },
    input: { activePointers: 2 },
  });
  const observer = new ResizeObserver(() => {
    if (parent.clientWidth && parent.clientHeight)
      game.scale.resize(parent.clientWidth, parent.clientHeight);
  });
  observer.observe(parent);
  return {
    destroy() {
      observer.disconnect();
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", clearKeys);
      steps.forEach((s) => s.pause());
      chime.pause();
      void actx?.close().catch(() => {});
      game.destroy(true);
    },
    setTasks(value) {
      tasks = value;
      scene?.renderTasks();
      scene?.renderWorkers();
    },
    setRooms(value) {
      rooms = value;
      scene?.renderRooms();
      scene?.renderTasks();
      scene?.renderWorkers();
    },
    setAlarm(room) {
      alarmRoom = room ? roomName(room) : null;
      scene?.syncAlarm();
      scene?.renderWorkers();
    },
    setHazards(value) {
      overBudget = value.overBudget;
      hazardSteam = value.steam;
      hazardSparks = value.sparks;
      scene?.syncHazards();
    },
    setPaused(value) {
      paused = value;
      if (value) {
        clearKeys();
        if (scene) scene.path = [];
      }
    },
    setDirection(x, y) {
      direction = { x, y };
    },
    setControllerDirection(x, y) {
      controllerDirection = { x, y };
    },
    interact,
    setStationHint(hint) {
      stationHint = hint;
      scene?.updateStationHint();
    },
    locate(room) {
      const target = shipRooms.find((r) => r.name === roomName(room));
      if (target && scene?.nav)
        scene.path = scene.nav.path(scene.player, target);
    },
    setZoom(zoom) {
      scene?.cameras.main.setZoom(zoom);
    },
    setAudio(value) {
      audio = value;
    },
    setSpeed(value) {
      moveSpeed = Phaser.Math.Clamp(value, 0.25, 4);
    },
  };
}
