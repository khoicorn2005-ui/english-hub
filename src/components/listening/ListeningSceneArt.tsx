import type { ListeningSceneId } from '../../types/listening'

interface ListeningSceneArtProps {
  sceneId: ListeningSceneId
  imageUrl?: string
  alt: string
  compact?: boolean
}

function LaptopDeskScene() {
  return (
    <g>
      {/* Wall & Floor background */}
      <rect x="0" y="0" width="640" height="260" fill="var(--bg-subtle)" />
      <rect x="0" y="260" width="640" height="100" fill="var(--bg-page)" />
      <line
        x1="0"
        y1="260"
        x2="640"
        y2="260"
        stroke="var(--border-subtle)"
        strokeWidth="2"
      />

      {/* Daylight Window on left */}
      <g>
        <rect
          x="36"
          y="28"
          width="176"
          height="168"
          rx="10"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="3"
        />
        <rect
          x="48"
          y="40"
          width="70"
          height="144"
          rx="4"
          fill="var(--accent-soft)"
          opacity="0.85"
        />
        <rect
          x="128"
          y="40"
          width="72"
          height="144"
          rx="4"
          fill="var(--accent-soft)"
          opacity="0.7"
        />
        {/* Soft daylight diagonal rays */}
        <polygon
          points="54,48 92,48 64,180 48,180"
          fill="var(--bg-card)"
          opacity="0.35"
        />
        <polygon
          points="136,48 168,48 144,180 128,180"
          fill="var(--bg-card)"
          opacity="0.3"
        />
        {/* Window sill */}
        <rect
          x="28"
          y="194"
          width="192"
          height="10"
          rx="4"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />
      </g>

      {/* Minimalist wall shelf with small framed picture on right wall */}
      <rect
        x="466"
        y="52"
        width="106"
        height="72"
        rx="8"
        fill="var(--bg-card)"
        stroke="var(--border-subtle)"
        strokeWidth="2.5"
      />
      <rect
        x="480"
        y="66"
        width="78"
        height="44"
        rx="4"
        fill="var(--bg-subtle)"
      />
      <path
        d="M486 102 L506 82 L524 96 L540 78 L554 102 Z"
        fill="var(--accent-primary)"
        opacity="0.35"
      />
      <circle cx="536" cy="76" r="6" fill="#D97706" opacity="0.45" />

      {/* Ergonomic Office Chair behind seated employee */}
      <g>
        <rect
          x="248"
          y="162"
          width="100"
          height="94"
          rx="22"
          fill="#475569"
          opacity="0.85"
        />
        <rect
          x="258"
          y="172"
          width="80"
          height="74"
          rx="16"
          fill="#64748B"
          opacity="0.55"
        />
        <rect x="292" y="256" width="12" height="62" rx="4" fill="#475569" />
        <path
          d="M254 322 L298 312 L342 322"
          stroke="#475569"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Seated Employee (Woman) */}
      <g>
        {/* Hair back */}
        <ellipse cx="298" cy="116" rx="34" ry="38" fill="#334155" />
        {/* Neck */}
        <rect x="290" y="142" width="16" height="16" rx="6" fill="#E8B896" />
        {/* Head */}
        <circle cx="298" cy="114" r="26" fill="#F1C7A5" />
        {/* Neat dark bob hair */}
        <path
          d="M270 112 C270 84 326 84 326 112 C320 96 286 92 270 112 Z"
          fill="#1E293B"
        />
        <path
          d="M270 110 C268 126 274 138 282 140 L282 114 Z"
          fill="#1E293B"
        />
        <path
          d="M326 110 C328 126 322 138 314 140 L314 114 Z"
          fill="#1E293B"
        />
        {/* Calm focused eyes & gentle smile */}
        <circle cx="289" cy="115" r="2.2" fill="#1E293B" />
        <circle cx="307" cy="115" r="2.2" fill="#1E293B" />
        <path
          d="M292 126 Q298 130 304 126"
          stroke="#9A5B44"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Collared Teal Shirt Torso */}
        <path
          d="M244 226 C246 176 268 156 298 156 C328 156 350 176 352 226 Z"
          fill="var(--accent-primary)"
        />
        {/* White collar detail */}
        <polygon points="286,156 298,174 310,156" fill="var(--bg-card)" />
        {/* Shoulders & Arms reaching forward to type on laptop */}
        <path
          d="M254 182 C240 206 248 228 274 232"
          stroke="var(--accent-primary)"
          strokeWidth="20"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M342 182 C356 206 348 228 322 232"
          stroke="var(--accent-primary)"
          strokeWidth="20"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Clean Desk Surface */}
      <g>
        {/* Desk shadow */}
        <ellipse
          cx="320"
          cy="334"
          rx="252"
          ry="12"
          fill="#0F172A"
          opacity="0.08"
        />
        {/* Desk legs */}
        <rect x="92" y="250" width="14" height="84" rx="4" fill="#9A7B5C" />
        <rect x="534" y="250" width="14" height="84" rx="4" fill="#9A7B5C" />
        {/* Desk under-panel */}
        <rect x="92" y="250" width="456" height="16" fill="#B69471" />
        {/* Desk top */}
        <rect
          x="74"
          y="236"
          width="492"
          height="16"
          rx="6"
          fill="#CFAF8B"
          stroke="#9A7B5C"
          strokeWidth="2"
        />
      </g>

      {/* Tidy Notebook & Pen on left of desk */}
      <g>
        <rect
          x="114"
          y="224"
          width="74"
          height="12"
          rx="3"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <rect x="118" y="220" width="66" height="6" rx="2" fill="#0F766E" opacity="0.7" />
        {/* Neat pen resting on notebook */}
        <line
          x1="126"
          y1="218"
          x2="174"
          y2="218"
          stroke="#334155"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Open Laptop in center + Hands typing */}
      <g>
        {/* Laptop base */}
        <rect
          x="236"
          y="226"
          width="132"
          height="10"
          rx="3"
          fill="#94A3B8"
          stroke="#475569"
          strokeWidth="1.5"
        />
        {/* Hands typing on keyboard */}
        <ellipse cx="274" cy="227" rx="11" ry="6" fill="#F1C7A5" />
        <ellipse cx="326" cy="227" rx="11" ry="6" fill="#F1C7A5" />
        {/* Laptop lid angled neatly */}
        <rect
          x="248"
          y="164"
          width="108"
          height="64"
          rx="7"
          fill="#CBD5E1"
          stroke="#475569"
          strokeWidth="2"
        />
        {/* Laptop logo dot on back */}
        <circle cx="302" cy="196" r="6" fill="#94A3B8" />
      </g>

      {/* Ceramic Coffee Mug on right */}
      <g>
        <rect
          x="412"
          y="206"
          width="28"
          height="30"
          rx="5"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />
        <path
          d="M440 212 C450 212 450 228 440 228"
          stroke="var(--border-subtle)"
          strokeWidth="3"
          fill="none"
        />
        {/* Gentle steam lines */}
        <path
          d="M422 200 Q419 194 423 188"
          stroke="var(--text-secondary)"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
          opacity="0.45"
        />
        <path
          d="M431 200 Q434 194 430 188"
          stroke="var(--text-secondary)"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
          opacity="0.45"
        />
      </g>

      {/* Minimalist Desk Lamp + Tiny Succulent Plant on far right */}
      <g>
        {/* Warm soft lamp glow */}
        <polygon
          points="488,166 530,166 544,235 462,235"
          fill="#F59E0B"
          opacity="0.1"
        />
        {/* Lamp base & arm */}
        <rect x="498" y="230" width="38" height="6" rx="3" fill="#475569" />
        <path
          d="M518 230 L526 184 L504 162"
          stroke="#475569"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Lamp shade */}
        <path
          d="M484 168 L516 154 L522 168 Z"
          fill="var(--accent-primary)"
        />
        {/* Tiny potted plant */}
        <rect x="462" y="216" width="24" height="20" rx="4" fill="#C2855A" />
        <ellipse cx="474" cy="212" rx="10" ry="9" fill="#15803D" opacity="0.8" />
        <ellipse cx="466" cy="215" rx="7" ry="6" fill="#22C55E" opacity="0.7" />
        <ellipse cx="482" cy="215" rx="7" ry="6" fill="#16A34A" opacity="0.7" />
      </g>
    </g>
  )
}

