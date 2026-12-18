import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { renderHero } from "./svg/hero.mjs";
import { renderStreak } from "./svg/streak.mjs";
import { renderIsometric, renderHeatmap } from "./svg/contrib.mjs";
import { renderStackTree, renderCredits } from "./svg/stack.mjs";

const LOGIN = "ImKhinne";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = path.join(ROOT, "assets");
const SNAPSHOT_PATH = path.join(ROOT, "scripts", "profile-snapshot.json");
const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--dry-run")) {
  throw new Error("Usage: node scripts/generate-svgs.mjs [--dry-run]");
}
const dryRun = args.includes("--dry-run");
const token = (process.env.GITHUB_TOKEN || "").trim();
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}]/u;
const NON_ASCII = /[^\x09\x0A\x0D\x20-\x7E]/;

async function rest(pathname) {
  if (token) {
    const response = await fetch(`https://api.github.com${pathname}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "khinne-profile-generator",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!response.ok) {
      throw new Error(`GitHub REST ${pathname} failed: ${response.status} ${await response.text()}`);
    }
    return response.json();
  }
  const output = execFileSync("gh", ["api", pathname], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(output);
}

const GQL = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

async function fetchContributions() {
  if (token) {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "khinne-profile-generator",
      },
      body: JSON.stringify({ query: GQL, variables: { login: LOGIN } }),
    });
    if (!response.ok) {
      throw new Error(`GitHub GraphQL failed: ${response.status} ${await response.text()}`);
    }
    const payload = await response.json();
    if (Array.isArray(payload.errors) && payload.errors.length) {
      throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
    }
    return payload.data.user.contributionsCollection.contributionCalendar;
  }
  const output = execFileSync(
    "gh",
    ["api", "graphql", "-f", `query=${GQL}`, "-F", `login=${LOGIN}`],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
  );
  const payload = JSON.parse(output);
  if (Array.isArray(payload.errors) && payload.errors.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }
  return payload.data.user.contributionsCollection.contributionCalendar;
}

async function fetchSnapshot() {
  const user = await rest(`users/${LOGIN}`);
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await rest(`users/${LOGIN}/repos?per_page=100&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const owned = repos.filter((repo) => !repo.fork);
  const languageEntries = await Promise.all(
    owned.map(async (repo) => {
      const languages = await rest(`repos/${LOGIN}/${repo.name}/languages`);
      return [repo.name, languages || {}];
    }),
  );
  const languages = Object.fromEntries(languageEntries);
  const calendar = await fetchContributions();
  return {
    generatedAt: new Date().toISOString(),
    user: {
      login: user.login,
      name: user.name,
      bio: user.bio,
      public_repos: user.public_repos,
      html_url: user.html_url,
    },
    repos: repos.map((repo) => ({
      name: repo.name,
      fork: Boolean(repo.fork),
      archived: Boolean(repo.archived),
      description: repo.description,
      language: repo.language,
      html_url: repo.html_url,
      homepage: repo.homepage,
      pushed_at: repo.pushed_at,
      stargazers_count: repo.stargazers_count,
      forks_count: repo.forks_count,
      topics: repo.topics || [],
    })),
    languages,
    contributions: {
      total: calendar.totalContributions,
      weeks: calendar.weeks.map((week) => ({
        days: week.contributionDays.map((day) => ({
          date: day.date,
          count: day.contributionCount,
        })),
      })),
    },
  };
}

function loadSnapshot() {
  if (!fs.existsSync(SNAPSHOT_PATH)) {
    throw new Error(`--dry-run needs a real snapshot at ${SNAPSHOT_PATH}; run without --dry-run first`);
  }
  return JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
}

function renderAll(data) {
  return {
    "hero-dashboard.svg": renderHero(data),
    "streak-stats.svg": renderStreak(data),
    "contrib-isometric.svg": renderIsometric(data),
    "contrib-heatmap.svg": renderHeatmap(data),
    "stack-tree.svg": renderStackTree(data),
    "credits.svg": renderCredits(data),
  };
}

function assertClean(name, content) {
  if (EMOJI.test(content)) throw new Error(`${name} contains Unicode emoji`);
  if (NON_ASCII.test(content)) throw new Error(`${name} contains non-ASCII characters`);
  if (!content.startsWith("<svg ") || !content.trimEnd().endsWith("</svg>")) {
    throw new Error(`${name} is not wrapped in an svg element`);
  }
}

function validateWithPython(files) {
  const script = "import sys, xml.etree.ElementTree as ET\nfor p in sys.argv[1:]:\n    ET.parse(p)\n";
  const result = spawnSync("python3", ["-c", script, ...files], { encoding: "utf8" });
  if (result.error && result.error.code === "ENOENT") {
    console.warn("python3 not found; skipped ElementTree validation");
    return;
  }
  if (result.status !== 0) {
    throw new Error(`XML validation failed:\n${result.stderr || result.stdout}`);
  }
}

function summarize(data, outputs) {
  const owned = data.repos.filter((repo) => !repo.fork);
  const stars = owned.reduce((sum, repo) => sum + (Number(repo.stargazers_count) || 0), 0);
  const forks = owned.reduce((sum, repo) => sum + (Number(repo.forks_count) || 0), 0);
  const totals = {};
  for (const map of Object.values(data.languages)) {
    for (const [name, bytes] of Object.entries(map)) {
      totals[name] = (totals[name] || 0) + bytes;
    }
  }
  const languages = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => `${name}=${bytes}`)
    .join(", ");
  console.log(`${dryRun ? "dry-run" : "updated"}: ${data.generatedAt}`);
  console.log(
    `contributions=${data.contributions.total} repos=${data.user.public_repos} stars=${stars} forks=${forks}`,
  );
  console.log(`languages: ${languages || "none"}`);
  for (const [name, content] of Object.entries(outputs)) {
    console.log(`- assets/${name} (${Buffer.byteLength(content)} bytes)`);
  }
}

async function main() {
  const data = dryRun ? loadSnapshot() : await fetchSnapshot();
  const outputs = renderAll(data);
  for (const [name, content] of Object.entries(outputs)) assertClean(name, content);

  let validationFiles;
  let tempDir = null;
  if (dryRun) {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "khinne-svg-"));
    validationFiles = Object.entries(outputs).map(([name, content]) => {
      const target = path.join(tempDir, name);
      fs.writeFileSync(target, content);
      return target;
    });
  } else {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
    fs.writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(data, null, 2)}\n`);
    validationFiles = Object.entries(outputs).map(([name, content]) => {
      const target = path.join(ASSETS_DIR, name);
      fs.writeFileSync(target, content);
      return target;
    });
  }
  try {
    validateWithPython(validationFiles);
  } finally {
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  }
  summarize(data, outputs);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
