import type { Item } from "../../../packages/world/src/crises";

// The toolbar uses miniature versions of the items on the floor.
export function OfficeIcon({ id }: { id: Item }) {
  return (
    <svg
      viewBox="0 0 64 58"
      aria-hidden="true"
      fill="#ffd13b"
      stroke="#1b2b3a"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {id === "desk" ? (
        <>
          <path fill="#ad6136" d="M5 32h54v5H5zm4 5h5v17H9zm29 0h18v17H38Z" />
          <path d="M38 45h18m-11-4h5m-5 8h5" />
          <path fill="#b6cedb" d="M20 24h6v5h5v3H15v-3h5Z" />
          <rect x="6" y="5" width="34" height="21" rx="2" fill="#acc0c6" />
          <path fill="#385a77" d="M9 8h28v15H9Z" />
          <path d="M46 23h12l-2 9h-8Z" fill="#dd8053" />
          <path d="M52 23Q39 8 52 16Q57 3 56 18Q63 16 55 23Z" fill="#63cb55" />
        </>
      ) : id === "hire" ? (
        <>
          <path d="M8 54v-9q0-12 24-12t24 12v9" fill="#1d4162" />
          <path d="M19 35 32 55l13-20Z" fill="#fff" />
          <path d="M29 36h6l-1 5 2 7-4 7-4-7 2-7Z" fill="#e84828" />
          <rect x="17" y="9" width="30" height="27" rx="7" />
          <path
            d="M16 24Q7 1 32 2Q54 0 48 24l-7-11q-5 6-20 4Z"
            fill="#70432b"
          />
          <path d="M26 21v2m12-2v2m-11 5q5 5 10 0" fill="none" />
        </>
      ) : (
        <>
          <rect x="11" y="4" width="36" height="49" rx="4" fill="#c6b6a2" />
          <path d="M15 17h28v30H15Z" fill="#49342c" />
          <path d="M19 9h13v4H19Z" fill="#d0edfa" />
          <circle cx="40" cy="11" r="2" fill="#84c056" />
          <path
            d="M24 18h10v7H24Zm-5 12h19v10l-4 5H23l-4-5Zm19 2q12 0 0 9"
            fill="#fff4e4"
          />
          <path d="M45 42q11-10 15 0v9H45Z" fill="#976940" />
        </>
      )}
    </svg>
  );
}
