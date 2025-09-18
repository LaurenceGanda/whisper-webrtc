#!/bin/bash

# Whisper WebRTC - vast.ai Deployment Script
# This script builds and runs the application in a single container

set -e

echo "🚀 Building Whisper WebRTC for vast.ai deployment..."

# Configuration
CONTAINER_NAME="whisper-webrtc-vastai"
IMAGE_NAME="whisper-webrtc"
HTTP_PORT="${HTTP_PORT:-80}"
API_PORT="${API_PORT:-5000}"
WHISPER_MODEL="${WHISPER_MODEL:-medium.en}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is available
if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed or not in PATH"
    exit 1
fi

# Check for GPU support
if docker run --rm --gpus all nvidia/cuda:12.1-runtime-ubuntu22.04 nvidia-smi &>/dev/null; then
    print_success "GPU support detected"
    GPU_FLAGS="--gpus all"
else
    print_warning "No GPU detected, running on CPU only"
    GPU_FLAGS=""
fi

# Stop and remove existing container
if docker ps -a --format 'table {{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    print_status "Stopping existing container..."
    docker stop "${CONTAINER_NAME}" >/dev/null 2>&1 || true
    docker rm "${CONTAINER_NAME}" >/dev/null 2>&1 || true
fi

# Build the image
print_status "Building Docker image..."
docker build -f Dockerfile.vastai -t "${IMAGE_NAME}" . || {
    print_error "Failed to build Docker image"
    exit 1
}

print_success "Docker image built successfully"

# Run the container
print_status "Starting container..."
docker run -d \
    ${GPU_FLAGS} \
    -p "${HTTP_PORT}:80" \
    -p "${API_PORT}:5000" \
    -e CUDA_VISIBLE_DEVICES=0 \
    -e WHISPER_MODEL="${WHISPER_MODEL}" \
    -e FLASK_ENV=production \
    -v whisper-models:/root/.cache/whisper \
    --name "${CONTAINER_NAME}" \
    --restart unless-stopped \
    "${IMAGE_NAME}" || {
    print_error "Failed to start container"
    exit 1
}

print_success "Container started successfully"

# Wait for services to be ready
print_status "Waiting for services to start..."
sleep 10

# Check health
for i in {1..30}; do
    if curl -s "http://localhost:${HTTP_PORT}/health" >/dev/null 2>&1; then
        print_success "Services are ready!"
        break
    fi
    if [ $i -eq 30 ]; then
        print_warning "Services might still be starting up..."
        break
    fi
    sleep 2
    echo -n "."
done

echo

# Display status
print_status "Deployment complete!"
echo
echo "📊 Container Status:"
docker ps --filter "name=${CONTAINER_NAME}" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo
echo "🌐 Access URLs:"
echo "   Frontend:      http://localhost:${HTTP_PORT}"
echo "   Backend Health: http://localhost:${API_PORT}/health"
echo
echo "📋 Useful Commands:"
echo "   View logs:     docker logs -f ${CONTAINER_NAME}"
echo "   Stop:          docker stop ${CONTAINER_NAME}"
echo "   Restart:       docker restart ${CONTAINER_NAME}"
echo "   Shell access:  docker exec -it ${CONTAINER_NAME} /bin/bash"
echo
echo "🔧 Configuration:"
echo "   Whisper Model: ${WHISPER_MODEL}"
echo "   GPU Support:   $([ -n "$GPU_FLAGS" ] && echo "Enabled" || echo "Disabled")"
echo "   HTTP Port:     ${HTTP_PORT}"
echo "   API Port:      ${API_PORT}"

print_success "🎉 Whisper WebRTC is ready for speech recognition!"