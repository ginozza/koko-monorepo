/**
 * KokoLogo — fantasma chibi con birrete de graduación.
 * Acepta className para controlar tamaño (e.g. "h-6 w-6", "h-5 w-5").
 */
const KokoLogo = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg
    width="200"
    height="200"
    viewBox="0 0 200 200"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Koko logo"
  >
    <g transform="rotate(-4 100 105)">
      {/* Cuerpo del fantasma */}
      <path
        d="M54,118
           C50,72 68,38 101,40
           C132,42 150,74 146,120
           C145,132 150,146 144,159
           C141,166 133,165 129,158
           L120,147
           C116,155 108,158 103,151
           C99,158 90,156 87,148
           L76,160
           C71,167 62,165 60,157
           C56,146 58,131 54,118 Z"
        fill="#FFFFFF"
        stroke="#2A2A32"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Ojos */}
      <path
        d="M72,108 C72,101 78,96 84,97 C90,98 94,104 93,111 C92,118 85,121 79,118 C74,116 72,112 72,108 Z"
        fill="#2A2A32"
      />
      <path
        d="M110,105 C110,99 116,95 122,97 C128,99 131,105 129,112 C127,118 120,120 115,116 C111,113 110,109 110,105 Z"
        fill="#2A2A32"
      />
    </g>
    {/* Birrete ladeado */}
    <g transform="rotate(-10 100 45)">
      <path
        d="M84,42 C84,35 90,30 100,30 C110,30 116,35 116,42 C116,49 110,53 100,53 C90,53 84,49 84,42 Z"
        fill="#2A2A32"
      />
      <polygon points="100,8 150,32 100,56 50,32" fill="#2A2A32" />
      <circle cx="100" cy="32" r="3" fill="#FFFFFF" />
      <path
        d="M100,32 C112,38 118,46 116,54"
        stroke="#2A2A32"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="117" cy="57" r="4.5" fill="#2A2A32" />
    </g>
  </svg>
);

export default KokoLogo;
