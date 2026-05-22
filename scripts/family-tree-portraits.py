"""
Crop portrait-rectangle regions out of the existing web-sized scrapbook
images for use in the family tree at /family-tree/.

The web images live at src/books/book-NNN/images/web/PPP.jpg at 1800px max
edge; the cropped portraits are written to a sibling directory
src/books/book-NNN/images/portrait/PPP-id.jpg at a target size of ~360px
wide (sharp at the family-tree's 120px display size with retina headroom).

Coordinates here are eyeballed from the source web images viewed during
the family-tree build. They're hand-tuned per portrait and worth a second
pass once the tree's visual style is settled.

Usage:
  py scripts/family-tree-portraits.py            # rebuild everything
"""
from __future__ import annotations

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent

# Each entry: (book, page, person_id, x, y, w, h) in source web-image
# coordinates. The output is saved to
#   src/books/book-N/images/portrait/PAGE-PERSON_ID.jpg
PORTRAITS = [
    # Amy Ann Perry FitzSimons — the cloche-hat portrait at lower-left
    # of the family page book-001/p339 (same page as her siblings).
    (1, 339, "amy",              130, 750, 320, 395),
    # All face crops below target the SVG card aperture aspect ratio
    # of 140/172 ≈ 0.81 (w/h), so the displayed image isn't sliced at
    # top/bottom. Face is vertically centered where the source photo
    # allows it.

    # James Pickens Walker Sr. — cabinet card, 1900 Rockville Academy
    # (b002/p057); tight on the oval portrait, dropping the matte.
    (2,  57, "jpw_sr",           440, 555, 400, 493),
    # Bo Walker (James Pickens Walker Jr.) — WWII Army officer
    # vignette portrait (b002/p169); cap + face + collar, face centered.
    (2, 169, "bo",               260, 171, 600, 738),
    # Oswald Beverley McEwan — WWII Army officer portrait (b002/p181);
    # tight on cap-brim + face, kept inside photo bounds.
    (2, 181, "oswald",           430, 310, 480, 590),
    # Mary Ann Walker — vignette studio portrait c. 1920 ("about 2") (b002/p087)
    (2,  87, "mary_ann",         760, 1180, 520, 540),
    # Samuel Gaillard FitzSimons Sr. & Mary Anne Perry "Minnie" — the
    # paired cabinet-card portraits at the top of the family page
    # book-001/p339 (same page as their children's portraits).
    (1, 339, "sgfs_sr",          135,  90, 320, 395),
    (1, 339, "minnie",          1345, 110, 320, 395),
    # Christopher FitzSimons the emigrant — painted portrait, b001/p002 (left)
    (1,   2, "emigrant",          110, 250, 740, 900),
    # Catherine Pritchard FitzSimons — painted portrait with her daughter, b001/p002 (right)
    # Cropped to her face / upper body; the daughter in her lap shows
    # at the lower edge.
    (1,   2, "catherine_pritchard", 920, 250, 680, 720),
    # Dr. Christopher FitzSimons 3rd — bearded oval bust portrait, b001/p271 (upper-left)
    (1, 271, "christopher_3rd",    50,  60, 450, 510),
    # Susan Milliken Barker FitzSimons — oval portrait in white cap, b001/p271 (upper-right)
    (1, 271, "susan_milliken_barker", 1280, 30, 460, 540),
    # Christopher "Kit" FitzSimons Jr. — moustachioed bust, b001/p311 (upper-left)
    (1, 311, "kit",                  20,  50, 540, 720),
    # Frances Motte Huger — Hennies of Columbia cabinet card, b001/p311
    # (upper-right). Tight on her face/upper body — the original
    # cabinet card shows her holding a grandchild on her lap, but the
    # tree card just wants Frances herself.
    (1, 311, "frances_motte_huger", 1320, 50, 320, 380),
    # Seaman Sinkler FitzSimons — bearded cabinet card, b001/p441 (upper-left)
    (1, 441, "seaman",               175,  61, 300, 369),
    # Henrietta Gaillard FitzSimons (with young son) — b001/p441
    # (upper-right). Henrietta is the woman standing at the BACK of the
    # cabinet card; her son leans in front of her. Crop centered on her
    # face so the tree card shows her, not him.
    (1, 441, "henrietta_gaillard",   1470, 100, 160, 197),
    # Amy Perry FitzSimons as a child with a stringed instrument — b001/p392 (top-left tall portrait)
    (1, 392, "amy_child",             80, 270, 290, 420),
    # Amy Perry "Buzzie" Walker — infant photo, b001/p392 (lower-left)
    (1, 392, "buzzie",                30, 820, 250, 290),
    # James Pickens "Bo" Walker Jr. — Savannah High School portrait, b001/p393 (top-centre)
    (1, 393, "bo_school",            650, 176, 460, 568),
    # Emma Dee "Dee" Walker — Savannah High School portrait, b001/p393 (top-left)
    (1, 393, "dee_school",            30, 110, 460, 568),
    # Mary Ann Walker — Savannah High School portrait, b001/p393 (top-right)
    (1, 393, "mary_ann_school",     1240, 106, 460, 568),

    # ── Dr. Christopher 3rd's seven children — the 1890s adult group
    # portrait pasted on book-001/p272 (lower photo). We crop the four
    # for whom we don't already have a dedicated cabinet card: Theodore
    # Stoney "Tote" (back-left), Ellen Milliken (back-centre, the only
    # daughter — unmarried, Charleston Library Society librarian),
    # William Huger (back-right), and Gaillard Stoney "Gaillie"
    # (front-left). The remaining three (Kit, SGFS Sr., Seaman Sinkler)
    # already have sharper solo cabinet-card crops elsewhere.
    (1, 272, "theodore_stoney_fs",   216, 1000, 220, 290),
    (1, 272, "ellen_milliken_fs",    461, 1020, 220, 290),
    (1, 272, "w_huger_fs",           720,  980, 180, 222),
    (1, 272, "gaillie_fs",            80, 1060, 220, 290),

    # ── Amy's FitzSimons first cousins (children of her father's
    # siblings). Each crop is hand-tuned per source page. Several of
    # these cousins appear only in tipped-in studio portraits or news
    # clippings on densely-laid pages, so crops are conservative —
    # widen rather than tighten if a face gets clipped.

    # Christopher FitzSimons 5th (b. 1892) — small oval boy portrait
    # in middle-centre of book-001/p304.
    (1, 304, "christopher_5th",      910,  747, 200, 246),
    # Nathalie Heyward (m. Christopher 5th) — profile head-and-shoulders,
    # middle-right of p304.
    (1, 304, "nathalie_heyward",    1260,  460, 220, 300),

    # William Huger + Annie Cain children — three oval portraits in
    # mid-row of book-001/p487 (in caption order L→R: Cain, W. Huger
    # Jr., Sam the aviator), plus Marguerite and Reginald below.
    (1, 487, "cain_fs",              720,  560, 220, 280),
    (1, 487, "huger_jr_fs",          1090, 560, 220, 280),
    # Sam aviator's iconic full-length WWI uniform portrait is on
    # book-001/p470 (top-left), captioned "Samuel G. FitzSimons /
    # World War I" — much more recognizable than the c. 1910s civilian
    # oval on p487. Card uses the p470 uniform portrait.
    (1, 470, "sam_aviator_fs",        40,   30, 280, 345),
    (1, 487, "marguerite_fs",        830, 1175, 240, 296),
    (1, 487, "reginald_fs",         1145, 1215, 200, 246),

    # Seaman + Henrietta's only child Christopher (b. 1888, d. Waycross
    # GA 1898 in his 11th year). Cabinet portrait in dark mat, lower
    # centre of book-001/p441.
    (1, 441, "christopher_seaman_son", 730, 990, 260, 320),

    # Theodore Stoney "Tote"'s children — John McCrady (Navy uniform,
    # WWI) and Louisa de Berniere — from the Theodore Stoney family
    # page book-001/p469 (same page as their mother and sister).
    (1, 469, "louisa_de_burian_fs",  740,  930, 280, 345),
    (1, 469, "john_mccrady_fs",      180, 1010, 220, 270),

    # Frank Lockwood FitzSimons Sr. (Amy's first cousin) — Hendersonville
    # NC historian, author of *Along the Banks of the Oklawaha*, WWI
    # Marine medic (Navy Cross). Portrait from the 1974 Times-News
    # interview clipping on book-001/p584.
    (1, 584, "frank_lockwood_fs_sr", 680,  560, 200, 246),

    # Amy's three siblings who survived to adulthood — the lower-row
    # studio portraits on the family page book-001/p339.
    (1, 339, "theodore_barker_fs",   500,  808, 280, 344),
    (1, 339, "mary_annie_fs",        910,  730, 300, 369),
    (1, 339, "sgfs_jr",             1360,  798, 280, 344),

    # Spouses and cousins located on a second research pass — people
    # who had been rendered as name-plates but do have a photograph
    # somewhere in the album.
    # Sabina McCrady & Theodora Lynch FitzSimons — the Theodore Stoney
    # FitzSimons family page, book-001/p469.
    (1, 469, "sabina_mccrady",      1060,   75, 220, 271),
    (1, 469, "theodora_lynch_fs",   1180,  955, 220, 271),
    # Susan Lockwood — Gaillie FitzSimons family page, book-001/p553.
    (1, 553, "susan_lockwood",      1410,   50, 240, 296),
    # Mary Hadlock — book-001/p366 (SGFS Jr. wedding page).
    (1, 366, "mary_hadlock",         350,    5, 280, 345),
    # Susan Milliken FitzSimons — book-001/p311 (Kit family page).
    (1, 311, "susan_milliken_allison", 230, 925, 220, 271),
    # Annie Cain — oval bust portrait, top-right of book-001/p487.
    (1, 487, "annie_cain",          1340,   58, 280, 345),
    # Gaillie + Susan Lockwood's other two children — Ellen Milliken
    # (II) and Katharine Gaillard — from the Gaillie family page p553.
    (1, 553, "ellen_milliken_fs_2",  170,  870, 220, 271),
    (1, 553, "katharine_gaillard_fs", 1370, 985, 240, 296),
]


