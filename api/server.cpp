// ─── Graph Visualizer API Server ─────────────────────────────────────────────
// Compile: g++ -std=c++17 -O2 -Iinclude -o server api/server.cpp src/graph_engine.cpp
// Depends: nlohmann/json (header-only), cpp-httplib (header-only)
//
// Endpoints:
//   POST /api/algorithm   { nodes, edges, algorithm, start, directed }
//   POST /api/validate    { nodes, edges, directed }
//   GET  /api/health

#include "../include/graph_engine.h"
#include "httplib.h"       // https://github.com/yhirose/cpp-httplib
#include "json.hpp"        // https://github.com/nlohmann/json
#include <iostream>

using json = nlohmann::json;

// ─── CORS helper ─────────────────────────────────────────────────────────────
void setCORS(httplib::Response& res) {
    res.set_header("Access-Control-Allow-Origin", "*");
    res.set_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.set_header("Access-Control-Allow-Headers", "Content-Type");
}

// ─── Build Graph from JSON payload ───────────────────────────────────────────
Graph buildGraph(const json& body) {
    int nodeCount = body["nodes"].size();
    bool directed = body.value("directed", false);
    Graph g(nodeCount, directed);

    for (const auto& edge : body["edges"]) {
        int u = edge["source"];
        int v = edge["target"];
        int w = edge.value("weight", 1);
        g.addEdge(u, v, w);
    }
    return g;
}

// ─── Serialize AlgorithmResult to JSON ───────────────────────────────────────
json resultToJson(const AlgorithmResult& r) {
    json j;
    j["algorithm"]  = r.algorithmName;
    j["visitOrder"] = r.visitOrder;
    j["success"]    = r.success;
    j["errorMsg"]   = r.errorMsg;

    json edgesArr = json::array();
    for (auto& [u, v] : r.edges)
        edgesArr.push_back({{"source", u}, {"target", v}});
    j["edges"] = edgesArr;

    if (!r.distances.empty()) {
        json distArr = json::array();
        for (int d : r.distances)
            distArr.push_back(d == INT_MAX ? -1 : d);
        j["distances"] = distArr;
    }
    return j;
}

int main() {
    httplib::Server svr;

    // ── OPTIONS preflight ───────────────────────────────────────────────────
    svr.Options(".*", [](const httplib::Request&, httplib::Response& res) {
        setCORS(res);
        res.status = 204;
    });

    // ── GET /api/health ─────────────────────────────────────────────────────
    svr.Get("/api/health", [](const httplib::Request&, httplib::Response& res) {
        setCORS(res);
        json body = {{"status", "ok"}, {"engine", "C++ Graph Engine v1.0"}};
        res.set_content(body.dump(), "application/json");
    });

    // ── POST /api/algorithm ─────────────────────────────────────────────────
    svr.Post("/api/algorithm", [](const httplib::Request& req, httplib::Response& res) {
        setCORS(res);
        try {
            json body = json::parse(req.body);
            Graph g = buildGraph(body);

            std::string algo = body.value("algorithm", "bfs");
            int start = body.value("start", 0);
            AlgorithmResult result;

            if      (algo == "bfs")   result = g.bfs(start);
            else if (algo == "dfs")   result = g.dfs(start);
            else if (algo == "dijkstra") result = g.dijkstra(start);
            else if (algo == "topo")  result = g.topologicalSort();
            else {
                res.status = 400;
                res.set_content("{\"error\":\"Unknown algorithm\"}", "application/json");
                return;
            }

            res.set_content(resultToJson(result).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            json err = {{"error", e.what()}};
            res.set_content(err.dump(), "application/json");
        }
    });

    // ── POST /api/validate ──────────────────────────────────────────────────
    svr.Post("/api/validate", [](const httplib::Request& req, httplib::Response& res) {
        setCORS(res);
        try {
            json body = json::parse(req.body);
            Graph g = buildGraph(body);
            bool cycle = g.hasCycle();
            json resp = {
                {"hasCycle",    cycle},
                {"nodeCount",   g.V},
                {"isDirected",  g.directed}
            };
            res.set_content(resp.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            json err = {{"error", e.what()}};
            res.set_content(err.dump(), "application/json");
        }
    });

    std::cout << "[Graph Engine] Server running on http://localhost:8080\n";
    svr.listen("0.0.0.0", 8080);
    return 0;
}
