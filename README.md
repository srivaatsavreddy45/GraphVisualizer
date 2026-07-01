# Graph Visualizer — C++ · JS · HTML · CSS
https://srivaatsavreddy45.github.io/GraphVisualizer/
Real-time graph algorithm visualizer built with **Vanilla JS, HTML, and CSS**.
Implements BFS, DFS, Dijkstra, and Topological Sort with step-by-step animation.

The C++ source (`graph_engine.cpp`, `server.cpp`) documents the backend architecture
and algorithm logic — the JS engine is a direct port of it and runs fully in the browser
with no build step required.

---

## Tech Stack

| Layer       | Technology          | Purpose                                  |
|-------------|---------------------|------------------------------------------|
| Algorithm   | **C++17** (source)  | Reference implementation of graph engine |
| Frontend    | **Vanilla JS**      | Graph rendering, animation, UI logic     |
| Markup      | **HTML5**           | Layout and SVG canvas                    |
| Styling     | **CSS3**            | Dark theme, responsive, CSS variables    |

---

## Project Structure

```
graph-visualizer/
├── include/
│   └── graph_engine.h          # C++ Graph class declaration
├── src/
│   └── graph_engine.cpp        # BFS, DFS, Dijkstra, Toposort implementation
├── api/
│   └── server.cpp              # C++ HTTP server (REST API)
├── static/
│   ├── css/
│   │   └── style.css           # UI theme + SVG node/edge styles
│   └── js/
│       └── graph-engine.js     # JS mirror of C++ algorithms + renderer
├── index.html                  # Main application UI
├── Makefile                    # Build system
└── README.md
```

---

## Running

Open `index.html` directly in any browser — no build step, no server, no dependencies.

```
graph-visualizer/
└── index.html   ← open this
```

That's it. All four algorithms run entirely in the browser via the JS engine.

---

## Algorithm Details

### BFS (Breadth-First Search)
- **Time:** O(V + E) · **Space:** O(V)
- Uses `std::queue` for FIFO level-order traversal
- Visits all nodes at depth d before depth d+1

### DFS (Depth-First Search)
- **Time:** O(V + E) · **Space:** O(V)
- Iterative using `std::stack` (avoids recursion stack overflow)
- Reverses adjacency list for consistent left-to-right order

### Dijkstra's Shortest Path
- **Time:** O((V + E) log V) · **Space:** O(V)
- `std::priority_queue` (min-heap) over weighted adjacency list
- Handles unreachable nodes (distance = ∞ / -1 in API)

### Topological Sort (Kahn's Algorithm)
- **Time:** O(V + E) · **Space:** O(V)
- BFS-based using in-degree counts
- Detects cycles; only valid on directed acyclic graphs (DAGs)

---

## Features

- **Interactive canvas** — click to add nodes, connect edges, drag to reposition
- **4 algorithms** — BFS, DFS, Dijkstra, Topological Sort
- **Animated step-by-step** — configurable speed, progress bar
- **Weighted & directed** toggle
- **Complexity panel** — time/space complexity per algorithm
- **Preset graphs** — Simple, DAG, Weighted
