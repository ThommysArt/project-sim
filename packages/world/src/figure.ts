import * as T from "three";
import { joint, Kit, texture } from "./bricks";
import type { Person } from "./office";

export const shirts = [
  0x194484, 0x353d4c, 0x5ca7da, 0xf5ebd3, 0xbf3543, 0xe29d37,
];
const hairs = [0x683416, 0x241d24, 0xb6b8bf, 0xffc539, 0x7d361c, 0x251d25];
const yellow = 0xffc314;
export type Mood = "calm" | "alert" | "happy";
export function face(mood: Mood, glasses: boolean) {
  return texture(256, 144, (c) => {
    c.lineCap = "round";
    c.lineWidth = 7;
    c.strokeStyle = "#251815";
    for (const sign of [-1, 1]) {
      const x = 128 + sign * 42;
      c.fillStyle = "#1d1617";
      c.beginPath();
      c.ellipse(x, 61, 10, 13, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x + 2, 57, 3, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(x - sign * 17, mood === "alert" ? 22 : 31);
      c.lineTo(x + sign * 16, mood === "alert" ? 34 : 27);
      c.stroke();
      if (glasses) {
        c.beginPath();
        c.roundRect(x - 34, 41, 68, 43, 12);
        c.stroke();
        c.fillStyle = "#261c16";
        c.fillRect(118, 51, 20, 6);
      }
    }
    c.beginPath();
    if (mood === "alert") {
      c.moveTo(98, 116);
      c.quadraticCurveTo(128, 78, 158, 116);
      c.closePath();
      c.fillStyle = "#fff";
      c.fill();
    } else {
      c.moveTo(96, 98);
      c.quadraticCurveTo(128, mood === "happy" ? 143 : 121, 160, 98);
      if (mood === "happy") {
        c.closePath();
        c.fillStyle = "white";
        c.fill();
      }
    }
    c.stroke();
  });
}
export function figure(k: Kit, person?: Person) {
  const base = joint(k.group),
    body = joint(base),
    head = joint(body, 0, 1.52, 0);
  const p = k.part.bind(k),
    b = k.box.bind(k);
  const shirt = shirts[person?.shirt ?? 0],
    style = person?.hair ?? 0,
    hair = hairs[style],
    pants = person?.shirt === 3 ? 0x805034 : 0x18365b;
  const glasses = person?.name === "Kai" || person?.name === "Frank";
  const shadow = k.shade(base, 0, 0, 1.55, 1.15);
  p("torso", body, shirt, 0, 0.98, 0, 0.72, 0.61, 0.41);
  b(body, pants, 0, 0.651, 0, 0.69, 0.14, 0.41, true);
  b(body, 0x352827, 0, 0.72, 0.21, 0.65, 0.059, 0.022);
  b(body, 0xd7b567, 0, 0.72, 0.23, 0.115, 0.074, 0.025);
  b(body, 0xfdf6e6, 0, 1.028, 0.208, 0.22, 0.49, 0.027);
  for (const s of [-1, 1]) {
    b(body, shirt, s * 0.133, 1.04, 0.235, 0.12, 0.485, 0.034).rotation.z =
      -s * 0.32;
    b(body, 0xfdf7e4, s * 0.066, 1.211, 0.245, 0.097, 0.135, 0.026).rotation.z =
      -s * 0.58;
  }
  const tie = shirt === shirts[4] ? 0x193b72 : 0xa12823;
  b(body, tie, 0, 1.161, 0.264, 0.085, 0.085, 0.03).rotation.z = 0.785;
  b(body, tie, 0, 0.976, 0.257, 0.069, 0.31, 0.03, true);
  b(body, 0xf9f4e4, 0.197, 1.014, 0.226, 0.139, 0.108, 0.023);
  b(body, 0x1e66a0, 0.197, 1.045, 0.24, 0.14, 0.037, 0.01);
  p("drum", body, yellow, 0, 1.302, 0, 0.35, 0.12, 0.35);
  p("head", head, yellow, 0, 0.06, 0, 0.57, 0.5, 0.57);
  const print = new T.Mesh(
    new T.CylinderGeometry(0.288, 0.288, 0.39, 32, 1, true, -1.34, 2.68),
    new T.MeshBasicMaterial({ transparent: true }),
  );
  print.position.y = 0.036;
  head.add(print);
  // A swept fringe, sideburns and a moulded cap.
  p("ball", head, hair, 0, 0.275, -0.025, 0.678, 0.32, 0.659);
  p("ball", head, hair, 0, 0.127, -0.19, 0.603, 0.46, 0.34);
  for (const s of [-1, 1]) {
    p("ball", head, hair, s * 0.271, 0.183, -0.013, 0.102, 0.284, 0.297);
  }
  for (let n = 0; n < 4; n++) {
    p(
      "ball",
      head,
      hair,
      -0.109 + n * 0.042,
      0.26 + n * 0.036,
      0.227 - n * 0.054,
      0.424,
      0.137,
      0.2,
      0,
      -0.17,
      0.23,
    );
  }
  p("ball", head, hair, 0.206, 0.257, 0.17, 0.181, 0.137, 0.227, 0, 0.2, -0.55);
  if (style >= 4) {
    p("ball", head, hair, 0, 0.28, -0.307, 0.347, 0.365, 0.327);
    if (style === 5) p("ball", head, hair, 0, 0.43, -0.15, 0.297, 0.28, 0.291);
    else p("ball", head, hair, 0, -0.01, -0.321, 0.243, 0.525, 0.209, -0.26);
  }
  const limbs = [-1, 1].map((s) => {
    const leg = joint(body, s * 0.174, 0.589, 0);
    b(leg, pants, 0, -0.258, 0, 0.327, 0.528, 0.366, true);
    b(leg, pants, 0, -0.5, 0.055, 0.329, 0.177, 0.48, true);
    p("drum", leg, pants, 0, -0.047, 0, 0.355, 0.322, 0.355, 0, 0, Math.PI / 2);
    const arm = joint(body, s * 0.36, 1.18, 0);
    arm.rotation.z = s * 0.235;
    p("ball", arm, shirt, 0, 0, 0, 0.227, 0.232, 0.228);
    p("drum", arm, shirt, 0, -0.117, 0, 0.225, 0.25, 0.225);
    p("drum", arm, shirt, 0, -0.304, 0.046, 0.202, 0.244, 0.202, -0.43);
    p("drum", arm, yellow, 0, -0.413, 0.098, 0.139, 0.09, 0.139, -0.43);
    p(
      "grip",
      arm,
      yellow,
      0,
      -0.506,
      0.146,
      0.26,
      0.26,
      0.26,
      0,
      Math.PI / 2,
      -0.39,
    );
    if (!person && s < 0) {
      b(arm, 0x88442a, 0, -0.59, 0.257, 0.336, 0.449, 0.047, true);
      b(arm, 0xfffaeb, 0, -0.59, 0.284, 0.282, 0.397, 0.018);
      for (let i = 0; i < 4; i++)
        b(arm, 0x556470, 0, -0.49 - i * 0.06, 0.302, 0.192, 0.019, 0.01);
      b(arm, 0x9ca9aa, 0, -0.372, 0.297, 0.124, 0.047, 0.048);
    }
    return { arm, leg, s };
  });
  function pose(t: number, walk: number, mood: Mood, standing = false) {
    const seated = person?.seated && !standing;
    shadow.rotation.y = -base.rotation.y;
    const wave = Math.sin(t * 3);
    body.position.y = (seated ? -0.066 : 0) + Math.abs(Math.sin(walk)) * 0.067;
    head.rotation.y = Math.sin(t * 1.4) * 0.23;
    head.rotation.x =
      (seated ? 0.095 : 0) + (mood === "alert" ? 0.125 : 0.04) * wave;
    body.rotation.z = mood === "happy" ? wave * 0.07 : 0;
    for (const { arm, leg, s } of limbs) {
      leg.rotation.x = seated ? -1.4 : s * 0.61 * Math.sin(walk);
      arm.rotation.x = walk
        ? s * 0.62 * Math.sin(walk)
        : seated
          ? -1.09 + wave * 0.08
          : -0.23;
      if (!person && s < 0) arm.rotation.x = -0.68;
      if (s > 0 && mood !== "calm") arm.rotation.x = -2.3 + wave * 0.46;
    }
  }
  return { base, pose, print, glasses };
}
