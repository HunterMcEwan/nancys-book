// Data for the hand-laid family tree at /family-tree/.
//
// People are keyed by an `id`; `parents` and `spouse` reference other
// people's ids. The Eleventy build step at the bottom of the file walks
// the people and emits `lines` — marriage lines as straight strokes
// between portrait pairs, parent → child lines as soft quadratic Béziers
// from the parents' midpoint down to the child's portrait top.

const VIEW_W = 3000;
const VIEW_H = 2380;

// Row centre-lines. The upper generations are pulled close together —
// most of their people have no photograph and render as compact
// name-plates — while the lower, photo-heavy rows are given more room.
const ROW = {
  gen_minus_3:    200,   // Christopher the emigrant + Catherine Pritchard
  gen_minus_2:    440,   // Christopher 2nd + siblings
  gen_minus_1:    660,   // Dr. Christopher 3rd + siblings
  gen_0:         1030,   // Amy's grandparents (SGFS Sr. & Minnie + siblings)
  gen_1_cousins: 1390,   // Amy's first cousins on the FitzSimons side (sub-row)
  gen_1:         1760,   // Amy + Jamie + Amy's surviving siblings + spouses
  gen_2:         2140,   // Walker children + spouses
};

const people = [
  // ─── Generation −3: the emigrant ─────────────────────────────────
  {
    id: "emigrant",
    name: "Christopher FitzSimons",
    nickname: "the emigrant",
    dates: "1762–1825",
    note: "of Dundalk, Co. Louth, Ireland; Charleston merchant",
    photo: "/books/book-001/images/portrait/002-emigrant.jpg",
    photoLink: "/books/book-001/002/",
    spouse: "catherine_pritchard",
    x: 1000, y: ROW.gen_minus_3, tilt: -1.5,
  },
  {
    id: "catherine_pritchard",
    name: "Catherine Pritchard",
    dates: "1772–1841",
    note: "of Hobcaw shipyard, Christ Church Parish",
    photo: "/books/book-001/images/portrait/002-catherine_pritchard.jpg",
    photoLink: "/books/book-001/002/",
    spouse: "emigrant",
    x: 1180, y: ROW.gen_minus_3, tilt: 2,
  },

  // ─── Generation −2: children of the emigrant ─────────────────────
  // Christopher emigrant + Catherine Pritchard bore 10+ children;
  // four survived to maturity. Christopher 2nd (Amy's direct line) is
  // centered; Ann, Paul, and Catherine fan out either side.
  {
    id: "ann_fs",
    name: "Ann FitzSimons",
    dates: "1794–1833",
    note: "mother of Lt. Gen. Wade Hampton III",
    parents: ["emigrant", "catherine_pritchard"],
    spouse: "wade_hampton_ii",
    x: 200, y: ROW.gen_minus_2, tilt: -2,
  },
  {
    id: "wade_hampton_ii",
    name: "Col. Wade Hampton II",
    dates: "1791–1858",
    note: "m. Ann FitzSimons 1817",
    spouse: "ann_fs",
    x: 380, y: ROW.gen_minus_2, tilt: 1,
  },
  {
    id: "christopher_2nd",
    name: "Christopher FitzSimons",
    nickname: "Christopher 2nd",
    dates: "1802–1832",
    note: "died age 30 at Lexington, SC",
    parents: ["emigrant", "catherine_pritchard"],
    spouse: "elizabeth_porcher_stoney",
    x: 1000, y: ROW.gen_minus_2, tilt: 1,
  },
  {
    id: "elizabeth_porcher_stoney",
    name: "Elizabeth Porcher Stoney",
    dates: "1806–1873",
    note: "of the Stoney–Gaillard line",
    spouse: "christopher_2nd",
    x: 1180, y: ROW.gen_minus_2, tilt: -2,
  },
  {
    id: "paul_emigrant_son",
    name: "Paul FitzSimons",
    dates: "1800–1840",
    note: "founded the Georgia FitzSimons branch",
    parents: ["emigrant", "catherine_pritchard"],
    spouse: "eleanor_nesbit_white",
    x: 1500, y: ROW.gen_minus_2, tilt: -1,
  },
  {
    id: "eleanor_nesbit_white",
    name: "Eleanor Nesbit White",
    dates: "",
    note: "of Augusta, GA",
    spouse: "paul_emigrant_son",
    x: 1680, y: ROW.gen_minus_2, tilt: 2,
  },
  {
    id: "catherine_fs_hammond",
    name: "Catherine FitzSimons",
    dates: "1814–1896",
    note: "of Redcliffe, Beech Island, SC",
    parents: ["emigrant", "catherine_pritchard"],
    spouse: "gov_james_hammond",
    x: 1880, y: ROW.gen_minus_2, tilt: 1.5,
  },
  {
    id: "gov_james_hammond",
    name: "Gov. James H. Hammond",
    dates: "1807–1864",
    note: "S.C. governor & U.S. senator",
    spouse: "catherine_fs_hammond",
    x: 2060, y: ROW.gen_minus_2, tilt: -1.5,
  },

  // ─── Generation −1: children of Christopher 2nd ──────────────────
  // Four surviving children per page 003: Christopher 3rd (the doctor),
  // Peter Gaillard FS, Catherine Ann FS, and Paul FS.
  {
    id: "peter_gaillard_fs",
    name: "Peter Gaillard FitzSimons",
    dates: "",
    note: "of the Stoney–Gaillard line",
    parents: ["christopher_2nd", "elizabeth_porcher_stoney"],
    spouse: "julia_white",
    x: 200, y: ROW.gen_minus_1, tilt: 1.5,
  },
  {
    id: "julia_white",
    name: "Julia White",
    dates: "",
    spouse: "peter_gaillard_fs",
    x: 380, y: ROW.gen_minus_1, tilt: -1,
  },
  {
    id: "christopher_3rd",
    name: "Dr. Christopher FitzSimons",
    nickname: "Christopher 3rd",
    dates: "1828–1866",
    note: "killed in the May 1866 Cooper River tornado at Moss Grove",
    photo: "/books/book-001/images/portrait/271-christopher_3rd.jpg",
    photoLink: "/books/book-001/271/",
    parents: ["christopher_2nd", "elizabeth_porcher_stoney"],
    spouse: "susan_milliken_barker",
    x: 1000, y: ROW.gen_minus_1, tilt: -1.5,
  },
  {
    id: "susan_milliken_barker",
    name: "Susan Milliken Barker",
    dates: "1827–1900",
    note: "of Charleston; widowed at 39 with seven children",
    photo: "/books/book-001/images/portrait/271-susan_milliken_barker.jpg",
    photoLink: "/books/book-001/271/",
    spouse: "christopher_3rd",
    x: 1180, y: ROW.gen_minus_1, tilt: 2,
  },
  {
    id: "catherine_ann_fs",
    name: "Catherine Ann FitzSimons",
    dates: "",
    parents: ["christopher_2nd", "elizabeth_porcher_stoney"],
    spouse: "dr_robert_vaux",
    x: 1500, y: ROW.gen_minus_1, tilt: 1,
  },
  {
    id: "dr_robert_vaux",
    name: "Dr. Robert W. Vaux",
    dates: "",
    note: "of Georgetown, SC",
    spouse: "catherine_ann_fs",
    x: 1680, y: ROW.gen_minus_1, tilt: -2,
  },
  {
    id: "paul_fs_gen3",
    name: "Paul FitzSimons",
    dates: "",
    parents: ["christopher_2nd", "elizabeth_porcher_stoney"],
    spouse: "martha_selina_ford",
    x: 1880, y: ROW.gen_minus_1, tilt: -1,
  },
  {
    id: "martha_selina_ford",
    name: "Martha Selina Ford",
    dates: "",
    note: "m. 1857",
    spouse: "paul_fs_gen3",
    x: 2060, y: ROW.gen_minus_1, tilt: 1.5,
  },

  // ─── Generation 0: Amy's parents' generation ─────────────────────
  // (Amy's paternal in-laws — Samuel C. Walker + Emma Dee Pickens —
  //  are omitted: they have no photo or dedicated page in the album.)

  // SGFS Sr.'s elder brother "Kit" + wife
  {
    id: "kit",
    name: "Christopher FitzSimons Jr.",
    nickname: "Kit",
    dates: "1856–1925",
    note: "cottonseed-oil pioneer, Columbia, SC",
    photo: "/books/book-001/images/portrait/311-kit.jpg",
    photoLink: "/books/book-001/311/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    spouse: "frances_motte_huger",
    x: 400, y: ROW.gen_0, tilt: -1,
  },
  {
    id: "frances_motte_huger",
    name: "Frances Motte Huger",
    dates: "1863–1937",
    note: "of Columbia, SC",
    photo: "/books/book-001/images/portrait/311-frances_motte_huger.jpg",
    photoLink: "/books/book-001/311/",
    spouse: "kit",
    x: 580, y: ROW.gen_0, tilt: 2,
  },

  // SGFS Sr. + Minnie (Amy's parents)
  {
    id: "sgfs_sr",
    name: "Samuel Gaillard FitzSimons Sr.",
    dates: "1856–1930",
    note: "of Mount Hope plantation, Edisto River",
    photo: "/books/book-001/images/portrait/339-sgfs_sr.jpg",
    photoLink: "/books/book-001/339/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    spouse: "minnie",
    x: 780, y: ROW.gen_0, tilt: -1.5,
  },
  {
    id: "minnie",
    name: "Mary Anne Perry FitzSimons",
    nickname: "Minnie",
    dates: "1859–1934",
    note: "of Charleston",
    photo: "/books/book-001/images/portrait/339-minnie.jpg",
    photoLink: "/books/book-001/339/",
    spouse: "sgfs_sr",
    x: 960, y: ROW.gen_0, tilt: 2,
  },

  // Remaining SGFS Sr. siblings (Amy's other paternal aunts & uncles).
  // Portraits for Theodore Stoney, Ellen Milliken, William Huger, and
  // Gaillie come from the c. 1890 adult group photograph of all seven
  // Christopher-3rd children pasted on book-001 p272.
  {
    id: "theodore_stoney_fs",
    name: "Theodore Stoney FitzSimons",
    nickname: "Uncle Tote",
    dates: "1858–1944",
    photo: "/books/book-001/images/portrait/272-theodore_stoney_fs.jpg",
    photoLink: "/books/book-001/272/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    spouse: "sabina_mccrady",
    x: 1160, y: ROW.gen_0, tilt: 1,
  },
  {
    id: "sabina_mccrady",
    name: "Sabina Lynch McCrady",
    dates: "",
    photo: "/books/book-001/images/portrait/469-sabina_mccrady.jpg",
    photoLink: "/books/book-001/469/",
    spouse: "theodore_stoney_fs",
    x: 1340, y: ROW.gen_0, tilt: -1.5,
  },
  {
    id: "seaman",
    name: "Seaman Sinkler FitzSimons",
    dates: "",
    photo: "/books/book-001/images/portrait/441-seaman.jpg",
    photoLink: "/books/book-001/441/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    spouse: "henrietta_gaillard",
    x: 1540, y: ROW.gen_0, tilt: -2,
  },
  {
    id: "henrietta_gaillard",
    name: "Henrietta Gaillard",
    dates: "d. 1917",
    note: "d. 17 Dec 1917",
    photo: "/books/book-001/images/portrait/441-henrietta_gaillard.jpg",
    photoLink: "/books/book-001/441/",
    spouse: "seaman",
    x: 1720, y: ROW.gen_0, tilt: 1.5,
  },
  {
    id: "w_huger_fs",
    name: "William Huger FitzSimons",
    dates: "1861–1939",
    photo: "/books/book-001/images/portrait/272-w_huger_fs.jpg",
    photoLink: "/books/book-001/272/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    spouse: "annie_cain",
    x: 1920, y: ROW.gen_0, tilt: 1.5,
  },
  {
    id: "annie_cain",
    name: "Annie Cain",
    dates: "",
    photo: "/books/book-001/images/portrait/487-annie_cain.jpg",
    photoLink: "/books/book-001/487/",
    spouse: "w_huger_fs",
    x: 2100, y: ROW.gen_0, tilt: -2,
  },
  {
    id: "ellen_milliken_fs",
    name: "Ellen Milliken FitzSimons",
    nickname: "Aunt Ellen",
    dates: "1862–1953",
    note: "Charleston Library Society librarian, 50 years",
    photo: "/books/book-001/images/portrait/272-ellen_milliken_fs.jpg",
    photoLink: "/books/book-001/272/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    x: 2280, y: ROW.gen_0, tilt: -1,
  },
  {
    id: "gaillie_fs",
    name: "Gaillard Stoney FitzSimons",
    nickname: "Gaillie",
    dates: "",
    note: "of Spartanburg, SC",
    photo: "/books/book-001/images/portrait/272-gaillie_fs.jpg",
    photoLink: "/books/book-001/272/",
    parents: ["christopher_3rd", "susan_milliken_barker"],
    spouse: "susan_lockwood",
    x: 2480, y: ROW.gen_0, tilt: 2,
  },
  {
    id: "susan_lockwood",
    name: "Susan Lockwood",
    dates: "",
    photo: "/books/book-001/images/portrait/553-susan_lockwood.jpg",
    photoLink: "/books/book-001/553/",
    spouse: "gaillie_fs",
    x: 2660, y: ROW.gen_0, tilt: -1.5,
  },

  // ─── gen_1 sub-row: Amy's first cousins on the FitzSimons side ──
  // Two of Kit's children
  {
    id: "susan_milliken_allison",
    name: "Susan Milliken FitzSimons",
    dates: "",
    note: "m. Dr. James Richard Allison",
    photo: "/books/book-001/images/portrait/311-susan_milliken_allison.jpg",
    photoLink: "/books/book-001/311/",
    parents: ["kit", "frances_motte_huger"],
    x: 410, y: ROW.gen_1_cousins, tilt: -1,
  },
  {
    id: "christopher_5th",
    name: "Christopher FitzSimons",
    nickname: "Christopher 5th",
    dates: "b. 1892",
    note: "m. Nathalie Heyward",
    photo: "/books/book-001/images/portrait/304-christopher_5th.jpg",
    photoLink: "/books/book-001/304/",
    parents: ["kit", "frances_motte_huger"],
    x: 590, y: ROW.gen_1_cousins, tilt: 1.5,
  },
  // Theodore Stoney's three children
  {
    id: "john_mccrady_fs",
    name: "John McCrady FitzSimons",
    dates: "",
    note: "U.S. Navy, WWI",
    photo: "/books/book-001/images/portrait/443-john_mccrady_fs.jpg",
    photoLink: "/books/book-001/443/",
    parents: ["theodore_stoney_fs", "sabina_mccrady"],
    x: 820, y: ROW.gen_1_cousins, tilt: -1,
  },
  {
    id: "louisa_de_burian_fs",
    name: "Louisa de Berniere FitzSimons",
    dates: "",
    note: "GA welfare administrator",
    photo: "/books/book-001/images/portrait/443-louisa_de_burian_fs.jpg",
    photoLink: "/books/book-001/443/",
    parents: ["theodore_stoney_fs", "sabina_mccrady"],
    x: 1000, y: ROW.gen_1_cousins, tilt: 1,
  },
  {
    id: "theodora_lynch_fs",
    name: "Theodora Lynch FitzSimons",
    dates: "",
    photo: "/books/book-001/images/portrait/469-theodora_lynch_fs.jpg",
    photoLink: "/books/book-001/469/",
    parents: ["theodore_stoney_fs", "sabina_mccrady"],
    x: 1180, y: ROW.gen_1_cousins, tilt: -1.5,
  },
  // Seaman + Henrietta's son
  {
    id: "christopher_seaman_son",
    name: "Christopher FitzSimons",
    dates: "1888–1898",
    note: "d. at Waycross, GA, age 10",
    photo: "/books/book-001/images/portrait/441-christopher_seaman_son.jpg",
    photoLink: "/books/book-001/441/",
    parents: ["seaman", "henrietta_gaillard"],
    x: 1410, y: ROW.gen_1_cousins, tilt: 1,
  },
  // William Huger + Annie Cain's five children
  {
    id: "cain_fs",
    name: "James Cain FitzSimons",
    nickname: "Cain",
    dates: "b. 1889",
    photo: "/books/book-001/images/portrait/487-cain_fs.jpg",
    photoLink: "/books/book-001/487/",
    parents: ["w_huger_fs", "annie_cain"],
    x: 1640, y: ROW.gen_1_cousins, tilt: -1,
  },
  {
    id: "huger_jr_fs",
    name: "William Huger FitzSimons Jr.",
    dates: "",
    photo: "/books/book-001/images/portrait/487-huger_jr_fs.jpg",
    photoLink: "/books/book-001/487/",
    parents: ["w_huger_fs", "annie_cain"],
    x: 1820, y: ROW.gen_1_cousins, tilt: 1,
  },
  {
    id: "sam_aviator_fs",
    name: "Samuel Gaillard FitzSimons",
    nickname: "the WWI aviator",
    dates: "c. 1894–1932",
    note: "founded the Lost Battalion",
    photo: "/books/book-001/images/portrait/470-sam_aviator_fs.jpg",
    photoLink: "/books/book-001/470/",
    parents: ["w_huger_fs", "annie_cain"],
    x: 2000, y: ROW.gen_1_cousins, tilt: -1.5,
  },
  {
    id: "marguerite_fs",
    name: "Marguerite FitzSimons",
    dates: "",
    note: "m. Dr. Robert Pringle",
    photo: "/books/book-001/images/portrait/487-marguerite_fs.jpg",
    photoLink: "/books/book-001/487/",
    parents: ["w_huger_fs", "annie_cain"],
    x: 2180, y: ROW.gen_1_cousins, tilt: 1.5,
  },
  {
    id: "reginald_fs",
    name: "Reginald FitzSimons",
    dates: "",
    photo: "/books/book-001/images/portrait/487-reginald_fs.jpg",
    photoLink: "/books/book-001/487/",
    parents: ["w_huger_fs", "annie_cain"],
    x: 2360, y: ROW.gen_1_cousins, tilt: -1,
  },
  // Frank Lockwood FitzSimons Sr. — first cousin to Amy on the FS side,
  // son of Gaillard Stoney "Gaillie" FitzSimons and Susan Lockwood.
  // His middle name carries his mother's surname.
  {
    id: "frank_lockwood_fs_sr",
    name: "Frank Lockwood FitzSimons Sr.",
    dates: "",
    note: "Hendersonville NC historian; Navy Cross, WWI",
    photo: "/books/book-001/images/portrait/584-frank_lockwood_fs_sr.jpg",
    photoLink: "/books/book-001/584/",
    parents: ["gaillie_fs", "susan_lockwood"],
    x: 2590, y: ROW.gen_1_cousins, tilt: 1.5,
  },

  // ─── Generation 1: Amy + Jamie + Amy's siblings ────────────────
  // Amy and Jamie shifted slightly right of their old position so the
  // descent line from SGFS Sr. + Minnie (midpoint 1090) lands close to
  // Amy, and so Amy's surviving FS siblings can sit just to her right.
  {
    id: "jpw_sr",
    name: "James Pickens Walker Sr.",
    nickname: "Jamie / Puck",
    dates: "1883–1960",
    note: "Atlantic Coast Line Railroad",
    photo: "/books/book-002/images/portrait/057-jpw_sr.jpg",
    photoLink: "/books/book-002/057/",
    spouse: "amy",
    x: 340, y: ROW.gen_1, tilt: -2,
  },
  {
    id: "amy",
    name: "Amy Ann Perry FitzSimons",
    nickname: "Amy",
    dates: "1888–1973",
    note: "the compiler of this album",
    photo: "/books/book-002/images/portrait/047-amy.jpg",
    photoLink: "/books/book-002/047/",
    parents: ["sgfs_sr", "minnie"],
    spouse: "jpw_sr",
    x: 520, y: ROW.gen_1, tilt: 1.5,
  },
  // Dunkin Perry FitzSimons — Amy's brother who died on her 7th
  // birthday. Rendered as a small commemoration card.
  {
    id: "dunkin_perry_fs",
    name: "Dunkin Perry FitzSimons",
    dates: "1893–1895",
    note: "d. of diphtheria on Amy's 7th birthday",
    parents: ["sgfs_sr", "minnie"],
    x: 770, y: ROW.gen_1, tilt: -1,
  },
  // Amy's three surviving FS siblings and their spouses
  {
    id: "theodore_barker_fs",
    name: "Theodore Barker FitzSimons",
    dates: "d. 1943",
    photo: "/books/book-001/images/portrait/339-theodore_barker_fs.jpg",
    photoLink: "/books/book-001/339/",
    parents: ["sgfs_sr", "minnie"],
    spouse: "clara_mueller",
    x: 1020, y: ROW.gen_1, tilt: 1,
  },
  {
    id: "clara_mueller",
    name: "Clara Hamilton Mueller",
    dates: "",
    spouse: "theodore_barker_fs",
    x: 1200, y: ROW.gen_1, tilt: -2,
  },
  {
    id: "mary_annie_fs",
    name: "Mary Annie FitzSimons",
    nickname: "Minnie",
    dates: "1899–1985",
    note: "later Mrs. John Sosnowski of Charleston",
    photo: "/books/book-001/images/portrait/339-mary_annie_fs.jpg",
    photoLink: "/books/book-001/339/",
    parents: ["sgfs_sr", "minnie"],
    spouse: "donald_mckay_allston",
    x: 1450, y: ROW.gen_1, tilt: -1,
  },
  {
    id: "donald_mckay_allston",
    name: "Donald McKay Allston",
    dates: "",
    note: "of John's Island, SC",
    spouse: "mary_annie_fs",
    x: 1630, y: ROW.gen_1, tilt: 2,
  },
  {
    id: "sgfs_jr",
    name: "Samuel Gaillard FitzSimons Jr.",
    nickname: "Buck",
    dates: "1904–1961",
    photo: "/books/book-001/images/portrait/339-sgfs_jr.jpg",
    photoLink: "/books/book-001/339/",
    parents: ["sgfs_sr", "minnie"],
    spouse: "mary_hadlock",
    x: 1880, y: ROW.gen_1, tilt: 1.5,
  },
  {
    id: "mary_hadlock",
    name: "Mary Hadlock",
    dates: "",
    note: "m. 24 Jan 1931 at Petersburg, VA",
    photo: "/books/book-001/images/portrait/366-mary_hadlock.jpg",
    photoLink: "/books/book-001/366/",
    spouse: "sgfs_jr",
    x: 2060, y: ROW.gen_1, tilt: -1,
  },

  // ─── Generation 2: Walker children + spouses ─────────────────────
  {
    id: "buzzie",
    name: "Amy Perry Walker",
    nickname: "Buzzie",
    dates: "1910–1911",
    note: "died at fifteen months",
    photo: "/books/book-001/images/portrait/392-buzzie.jpg",
    photoLink: "/books/book-001/392/",
    parents: ["jpw_sr", "amy"],
    x: 130, y: ROW.gen_2, tilt: -1,
  },
  {
    id: "bo",
    name: "James Pickens Walker Jr.",
    nickname: "Bo",
    dates: "1912–1969",
    note: "Medical Corps captain, WWII",
    photo: "/books/book-001/images/portrait/393-bo_school.jpg",
    photoLink: "/books/book-001/393/",
    parents: ["jpw_sr", "amy"],
    spouse: "ann_knight",
    x: 380, y: ROW.gen_2, tilt: 1,
  },
  {
    id: "ann_knight",
    name: "Ann Seymour Knight",
    dates: "c. 1918–2010",
    note: "later Mrs. Morton E. Lord",
    spouse: "bo",
    x: 560, y: ROW.gen_2, tilt: -1,
  },
  {
    id: "dee",
    name: "Emma Dee Walker Corbell",
    nickname: "Dee",
    dates: "1915–1959",
    photo: "/books/book-001/images/portrait/393-dee_school.jpg",
    photoLink: "/books/book-001/393/",
    parents: ["jpw_sr", "amy"],
    spouse: "robert_corbell",
    x: 810, y: ROW.gen_2, tilt: -1.5,
  },
  {
    id: "robert_corbell",
    name: "Dr. Robert Lawrence Corbell Jr.",
    dates: "d. 1960",
    note: "82nd Airborne battalion surgeon",
    spouse: "dee",
    x: 990, y: ROW.gen_2, tilt: 2,
  },
  {
    id: "mary_ann",
    name: "Mary Ann Walker McEwan",
    dates: "1918–1975",
    note: "Hunter's grandmother",
    photo: "/books/book-001/images/portrait/393-mary_ann_school.jpg",
    photoLink: "/books/book-001/393/",
    parents: ["jpw_sr", "amy"],
    spouse: "oswald",
    x: 1240, y: ROW.gen_2, tilt: 1,
  },
  {
    id: "oswald",
    name: "Oswald Beverley McEwan",
    nickname: "Bo",
    dates: "1913–1995",
    note: "U.S. Army, Field Artillery",
    photo: "/books/book-002/images/portrait/181-oswald.jpg",
    photoLink: "/books/book-002/181/",
    spouse: "mary_ann",
    x: 1420, y: ROW.gen_2, tilt: -2,
  },
];

