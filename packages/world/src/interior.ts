import * as T from "three";
import { Kit, joint, decal, texture } from "./bricks";
import { team, zones, zoneIds } from "./office";
import { Navigation } from "./navigation";
import type { Layout } from "./stations";
import { floorPlan } from "./floorPlan";

const cream = 0xf5dfbd,
  wood = 0xb36a40,
  oak = 0x84472e,
  ink = 0x292f39,
  white = 0xf9f6ec,
  steel = 0x9ba7ae;
export function buildOffice(scene: T.Scene, layout?: Layout) {
  const kits = Array.from({ length: 5 }, () => new Kit());
  const grid = Array<string>(360 * 195).fill("1");
  let k = kits[0];
  const block = (x: number, z: number, w: number, d: number) => {
    for (
      let i = Math.max(0, Math.floor((x - w / 2 - 0.34) * 10));
      i < Math.min(360, (x + w / 2 + 0.34) * 10);
      i++
    )
      for (
        let j = Math.max(0, Math.floor((z - d / 2 - 0.34) * 10));
        j < Math.min(195, (z + d / 2 + 0.34) * 10);
        j++
      )
        grid[j * 360 + i] = "0";
  };
  const b = (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    soft = false,
  ) => k.box(k.group, color, x, y, z, w, h, d, soft);
  const cyl = (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d = w,
  ) => k.part("drum", k.group, color, x, y, z, w, h, d);
  function ground(x: number, z: number, w: number, d: number) {
    block(x, z, w, d);
    k.shade(k.group, x, z, w + 1.35, d + 1.35);
  }
  function plant(x: number, z: number) {
    ground(x, z, 0.62, 0.62);
    cyl(0xab512c, x, 0.29, z, 0.68, 0.58);
    cyl(0xdb7541, x, 0.549, z, 0.75, 0.146);
    cyl(0x51341d, x, 0.625, z, 0.61, 0.03);
    cyl(0x397d39, x, 1.05, z, 0.079, 1.09);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.35;
      k.part(
        "leaf",
        k.group,
        [0x2a9447, 0x55b34d, 0x218143][i % 3],
        x + 0.285 * Math.sin(a),
        0.89 + i * 0.087,
        z + 0.285 * Math.cos(a),
        0.388,
        0.157,
        0.844,
        -0.33,
        a,
      );
    }
  }
  function papers(x: number, y: number, z: number, n = 1) {
    const stack = joint(k.group, x, y, z, Math.sin(x * 5) * 0.49);
    for (let i = 0; i < n; i++)
      k.box(
        stack,
        i % 2 ? 0xd4d7d4 : white,
        0,
        0.041 + i * 0.073,
        0,
        0.52,
        0.072,
        0.67,
      ).rotation.y = (i % 3) * 0.074;
    for (let i = 0; i < 5; i++)
      k.box(
        stack,
        i ? 0x889399 : 0x416997,
        0,
        n * 0.073 + 0.011,
        -0.21 + i * 0.085,
        0.374,
        0.009,
        0.026,
      );
  }
  function mug(x: number, y: number, z: number) {
    cyl(white, x, y + 0.138, z, 0.231, 0.276);
    cyl(0x583524, x, y + 0.281, z, 0.196, 0.016);
    k.part(
      "grip",
      k.group,
      white,
      x + 0.132,
      y + 0.14,
      z,
      0.192,
      0.192,
      0.192,
      0,
      0,
      -1.98,
    );
  }
  function chair(x: number, z: number, a: number) {
    const r = joint(k.group, x, 0, z, a);
    k.shade(r, 0, 0, 1.74, 1.4);
    k.part("drum", r, ink, 0, 0.28, 0, 0.179, 0.45, 0.179);
    for (let i = 0; i < 3; i++)
      k.box(r, ink, 0, 0.106, 0, 0.924, 0.117, 0.123).rotation.y =
        (i * Math.PI) / 3;
    k.box(r, ink, 0, 0.48, 0, 0.93, 0.191, 0.842, true);
    k.box(r, ink, 0, 0.969, -0.399, 0.923, 1.056, 0.176, true).rotation.x =
      -0.14;
    block(x, z, 0.77, 0.71);
  }
  function desk(x: number, z: number, w: number, d: number) {
    ground(x, z, w, d);
    b(wood, x, 0.883, z, w, 0.16, d, true);
    b(oak, x, 0.775, z, w - 0.122, 0.102, d - 0.075);
    for (const s of [-1, 1]) {
      const xx = x + s * (w / 2 - 0.287);
      b(oak, xx, 0.4, z, 0.416, 0.8, d - 0.178);
      b(0x663829, xx, 0.072, z, 0.446, 0.14, d - 0.153);
    }
  }
  function books(x: number, y: number, z: number) {
    for (let i = 0; i < 5; i++) {
      const xx = x + i * 0.162;
      b(
        [0x244677, 0x3f9e77, 0xebc141, 0xcd5141, white][i],
        xx,
        y + 0.314,
        z,
        0.15,
        0.624,
        0.482,
      );
      b(white, xx, y + 0.39, z + 0.244, 0.091, 0.171, 0.011);
    }
  }
  function terminal(x: number, z: number, partition = true) {
    desk(x, z, 2.52, 1.203);
    b(steel, x + 0.877, 0.427, z, 0.65, 0.79, 1.06);
    for (let i = 0; i < 3; i++)
      b(ink, x + 0.877, 0.251 + i * 0.227, z + 0.54, 0.246, 0.059, 0.03);
    b(steel, x, 1.106, z, 0.161, 0.271, 0.15);
    b(ink, x, 1.554, z - 0.159, 1.074, 0.744, 0.14, true);
    b(0x84b9d1, x, 1.55, z - 0.085, 0.961, 0.626, 0.015);
    b(white, x - 0.048, 1.55, z - 0.071, 0.747, 0.532, 0.013);
    for (let i = 0; i < 4; i++)
      b(
        i ? 0x7d93ad : 0x326598,
        x - 0.107,
        1.72 - i * 0.103,
        z - 0.06,
        0.523,
        0.048,
        0.009,
      );
    b(0xd0d5d4, x, 0.993, z + 0.401, 1.003, 0.064, 0.318);
    for (let i = 0; i < 3; i++)
      b(steel, x, 1.031, z + 0.31 + i * 0.092, 0.867, 0.012, 0.038);
    books(x - 1.159, 0.963, z - 0.215);
    mug(x + 0.871, 0.97, z + 0.243);
    if (partition) {
      b(0x80a67f, x, 1, z - 0.732, 2.65, 2, 0.122);
      b(steel, x, 2, z - 0.732, 2.69, 0.122, 0.16);
      b(0x80a67f, x - 1.304, 0.891, z + 0.476, 0.122, 1.782, 2.54);
      b(steel, x - 1.304, 1.8, z + 0.476, 0.169, 0.112, 2.54);
      block(x - 1.304, z + 0.476, 0.12, 2.54);
    }
  }
  function cabinet(x: number, z: number) {
    ground(x, z, 1.06, 0.87);
    b(steel, x, 0.94, z, 1.06, 1.88, 0.87, true);
    for (let i = 0; i < 3; i++) {
      b(0xb7bdbe, x, 0.36 + i * 0.595, z + 0.44, 0.971, 0.55, 0.09);
      b(0x6a747b, x, 0.48 + i * 0.595, z + 0.505, 0.312, 0.08, 0.048);
    }
  }
  function board(x: number, z: number, title: string, w = 3.1) {
    b(ink, x, 1.665, z, w, 1.655, 0.12);
    const map = texture(512, 256, (c) => {
      c.fillStyle = "#fffcf5";
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#24303a";
      c.font = "bold 38px sans-serif";
      c.fillText(title, 28, 57, 465);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ["#eeab56", "#80b3cc", "#558c9e", "#4f9d6f"][i];
        c.fillRect(40 + i * 48, 184 - i * 28, 36, 44 + i * 28);
        c.fillStyle = "#87939a";
        c.fillRect(266, 93 + i * 35, 187 - i * 18, 9);
      }
    });
    decal(k.group, map, x, 1.665, z + 0.065, w - 0.12, 1.522);
  }
  function windowAt(x: number, z: number, w: number) {
    b(steel, x, 1.39, z, w, 2.2, 0.103);
    for (let i = -1; i <= 1; i++)
      b(0x9bcadd, x + (i * w) / 3, 1.39, z + 0.056, w / 3 - 0.105, 2.01, 0.024);
    b(0xd5e5e3, x, 0.35, z + 0.097, w + 0.053, 0.1, 0.189);
    for (const s of [-1, 1])
      b(
        0xb7d9de,
        x + (s * w) / 3,
        1.446,
        z + 0.077,
        0.117,
        1.94,
        0.008,
      ).rotation.z = -0.194;
  }
  function wall(x: number, z: number, w: number, d: number) {
    block(x, z, w, d);
    b(cream, x, 1.341, z, w, 2.682, d);
    b(0xffefd2, x, 2.682, z, w + 0.023, 0.068, d + 0.023);
    b(0xae9e87, x, 0.127, z, w + 0.05, 0.219, d + 0.05);
    k.shade(k.group, x, z, w + 2, d + 2);
  }
  function cooler(x: number, z: number) {
    ground(x, z, 0.76, 0.72);
    b(white, x, 0.667, z, 0.739, 1.332, 0.712, true);
    b(steel, x, 0.916, z + 0.362, 0.557, 0.4, 0.026);
    b(0xd24134, x - 0.124, 1, z + 0.41, 0.123, 0.119, 0.143);
    b(0x2479b0, x + 0.124, 1, z + 0.41, 0.123, 0.119, 0.143);
    cyl(0x75bdda, x, 1.69, z, 0.631, 0.75);
    cyl(0x93d7e9, x, 1.91, z, 0.676, 0.136);
  }
  function copier(x: number, z: number) {
    ground(x, z, 1.577, 1.2);
    b(white, x, 0.765, z, 1.577, 1.53, 1.2, true);
    for (let i = 0; i < 3; i++)
      b(steel, x, 0.254 + i * 0.274, z + 0.602, 1.316, 0.045, 0.02);
    b(ink, x, 1.103, z + 0.613, 1.207, 0.24, 0.036);
    b(white, x, 1.019, z + 0.79, 0.815, 0.044, 0.52);
    b(steel, x, 1.583, z, 1.6, 0.234, 1.2, true);
    b(white, x, 1.76, z - 0.136, 1.379, 0.213, 0.907, true);
    b(ink, x + 0.397, 1.544, z + 0.646, 0.617, 0.292, 0.172).rotation.x = -0.45;
    b(0x7cbbd8, x + 0.397, 1.554, z + 0.718, 0.393, 0.156, 0.051).rotation.x =
      -0.45;
    papers(x, 1.87, z - 0.132, 2);
  }
  const plan = layout ? floorPlan(layout) : undefined;
  const lights = new Map<string, T.MeshStandardMaterial[]>();
  function finish() {
    for (const kit of kits) {
      scene.add(kit.group);
      kit.update();
    }
    return {
      kits,
      plan,
      lights,
      nav: new Navigation({
        width: 36,
        height: 19.5,
        cols: 360,
        rows: 195,
        cell: 0.1,
        grid: grid.join(""),
      }),
    };
  }
  // The cutaway is built in depth bands. Hide foreground bands for conversations.
  b(0x85bc52, 18, -0.368, 10, 120, 0.4, 100);
  if (plan) {
    const { left, right, top, bottom } = plan;
    for (let i = 0; i < grid.length; i++) {
      const x = (i % 360) / 10,
        z = Math.floor(i / 360) / 10;
      if (
        x < left + 0.4 ||
        x > right - 0.4 ||
        z < top + 0.35 ||
        z > bottom - 0.35
      )
        grid[i] = "0";
    }
    b(
      0xe4cc9d,
      (left + right) / 2,
      -0.09,
      (top + bottom) / 2,
      right - left,
      0.18,
      bottom - top,
    );
    for (let x = left + 0.25; x < right; x += 0.5)
      for (let z = top + 0.25; z < bottom; z += 0.5)
        k.part("stud", k.group, 0xe6cf9e, x, 0.022, z, 0.302, 0.062, 0.302);
    for (const x of [left - 1.6, right + 1.6])
      for (let z = top; z < bottom; z += 4) plant(x, z);
    for (const { id, center, top: z, row, sign, x, z: seatZ } of plan.rooms) {
      k = kits[row + 1];
      // Separate work bays while keeping the rear cross aisle and both
      // doorways clear. Never seal a room based on work or staffing state.
      wall(center - 3.68, z + 2.25, 0.14, 4.5);
      if (center + 3.75 === right) wall(center + 3.68, z + 2.25, 0.14, 4.5);
      for (const side of [-1, 1])
        wall(center + side * 2.35, z + 0.12, 2.7, 0.22);
      const labelX = center - 1.95;
      b(white, labelX, 2.34, z + 0.28, 3.54, 0.59, 0.131);
      decal(
        k.group,
        texture(512, 80, (c) => {
          c.fillStyle = "#27303b";
          c.textAlign = "center";
          c.font = "bold 49px sans-serif";
          c.fillText(sign.label.toUpperCase(), 256, 60, 485);
        }),
        labelX,
        2.34,
        z + 0.36,
        3.52,
        0.54,
      );
      const lamps: T.MeshStandardMaterial[] = [];
      lights.set(id, lamps);
      const count = Math.min(2, sign.seats);
      for (let seat = 0; seat < count; seat++) {
        const sx = seat === 0 ? x : center + 1.9;
        if (id === "legal" || id === "client" || id === "exec") {
          desk(sx, z + 1.66, 2.65, 1.22);
          papers(sx - 0.45, 0.966, z + 1.7);
          mug(sx + 0.7, 0.98, z + 1.7);
        } else terminal(sx, z + 1.66, false);
        chair(sx, seatZ, Math.PI);
        const material = new T.MeshStandardMaterial({
          color: 0x42d8d1,
          emissive: 0x127c74,
        });
        const lamp = new T.Mesh(new T.BoxGeometry(0.4, 0.13, 0.2), material);
        lamp.position.set(sx + 1, 1.04, z + 2.12);
        k.group.add(lamp);
        lamps.push(material);
      }
      if (count === 1) {
        if (id === "lobby" || id === "hr")
          board(center + 2.1, z + 0.31, sign.label, 2.7);
        else windowAt(center + 2.2, z + 0.32, 2.32);
        if (id === "legal" || id === "it") cabinet(center + 2.75, z + 1.5);
        plant(center + 1.65, z + 1.45);
      }
    }
    k = kits[4];
    for (const s of [-1, 1]) {
      const span = (s < 0 ? 18 - left : right - 18) - 1.12;
      b(0xb89569, 18 + s * (1.12 + span / 2), 0.23, bottom, span, 0.45, 0.2);
      plant(18 + s * 2.8, bottom - 0.7);
    }
    return finish();
  }
  b(0xe4cc9d, 18, -0.09, 9.75, 36, 0.18, 19.5);
  for (let i = -12; i < 85; i++)
    for (let j = -10; j < 55; j++) {
      const x = i * 0.5 + 0.25,
        z = j * 0.5 + 0.25;
      if (x >= 0 && x < 36 && z >= 0 && z < 19.5) {
        if (
          (x > 13 && x < 22) ||
          (z < 6.5 && x > 12) ||
          (z > 13 && x > 22) ||
          (x > 22 && x < 28)
        )
          continue;
        k.part("stud", k.group, 0xe6cf9e, x, 0.022, z, 0.302, 0.062, 0.302);
      } else if (z > 19.5)
        k.part("stud", k.group, 0x79b04c, x, -0.135, z, 0.304, 0.075, 0.304);
    }
  for (const x of [-2, 38, -5, 41, 2, 34])
    for (const z of [-3, 4, 12]) {
      if (x > 0 && x < 36 && z > 0) continue;
      k.shade(k.group, x, z, 5, 4, -0.14);
      cyl(0x834724, x, 1, z, 0.571, 2.4);
      for (let i = 0; i < 6; i++)
        k.part(
          "ball",
          k.group,
          i % 2 ? 0x30974c : 0x48ae47,
          x + Math.cos(i * 1.25),
          2.1 + i * 0.265,
          z + Math.sin(i * 1.25),
          2.375,
          2.268,
          2.109,
        );
    }
  b(0xccc6b6, 18, -0.102, 23, 8, 0.112, 7);
  for (const id of zoneIds) {
    const [, x, z, w, standard] = zones[id];
    const title = standard;
    k = kits[1 + z / 6.5];
    const center = x + w / 2;
    if (z === 0 || x !== 13) {
      if (!z) wall(center, z, w, 0.24);
      else {
        const opening = x < 13 ? x + w - 1.43 : x + 1.38;
        const left = opening - x - 0.827,
          right = x + w - opening - 0.827;
        wall(x + left / 2, z, left, 0.24);
        wall(x + w - right / 2, z, right, 0.24);
        for (const s of [-1, 1])
          b(oak, opening + s * 0.799, 1.316, z, 0.105, 2.63, 0.304);
        b(oak, opening, 2.575, z, 1.668, 0.156, 0.318);
      }
    }
    if (x !== 6 && x !== 28) {
      wall(x, z + 2.274, 0.233, 4.55);
    }
    if (x + w === 36) wall(36, z + 3.25, 0.25, 6.5);
    if ((!z && x >= 12) || (z === 13 && x >= 22) || id === "meeting")
      b(0x929eaa, center, 0.008, z + 3.25, w, 0.015, 6.5);
    if (["dev", "hr", "marketing", "legal", "client"].includes(id)) {
      const xx = center + (x < 13 ? -0.77 : 0.77);
      b(white, xx, 2.065, z + 0.174, 3.54, 0.59, 0.131);
      decal(
        k.group,
        texture(512, 80, (c) => {
          c.fillStyle = "#27303b";
          c.textAlign = "center";
          c.font = "bold 52px sans-serif";
          c.fillText(title.toUpperCase(), 256, 61, 485);
        }),
        xx,
        2.065,
        z + 0.247,
        3.52,
        0.54,
      );
    }
    for (const n of team.filter((n) => n.zone === id && n.seated))
      chair(n.x, n.z, n.angle);
    switch (id) {
      case "cafe":
        desk(4.39, 1, 6.473, 1.269);
        for (let i = 0; i < 3; i++) {
          const xx = 1.99 + 1.387 * i;
          b(i === 1 ? ink : steel, xx, 1.487, 1, 0.944, 1.052, 0.887, true);
          b(ink, xx, 1.43, 1.45, 0.774, 0.692, 0.037);
          b(white, xx, 1.94, 1.47, 0.365, 0.096, 0.027);
          mug(xx, 1.05, 1.577);
        }
        cooler(6.953, 1.473);
        terminal(9.2, 1.997, false);
        cabinet(11.13, 0.913);
        b(0xd88749, 2.12, 0.47, 3.665, 3.04, 0.89, 1.112, true);
        b(0xc6763f, 2.12, 0.943, 3.297, 3.032, 0.812, 0.287, true);
        ground(2.12, 3.665, 3.04, 1.11);
        cyl(wood, 4.78, 0.723, 4.367, 1.607, 0.13);
        cyl(oak, 4.78, 0.35, 4.367, 0.312, 0.7);
        mug(4.78, 0.79, 4.31);
        ground(4.78, 4.37, 1.59, 1.59);
        break;
      case "exec":
      case "board":
      case "meeting": {
        const xx = id === "meeting" ? 25.1 : center;
        if (id === "exec") windowAt(xx, 0.137, 6);
        else board(xx, z + 0.175, id === "board" ? "Q3 REVIEW" : "SPRINT PLAN");
        desk(xx, z + 3.08, id === "exec" ? 3.287 : 2.87, 2.113);
        for (const s of [-1, 1])
          for (const t of [-1, 1])
            papers(xx + s * 0.835, 0.965, z + 3.103 + t * 0.564);
        mug(xx, 0.965, z + 3.051);
        plant(x + w - 0.837, z + 1.197);
        if (id === "exec") plant(13, 1.2);
        break;
      }
      case "vp":
      case "legal":
      case "client":
        if (!z) windowAt(center, 0.141, 3.995);
        desk(center, z + 2.997, 3.686, 1.366);
        papers(center + 0.61, 0.968, z + 3, id === "legal" ? 8 : 2);
        mug(center - 0.27, 0.968, z + 2.942);
        books(center - 1.643, 0.965, z + 2.75);
        plant(x + w - 0.852, z + 0.978);
        if (id === "legal") {
          cabinet(1, z + 1);
          cabinet(2.15, z + 1);
          papers(2.19, 1.888, z + 1, 6);
        }
        break;
      case "it":
        terminal(2.2, z + 1.29, false);
        for (let i = 0; i < 2; i++) {
          const xx = 4.023 + i * 1.058;
          ground(xx, z + 0.863, 0.995, 0.995);
          b(ink, xx, 1.181, z + 0.863, 0.997, 2.362, 1.004);
          for (let j = 0; j < 8; j++) {
            b(0x515e67, xx, 0.209 + j * 0.276, z + 1.38, 0.896, 0.202, 0.044);
            b(0x101822, xx, 0.209 + j * 0.276, z + 1.417, 0.596, 0.118, 0.043);
            b(
              j % 3 ? 0x60ef9c : 0xff9d37,
              xx - 0.272,
              0.21 + j * 0.276,
              z + 1.451,
              0.143,
              0.071,
              0.019,
            );
          }
        }
        plant(0.94, z + 3.73);
        break;
      case "dev":
      case "hr":
      case "marketing": {
        const xx = id === "dev" ? 7.45 : id === "hr" ? 30 : 8.65;
        terminal(xx, z + 1.523);
        if (id !== "marketing") terminal(xx + 2.7, z + 1.523);
        cabinet(x + w - 0.863, z + 0.864);
        if (id === "hr") {
          copier(34.802, z + 2.501);
          plant(34.96, z + 4.208);
        }
        break;
      }
      case "copy":
        copier(24.77, z + 1.747);
        copier(27, z + 1.173);
        cabinet(23, z + 2.699);
        papers(23, 1.894, z + 2.69, 4);
        break;
      case "lobby":
        plant(13.917, z + 1.24);
        plant(21.046, z + 1.118);
        break;
      case "reception":
        desk(16.24, z + 2.39, 4.363, 1.331);
        papers(16.57, 0.96, z + 2.36);
        mug(17.739, 0.967, z + 2.656);
        b(steel, 15.266, 1.242, z + 2.327, 0.17, 0.57, 0.204);
        b(steel, 15.266, 1.598, z + 2.38, 1.058, 0.768, 0.166, true);
        plant(20.978, z + 4.98);
        break;
    }
  }
  k = kits[4];
  wall(18, 19.5, 36, 0.232);
  for (const x of [3.4, 10.6, 25.4, 32.6]) windowAt(x, 19.651, 5.172);
  for (const s of [-1, 1]) {
    b(0x697b87, 18 + s * 1.092, 1.311, 19.65, 2.184, 2.622, 0.171);
    b(0xa6c8cb, 18 + s * 1.092, 1.308, 19.753, 1.992, 2.399, 0.038);
    b(0x607685, 18 + s * 0.264, 1.236, 19.802, 0.252, 0.533, 0.116);
  }
  b(0x5d6570, 18, 2.612, 19.69, 4.478, 0.177, 0.318);
  for (const x of [14.57, 21.43]) plant(x, 20.697);
  return finish();
}