def crop_one(book: int, page: int, person_id: str, x: int, y: int, w: int, h: int) -> tuple[Path, tuple[int, int]]:
    book_dir = ROOT / "src" / "books" / f"book-{book:03d}"
    src_path = book_dir / "images" / "web" / f"{page:03d}.jpg"
    if not src_path.exists():
        raise SystemExit(f"missing source: {src_path}")
    im = Image.open(src_path).convert("RGB")
    sw, sh = im.size
    # Clamp the crop box to the image bounds.
    x0 = max(0, x)
    y0 = max(0, y)
    x1 = min(sw, x + w)
    y1 = min(sh, y + h)
    cropped = im.crop((x0, y0, x1, y1))
    # Resize so the long edge is 360px — sharp at the tree's 120px display
    # with retina headroom, small enough to keep the page light.
    cw, ch = cropped.size
    if max(cw, ch) > 360:
        scale = 360 / max(cw, ch)
        cropped = cropped.resize((round(cw * scale), round(ch * scale)), Image.LANCZOS)
    dst_dir = book_dir / "images" / "portrait"
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst_path = dst_dir / f"{page:03d}-{person_id}.jpg"
    cropped.save(dst_path, "JPEG", quality=82, optimize=True, progressive=True)
    return dst_path, cropped.size


def main() -> int:
    for spec in PORTRAITS:
        dst, size = crop_one(*spec)
        print(f"  {dst.relative_to(ROOT)}  ({size[0]}x{size[1]})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