// ─── Card geometry ─────────────────────────────────────────────────
// People with a photograph render as the full pasted-photo card; people
// without one render as a compact name-plate. Half-heights here must
// stay in step with the rects drawn in family-tree.njk (photo card
// 168×200, name-plate 168×72).
const PHOTO_HALF_H = 100;
const PLATE_HALF_H = 36;

for (const p of people) {
  p.hasPhoto = Boolean(p.photo);
  p.cardHalfH = p.hasPhoto ? PHOTO_HALF_H : PLATE_HALF_H;
}

// ─── Compute connecting lines ──────────────────────────────────────
const byId = Object.fromEntries(people.map(p => [p.id, p]));

const lines = [];
const seenMarriages = new Set();

for (const p of people) {
  if (p.spouse && byId[p.spouse]) {
    const key = [p.id, p.spouse].sort().join("|");
    if (!seenMarriages.has(key)) {
      seenMarriages.add(key);
      const sp = byId[p.spouse];
      // Marriage tie: a short horizontal stroke joining the facing
      // sides of the two cards at their shared row centre. Anchoring at
      // the centre (rather than a card edge) keeps the tie level even
      // when a photo card is married to a shorter name-plate.
      lines.push({
        type: "marriage",
        x1: Math.min(p.x, sp.x) + 84, y1: p.y,
        x2: Math.max(p.x, sp.x) - 84, y2: sp.y,
      });
    }
  }

  if (p.parents && p.parents.length === 2) {
    const a = byId[p.parents[0]];
    const b = byId[p.parents[1]];
    if (a && b) {
      // Descent: a soft drop-line from the middle of the parents'
      // marriage tie down to the top edge of the child's card.
      lines.push({
        type: "descent",
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        childX: p.x,
        childY: p.y - p.cardHalfH,
      });
    }
  }
}

module.exports = {
  viewW: VIEW_W,
  viewH: VIEW_H,
  people,
  lines,
};
