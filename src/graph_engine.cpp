#include "../include/graph_engine.h"
#include <queue>
#include <stack>
#include <climits>
#include <stdexcept>

// ─── Graph Constructor ────────────────────────────────────────────────────────
Graph::Graph(int vertices, bool directed)
    : V(vertices), directed(directed) {
    adjList.resize(V);
    weightedAdj.resize(V);
}

void Graph::addEdge(int u, int v, int weight) {
    if (u < 0 || u >= V || v < 0 || v >= V)
        throw std::out_of_range("Vertex index out of range");

    adjList[u].push_back(v);
    weightedAdj[u].push_back({v, weight});

    if (!directed) {
        adjList[v].push_back(u);
        weightedAdj[v].push_back({u, weight});
    }
}

void Graph::removeEdge(int u, int v) {
    adjList[u].remove(v);
    weightedAdj[u].remove_if([v](const std::pair<int,int>& p){ return p.first == v; });

    if (!directed) {
        adjList[v].remove(u);
        weightedAdj[v].remove_if([u](const std::pair<int,int>& p){ return p.first == u; });
    }
}

// ─── BFS ─────────────────────────────────────────────────────────────────────
// Time: O(V + E)  |  Space: O(V)
// Uses adjacency list + queue for level-order traversal
AlgorithmResult Graph::bfs(int start) {
    AlgorithmResult result;
    result.algorithmName = "BFS";

    std::vector<bool> visited(V, false);
    std::queue<int> q;

    visited[start] = true;
    q.push(start);

    while (!q.empty()) {
        int node = q.front();
        q.pop();
        result.visitOrder.push_back(node);

        for (int neighbor : adjList[node]) {
            if (!visited[neighbor]) {
                visited[neighbor] = true;
                result.edges.push_back({node, neighbor});
                q.push(neighbor);
            }
        }
    }

    result.success = true;
    return result;
}

// ─── DFS ─────────────────────────────────────────────────────────────────────
// Time: O(V + E)  |  Space: O(V) stack
// Iterative DFS using explicit stack for animation clarity
AlgorithmResult Graph::dfs(int start) {
    AlgorithmResult result;
    result.algorithmName = "DFS";

    std::vector<bool> visited(V, false);
    std::stack<int> stk;
    stk.push(start);

    while (!stk.empty()) {
        int node = stk.top();
        stk.pop();

        if (visited[node]) continue;
        visited[node] = true;
        result.visitOrder.push_back(node);

        // Push in reverse to maintain left-to-right traversal order
        for (auto it = adjList[node].rbegin(); it != adjList[node].rend(); ++it) {
            if (!visited[*it]) {
                result.edges.push_back({node, *it});
                stk.push(*it);
            }
        }
    }

    result.success = true;
    return result;
}

// ─── Dijkstra ────────────────────────────────────────────────────────────────
// Time: O((V + E) log V)  |  Space: O(V)
// Priority queue (min-heap) over adjacency list with weights
AlgorithmResult Graph::dijkstra(int start) {
    AlgorithmResult result;
    result.algorithmName = "Dijkstra";

    std::vector<int> dist(V, INT_MAX);
    std::vector<int> parent(V, -1);
    // Min-heap: {distance, vertex}
    std::priority_queue<std::pair<int,int>,
                        std::vector<std::pair<int,int>>,
                        std::greater<>> pq;

    dist[start] = 0;
    pq.push({0, start});

    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();

        if (d > dist[u]) continue; // Stale entry
        result.visitOrder.push_back(u);

        for (auto [v, w] : weightedAdj[u]) {
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                parent[v] = u;
                pq.push({dist[v], v});
            }
        }
    }

    // Reconstruct shortest path edges
    for (int i = 0; i < V; i++) {
        if (parent[i] != -1)
            result.edges.push_back({parent[i], i});
    }

    result.distances = dist;
    result.success = true;
    return result;
}

// ─── Topological Sort ────────────────────────────────────────────────────────
// Time: O(V + E)  |  Space: O(V)
// Kahn's algorithm using in-degree array + queue (BFS-based)
AlgorithmResult Graph::topologicalSort() {
    AlgorithmResult result;
    result.algorithmName = "Topological Sort";

    if (!directed) {
        result.success = false;
        result.errorMsg = "Topological sort requires a directed graph";
        return result;
    }

    std::vector<int> inDegree(V, 0);
    for (int u = 0; u < V; u++)
        for (int v : adjList[u])
            inDegree[v]++;

    std::queue<int> q;
    for (int i = 0; i < V; i++)
        if (inDegree[i] == 0)
            q.push(i);

    int processed = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        result.visitOrder.push_back(u);
        processed++;

        for (int v : adjList[u]) {
            if (--inDegree[v] == 0)
                q.push(v);
        }
    }

    if (processed != V) {
        result.success = false;
        result.errorMsg = "Cycle detected — topological sort not possible";
    } else {
        result.success = true;
    }

    return result;
}

// ─── Utility ─────────────────────────────────────────────────────────────────
bool Graph::hasCycle() {
    std::vector<int> color(V, 0); // 0=white, 1=gray, 2=black

    std::function<bool(int)> dfsCheck = [&](int u) -> bool {
        color[u] = 1;
        for (int v : adjList[u]) {
            if (color[v] == 1) return true;
            if (color[v] == 0 && dfsCheck(v)) return true;
        }
        color[u] = 2;
        return false;
    };

    for (int i = 0; i < V; i++)
        if (color[i] == 0 && dfsCheck(i)) return true;

    return false;
}
