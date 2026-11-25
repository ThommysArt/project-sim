let enabled = localStorage.getItem("aspen.audio") !== "off";
let ambience: HTMLAudioElement | null = null;
export function audioEnabled() {
  return enabled;
}
export function setAudioEnabled(value: boolean) {
  enabled = value;
  localStorage.setItem("aspen.audio", value ? "on" : "off");
  if (!value) ambience?.pause();
}
export function playSound(name: "select" | "complete") {
  if (!enabled) return;
  const sound = new Audio(`/assets/audio/${name}.wav`);
  sound.volume = name === "complete" ? 0.22 : 0.13;
  void sound.play().catch(() => {});
}
export function shipAmbience(active: boolean) {
  if (!ambience) {
    ambience = new Audio("/assets/audio/cafeteria.ogg");
    ambience.loop = true;
    ambience.volume = 0.06;
  }
  if (active && enabled) void ambience.play().catch(() => {});
  else ambience.pause();
}
