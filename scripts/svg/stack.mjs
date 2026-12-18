import { PALETTE as P, escapeXml, terminalFrame } from "./theme.mjs";

function syncedDate(data) {
  return String(data.generatedAt || "").slice(0, 10) || "unknown";
}

function iconBox(x, y) {
  return {
    open: `<g transform="translate(${x} ${y})"><rect width="44" height="44" rx="10" fill="${P.canvas}" stroke="${P.border}" stroke-width="1.5"/>`,
    close: `</g>`,
  };
}

function stackIcon(kind, x, y) {
  const box = iconBox(x, y);
  if (kind === "rust") {
    return `${box.open}<path d="M22 6 L36 14 V30 L22 38 L8 30 V14 Z" fill="none" stroke="${P.highlight}" stroke-width="2.5"/><circle cx="22" cy="22" r="5" fill="${P.glow}"/>${box.close}`;
  }
  if (kind === "bot") {
    return `${box.open}<rect x="8" y="13" width="28" height="22" rx="8" fill="none" stroke="${P.highlight}" stroke-width="2.5"/><line x1="22" y1="13" x2="22" y2="7" stroke="${P.glow}" stroke-width="2.5"/><circle cx="22" cy="6" r="2.5" fill="${P.glow}"/><circle cx="16" cy="24" r="2.5" fill="${P.text}"/><circle cx="28" cy="24" r="2.5" fill="${P.text}"/>${box.close}`;
  }
  if (kind === "db") {
    return `${box.open}<ellipse cx="22" cy="12" rx="14" ry="6" fill="none" stroke="${P.highlight}" stroke-width="2.5"/><path d="M8 12 V32 C8 36 36 36 36 32 V12" fill="none" stroke="${P.highlight}" stroke-width="2.5"/><path d="M8 22 C8 26 36 26 36 22" fill="none" stroke="${P.glow}" stroke-width="2.5"/>${box.close}`;
  }
  return `${box.open}<rect x="11" y="5" width="22" height="34" rx="5" fill="none" stroke="${P.highlight}" stroke-width="2.5"/><path d="M17 20 L21 24 L17 28" fill="none" stroke="${P.glow}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="23" y="27" width="6" height="2.5" rx="1.2" fill="${P.glow}"/>${box.close}`;
}

function stackCard(card) {
  const { x, y, accent, icon, title, lines } = card;
  const w = 388;
  const h = 188;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#071322" stroke="${P.border}" stroke-width="1.5"/>
    <rect x="${x + 1}" y="${y + 26}" width="3" height="38" rx="1.5" fill="${accent}"/>
    ${stackIcon(icon, x + w - 64, y + 18)}
    <text x="${x + 22}" y="${y + 44}" font-size="25" font-weight="700" fill="${P.text}">${escapeXml(title)}</text>
    <text x="${x + 22}" y="${y + 88}" font-size="19" fill="${P.muted}">${escapeXml(lines[0])}</text>
    <text x="${x + 22}" y="${y + 116}" font-size="19" fill="${P.muted}">${escapeXml(lines[1])}</text>
    <text x="${x + 22}" y="${y + 144}" font-size="19" fill="${P.muted}">${escapeXml(lines[2])}</text>
  </g>`;
}

export function renderStackTree(data) {
  const synced = syncedDate(data);
  const cards = [
    {
      x: 40,
      y: 172,
      accent: P.highlight,
      icon: "rust",
      title: "Rust / Systems",
      lines: ["khinne-rs bot engine", "compile-time plugins", "SHA-256 launcher"],
    },
    {
      x: 452,
      y: 172,
      accent: P.primary,
      icon: "bot",
      title: "JS / Node.js + Bot",
      lines: ["alyaoffcid / animehub", "archivetune / donghive", "Node.js ESM scrapers"],
    },
    {
      x: 40,
      y: 400,
      accent: P.glow,
      icon: "db",
      title: "Web / Database",
      lines: ["SQLite + REST APIs", "templateviral / wibuku", "catalog + media tools"],
    },
    {
      x: 452,
      y: 400,
      accent: P.muted,
      icon: "termux",
      title: "Android / Termux",
      lines: ["SSH on mobile", "Termux toolchain", "Android dev shell"],
    },
  ];
  const connectors = `<line x1="440" y1="134" x2="440" y2="154" stroke="${P.border}" stroke-width="2"/>
  <line x1="234" y1="154" x2="646" y2="154" stroke="${P.border}" stroke-width="2"/>
  <line x1="234" y1="154" x2="234" y2="172" stroke="${P.border}" stroke-width="2"/>
  <line x1="646" y1="154" x2="646" y2="172" stroke="${P.border}" stroke-width="2"/>
  <line x1="234" y1="360" x2="234" y2="400" stroke="${P.border}" stroke-width="2"/>
  <line x1="646" y1="360" x2="646" y2="400" stroke="${P.border}" stroke-width="2"/>
  <circle cx="440" cy="154" r="4" fill="${P.highlight}"/>
  <circle cx="234" cy="172" r="3.5" fill="${P.glow}"/>
  <circle cx="646" cy="172" r="3.5" fill="${P.glow}"/>
  <circle cx="234" cy="400" r="3.5" fill="${P.glow}"/>
  <circle cx="646" cy="400" r="3.5" fill="${P.glow}"/>`;
  const root = `<g>
    <rect x="290" y="82" width="300" height="52" rx="26" fill="${P.canvas}" stroke="${P.highlight}" stroke-width="1.5"/>
    <circle cx="314" cy="108" r="4.5" fill="${P.glow}"/>
    <text x="446" y="115" font-size="19" text-anchor="middle" fill="${P.text}">khinne@ocean-node:~$</text>
  </g>`;
  const inner = `${root}
  ${connectors}
  ${cards.map(stackCard).join("\n  ")}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 680" width="100%" role="img" aria-label="Stack tree for ${escapeXml(data.user?.login || "ImKhinne")}">
${terminalFrame(880, 680, "tree /opt/stack --depth=2", "STACK", `stack map / synced ${synced}`, inner)}
</svg>
`;
}

export function renderCredits(data) {
  const synced = syncedDate(data);
  const name = data.user?.name || "Khinne";
  const login = data.user?.login || "ImKhinne";
  const rows = [
    ["DATA", "GitHub REST + GraphQL snapshot"],
    ["ASSETS", "Original SVG vectors / no photos"],
    ["SYNC", "Node.js ESM generator + GitHub Actions daily"],
  ];
  const rowsMarkup = rows
    .map(
      ([label, value], index) => `<g>
        <text x="56" y="${190 + index * 30}" font-size="15" letter-spacing="1.5" fill="${P.glow}">${escapeXml(label)}</text>
        <text x="170" y="${190 + index * 30}" font-size="19" fill="${P.text}">${escapeXml(value)}</text>
      </g>`,
    )
    .join("\n  ");
  const inner = `<text x="56" y="110" font-size="34" font-weight="700" fill="${P.text}">${escapeXml(name)} (${escapeXml(login)})</text>
  <text x="56" y="142" font-size="19" fill="${P.muted}">independent developer / WhatsApp bot + web tools</text>
  <line x1="56" y1="158" x2="824" y2="158" stroke="${P.border}" stroke-width="1.5"/>
  ${rowsMarkup}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 340" width="100%" role="img" aria-label="Credits for ${escapeXml(name)}">
${terminalFrame(880, 340, "cat /etc/credits", "CREDITS", `clean text slots / synced ${synced}`, inner)}
</svg>
`;
}
