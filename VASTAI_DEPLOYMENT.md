# Whisper WebRTC - vast.ai Deployment Guide

## 🚀 Ready-to-Run Docker Deployment

This single Dockerfile packages both frontend and backend for easy vast.ai deployment with GPU acceleration.

### 📋 Quick Deployment Steps

#### Option 1: Single Container (Recommended for vast.ai)
```bash
# Build and run the all-in-one container
docker build -f Dockerfile.vastai -t whisper-webrtc-vastai .
docker run -d \
  --gpus all \
  -p 80:80 \
  -p 5000:5000 \
  -e CUDA_VISIBLE_DEVICES=0 \
  -e WHISPER_MODEL=medium.en \
  --name whisper-app \
  whisper-webrtc-vastai
```

#### Option 2: Docker Compose for vast.ai
```bash
# Use the vast.ai optimized compose file
docker-compose -f docker-compose.vastai.yml up -d --build
```

### 🌐 vast.ai Specific Instructions

#### 1. **Create vast.ai Instance**
- **Image**: `pytorch/pytorch:2.1.2-cuda12.1-cudnn8-runtime`
- **GPU**: Any NVIDIA GPU (RTX 3090, RTX 4090, A100 recommended)
- **Storage**: 20GB minimum
- **RAM**: 16GB minimum

#### 2. **Upload Code to vast.ai**
```bash
# On your local machine
tar -czf whisper-webrtc.tar.gz .

# On vast.ai instance
wget <your-uploaded-tar-url>
tar -xzf whisper-webrtc.tar.gz
cd whisper-webrtc-backup
```

#### 3. **Deploy on vast.ai**
```bash
# Quick single command deployment
docker build -f Dockerfile.vastai -t whisper-webrtc .
docker run -d --gpus all -p 80:80 -p 5000:5000 whisper-webrtc

# Or use docker-compose
docker-compose -f docker-compose.vastai.yml up -d
```

#### 4. **Access Your Application**
- **Frontend**: `http://<vast-ai-instance-ip>:80`
- **Backend Health**: `http://<vast-ai-instance-ip>:5000/health`

### 🔧 Container Features

#### **Single Container Benefits**
- ✅ **All-in-One**: Frontend + Backend + Nginx in one container
- ✅ **GPU Optimized**: NVIDIA CUDA 12.1 support
- ✅ **Auto-Restart**: Supervisor manages all services
- ✅ **Health Checks**: Built-in monitoring
- ✅ **Model Pre-loading**: Whisper model cached on startup
- ✅ **Production Ready**: Optimized nginx with rate limiting

#### **Services Included**
- **Nginx**: Serves frontend on port 80
- **Flask Backend**: Whisper AI processing on port 5000
- **Supervisor**: Process management and auto-restart
- **Health Monitoring**: Automatic service health checks

### 📊 Performance Optimization

#### **For Faster Loading**
```bash
# Pre-build with larger Whisper model if needed
docker build --build-arg WHISPER_MODEL=large-v3 -f Dockerfile.vastai -t whisper-webrtc .
```

#### **Memory Optimization**
```bash
# For smaller instances, use base model
docker run -e WHISPER_MODEL=base -d --gpus all -p 80:80 whisper-webrtc
```

### 🔍 Monitoring & Debugging

#### **Check Service Status**
```bash
# View all running services
docker exec -it <container-id> supervisorctl status

# View logs
docker exec -it <container-id> tail -f /var/log/supervisor/whisper.out.log
docker exec -it <container-id> tail -f /var/log/supervisor/nginx.out.log
```

#### **GPU Usage**
```bash
# Check GPU utilization
docker exec -it <container-id> nvidia-smi
```

#### **Health Check**
```bash
# Manual health check
docker exec -it <container-id> /app/health-check.sh
```

### 🛠️ Troubleshooting

#### **Common Issues**

1. **GPU Not Detected**
   ```bash
   # Ensure GPU runtime is available
   docker run --rm --gpus all nvidia/cuda:12.1-runtime-ubuntu22.04 nvidia-smi
   ```

2. **Port Already in Use**
   ```bash
   # Use different ports
   docker run -p 8080:80 -p 5001:5000 whisper-webrtc
   ```

3. **Out of Memory**
   ```bash
   # Use smaller model
   docker run -e WHISPER_MODEL=tiny whisper-webrtc
   ```

4. **Connection Issues**
   ```bash
   # Check if services are running
   curl http://localhost:80/health
   curl http://localhost:5000/health
   ```

### 🔧 Customization

#### **Environment Variables**
- `WHISPER_MODEL`: Model size (tiny, base, small, medium, large, large-v3)
- `CUDA_VISIBLE_DEVICES`: GPU selection (0, 1, 2, etc.)
- `FLASK_ENV`: Environment (production, development)

#### **Model Options**
- `tiny`: Fastest, least accurate (~39 MB)
- `base`: Balanced speed/accuracy (~74 MB)
- `small`: Good accuracy (~244 MB)
- `medium`: High accuracy (~769 MB) - **Default**
- `large-v3`: Best accuracy (~1550 MB)

### 📈 Scaling for Production

#### **Multiple Instances**
```bash
# Run multiple containers for load balancing
docker run -d -p 80:80 --name whisper-1 whisper-webrtc
docker run -d -p 81:80 --name whisper-2 whisper-webrtc
docker run -d -p 82:80 --name whisper-3 whisper-webrtc
```

#### **Resource Limits**
```bash
# Limit memory and CPU usage
docker run -d \
  --memory=8g \
  --cpus=4 \
  --gpus all \
  -p 80:80 \
  whisper-webrtc
```

## 🎯 Ready to Deploy!

Your Whisper WebRTC application is now packaged as a single, production-ready Docker container optimized for vast.ai deployment with GPU acceleration and automatic service management.

**Single command deployment:**
```bash
docker build -f Dockerfile.vastai -t whisper-webrtc . && docker run -d --gpus all -p 80:80 -p 5000:5000 whisper-webrtc
```

Access your application at `http://<vast-ai-ip>:80` and start real-time speech recognition!