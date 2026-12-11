import Phaser from "phaser";
import { roomName } from "@aspen/core";
import { Navigation, type Point } from "./navigation";

export const shipRooms = [
  {
    name: "Commons",
    x: 675,
    y: 540,
    box: [225, 165, 900, 540],
  },
  {
    name: "Planning",
    x: 1785,
    y: 540,
    box: [1335, 165, 900, 540],
  },
  {
    name: "Stores",
    x: 2835,
    y: 540,
    box: [2385, 165, 900, 540],
  },
  {
    name: "Power",
    x: 3930,
    y: 540,
    box: [3480, 165, 900, 540],
  },
  {
    name: "Clinic",
    x: 675,
    y: 1230,
    box: [225, 915, 900, 540],
  },
  {
    name: "Observatory",
    x: 1785,
    y: 1230,
    box: [1335, 915, 900, 540],
  },
  {
    name: "Energy Lab",
    x: 2835,
    y: 1230,
    box: [2385, 915, 900, 540],
  },
  {
    name: "Fabrication",
    x: 3930,
    y: 1230,
    box: [3480, 915, 900, 540],
  },
  {
    name: "Assembly",
    x: 675,
    y: 1950,
    box: [225, 1620, 900, 540],
  },
  {
    name: "Materials",
    x: 1785,
    y: 1950,
    box: [1335, 1620, 900, 540],
  },
  {
    name: "Garden",
    x: 2835,
    y: 1950,
    box: [2385, 1620, 900, 540],
  },
  {
    name: "Mission Control",
    x: 3930,
    y: 1950,
    box: [3480, 1620, 900, 540],
  },
  {
    name: "Protection Lab",
    x: 675,
    y: 2700,
    box: [225, 2340, 900, 540],
  },
  {
    name: "Signals",
    x: 1785,
    y: 2700,
    box: [1335, 2340, 900, 540],
  },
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
    legs: Phaser.GameObjects.Image[] = [];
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
      this.load.image("ship", "/assets/aster-works.png");
      this.load.json("nav", "/assets/navigation.json");
      for (const color of ["cyan", "red", "yellow", "lime"])
        this.load.image(color, `/assets/robot-${color}.png`);
    }
    create() {
      this.nav = new Navigation(this.cache.json.get("nav"));
      this.add.image(0, 0, "ship").setOrigin(0).setScale(3);
      for (const room of shipRooms) {
        this.add
          .text(room.x, room.y + 90, room.name.toUpperCase(), {
            fontFamily: "Arial",
            fontSize: "22px",
            color: "#32454a",
            backgroundColor: "#e1d3b8",
            padding: { x: 10, y: 5 },
          })
          .setOrigin(0.5)
          .setAlpha(0.8);
      }
      const spawn = this.nav.point(this.nav.nearest({ x: 675, y: 540 }));
      this.player = this.add
        .sprite(spawn.x, spawn.y, "cyan", 0)
        .setDisplaySize(88, 160)
        .setOrigin(0.5, 0.98)
        .setDepth(10);
      // Split the generated robot at the apron hem to articulate its legs.
      const source = this.textures
        .get("cyan")
        .getSourceImage() as HTMLImageElement;
      const seam = 232;
      this.player.setCrop(0, 0, source.width, seam);
      for (let side = 0; side < 2; side++) {
        const half = Math.floor(source.width / 2);
        const texture = this.textures.createCanvas(
          `robot-leg-${side}`,
          half,
          source.height - seam,
        )!;
        texture.context.drawImage(
          source,
          side * half,
          seam,
          half,
          source.height - seam,
          0,
          0,
          half,
          source.height - seam,
        );
        texture.refresh();
        this.legs.push(
          this.add
            .image(spawn.x, spawn.y, `robot-leg-${side}`)
            .setOrigin(0.5, 0)
            .setDisplaySize(44, 44)
            .setDepth(9.5),
        );
      }
      this.label = this.add
        .text(spawn.x, spawn.y - 185, "You", {
          fontFamily: "Arial",
          fontSize: "25px",
          color: "#ffffff",
          stroke: "#111421",
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(12);
      this.cameras.main.setBounds(0, 0, 4608, 3072);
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
        const room = shipRooms.find((r) => r.name === roomName(task.room));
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
      let walking = false;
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
          walking = true;
          this.player.setAngle(Math.sin(this.clock / 85) * 1.5);
          this.player.setDisplaySize(88, 160 + Math.sin(this.clock / 42) * 3);
          if (audio && this.clock - lastStep > 260) {
            lastStep = this.clock;
            const sound = steps[stepIndex++ % steps.length];
            sound.currentTime = 0;
            void sound.play().catch(() => {});
          }
        } else {
          this.player.setAngle(0).setDisplaySize(88, 160);
        }
      } else {
        this.player.setAngle(0).setDisplaySize(88, 160);
      }
      const stride = walking ? Math.sin(this.clock / 85) : 0;
      this.legs.forEach((leg, side) => {
        const sign = side === 0 ? -1 : 1;
        const facing = this.player.flipX ? -1 : 1;
        leg
          .setPosition(
            this.player.x + sign * facing * 22,
            this.player.y - 41 - Math.max(0, stride * sign) * 8,
          )
          .setFlipX(this.player.flipX)
          .setAngle(stride * sign * facing * 12);
      });
      this.label.setPosition(this.player.x, this.player.y - 185);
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
  };
}
