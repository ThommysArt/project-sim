import layout from "../../../public/assets/hq-layout.json";

export interface Department {
  name: string;
  // World-space rectangle [x, y, width, height].
  box: [number, number, number, number];
  // Centre point used for map markers and spawn snapping.
  x: number;
  y: number;
  short: string;
  accent: string;
  floor: string;
  furniture: string;
  staff: number;
  blurb: string;
}

export const departments: Department[] = layout.departments.map((d) => {
  const [x, y, w, h] = d.box;
  return {
    name: d.name,
    box: d.box as [number, number, number, number],
    x: x + w / 2,
    y: y + h / 2,
    short: d.short,
    accent: d.accent,
    floor: d.floor,
    furniture: d.furniture,
    staff: d.staff,
    blurb: d.blurb,
  };
});

export const shipRooms = departments.map(({ name, x, y, box }) => ({
  name,
  x,
  y,
  box,
}));

export const departmentInfo = (name: string) =>
  departments.find((d) => d.name === name);
