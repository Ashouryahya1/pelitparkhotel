const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
function asset(file) {
  const hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, file))).digest("hex").slice(0, 12);
  return "/" + file + "?v=" + hash;
}
const preferences = asset("assets/js/privacy.js");
const styles = asset("assets/stay/privacy.css");
const events = asset("assets/js/booking-events.js");

// Preserve each page's existing cross-domain flag. Only the consent-gated
// runtime may configure the linker. Never put a Google script in the head.
function applyLinker(html) {
  const linker = /data-pp-linker|gtag\(\s*["']set["']\s*,\s*["']linker["']/.test(html);
  const measured = /src=["']\/assets\/js\/booking-events\.js/.test(html);
  if (measured) {
    html = html.replace(/(?:<!-- Google tag \(gtag\.js\) -->\s*)?<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=AW-18172085628"><\/script>\s*<script>\s*window\.dataLayer\s*=[^<]*?gtag\(["']config["'],\s*["']AW-18172085628["']\);\s*<\/script>\s*/g, "");
    if (/googletagmanager\.com|gtag\(|\bwindow\.dataLayer\b/.test(html)) throw Error("Unexpected inline measurement code");
    html = html.replace(/(<iframe\b[^>]*?) src="(https:\/\/www\.google\.com\/maps\?[^"]*)"/g, '$1 hidden data-pp-map="$2"');
    if (!html.includes("/assets/stay/privacy.css")) {
      html = html.replace("</head>", '<link rel="stylesheet" href="/assets/stay/privacy.css"></head>');
    }
    html = html.replace(/(?:<script src="\/assets\/js\/privacy\.js[^"]*"><\/script>\s*)?<script (?:data-pp-linker )?src="\/assets\/js\/booking-events\.js[^"]*"><\/script>/,
      '<script src="' + preferences + '"></script><script ' + (linker ? "data-pp-linker " : "") + 'src="' + events + '"></script>');
  }
  return html.replace(/"\/assets\/js\/privacy\.js(?:\?v=\w+)?"/g, '"' + preferences + '"')
    .replace(/"\/assets\/stay\/privacy\.css(?:\?v=\w+)?"/g, '"' + styles + '"');
}
if (require.main === module) {
  function patch(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
      if (entry.name.startsWith(".") || ["node_modules","outputs","sales","docs","tools","tests"].includes(entry.name)) continue;
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) patch(p);
      else if (entry.isFile() && ["index.html","rezervasyon-bilgileri.html","booking-confirmed.html"].includes(entry.name)) {
        const source = fs.readFileSync(p, "utf8");
        const fixed = applyLinker(source);
        if (source !== fixed) fs.writeFileSync(p, fixed);
      }
    }
  }
  patch(root);
}
module.exports = {applyLinker};
