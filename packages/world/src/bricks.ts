import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Build plastic parts in local coordinates, then submit one draw per mould
// per batch. The same moulds are shared by all the moving figures.
const moulds = {
  box: new T.BoxGeometry(),
  soft: new RoundedBoxGeometry(1, 1, 1, 1, 0.095),
  drum: new T.CylinderGeometry(0.5, 0.5, 1, 16),
  stud: new T.CylinderGeometry(0.5, 0.52, 1, 8),
  ball: new T.SphereGeometry(0.5, 12, 8),
  leaf: new T.SphereGeometry(0.5, 8, 5),
  grip: new T.TorusGeometry(0.35, 0.15, 8, 16, Math.PI * 1.48),
  torso: new T.CylinderGeometry(0.56, 0.71, 1, 4, 1, false, Math.PI / 4),
  head: new T.LatheGeometry(
    [
      [0, -0.5],
      [0.4, -0.5],
      [0.48, -0.46],
      [0.5, -0.4],
      [0.5, 0.4],
      [0.48, 0.46],
      [0.4, 0.5],
      [0, 0.5],
    ].map(([x, y]) => new T.Vector2(x, y)),
    32,
  ),
  shade: new T.PlaneGeometry().rotateX(-Math.PI / 2),
};
type Mould = keyof typeof moulds;
export function texture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d")!);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export class Kit {
  group = new T.Group();
  parts = new Map<Mould, { node: T.Object3D; color: T.Color }[]>();
  batches = new Map<Mould, T.InstancedMesh>();
  plastic = new T.MeshPhongMaterial({ shininess: 38, specular: 0x303030 });
  shadow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
      g.addColorStop(0, "#21150899");
      g.addColorStop(0.55, "#29190c55");
      g.addColorStop(1, "#301c1000");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }),
  });
  part(
    kind: Mould,
    p: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const node = joint(p, x, y, z);
    node.scale.set(w, h, d);
    node.rotation.set(rx, ry, rz);
    if (!this.parts.has(kind)) this.parts.set(kind, []);
    this.parts.get(kind)!.push({ node, color: new T.Color(color) });
    return node;
  }
  box(
    p: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    soft = false,
  ) {
    return this.part(soft ? "soft" : "box", p, color, x, y, z, w, h, d);
  }
  // Keep contact shadows above both the carpet and the 0.053-high floor studs.
  shade(p: T.Object3D, x: number, z: number, w: number, d: number, y = 0.06) {
    return this.part("shade", p, 0xffffff, x, y, z, w, 1, d);
  }
  update() {
    this.group.updateMatrixWorld(true);
    for (const [kind, list] of this.parts) {
      let batch = this.batches.get(kind);
      if (!batch) {
        batch = new T.InstancedMesh(
          moulds[kind],
          kind === "shade" ? this.shadow : this.plastic,
          list.length,
        );
        batch.castShadow = kind !== "shade" && kind !== "stud";
        batch.receiveShadow = kind !== "shade";
        batch.frustumCulled = false;
        this.group.add(batch);
        this.batches.set(kind, batch);
      }
      for (let i = 0; i < list.length; i++) {
        const { node, color } = list[i];
        batch.setMatrixAt(i, node.matrixWorld);
        batch.setColorAt(i, color);
      }
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor!.needsUpdate = true;
    }
  }
  dispose() {
    this.plastic.dispose();
    this.shadow.map?.dispose();
    this.shadow.dispose();
    for (const mesh of this.batches.values()) mesh.dispose();
  }
}
export function joint(parent: T.Object3D, x = 0, y = 0, z = 0, angle = 0) {
  const j = new T.Object3D();
  j.position.set(x, y, z);
  j.rotation.y = angle;
  parent.add(j);
  return j;
}
export function decal(
  parent: T.Object3D,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
