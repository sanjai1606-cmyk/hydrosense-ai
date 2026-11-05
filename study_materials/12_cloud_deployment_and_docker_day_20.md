# Study Guide: Day 20 (Cloud Deployment, Docker Containerization & Infrastructure)
## Real-Time Groundwater Resource Evaluation Using DWLR Data

---

## 📌 Quick Recap: Days 1 to 19 at a Glance
- **Days 1–8**: Built the data foundation, 3-year hydrological simulation, and 3 ML models.
- **Days 9–14**: Completed production FastAPI backend, rate limiting, and the IoT telemetry streaming daemon.
- **Days 15–18**: Built the complete React 18 + Leaflet GIS + Recharts dashboard with incident management.
- **Day 19**: Conducted automated end-to-end integration testing across all 5 architectural tiers.

---

## 📚 Deep-Dive: Day 20 (Phase 6: Cloud Deployment & Containerization)

---

## 1. Why Containerize an AI/ML Web System?

The biggest hurdle for data science and AI applications is the **"It works on my machine"** problem:
- Machine learning libraries (`xgboost`, `scikit-learn`, `numpy`) depend on low-level C++ binaries and Python versions.
- If an interviewer or cloud server has Python 3.10 while your code uses Python 3.13 features, it crashes.

### The Solution: Docker
A **Docker container** packages the code, runtime, system tools, libraries, and trained model weights into a portable executable unit. It guarantees identical behavior on Windows, macOS, Linux, and Cloud Kubernetes clusters.

---

## 2. Dockerfile Engineering Highlights

In [`Dockerfile`](file:///s:/my%20Project/Dockerfile):

```dockerfile
# 1. Official slim Python base image
FROM python:3.11-slim AS base

# 2. Prevent Python bytecode generation and enable real-time logs
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# 3. Security Hardening: Non-root user
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

# 4. Built-in Container Health Check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/api/health || exit 1
```

- **Non-Root Execution**: By default, Docker runs as `root`. If an attacker compromises a vulnerability, they gain root system access. Switching to `appuser` follows the **Principle of Least Privilege**.
- **HEALTHCHECK**: Allows container orchestrators (like Docker Swarm or AWS ECS) to automatically reboot unhealthy containers if the FastAPI process hangs.

---

## 3. Single-Command Orchestration (`docker-compose.yml`)

Instead of writing complex shell commands with port mappings and volume mounts, [`docker-compose.yml`](file:///s:/my%20Project/docker-compose.yml) allows developers to run:
```bash
docker compose up --build
```
- **Volume Persistence**: Mounts `sqlite_data:/app/data` so that historical readings and alert logs are never wiped when the container restarts.

---

## 4. Multi-Cloud Deployment Architecture

| Tier | Hosting Service | Configuration File |
| :--- | :--- | :--- |
| **Frontend UI** | **Vercel / Netlify** | [`frontend/vercel.json`](file:///s:/my%20Project/frontend/vercel.json) rewrites SPA routes to `index.html` and proxies `/api` to the cloud backend. |
| **Backend & ML Engine** | **Render / Railway / Fly.io** | [`render.yaml`](file:///s:/my%20Project/render.yaml) defines a zero-config Infrastructure-as-Code (IaC) deployment blueprint. |

---

## 5. Technical Interview Questions (Day 20)

**Q1: How did you ensure your Machine Learning models and FastAPI backend can be reproduced across different environments?**
> *Answer*: I containerized the backend and ML inference engine using a multi-stage `Dockerfile` with non-root security isolation and health checks. I also configured `docker-compose.yml` to orchestrate container networking and volume persistence for the SQLite database.

**Q2: What is the purpose of `vercel.json` rewrites in single-page applications (SPAs)?**
> *Answer*: In client-side routing (React Router / Vite), navigating to paths like `/map` or `/alerts` and refreshing the page causes standard static web servers to return a `404 Not Found` because no physical `/map.html` file exists. The rewrite rule instructs the web server to route all dynamic paths to `/index.html`, allowing the React client to handle route resolution.