function MeetingDocsScene() {
  return (
    <g>
      {/* Conference room wall & floor */}
      <rect x="0" y="0" width="640" height="252" fill="var(--bg-subtle)" />
      <rect x="0" y="252" width="640" height="108" fill="var(--bg-page)" />
      <line
        x1="0"
        y1="252"
        x2="640"
        y2="252"
        stroke="var(--border-subtle)"
        strokeWidth="2"
      />

      {/* Wall-mounted presentation chart board (nobody standing at it) */}
      <g>
        <rect
          x="184"
          y="26"
          width="272"
          height="122"
          rx="10"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="3"
        />
        {/* Board header line */}
        <rect
          x="204"
          y="42"
          width="96"
          height="8"
          rx="4"
          fill="var(--text-secondary)"
          opacity="0.3"
        />
        {/* Simple calm bar chart */}
        <rect
          x="212"
          y="100"
          width="28"
          height="30"
          rx="4"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="252"
          y="82"
          width="28"
          height="48"
          rx="4"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="292"
          y="68"
          width="28"
          height="62"
          rx="4"
          fill="var(--accent-primary)"
          opacity="0.75"
        />
        {/* Side bullet notes on board */}
        <rect
          x="342"
          y="72"
          width="88"
          height="7"
          rx="3.5"
          fill="var(--border-subtle)"
        />
        <rect
          x="342"
          y="90"
          width="70"
          height="7"
          rx="3.5"
          fill="var(--border-subtle)"
        />
        <rect
          x="342"
          y="108"
          width="80"
          height="7"
          rx="3.5"
          fill="var(--border-subtle)"
        />
        {/* Marker tray */}
        <rect x="260" y="148" width="120" height="6" rx="3" fill="#94A3B8" />
      </g>

      {/* Left Colleague (Seated Woman) */}
      <g>
        {/* Chair backrest */}
        <rect x="108" y="176" width="66" height="82" rx="16" fill="#475569" opacity="0.8" />
        {/* Hair & Head */}
        <ellipse cx="176" cy="134" rx="28" ry="30" fill="#334155" />
        <circle cx="182" cy="134" r="23" fill="#F1C7A5" />
        <path
          d="M158 130 C160 108 202 106 204 128 C194 118 172 118 158 130 Z"
          fill="#1E293B"
        />
        <circle cx="192" cy="134" r="2" fill="#1E293B" />
        <path
          d="M188 144 Q194 147 198 143"
          stroke="#9A5B44"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        {/* Torso leaning forward slightly */}
        <path
          d="M134 242 C136 190 156 168 186 168 C212 168 232 188 236 242 Z"
          fill="var(--accent-primary)"
        />
        {/* Arm pointing to documents on table */}
        <path
          d="M198 194 C224 208 244 224 274 234"
          stroke="var(--accent-primary)"
          strokeWidth="18"
          strokeLinecap="round"
          fill="none"
        />
        {/* Hand holding pen pointing at paper */}
        <circle cx="280" cy="235" r="8" fill="#F1C7A5" />
        <line
          x1="280"
          y1="234"
          x2="298"
          y2="240"
          stroke="#1E293B"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Right Colleague (Seated Man) */}
      <g>
        {/* Chair backrest */}
        <rect x="466" y="176" width="66" height="82" rx="16" fill="#475569" opacity="0.8" />
        {/* Head */}
        <circle cx="458" cy="134" r="23" fill="#E8B896" />
        {/* Short neat hair */}
        <path
          d="M435 128 C438 106 480 106 482 130 C474 118 446 118 435 128 Z"
          fill="#1E293B"
        />
        <circle cx="448" cy="134" r="2" fill="#1E293B" />
        <path
          d="M442 143 Q448 147 452 144"
          stroke="#8B4F39"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        {/* Shirt Torso */}
        <path
          d="M404 242 C408 188 428 168 454 168 C484 168 504 190 506 242 Z"
          fill="#475569"
        />
        {/* Arm resting toward documents */}
        <path
          d="M442 194 C416 208 396 224 368 234"
          stroke="#475569"
          strokeWidth="18"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="362" cy="235" r="8" fill="#E8B896" />
      </g>

      {/* Conference Table in Foreground */}
      <g>
        <ellipse
          cx="320"
          cy="336"
          rx="268"
          ry="12"
          fill="#0F172A"
          opacity="0.08"
        />
        {/* Table legs */}
        <rect x="136" y="256" width="16" height="78" rx="4" fill="#64748B" />
        <rect x="488" y="256" width="16" height="78" rx="4" fill="#64748B" />
        {/* Table surface */}
        <rect
          x="84"
          y="238"
          width="472"
          height="20"
          rx="8"
          fill="#CFAF8B"
          stroke="#9A7B5C"
          strokeWidth="2"
        />
      </g>

      {/* Open Folder & Printed Documents in Center of Table */}
      <g>
        {/* Folder base */}
        <polygon
          points="258,242 382,242 394,230 246,230"
          fill="#0F766E"
          opacity="0.85"
        />
        {/* Left & Right Document sheets */}
        <polygon
          points="262,240 318,240 322,222 254,222"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <polygon
          points="322,240 378,240 386,222 326,222"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        {/* Subtle text lines on pages */}
        <line x1="266" y1="229" x2="310" y2="229" stroke="var(--text-secondary)" strokeWidth="2" opacity="0.45" />
        <line x1="266" y1="235" x2="302" y2="235" stroke="var(--text-secondary)" strokeWidth="2" opacity="0.35" />
        <line x1="334" y1="229" x2="374" y2="229" stroke="var(--text-secondary)" strokeWidth="2" opacity="0.45" />
        <line x1="334" y1="235" x2="366" y2="235" stroke="var(--text-secondary)" strokeWidth="2" opacity="0.35" />

        {/* Two neat water glasses on table */}
        <rect
          x="196"
          y="214"
          width="18"
          height="24"
          rx="3"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="426"
          y="214"
          width="18"
          height="24"
          rx="3"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeWidth="1.5"
        />
      </g>
    </g>
  )
}

