import { PALETTE as P, escapeXml, terminalFrame } from "./theme.mjs";

function num(value) {
  return Number(value) || 0;
}

function flattenWeeks(data) {
  const weeks = Array.isArray(data.contributions?.weeks) ? data.contributions.weeks : [];
  return weeks.map((week) =>
    (week.days || []).map((day) => ({
      date: String(day.date),
      count: num(day.contributionCount ?? day.count),
    })),
  );
}

function syncedDate(data) {
  return String(data.generatedAt || "").slice(0, 10) || "unknown";
}

function levelPalette(count, max) {
  const t = max > 0 ? count / max : 0;
  if (t >= 0.75) return { top: "#48cae4", left: "#2ba6c4", right: "#1b7f9b" };
  if (t >= 0.5) return { top: "#00b4d8", left: "#008fb0", right: "#006b86" };
  if (t >= 0.25) return { top: "#0077b6", left: "#005d91", right: "#00456e" };
  return { top: "#0c4a6e", left: "#083a57", right: "#052b42" };
}

export function renderIsometric(data) {
  const weeks = flattenWeeks(data);
  const days = weeks.flat();
  const counts = days.map((day) => day.count);
  const max = Math.max(0, ...counts);
  const total = num(data.contributions?.total) || counts.reduce((sum, count) => sum + count, 0);
  const active = counts.filter((count) => count > 0).length;
  const synced = syncedDate(data);
  const cols = weeks.length;
  const rows = 7;
  const dx = 11;
  const dy = 5.5;
  const originX = 187;
  const originY = 190;
  const maxH = 84;
  const minH = 12;
  const heightOf = (count) =>
    count > 0 ? minH + Math.sqrt(count / Math.max(max, 1)) * (maxH - minH) : 0;

  const pillars = [];
  for (let col = 0; col < cols; col++) {
    const week = weeks[col];
    for (let row = 0; row < rows; row++) {
      const day = week[row];
      if (!day) continue;
      const count = day.count;
      const baseX = originX + col * dx - row * dx;
      const baseY = originY + col * dy + row * dy;
      const h = heightOf(count);
      pillars.push({ col, row, count, baseX, baseY, h });
    }
  }
  pillars.sort((a, b) => a.col + a.row - (b.col + b.row));

  const shapes = pillars
    .map(({ count, baseX: x, baseY, h }) => {
      const topY = baseY - h;
      if (count <= 0) {
        return `<path d="M${x} ${topY - dy} L${x + dx} ${topY} L${x} ${topY + dy} L${x - dx} ${topY} Z" fill="#0a1c2e" stroke="#143350" stroke-width="0.6"/>`;
      }
      const c = levelPalette(count, max);
      const top = `M${x} ${topY - dy} L${x + dx} ${topY} L${x} ${topY + dy} L${x - dx} ${topY} Z`;
      const left = `M${x - dx} ${topY} L${x} ${topY + dy} L${x} ${baseY + dy} L${x - dx} ${baseY} Z`;
      const right = `M${x} ${topY + dy} L${x + dx} ${topY} L${x + dx} ${baseY} L${x} ${baseY + dy} Z`;
      return `<path d="${left}" fill="${c.left}" stroke="#040b16" stroke-width="0.5"/><path d="${right}" fill="${c.right}" stroke="#040b16" stroke-width="0.5"/><path d="${top}" fill="${c.top}" stroke="#040b16" stroke-width="0.5"/>`;
    })
    .join("");

  const bin1 = Math.max(1, Math.floor(max * 0.25));
  const bin2 = Math.max(bin1, Math.floor(max * 0.5));
  const bin3 = Math.max(bin2, Math.floor(max * 0.75));
  const legendItems = [
    { label: "0", color: "#0a1c2e" },
    { label: `1-${bin1}`, color: "#0c4a6e" },
    { label: `${Math.min(bin1 + 1, bin2)}-${bin2}`, color: "#0077b6" },
    { label: `${Math.min(bin2 + 1, bin3)}-${bin3}`, color: "#00b4d8" },
    { label: `${Math.min(bin3 + 1, max)}-${max}`, color: "#48cae4" },
  ];
  const legend = legendItems
    .map((item, index) => {
      const x = 180 + index * 118;
      const label = max > 0 ? item.label : index === 0 ? "0" : "-";
      return `<g>
        <rect x="${x}" y="526" width="18" height="12" rx="3" fill="${item.color}" stroke="#193957" stroke-width="0.8"/>
        <text x="${x + 26}" y="538" font-size="16" fill="${P.muted}">${escapeXml(label)}</text>
      </g>`;
    })
    .join("");

  const inner = `<text x="40" y="88" font-size="18" fill="${P.muted}">TOTAL ${total} CONTRIBUTIONS / PEAK ${max} / ${active} ACTIVE DAYS</text>
  <text x="840" y="88" font-size="16" text-anchor="end" fill="${P.muted}">SQRT HEIGHT</text>
  ${shapes}
  ${legend}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 600" width="100%" role="img" aria-label="Isometric contribution depth pillars for ${escapeXml(data.user?.login || "ImKhinne")}">
${terminalFrame(880, 600, "contrib --isometric --depth=sqrt", "ISO-DEPTH", `bathymetry pillars / synced ${synced}`, inner)}
</svg>
`;
}

