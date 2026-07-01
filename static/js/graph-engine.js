/**
 * graph-engine.js — JS port of the C++ graph engine (src/graph_engine.cpp).
 * Runs BFS, DFS, Dijkstra and Kahn's topological sort entirely in the browser,
 * with an interactive SVG editor and step-by-step animation.
 */

const state = {
  nodes: [], edges: [], directed: false, weighted: false,
  algorithm: 'bfs', sourceNode: 0, speed: 500, mode: 'node',
  animating: false, visitLog: [], nextId: 0, dragging: null, edgeStart: null
};

const svg = document.getElementById('graph-svg');
const edgeLayer = document.getElementById('edge-layer');
const nodeLayer = document.getElementById('node-layer');
const $ = id => document.getElementById(id);
const label = id => state.nodes.find(n => n.id === id)?.label ?? id;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Adjacency + Algorithms ─────────────────────────────────────────────────
function buildAdjacency() {
  const adj = {}, wAdj = {}, inDeg = {};
  for (const n of state.nodes) { adj[n.id] = []; wAdj[n.id] = []; inDeg[n.id] = 0; }
  for (const e of state.edges) {
    adj[e.source].push(e.target);
    wAdj[e.source].push({ v: e.target, w: e.weight || 1 });
    if (!state.directed) { adj[e.target].push(e.source); wAdj[e.target].push({ v: e.source, w: e.weight || 1 }); }
    else inDeg[e.target]++;
  }
  return { adj, wAdj, inDeg };
}

// BFS marks nodes visited as they're enqueued (standard level-order traversal).
function runBFS(start) {
  const { adj } = buildAdjacency();
  const visited = new Set([start]);
  const queue = [start], steps = [];
  while (queue.length) {
    const node = queue.shift();
    steps.push({ type: 'visit', node });
    for (const nbr of adj[node]) if (!visited.has(nbr)) {
      visited.add(nbr);
      steps.push({ type: 'edge', from: node, to: nbr });
      queue.push(nbr);
    }
  }
  return { steps, algorithm: 'BFS', visitOrder: steps.filter(s => s.type === 'visit').map(s => s.node) };
}

// Iterative DFS with an explicit stack (avoids recursion / stack overflow).
function runDFS(start) {
  const { adj } = buildAdjacency();
  const visited = new Set();
  const stack = [start], steps = [];
  while (stack.length) {
    const node = stack.pop();
    if (visited.has(node)) continue;
    visited.add(node);
    steps.push({ type: 'visit', node });
    for (const nbr of [...adj[node]].reverse()) if (!visited.has(nbr)) {
      steps.push({ type: 'edge', from: node, to: nbr });
      stack.push(nbr);
    }
  }
  return { steps, algorithm: 'DFS', visitOrder: steps.filter(s => s.type === 'visit').map(s => s.node) };
}

function runDijkstra(start) {
  const { wAdj } = buildAdjacency();
  const dist = {}, steps = [];
  for (const n of state.nodes) dist[n.id] = Infinity;
  dist[start] = 0;
  const pq = [{ d: 0, id: start }];
  while (pq.length) {
    pq.sort((a, b) => a.d - b.d);               // min-heap stand-in
    const { d, id: u } = pq.shift();
    if (d > dist[u]) continue;
    steps.push({ type: 'visit', node: u, dist: dist[u] });
    for (const { v, w } of wAdj[u]) if (dist[u] + w < dist[v]) {
      dist[v] = dist[u] + w;
      pq.push({ d: dist[v], id: v });
      steps.push({ type: 'relax', from: u, to: v });
    }
  }
  return { steps, algorithm: 'Dijkstra', visitOrder: steps.filter(s => s.type === 'visit').map(s => s.node), distances: dist };
}

function runTopoSort() {
  if (!state.directed) return { error: 'Topological sort requires a directed graph' };
  const { adj, inDeg } = buildAdjacency();
  const queue = state.nodes.filter(n => inDeg[n.id] === 0).map(n => n.id);
  const steps = [];
  while (queue.length) {
    const u = queue.shift();
    steps.push({ type: 'visit', node: u });
    for (const v of adj[u]) if (--inDeg[v] === 0) { steps.push({ type: 'edge', from: u, to: v }); queue.push(v); }
  }
  if (steps.filter(s => s.type === 'visit').length !== state.nodes.length)
    return { error: 'Cycle detected — topological sort not possible' };
  return { steps, algorithm: 'Topological Sort', visitOrder: steps.filter(s => s.type === 'visit').map(s => s.node) };
}

