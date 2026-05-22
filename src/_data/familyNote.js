const fs = require("fs");
const path = require("path");

// The personal note shown in the highlighted panel on the home page.
// The prose itself lives in the hand-edited Markdown file
// `family-note.md` (same folder); this shim just loads it so the home
// page can render it through the `markdown` filter. An empty file
// hides the panel.
module.exports = () => {
  try {
    const raw = fs.readFileSync(path.join(__dirname, "family-note.md"), "utf8");
    // Drop HTML comments (the editing instructions at the top of the
    // file) so they don't pass through into the rendered page.
    return raw.replace(/<!--[\s\S]*?-->/g, "").trim();
  } catch {
    return "";
  }
};
