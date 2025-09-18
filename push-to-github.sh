#!/bin/bash

echo "🚀 Pushing Whisper WebRTC to GitHub..."

cd /Users/pok/whisper_webrtc_backup

echo "📁 Current directory: $(pwd)"
echo "📊 Git status:"
git status --short

echo "🔍 Git branch info:"
git branch -v

echo "📤 Pushing to GitHub..."
git push origin main

echo "✅ Push completed! Check your GitHub repository at:"
echo "   https://github.com/LaurenceGanda/rwhisymp-webrtc"

echo "🎯 Repository now includes:"
echo "   ✓ Single container Docker deployment (Dockerfile.vastai)"
echo "   ✓ Automated deployment script (deploy-vastai.sh)"
echo "   ✓ Comprehensive vast.ai documentation"
echo "   ✓ Fixed security vulnerabilities and dependencies"
echo "   ✓ Browser compatibility and health monitoring"
echo ""
echo "🚀 Ready to deploy on vast.ai with: ./deploy-vastai.sh"