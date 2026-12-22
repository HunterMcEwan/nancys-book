/* ═══════════════════════════════════════════════════════════════════════
   The FitzSimons Family Archive — Interactive Family Tree Controller
   Zero external dependencies. Automatic family-unit tree layout, custom
   smooth pan/zoom/pinch SVG engine, collapsible collateral branches,
   instant search, mobile-native generational explorer, & dossier panel.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const dataEl = document.getElementById("ft-data");
  if (!dataEl) return;

  const DATA = JSON.parse(dataEl.textContent);
  const SVG_NS = "http://www.w3.org/2000/svg";

  // ── Branch palette for SVG card accents ──────────────────────────────
  const BRANCH_COLOR = {
    core: "#8b3a1f",
    hampton: "#496052",
    georgia: "#9a6b2f",
    hammond: "#6d3b47",
    dr_christopher_sibs: "#5d5672",
    amy_generation: "#7c4b2c",
    perry_walker: "#3b6573",
  };

  // ── Graph Indexing ───────────────────────────────────────────────────
  const byId = new Map();
  const aliasMap = new Map();
  for (const p of DATA.people) {
    byId.set(p.id, p);
    if (Array.isArray(p.aliases)) {
      for (const al of p.aliases) aliasMap.set(al, p.id);
    }
  }

  function resolveId(id) {
    if (byId.has(id)) return id;
    if (aliasMap.has(id)) return aliasMap.get(id);
    return null;
  }

  function pairKey(a, b) {
    return a < b ? a + "|" + b : b + "|" + a;
  }

  const marriageByPair = new Map();
  for (const m of DATA.marriages) {
    if (m.partners && m.partners.length === 2) {
      marriageByPair.set(pairKey(m.partners[0], m.partners[1]), m);
    }
  }

  // Children indexed by parent ID and by parent couple key
  const childrenByPerson = new Map();
  const childrenByPair = new Map();
  for (const p of DATA.people) {
    childrenByPerson.set(p.id, []);
  }
  for (const p of DATA.people) {
    if (p.parents && p.parents.length) {
      for (const par of p.parents) {
        if (childrenByPerson.has(par)) childrenByPerson.get(par).push(p);
      }
      if (p.parents.length === 2) {
        const k = pairKey(p.parents[0], p.parents[1]);
        if (!childrenByPair.has(k)) childrenByPair.set(k, []);
        childrenByPair.get(k).push(p);
      }
    }
  }

  // Determine FitzSimons bloodline (descendant of emigrant) vs allied lineages (Perry & Walker)
  const ALLIED_ROOTS = ["bfd_perry", "samuel_c_walker_jr"];
  const isBloodline = new Set(["emigrant"]);
  (function markBloodline() {
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of DATA.people) {
        if (isBloodline.has(p.id)) continue;
        if (p.parents && p.parents.some((par) => isBloodline.has(par))) {
          isBloodline.add(p.id);
          changed = true;
        }
      }
    }
  })();

  const isAlliedLineage = new Set(ALLIED_ROOTS.filter((id) => byId.has(id)));
  (function markAlliedLineage() {
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of DATA.people) {
        if (isAlliedLineage.has(p.id) || isBloodline.has(p.id)) continue;
        if (p.parents && p.parents.some((par) => isAlliedLineage.has(par))) {
          isAlliedLineage.add(p.id);
          changed = true;
        }
      }
    }
  })();

  function isPrimaryForCurrentView(personId) {
    if (state.branch === "perry_walker") return isAlliedLineage.has(personId);
    return isBloodline.has(personId) || isAlliedLineage.has(personId);
  }

  // Precompute ancestors set for each person
  function getAncestors(personId, fitzOnly) {
    const out = new Set();
    const stack = [personId];
    while (stack.length) {
      const curr = stack.pop();
      const p = byId.get(curr);
      if (!p) continue;
      for (const par of p.parents || []) {
        if (fitzOnly && !isBloodline.has(par) && par !== "catherine_pritchard") continue;
        if (!out.has(par)) {
          out.add(par);
          stack.push(par);
        }
      }
    }
    return out;
  }

  function getDescendants(personId) {
    const out = new Set();
    const stack = [personId];
    while (stack.length) {
      const curr = stack.pop();
      const kids = childrenByPerson.get(curr) || [];
      for (const k of kids) {
        if (!out.has(k.id)) {
          out.add(k.id);
          stack.push(k.id);
        }
      }
    }
    return out;
  }

  // All couples (by bloodline parent id) that have non-core children
  const expandableParents = new Map(); // bloodlineId -> { children: [...], label: string }
  for (const p of DATA.people) {
    if (!isBloodline.has(p.id)) continue;
    const kids = childrenByPerson.get(p.id) || [];
    const nonCoreKids = kids.filter((k) => !k.core);
    if (nonCoreKids.length > 0) {
      expandableParents.set(p.id, {
        allChildren: kids,
        hiddenInCore: nonCoreKids,
        label: p.collapseLabel || (nonCoreKids.length === 1 ? "child" : "children"),
      });
    }
  }

  // ── Application State ────────────────────────────────────────────────
  const mobileMql = window.matchMedia("(max-width: 899px)");
  const state = {
    branch: "core",
    photosOnly: false,
    mode: mobileMql.matches ? "explorer" : "canvas",
    userPickedMode: false,
    expandedParents: new Set(), // bloodline parent IDs manually unfolded in Core mode
    collapsedGens: new Set(),
    selectedId: null,
    searchQuery: "",
    searchFocusIdx: -1,
    // Pan / zoom transform on SVG viewport
    tx: 0,
    ty: 0,
    scale: 1,
    bounds: { minX: 0, minY: 0, maxX: 1200, maxY: 800 },
    nodePos: new Map(), // id -> { x, y, w, h }
  };

  // ── DOM References ───────────────────────────────────────────────────
  const els = {
    app: document.getElementById("ft-app"),
    searchInput: document.getElementById("ft-search-input"),
    searchClear: document.getElementById("ft-search-clear"),
    searchResults: document.getElementById("ft-search-results"),
    photoToggle: document.getElementById("ft-photo-toggle"),
    modeCanvasBtn: document.getElementById("ft-mode-canvas"),
    modeExplorerBtn: document.getElementById("ft-mode-explorer"),
    branchPills: document.getElementById("ft-branch-pills"),
    statusLine: document.getElementById("ft-status-line"),
    canvasShell: document.getElementById("ft-canvas-shell"),
    canvasStage: document.getElementById("ft-canvas-stage"),
    svg: document.getElementById("ft-svg"),
    viewport: document.getElementById("ft-viewport"),
    layerBands: document.getElementById("ft-layer-bands"),
    layerLines: document.getElementById("ft-layer-lines"),
    layerNodes: document.getElementById("ft-layer-nodes"),
    layerBadges: document.getElementById("ft-layer-badges"),
    zoomIn: document.getElementById("ft-zoom-in"),
    zoomOut: document.getElementById("ft-zoom-out"),
    zoomFit: document.getElementById("ft-zoom-fit"),
    focusAmy: document.getElementById("ft-focus-amy"),
    expandAll: document.getElementById("ft-expand-all"),
    collapseCollaterals: document.getElementById("ft-collapse-collaterals"),
    explorer: document.getElementById("ft-explorer"),
    drawerBackdrop: document.getElementById("ft-drawer-backdrop"),
    drawer: document.getElementById("ft-drawer"),
    drawerEyebrow: document.getElementById("ft-drawer-eyebrow"),
    drawerBody: document.getElementById("ft-drawer-body"),
    drawerClose: document.getElementById("ft-drawer-close"),
  };

  // ── Visibility Calculation ───────────────────────────────────────────
  function computeVisibleSet() {
    const visible = new Set();

    if (state.branch === "all") {
      for (const p of DATA.people) visible.add(p.id);
      return visible;
    }

    if (state.branch === "core") {
      for (const p of DATA.people) {
        if (p.core) visible.add(p.id);
      }
      // Include children (and their spouses) of any manually expanded parent
      for (const parentId of state.expandedParents) {
        visible.add(parentId);
        const parent = byId.get(parentId);
        if (parent) {
          for (const sp of parent.spouses) visible.add(sp);
        }
        const kids = childrenByPerson.get(parentId) || [];
        for (const k of kids) {
          visible.add(k.id);
          for (const sp of k.spouses) visible.add(sp);
        }
      }
      return visible;
    }

    if (state.branch === "perry_walker") {
      for (const p of DATA.people) {
        if (p.branch === "perry_walker") {
          visible.add(p.id);
          for (const sp of p.spouses) visible.add(sp);
        }
      }
      // Include bridge couples Minnie Perry + Samuel Gaillard Sr., and Jamie Walker + Amy
      for (const bridgeId of ["minnie", "jpw_sr"]) {
        const bp = byId.get(bridgeId);
        if (bp) {
          visible.add(bp.id);
          for (const sp of bp.spouses) visible.add(sp);
        }
      }
      return visible;
    }

    // Specific collateral branch filter: include all matching branch members,
    // their descendants, their spouses, and their FitzSimons ancestor spine back to Emigrant
    // so the tree is always 100% connected.
    for (const p of DATA.people) {
      if (p.branch === state.branch) {
        visible.add(p.id);
        for (const sp of p.spouses) visible.add(sp);
        for (const anc of getAncestors(p.id, true)) {
          visible.add(anc);
          const ancObj = byId.get(anc);
          if (ancObj) {
            for (const sp of ancObj.spouses) visible.add(sp);
          }
        }
        for (const desc of getDescendants(p.id)) {
          visible.add(desc);
          const descObj = byId.get(desc);
          if (descObj) {
            for (const sp of descObj.spouses) visible.add(sp);
          }
        }
      }
    }

    // For Amy's Generation filter, also include Amy + her siblings + Walker kids
    // so Amy's full row of siblings & first cousins appears together.
    if (state.branch === "amy_generation") {
      const drChrisDesc = getDescendants("christopher_3rd");
      visible.add("christopher_3rd");
      visible.add("susan_milliken_barker");
      for (const id of drChrisDesc) {
        visible.add(id);
        const obj = byId.get(id);
        if (obj) for (const sp of obj.spouses) visible.add(sp);
      }
      for (const anc of getAncestors("christopher_3rd", true)) {
        visible.add(anc);
        const obj = byId.get(anc);
        if (obj) for (const sp of obj.spouses) visible.add(sp);
      }
    }

    return visible;
  }

  // ── Helper: Initials / Monogram & Text Wrapping ──────────────────────
  function getInitials(name) {
    const clean = name
      .replace(/^(Dr\.|Col\.|Gov\.|Prof\.|Lt\.\s*Gen\.|Rt\.\s*Rev\.)\s+/i, "")
      .replace(/\s+(Sr\.|Jr\.|II|III|IV|MD)$/i, "");
    const parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function wrapLines(text, maxChars, maxLines) {
    if (!text) return [];
    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      if (!cur) {
        cur = w;
      } else if ((cur + " " + w).length <= maxChars) {
        cur += " " + w;
      } else {
        lines.push(cur);
        cur = w;
        if (lines.length === maxLines - 1) break;
      }
    }
    if (cur) lines.push(cur);
    // If truncated, add remainder words cleanly or ellipsis
    const usedCount = lines.join(" ").split(/\s+/).length;
    if (usedCount < words.length && lines.length === maxLines) {
      const last = lines[maxLines - 1];
      if (last.length > maxChars - 1) {
        lines[maxLines - 1] = last.slice(0, maxChars - 1) + "…";
      } else {
        lines[maxLines - 1] = last + "…";
      }
    }
    return lines.slice(0, maxLines);
  }

  function svgEl(tag, attrs, textContent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) el.setAttribute(k, String(v));
      }
    }
    if (textContent !== undefined) el.textContent = textContent;
    return el;
  }

  // ── Automatic Contour-Aware Family-Unit Tree Layout ──────────────────
  const CARD_W = 156;
  const PHOTO_H = 208; // portrait mat + multi-line caption cleanly inside card
  const PLATE_H = 92;
  const COUPLE_GAP = 16;
  const SIBLING_GAP = 28;

  function buildFamilyUnitTree(visible) {
    // Build recursive unit forest rooted at visible lineage heads
    const placedPeople = new Set();

    function makeUnit(bloodId) {
      if (!visible.has(bloodId) || placedPeople.has(bloodId)) return null;
      const person = byId.get(bloodId);
      if (!person) return null;

      // Collect visible spouses not yet placed in another lineage tree
      const visibleSpouses = (person.spouses || [])
        .map((sid) => byId.get(sid))
        .filter((s) => s && visible.has(s.id) && !placedPeople.has(s.id));

      // Order members inside unit cleanly:
      // - 1 spouse: [blood, spouse] (except JPW + Amy puts JPW left of Amy as in original scrapbook!)
      // - 2 spouses (Minnie, Wade Hampton III, Edward Spann Hammond, etc.): [1st spouse, blood, 2nd spouse]
      let members;
      if (visibleSpouses.length === 0) {
        members = [person];
      } else if (visibleSpouses.length === 1) {
        if (person.id === "amy") {
          members = [visibleSpouses[0], person];
        } else {
          members = [person, visibleSpouses[0]];
        }
      } else {
        members = [visibleSpouses[0], person, ...visibleSpouses.slice(1)];
      }

      for (const m of members) placedPeople.add(m.id);

      // Build marriage ties inside this unit
      const ties = [];
      for (let i = 0; i < members.length - 1; i++) {
        const a = members[i];
        const b = members[i + 1];
        if (a.spouses.includes(b.id)) {
          const mMeta = marriageByPair.get(pairKey(a.id, b.id)) || {};
          ties.push({
            aId: a.id,
            bId: b.id,
            pair: pairKey(a.id, b.id),
            order: mMeta.order || 1,
            date: mMeta.date || "",
            label: mMeta.label || "",
          });
        }
      }

      // Gather visible children grouped by marriage tie
      // In Perry & Walker view, stop descending at bridge couples Minnie & Jamie so
      // Perry and Walker remain two clean side-by-side lineage charts.
      const skipDescent =
        state.branch === "perry_walker" && (bloodId === "minnie" || bloodId === "jpw_sr");
      const childUnits = [];
      const seenKids = new Set();
      if (!skipDescent) {
        for (const tie of ties) {
          const kids = (childrenByPair.get(tie.pair) || []).filter(
            (k) => visible.has(k.id) && !placedPeople.has(k.id)
          );
          for (const k of kids) {
            seenKids.add(k.id);
            const u = makeUnit(k.id);
            if (u) {
              u.parentTiePair = tie.pair;
              childUnits.push(u);
            }
          }
        }
        for (const k of childrenByPerson.get(bloodId) || []) {
          if (!visible.has(k.id) || seenKids.has(k.id) || placedPeople.has(k.id)) continue;
          const u = makeUnit(k.id);
          if (u) {
            u.parentTiePair = ties[0] ? ties[0].pair : null;
            childUnits.push(u);
          }
        }
      }

      const ownW = members.length * CARD_W + (members.length - 1) * COUPLE_GAP;
      const bloodIdx = members.findIndex((m) => m.id === bloodId);
      const bloodRelX =
        -ownW / 2 + (bloodIdx >= 0 ? bloodIdx : 0) * (CARD_W + COUPLE_GAP) + CARD_W / 2;

      const allKids = childrenByPerson.get(bloodId) || [];
      const hiddenKids = allKids.filter((k) => !visible.has(k.id));
      const hasExpandable = expandableParents.has(bloodId);
      const isExpandedInCore = state.branch === "core" && state.expandedParents.has(bloodId);

      return {
        id: bloodId,
        generation: person.generation,
        members,
        ties,
        childUnits,
        ownW,
        bloodRelX,
        relX: 0,
        hiddenCount: hiddenKids.length,
        hasExpandable,
        isExpandedInCore,
        collapseLabel: person.collapseLabel || (hiddenKids.length === 1 ? "child" : "children"),
      };
    }

    const candidateRoots =
      state.branch === "perry_walker"
        ? ALLIED_ROOTS
        : state.branch === "all"
          ? ["emigrant", ...ALLIED_ROOTS]
          : ["emigrant"];

    const roots = [];
    for (const rid of candidateRoots) {
      if (visible.has(rid) && !placedPeople.has(rid)) {
        const u = makeUnit(rid);
        if (u) roots.push(u);
      }
    }
    if (!roots.length) return null;

    // Contour-aware bottom-up layout (Reingold-Tilford per-generation packing):
    // Returns { left: Map<gen, minX>, right: Map<gen, maxX> } relative to unit center = 0.
    function layoutSubtree(u) {
      const ownLeft = -u.ownW / 2;
      const ownRight = u.ownW / 2;

      if (!u.childUnits.length) {
        return {
          left: new Map([[u.generation, ownLeft]]),
          right: new Map([[u.generation, ownRight]]),
        };
      }

      const childContours = u.childUnits.map((c) => layoutSubtree(c));

      // Place children sequentially from left to right using per-generation contour separation
      const childOffsets = [0];
      const mergedLeft = new Map(childContours[0].left);
      const mergedRight = new Map(childContours[0].right);

      for (let i = 1; i < u.childUnits.length; i++) {
        const cContour = childContours[i];
        let minShift = -Infinity;
        for (const [gen, cMinX] of cContour.left.entries()) {
          if (mergedRight.has(gen)) {
            const needed = mergedRight.get(gen) + SIBLING_GAP - cMinX;
            if (needed > minShift) minShift = needed;
          }
        }
        if (minShift === -Infinity) {
          minShift = (mergedRight.get(u.childUnits[i - 1].generation) || 0) + SIBLING_GAP - (cContour.left.get(u.childUnits[i].generation) || 0);
        }
        childOffsets.push(minShift);

        for (const [gen, val] of cContour.left.entries()) {
          const shifted = val + minShift;
          if (!mergedLeft.has(gen) || shifted < mergedLeft.get(gen)) {
            mergedLeft.set(gen, shifted);
          }
        }
        for (const [gen, val] of cContour.right.entries()) {
          const shifted = val + minShift;
          if (!mergedRight.has(gen) || shifted > mergedRight.get(gen)) {
            mergedRight.set(gen, shifted);
          }
        }
      }

      // Center parent unit over midpoint between first and last child's bloodline anchor
      const firstAnchor = childOffsets[0] + u.childUnits[0].bloodRelX;
      const lastAnchor =
        childOffsets[childOffsets.length - 1] +
        u.childUnits[u.childUnits.length - 1].bloodRelX;
      const mid = (firstAnchor + lastAnchor) / 2;

      const finalLeft = new Map([[u.generation, ownLeft]]);
      const finalRight = new Map([[u.generation, ownRight]]);

      for (let i = 0; i < u.childUnits.length; i++) {
        u.childUnits[i].relX = childOffsets[i] - mid;
      }
      for (const [gen, val] of mergedLeft.entries()) {
        const s = val - mid;
        if (!finalLeft.has(gen) || s < finalLeft.get(gen)) finalLeft.set(gen, s);
      }
      for (const [gen, val] of mergedRight.entries()) {
        const s = val - mid;
        if (!finalRight.has(gen) || s > finalRight.get(gen)) finalRight.set(gen, s);
      }

      return { left: finalLeft, right: finalRight };
    }

    const rootContours = roots.map((r) => layoutSubtree(r));
    const rootOffsets = [0];
    const forestLeft = new Map(rootContours[0].left);
    const forestRight = new Map(rootContours[0].right);

    for (let i = 1; i < roots.length; i++) {
      const cContour = rootContours[i];
      let minShift = -Infinity;
      for (const [gen, cMinX] of cContour.left.entries()) {
        if (forestRight.has(gen)) {
          const needed = forestRight.get(gen) + SIBLING_GAP * 2.5 - cMinX;
          if (needed > minShift) minShift = needed;
        }
      }
      if (minShift === -Infinity) {
        const overallMax = Math.max(...Array.from(forestRight.values()));
        const cOverallMin = Math.min(...Array.from(cContour.left.values()));
        minShift = overallMax + SIBLING_GAP * 2.5 - cOverallMin;
      }
      rootOffsets.push(minShift);
      for (const [gen, val] of cContour.left.entries()) {
        const s = val + minShift;
        if (!forestLeft.has(gen) || s < forestLeft.get(gen)) forestLeft.set(gen, s);
      }
      for (const [gen, val] of cContour.right.entries()) {
        const s = val + minShift;
        if (!forestRight.has(gen) || s > forestRight.get(gen)) forestRight.set(gen, s);
      }
    }

    let globalMinRelX = Infinity;
    for (const v of forestLeft.values()) {
      if (v < globalMinRelX) globalMinRelX = v;
    }

    // Check which generations actually appear and whether each row has photos
    const genHasPhoto = new Map();
    const genPresent = new Set();
    function scanGens(u) {
      genPresent.add(u.generation);
      for (const m of u.members) {
        if (m.hasPhoto) genHasPhoto.set(u.generation, true);
      }
      for (const c of u.childUnits) scanGens(c);
    }
    for (const r of roots) scanGens(r);

    // Compute clean dynamic Y centre-lines for each generation
    const sortedGens = Array.from(genPresent).sort((a, b) => a - b);
    const genY = new Map();
    const genBand = new Map();
    let curY = 120;
    for (let i = 0; i < sortedGens.length; i++) {
      const g = sortedGens[i];
      const hasPhoto = Boolean(genHasPhoto.get(g));
      const halfH = hasPhoto ? PHOTO_H / 2 : PLATE_H / 2;
      if (i > 0) {
        const prevG = sortedGens[i - 1];
        const prevHalfH = genHasPhoto.get(prevG) ? PHOTO_H / 2 : PLATE_H / 2;
        curY += prevHalfH + 92 + halfH;
      } else {
        curY = 70 + halfH;
      }
      genY.set(g, curY);
      genBand.set(g, { y: curY, halfH, hasPhoto });
    }

    // Top-down placement using computed relative offsets
    const nodes = [];
    const marriageLines = [];
    const descentGroups = [];
    const badges = [];

    function place(u, absCenterX) {
      const y = genY.get(u.generation);
      u.centerX = absCenterX;
      const startX = absCenterX - u.ownW / 2;
      const memberCenters = new Map();

      for (let i = 0; i < u.members.length; i++) {
        const m = u.members[i];
        const cx = startX + i * (CARD_W + COUPLE_GAP) + CARD_W / 2;
        const h = m.hasPhoto ? PHOTO_H : PLATE_H;
        memberCenters.set(m.id, { x: cx, y, w: CARD_W, h });
        nodes.push({ person: m, x: cx, y, w: CARD_W, h, unit: u });
      }

      const bloodPos = memberCenters.get(u.id);
      u.anchorX = bloodPos ? bloodPos.x : absCenterX;
      u.anchorTopY = bloodPos ? y - bloodPos.h / 2 : y - PLATE_H / 2;

      // Place children first so their anchorX/anchorTopY are populated
      for (const c of u.childUnits) {
        place(c, absCenterX + c.relX);
      }

      // Emit marriage lines & map tie midpoints
      const tieMid = new Map();
      for (const tie of u.ties) {
        const a = memberCenters.get(tie.aId);
        const b = memberCenters.get(tie.bId);
        if (!a || !b) continue;
        const x1 = Math.min(a.x, b.x) + CARD_W / 2;
        const x2 = Math.max(a.x, b.x) - CARD_W / 2;
        const midX = (a.x + b.x) / 2;
        const bottomMax = Math.max(a.y + a.h / 2, b.y + b.h / 2);
        tieMid.set(tie.pair, { midX, y, bottomMax });
        marriageLines.push({
          x1,
          x2,
          y,
          midX,
          secondary: tie.order && tie.order > 1,
          date: tie.date,
          label: tie.label,
        });
      }

      // Group child units by parentTiePair and emit bus-routed descent connectors
      if (u.childUnits.length) {
        const byTie = new Map();
        for (const c of u.childUnits) {
          const key = c.parentTiePair || "__single__";
          if (!byTie.has(key)) byTie.set(key, []);
          byTie.get(key).push(c);
        }
        let tieGroupIdx = 0;
        for (const [key, kids] of byTie.entries()) {
          const anchor = tieMid.get(key) || {
            midX: bloodPos.x,
            y,
            bottomMax: y + bloodPos.h / 2,
          };
          const childTopMin = Math.min(...kids.map((k) => k.anchorTopY));
          const busY =
            anchor.bottomMax +
            Math.max(28, (childTopMin - anchor.bottomMax) * 0.5) +
            tieGroupIdx * 7;
          tieGroupIdx += 1;
          descentGroups.push({
            parentX: anchor.midX,
            parentY: anchor.y,
            stemStartY: tieMid.has(key) ? anchor.y + 4 : anchor.bottomMax,
            busY,
            kids: kids.map((k) => ({ x: k.anchorX, topY: k.anchorTopY })),
          });
        }
      }

      // Emit interactive +N / − expand badge in Core mode
      if (state.branch === "core" && (u.hiddenCount > 0 || u.isExpandedInCore)) {
        const firstTie = u.ties[0] ? tieMid.get(u.ties[0].pair) : null;
        const bx = u.ties.length === 1 && firstTie ? firstTie.midX : bloodPos.x;
        const by = (firstTie ? firstTie.bottomMax : y + bloodPos.h / 2) + 18;
        badges.push({
          parentId: u.id,
          x: bx,
          y: by,
          hiddenCount: u.hiddenCount,
          isOpen: u.hiddenCount === 0 && u.isExpandedInCore,
          text:
            u.hiddenCount > 0
              ? "+" + u.hiddenCount + " " + u.collapseLabel
              : "− " + u.collapseLabel,
        });
      }
    }

    for (let i = 0; i < roots.length; i++) {
      place(roots[i], 240 - globalMinRelX + rootOffsets[i]);
    }

    // Compute overall bounding box
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - n.w / 2);
      maxX = Math.max(maxX, n.x + n.w / 2);
      minY = Math.min(minY, n.y - n.h / 2);
      maxY = Math.max(maxY, n.y + n.h / 2);
    }
    for (const b of badges) {
      maxY = Math.max(maxY, b.y + 20);
    }

    return {
      nodes,
      marriageLines,
      descentGroups,
      badges,
      genBand,
      sortedGens,
      bounds: {
        minX: minX - 240,
        minY: minY - 60,
        maxX: maxX + 80,
        maxY: maxY + 80,
      },
    };
  }

  // ── Render Desktop Interactive SVG Canvas ────────────────────────────
  function renderCanvas(visible, opts) {
    const layout = buildFamilyUnitTree(visible);
    if (!layout) return;

    state.bounds = layout.bounds;
    state.nodePos.clear();

    els.layerBands.innerHTML = "";
    els.layerLines.innerHTML = "";
    els.layerNodes.innerHTML = "";
    els.layerBadges.innerHTML = "";

    // 1. Subtle generation bands & left-margin labels
    const genMetaByIdx = new Map(DATA.generations.map((g) => [g.index, g]));
    for (const gIdx of layout.sortedGens) {
      const band = layout.genBand.get(gIdx);
      const meta = genMetaByIdx.get(gIdx);
      if (!band || !meta) continue;
      const bandTop = band.y - band.halfH - 22;
      els.layerBands.appendChild(
        svgEl("line", {
          class: "ft-svg-band-line",
          x1: layout.bounds.minX + 20,
          y1: bandTop,
          x2: layout.bounds.maxX - 20,
          y2: bandTop,
        })
      );
      const labelX = layout.bounds.minX + 26;
      els.layerBands.appendChild(
        svgEl(
          "text",
          { class: "ft-svg-band-label", x: labelX, y: bandTop + 18 },
          "GEN " + meta.roman
        )
      );
      els.layerBands.appendChild(
        svgEl(
          "text",
          { class: "ft-svg-band-sub", x: labelX, y: bandTop + 34 },
          meta.label
        )
      );
    }

    // 2. Descent connectors (clean rounded rail / Bezier bus — never slashes text!)
    for (const grp of layout.descentGroups) {
      const { parentX, stemStartY, busY, kids } = grp;
      if (kids.length === 1) {
        const k = kids[0];
        if (Math.abs(k.x - parentX) < 2) {
          els.layerLines.appendChild(
            svgEl("path", {
              class: "ft-svg-descent",
              d: `M ${parentX} ${stemStartY} L ${k.x} ${k.topY}`,
            })
          );
        } else {
          const midY = (stemStartY + k.topY) / 2;
          els.layerLines.appendChild(
            svgEl("path", {
              class: "ft-svg-descent",
              d: `M ${parentX} ${stemStartY} C ${parentX} ${midY}, ${k.x} ${midY}, ${k.x} ${k.topY}`,
            })
          );
        }
      } else {
        // Stem down to busY
        els.layerLines.appendChild(
          svgEl("path", {
            class: "ft-svg-descent",
            d: `M ${parentX} ${stemStartY} L ${parentX} ${busY}`,
          })
        );
        // Horizontal rail spanning leftmost to rightmost child (including parentX)
        const xs = kids.map((k) => k.x).concat([parentX]);
        const leftMost = Math.min(...xs);
        const rightMost = Math.max(...xs);
        els.layerLines.appendChild(
          svgEl("path", {
            class: "ft-svg-descent",
            d: `M ${leftMost} ${busY} L ${rightMost} ${busY}`,
          })
        );
        // Vertical drop from busY to each child top center
        for (const k of kids) {
          els.layerLines.appendChild(
            svgEl("path", {
              class: "ft-svg-descent",
              d: `M ${k.x} ${busY} L ${k.x} ${k.topY}`,
            })
          );
        }
      }
    }

    // 3. Marriage ties
    for (const m of layout.marriageLines) {
      els.layerLines.appendChild(
        svgEl("line", {
          class: m.secondary ? "ft-svg-marriage ft-svg-marriage--secondary" : "ft-svg-marriage",
          x1: m.x1,
          y1: m.y,
          x2: m.x2,
          y2: m.y,
        })
      );
      els.layerLines.appendChild(
        svgEl("circle", {
          class: "ft-svg-marriage-knot",
          cx: m.midX,
          cy: m.y,
          r: 3.2,
        })
      );
    }

    // 4. Person cards
    for (const n of layout.nodes) {
      const p = n.person;
      state.nodePos.set(p.id, { x: n.x, y: n.y, w: n.w, h: n.h });

      const classes = ["ft-node"];
      if (!p.hasPhoto) classes.push("ft-node--plate");
      if (p.featured) classes.push("ft-node--featured");
      if (state.selectedId === p.id) classes.push("is-selected");
      if (state.photosOnly && !p.hasPhoto) classes.push("is-dimmed");

      const tilt = p.hasPhoto && p.tilt ? p.tilt : 0;
      const g = svgEl("g", {
        class: classes.join(" "),
        "data-person-id": p.id,
        transform: `translate(${n.x}, ${n.y}) rotate(${tilt})`,
        role: "button",
        tabindex: "0",
        "aria-label": `${p.name}${p.dates ? " (" + p.dates + ")" : ""}`,
      });

      const halfW = n.w / 2;
      const halfH = n.h / 2;
      const accentColor = BRANCH_COLOR[p.branch] || BRANCH_COLOR.core;

      if (p.hasPhoto) {
        // Scrapbook photo card: mat + portrait + clean 2-line name + dates
        g.appendChild(
          svgEl("rect", {
            class: "ft-node__backing",
            x: -halfW,
            y: -halfH,
            width: n.w,
            height: n.h,
            rx: 3,
            filter: state.selectedId === p.id ? "url(#ft-shadow-active)" : "url(#ft-shadow)",
          })
        );

        // Portrait frame inside top of card
        const imgW = n.w - 16;
        const imgH = 122;
        const imgX = -imgW / 2;
        const imgY = -halfH + 8;
        g.appendChild(
          svgEl("image", {
            x: imgX,
            y: imgY,
            width: imgW,
            height: imgH,
            href: p.photo,
            preserveAspectRatio: "xMidYMid slice",
          })
        );
        g.appendChild(
          svgEl("rect", {
            class: "ft-node__photo-frame",
            x: imgX,
            y: imgY,
            width: imgW,
            height: imgH,
          })
        );

        // Subtle branch indicator strip along top edge
        g.appendChild(
          svgEl("rect", {
            class: "ft-node__branch-bar",
            x: -halfW,
            y: -halfH,
            width: n.w,
            height: 3,
            rx: 1,
            fill: accentColor,
          })
        );

        // Name (wrapped up to 3 lines cleanly so full names are never clipped)
        const nameLines = wrapLines(p.name, 21, 3);
        let textY = imgY + imgH + 16;
        const nameEl = svgEl("text", {
          class: "ft-node__name",
          x: 0,
          y: textY,
          "text-anchor": "middle",
        });
        nameLines.forEach((ln, idx) => {
          nameEl.appendChild(
            svgEl("tspan", { x: 0, dy: idx === 0 ? 0 : 13 }, ln)
          );
        });
        g.appendChild(nameEl);
        textY += (nameLines.length - 1) * 13 + 14;

        // Nickname or Dates line (fit neatly inside bottom of card)
        if (p.nickname && nameLines.length <= 2) {
          g.appendChild(
            svgEl(
              "text",
              { class: "ft-node__nick", x: 0, y: textY, "text-anchor": "middle" },
              "“" + p.nickname + "”"
            )
          );
          textY += 13;
        }
        if (p.dates) {
          g.appendChild(
            svgEl(
              "text",
              { class: "ft-node__dates", x: 0, y: Math.min(textY, halfH - 8), "text-anchor": "middle" },
              p.dates
            )
          );
        }

        // Small green FamilySearch indicator dot in top-right corner of card
        if (p.fsId) {
          const fsG = svgEl("g", { transform: `translate(${halfW - 12}, ${-halfH + 14})` });
          fsG.appendChild(svgEl("circle", { class: "ft-node__fs-dot", cx: 0, cy: 0, r: 6 }));
          fsG.appendChild(svgEl("path", { class: "ft-node__fs-tree", d: "M 0 -3.4 L 3 2 L -3 2 Z" }));
          fsG.appendChild(svgEl("rect", { class: "ft-node__fs-tree", x: -0.7, y: 1.8, width: 1.4, height: 1.9 }));
          g.appendChild(fsG);
        }
      } else {
        // Compact archival nameplate
        g.appendChild(
          svgEl("rect", {
            class: "ft-node__backing",
            x: -halfW,
            y: -halfH,
            width: n.w,
            height: n.h,
            rx: 5,
            filter: state.selectedId === p.id ? "url(#ft-shadow-active)" : "url(#ft-shadow)",
          })
        );
        // Left branch color accent strip
        g.appendChild(
          svgEl("rect", {
            class: "ft-node__branch-bar",
            x: -halfW,
            y: -halfH,
            width: 4,
            height: n.h,
            rx: 2,
            fill: accentColor,
          })
        );

        const nameLines = wrapLines(p.name, 21, 3);
        const hasNick = Boolean(p.nickname && nameLines.length <= 2);
        const totalTextLines = nameLines.length + (hasNick ? 1 : 0) + (p.dates ? 1 : 0);
        let textY = -(totalTextLines - 1) * 6.4 + 3;

        const nameEl = svgEl("text", {
          class: "ft-node__name",
          x: 2,
          y: textY,
          "text-anchor": "middle",
        });
        nameLines.forEach((ln, idx) => {
          nameEl.appendChild(svgEl("tspan", { x: 2, dy: idx === 0 ? 0 : 13 }, ln));
        });
        g.appendChild(nameEl);
        textY += (nameLines.length - 1) * 13 + 13.5;

        if (hasNick) {
          g.appendChild(
            svgEl(
              "text",
              { class: "ft-node__nick", x: 2, y: textY, "text-anchor": "middle" },
              "“" + p.nickname + "”"
            )
          );
          textY += 12.5;
        }
        if (p.dates) {
          g.appendChild(
            svgEl(
              "text",
              { class: "ft-node__dates", x: 2, y: textY, "text-anchor": "middle" },
              p.dates
            )
          );
        }

        if (p.fsId) {
          const fsG = svgEl("g", { transform: `translate(${halfW - 10}, ${-halfH + 10})` });
          fsG.appendChild(svgEl("circle", { class: "ft-node__fs-dot", cx: 0, cy: 0, r: 4.5 }));
          g.appendChild(fsG);
        }
      }

      els.layerNodes.appendChild(g);
    }

    // 5. Interactive +N / − branch expand badges
    for (const b of layout.badges) {
      const w = Math.max(66, b.text.length * 6.8 + 18);
      const h = 21;
      const g = svgEl("g", {
        class: b.isOpen ? "ft-expand-badge ft-expand-badge--open" : "ft-expand-badge",
        "data-toggle-parent": b.parentId,
        transform: `translate(${b.x}, ${b.y})`,
        role: "button",
        tabindex: "0",
        "aria-label": b.isOpen ? `Collapse ${b.text}` : `Expand ${b.text}`,
      });
      g.appendChild(
        svgEl("rect", {
          class: "ft-expand-badge__bg",
          x: -w / 2,
          y: -h / 2,
          width: w,
          height: h,
          rx: h / 2,
        })
      );
      g.appendChild(
        svgEl(
          "text",
          {
            class: "ft-expand-badge__text",
            x: 0,
            y: 3.3,
            "text-anchor": "middle",
          },
          b.text
        )
      );
      els.layerBadges.appendChild(g);
    }

    if (opts && opts.initialFrame) {
      frameInitialView();
    } else if (opts && opts.fit) {
      fitToView(false);
    } else if (opts && opts.keepAnchorId && state.nodePos.has(opts.keepAnchorId)) {
      centerOnPerson(opts.keepAnchorId, state.scale, true);
    } else {
      applyTransform(false);
    }
  }

  // On very wide views (like Scrapbook Core with 6 cousin branches),
  // frame the upper-center lineage cleanly at a readable scale instead of
  // shrinking cards down to ants. Users can still click "Fit" anytime.
  function frameInitialView() {
    const rect = els.canvasStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const bw = Math.max(100, state.bounds.maxX - state.bounds.minX);
    const bh = Math.max(100, state.bounds.maxY - state.bounds.minY);
    const pad = 28;
    const fullFitScale = Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh);
    if (fullFitScale >= 0.48) {
      fitToView(false);
      return;
    }
    // Frame from Christopher the Emigrant down through Dr. Christopher & Amy's row at ~0.58 scale
    const anchor = state.nodePos.get("christopher_3rd") || state.nodePos.get("emigrant");
    const em = state.nodePos.get("emigrant");
    if (!anchor || !em) {
      fitToView(false);
      return;
    }
    const targetScale = 0.56;
    state.scale = targetScale;
    state.tx = rect.width / 2 - anchor.x * targetScale;
    state.ty = 34 - (em.y - em.h / 2) * targetScale;
    applyTransform(false);
  }

  // ── Pan / Zoom Engine ────────────────────────────────────────────────
  function applyTransform(animate) {
    if (animate) {
      els.viewport.style.transition = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)";
    } else {
      els.viewport.style.transition = "none";
    }
    els.viewport.setAttribute(
      "transform",
      `translate(${state.tx.toFixed(2)}, ${state.ty.toFixed(2)}) scale(${state.scale.toFixed(4)})`
    );
  }

  function fitToView(animate) {
    const rect = els.canvasStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const bw = Math.max(100, state.bounds.maxX - state.bounds.minX);
    const bh = Math.max(100, state.bounds.maxY - state.bounds.minY);
    const pad = 28;
    const sx = (rect.width - pad * 2) / bw;
    const sy = (rect.height - pad * 2) / bh;
    const nextScale = Math.max(0.18, Math.min(1.15, Math.min(sx, sy)));
    state.scale = nextScale;
    state.tx = (rect.width - bw * nextScale) / 2 - state.bounds.minX * nextScale;
    state.ty = (rect.height - bh * nextScale) / 2 - state.bounds.minY * nextScale;
    applyTransform(Boolean(animate));
  }

  function centerOnPerson(personId, targetScale, animate) {
    const pos = state.nodePos.get(personId);
    const rect = els.canvasStage.getBoundingClientRect();
    if (!pos || !rect.width || !rect.height) return;
    const s = targetScale ? Math.max(0.2, Math.min(2.2, targetScale)) : Math.max(state.scale, 0.92);
    state.scale = s;
    state.tx = rect.width / 2 - pos.x * s;
    state.ty = rect.height / 2 - pos.y * s;
    applyTransform(Boolean(animate));
  }

  function zoomAt(factor, clientX, clientY, animate) {
    const rect = els.canvasStage.getBoundingClientRect();
    const cx = clientX !== undefined ? clientX - rect.left : rect.width / 2;
    const cy = clientY !== undefined ? clientY - rect.top : rect.height / 2;
    const nextScale = Math.max(0.16, Math.min(2.6, state.scale * factor));
    const ratio = nextScale / state.scale;
    state.tx = cx - (cx - state.tx) * ratio;
    state.ty = cy - (cy - state.ty) * ratio;
    state.scale = nextScale;
    applyTransform(Boolean(animate));
  }

  function pulsePersonOnCanvas(personId) {
    const pos = state.nodePos.get(personId);
    if (!pos) return;
    const ring = svgEl("rect", {
      class: "ft-pulse-ring",
      x: pos.x - pos.w / 2 - 6,
      y: pos.y - pos.h / 2 - 6,
      width: pos.w + 12,
      height: pos.h + 12,
      rx: 8,
    });
    els.layerBadges.appendChild(ring);
    setTimeout(() => ring.remove(), 2700);
  }

  // Pointer pan + pinch zoom on canvas stage
  (function bindCanvasGestures() {
    const pointers = new Map();
    let dragStart = null;
    let dragged = false;
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchMid = null;
    let pinchStartTx = 0;
    let pinchStartTy = 0;

    function dist(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    els.canvasStage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        dragStart = { x: e.clientX, y: e.clientY, tx: state.tx, ty: state.ty };
        dragged = false;
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const rect = els.canvasStage.getBoundingClientRect();
        pinchStartDist = dist(pts[0], pts[1]);
        pinchStartScale = state.scale;
        pinchStartTx = state.tx;
        pinchStartTy = state.ty;
        pinchMid = {
          x: (pts[0].x + pts[1].x) / 2 - rect.left,
          y: (pts[0].y + pts[1].y) / 2 - rect.top,
        };
        dragStart = null;
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2 && pinchStartDist > 0 && pinchMid) {
        const pts = Array.from(pointers.values());
        const d = dist(pts[0], pts[1]);
        const nextScale = Math.max(0.16, Math.min(2.6, pinchStartScale * (d / pinchStartDist)));
        const ratio = nextScale / pinchStartScale;
        state.scale = nextScale;
        state.tx = pinchMid.x - (pinchMid.x - pinchStartTx) * ratio;
        state.ty = pinchMid.y - (pinchMid.y - pinchStartTy) * ratio;
        applyTransform(false);
        dragged = true;
      } else if (pointers.size === 1 && dragStart) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (!dragged && Math.hypot(dx, dy) > 6) {
          dragged = true;
          els.canvasStage.classList.add("is-dragging");
        }
        if (dragged) {
          state.tx = dragStart.tx + dx;
          state.ty = dragStart.ty + dy;
          applyTransform(false);
        }
      }
    });

    function endPointer(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStartDist = 0;
      if (pointers.size === 0) {
        els.canvasStage.classList.remove("is-dragging");
        dragStart = null;
      } else if (pointers.size === 1) {
        const rem = Array.from(pointers.values())[0];
        dragStart = { x: rem.x, y: rem.y, tx: state.tx, ty: state.ty };
      }
    }
    window.addEventListener("pointerup", endPointer);
    window.addEventListener("pointercancel", endPointer);

    // Wheel zoom centered at pointer
    els.canvasStage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
        zoomAt(factor, e.clientX, e.clientY, false);
      },
      { passive: false }
    );

    // Click delegation for nodes & expand badges (ignored if user was dragging)
    els.svg.addEventListener("click", (e) => {
      if (dragged) {
        dragged = false;
        return;
      }
      const badge = e.target.closest("[data-toggle-parent]");
      if (badge) {
        e.stopPropagation();
        toggleParentExpansion(badge.getAttribute("data-toggle-parent"));
        return;
      }
      const node = e.target.closest("[data-person-id]");
      if (node) {
        e.stopPropagation();
        openDossier(node.getAttribute("data-person-id"));
      }
    });

    els.svg.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const badge = e.target.closest("[data-toggle-parent]");
      if (badge) {
        e.preventDefault();
        toggleParentExpansion(badge.getAttribute("data-toggle-parent"));
        return;
      }
      const node = e.target.closest("[data-person-id]");
      if (node) {
        e.preventDefault();
        openDossier(node.getAttribute("data-person-id"));
      }
    });
  })();

  // ── Render Touch-Friendly Generational Explorer (Mobile Default) ─────
  function renderExplorer(visible) {
    els.explorer.innerHTML = "";

    // Build list of visible people (if photosOnly active, filter directly to photo holders!)
    const displayPeople = DATA.people.filter(
      (p) => visible.has(p.id) && (!state.photosOnly || p.hasPhoto)
    );

    // Group by generation
    for (const gen of DATA.generations) {
      const genPeople = displayPeople.filter((p) => p.generation === gen.index);
      if (!genPeople.length) continue;

      const section = document.createElement("section");
      section.className = "ft-gen-section";

      const isCollapsed = state.collapsedGens.has(gen.index);
      const header = document.createElement("button");
      header.type = "button";
      header.className = "ft-gen-header";
      header.setAttribute("aria-expanded", String(!isCollapsed));
      header.innerHTML = `
        <span class="ft-gen-header__left">
          <span class="ft-gen-roman">Gen ${gen.roman}</span>
          <span class="ft-gen-title">${escapeHtml(gen.label)}</span>
          <span class="ft-gen-era">${escapeHtml(gen.era)}</span>
        </span>
        <span class="ft-gen-header__right">
          <span>${genPeople.length} ${genPeople.length === 1 ? "person" : "people"}</span>
          <span class="ft-gen-chevron" aria-hidden="true">▾</span>
        </span>
      `;
      header.addEventListener("click", () => {
        if (state.collapsedGens.has(gen.index)) state.collapsedGens.delete(gen.index);
        else state.collapsedGens.add(gen.index);
        renderExplorer(computeVisibleSet());
      });
      section.appendChild(header);

      const body = document.createElement("div");
      body.className = "ft-gen-body";
      if (isCollapsed) body.hidden = true;

      // Build family units within this generation (pair primary lineage person + visible spouses)
      const placed = new Set();
      const units = [];
      for (const p of genPeople) {
        if (placed.has(p.id)) continue;
        // Prefer starting a couple unit from the primary lineage partner for this view
        if (!isPrimaryForCurrentView(p.id)) {
          const primarySpouse = (p.spouses || []).find(
            (sid) => isPrimaryForCurrentView(sid) && genPeople.some((gp) => gp.id === sid)
          );
          if (primarySpouse && !placed.has(primarySpouse)) continue;
        } else if (state.branch !== "perry_walker" && !isBloodline.has(p.id)) {
          // Outside Perry & Walker mode, keep FitzSimons bloodline spouse as unit primary (e.g. Amy over Jamie)
          const fitzSpouse = (p.spouses || []).find(
            (sid) => isBloodline.has(sid) && genPeople.some((gp) => gp.id === sid)
          );
          if (fitzSpouse && !placed.has(fitzSpouse)) continue;
        }
        placed.add(p.id);
        const members = [p];
        for (const sid of p.spouses || []) {
          const sp = byId.get(sid);
          if (sp && genPeople.some((gp) => gp.id === sid) && !placed.has(sid)) {
            placed.add(sid);
            members.push(sp);
          }
        }
        const parentKey = p.parents && p.parents.length ? p.parents.join("|") : "__root__";
        units.push({ primary: p, members, parentKey });
      }
      // Catch any remaining spouse-only cards when photosOnly hid their bloodline partner
      for (const p of genPeople) {
        if (placed.has(p.id)) continue;
        placed.add(p.id);
        units.push({ primary: p, members: [p], parentKey: "__other__" });
      }

      // Group units by parentKey so siblings appear under a clean "Children of ..." cluster label
      const clusters = new Map();
      for (const u of units) {
        if (!clusters.has(u.parentKey)) clusters.set(u.parentKey, []);
        clusters.get(u.parentKey).push(u);
      }

      for (const [pKey, clusterUnits] of clusters.entries()) {
        const clusterEl = document.createElement("div");
        clusterEl.className = "ft-cluster";

        if (pKey !== "__root__" && pKey !== "__other__") {
          const parNames = pKey
            .split("|")
            .map((id) => {
              const par = byId.get(id);
              return par ? (par.nickname ? `${par.name} (“${par.nickname}”)` : par.name) : "";
            })
            .filter(Boolean);
          if (parNames.length) {
            const lbl = document.createElement("p");
            lbl.className = "ft-cluster__label";
            lbl.textContent = "Children of " + parNames.join(" & ");
            clusterEl.appendChild(lbl);
          }
        }

        const grid = document.createElement("div");
        grid.className = "ft-cluster__grid";

        for (const u of clusterUnits) {
          const card = document.createElement("article");
          card.className = "ft-unit-card";
          card.setAttribute("data-branch", u.primary.branch || "core");
          if (u.members.some((m) => m.id === state.selectedId)) {
            card.classList.add("is-highlighted");
          }

          u.members.forEach((m, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ft-unit-member" + (m.featured ? " ft-unit-member--featured" : "");
            btn.setAttribute("data-explorer-person", m.id);

            let spouseTag = "";
            if (idx > 0) {
              const mMeta = marriageByPair.get(pairKey(u.primary.id, m.id));
              const tagText = mMeta && mMeta.label ? mMeta.label : "Spouse";
              spouseTag = `<span class="ft-unit-spouse-tag">${escapeHtml(tagText)}</span>`;
            }

            const avatarHtml = m.hasPhoto
              ? `<span class="ft-unit-thumb-wrap"><img class="ft-unit-thumb" src="${escapeAttr(m.photo)}" alt="${escapeAttr(m.name)}" loading="lazy" /></span>`
              : `<span class="ft-unit-monogram" aria-hidden="true">${escapeHtml(getInitials(m.name))}</span>`;

            const badgesHtml =
              (m.hasPhoto ? `<span class="ft-badge-photo">Portrait</span>` : "") +
              (m.fsId ? `<span class="ft-badge-fs">${escapeHtml(m.fsId)}</span>` : "");

            btn.innerHTML = `
              ${avatarHtml}
              <span class="ft-unit-info">
                <span class="ft-unit-name-row">
                  <span class="ft-unit-name">${escapeHtml(m.name)}</span>
                  ${m.nickname ? `<span class="ft-unit-nick">“${escapeHtml(m.nickname)}”</span>` : ""}
                  ${spouseTag}
                </span>
                <span class="ft-unit-dates">
                  ${m.dates ? `<span>${escapeHtml(m.dates)}</span>` : ""}
                  ${badgesHtml}
                </span>
                ${m.note ? `<span class="ft-unit-note">${escapeHtml(m.note)}</span>` : ""}
              </span>
            `;
            btn.addEventListener("click", () => openDossier(m.id));
            card.appendChild(btn);
          });

          // Footer with marriage info & inline expand button if this parent has hidden collateral kids
          const allKids = childrenByPerson.get(u.primary.id) || [];
          const hiddenKids = allKids.filter((k) => !visible.has(k.id));
          const isExpandedInCore =
            state.branch === "core" && state.expandedParents.has(u.primary.id);
          const firstMarriage =
            u.members.length > 1
              ? marriageByPair.get(pairKey(u.members[0].id, u.members[1].id))
              : null;

          if (
            (state.branch === "core" && (hiddenKids.length > 0 || isExpandedInCore)) ||
            (firstMarriage && firstMarriage.date)
          ) {
            const footer = document.createElement("div");
            footer.className = "ft-unit-footer";

            if (firstMarriage && firstMarriage.date) {
              const mSpan = document.createElement("span");
              mSpan.className = "ft-unit-marriage-info";
              mSpan.textContent =
                "m. " + firstMarriage.date + (firstMarriage.place ? " · " + firstMarriage.place : "");
              footer.appendChild(mSpan);
            } else {
              footer.appendChild(document.createElement("span"));
            }

            if (state.branch === "core" && (hiddenKids.length > 0 || isExpandedInCore)) {
              const expBtn = document.createElement("button");
              expBtn.type = "button";
              const isOpen = hiddenKids.length === 0 && isExpandedInCore;
              expBtn.className = "ft-unit-expand-btn" + (isOpen ? " is-open" : "");
              const lbl =
                u.primary.collapseLabel || (hiddenKids.length === 1 ? "child" : "children");
              expBtn.textContent = isOpen
                ? `Hide ${lbl}`
                : `+${hiddenKids.length} ${lbl} ▸`;
              expBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                toggleParentExpansion(u.primary.id);
              });
              footer.appendChild(expBtn);
            }
            card.appendChild(footer);
          }

          grid.appendChild(card);
        }

        clusterEl.appendChild(grid);
        body.appendChild(clusterEl);
      }

      section.appendChild(body);
      els.explorer.appendChild(section);
    }
  }

  // ── Person Detail Dossier ────────────────────────────────────────────
  function openDossier(rawId, options) {
    const id = resolveId(rawId);
    const p = id ? byId.get(id) : null;
    if (!p) return;

    state.selectedId = id;
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#person=" + encodeURIComponent(id));
    }

    // Update highlight on SVG nodes & Explorer cards
    for (const el of els.layerNodes.querySelectorAll(".ft-node.is-selected")) {
      el.classList.remove("is-selected");
    }
    const activeNode = els.layerNodes.querySelector(`[data-person-id="${CSS.escape(id)}"]`);
    if (activeNode) activeNode.classList.add("is-selected");

    const genMeta = DATA.generations.find((g) => g.index === p.generation);
    const branchMeta = DATA.branches.find((b) => b.id === p.branch);
    els.drawerEyebrow.textContent =
      (genMeta ? `Gen ${genMeta.roman} · ${genMeta.label}` : "") +
      (branchMeta && branchMeta.id !== "core" ? ` · ${branchMeta.shortLabel}` : "");

    // Build dossier body
    const heroMedia = p.hasPhoto
      ? `<div class="ft-dossier__photo-frame">
           <a href="${escapeAttr(p.photoLink)}" title="View original scrapbook page">
             <img class="ft-dossier__photo" src="${escapeAttr(p.photo)}" alt="${escapeAttr(p.name)}" />
           </a>
         </div>`
      : `<div class="ft-dossier__monogram" aria-hidden="true">${escapeHtml(getInitials(p.name))}</div>`;

    // Structured vital facts
    const facts = [];
    if (p.birthDate || p.birthPlace) {
      facts.push(["Born", [p.birthDate, p.birthPlace].filter(Boolean).join(" — ")]);
    }
    if (p.deathDate || p.deathPlace) {
      facts.push(["Died", [p.deathDate, p.deathPlace].filter(Boolean).join(" — ")]);
    }
    for (const spId of p.spouses || []) {
      const sp = byId.get(spId);
      const mMeta = marriageByPair.get(pairKey(p.id, spId));
      if (sp) {
        const prefix = mMeta && mMeta.label ? mMeta.label : "Married";
        const details = [sp.name, mMeta && mMeta.date, mMeta && mMeta.place]
          .filter(Boolean)
          .join(" · ");
        facts.push([prefix, details]);
      }
    }

    const factsHtml = facts.length
      ? `<dl class="ft-dossier__facts">${facts
          .map(([dt, dd]) => `<dt>${escapeHtml(dt)}</dt><dd>${escapeHtml(dd)}</dd>`)
          .join("")}</dl>`
      : "";

    // External & Archive links
    const linkBtns = [];
    if (p.photoLink) {
      linkBtns.push(
        `<a class="ft-dossier__cta ft-dossier__cta--album" href="${escapeAttr(p.photoLink)}">View Scrapbook Page &rarr;</a>`
      );
    }
    if (p.pageLink && p.pageLink !== p.photoLink) {
      linkBtns.push(
        `<a class="ft-dossier__cta ft-dossier__cta--ref" href="${escapeAttr(p.pageLink)}">${escapeHtml(p.pageLinkLabel || "View Archive Reference")} &rarr;</a>`
      );
    }
    if (p.fsId) {
      linkBtns.push(
        `<a class="ft-dossier__cta ft-dossier__cta--fs" href="https://www.familysearch.org/tree/person/details/${escapeAttr(p.fsId)}" target="_blank" rel="noopener">FamilySearch (${escapeHtml(p.fsId)}) &#8599;</a>`
      );
    }

    // Relatives chips helpers
    function relSection(title, list) {
      if (!list.length) return "";
      const chips = list
        .map(({ person: rp, sub }) => {
          const thumb = rp.hasPhoto
            ? `<img class="ft-rel-chip__thumb" src="${escapeAttr(rp.photo)}" alt="" />`
            : "";
          return `<button type="button" class="ft-rel-chip" data-jump-person="${escapeAttr(rp.id)}">
            ${thumb}
            <span>${escapeHtml(rp.name)}${rp.nickname ? ` (“${escapeHtml(rp.nickname)}”)` : ""}</span>
            ${sub ? `<span class="ft-rel-chip__sub">${escapeHtml(sub)}</span>` : ""}
          </button>`;
        })
        .join("");
      return `<div class="ft-dossier__section">
        <h3 class="ft-dossier__section-title">${escapeHtml(title)}</h3>
        <div class="ft-rel-chips">${chips}</div>
      </div>`;
    }

    const parentsList = (p.parents || [])
      .map((pid) => byId.get(pid))
      .filter(Boolean)
      .map((rp) => ({ person: rp, sub: rp.dates }));

    const spousesList = (p.spouses || [])
      .map((sid) => byId.get(sid))
      .filter(Boolean)
      .map((rp) => {
        const mMeta = marriageByPair.get(pairKey(p.id, rp.id));
        const sub = [mMeta && mMeta.label, rp.dates].filter(Boolean).join(" · ");
        return { person: rp, sub };
      });

    const kidsList = (childrenByPerson.get(p.id) || []).map((rp) => ({
      person: rp,
      sub: rp.dates,
    }));

    // Siblings (sharing at least one parent)
    const siblingsSet = new Set();
    for (const parId of p.parents || []) {
      for (const sib of childrenByPerson.get(parId) || []) {
        if (sib.id !== p.id) siblingsSet.add(sib);
      }
    }
    const siblingsList = Array.from(siblingsSet).map((rp) => ({
      person: rp,
      sub: rp.dates,
    }));

    els.drawerBody.innerHTML = `
      <div class="ft-dossier__hero">
        ${heroMedia}
        <div class="ft-dossier__title-block">
          <h2 class="ft-dossier__name" id="ft-drawer-name">${escapeHtml(p.name)}</h2>
          ${p.nickname ? `<p class="ft-dossier__nick">“${escapeHtml(p.nickname)}”</p>` : ""}
          ${p.dates ? `<p class="ft-dossier__dates">${escapeHtml(p.dates)}</p>` : ""}
        </div>
      </div>
      ${p.note ? `<p class="ft-dossier__note">${escapeHtml(p.note)}</p>` : ""}
      ${factsHtml}
      ${linkBtns.length ? `<div class="ft-dossier__links">${linkBtns.join("")}</div>` : ""}
      ${relSection("Parents", parentsList)}
      ${relSection(spousesList.length > 1 ? "Spouses" : "Spouse", spousesList)}
      ${relSection(`Documented Children (${kidsList.length})`, kidsList)}
      ${relSection(`Siblings (${siblingsList.length})`, siblingsList)}
    `;

    // Bind chip clicks inside dossier
    for (const chip of els.drawerBody.querySelectorAll("[data-jump-person]")) {
      chip.addEventListener("click", () => {
        navigateToPerson(chip.getAttribute("data-jump-person"));
      });
    }

    els.drawerBackdrop.hidden = false;
    requestAnimationFrame(() => {
      els.drawerBackdrop.classList.add("is-open");
      els.drawer.classList.add("is-open");
      els.drawer.setAttribute("aria-hidden", "false");
    });

    if (options && options.focusCanvas && state.mode === "canvas") {
      centerOnPerson(id, Math.max(state.scale, 0.92), true);
      pulsePersonOnCanvas(id);
    }
  }

  function closeDossier() {
    els.drawer.classList.remove("is-open");
    els.drawerBackdrop.classList.remove("is-open");
    els.drawer.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      if (!els.drawer.classList.contains("is-open")) {
        els.drawerBackdrop.hidden = true;
      }
    }, 220);
  }

  // Ensure a person is visible (auto-expanding their branch if collapsed), then jump & open dossier
  function navigateToPerson(rawId) {
    const id = resolveId(rawId);
    const p = id ? byId.get(id) : null;
    if (!p) return;

    let visible = computeVisibleSet();
    if (!visible.has(id)) {
      if (state.branch === "core") {
        // Expand every FitzSimons ancestor of this person in Core mode
        for (const anc of getAncestors(id, true)) {
          if (isBloodline.has(anc)) state.expandedParents.add(anc);
        }
        // Also if person is a spouse of a non-core FitzSimons descendant, expand that spouse's ancestors
        for (const sp of p.spouses || []) {
          for (const anc of getAncestors(sp, true)) {
            if (isBloodline.has(anc)) state.expandedParents.add(anc);
          }
        }
        visible = computeVisibleSet();
      }
      if (!visible.has(id) && p.branch && p.branch !== "core") {
        // Switch cleanly to this person's dedicated branch view (e.g. Perry & Walker, Hampton, Hammond)
        state.branch = p.branch;
        syncBranchPills();
        visible = computeVisibleSet();
      }
      if (!visible.has(id)) {
        // Fallback to All Branches if still filtered out
        state.branch = "all";
        syncBranchPills();
        visible = computeVisibleSet();
      }
    }

    // Ensure generation isn't collapsed in explorer
    state.collapsedGens.delete(p.generation);
    render({ fit: false });

    if (state.mode === "canvas") {
      centerOnPerson(id, Math.max(state.scale, 0.95), true);
      pulsePersonOnCanvas(id);
    } else {
      const cardBtn = els.explorer.querySelector(`[data-explorer-person="${CSS.escape(id)}"]`);
      if (cardBtn) {
        cardBtn.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    openDossier(id);
  }

  function toggleParentExpansion(parentId) {
    if (state.branch !== "core") return;
    if (state.expandedParents.has(parentId)) {
      state.expandedParents.delete(parentId);
      for (const desc of getDescendants(parentId)) {
        state.expandedParents.delete(desc);
      }
    } else {
      state.expandedParents.add(parentId);
    }
    render({ fit: false, keepAnchorId: parentId });
  }

  // ── Search Autocomplete ──────────────────────────────────────────────
  function searchPeople(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/);
    const matches = [];
    for (const p of DATA.people) {
      const hay = [p.name, p.nickname, p.dates, p.note, p.birthPlace, p.deathPlace, p.fsId]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (tokens.every((t) => hay.includes(t))) {
        let score = 0;
        if (p.name.toLowerCase().startsWith(q)) score += 4;
        else if (p.name.toLowerCase().includes(q)) score += 2;
        if (p.nickname && p.nickname.toLowerCase().includes(q)) score += 2;
        if (p.hasPhoto) score += 1;
        matches.push({ p, score });
      }
    }
    matches.sort((a, b) => b.score - a.score || a.p.generation - b.p.generation || a.p.name.localeCompare(b.p.name));
    return matches.slice(0, 12).map((m) => m.p);
  }

  function renderSearchDropdown() {
    const q = els.searchInput.value;
    els.searchClear.hidden = !q;
    if (!q.trim()) {
      els.searchResults.hidden = true;
      els.searchInput.setAttribute("aria-expanded", "false");
      state.searchFocusIdx = -1;
      return;
    }

    const hits = searchPeople(q);
    els.searchResults.innerHTML = "";
    if (!hits.length) {
      els.searchResults.innerHTML = `<div class="ft-search__empty">No relatives found matching “${escapeHtml(q)}”.</div>`;
    } else {
      hits.forEach((p, idx) => {
        const gen = DATA.generations.find((g) => g.index === p.generation);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ft-search__item" + (idx === state.searchFocusIdx ? " is-focused" : "");
        btn.setAttribute("role", "option");
        btn.innerHTML = `
          ${
            p.hasPhoto
              ? `<img class="ft-search__thumb" src="${escapeAttr(p.photo)}" alt="" />`
              : `<span class="ft-search__monogram" aria-hidden="true">${escapeHtml(getInitials(p.name))}</span>`
          }
          <span class="ft-search__meta">
            <span class="ft-search__name">${escapeHtml(p.name)}${p.nickname ? ` (“${escapeHtml(p.nickname)}”)` : ""}</span>
            <span class="ft-search__sub">${escapeHtml([p.dates, gen ? "Gen " + gen.roman : "", p.note].filter(Boolean).join(" · "))}</span>
          </span>
        `;
        btn.addEventListener("click", () => {
          els.searchResults.hidden = true;
          els.searchInput.setAttribute("aria-expanded", "false");
          navigateToPerson(p.id);
        });
        els.searchResults.appendChild(btn);
      });
    }
    els.searchResults.hidden = false;
    els.searchInput.setAttribute("aria-expanded", "true");
  }

  // ── UI Sync & Master Render ──────────────────────────────────────────
  function syncBranchPills() {
    for (const pill of els.branchPills.querySelectorAll(".ft-pill")) {
      const active = pill.getAttribute("data-branch") === state.branch;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-pressed", String(active));
    }
  }

  function syncModeButtons() {
    const isCanvas = state.mode === "canvas";
    els.modeCanvasBtn.setAttribute("aria-selected", String(isCanvas));
    els.modeExplorerBtn.setAttribute("aria-selected", String(!isCanvas));
    els.canvasShell.hidden = !isCanvas;
    els.explorer.hidden = isCanvas;
  }

  function updateStatusLine(visible) {
    const shownCount = state.photosOnly && state.mode === "explorer"
      ? DATA.people.filter((p) => visible.has(p.id) && p.hasPhoto).length
      : visible.size;
    const photoInView = DATA.people.filter((p) => visible.has(p.id) && p.hasPhoto).length;
    const branchMeta = DATA.branches.find((b) => b.id === state.branch);
    els.statusLine.textContent =
      `Showing ${shownCount} of ${DATA.stats.totalPeople} relatives (${photoInView} portraits)` +
      (branchMeta ? ` · ${branchMeta.label}` : "");
  }

  function render(opts) {
    const visible = computeVisibleSet();
    syncModeButtons();
    syncBranchPills();
    updateStatusLine(visible);

    if (state.mode === "canvas") {
      renderCanvas(visible, opts);
    } else {
      renderExplorer(visible);
    }
  }

  // ── Event Wiring ─────────────────────────────────────────────────────
  els.searchInput.addEventListener("input", () => {
    state.searchFocusIdx = -1;
    renderSearchDropdown();
  });

  els.searchInput.addEventListener("focus", () => {
    if (els.searchInput.value.trim()) renderSearchDropdown();
  });

  els.searchInput.addEventListener("keydown", (e) => {
    const items = els.searchResults.querySelectorAll(".ft-search__item");
    if (!items.length || els.searchResults.hidden) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      state.searchFocusIdx = (state.searchFocusIdx + 1) % items.length;
      renderSearchDropdown();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      state.searchFocusIdx = (state.searchFocusIdx - 1 + items.length) % items.length;
      renderSearchDropdown();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = items[state.searchFocusIdx >= 0 ? state.searchFocusIdx : 0];
      if (target) target.click();
    } else if (e.key === "Escape") {
      els.searchResults.hidden = true;
      els.searchInput.setAttribute("aria-expanded", "false");
    }
  });

  els.searchClear.addEventListener("click", () => {
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    els.searchResults.hidden = true;
    els.searchInput.focus();
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".ft-search")) {
      els.searchResults.hidden = true;
      els.searchInput.setAttribute("aria-expanded", "false");
    }
  });

  els.branchPills.addEventListener("click", (e) => {
    const pill = e.target.closest(".ft-pill");
    if (!pill) return;
    state.branch = pill.getAttribute("data-branch");
    if (state.branch === "core") {
      state.expandedParents.clear();
    }
    render({ fit: true });
  });

  els.photoToggle.addEventListener("click", () => {
    state.photosOnly = !state.photosOnly;
    els.photoToggle.setAttribute("aria-pressed", String(state.photosOnly));
    render({ fit: false });
  });

  els.modeCanvasBtn.addEventListener("click", () => {
    state.mode = "canvas";
    state.userPickedMode = true;
    render({ fit: true });
  });

  els.modeExplorerBtn.addEventListener("click", () => {
    state.mode = "explorer";
    state.userPickedMode = true;
    render({ fit: false });
  });

  els.zoomIn.addEventListener("click", () => zoomAt(1.25, undefined, undefined, true));
  els.zoomOut.addEventListener("click", () => zoomAt(1 / 1.25, undefined, undefined, true));
  els.zoomFit.addEventListener("click", () => fitToView(true));
  els.focusAmy.addEventListener("click", () => {
    if (!computeVisibleSet().has("amy")) {
      state.branch = "core";
      render({ fit: false });
    }
    centerOnPerson("amy", 0.95, true);
    pulsePersonOnCanvas("amy");
  });

  els.expandAll.addEventListener("click", () => {
    state.branch = "all";
    render({ fit: true });
  });

  els.collapseCollaterals.addEventListener("click", () => {
    state.branch = "core";
    state.expandedParents.clear();
    render({ fit: true });
  });

  els.drawerClose.addEventListener("click", closeDossier);
  els.drawerBackdrop.addEventListener("click", closeDossier);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDossier();
    } else if (e.key === "/" && document.activeElement !== els.searchInput && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      els.searchInput.focus();
    }
  });

  // Responsive mode switch on viewport resize (unless user explicitly picked a mode)
  function handleBreakpointChange() {
    if (!state.userPickedMode) {
      const desired = mobileMql.matches ? "explorer" : "canvas";
      if (desired !== state.mode) {
        state.mode = desired;
        render({ initialFrame: true });
        return;
      }
    }
    if (state.mode === "canvas") fitToView(false);
  }
  if (mobileMql.addEventListener) {
    mobileMql.addEventListener("change", handleBreakpointChange);
  }
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(handleBreakpointChange, 150);
  });

  // ── Utilities ────────────────────────────────────────────────────────
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }

  // ── Initial Boot ─────────────────────────────────────────────────────
  render({ initialFrame: true });

  // Support deep link hash: #person=amy (or legacy #person=mary_hadlock)
  const hashMatch = window.location.hash.match(/^#person=([^&]+)$/);
  if (hashMatch) {
    const targetId = decodeURIComponent(hashMatch[1]);
    if (resolveId(targetId)) {
      navigateToPerson(targetId);
    }
  }
})();
