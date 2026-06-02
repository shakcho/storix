#!/bin/bash

# Storix Setup Script
# This script sets up the development environment for Storix

set -e

echo "🚀 Setting up Storix development environment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check if Docker is installed and running (used for PostgreSQL + Redis)
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first: https://docs.docker.com/get-docker/"
    exit 1
fi

if ! docker info &> /dev/null; then
    echo "❌ Docker is installed but not running. Please start Docker and re-run this script."
    exit 1
fi

# Resolve the docker compose command (v2 plugin or legacy binary)
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
elif command -v docker-compose &> /dev/null; then
    DOCKER_COMPOSE="docker-compose"
else
    echo "❌ Docker Compose is not available. Install Docker Compose v2 (bundled with Docker Desktop)."
    exit 1
fi

echo "✅ Docker detected (using '$DOCKER_COMPOSE')"

# Install frontend dependencies
echo "📦 Installing frontend dependencies..."
cd frontend
npm install
cd ..

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd backend
npm install
cd ..

# Create frontend environment file if it doesn't exist
if [ ! -f frontend/.env.local ]; then
    echo "📝 Creating frontend environment file (frontend/.env.local)..."
    cp env.frontend.example frontend/.env.local
    echo "⚠️  Please update frontend/.env.local with your actual API keys and configuration"
fi

# Create backend environment file if it doesn't exist
if [ ! -f backend/.env ]; then
    echo "📝 Creating backend environment file (backend/.env)..."
    cp env.backend.example backend/.env
    echo "⚠️  Please update backend/.env with your actual API keys and configuration"
fi

# Create logs directory
echo "📁 Creating logs directory..."
mkdir -p logs

# Start PostgreSQL, Redis, and RustFS (S3-compatible object storage) via Docker
echo "🐘 Starting PostgreSQL, Redis, and RustFS via Docker..."
$DOCKER_COMPOSE up -d postgres redis rustfs

# Wait for PostgreSQL to accept connections
echo "⏳ Waiting for PostgreSQL to be ready..."
until docker exec storix-postgres pg_isready -U storix &> /dev/null; do
    sleep 2
done
echo "✅ PostgreSQL is ready"

# Generate Prisma client and push the schema to the Dockerized database.
# DATABASE_URL is set inline to match docker-compose so this works even before
# you edit backend/.env (Prisma does not override variables already in the env).
echo "🗄️  Generating Prisma client and pushing schema..."
cd backend
npx prisma generate
DATABASE_URL="postgresql://storix:storix123@localhost:5432/storix" npx prisma db push
cd ..

echo ""
echo "🎉 Setup complete!"
echo ""
echo "PostgreSQL, Redis, and RustFS are running in Docker. Useful commands:"
echo "   RustFS console: http://localhost:9001  (rustfsadmin / rustfsadmin)"
echo "   $DOCKER_COMPOSE ps          # check service status"
echo "   $DOCKER_COMPOSE logs -f     # follow service logs"
echo "   $DOCKER_COMPOSE down        # stop the services"
echo ""
echo "Next steps:"
echo "1. Update frontend/.env.local and backend/.env with your actual API keys"
echo "   (the default DATABASE_URL already matches the Docker database)"
echo "2. Validate your backend environment configuration:"
echo "   cd backend && npm run validate-env"
echo "3. Start the development servers:"
echo "   - Backend:  cd backend && npm run dev"
echo "   - Frontend: cd frontend && npm run dev"
echo ""
echo "📚 For more information, see README.md"
