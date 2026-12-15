// The same parts draw the roster and every frame on the game board.
// Each palette contains shell paint, shaded paint and the upper rim.
const shells = [
  ["#ffac1d", "#dc530b", "#fff18c"],
  ["#33caff", "#2475d8", "#c5f8ff"],
  ["#ff675d", "#c02f50", "#ffcbad"],
  ["#9c84ff", "#6046d8", "#e7d2ff"],
  ["#2fe0ac", "#0f907b", "#c3ffbc"],
  ["#f1f5ff", "#798bb3", "#ffffff"],
];

type View = "front" | "side" | "back";
const ink = "#090f24";
function head(view: View, color: number) {
  const [paint, shade, light] = shells[color];
  const side = view === "side";
  const aerial = side ? 71 : 96;
  const screen =
    view === "back"
      ? `<rect x="57" y="85" width="78" height="38" rx="12" fill="${shade}" stroke-width="4"/>
       <path d="M75 98h42m-42 12h42" stroke-width="6"/>`
      : `<g transform="${side ? "translate(88 0) scale(.6 1)" : ""}">
       <rect x="36" y="69" width="120" height="64" rx="26" fill="#152440" stroke-width="7"/>
       <rect x="41" y="79" width="110" height="49" rx="22" fill="${ink}" stroke="none"/>
       <path d="M49 89q4-12 20-12h25" fill="none" stroke="#435173" stroke-width="5"/>
       <path d="M75 96v15m42-15v15" stroke="#72fbff" stroke-width="13"/>
       </g>`;
  return `<g fill="${paint}">
    <path d="M${aerial} 55V22" stroke-width="9"/>
    <circle cx="${aerial}" cy="18" r="11" fill="#6efbff"/>
    <path d="M47 58H145Q170 58 170 81V118Q170 144 142 145H50Q22 144 22 118V81Q22 58 47 58Z" fill="${shade}"/>
    <rect x="9" y="79" width="174" height="41" rx="15" fill="#95a9c5"/>
    <rect x="21" y="44" width="150" height="101" rx="33" fill="${shade}"/>
    <rect x="25" y="48" width="142" height="88" rx="30" stroke="none"/>
    <path d="M36 72Q40 55 60 55H125" fill="none" stroke="${light}" stroke-width="7"/>
    ${screen}
    ${side ? `<rect x="20" y="75" width="46" height="50" rx="16" fill="#677a99"/><circle cx="43" cy="99" r="11" fill="#b9ceea" stroke-width="4"/>` : ""}
    </g>`;
}

function frame(view: View, step: number, color: number) {
  const [paint, shade, light] = shells[color];
  const side = view === "side";
  const feet = [-1, 1].map((sign) => {
    const stride = sign * step;
    const x = 96 + (side ? sign * 7 + stride * 24 : sign * 24);
    const y = 225 - Math.max(0, stride) * 13;
    return `<path d="M${96 + sign * 21} 181L${x} ${y}" stroke-width="23"/>
      <g transform="translate(${x} ${y})">
        <rect x="-21" y="-13" width="42" height="31" rx="13" fill="#394968"/>
        <rect x="-19" y="-12" width="38" height="22" rx="10" fill="${paint}" stroke-width="5"/>
      </g>`;
  });
  const arms = [-1, 1].map((sign) => {
    const x = side ? 96 - sign * step * 26 : 96 + sign * 60;
    const y = 175 + sign * step * 10;
    return `<path d="M${side ? 96 : 96 + sign * 40} 148L${x} ${y}" stroke-width="18"/>
      <g transform="translate(${x} ${y})">
        <rect x="-17" y="-17" width="34" height="41" rx="16" fill="${shade}"/>
        <rect x="-13" y="-13" width="26" height="26" rx="11" fill="${paint}" stroke="none"/>
      </g>`;
  });
  return `${feet.join("")}
    <g transform="translate(0 ${step === 0 ? 1 : -5})">
      ${arms[0]}
      <rect x="52" y="129" width="88" height="69" rx="22" fill="${shade}"/>
      <rect x="56" y="133" width="80" height="48" rx="18" fill="${paint}" stroke="none"/>
      <path d="M74 163h44" stroke="${light}" stroke-width="8"/>
      <rect x="79" y="158" width="34" height="14" rx="6" fill="#62f3ff" stroke-width="5"/>
      ${arms[1]}
      ${head(view, color)}
    </g>`;
}

function svg(width: number, height: number, content: string) {
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" stroke="${ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
  return "data:image/svg+xml;base64," + btoa(markup);
}

export const crewPortraits = shells.map((_, i) =>
  svg(192, 192, `<g transform="translate(0 13)">${head("front", i)}</g>`),
);

export function walkingSheet(color = 0) {
  const views: View[] = ["front", "side", "back"];
  return svg(
    768,
    768,
    views
      .map((view, row) =>
        [1, 0, -1, 0]
          .map(
            (step, col) =>
              `<g transform="translate(${col * 192} ${row * 256})">${frame(view, step, color)}</g>`,
          )
          .join(""),
      )
      .join(""),
  );
}
