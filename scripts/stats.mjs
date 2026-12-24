// Draws generated/stats-{dark,light}.svg from your GitHub contribution calendar.
// Run by .github/workflows/profile.yml. Needs GITHUB_TOKEN and GITHUB_USER.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const themes = {
  dark: { bg: "#000000", line: "#3A3A3A", text: "#FFFFFF", quiet: "#A3A3A3", accent: "#FFFFFF" },
  light: { bg: "#FFFFFF", line: "#D0D0D0", text: "#000000", quiet: "#5E5E5E", accent: "#000000" },
};

const query = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { contributionCount date } }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `bearer ${process.env.GITHUB_TOKEN}`,
    "Content-Type": "application/json",
    "User-Agent": "profile-readme",
  },
  body: JSON.stringify({ query, variables: { login: process.env.GITHUB_USER } }),
});
if (!res.ok) throw new Error(`GitHub API answered ${res.status}`);
const { data, errors } = await res.json();
if (errors?.length) throw new Error(errors[0].message);

const calendar = data.user.contributionsCollection.contributionCalendar;
const counts = calendar.weeks.flatMap((w) => w.contributionDays).map((d) => d.contributionCount);

let run = 0;
let longest = 0;
for (const n of counts) {
  run = n ? run + 1 : 0;
  longest = Math.max(longest, run);
}

// Today may still be empty, so a streak that reached yesterday still counts.
const upTo = counts.at(-1) ? counts : counts.slice(0, -1);
const current = upTo.length - 1 - upTo.findLastIndex((n) => n === 0);

const days = (n) => `${n} ${n === 1 ? "day" : "days"}`;
const tiles = [
  [String(calendar.totalContributions), "contributions in 12 months"],
  [days(longest), "longest streak"],
  // A zero streak says nothing, so show active days instead.
  current ? [days(current), "current streak"] : [days(counts.filter(Boolean).length), "active in 12 months"],
];

const template = readFileSync(new URL("./stats-template.svg", import.meta.url), "utf8");
mkdirSync("generated", { recursive: true });
for (const [name, colours] of Object.entries(themes)) {
  const values = { ...colours, summary: tiles.map((t) => t.join(" ")).join(", ") };
  tiles.forEach(([value, label], i) => {
    values[`value${i}`] = value;
    values[`label${i}`] = label;
  });
  writeFileSync(`generated/stats-${name}.svg`, template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]));
}
console.log(tiles);
