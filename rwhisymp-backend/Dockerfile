# Step 1: Use the official NVIDIA CUDA image as a base.
FROM nvidia/cuda:12.1.0-runtime-ubuntu22.04

# Step 2: Set the working directory
WORKDIR /app

# Step 3: Install system dependencies, including a full ffmpeg, git, and Python
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ffmpeg \
    git \
    python3 \
    python3-pip \
    curl && \
    rm -rf /var/lib/apt/lists/*

# Step 4: Copy and install Python packages
COPY requirements.txt .
# --- THIS IS THE CORRECTED SECTION ---
# First, upgrade pip and its core tools to ensure a stable installation environment.
RUN python3 -m pip install --no-cache-dir --upgrade pip setuptools wheel
# Then, install the packages from the requirements file.
RUN python3 -m pip install --no-cache-dir -r requirements.txt

# Step 5: Copy application code
COPY app.py .

# Step 6: Expose the application port
EXPOSE 5000

# Step 7: Define the startup command
CMD ["python3", "app.py"]