// ── Run & Animate ───────────────────────────────────────────────────────────
async function runAlgorithm() {
  if (state.animating || !state.nodes.length) { if (!state.nodes.length) setStatus('Add some nodes first!'); return; }
  resetVisuals();
  state.animating = true; state.visitLog = [];
  updateBtn(true);

  const result = {
    bfs: () => runBFS(state.sourceNode),
    dfs: () => runDFS(state.sourceNode),
    dijkstra: () => runDijkstra(state.sourceNode),
    topo: runTopoSort
  }[state.algorithm]();

  if (result.error) {
    log(result.error, 'error'); setStatus(`⚠ ${result.error}`);
  } else {
    await animateSteps(result);
    renderInfoPanel(result);
    setStatus(`${result.algorithm} complete — visited ${result.visitOrder.length} nodes`);
  }
  state.animating = false;
  updateBtn(false);
}

async function animateSteps({ steps }) {
  const progress = $('progress-fill');
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (progress) progress.style.width = `${((i + 1) / steps.length) * 100}%`;
    if (step.type === 'visit') {
      highlightNode(step.node, 'visited');
      state.visitLog.push({ step: i + 1, node: step.node, dist: step.dist });
      updateVisitLog(state.visitLog);
    } else {
      highlightEdge(step.from, step.to);
    }
    await sleep(state.speed);
  }
}

// ── SVG Rendering ────────────────────────────────────────────────────────────
const ARROW_DEFS = `
  <marker id="arrow-default" markerWidth="8" markerHeight="8" refX="22" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="#30363d"/></marker>
  <marker id="arrow-highlighted" markerWidth="8" markerHeight="8" refX="22" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="#58a6ff"/></marker>`;

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function renderGraph() {
  edgeLayer.innerHTML = ''; nodeLayer.innerHTML = '';
  (svg.querySelector('defs') || svg.insertBefore(svgEl('defs'), svg.firstChild)).innerHTML = ARROW_DEFS;

  for (const edge of state.edges) {
    const src = state.nodes.find(n => n.id === edge.source);
    const tgt = state.nodes.find(n => n.id === edge.target);
    if (!src || !tgt) continue;
    const g = svgEl('g'); g.dataset.edgeId = edge.id;
    const line = svgEl('line', { x1: src.x, y1: src.y, x2: tgt.x, y2: tgt.y });
    line.classList.add('edge-line');
    if (state.directed) { line.classList.add('directed'); line.setAttribute('marker-end', 'url(#arrow-default)'); }
    g.appendChild(line);
    if (state.weighted && edge.weight !== 1) {
      const t = svgEl('text', { x: (src.x + tgt.x) / 2 + 6, y: (src.y + tgt.y) / 2 - 6 });
      t.classList.add('edge-weight'); t.textContent = edge.weight;
      g.appendChild(t);
    }
    edgeLayer.appendChild(g);
  }

  for (const node of state.nodes) {
    const g = svgEl('g'); g.dataset.nodeId = node.id;
    g.style.cursor = state.mode === 'delete' ? 'not-allowed' : 'grab';
    const circle = svgEl('circle', { cx: node.x, cy: node.y });
    circle.classList.add('node-circle');
    if (node.id === state.sourceNode) circle.classList.add('source');
    const text = svgEl('text', { x: node.x, y: node.y });
    text.classList.add('node-label'); text.textContent = node.label;
    g.append(circle, text);
    g.addEventListener('mousedown', onNodeMouseDown);
    nodeLayer.appendChild(g);
  }
}

// ── Interaction ──────────────────────────────────────────────────────────────
svg.addEventListener('click', e => {
  if (state.dragging) { state.dragging = null; return; }
  if (state.mode !== 'node') return;
  const { x, y } = svgCoords(e);
  if (!hitNode(x, y)) addNode(x, y);
});
svg.addEventListener('mousemove', e => {
  if (state.dragging === null) return;
  const { x, y } = svgCoords(e);
  const node = state.nodes.find(n => n.id === state.dragging);
  node.x = x - state.dragOffX; node.y = y - state.dragOffY;
  renderGraph();
});
svg.addEventListener('mouseup', () => state.dragging = null);

