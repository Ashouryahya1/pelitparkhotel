const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

// Declare the destination before initializing the hotel tag. Only the booking
// engine can report a completed booking. This never fires a conversion.
const destination = "pelit-park.rezervasyonal.com";
const linker = "gtag('set','linker',{domains:['" + destination + "']});";
function applyLinker(html) {
  if (!html.includes('AW-18172085628') || !html.includes(destination)) return html;
  return html.replace(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, block => {
    if (!block.includes('AW-18172085628') || /gtag\(\s*['"]set['"]\s*,\s*['"]linker['"]/.test(block)) return block;
    return block.replace(/gtag\(\s*['"]js['"]\s*,\s*new Date\(\)\s*\)/, start => linker + start);
  });
}
if (require.main === module) {
  function patch(dir) {
    for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      if (['.git','node_modules','.codex-tmp','outputs'].includes(entry.name)) continue;
      const p = path.join(dir,entry.name);
      if (entry.isDirectory()) patch(p);
      else if (entry.isFile() && p.endsWith('.html')) {
        const source = fs.readFileSync(p,'utf8');
        const fixed = applyLinker(source);
        if (source !== fixed) fs.writeFileSync(p,fixed);
      }
    }
  }
  patch(root);
}
module.exports = {applyLinker};