function CafeReceptionScene() {
  return (
    <g>
      {/* Indoor Cafe Wall & Floor */}
      <rect x="0" y="0" width="640" height="270" fill="var(--bg-subtle)" />
      <rect x="0" y="270" width="640" height="90" fill="var(--bg-page)" />
      <line
        x1="0"
        y1="270"
        x2="640"
        y2="270"
        stroke="var(--border-subtle)"
        strokeWidth="2"
      />

      {/* Hanging Pendant Lights */}
      <g>
        <line x1="164" y1="0" x2="164" y2="42" stroke="var(--text-secondary)" strokeWidth="2" />
        <path d="M144 54 C144 40 184 40 184 54 Z" fill="#B69471" />
        <line x1="476" y1="0" x2="476" y2="42" stroke="var(--text-secondary)" strokeWidth="2" />
        <path d="M456 54 C456 40 496 40 496 54 Z" fill="#B69471" />
      </g>

      {/* Wall Menu Board behind counter */}
      <g>
        <rect
          x="212"
          y="24"
          width="216"
          height="96"
          rx="10"
          fill="#1E293B"
          stroke="#475569"
          strokeWidth="3"
        />
        <text
          x="320"
          y="50"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="14"
          fontWeight="700"
          letterSpacing="2"
        >
          MENU
        </text>
        <line x1="238" y1="60" x2="402" y2="60" stroke="#475569" strokeWidth="1.5" />
        <rect x="242" y="72" width="70" height="6" rx="3" fill="#CBD5E1" opacity="0.8" />
        <rect x="356" y="72" width="38" height="6" rx="3" fill="#2DD4BF" opacity="0.85" />
        <rect x="242" y="88" width="84" height="6" rx="3" fill="#CBD5E1" opacity="0.65" />
        <rect x="356" y="88" width="38" height="6" rx="3" fill="#2DD4BF" opacity="0.7" />
        <rect x="242" y="104" width="60" height="6" rx="3" fill="#CBD5E1" opacity="0.65" />
        <rect x="356" y="104" width="38" height="6" rx="3" fill="#2DD4BF" opacity="0.7" />
      </g>

      {/* Back shelf with neat coffee jars on left */}
      <rect x="44" y="114" width="128" height="8" rx="3" fill="#9A7B5C" />
      <rect x="58" y="84" width="22" height="30" rx="4" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.5" />
      <rect x="90" y="90" width="22" height="24" rx="4" fill="#CFAF8B" stroke="#9A7B5C" strokeWidth="1.5" />
      <rect x="122" y="84" width="22" height="30" rx="4" fill="var(--accent-soft)" stroke="var(--accent-primary)" strokeWidth="1.5" />

      {/* Staff Member (Barista / Receptionist) standing behind counter */}
      <g>
        {/* Head */}
        <circle cx="242" cy="148" r="22" fill="#F1C7A5" />
        <path
          d="M220 142 C222 120 264 120 264 144 C256 134 232 132 220 142 Z"
          fill="#1E293B"
        />
        <circle cx="236" cy="148" r="2" fill="#1E293B" />
        <circle cx="250" cy="148" r="2" fill="#1E293B" />
        <path
          d="M238 157 Q243 161 249 157"
          stroke="#9A5B44"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        {/* Light shirt & Teal Apron */}
        <path
          d="M202 224 C204 184 220 172 242 172 C264 172 280 184 282 224 Z"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <rect x="218" y="182" width="48" height="42" rx="6" fill="var(--accent-primary)" />
        {/* Friendly arm reaching toward cup on counter */}
        <path
          d="M268 192 L302 206"
          stroke="var(--bg-card)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <circle cx="305" cy="207" r="7" fill="#F1C7A5" />
      </g>

      {/* Service Counter */}
      <g>
        {/* Counter body */}
        <rect
          x="52"
          y="214"
          width="368"
          height="104"
          rx="8"
          fill="#CFAF8B"
          stroke="#9A7B5C"
          strokeWidth="2"
        />
        {/* Vertical wooden slats */}
        <line x1="104" y1="226" x2="104" y2="314" stroke="#9A7B5C" strokeWidth="2" opacity="0.45" />
        <line x1="156" y1="226" x2="156" y2="314" stroke="#9A7B5C" strokeWidth="2" opacity="0.45" />
        <line x1="208" y1="226" x2="208" y2="314" stroke="#9A7B5C" strokeWidth="2" opacity="0.45" />
        <line x1="260" y1="226" x2="260" y2="314" stroke="#9A7B5C" strokeWidth="2" opacity="0.45" />
        <line x1="312" y1="226" x2="312" y2="314" stroke="#9A7B5C" strokeWidth="2" opacity="0.45" />
        <line x1="364" y1="226" x2="364" y2="314" stroke="#9A7B5C" strokeWidth="2" opacity="0.45" />
        {/* Counter top slab */}
        <rect
          x="44"
          y="206"
          width="384"
          height="14"
          rx="5"
          fill="var(--bg-card)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />

        {/* Espresso machine on left of counter */}
        <rect x="68" y="156" width="66" height="50" rx="6" fill="#64748B" />
        <rect x="76" y="164" width="50" height="14" rx="3" fill="#CBD5E1" />
        <rect x="92" y="188" width="18" height="18" rx="3" fill="var(--bg-card)" />

        {/* Takeaway coffee cup on counter */}
        <polygon points="316,206 334,206 337,182 313,182" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.5" />
        <rect x="311" y="177" width="28" height="6" rx="2" fill="#475569" />
        <rect x="315" y="191" width="20" height="8" rx="2" fill="var(--accent-primary)" opacity="0.7" />

        {/* Small POS register screen */}
        <rect x="358" y="174" width="44" height="28" rx="4" fill="#334155" />
        <rect x="374" y="200" width="12" height="8" fill="#475569" />
      </g>

      {/* Customer Standing in Front of the Counter (Right Foreground) */}
      <g>
        {/* Floor shadow */}
        <ellipse cx="492" cy="336" rx="42" ry="9" fill="#0F172A" opacity="0.1" />
        {/* Legs (clearly standing upright!) */}
        <rect x="472" y="246" width="16" height="84" rx="7" fill="#334155" />
        <rect x="498" y="246" width="16" height="84" rx="7" fill="#334155" />
        {/* Shoes */}
        <ellipse cx="477" cy="331" rx="13" ry="6" fill="#1E293B" />
        <ellipse cx="503" cy="331" rx="13" ry="6" fill="#1E293B" />

        {/* Coat / Casual Shirt Torso */}
        <path
          d="M454 252 L462 162 C464 148 476 142 492 142 C508 142 520 148 522 162 L530 252 Z"
          fill="#D97706"
          opacity="0.85"
        />
        {/* Arm gesturing politely toward counter */}
        <path
          d="M466 176 L432 198"
          stroke="#D97706"
          strokeWidth="16"
          strokeLinecap="round"
          opacity="0.85"
        />
        <circle cx="428" cy="200" r="7.5" fill="#E8B896" />

        {/* Shoulder Tote Bag */}
        <path
          d="M498 148 L516 210"
          stroke="#57534E"
          strokeWidth="4"
          fill="none"
        />
        <rect
          x="500"
          y="206"
          width="36"
          height="42"
          rx="6"
          fill="#57534E"
        />

        {/* Head facing counter */}
        <circle cx="490" cy="116" r="23" fill="#E8B896" />
        <path
          d="M468 112 C472 88 514 90 514 118 C504 104 478 102 468 112 Z"
          fill="#1E293B"
        />
        <circle cx="478" cy="116" r="2" fill="#1E293B" />
      </g>
    </g>
  )
}

