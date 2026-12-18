import * as T from "three";
import { type Point } from "./navigation";
import { figure, face, type Mood } from "./figure";
import { Kit } from "./bricks";
import { officeProps } from "./effects";
import { buildOffice } from "./interior";
import {
  team,
  manager,
  zoneAt,
  zones,
  stationZone,
  conversationSpot,
  lead,
  type Person,
  type Zone,
} from "./office";
import { crises, type Office } from "./crises";
import type { stationTasks, Layout } from "./stations";

type Task = Pick<
  ReturnType<typeof stationTasks>[number],
  "id" | "room" | "name" | "status"
> & {
  decision?: boolean;
  ready?: boolean;
  stationLabel?: string;
  changed?: boolean;
  approval?: boolean;
  badge?: string;
  empty?: boolean;
  resources?: ReturnType<typeof stationTasks>[number]["resources"];
};
export type WorldHandle = ReturnType<typeof createShip>;
export function createShip(
  parent: HTMLElement,
  onRoom: (room: string) => void,
  onInteract: (id: string) => void,
  onReady: () => void,
  onTalk: (person: Person) => void = () => {},
  layout?: Layout,
  translate: (s: string) => string = (s) => s,
  positionKey?: string,
) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.3, 80);
  scene.background = new T.Color(0x99cc71);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  const canvas = renderer.domElement;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!info &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  let fence: WebGLSync | null = null;
  parent.append(canvas);
  const sunlight = new T.DirectionalLight(0xffefda, 2.1);
  sunlight.position.set(6, 23, 17);
  sunlight.target.position.set(18, 0, 10);
  Object.assign(sunlight.shadow.camera, {
    left: -22,
    right: 22,
    bottom: -17,
    top: 17,
    near: 0.1,
    far: 60,
  });
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.normalBias = 0.027;
  // Use the GPU's bilinear depth comparison without screen-space jitter as the camera pans.
  sunlight.shadow.radius = 0;
  sunlight.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = software ? T.BasicShadowMap : T.PCFShadowMap;
  const ambient = new T.HemisphereLight(0xfffaff, 0xffdbbb, 1.98);
  scene.add(sunlight, sunlight.target, ambient);
  let overnight: { start: number; duration: number } | null = null;
  function daylight(phase: number) {
    const night =
      T.MathUtils.smoothstep(phase, 0.2, 0.46) -
      T.MathUtils.smoothstep(phase, 0.55, 0.88);
    const sunX =
      phase < 0.5
        ? 6 + 34 * Math.min(1, phase / 0.43)
        : -4 + 10 * (phase - 0.5) * 2;
    sunlight.position.set(sunX, 23 - 19 * night, 17);
    sunlight.color
      .setHex(0xffefda)
      .lerp(new T.Color(0xff7638), Math.sin(Math.PI * night));
    sunlight.intensity = 2.1 * (1 - night);
    ambient.intensity = 1.98 - 1.45 * night;
    ambient.color.setHex(0xfffaff).lerp(new T.Color(0x779bff), night);
    renderer.shadowMap.needsUpdate = true;
  }
  const { kits, nav, plan, lights } = buildOffice(scene, layout);
  const locateZone = plan?.zone ?? zoneAt;
  const place = (p: Person) => plan?.seat(p) ?? p;
  const actors = new Kit();
  scene.add(actors.group);
  const prints = new Map<string, T.Texture>();
  for (const mood of ["calm", "happy", "alert"] as const)
    for (const glasses of [false, true])
      prints.set(mood + glasses, face(mood, glasses));
  const player = figure(actors);
  const people = [...team, manager].map((original) => {
    const n = place(original);
    const f = figure(actors, n);
    f.base.position.set(n.x, 0, n.z);
    const marker = document.createElement("button");
    marker.className = "npc-hit";
    marker.setAttribute(
      "aria-label",
      translate("Talk to") +
        " " +
        n.name +
        " · " +
        (layout?.[n.zone]?.label ?? translate(zones[n.zone][0])),
    );
    marker.addEventListener("click", () => onTalk(original));
    parent.append(marker);
    let commute: T.CatmullRomCurve3 | undefined;
    function routeHome() {
      if (!commute) {
        const exit = {
          x: 18 + (n.x - 18) * 0.075,
          y: (plan?.bottom ?? 19.5) - 0.45,
        };
        const path = nav.path({ x: n.x, y: n.z }, exit);
        commute = new T.CatmullRomCurve3([
          new T.Vector3(n.x, 0, n.z),
          ...path
            .filter((_, i) => i % 5 === 0)
            .map((p) => new T.Vector3(p.x, 0, p.y)),
          new T.Vector3(exit.x, 0, 19.5),
          new T.Vector3(exit.x, 0, 22),
        ]);
      }
      return commute;
    }
    return { original, n, f, marker, routeHome };
  });
  const props = officeProps(scene);
  const tasksByZone = new Map<Zone, Task[]>();
  const keys = new Set<string>(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0),
    ray = new T.Raycaster();
  let inspection: Zone | undefined;
  let decisionDesk: Zone | undefined;
  // The same prototype moves from assembly to corrective work and back to testing.
  const prototype = new T.Group();
  scene.add(prototype);
  function part(
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color }),
    );
    mesh.position.set(x, y, z);
    prototype.add(mesh);
    return mesh;
  }
  const bench = part(1.65, 0.82, 0.92, 0x235578, 0, 0.41, 0);
  part(1.03, 0.12, 0.58, 0x1b996f, 0, 0.89, 0);
  part(0.35, 0.17, 0.35, 0x202838, 0, 1.03, 0);
  for (const x of [-0.38, 0.38]) part(0.12, 0.1, 0.38, 0xffcb45, x, 1, 0);
  prototype.visible = false;
  let position = { x: 18, y: 10.4 },
    route: Point[] = [],
    speed = 1.5,
    paused = false,
    audio = true;
  let pad = { x: 0, y: 0 },
    touch = { x: 0, y: 0 };
  let width = 1,
    height = 1,
    zoom = 1,
    room = "",
    focus: Person | null = null,
    office: Office | undefined;
  let time = 0,
    stride = 0,
    last = 0,
    lastDraw = 0,
    frame = 0,
    dirty = true;
  const steps = [1, 2, 3].map(
    (i) => new Audio("/assets/audio/step" + i + ".wav"),
  );
  let foot = 0;
  if (positionKey) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(positionKey) ?? "null");
      if (saved && nav.open(saved.x, saved.y) && Number.isFinite(saved.zoom)) {
        position = { x: saved.x, y: saved.y };
        zoom = T.MathUtils.clamp(saved.zoom, 1, 2.5);
      }
    } catch {
      /* Use the control desk for missing or obsolete coordinates. */
    }
  }
  function rememberPosition() {
    if (positionKey)
      sessionStorage.setItem(
        positionKey,
        JSON.stringify({ ...position, zoom }),
      );
  }
  window.addEventListener("pagehide", rememberPosition);

  function pointCamera(spot: ReturnType<typeof conversationSpot> | null) {
    const aspect = width / height;
    camera.aspect = aspect;
    if (inspection && !overnight) {
      const n = place(lead(inspection));
      camera.position.set(n.x, 8, n.z + 9);
      camera.lookAt(n.x, 1, n.z);
      camera.fov = 39;
    } else if (focus && spot) {
      const x = (spot.x + spot.managerX) / 2,
        z = (spot.z + spot.managerZ) / 2;
      const distance = aspect < 1 ? 5.4 : 7.55;
      camera.position.set(x + 0.85, focus.seated ? 3.6 : 2.86, z + distance);
      camera.lookAt(x, aspect < 1 ? 0.41 : 0.87, z);
      camera.fov = aspect < 1 ? 56 : 33;
    } else {
      const dist = overnight ? 36 : (plan && plan.top > 0 ? 30 : 36.1) / zoom;
      const pan = Math.max(
        0,
        Math.min(1, (1.76 - aspect) * 1.44 + (zoom - 1) * 2.1),
      );
      // Keep a pending desk inside the space between the menu and project board.
      const normalX = 18 + (position.x - 18) * pan;
      const desk =
        decisionDesk && zoom === 1 ? place(lead(decisionDesk)) : undefined;
      const scale = (dist * Math.tan((17 * Math.PI) / 180) * 2) / height;
      const available =
        width / 2 -
        Math.min(width * 0.4, Math.max(250, Math.min(width * 0.2, 320)) + 65);
      const x = overnight
          ? 18
          : desk
            ? T.MathUtils.clamp(
                normalX,
                desk.x - available * scale,
                desk.x + available * scale,
              )
            : normalX,
        z = plan
          ? (plan.top + plan.bottom) / 2 +
            1 +
            (position.y - 10.4) * Math.min(1, zoom - 1)
          : overnight
            ? 10
            : 10 + (position.y - 10.4) * Math.min(1, zoom - 1);
      camera.position.set(x, dist * 0.735, z + dist * 0.678);
      camera.lookAt(x, 0, z);
      camera.fov = 34;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function resize() {
    width = Math.max(1, parent.clientWidth);
    height = Math.max(1, parent.clientHeight);
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.55, (software ? 1024 : 1920) / width),
    );
    renderer.setSize(width, height);
    dirty = true;
  }
  function setFocus(person: Person | null) {
    if (plan && person)
      person = people.find((p) => p.original === person)?.n ?? person;
    if (focus === person) return;
    focus = person;
    route = [];
    dirty = true;
    for (let i = 1; i < kits.length; i++)
      kits[i].group.visible =
        !focus ||
        i <=
          1 +
            (plan
              ? (plan.byId.get(focus.zone) ?? plan.rooms[0]).row
              : zones[focus.zone][2] / 6.5);
    renderer.shadowMap.needsUpdate = true;
  }
  function locate(name: string) {
    const id = stationZone(name);
    if (!id) return;
    const [, x, z, w] = zones[id];
    const module = plan?.byId.get(id);
    zoom = 1.48;
    route = nav.path(
      position,
      id === "lobby"
        ? { x: 18, y: 10.4 }
        : module
          ? { x: module.center, y: module.top + 5.25 }
          : { x: x + w / 2, y: z + 5.43 },
    );
  }
  function interact() {
    if (paused || focus) return false;
    const id = locateZone(position.x, position.y);
    const nearby = people.find(
      ({ n, f }) =>
        f.base.visible &&
        Math.hypot(
          f.base.position.x - position.x,
          f.base.position.z - position.y,
        ) < 1.52,
    );
    const task = (tasksByZone.get(id) ?? [])
      .filter((t) => t.status !== "done")
      .sort(
        (a, b) =>
          Number(!!b.decision) - Number(!!a.decision) ||
          Number(!!b.ready) - Number(!!a.ready),
      )[0];
    if (task?.decision) onInteract(task.id);
    else if (nearby) onTalk(nearby.original);
    else if (office?.active.some((c) => crises[c.id].zone === id))
      onTalk(lead(id));
    else if (task) onInteract(task.id);
    else return false;
    return true;
  }
  const down = (e: KeyboardEvent) => {
    if (paused || focus || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === "KeyE" && !e.repeat) interact();
    if (
      [
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "ArrowUp",
        "ArrowLeft",
        "ArrowRight",
        "ArrowDown",
      ].includes(e.code)
    ) {
      keys.add(e.code);
      e.preventDefault();
    }
  };
  const up = (e: KeyboardEvent) => keys.delete(e.code);
  function stop() {
    keys.clear();
    pad = touch = { x: 0, y: 0 };
  }
  const click = (e: MouseEvent) => {
    if (paused || focus) return;
    ray.setFromCamera(
      new T.Vector2((e.offsetX / width) * 2 - 1, 1 - (e.offsetY / height) * 2),
      camera,
    );
    const hit = ray.ray.intersectPlane(floor, new T.Vector3());
    if (hit) route = nav.path(position, { x: hit.x, y: hit.z });
  };
  function wheel(e: WheelEvent) {
    if (paused || focus) return;
    e.preventDefault();
    zoom = Math.max(1, Math.min(2.5, zoom - e.deltaY * 0.001));
    dirty = true;
  }
  function move(dt: number) {
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
    const dx =
      pad.x + touch.x + held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
    const dz =
      pad.y + touch.y + held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp");
    let distance = dt * 3.48 * speed;
    const start = position;
    if (Math.hypot(dx, dz) > 0.12) {
      route = [];
      distance /= Math.max(1, Math.hypot(dx, dz));
      position = nav.move(position, dx * distance, dz * distance);
    } else
      while (route.length && distance > 0) {
        const p = route[0],
          x = p.x - position.x,
          y = p.y - position.y,
          len = Math.hypot(x, y);
        if (distance >= len) {
          position = p;
          route.shift();
          distance -= len;
        } else {
          position = {
            x: position.x + (x * distance) / len,
            y: position.y + (y * distance) / len,
          };
          break;
        }
      }
    const length = Math.hypot(position.x - start.x, position.y - start.y);
    if (length) {
      dirty = true;
      if (
        audio &&
        Math.floor(stride / Math.PI) !==
          Math.floor((stride + length * 3) / Math.PI)
      ) {
        const step = steps[foot++ % steps.length];
        step.volume = 0.085;
        void step.play().catch(() => {});
      }
      stride += length * 3;
      player.base.rotation.y = Math.atan2(
        position.x - start.x,
        position.y - start.y,
      );
    } else stride = 0;
    const zone = locateZone(position.x, position.y);
    const next = layout
      ? (layout[zone]?.label ?? "Common area")
      : zones[zone][0];
    if (next !== room) {
      room = next;
      onRoom(room);
    }
  }
  function render(now: number) {
    frame = requestAnimationFrame(render);
    if (!dirty && ((!overnight && paused) || now - last < 1000 / 45)) return;
    const dt = paused ? 0 : Math.min(0.2, (now - last) / 1000);
    last = now;
    time += dt;
    if (!focus && !paused) move(dt);
    if (!overnight && software && !dirty && !stride && now - lastDraw < 1200)
      return;
    // Do not queue more work while the previous frame is still drawing.
    // In particular, keep the HUD responsive on software WebGL implementations.
    if (fence) {
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(fence);
      fence = null;
    }
    dirty = false;
    lastDraw = now;
    const spot =
      focus && (plan?.conversation(focus) ?? conversationSpot(focus));
    const phase = overnight
      ? T.MathUtils.clamp((now - overnight.start) / overnight.duration, 0, 1)
      : 0;
    if (overnight) daylight(phase);
    pointCamera(spot);
    const angry = new Set(office?.active.map((c) => crises[c.id].zone));
    const solved = new Set(
      Object.keys(office?.responses ?? {}).map((id) => crises[+id].zone),
    );
    for (const [zone, tasks] of tasksByZone)
      if (tasks.some((t) => t.decision)) angry.add(zone);
    if (props.update(office, focus?.zone, time))
      renderer.shadowMap.needsUpdate = true;
    function animate(
      f: ReturnType<typeof figure>,
      mood: Mood,
      t: number,
      walk = 0,
      standing = false,
    ) {
      f.pose(t, walk, mood, standing);
      f.print.material.map = prints.get(mood + f.glasses)!;
    }
    player.base.scale.setScalar(overnight ? 0 : 1);
    player.base.position.set(position.x, 0, position.y);
    if (spot) {
      player.base.position.set(spot.managerX, 0, spot.managerZ);
      player.base.rotation.y = -0.67;
    }
    animate(
      player,
      focus && angry.has(focus.zone) ? "alert" : "calm",
      time,
      stride,
    );
    const projected = new T.Vector3();
    people.forEach(({ original, n, f, marker, routeHome }, i) => {
      const speaking = focus === n;
      const show =
        (speaking ||
          (lead(n.zone) === original &&
            (!plan || plan.byId.has(n.zone)) &&
            (tasksByZone.has(n.zone) || angry.has(n.zone)))) &&
        (!focus || n.zone === focus.zone) &&
        (!spot ||
          speaking ||
          (Math.hypot(n.x - spot.x, n.z - spot.z) > 1.25 &&
            Math.hypot(n.x - spot.managerX, n.z - spot.managerZ) > 1.25)) &&
        (original !== manager || office?.upgrades.includes("hire")) &&
        !(n.name === "Kai" && office?.responses[5]?.choice === 2 && !focus);
      f.base.visible = !!show;
      f.base.scale.setScalar(show ? 1 : 0);
      marker.hidden = !show || !!focus;
      if (!show) {
        delete marker.dataset.alert;
        return;
      }
      if (overnight) {
        marker.hidden = true;
        const path = routeHome();
        const delay = (i % 7) * 0.012;
        const progress = T.MathUtils.clamp(
          (Math.min(phase, 1 - phase) - delay) / 0.37,
          0,
          1,
        );
        path.getPointAt(progress, f.base.position);
        const direction = path.getTangentAt(progress);
        f.base.scale.setScalar(1 - T.MathUtils.smoothstep(progress, 0.96, 1));
        f.base.rotation.y = progress
          ? Math.atan2(direction.x, direction.z) + (phase > 0.5 ? Math.PI : 0)
          : n.angle;
        animate(f, "calm", time, progress * 36, progress > 0);
        return;
      }
      const staffed = tasksByZone.get(n.zone) ?? [];
      const affected = staffed.find((t) => t.badge);
      const absent =
        !speaking &&
        affected?.empty &&
        !staffed.some((t) => !t.empty && t.status === "active");
      marker.dataset.occupancy = absent ? "empty" : "present";
      if (absent) {
        f.base.visible = false;
        f.base.scale.setScalar(0);
      }
      const done =
        staffed.length > 0 && staffed.every((t) => t.status === "done");
      const mood: Mood = angry.has(n.zone)
        ? "alert"
        : solved.has(n.zone) || office?.talked.includes(n.name) || done
          ? "happy"
          : "calm";
      f.base.rotation.y =
        speaking && (!n.seated || spot?.atDesk) ? 0.4 : n.angle;
      const operational = staffed.some((t) => t.stationLabel);
      const roaming = !operational && (n.name === "Eli" || n.name === "Pete");
      const walk =
        roaming && !focus && mood === "calm" ? Math.sin(time * 1.16 + i) : 0;
      if (speaking && spot) f.base.position.set(spot.x, 0, spot.z);
      else f.base.position.set(n.x, 0, n.z + walk * 0.88);
      if (walk)
        f.base.rotation.y = Math.cos(time * 1.16 + i) > 0 ? -0.3 : Math.PI;
      animate(
        f,
        mood,
        operational
          ? staffed.some((t) => t.stationLabel === "Working")
            ? time * 0.45
            : 0
          : time + i * 1.8,
        walk * 3.8,
        speaking && spot?.atDesk,
      );
      if (!focus) {
        projected.set(n.x, 1, f.base.position.z).project(camera);
        const size = Math.round(
          (height * 1.63) /
            (camera.position.distanceTo(f.base.position) *
              Math.tan((camera.fov * Math.PI) / 360) *
              2),
        );
        marker.style.width = Math.max(26, size * 0.83) + "px";
        marker.style.height = size * 1.24 + "px";
        marker.style.transform =
          "translate(-50%,-50%) translate(" +
          Math.round(((1 + projected.x) * width) / 2) +
          "px," +
          Math.round(((1 - projected.y) * height) / 2) +
          "px)";
        marker.dataset.mood = mood;
        marker.dataset.name = n.name;
        const station =
          staffed.find((t) => t.status === "active") ??
          staffed.find((t) => t.stationLabel === "Ready") ??
          staffed.find((t) => t.status !== "done");
        marker.toggleAttribute(
          "data-changed",
          staffed.some((t) => t.changed),
        );
        const badge = staffed.some((t) => t.approval)
          ? "⚑ Approval required"
          : station?.id === "C-fit"
            ? "⚒ Prototype rework"
            : station?.id === "C-wait" && station.status === "active"
              ? "◷ Order outstanding"
              : station?.stationLabel;
        if (affected?.badge) marker.dataset.work = translate(affected.badge);
        else if (badge) marker.dataset.work = translate(badge);
        else delete marker.dataset.work;
        const problem = office?.active.find(
          (c) => crises[c.id].zone === n.zone,
        );
        const label =
          lead(n.zone) !== original
            ? ""
            : staffed.some((t) => t.decision)
              ? "Decision required"
              : problem
                ? crises[problem.id].warning
                : "";
        marker.dataset.severity = staffed.some((t) => t.decision)
          ? "major"
          : "minor";
        if (label) marker.dataset.alert = translate(label);
        else delete marker.dataset.alert;
      }
    });
    actors.update();
    for (const mesh of actors.batches.values()) mesh.castShadow = false;
    renderer.render(scene, camera);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(parent);
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", stop);
  canvas.addEventListener("click", click);
  canvas.addEventListener("wheel", wheel, { passive: false });
  function restore() {
    fence = null;
    dirty = true;
    renderer.shadowMap.needsUpdate = true;
  }
  canvas.addEventListener("webglcontextrestored", restore);
  resize();
  render(performance.now());
  onReady();
  return {
    setOvernight(duration: number) {
      overnight = duration ? { start: performance.now(), duration } : null;
      if (!duration) daylight(0);
      dirty = true;
    },
    inspect(zone?: Zone) {
      if (inspection === zone) return;
      inspection = zone;
      dirty = true;
    },
    setTasks(value: Task[]) {
      const decision = value.find((t) => t.decision && t.stationLabel);
      decisionDesk = decision && stationZone(decision.room);
      const unit = value.find(
        (t) =>
          t.id === "F" &&
          t.stationLabel &&
          value.some((job) => job.id === "C-receive"),
      );
      const fit = value.find((t) => t.id === "C-fit");
      const correcting = fit && fit.status !== "done";
      const engineer = place(lead("it"));
      prototype.visible =
        !!unit &&
        unit.status !== "waiting" &&
        !value.some((t) => t.id === "I" && t.status === "done");
      prototype.position.set(
        engineer.x + (correcting ? -1.5 : 1.5),
        0,
        engineer.z + 0.5,
      );
      bench.material.color.setHex(correcting ? 0xc94821 : 0x235578);

      tasksByZone.clear();
      for (const task of value) {
        const zone = stationZone(task.room);
        if (!zone) continue;
        const tasks = tasksByZone.get(zone) ?? [];
        tasks.push(task);
        tasksByZone.set(zone, tasks);
      }
      for (const { n, marker } of people) {
        const tasks = tasksByZone.get(n.zone) ?? [];
        const seats = new Map(
          tasks.flatMap((t) =>
            (t.resources ?? []).map((r) => [r.id, r] as const),
          ),
        );
        const details = [...seats.values()].map(
          (r) => translate(r.id) + " " + r.remaining + "/" + r.capacity,
        );
        const badge = tasks.find((t) => t.badge)?.badge;
        const remaining = [...seats.values()].reduce(
          (sum, r) => sum + r.remaining,
          0,
        );
        const total = [...seats.values()].reduce(
          (sum, r) => sum + r.capacity,
          0,
        );
        marker.dataset.capacity = remaining + "/" + total;
        const empty =
          tasks.some((t) => t.empty) &&
          !tasks.some((t) => !t.empty && t.status === "active");
        lights.get(n.zone)?.forEach((lamp, index) => {
          const dim = empty || index >= remaining;
          lamp.color.setHex(dim ? 0x595c65 : 0x42d8d1);
          lamp.emissive.setHex(dim ? 0 : 0x127c74);
        });
        marker.title = [
          translate(n.name),
          ...details,
          ...(badge ? [translate(badge)] : []),
        ].join(" · ");
        marker.setAttribute("aria-description", marker.title);
      }
      dirty = true;
    },
    setOffice(value: Office) {
      if (
        !office ||
        office.active.length !== value.active.length ||
        office.upgrades.length !== value.upgrades.length ||
        office.talked.length !== value.talked.length
      )
        dirty = true;
      office = value;
    },
    setPaused(v: boolean) {
      paused = v;
      stop();
      dirty = true;
    },
    setAudio(v: boolean) {
      audio = v;
    },
    setSpeed(v: number) {
      speed = v;
    },
    setDirection(x: number, y: number) {
      touch = { x, y };
    },
    setControllerDirection(x: number, y: number) {
      pad = { x, y };
    },
    overview() {
      zoom = 1;
      route = [];
      dirty = true;
    },
    locate,
    interact,
    setFocus,
    destroy() {
      rememberPosition();
      window.removeEventListener("pagehide", rememberPosition);
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", stop);
      canvas.removeEventListener("webglcontextrestored", restore);
      prototype.children.forEach((child) => {
        if (child instanceof T.Mesh) {
          child.geometry.dispose();
          child.material.dispose();
        }
      });
      props.dispose();
      for (const kit of [...kits, actors]) kit.dispose();
      scene.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.map?.dispose();
          m.material.dispose();
        }
      });
      for (const map of prints.values()) map.dispose();
      if (fence) gl.deleteSync(fence);
      sunlight.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      for (const { marker } of people) marker.remove();
    },
  };
}
