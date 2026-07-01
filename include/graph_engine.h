#pragma once
#include <vector>
#include <list>
#include <string>
#include <functional>

// ─── Result Structure ─────────────────────────────────────────────────────────
struct AlgorithmResult {
    std::string algorithmName;
    std::vector<int> visitOrder;           // Node visit sequence for animation
    std::vector<std::pair<int,int>> edges; // Tree / shortest-path edges
    std::vector<int> distances;            // Dijkstra distances
    bool success = false;
    std::string errorMsg;
};

// ─── Graph Class ─────────────────────────────────────────────────────────────
class Graph {
public:
    int V;
    bool directed;
    std::vector<std::list<int>> adjList;                        // Unweighted
    std::vector<std::list<std::pair<int,int>>> weightedAdj;     // Weighted {v, w}

    Graph(int vertices, bool directed = false);

    void addEdge(int u, int v, int weight = 1);
    void removeEdge(int u, int v);

    // Core algorithms
    AlgorithmResult bfs(int start);
    AlgorithmResult dfs(int start);
    AlgorithmResult dijkstra(int start);
    AlgorithmResult topologicalSort();

    // Utility
    bool hasCycle();
};
