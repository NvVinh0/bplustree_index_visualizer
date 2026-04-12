(function () {
  const mssvTree = new window.BPlusTree(3);
  const nameTree = new window.BPlusTree(3);

  const BLOCK_SIZE = 32;
  const RECORD_SIZE = 8;
  const RECORDS_PER_BLOCK = Math.floor(BLOCK_SIZE / RECORD_SIZE);
  const assumptionText = document.getElementById("assumptionText");
  assumptionText.textContent = `Assume block size = ${BLOCK_SIZE} bytes, record size = ${RECORD_SIZE} bytes.`;
  class HeapStorage {
    constructor(recordsPerBlock) {
      this.recordsPerBlock = recordsPerBlock;
      this.blocks = [];
      this.freeList = [];
      this.nextLinearSlot = 0;
    }

    allocateSlot() {
      if (this.freeList.length) return this.freeList.pop();

      const slot = this.nextLinearSlot;
      this.nextLinearSlot += 1;
      const block = Math.floor(slot / this.recordsPerBlock);
      const offset = slot % this.recordsPerBlock;

      while (this.blocks.length <= block) {
        this.blocks.push(new Array(this.recordsPerBlock).fill(null));
      }
      return { block, offset };
    }

    write(loc, record) {
      this.blocks[loc.block][loc.offset] = record;
    }

    read(loc) {
      const block = this.blocks[loc.block];
      return block ? block[loc.offset] : null;
    }

    freeSlot(loc) {
      if (!this.blocks[loc.block]) return;
      if (this.blocks[loc.block][loc.offset] === null) return;
      this.blocks[loc.block][loc.offset] = null;
      this.freeList.push({ block: loc.block, offset: loc.offset });
    }

    reset() {
      this.blocks = [];
      this.freeList = [];
      this.nextLinearSlot = 0;
    }
  }

  const storage = new HeapStorage(RECORDS_PER_BLOCK);

  const mssvInput = document.getElementById("mssvInput");
  const nameInput = document.getElementById("nameInput");
  const genderInput = document.getElementById("genderInput");

  const mssvOperationSelect = document.getElementById("mssvOperationSelect");
  const searchNameInput = document.getElementById("searchNameInput");

  const runMssvOpBtn = document.getElementById("runMssvOpBtn");
  const searchNameBtn = document.getElementById("searchNameBtn");
  const clearNameSearchBtn = document.getElementById("clearNameSearchBtn");
  const loadSampleBtn = document.getElementById("loadSampleBtn");
  const resetBtn = document.getElementById("resetBtn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");

  const tabAllBtn = document.getElementById("tabAllBtn");
  const tabSearchBtn = document.getElementById("tabSearchBtn");
  const tabMssvIndexBtn = document.getElementById("tabMssvIndexBtn");
  const treeTabMssvBtn = document.getElementById("treeTabMssvBtn");
  const treeTabNameBtn = document.getElementById("treeTabNameBtn");
  const recordsThead = document.getElementById("recordsThead");
  const recordsTbody = document.getElementById("recordsTbody");
  const nameIndexTbody = document.getElementById("nameIndexTbody");

  const stepCounter = document.getElementById("stepCounter");
  const stepTitle = document.getElementById("stepTitle");
  const stepDescription = document.getElementById("stepDescription");
  const pseudocodeEl = document.getElementById("pseudocode");

  const svg = d3.select("#treeSvg");
  const g = svg.append("g").attr("transform", "translate(40, 50)");
  const LEVEL_HEIGHT = 110;
  const SIBLING_GAP = 18;

  svg
    .append("defs")
    .append("marker")
    .attr("id", "leafArrow")
    .attr("viewBox", "0 0 10 10")
    .attr("refX", 8)
    .attr("refY", 5)
    .attr("markerWidth", 7)
    .attr("markerHeight", 7)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M 0 0 L 10 5 L 0 10 z")
    .attr("fill", "#94a3b8");

  const SAMPLE_RECORDS = [
    { mssv: 1001, hoVaTen: "Nguyen Van A", gioiTinh: "Nam" },
    { mssv: 1002, hoVaTen: "Tran Thi B", gioiTinh: "Nu" },
    { mssv: 1003, hoVaTen: "Le Van C", gioiTinh: "Nam" },
    { mssv: 1004, hoVaTen: "Nguyen Van A", gioiTinh: "Nu" },
    { mssv: 1005, hoVaTen: "Dang Van E", gioiTinh: "Khac" },
  ];

  let records = [];
  let nameSearchResults = [];
  let nameSearchExactMssv = new Set();
  let lastSearchMode = null; // "mssv" | "name" | null
  let recordTab = "all";

  let activeSteps = [];
  let activeCode = [];
  let stepIndex = -1;
  let activeTreeTab = "mssv";
  let operationTreeTab = "mssv";

  function normalizeText(v) {
    return (v || "").trim();
  }

  function normalizeSearchText(v) {
    return normalizeText(v)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function parseMssv() {
    const raw = String(mssvInput.value || "").trim();
    if (raw === "") return null;
    const n = Number(raw);
    return Number.isInteger(n) ? n : null;
  }

  function sameLoc(a, b) {
    return a && b && a.block === b.block && a.offset === b.offset;
  }

  function formatLoc(loc) {
    return `(${loc.block}, ${loc.offset})`;
  }

  function getTreeByTab(tab) {
    return tab === "name" ? nameTree : mssvTree;
  }

  function setTreeTab(tab) {
    activeTreeTab = tab;
    treeTabMssvBtn.classList.toggle("active", tab === "mssv");
    treeTabNameBtn.classList.toggle("active", tab === "name");
  }

  function getNodeMetrics(nodeData) {
    if (!nodeData.keys.length) return { outerWidth: 56, outerHeight: 30, cellWidths: [40], totalCellWidth: 40 };
    const cellWidths = nodeData.keys.map((k) => Math.max(40, String(k).length * 8 + 16));
    const totalCellWidth = cellWidths.reduce((a, b) => a + b, 0);
    return { outerWidth: totalCellWidth, outerHeight: 30, cellWidths, totalCellWidth };
  }

  function computeLayout(rootNode) {
    const byId = new Map();

    const weight = (node) => {
      node._metrics = getNodeMetrics(node);
      const selfWidth = node._metrics.outerWidth;
      if (!node.children.length) {
        node._weight = selfWidth;
        byId.set(node.id, node);
        return node._weight;
      }
      const childWeights = node.children.map((c) => weight(c));
      node._childWeights = childWeights;
      const childrenWidth = childWeights.reduce((sum, w) => sum + w, 0) + SIBLING_GAP * Math.max(0, node.children.length - 1);
      node._weight = Math.max(selfWidth, childrenWidth);
      byId.set(node.id, node);
      return node._weight;
    };

    const place = (node, cx, y) => {
      node._x = cx;
      node._y = y;
      if (!node.children.length) return;
      const totalChildrenWidth = node._childWeights.reduce((sum, w) => sum + w, 0) + SIBLING_GAP * Math.max(0, node.children.length - 1);
      let cursor = cx - totalChildrenWidth / 2;
      for (let i = 0; i < node.children.length; i += 1) {
        const child = node.children[i];
        const w = node._childWeights[i];
        const childCenter = cursor + w / 2;
        place(child, childCenter, y + LEVEL_HEIGHT);
        cursor += w + SIBLING_GAP;
      }
    };

    weight(rootNode);
    place(rootNode, 0, 0);

    const nodes = [];
    const edges = [];
    const collect = (node) => {
      nodes.push(node);
      for (let i = 0; i < node.children.length; i += 1) {
        edges.push({ source: node, target: node.children[i], childIndex: i });
        collect(node.children[i]);
      }
    };
    collect(rootNode);

    return { nodes, edges, byId };
  }

  function updatePseudocode(currentLine) {
    pseudocodeEl.innerHTML = "";
    if (!activeCode.length) {
      pseudocodeEl.textContent = "No active operation.";
      return;
    }
    activeCode.forEach((line, idx) => {
      const div = document.createElement("div");
      div.className = Number.isInteger(currentLine) && idx === currentLine ? "code-line active" : "code-line";
      div.textContent = line;
      pseudocodeEl.appendChild(div);
    });
  }

  function drawSnapshot(snapshot) {
    g.selectAll("*").remove();
    if (!snapshot || !snapshot.root) {
      svg.attr("viewBox", "0 0 1200 700");
      return;
    }

    const { nodes: laidOutNodes, edges: links, byId } = computeLayout(snapshot.root);

    g.selectAll("path.link")
      .data(links)
      .enter()
      .append("path")
      .attr("class", "link")
      .attr("d", (d) => {
        const sMetrics = d.source._metrics;
        const tMetrics = d.target._metrics;
        const childCount = d.source.children.length;
        const sourceLeft = d.source._x - sMetrics.outerWidth / 2;
        const pointerX = childCount <= 1 ? d.source._x : sourceLeft + (d.childIndex * sMetrics.outerWidth) / (childCount - 1);
        const sourceY = d.source._y + sMetrics.outerHeight / 2;
        const targetX = d.target._x;
        const targetY = d.target._y - tMetrics.outerHeight / 2;
        const midY = (sourceY + targetY) / 2;
        return `M${pointerX},${sourceY} C${pointerX},${midY} ${targetX},${midY} ${targetX},${targetY}`;
      });

    const nodeSelection = g
      .selectAll("g.node")
      .data(laidOutNodes, (d) => d.id)
      .enter()
      .append("g")
      .attr("class", (d) => {
        const cls = ["node"];
        if (d.leaf) cls.push("leaf");
        const hasKeyHighlight = Array.isArray(d.highlightedKeyIndexes) && d.highlightedKeyIndexes.length > 0;
        if (d.highlighted && !hasKeyHighlight) cls.push("highlight");
        return cls.join(" ");
      })
      .attr("transform", (d) => `translate(${d._x},${d._y})`);

    nodeSelection.each(function renderNode(d) {
      const node = d3.select(this);
      const metrics = d._metrics;

      node
        .append("rect")
        .attr("x", -metrics.outerWidth / 2)
        .attr("y", -metrics.outerHeight / 2)
        .attr("width", metrics.outerWidth)
        .attr("height", metrics.outerHeight);

      const keyGroup = node.append("g").attr("transform", `translate(${-metrics.totalCellWidth / 2}, -10)`);
      if (!d.keys.length) {
        keyGroup.append("rect").attr("class", "key-cell").attr("x", 0).attr("y", 0).attr("width", 40).attr("height", 20);
        keyGroup.append("text").attr("x", 20).attr("y", 14).attr("text-anchor", "middle").text("-");
        return;
      }

      const highlightedSet = new Set(d.highlightedKeyIndexes || []);
      let xCursor = 0;
      d.keys.forEach((key, i) => {
        const width = metrics.cellWidths[i];
        keyGroup.append("rect").attr("class", highlightedSet.has(i) ? "key-cell highlighted" : "key-cell").attr("x", xCursor).attr("y", 0).attr("width", width).attr("height", 20);
        keyGroup.append("text").attr("x", xCursor + width / 2).attr("y", 14).attr("text-anchor", "middle").text(String(key));
        xCursor += width;
      });
    });

    const leafLinks = [];
    for (let i = 0; i < snapshot.leaves.length - 1; i += 1) {
      const left = byId.get(snapshot.leaves[i]);
      const right = byId.get(snapshot.leaves[i + 1]);
      if (left && right) leafLinks.push({ left, right });
    }

    g.selectAll("path.leaf-link")
      .data(leafLinks)
      .enter()
      .append("path")
      .attr("class", "leaf-link")
      .attr("d", (d) => {
        const sx = d.left._x + d.left._metrics.outerWidth / 2;
        const sy = d.left._y + 8;
        const tx = d.right._x - d.right._metrics.outerWidth / 2;
        const ty = d.right._y + 8;
        return `M${sx},${sy} C${sx + 34},${sy} ${tx - 34},${ty} ${tx},${ty}`;
      });

    const minX = d3.min(laidOutNodes, (d) => d._x - d._metrics.outerWidth / 2) - 90;
    const maxX = d3.max(laidOutNodes, (d) => d._x + d._metrics.outerWidth / 2) + 90;
    const minY = d3.min(laidOutNodes, (d) => d._y - d._metrics.outerHeight / 2) - 60;
    const maxY = d3.max(laidOutNodes, (d) => d._y + d._metrics.outerHeight / 2) + 90;
    svg.attr("viewBox", `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);
  }

  function drawActiveTreeSnapshot() {
    drawSnapshot(getTreeByTab(activeTreeTab).toSerializable());
  }

  function showStep(index) {
    if (!activeSteps.length || index < 0 || index >= activeSteps.length) return;
    stepIndex = index;
    const s = activeSteps[stepIndex];

    stepCounter.textContent = `Step ${stepIndex + 1} / ${activeSteps.length}`;
    const phase = s.phase ? ` | Phase: ${s.phase}` : "";
    stepTitle.textContent = `Action: ${s.action}${phase} | Tree: ${operationTreeTab === "mssv" ? "MSSV" : "Name"}`;
    stepDescription.textContent =
      operationTreeTab === activeTreeTab
        ? s.description
        : `${s.description} (Switch to ${operationTreeTab === "mssv" ? "MSSV Tree" : "Name Tree"} tab to view step animation.)`;
    updatePseudocode(s.pseudocodeLine);
    if (operationTreeTab === activeTreeTab) drawSnapshot(s.snapshot);
    else drawActiveTreeSnapshot();
  }

  function runTreeOperation(result, treeType) {
    operationTreeTab = treeType;
    activeSteps = result.steps;
    activeCode = result.code;
    if (!activeSteps.length) {
      stepCounter.textContent = "No steps generated.";
      stepTitle.textContent = "Action: -";
      stepDescription.textContent = "";
      updatePseudocode(-1);
      drawActiveTreeSnapshot();
      return;
    }
    showStep(0);
  }

  function renderRecordTable() {
    if (recordTab === "mssv_index") {
      recordsThead.innerHTML = `<tr><th>MSSV</th><th>(Block, Offset)</th></tr>`;
      const entries = mssvTree.entries();
      recordsTbody.innerHTML = "";
      if (!entries.length) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 2;
        td.className = "records-empty";
        td.textContent = "No MSSV index entries.";
        tr.appendChild(td);
        recordsTbody.appendChild(tr);
        return;
      }
      entries.forEach((entry) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${entry.key}</td><td>${formatLoc(entry.value)}</td>`;
        recordsTbody.appendChild(tr);
      });
      return;
    }

    if (recordTab === "search" && lastSearchMode === "name") {
      recordsThead.innerHTML = `<tr><th>MSSV</th><th>Ho va ten</th><th>Gioi tinh</th><th>Match Type</th></tr>`;
    } else {
      recordsThead.innerHTML = `<tr><th>MSSV</th><th>Ho va ten</th><th>Gioi tinh</th></tr>`;
    }
    const source = recordTab === "all" ? records : nameSearchResults;
    recordsTbody.innerHTML = "";

    if (!source.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = recordTab === "search" && lastSearchMode === "name" ? 4 : 3;
      td.className = "records-empty";
      td.textContent = recordTab === "all" ? "No records." : "No matching records for current search.";
      tr.appendChild(td);
      recordsTbody.appendChild(tr);
      return;
    }

    source.forEach((r) => {
      const tr = document.createElement("tr");
      if (recordTab === "search" && lastSearchMode === "name") {
        const matchType = nameSearchExactMssv.has(r.mssv) ? "Exact" : "Prefix";
        tr.innerHTML = `<td>${r.mssv}</td><td>${r.originalName}</td><td>${r.gioiTinh}</td><td>${matchType}</td>`;
      } else {
        tr.innerHTML = `<td>${r.mssv}</td><td>${r.originalName}</td><td>${r.gioiTinh}</td>`;
      }
      recordsTbody.appendChild(tr);
    });
  }

  function renderNameIndexTable() {
    const entries = nameTree.entries();
    nameIndexTbody.innerHTML = "";
    if (!entries.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 2;
      td.className = "records-empty";
      td.textContent = "No name index entries.";
      tr.appendChild(td);
      nameIndexTbody.appendChild(tr);
      return;
    }

    entries.forEach((entry) => {
      const list = Array.isArray(entry.value) ? entry.value : [];
      const tr = document.createElement("tr");
      const displayNames = records
        .filter((r) => r.normalizedName === entry.key)
        .map((r) => r.originalName);
      tr.innerHTML = `<td>${entry.key}<br/><small>${displayNames.join(", ")}</small></td><td>${list.map((loc) => formatLoc(loc)).join(", ")}</td>`;
      nameIndexTbody.appendChild(tr);
    });
  }

  function setTableTab(tab) {
    recordTab = tab;
    tabAllBtn.classList.toggle("active", tab === "all");
    tabSearchBtn.classList.toggle("active", tab === "search");
    tabMssvIndexBtn.classList.toggle("active", tab === "mssv_index");
    renderRecordTable();
    renderNameIndexTable();
  }

  function insertRecordInternal(mssv, originalName, gioiTinh, withSteps) {
    if (mssvTree.search(mssv).found) {
      stepCounter.textContent = `MSSV ${mssv} already exists.`;
      return;
    }

    const normalizedName = normalizeSearchText(originalName);
    const loc = storage.allocateSlot();
    const rec = { mssv, originalName, normalizedName, gioiTinh };
    storage.write(loc, rec);
    records.push(rec);

    const result = withSteps ? mssvTree.insertSteps(mssv, loc) : (mssvTree.insert(mssv, loc), null);

    const foundName = nameTree.search(normalizedName);
    const list = foundName.found
      ? (Array.isArray(foundName.value) ? [...foundName.value] : [foundName.value])
      : [];
    list.push({ block: loc.block, offset: loc.offset });
    nameTree.insert(normalizedName, list);

    records.sort((a, b) => a.mssv - b.mssv);
    setTableTab("all");
    if (withSteps) runTreeOperation(result, "mssv");
    else drawActiveTreeSnapshot();
  }

  function deleteRecord() {
    const mssv = parseMssv();
    if (mssv === null) {
      stepCounter.textContent = "MSSV is required for deletion.";
      return;
    }

    const found = mssvTree.search(mssv);
    const result = mssvTree.deleteSteps(mssv);
    if (result.changed && found.found) {
      const loc = found.value;
      const rec = storage.read(loc);
      if (rec) {
        const nameEntry = nameTree.search(rec.normalizedName);
        if (nameEntry.found) {
          const list = Array.isArray(nameEntry.value) ? [...nameEntry.value] : [];
          const next = list.filter((p) => !sameLoc(p, loc));
          if (next.length === 0) nameTree.delete(rec.normalizedName);
          else nameTree.insert(rec.normalizedName, next);
        }
      }

      storage.freeSlot(loc);
      if (rec) {
        const idx = records.findIndex(
          (r) =>
            r.mssv === rec.mssv &&
            r.originalName === rec.originalName &&
            r.gioiTinh === rec.gioiTinh &&
            r.normalizedName === rec.normalizedName
        );
        if (idx !== -1) records.splice(idx, 1);
      }
      nameSearchResults = nameSearchResults.filter((r) => r.mssv !== mssv);
      if (nameSearchExactMssv.has(mssv)) nameSearchExactMssv.delete(mssv);
      setTableTab(recordTab);
    }

    runTreeOperation(result, "mssv");
  }

  function searchByMssv() {
    const mssv = parseMssv();
    if (mssv === null) {
      stepCounter.textContent = "MSSV is required for search.";
      return;
    }

    const result = mssvTree.searchSteps(mssv);
    runTreeOperation(result, "mssv");

    const found = mssvTree.search(mssv);
    if (found.found) {
      const rec = storage.read(found.value);
      nameSearchResults = rec ? [rec] : [];
    } else {
      nameSearchResults = [];
    }
    nameSearchExactMssv = new Set();
    lastSearchMode = "mssv";
    setTableTab("search");
  }

  function searchByName() {
    const q = normalizeSearchText(searchNameInput.value);
    if (!q) {
      stepCounter.textContent = "Ho va ten is required for search.";
      return;
    }

    const result = nameTree.searchSteps(q);
    runTreeOperation(result, "name");

    const exactEntry = nameTree.search(q);
    const exactLocs =
      exactEntry.found && Array.isArray(exactEntry.value)
        ? exactEntry.value
        : exactEntry.found && exactEntry.value
          ? [exactEntry.value]
          : [];

    const prefixEntries = nameTree
      .entries()
      .filter((entry) => String(entry.key).startsWith(q) && String(entry.key) !== q);
    const prefixLocs = prefixEntries.flatMap((entry) => (Array.isArray(entry.value) ? entry.value : []));

    const exactRecords = exactLocs.map((loc) => storage.read(loc)).filter(Boolean);
    const prefixRecords = prefixLocs
      .map((loc) => storage.read(loc))
      .filter((rec) => Boolean(rec) && !exactRecords.some((e) => e.mssv === rec.mssv));

    nameSearchExactMssv = new Set(exactRecords.map((r) => r.mssv));
    nameSearchResults = [...exactRecords, ...prefixRecords];
    lastSearchMode = "name";
    setTableTab("search");
  }

  function clearNameSearch() {
    searchNameInput.value = "";
    nameSearchResults = [];
    nameSearchExactMssv = new Set();
    lastSearchMode = null;
    setTableTab("all");
  }

  function resetAll() {
    mssvTree.reset();
    nameTree.reset();
    storage.reset();
    records = [];
    nameSearchResults = [];
    nameSearchExactMssv = new Set();
    lastSearchMode = null;
    activeSteps = [];
    activeCode = [];
    stepIndex = -1;

    stepCounter.textContent = "No active steps.";
    stepTitle.textContent = "Action: -";
    stepDescription.textContent = "Explanation will appear here.";
    updatePseudocode(-1);
    setTreeTab("mssv");
    operationTreeTab = "mssv";
    drawActiveTreeSnapshot();
    setTableTab("all");
  }

  function loadSample() {
    resetAll();
    SAMPLE_RECORDS.forEach((r) => insertRecordInternal(r.mssv, r.hoVaTen, r.gioiTinh, false));
    drawActiveTreeSnapshot();
    stepCounter.textContent = "Loaded sample records.";
    setTableTab("all");
  }

  runMssvOpBtn.addEventListener("click", () => {
    const op = mssvOperationSelect.value;
    if (op === "Insert") {
      const mssv = parseMssv();
      const originalName = normalizeText(nameInput.value);
      const gioiTinh = normalizeText(genderInput.value || "Nam");
      if (mssv === null || !originalName) {
        stepCounter.textContent = "MSSV (number) and Ho va ten are required.";
        return;
      }
      insertRecordInternal(mssv, originalName, gioiTinh, true);
    } else if (op === "Delete") deleteRecord();
    else searchByMssv();
  });

  searchNameBtn.addEventListener("click", searchByName);
  clearNameSearchBtn.addEventListener("click", clearNameSearch);
  resetBtn.addEventListener("click", resetAll);
  loadSampleBtn.addEventListener("click", loadSample);

  prevBtn.addEventListener("click", () => {
    if (!activeSteps.length) return;
    showStep(Math.max(0, stepIndex - 1));
  });
  nextBtn.addEventListener("click", () => {
    if (!activeSteps.length) return;
    showStep(Math.min(activeSteps.length - 1, stepIndex + 1));
  });

  tabAllBtn.addEventListener("click", () => setTableTab("all"));
  tabSearchBtn.addEventListener("click", () => setTableTab("search"));
  tabMssvIndexBtn.addEventListener("click", () => setTableTab("mssv_index"));

  treeTabMssvBtn.addEventListener("click", () => {
    setTreeTab("mssv");
    drawActiveTreeSnapshot();
  });
  treeTabNameBtn.addEventListener("click", () => {
    setTreeTab("name");
    drawActiveTreeSnapshot();
  });

  mssvInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runMssvOpBtn.click();
  });

  updatePseudocode(-1);
  setTreeTab("mssv");
  drawActiveTreeSnapshot();
  setTableTab("all");
})();