export function renderHeatmap(data) {
  const weeks = flattenWeeks(data);
  const days = weeks.flat();
  const counts = days.map((day) => day.count);
  const max = Math.max(0, ...counts);
  const total = num(data.contributions?.total) || counts.reduce((sum, count) => sum + count, 0);
  const active = counts.filter((count) => count > 0).length;
  const synced = syncedDate(data);
  const rangeStart = days[0]?.date || "unknown";
  const rangeEnd = days[days.length - 1]?.date || "unknown";
  const x0 = 48;
  const y0 = 120;
  const cell = 12;
  const gap = 3;
  const step = cell + gap;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const levelColor = (count) => {
    if (count <= 0) return "#0b1d30";
    const t = max > 0 ? count / max : 0;
    if (t >= 0.75) return "#48cae4";
    if (t >= 0.4) return "#00b4d8";
    if (t >= 0.15) return "#0077b6";
    return "#0c4a6e";
  };

  const cells = [];
  const monthLabels = [];
  let lastMonth = -1;
  for (let col = 0; col < weeks.length; col++) {
    const week = weeks[col];
    const firstDate = week[0]?.date || week.find(Boolean)?.date;
    if (firstDate) {
      const month = Number(firstDate.slice(5, 7)) - 1;
      if (month !== lastMonth) {
        monthLabels.push(
          `<text x="${x0 + col * step}" y="${y0 - 12}" font-size="14" fill="${P.muted}">${months[month]}</text>`,
        );
        lastMonth = month;
      }
    }
    for (let row = 0; row < 7; row++) {
      const day = week[row];
      if (!day) continue;
      const color = levelColor(day.count);
      cells.push(
        `<rect x="${x0 + col * step}" y="${y0 + row * step}" width="${cell}" height="${cell}" rx="3" fill="${color}"/>`,
      );
    }
  }
  const weekdayLabels = [
    { row: 1, label: "M" },
    { row: 3, label: "W" },
    { row: 5, label: "F" },
  ]
    .map(
      (item) =>
        `<text x="38" y="${y0 + item.row * step + 10}" font-size="14" text-anchor="end" fill="${P.muted}">${item.label}</text>`,
    )
    .join("");
  const legendColors = ["#0b1d30", "#0c4a6e", "#0077b6", "#00b4d8", "#48cae4"];
  const legend = legendColors
    .map(
      (color, index) =>
        `<rect x="${48 + index * 16}" y="234" width="12" height="12" rx="3" fill="${color}"/>`,
    )
    .join("");
  const inner = `<text x="40" y="90" font-size="19" fill="${P.text}">${total} contributions / ${rangeStart} -> ${rangeEnd}</text>
  <text x="840" y="90" font-size="17" text-anchor="end" fill="${P.muted}">${active} active days / ${weeks.length} weeks</text>
  ${weekdayLabels}
  ${monthLabels.join("")}
  ${cells.join("")}
  ${legend}
  <text x="${48 + 5 * 16 + 4}" y="245" font-size="14" fill="${P.muted}">LESS</text>
  <text x="${48 + 5 * 16 + 44}" y="245" font-size="14" fill="${P.muted}">MORE</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 320" width="100%" role="img" aria-label="Contribution heatmap for ${escapeXml(data.user?.login || "ImKhinne")}">
${terminalFrame(880, 320, "ls /sys/ocean/contributions --heatmap", "HEATMAP", `contribution calendar / synced ${synced}`, inner)}
</svg>
`;
}
