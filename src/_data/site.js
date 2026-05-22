module.exports = {
  title: "The FitzSimons Family Archive",
  subtitle: "Two scrapbooks of the FitzSimons family of Charleston, S.C.",
  description:
    "A digital archive of family memoranda, letters, photographs, and clippings " +
    "documenting the FitzSimons family — emigrants from Dundalk, Ireland, " +
    "with branches into the Hampton, Hammond, Pritchard, Stoney, and Gaillard " +
    "families of South Carolina.",
  // Canonical site URL (no trailing slash) — the registered domain.
  url: "https://www.fitzsimons-scrapbook.com",
  // Public URL of the Cloudflare R2 bucket holding the 4000px archival
  // originals (no trailing slash). Per-page originals live at:
  //   <originalsUrl>/book-NNN/NNN.jpg
  // Leave empty to fall back to the local web-optimized image for the
  // "Open full size" link. Set after creating the R2 bucket.
  originalsUrl: "https://pub-ef26659b098148f894678f70373ed404.r2.dev",
  // Used in the footer
  attribution: "Compiled and transcribed by the family.",
  buildYear: new Date().getFullYear(),
};
