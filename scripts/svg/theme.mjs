export const PALETTE = Object.freeze({
  canvas: "#040b16",
  card: "#091526",
  border: "#193957",
  primary: "#0077b6",
  highlight: "#00b4d8",
  glow: "#48cae4",
  text: "#e6f4ff",
  muted: "#7fa6c9",
});

export const FONT =
  "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const XML_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

export function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => XML_ESCAPES[char]);
}

export function terminalFrame(width, height, cmd, status, footer, inner) {
  const margin = 16;
  const header = 48;
  const footerBand = 34;
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const headerY = y + header;
  const footerY = y + h - footerBand;
  const promptX = x + 86;
  const promptY = y + 30;
  const statusX = x + w - 24;
  const dotY = y + 24;
  const promptText = `khinne@ocean-node:~$ ${cmd}`;
  const cleanStatus = String(status);
  const statusWidth = cleanStatus.length * 16 * 0.62 + Math.max(cleanStatus.length - 1, 0) * 1.5;
  const promptBudget = statusX - statusWidth - 14 - promptX;
  const promptSize = Math.min(
    20,
    Math.max(13, Math.floor((promptBudget / Math.max(promptText.length * 0.62, 1)) * 10) / 10),
  );

  return `<g font-family="${FONT}">
  <rect width="${width}" height="${height}" fill="${PALETTE.canvas}"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${PALETTE.card}" stroke="${PALETTE.border}" stroke-width="2"/>
  <rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${header - 1}" rx="17" fill="${PALETTE.canvas}" opacity="0.45"/>
  <line x1="${x}" y1="${headerY}" x2="${x + w}" y2="${headerY}" stroke="${PALETTE.border}" stroke-width="1.5"/>
  <circle cx="${x + 24}" cy="${dotY}" r="5" fill="${PALETTE.border}"/>
  <circle cx="${x + 42}" cy="${dotY}" r="5" fill="${PALETTE.primary}"/>
  <circle cx="${x + 60}" cy="${dotY}" r="5" fill="${PALETTE.highlight}"/>
  <text x="${promptX}" y="${promptY}" font-size="${promptSize}" fill="${PALETTE.muted}">${escapeXml(promptText)}</text>
  <text x="${statusX}" y="${promptY}" font-size="16" letter-spacing="1.5" text-anchor="end" fill="${PALETTE.glow}">${escapeXml(status)}</text>
  <line x1="${x}" y1="${footerY}" x2="${x + w}" y2="${footerY}" stroke="${PALETTE.border}" stroke-width="1"/>
  <text x="${x + 24}" y="${footerY + 22}" font-size="15" fill="${PALETTE.muted}">${escapeXml(footer)}</text>
${inner}
</g>`;
}
