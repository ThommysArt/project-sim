import { type Zone, type Person, zoneIds } from "./office";
import type { Layout } from "./stations";

// Floor coordinates remain in the original navigation grid. The middle aisle
// stays at x=18, so spawn points and camera targets are stable across cases.
export function floorPlan(layout: Layout) {
  const ids = zoneIds.filter((id) => layout[id] && id !== "lobby");
  const slots = [
    [0, 1],
    [-1, 1],
    [1, 1],
    [-1, 2],
    [1, 2],
    [0, 2],
    [-1, 0],
    [1, 0],
    [0, 0],
  ];
  const rooms = (["lobby", ...ids] as Zone[]).map((id, i) => {
    const [col, row] = slots[i];
    const center = 18 + col * 7.5,
      top = row * 6.5;
    return {
      id,
      center,
      top,
      row,
      sign: layout[id]!,
      x: center - 1.62,
      z: top + 2.86,
    };
  });
  const byId = new Map(rooms.map((room) => [room.id, room]));
  const left = Math.min(...rooms.map((r) => r.center)) - 3.75;
  const right = Math.max(...rooms.map((r) => r.center)) + 3.75;
  const top = Math.max(0, Math.min(...rooms.map((r) => r.top)) - 1.5);
  const bottom = Math.max(...rooms.map((r) => r.top)) + 6.5;
  function zone(x: number, z: number): Zone {
    return (
      rooms.find(
        (r) => Math.abs(x - r.center) < 3.75 && z >= r.top && z < r.top + 6.5,
      )?.id ?? "reception"
    );
  }
  function seat(person: Person) {
    const room = byId.get(person.zone) ?? rooms[0];
    return { ...person, x: room.x, z: room.z, seated: true, angle: Math.PI };
  }
  function conversation(person: Person) {
    const room = byId.get(person.zone) ?? rooms[0];
    return {
      x: room.x,
      z: room.top + 4.4,
      managerX: room.center + 0.6,
      managerZ: room.top + 4.95,
      atDesk: true,
    };
  }
  return { rooms, byId, top, bottom, left, right, zone, seat, conversation };
}
