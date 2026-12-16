// Compact resource portraits in the same palette as the office figures.
export const crewPortraits = [
  "#194484",
  "#353d4c",
  "#5ca7da",
  "#f5ebd3",
  "#bf3543",
  "#e29d37",
].map((shirt, i) => {
  const hair = [
    "#683416",
    "#241d24",
    "#b6b8bf",
    "#ffca39",
    "#7d361c",
    "#251d25",
  ][i];
  return (
    "data:image/svg+xml," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <circle cx="32" cy="32" r="32" fill="#466884"/>
    <path d="M6 57V46Q6 39 32 39T58 46V57Q32 70 6 57" fill="${shirt}"/>
    <path d="M20 41L32 62 44 41" fill="#fff"/><path d="M28 42H36L34 47 36 56 32 62 28 56 30 47" fill="#a12823"/>
    <rect x="14" y="10" width="36" height="33" rx="8" fill="#ffc314"/>
    <path d="M14 28Q4 5 31 4Q58 2 50 28L44 16Q35 22 19 19Z" fill="${hair}"/>
    <path d="M25 25v2m14-2v2m-13 6q6 5 12 0" fill="none" stroke="#291d17" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`)
  );
});
