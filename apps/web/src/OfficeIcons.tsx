import type { Item } from "../../../packages/world/src/crises";

// The toolbar uses miniature versions of the items on the floor.
export function OfficeIcon({ id }: { id: Item | "cash" | "gems" | "level" }) {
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
      {id === "cash" ? (
        <g transform="rotate(-29 32 29)">
          <rect x="4" y="20" width="56" height="28" rx="3" fill="#2c912d" />
          <rect x="4" y="16" width="56" height="27" rx="3" fill="#b3f36b" />
          <rect x="4" y="11" width="56" height="27" rx="3" fill="#83e737" />
          <rect
            x="10"
            y="15"
            width="44"
            height="19"
            rx="5"
            stroke="#ccfc59"
            fill="none"
            strokeWidth="3"
          />
          <circle cx="32" cy="24" r="8" fill="#44b337" stroke="none" />
          <path
            d="M35 20h-5l-1 4 6 1-1 4h-5m3-11v13"
            stroke="#cff95d"
            fill="none"
          />
        </g>
      ) : id === "gems" ? (
        <>
          <path d="M4 20 15 6h35l10 14-28 33Z" fill="#11bfff" />
          <path d="M4 20h56L32 53Z" fill="#118be5" stroke="none" />
          <path d="M18 20 25 7h15l6 13-14 33Z" fill="#5edcff" stroke="none" />
          <path d="M4 20h56M16 7l2 13L32 7" stroke="#acfbff" fill="none" />
        </>
      ) : id === "level" ? (
        <path
          d="m32 3 10 15 18 4-13 14 2 18-17-8-17 8 2-18L4 22l18-4Z"
          stroke="#f08a16"
          strokeWidth="4"
        />
      ) : id === "desk" ? (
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
      ) : id === "boost" ? (
        <>
          <path
            d="M8 16h18M3 26h21M6 38h16M9 47h20"
            stroke="#ffb629"
            strokeWidth="4"
          />
          <path d="M30 3h13v6H30Zm3 6h7v7h-7Z" />
          <circle cx="36" cy="33" r="22" />
          <circle cx="36" cy="33" r="18" fill="#fff6dc" />
          <path
            d="M36 19v3m14 11h-3M22 33h3m11 14v-3m0-11 9-9"
            strokeWidth="2.5"
          />
          <circle cx="36" cy="33" r="2" fill="#ef5534" />
        </>
      ) : id === "coffee" ? (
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
      ) : id === "pizza" ? (
        <>
          <path d="M5 53 24 6Q52 5 59 34Z" fill="#ffcc57" />
          <path d="M21 12Q47 11 54 36l7-3Q50 2 24 5Z" fill="#db8131" />
          {[
            [22, 37],
            [30, 22],
            [41, 31],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="5" fill="#df4823" />
          ))}
        </>
      ) : (
        <>
          <path
            d="M22 14 16 3l14 3L40 2l-3 13Q75 55 30 55T22 14Z"
            fill="#e0b374"
          />
          <path
            d="M19 15h21m-5 12H25v7h10v7H25m5-18v22"
            strokeWidth="3"
            fill="none"
          />
        </>
      )}
    </svg>
  );
}
