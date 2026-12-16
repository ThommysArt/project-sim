import * as T from "three";
import { Kit, decal, texture } from "./bricks";
import type { Zone } from "./office";
import type { Office } from "./crises";

export function officeProps(scene: T.Scene) {
  const special: { kit: Kit; zone: Zone; show: (office: Office) => boolean }[] =
    [];
  function prop(zone: Zone, show: (office: Office) => boolean) {
    const kit = new Kit();
    special.push({ kit, zone, show });
    scene.add(kit.group);
    return kit;
  }
  const incident =
    (...ids: number[]) =>
    (s: Office) =>
      s.active.some((c) => ids.includes(c.id));
  const mess = prop("copy", incident(3));
  for (let i = 0; i < 19; i++)
    mess.box(
      mess.group,
      0xfffefa,
      24.71 + Math.sin(i * 2.7) * 1.25,
      0.126 + i * 0.011,
      16.01 + Math.cos(i) * 0.884,
      0.573,
      0.097,
      0.758,
    ).rotation.y = i;
  const server = prop("it", incident(0, 8));
  for (const x of [4, 5])
    server.part(
      "drum",
      server.group,
      0xfa3724,
      x,
      2.541,
      7.387,
      0.285,
      0.32,
      0.285,
    );
  const smokeMap = texture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, "#ddd8d3df");
    g.addColorStop(0.55, "#8a8583ab");
    g.addColorStop(1, "#35313100");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const smoke = Array.from({ length: 10 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: smokeMap, depthWrite: false }),
    );
    server.group.add(sprite);
    return sprite;
  });
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: smokeMap,
      color: 0xff4a10,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flash.position.set(4.91, 1.79, 8.05);
  server.group.add(flash);

  const coffee = prop("cafe", (s) => s.upgrades.includes("coffee"));
  coffee.box(
    coffee.group,
    0x35312d,
    8.122,
    0.965,
    0.861,
    0.896,
    1.93,
    0.836,
    true,
  );
  coffee.box(coffee.group, 0xdedddb, 8.122, 1.43, 1.286, 0.722, 0.496, 0.04);
  const spill = prop("cafe", incident(1));
  for (let i = 0; i < 6; i++)
    spill.part(
      "drum",
      spill.group,
      0x6a3820,
      3.54 + Math.sin(i * 1.72) * 0.43,
      0.081,
      2.04 + Math.cos(i * 1.72) * 0.38,
      0.65,
      0.023,
      0.47,
    );
  for (const x of [7.45, 10.15, 30, 32.7, 8.65]) {
    const upgrade = prop(
      x > 20 ? "hr" : x === 8.65 ? "marketing" : "dev",
      (s) => s.upgrades.includes("desk"),
    );
    const z = x === 8.65 ? 14.64 : 8.14;
    upgrade.box(
      upgrade.group,
      0x214653,
      x,
      2.103,
      z,
      1.322,
      0.601,
      0.121,
      true,
    );
    upgrade.box(
      upgrade.group,
      0x50c6e7,
      x,
      2.103,
      z + 0.071,
      1.15,
      0.502,
      0.029,
    );
  }
  const box = prop("dev", incident(5));
  box.box(box.group, 0xca9157, 9.8, 0.847, 11.353, 0.872, 0.627, 0.61);
  const labels: [Zone, number, string, number, number, number][] = [
    ["dev", 5, "STUFF", 9.8, 0.86, 11.666],
    ["exec", 4, "+3 WEEKS", 15.6, 1.84, 0.222],
    ["vp", 6, "+12 REQUESTS", 31.5, 1.82, 0.222],
    ["client", 7, "V2.0 NOW!", 31.61, 1.87, 13.254],
    ["meeting", 9, "2 WEEKS?!", 25.1, 1.92, 6.771],
    ["legal", 10, "ON HOLD", 3.02, 1.606, 16.388],
  ];
  for (const [zone, id, label, x, y, z] of labels) {
    const kit = prop(zone, incident(id));
    decal(
      kit.group,
      texture(384, 132, (c) => {
        c.fillStyle = id === 5 ? "#d39b61" : "#fff7e6";
        c.fillRect(0, 0, 384, 132);
        c.fillStyle = c.strokeStyle = id === 5 ? "#382319" : "#a1251f";
        c.lineWidth = 7;
        c.strokeRect(7, 7, 370, 118);
        c.font = "bold 62px sans-serif";
        c.textAlign = "center";
        c.fillText(label, 192, 87, 333);
      }),
      x,
      y,
      z,
      id === 5 ? 0.73 : 2,
      id === 5 ? 0.35 : 0.71,
    ).rotation.z = 0.065;
  }
  for (let i = 0; i < 4; i++) {
    const pizzas = prop("hr", (s) =>
      s.active.some((c) => c.id === 11 && c.step <= i),
    );
    pizzas.box(
      pizzas.group,
      0xf7ecce,
      31.28,
      1.02 + i * 0.124,
      8.45,
      0.946,
      0.12,
      0.941,
    );
    pizzas.part(
      "drum",
      pizzas.group,
      0xf49c31,
      31.28,
      1.084 + i * 0.124,
      8.45,
      0.82,
      0.039,
      0.82,
    );
    for (let n = 0; n < 6; n++)
      pizzas.part(
        "drum",
        pizzas.group,
        0xbb351c,
        31.28 + Math.cos(n) * 0.26,
        1.11 + i * 0.124,
        8.45 + Math.sin(n) * 0.26,
        0.125,
        0.02,
        0.125,
      );
  }
  for (let i = 0; i < 3; i++) {
    const report = prop("board", (s) =>
      s.active.some((c) => c.id === 2 && c.step <= i),
    );
    report.box(
      report.group,
      [0x1e6498, 0xb53523, 0x487256][i],
      25.53,
      1.068 + i * 0.19,
      3.707,
      0.875,
      0.19,
      0.72,
      true,
    );
    report.box(
      report.group,
      0xfffcf6,
      25.54,
      1.068 + i * 0.19,
      3.771,
      0.83,
      0.135,
      0.62,
    );
  }
  for (const { kit } of special) {
    kit.update();
    kit.group.visible = false;
  }
  return {
    update(s: Office | undefined, zone: Zone | undefined, time: number) {
      let changed = false;
      for (const entry of special) {
        const visible = !!s && (!zone || entry.zone === zone) && entry.show(s);
        if (visible !== entry.kit.group.visible) changed = true;
        entry.kit.group.visible = visible;
      }
      if (!server.group.visible) return changed;
      flash.scale.setScalar(1 + Math.sin(18 * time) * 0.37);
      smoke.forEach((sprite, i) => {
        const phase = (i / 10 + time * 0.58) % 1;
        sprite.position.set(
          4.85 + Math.sin(phase * 6 + i) * 0.239,
          1.79 + phase * 2.42,
          8.024,
        );
        sprite.scale.setScalar(0.52 + phase * 1.11);
        sprite.material.opacity = 1 - phase;
      });
      return changed;
    },
    dispose() {
      for (const entry of special) entry.kit.dispose();
      for (const sprite of [...smoke, flash]) sprite.material.dispose();
      smokeMap.dispose();
    },
  };
}
