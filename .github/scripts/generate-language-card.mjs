const username = "MdUmairZ";
const token = process.env.GITHUB_TOKEN;

const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "profile-language-card"
};
if (token) headers.Authorization = "Bearer " + token;

async function getJson(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error("GitHub API " + response.status + " for " + url + ": " + (await response.text()));
  }
  return response.json();
}

const repos = [];
for (let page = 1; page <= 10; page += 1) {
  const batch = await getJson("https://api.github.com/users/" + username + "/repos?type=owner&per_page=100&page=" + page);
  repos.push(...batch);
  if (batch.length < 100) break;
}

const included = repos.filter((repo) => !repo.fork && !repo.archived && repo.name !== username);
const totals = new Map();
let cursor = 0;
const workers = Array.from({ length: Math.min(6, included.length) }, async () => {
  while (cursor < included.length) {
    const repo = included[cursor++];
    const languages = await getJson(repo.languages_url);
    for (const [name, bytes] of Object.entries(languages)) {
      totals.set(name, (totals.get(name) || 0) + bytes);
    }
  }
});
await Promise.all(workers);

const palette = {
  Python: "#3572A5", Java: "#b07219", JavaScript: "#f1e05a", TypeScript: "#3178c6",
  HTML: "#e34c26", CSS: "#663399", MATLAB: "#e16737", Dockerfile: "#384d54",
  Shell: "#89e051", C: "#555555", "C++": "#f34b7d", Go: "#00ADD8",
  Kotlin: "#A97BFF", Rust: "#dea584", PHP: "#4F5D95", Ruby: "#701516",
  "Jupyter Notebook": "#DA5B0B", YAML: "#cb171e", Vue: "#41b883", Dart: "#00B4AB"
};
const languages = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
const totalBytes = languages.reduce((sum, item) => sum + item[1], 0);
const esc = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
const barX = 26;
const barWidth = 508;
let currentX = barX;
const segments = languages.map(([name, bytes], index) => {
  const segmentWidth = index === languages.length - 1 ? barX + barWidth - currentX : Math.round((bytes / totalBytes) * barWidth);
  const result = '<rect x="' + currentX + '" y="65" width="' + Math.max(0, segmentWidth) + '" height="14" fill="' + (palette[name] || "#8b949e") + '"/>';
  currentX += segmentWidth;
  return result;
}).join("");
const rows = languages.map(([name, bytes], index) => {
  const column = index < 5 ? 0 : 1;
  const row = index % 5;
  const x = column === 0 ? 28 : 292;
  const y = 111 + row * 21;
  const color = palette[name] || "#8b949e";
  const percent = totalBytes ? ((bytes / totalBytes) * 100).toFixed(1).replace(/\.0$/, "") : "0";
  return '<circle cx="' + (x + 5) + '" cy="' + (y - 4) + '" r="4" fill="' + color + '"/><text x="' + (x + 16) + '" y="' + y + '" fill="#e6edf3" font-family="Arial, sans-serif" font-size="13">' + esc(name) + '</text><text x="' + (x + 236) + '" y="' + y + '" text-anchor="end" fill="#aeb7c2" font-family="Arial, sans-serif" font-size="12">' + percent + '%</text>';
}).join("");

const card = '<svg xmlns="http://www.w3.org/2000/svg" width="560" height="230" viewBox="0 0 560 230" role="img" aria-labelledby="title desc">' +
  '<title id="title">Top programming languages</title><desc id="desc">Language usage from public non-fork repositories, ranked by bytes.</desc>' +
  '<rect x="1" y="1" width="558" height="228" rx="10" fill="#050608" stroke="#30363d"/>' +
  '<path d="M14 14h13M14 14v13M546 14h-13M546 14v13" stroke="#82ff8c" stroke-width="1.5"/>' +
  '<text x="28" y="35" fill="#9aa6b2" font-family="Consolas, monospace" font-size="12" letter-spacing="3">[ TOP LANGUAGES ]</text>' +
  '<text x="532" y="35" text-anchor="end" fill="#64716d" font-family="Consolas, monospace" font-size="9" letter-spacing="1">PUBLIC REPOS / EN</text>' +
  '<rect x="' + barX + '" y="65" width="' + barWidth + '" height="14" rx="7" fill="#171b22"/>' +
  '<clipPath id="barClip"><rect x="' + barX + '" y="65" width="' + barWidth + '" height="14" rx="7"/></clipPath><g clip-path="url(#barClip)">' + segments + '</g>' +
  (languages.length ? rows : '<text x="28" y="115" fill="#e6edf3" font-family="Arial, sans-serif" font-size="13">No language data found in public repositories yet.</text>') +
  '<text x="28" y="214" fill="#64716d" font-family="Consolas, monospace" font-size="9" letter-spacing="1">BASED ON REPOSITORY CODE SIZE · UPDATED DAILY</text></svg>';

await (await import("node:fs/promises")).mkdir("dist", { recursive: true });
await (await import("node:fs/promises")).writeFile("dist/top-languages.svg", card, "utf8");
console.log("Generated top-languages.svg using " + included.length + " public repositories.");