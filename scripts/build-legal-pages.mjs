// Builds the public legal pages from their Markdown source:
//   docs/launch/privacy-policy.md -> hosting/public/privacy.html
//   docs/launch/terms.md          -> hosting/public/terms.html
//   docs/launch/account-deletion.md -> hosting/public/account-deletion.html
// Run with `npm run build:legal`; `firebase deploy --only hosting` runs it
// first (predeploy in firebase.json). hosting/public is generated -- edit the
// Markdown, never the HTML, so the text lives in one place.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { marked } from "marked";

const root = new URL("../", import.meta.url);
const outDir = new URL("hosting/public/", root);
mkdirSync(outDir, { recursive: true });

const pages = [
  { source: "docs/launch/privacy-policy.md", out: "privacy.html", title: "CareConnect Privacy Policy" },
  { source: "docs/launch/terms.md", out: "terms.html", title: "CareConnect Terms of Service" },
  { source: "docs/launch/account-deletion.md", out: "account-deletion.html", title: "CareConnect Account Deletion" },
];

const unfilled = [];

for (const page of pages) {
  const markdown = readFileSync(new URL(page.source, root), "utf8");
  // Any [bracketed text] that isn't a Markdown link is an unfilled blank.
  const placeholders = [...new Set(markdown.match(/\[[^\]\n]+\](?!\()/g) ?? [])];
  if (placeholders.length) unfilled.push(`${page.source}: ${placeholders.join(", ")}`);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title}</title>
<style>
  body { margin: 0; background: #F7F5F2; color: #1D2A33; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { color: #1D3D47; line-height: 1.25; }
  h2 { color: #1D3D47; margin-top: 2em; }
  a { color: #2E7D6B; }
</style>
</head>
<body>
<main>
${marked.parse(markdown)}
</main>
</body>
</html>
`;
  writeFileSync(new URL(page.out, outDir), html);
  console.log(`built hosting/public/${page.out}`);
}

writeFileSync(
  new URL("index.html", outDir),
  `<!doctype html><meta charset="utf-8"><title>CareConnect</title><p><a href="privacy.html">Privacy Policy</a> · <a href="terms.html">Terms of Service</a> · <a href="account-deletion.html">Account Deletion</a></p>\n`,
);

if (unfilled.length) {
  console.warn(`\nWARNING: placeholders still unfilled -- fill these before publishing:\n  ${unfilled.join("\n  ")}`);
  if (process.argv.includes("--strict")) process.exit(1);
}
