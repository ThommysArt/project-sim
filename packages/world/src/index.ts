import { walkingSheet } from "./crew";
import Phaser from "phaser";
import { roomName } from "@aspen/core";
import { Navigation, type Point } from "./navigation";
import { shipRooms } from "./rooms";
export { shipRooms };
export interface WorldTask {
  id: string;
  room: string;
  name: string;
  status: string;
  decision?: boolean;
}
export interface WorldHandle {
  destroy: () => void;
  setTasks: (tasks: WorldTask[]) => void;
  setPaused: (value: boolean) => void;
  setDirection: (x: number, y: number) => void;
  setControllerDirection: (x: number, y: number) => void;
  interact: () => boolean;
  setStationHint: (hint: string) => void;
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
  let controllerDirection = { x: 0, y: 0 };
  let stationHint = "E";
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
    room = "";
    clock = 0;
    nearest: string | null = null;
    constructor() {
      super("ship");
      scene = this;
    }
    preload() {
      this.load.image("ship", "/assets/station.webp");
      this.load.json("nav", "/assets/navigation.json");
      this.load.spritesheet("unit", walkingSheet(), {
        frameWidth: 192,
        frameHeight: 256,
      });
    }
    create() {
      this.nav = new Navigation(this.cache.json.get("nav"));
      this.add.image(0, 0, "ship").setOrigin(0).setScale(3);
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
      const spawn = this.nav.point(this.nav.nearest({ x: 675, y: 540 }));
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
    updateStationHint() {
      if (!this.stationText) return;
      this.stationText.setText(`${stationHint}  ·  Use station`);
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
        if (unique.has(roomName(task.room))) continue;
        unique.add(roomName(task.room));
        const room = shipRooms.find((r) => r.name === roomName(task.room));
        if (!room) continue;
        const nearest = this.nav.point(this.nav.nearest(room));
        const ring = this.add
          .circle(0, 0, 32, task.decision ? 0xffcb54 : 0x78deff)
          .setStrokeStyle(5, 0xfff9e3);
        const mark = this.add
          .text(0, -2, task.decision ? "!" : "i", {
            fontFamily: "Outfit, sans-serif",
            fontSize: "47px",
            fontStyle: "bold",
            color: "#11394b",
          })
          .setOrigin(0.5);
        const marker = this.add
          .container(nearest.x, nearest.y, [ring, mark])
          .setDepth(9);
        marker.setData("task", task.id);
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
      let walking = false;
      let dx = 0,
        dy = 0;
      let speed = 1;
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
          (340 * speed * Math.min(delta, 100)) / 1000,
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
          if (audio && this.clock - lastStep > 260) {
            lastStep = this.clock;
            const sound = steps[stepIndex++ % steps.length];
            sound.currentTime = 0;
            void sound.play().catch(() => {});
          }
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
        marker.setVisible(!close);
        if (close) this.nearest = marker.getData("task");
      }
      this.label.setVisible(Boolean(this.nearest));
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
  };
}