function OfficeStorageScene() {
  return (
    <g>
      {/* Storage Room Corner Wall & Floor (No people, no stairs) */}
      <rect x="0" y="0" width="640" height="270" fill="var(--bg-subtle)" />
      <rect x="0" y="270" width="640" height="90" fill="var(--bg-page)" />
      <line
        x1="0"
        y1="270"
        x2="640"
        y2="270"
        stroke="var(--border-subtle)"
        strokeWidth="2.5"
      />
      {/* Corner vertical accent line */}
      <line
        x1="286"
        y1="0"
        x2="286"
        y2="270"
        stroke="var(--border-subtle)"
        strokeWidth="2"
        opacity="0.7"
      />

      {/* Overhead Minimalist Ceiling Light */}
      <rect x="260" y="0" width="120" height="10" rx="4" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.5" />

      {/* Left Side: Metal Storage Shelving Unit filled with organized folders & boxes */}
      <g>
        {/* Floor shadow */}
        <ellipse cx="144" cy="316" rx="108" ry="8" fill="#0F172A" opacity="0.08" />
        {/* Vertical metal posts */}
        <rect x="46" y="48" width="9" height="266" rx="3" fill="#64748B" />
        <rect x="234" y="48" width="9" height="266" rx="3" fill="#64748B" />
        {/* 4 Horizontal shelves */}
        <rect x="44" y="64" width="200" height="8" rx="2" fill="#475569" />
        <rect x="44" y="138" width="200" height="8" rx="2" fill="#475569" />
        <rect x="44" y="212" width="200" height="8" rx="2" fill="#475569" />
        <rect x="44" y="286" width="200" height="8" rx="2" fill="#475569" />

        {/* Top shelf items: office supply boxes */}
        <rect x="64" y="34" width="56" height="30" rx="4" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.8" />
        <rect x="82" y="45" width="20" height="6" rx="2" fill="var(--accent-primary)" opacity="0.6" />
        <rect x="132" y="28" width="88" height="36" rx="4" fill="#CFAF8B" stroke="#9A7B5C" strokeWidth="1.8" />
        <rect x="160" y="41" width="32" height="8" rx="2" fill="var(--bg-card)" />

        {/* Second shelf: neat archive binders */}
        <rect x="62" y="84" width="18" height="54" rx="2" fill="var(--accent-primary)" />
        <rect x="84" y="84" width="18" height="54" rx="2" fill="#475569" />
        <rect x="106" y="84" width="18" height="54" rx="2" fill="var(--accent-primary)" opacity="0.7" />
        <rect x="128" y="84" width="18" height="54" rx="2" fill="#64748B" />
        <rect x="160" y="96" width="62" height="42" rx="4" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.8" />
        <rect x="176" y="112" width="30" height="8" rx="2" fill="var(--accent-soft)" />

        {/* Third shelf: paper reams & supply crate */}
        <rect x="62" y="166" width="76" height="46" rx="4" fill="#CFAF8B" stroke="#9A7B5C" strokeWidth="1.8" />
        <rect x="84" y="182" width="32" height="10" rx="2" fill="var(--bg-card)" />
        <rect x="150" y="184" width="72" height="14" rx="2" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.5" />
        <rect x="150" y="198" width="72" height="14" rx="2" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="1.5" />

        {/* Bottom shelf: storage bins */}
        <rect x="62" y="236" width="76" height="50" rx="5" fill="#475569" opacity="0.85" />
        <rect x="86" y="252" width="28" height="8" rx="3" fill="var(--bg-card)" opacity="0.7" />
        <rect x="148" y="236" width="76" height="50" rx="5" fill="var(--accent-primary)" opacity="0.8" />
        <rect x="172" y="252" width="28" height="8" rx="3" fill="var(--bg-card)" opacity="0.85" />
      </g>

      {/* Right Side: Clearly CLOSED Storage Door */}
      <g>
        {/* Outer Door Frame */}
        <rect
          x="456"
          y="46"
          width="136"
          height="232"
          rx="6"
          fill="var(--bg-card)"
          stroke="#64748B"
          strokeWidth="3"
        />
        {/* Closed Door Leaf */}
        <rect
          x="466"
          y="56"
          width="116"
          height="218"
          rx="3"
          fill="var(--bg-page)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />
        {/* Door inset panels (reinforces closed door visual) */}
        <rect
          x="482"
          y="74"
          width="84"
          height="82"
          rx="4"
          fill="var(--bg-subtle)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <rect
          x="482"
          y="174"
          width="84"
          height="82"
          rx="4"
          fill="var(--bg-subtle)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        {/* Door handle (closed latch) */}
        <circle cx="480" cy="166" r="5" fill="#475569" />
        <rect x="476" y="163" width="18" height="6" rx="3" fill="#475569" />

        {/* Small clean wall sign above door */}
        <rect
          x="494"
          y="20"
          width="60"
          height="18"
          rx="4"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="508"
          y="27"
          width="32"
          height="4"
          rx="2"
          fill="var(--accent-primary)"
        />
      </g>

      {/* Center-Right: 3 Sturdy Cardboard Boxes Stacked Next to the Closed Door */}
      <g>
        {/* Floor shadow under boxes */}
        <ellipse cx="378" cy="316" rx="72" ry="9" fill="#0F172A" opacity="0.11" />

        {/* Bottom Cardboard Box */}
        <rect
          x="314"
          y="236"
          width="124"
          height="78"
          rx="5"
          fill="#D4A373"
          stroke="#9A6B43"
          strokeWidth="2"
        />
        {/* Packing tape strip */}
        <rect x="364" y="236" width="24" height="18" fill="#E9C7A1" opacity="0.9" />
        {/* White shipping label */}
        <rect x="328" y="258" width="34" height="22" rx="3" fill="var(--bg-card)" />
        <line x1="334" y1="266" x2="356" y2="266" stroke="#94A3B8" strokeWidth="2" />
        <line x1="334" y1="273" x2="350" y2="273" stroke="#94A3B8" strokeWidth="2" />

        {/* Middle Cardboard Box */}
        <rect
          x="324"
          y="170"
          width="106"
          height="66"
          rx="5"
          fill="#C99665"
          stroke="#8C5E39"
          strokeWidth="2"
        />
        <rect x="366" y="170" width="22" height="16" fill="#E6BE94" opacity="0.9" />
        <rect x="338" y="190" width="30" height="18" rx="3" fill="var(--bg-card)" />
        <line x1="343" y1="197" x2="362" y2="197" stroke="#94A3B8" strokeWidth="2" />
        <line x1="343" y1="203" x2="356" y2="203" stroke="#94A3B8" strokeWidth="2" />

        {/* Top Cardboard Box */}
        <rect
          x="338"
          y="116"
          width="82"
          height="54"
          rx="5"
          fill="#DDB185"
          stroke="#9A6B43"
          strokeWidth="2"
        />
        <rect x="370" y="116" width="18" height="14" fill="#F2D7B9" opacity="0.9" />
        <rect x="350" y="134" width="24" height="14" rx="2" fill="var(--bg-card)" />
      </g>
    </g>
  )
}

export function ListeningSceneArt({
  sceneId,
  imageUrl,
  alt,
  compact = false,
}: ListeningSceneArtProps) {
  if (imageUrl && imageUrl.trim().length > 0) {
    return (
      <div
        className={[
          'w-full overflow-hidden bg-subtle',
          compact ? 'aspect-[16/9]' : 'aspect-[16/9] rounded-xl',
        ].join(' ')}
      >
        <img
          src={imageUrl}
          alt={alt}
          width={640}
          height={360}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
    )
  }

  return (
    <div
      className={[
        'w-full overflow-hidden bg-subtle',
        compact ? 'aspect-[16/9]' : 'aspect-[16/9] rounded-xl',
      ].join(' ')}
    >
      <svg
        viewBox="0 0 640 360"
        width="640"
        height="360"
        role="img"
        aria-label={alt}
        className="block h-full w-full"
      >
        {sceneId === 'laptop-desk' ? (
          <LaptopDeskScene />
        ) : sceneId === 'meeting-docs' ? (
          <MeetingDocsScene />
        ) : sceneId === 'cafe-reception' ? (
          <CafeReceptionScene />
        ) : (
          <OfficeStorageScene />
        )}
      </svg>
    </div>
  )
}
