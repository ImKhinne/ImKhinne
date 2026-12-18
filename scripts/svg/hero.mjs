import { PALETTE as P, FONT, escapeXml, terminalFrame } from "./theme.mjs";

function num(value) {
  return Number(value) || 0;
}

function profileStats(data) {
  const repos = Array.isArray(data.repos) ? data.repos : [];
  const owned = repos.filter((repo) => !repo.fork);
  const stars = owned.reduce((sum, repo) => sum + num(repo.stargazers_count), 0);
  const forks = owned.reduce((sum, repo) => sum + num(repo.forks_count), 0);
  const languages = {};
  for (const repo of owned) {
    const map = data.languages?.[repo.name] || {};
    for (const [name, bytes] of Object.entries(map)) {
      languages[name] = (languages[name] || 0) + num(bytes);
    }
  }
  const totalBytes = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0);
  const ranked = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({ name, pct: totalBytes ? (bytes / totalBytes) * 100 : 0 }));
  const top = ranked.slice(0, 3);
  const restPct = ranked.slice(3).reduce((sum, item) => sum + item.pct, 0);
  if (restPct > 0.05) top.push({ name: "Other", pct: restPct });
  return {
    contributions: num(data.contributions?.total),
    publicRepos: num(data.user?.public_repos),
    stars,
    forks,
    stack: top,
  };
}

function emblem(cx, cy) {
  const wave1 =
    "M162 214 C178 202 194 226 210 214 S242 202 258 214 S278 224 282 214";
  const wave2 =
    "M174 228 C188 218 200 238 214 228 S242 218 254 228 S266 236 270 228";
  return `<g>
    <circle cx="${cx}" cy="${cy}" r="76" fill="#06111f" stroke="${P.border}" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="#0c4a6e" stroke-width="1.5" stroke-dasharray="4 6"/>
    <circle cx="${cx}" cy="${cy}" r="48" fill="none" stroke="${P.primary}" stroke-width="1.5" opacity="0.55"/>
    <path d="M${cx} ${cy} L${cx} ${cy - 72} A72 72 0 0 1 ${cx + 62} ${cy - 36} Z" fill="url(#sonarSweep)" class="pulse"/>
    <circle cx="${cx}" cy="${cy}" r="4" fill="${P.glow}"/>
    <path d="${wave1}" fill="none" stroke="${P.highlight}" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
    <path d="${wave2}" fill="none" stroke="${P.primary}" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
    <path d="M212 152 L224 162 L212 172" fill="none" stroke="${P.text}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="229" y="167" width="14" height="5" rx="2.5" fill="${P.glow}"/>
  </g>`;
}

function metricTile(x, y, prefix, label, value) {
  const w = 188;
  const h = 100;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${P.canvas}" stroke="${P.border}" stroke-width="1.5"/>
    <text x="${x + 16}" y="${y + 23}" font-size="13" letter-spacing="1.2" fill="${P.muted}">${escapeXml(prefix)}</text>
    <text x="${x + 16}" y="${y + 42}" font-size="17" fill="${P.muted}">${escapeXml(label)}</text>
    <text x="${x + 16}" y="${y + 86}" font-size="42" font-weight="700" fill="${P.highlight}">${escapeXml(value)}</text>
  </g>`;
}

function stackPanel(x, y, stats) {
  const barX = x + 16;
  const barY = y + 276;
  const barW = 388;
  const colors = [P.highlight, P.primary, P.glow, P.muted];
  const items = stats.stack;
  const gap = 4;
  const usable = barW - gap * Math.max(items.length - 1, 0);
  let cursor = barX;
  const segments = items
    .map((item, index) => {
      const width = Math.max((usable * item.pct) / 100, 1);
      const rect = `<rect x="${cursor.toFixed(1)}" y="${barY}" width="${width.toFixed(1)}" height="22" rx="4" fill="${colors[index % colors.length]}"/>`;
      cursor += width + gap;
      return rect;
    })
    .join("");
  const legend = items
    .map((item, index) => {
      const lineY = 406 + index * 26;
      const color = colors[index % colors.length];
      return `<g>
        <circle cx="${x + 22}" cy="${lineY - 6}" r="5" fill="${color}"/>
        <text x="${x + 38}" y="${lineY}" font-size="19" fill="${P.text}">${escapeXml(item.name)}</text>
        <text x="${x + 404}" y="${lineY}" font-size="19" text-anchor="end" fill="${P.muted}">${item.pct.toFixed(1)}%</text>
      </g>`;
    })
    .join("");
  return `<g>
    <rect x="${x}" y="${y}" width="420" height="402" rx="14" fill="#071322" stroke="${P.border}" stroke-width="1.5"/>
    ${metricTile(x + 16, y + 16, "TOTAL", "CONTRIBUTIONS", String(stats.contributions))}
    ${metricTile(x + 216, y + 16, "PUBLIC", "REPOS", String(stats.publicRepos))}
    ${metricTile(x + 16, y + 128, "TOTAL", "STARS", String(stats.stars))}
    ${metricTile(x + 216, y + 128, "TOTAL", "FORKS", String(stats.forks))}
    <text x="${barX}" y="${y + 262}" font-size="19" letter-spacing="1" fill="${P.muted}">STACK SPECTRUM</text>
    <rect x="${barX}" y="${barY}" width="${barW}" height="22" rx="11" fill="#0c2034"/>
    ${segments}
    ${legend}
  </g>`;
}

export function renderHero(data) {
  const stats = profileStats(data);
  const name = data.user?.name || data.user?.login || "Khinne";
  const login = data.user?.login || "ImKhinne";
  const synced = String(data.generatedAt || "").slice(0, 10) || "unknown";
  const panel = stackPanel(424, 76, stats);
  const inner = `<defs>
    <radialGradient id="sonarGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${P.highlight}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${P.canvas}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sonarSweep" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${P.glow}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${P.primary}" stop-opacity="0"/>
    </linearGradient>
    <style>
      @keyframes pulse { 0%, 100% { opacity: 0.35; } 50% { opacity: 0.95; } }
      .pulse { animation: pulse 3.2s ease-in-out infinite; }
    </style>
  </defs>
  <rect x="36" y="76" width="372" height="402" rx="14" fill="#071322" stroke="${P.border}" stroke-width="1.5"/>
  <circle cx="222" cy="172" r="108" fill="url(#sonarGlow)"/>
  ${emblem(222, 172)}
  <text x="222" y="292" font-size="52" font-weight="700" text-anchor="middle" fill="${P.text}">${escapeXml(name)}</text>
  <text x="222" y="326" font-size="24" text-anchor="middle" fill="${P.highlight}">(${escapeXml(login)})</text>
  <text x="222" y="370" font-size="21" text-anchor="middle" fill="${P.muted}">Independent developer</text>
  <text x="222" y="396" font-size="21" text-anchor="middle" fill="${P.muted}">WhatsApp bot + web tools</text>
  <text x="222" y="422" font-size="21" text-anchor="middle" fill="${P.muted}">SSH on mobile</text>
  ${panel}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 546" width="100%" role="img" aria-label="Deep Ocean terminal profile dashboard for ${escapeXml(name)}">
${terminalFrame(880, 546, "hero --dashboard", "LIVE", `deep-ocean terminal / api.github.com / synced ${synced}`, inner)}
</svg>
`;
}
