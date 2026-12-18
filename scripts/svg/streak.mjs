import { PALETTE as P, escapeXml, terminalFrame } from "./theme.mjs";

function num(value) {
  return Number(value) || 0;
}

function flattenDays(data) {
  const weeks = Array.isArray(data.contributions?.weeks) ? data.contributions.weeks : [];
  const days = [];
  for (const week of weeks) {
    for (const day of week.days || []) {
      days.push({ date: String(day.date), count: num(day.contributionCount ?? day.count) });
    }
  }
  return days;
}

function streakStats(data) {
  const days = flattenDays(data);
  const total = num(data.contributions?.total) || days.reduce((sum, day) => sum + day.count, 0);
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;
  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    if (day.count > 0) {
      if (run > 0 && days[i - 1]?.count > 0) {
        run += 1;
      } else {
        run = 1;
        runStart = day.date;
      }
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }
  let index = days.length - 1;
  if (index >= 0 && days[index].count === 0) index -= 1;
  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  for (; index >= 0; index--) {
    if (days[index].count <= 0) break;
    current += 1;
    if (!currentEnd) currentEnd = days[index].date;
    currentStart = days[index].date;
  }
  return { total, current, currentStart, currentEnd, longest, longestStart, longestEnd };
}

export function renderStreak(data) {
  const stats = streakStats(data);
  const synced = String(data.generatedAt || "").slice(0, 10) || "unknown";
  const r = 46;
  const cx = 459;
  const cy = 158;
  const circumference = 2 * Math.PI * r;
  const ratio = stats.longest > 0 ? Math.min(stats.current / stats.longest, 1) : 0;
  const offset = circumference * (1 - ratio);
  const currentDates =
    stats.current > 0 && stats.currentStart
      ? `${stats.currentStart} -> ${stats.currentEnd}`
      : "no active streak";
  const longestDates =
    stats.longest > 0 && stats.longestStart
      ? [stats.longestStart, `to ${stats.longestEnd}`]
      : ["no active streak", ""];
  const inner = `<line x1="312" y1="84" x2="312" y2="232" stroke="${P.border}" stroke-width="1.5"/>
  <line x1="606" y1="84" x2="606" y2="232" stroke="${P.border}" stroke-width="1.5"/>
  <text x="36" y="98" font-size="19" letter-spacing="0.5" fill="${P.muted}">TOTAL CONTRIBUTIONS</text>
  <text x="36" y="178" font-size="72" font-weight="700" fill="${P.highlight}">${stats.total}</text>
  <text x="36" y="214" font-size="20" fill="${P.muted}">last 12 months</text>
  <text x="${cx}" y="98" font-size="19" letter-spacing="0.5" text-anchor="middle" fill="${P.muted}">CURRENT STREAK</text>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${P.border}" stroke-width="11"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${P.highlight}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>
  <text x="${cx}" y="160" font-size="42" font-weight="700" text-anchor="middle" fill="${P.glow}">${stats.current}</text>
  <text x="${cx}" y="188" font-size="14" text-anchor="middle" fill="${P.muted}">days</text>
  <text x="${cx}" y="234" font-size="16" text-anchor="middle" fill="${P.muted}">${escapeXml(currentDates)}</text>
  <text x="628" y="98" font-size="19" letter-spacing="0.5" fill="${P.muted}">LONGEST STREAK</text>
  <text x="628" y="162" font-size="44" font-weight="700" fill="${P.text}">${stats.longest} days</text>
  <text x="628" y="204" font-size="20" fill="${P.muted}">${escapeXml(longestDates[0])}</text>
  <text x="628" y="230" font-size="20" fill="${P.muted}">${escapeXml(longestDates[1])}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 300" width="100%" role="img" aria-label="Contribution streak statistics for ${escapeXml(data.user?.login || "ImKhinne")}">
${terminalFrame(880, 300, "streak --window=12mo", "STREAK", `data: GitHub contribution calendar / synced ${synced}`, inner)}
</svg>
`;
}