function svgCoords(e) {
  const r = svg.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function onNodeMouseDown(e) {
  e.stopPropagation();
  const id = +e.currentTarget.dataset.nodeId;
  if (state.mode === 'delete') return deleteNode(id);
  if (state.mode === 'edge') {
    if (state.edgeStart === null) {
      state.edgeStart = id; highlightNode(id, 'current');
      setStatus(`Edge from node ${label(id)} — click target node`);
    } else {
      if (state.edgeStart !== id) addEdge(state.edgeStart, id);
      state.edgeStart = null; resetVisuals();
    }
    return;
  }
  state.dragging = id;
  const { x, y } = svgCoords(e);
  const n = state.nodes.find(n => n.id === id);
  state.dragOffX = x - n.x; state.dragOffY = y - n.y;
}

function hitNode(x, y) { return state.nodes.find(n => Math.hypot(n.x - x, n.y - y) < 24); }

// ── Graph Mutations ──────────────────────────────────────────────────────────
function addNode(x, y) {
  const id = state.nextId++;
  const l = String.fromCharCode(65 + (id % 26)) + (id >= 26 ? Math.floor(id / 26) : '');
  state.nodes.push({ id, x, y, label: l });
  renderGraph(); updateStats(); setStatus(`Added node ${l}`);
}

function deleteNode(id) {
  state.nodes = state.nodes.filter(n => n.id !== id);
  state.edges = state.edges.filter(e => e.source !== id && e.target !== id);
  renderGraph(); updateStats();
}

function addEdge(src, tgt) {
  if (state.edges.some(e => e.source === src && e.target === tgt)) return setStatus('Edge already exists');
  const weight = state.weighted ? (parseInt(prompt('Edge weight:', '1')) || 1) : 1;
  state.edges.push({ id: `${src}-${tgt}-${Date.now()}`, source: src, target: tgt, weight });
  renderGraph(); updateStats();
  setStatus(`Added edge ${label(src)} → ${label(tgt)}${state.weighted ? ` (w=${weight})` : ''}`);
}

function clearGraph() {
  state.nodes = []; state.edges = []; state.nextId = 0;
  resetVisuals(); renderGraph(); updateStats(); setStatus('Graph cleared');
}

// ── Visual Helpers ───────────────────────────────────────────────────────────
function highlightNode(id, cls) {
  const c = nodeLayer.querySelector(`[data-node-id="${id}"] circle`);
  if (c) { c.classList.remove(cls === 'current' ? 'visited' : 'current'); c.classList.add(cls); }
}

function highlightEdge(from, to) {
  for (const g of edgeLayer.querySelectorAll('[data-edge-id]')) {
    const edge = state.edges.find(e => e.id === g.dataset.edgeId);
    if (edge?.source === from && edge?.target === to) {
      const line = g.querySelector('line');
      line.classList.add('highlighted');
      if (state.directed) line.setAttribute('marker-end', 'url(#arrow-highlighted)');
    }
  }
}

function resetVisuals() {
  document.querySelectorAll('.node-circle').forEach(c => {
    c.classList.remove('visited', 'current');
    c.classList.toggle('source', +c.parentElement.dataset.nodeId === state.sourceNode);
  });
  document.querySelectorAll('.edge-line').forEach(l => {
    l.classList.remove('highlighted');
    if (state.directed) l.setAttribute('marker-end', 'url(#arrow-default)');
  });
  const p = $('progress-fill'); if (p) p.style.width = '0%';
  updateVisitLog([]);
  $('distance-table').innerHTML = '';
}

// ── Presets ──────────────────────────────────────────────────────────────────
const PRESETS = {
  simple: {
    nodes: [{id:0,x:200,y:150,label:'A'},{id:1,x:350,y:80,label:'B'},{id:2,x:350,y:220,label:'C'},{id:3,x:500,y:150,label:'D'}],
    edges: [{id:'0-1',source:0,target:1,weight:4},{id:'0-2',source:0,target:2,weight:2},{id:'1-3',source:1,target:3,weight:5},{id:'2-3',source:2,target:3,weight:3}]
  },
  dag: {
    nodes: [{id:0,x:150,y:200,label:'A'},{id:1,x:300,y:100,label:'B'},{id:2,x:300,y:300,label:'C'},{id:3,x:450,y:100,label:'D'},{id:4,x:450,y:300,label:'E'},{id:5,x:580,y:200,label:'F'}],
    edges: [{id:'0-1',source:0,target:1,weight:1},{id:'0-2',source:0,target:2,weight:1},{id:'1-3',source:1,target:3,weight:1},{id:'2-4',source:2,target:4,weight:1},{id:'3-5',source:3,target:5,weight:1},{id:'4-5',source:4,target:5,weight:1}]
  },
  weighted: {
    nodes: [{id:0,x:150,y:200,label:'A'},{id:1,x:300,y:80,label:'B'},{id:2,x:300,y:300,label:'C'},{id:3,x:450,y:80,label:'D'},{id:4,x:450,y:300,label:'E'},{id:5,x:580,y:200,label:'F'}],
    edges: [{id:'0-1',source:0,target:1,weight:7},{id:'0-2',source:0,target:2,weight:9},{id:'1-3',source:1,target:3,weight:6},{id:'2-4',source:2,target:4,weight:11},{id:'3-5',source:3,target:5,weight:5},{id:'4-5',source:4,target:5,weight:10},{id:'1-2',source:1,target:2,weight:3}]
  }
};

function loadPreset(name) {
  const p = PRESETS[name]; if (!p) return;
  state.nodes = p.nodes.map(n => ({ ...n }));
  state.edges = p.edges.map(e => ({ ...e }));
  state.nextId = Math.max(...state.nodes.map(n => n.id)) + 1;
  state.directed = name === 'dag';
  state.weighted = name === 'weighted';
  $('directed-toggle').classList.toggle('on', state.directed);
  $('weighted-toggle').classList.toggle('on', state.weighted);
  renderGraph(); updateStats(); setStatus(`Loaded preset: ${name}`);
}

// ── UI Sync ──────────────────────────────────────────────────────────────────
function setMode(m) {
  state.mode = m; state.edgeStart = null;
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  setStatus({ node: 'Click canvas to add nodes', edge: 'Click a node to start an edge', delete: 'Click nodes/edges to delete' }[m] || 'Drag nodes to reposition');
}

function setAlgo(a) {
  state.algorithm = a;
  document.querySelectorAll('.algo-btn').forEach(b => b.classList.toggle('active', b.dataset.algo === a));
  updateComplexity(a);
}

const setStatus = msg => { const el = $('status-bar'); if (el) el.textContent = msg; };

function updateBtn(running) {
  const btn = $('run-btn');
  btn.textContent = running ? '⏸ Running…' : '▶  Run Algorithm';
  btn.disabled = running;
}

function updateStats() {
  $('stat-nodes').textContent = state.nodes.length;
  $('stat-edges').textContent = state.edges.length;
  const sel = $('source-select');
  sel.innerHTML = state.nodes.map(n => `<option value="${n.id}">${n.label}</option>`).join('');
  sel.value = state.sourceNode;
}

function updateVisitLog(log) {
  $('visit-log').innerHTML = log.map(l =>
    `<div class="log-entry"><span class="step">${l.step}.</span><span>Node <b>${label(l.node)}</b>${l.dist !== undefined ? ` (d=${l.dist === Infinity ? '∞' : l.dist})` : ''}</span></div>`
  ).join('');
}

function renderInfoPanel(result) {
  $('visit-log').innerHTML = result.visitOrder.map((id, i) =>
    `<div class="log-entry"><span class="step">${i + 1}.</span><span>Node <b>${label(id)}</b></span></div>`
  ).join('') + `<div class="log-entry success"><span>✓ Done</span></div>`;

  if (result.distances) {
    $('distance-table').innerHTML = `<table class="dist-table">
      <tr><th>Node</th><th>Dist from ${label(state.sourceNode)}</th></tr>
      ${state.nodes.map(n => `<tr><td>${n.label}</td><td class="${result.distances[n.id] === Infinity ? 'inf' : 'reached'}">${result.distances[n.id] === Infinity ? '∞' : result.distances[n.id]}</td></tr>`).join('')}
    </table>`;
  }
}

const COMPLEXITY = {
  bfs: { time: 'O(V + E)', space: 'O(V)', note: 'Queue-based level traversal' },
  dfs: { time: 'O(V + E)', space: 'O(V) stack', note: 'Iterative with explicit stack' },
  dijkstra: { time: 'O((V+E) log V)', space: 'O(V)', note: 'Min-heap priority queue' },
  topo: { time: 'O(V + E)', space: 'O(V)', note: "Kahn's in-degree BFS" }
};

function updateComplexity(algo) {
  const c = COMPLEXITY[algo];
  $('complexity-block').innerHTML = `
    <div class="complexity-card">
      <h4>Complexity</h4>
      <div class="complexity-row"><span>Time</span><span class="tag">${c.time}</span></div>
      <div class="complexity-row"><span>Space</span><span class="tag">${c.space}</span></div>
      <div class="complexity-row" style="font-size:11px;color:var(--muted)">${c.note}</div>
    </div>`;
}

const log = (msg, type = 'info') => $('visit-log').insertAdjacentHTML('beforeend', `<div class="log-entry ${type}">${msg}</div>`);

// ── Bootstrap ────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.algo-btn').forEach(b => b.addEventListener('click', () => setAlgo(b.dataset.algo)));
  document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => loadPreset(c.dataset.preset)));

  $('run-btn').addEventListener('click', runAlgorithm);
  $('clear-btn').addEventListener('click', clearGraph);
  $('reset-btn').addEventListener('click', () => { resetVisuals(); setStatus('Visuals reset'); });

  $('directed-toggle').addEventListener('click', function () { state.directed = !state.directed; this.classList.toggle('on', state.directed); renderGraph(); });
  $('weighted-toggle').addEventListener('click', function () { state.weighted = !state.weighted; this.classList.toggle('on', state.weighted); renderGraph(); });
  $('source-select').addEventListener('change', function () { state.sourceNode = +this.value; resetVisuals(); });
  $('speed-slider').addEventListener('input', function () { state.speed = 1100 - +this.value; });

  loadPreset('weighted');
  setAlgo('bfs');
  setMode('node');
});
