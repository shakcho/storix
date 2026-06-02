#!/bin/bash

# Storix Dev Launcher
# Starts everything needed for local development in one command:
#   - PostgreSQL, Redis, RustFS (via Docker Compose)
#   - Backend dev server (Express + Socket.io on :7431)
#   - Frontend dev server (Next.js on :7430)
#
# Output from both dev servers is streamed with colored [backend]/[frontend]
# prefixes so you can tell them apart.
#
# Press Ctrl+C once to stop the dev servers. The Docker services keep running
# in the background (use `docker compose down`, or pass --down to stop them too).

set -e

# Ports (frontend / backend).
FRONTEND_PORT=7430
BACKEND_PORT=7431

# Resolve the repo root regardless of where the script is invoked from.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

STOP_DOCKER=false
if [ "$1" = "--down" ]; then
    STOP_DOCKER=true
fi

# ANSI colors for stream prefixes.
CYAN=$'\033[36m'
MAGENTA=$'\033[35m'
BOLD=$'\033[1m'
RESET=$'\033[0m'

# Resolve the docker compose command (v2 plugin or legacy binary).
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
elif command -v docker-compose &> /dev/null; then
    DOCKER_COMPOSE="docker-compose"
else
    echo "❌ Docker Compose is not available. Install Docker Compose v2 (bundled with Docker Desktop)."
    exit 1
fi

if ! docker info &> /dev/null; then
    echo "❌ Docker is not running. Please start Docker and re-run this script."
    exit 1
fi

# Recursively kill a process and all of its descendants.
kill_tree() {
    local pid=$1 child
    for child in $(pgrep -P "$pid" 2> /dev/null); do
        kill_tree "$child"
    done
    kill "$pid" 2> /dev/null || true
}

cleanup() {
    # Run only once.
    trap - INT TERM EXIT
    echo ""
    echo "🛑 Shutting down dev servers..."
    # Kill every descendant process of this script (npm, node, nodemon, next).
    local child
    for child in $(pgrep -P $$ 2> /dev/null); do
        kill_tree "$child"
    done
    wait 2> /dev/null || true

    if [ "$STOP_DOCKER" = true ]; then
        echo "🐳 Stopping Docker services..."
        $DOCKER_COMPOSE down
    else
        echo "🐳 Docker services (postgres, redis, rustfs) left running."
        echo "   Stop them with: $DOCKER_COMPOSE down"
    fi
    echo "👋 Done."
}
trap cleanup INT TERM EXIT

# 1. Start infrastructure containers.
echo "🐳 Starting PostgreSQL, Redis, and RustFS via Docker..."
$DOCKER_COMPOSE up -d postgres redis rustfs

# 2. Wait for PostgreSQL to accept connections.
echo "⏳ Waiting for PostgreSQL to be ready..."
until docker exec storix-postgres pg_isready -U storix &> /dev/null; do
    sleep 2
done
echo "✅ PostgreSQL is ready"

# 3. Start the backend dev server, prefixing each output line in cyan.
echo "🚀 Starting backend (http://localhost:${BACKEND_PORT})..."
(
    cd backend && PORT=$BACKEND_PORT FRONTEND_URL="http://localhost:${FRONTEND_PORT}" npm run dev 2>&1
) | while IFS= read -r line; do
    printf '%s[backend]%s %s\n' "$CYAN" "$RESET" "$line"
done &

# 4. Start the frontend dev server, prefixing each output line in magenta.
echo "🌐 Starting frontend (http://localhost:${FRONTEND_PORT})..."
(
    cd frontend && NEXT_PUBLIC_API_URL="http://localhost:${BACKEND_PORT}" npm run dev -- -p "$FRONTEND_PORT" 2>&1
) | while IFS= read -r line; do
    printf '%s[frontend]%s %s\n' "$MAGENTA" "$RESET" "$line"
done &

echo ""
echo "${BOLD}🎉 All services starting up:${RESET}"
echo "   Frontend:       http://localhost:${FRONTEND_PORT}"
echo "   Backend API:    http://localhost:${BACKEND_PORT}"
echo "   API docs:       http://localhost:${BACKEND_PORT}/api-docs"
echo "   RustFS console: http://localhost:9001  (rustfsadmin / rustfsadmin)"
echo ""
echo "Press Ctrl+C to stop the dev servers."

# Wait on the dev servers; cleanup runs via the trap on Ctrl+C or exit.
wait
