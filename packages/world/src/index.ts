import Phaser from "phaser";
import { Navigation, type Point } from "./navigation";

export const shipRooms = [
  { name: "Cafeteria", x: 3320, y: 1050, box: [2660, 120, 1370, 1210] },
  { name: "Weapons", x: 4520, y: 820, box: [4250, 270, 590, 680] },
  { name: "O2", x: 4190, y: 1350, box: [3880, 1080, 480, 450] },
  { name: "Navigation", x: 5460, y: 1430, box: [5250, 1080, 510, 600] },
  { name: "Shields", x: 4490, y: 2390, box: [4220, 2060, 650, 560] },
  { name: "Communications", x: 3890, y: 2700, box: [3590, 2440, 620, 510] },
  { name: "Storage", x: 3140, y: 2730, box: [2770, 1840, 770, 1090] },
  { name: "Admin", x: 3900, y: 1850, box: [3650, 1530, 660, 560] },
  { name: "Electrical", x: 2460, y: 2210, box: [2150, 1650, 670, 760] },
  { name: "MedBay", x: 2380, y: 1400, box: [2070, 850, 710, 690] },
  { name: "Security", x: 1810, y: 1510, box: [1670, 1050, 360, 650] },
  { name: "Reactor", x: 960, y: 1530, box: [640, 1000, 510, 970] },
  { name: "Upper Engine", x: 1450, y: 1000, box: [1100, 400, 570, 630] },
  { name: "Lower Engine", x: 1450, y: 2480, box: [1100, 1900, 570, 650] },
];
export interface WorldTask {
  id: string;
  room: string;
  name: string;
  status: string;
}
export interface WorldHandle {
  destroy: () => void;
  setTasks: (tasks: WorldTask[]) => void;
  setPaused: (value: boolean) => void;
  setDirection: (x: number, y: number) => void;
  locate: (room: string) => void;
  setZoom: (zoom: number) => void;
  setAudio: (enabled: boolean) => void;
}
export function createShip(
  parent: HTMLElement,
  onRoom: (room: string) => void,
  onInteract: (taskId: string) => void,
  onReady: () => void,
): WorldHandle {
  let scene: ShipScene | undefined;
  let tasks: WorldTask[] = [],
    paused = false;
  let direction = { x: 0, y: 0 };
  const pressed = new Set<string>();
  let audio = true;
  const steps = [1, 2, 3].map((i) => {
    const sound = new Audio(`/assets/audio/step${i}.wav`);
    sound.volume = 0.11;
    return sound;
  });
  let lastStep = 0,
    stepIndex = 0;
  const typing = () =>
    ["INPUT", "TEXTAREA", "SELECT"].includes(
      document.activeElement?.tagName || "",
    );
  const keyDown = (event: KeyboardEvent) => {
    if (paused || typing()) return;
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
        event.code,
      )
    )
      event.preventDefault();
    pressed.add(event.code);
    if (event.code === "KeyE" && !event.repeat && scene?.nearest)
      onInteract(scene.nearest);
  };
  const keyUp = (event: KeyboardEvent) => pressed.delete(event.code);
  const clearKeys = () => {
    pressed.clear();
    direction = { x: 0, y: 0 };
  };
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", clearKeys);
  class ShipScene extends Phaser.Scene {
    nav!: Navigation;
    player!: Phaser.GameObjects.Sprite;
    label!: Phaser.GameObjects.Text;
    path: Point[] = [];
    markers: Phaser.GameObjects.Container[] = [];
    room = "";
    clock = 0;
    nearest: string | null = null;
    constructor() {
      super("ship");
      scene = this;
    }
    preload() {
      this.load.image("ship", "/assets/skeld.png");
      this.load.json("nav", "/assets/navigation.json");
      for (const color of ["cyan", "red", "yellow", "lime"])
        this.load.spritesheet(color, `/assets/crew-${color}-walk.png`, {
          frameWidth: 96,
          frameHeight: 112,
        });
    }
    create() {
      this.nav = new Navigation(this.cache.json.get("nav"));
      this.add.image(0, 0, "ship").setOrigin(0);
      for (const color of ["cyan", "red", "yellow", "lime"])
        this.anims.create({
          key: `walk-${color}`,
          frames: this.anims.generateFrameNumbers(color, { start: 1, end: 12 }),
          frameRate: 24,
          repeat: -1,
        });
      const spawn = this.nav.point(this.nav.nearest({ x: 3315, y: 1040 }));
      this.player = this.add
        .sprite(spawn.x, spawn.y, "cyan", 0)
        .setOrigin(0.5, 0.965)
        .setDepth(10);
      this.label = this.add
        .text(spawn.x, spawn.y - 125, "You", {
          fontFamily: "Arial",
          fontSize: "25px",
          color: "#ffffff",
          stroke: "#111421",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(12);
      this.cameras.main.setBounds(0, 0, 5792, 3168);
      this.cameras.main.setZoom(this.scale.width > 1000 ? 0.7 : 0.55);
      this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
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
      this.renderTasks();
      onReady();
    }
    renderTasks() {
      if (!this.player) return;
      this.markers.forEach((m) => m.destroy());
      this.markers = [];
      const unique = new Set<string>();
      for (const task of tasks.filter((t) => t.status !== "done")) {
        if (unique.has(task.room)) continue;
        unique.add(task.room);
        const room = shipRooms.find((r) => r.name === task.room);
        if (!room) continue;
        const nearest = this.nav.point(this.nav.nearest(room));
        const ring = this.add
          .circle(0, 0, 33, 0x0c1018, 0.65)
          .setStrokeStyle(3, 0xffe866);
        const mark = this.add
          .text(0, -4, "!", {
            fontFamily: "Arial Black",
            fontSize: "48px",
            color: "#ffe866",
            stroke: "#111111",
            strokeThickness: 4,
          })
          .setOrigin(0.5);
        const marker = this.add
          .container(nearest.x, nearest.y, [ring, mark])
          .setDepth(9);
        marker.setData("task", task.id);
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
      let dx = 0,
        dy = 0;
      this.nearest = null;
      if (!paused && !typing()) {
        dx =
          Number(pressed.has("KeyD") || pressed.has("ArrowRight")) -
          Number(pressed.has("KeyA") || pressed.has("ArrowLeft")) +
          direction.x;
        dy =
          Number(pressed.has("KeyS") || pressed.has("ArrowDown")) -
          Number(pressed.has("KeyW") || pressed.has("ArrowUp")) +
          direction.y;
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
          (340 * Math.min(delta, 100)) / 1000,
          this.path.length ? length : Infinity,
        );
        const before = { x: this.player.x, y: this.player.y };
        const next = this.nav.move(
          before,
          (dx / length) * distance,
          (dy / length) * distance,
        );
        this.player.setPosition(next.x, next.y);
        if (Math.abs(dx) > 0.1) this.player.setFlipX(dx < 0);
        if (Math.hypot(next.x - before.x, next.y - before.y) > 0.1) {
          this.player.play("walk-cyan", true);
          if (audio && this.clock - lastStep > 260) {
            lastStep = this.clock;
            const sound = steps[stepIndex++ % steps.length];
            sound.currentTime = 0;
            void sound.play().catch(() => {});
          }
        } else {
          this.player.stop();
          this.player.setFrame(0);
        }
      } else {
        this.player.stop();
        this.player.setFrame(0);
      }
      this.label.setPosition(this.player.x, this.player.y - 125);
      const room =
        shipRooms.find(
          (r) =>
            this.player.x >= r.box[0] &&
            this.player.y >= r.box[1] &&
            this.player.x < r.box[0] + r.box[2] &&
            this.player.y < r.box[1] + r.box[3],
        )?.name || "Hallway";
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
        if (close) this.nearest = marker.getData("task");
      }
    }
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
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
      game.destroy(true);
    },
    setTasks(value) {
      tasks = value;
      scene?.renderTasks();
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
    locate(room) {
      const target = shipRooms.find((r) => r.name === room);
      if (target && scene?.nav)
        scene.path = scene.nav.path(scene.player, target);
    },
    setZoom(zoom) {
      scene?.cameras.main.setZoom(zoom);
    },
    setAudio(value) {
      audio = value;
    },
  };
}
