# Hardware & GPU Configuration Guide

## Planning Hardware Tiers

| Tier | RAM | GPU VRAM | Storage | Suitable Local Stack |
| --- | --- | --- | --- | --- |
| **Entry / Laptop (e.g. GTX 1650 4 GB)** | 16 GB | 4–6 GB | SSD | Windows SAPI5 or Piper TTS (CPU) + `whisper.cpp` `tiny`/`base` (CPU or GPU) + FFmpeg x264/NVENC + `GPU_MAX_CONCURRENT_JOBS=1` |
| **Minimum Recommended (Neural TTS)** | 16 GB | 6 GB | SSD | Kokoro-82M (82M params) + `faster-whisper` `small` (int8) + FFmpeg + `GPU_MAX_CONCURRENT_JOBS=1` |
| **Recommended Studio** | 32 GB | 12 GB | NVMe SSD | Kokoro-82M + `faster-whisper` `medium` (float16) + FFmpeg NVENC + n8n Docker + `GPU_MAX_CONCURRENT_JOBS=1..2` |
| **High-Performance** | 64 GB | 16–24 GB | Large NVMe SSD | `faster-whisper` `large-v3` + high-throughput local neural TTS + multi-job queue |

> Note: These are practical planning guidelines; verify VRAM usage against your chosen Whisper quantization (`int8` vs `float16`) and TTS engine.

## Concurrency Protection
The backend guards all GPU-intensive stages (`video_generation`, `voice_generation`, `subtitle_generation`, `rendering`) using `GPUWorkloadSlot` backed by `asyncio.Semaphore(GPU_MAX_CONCURRENT_JOBS)`.
- Default `GPU_MAX_CONCURRENT_JOBS=1` guarantees that a 4 GB–6 GB VRAM GPU (such as an NVIDIA GTX 1650) will not run out of memory when multiple production jobs are queued simultaneously.

## 3D Office WebGL Performance Tips
- Trees, bushes, and perimeter rocks use Three.js `InstancedMesh`.
- Pixel ratio is capped at `dpr={[1, 2]}`.
- Dynamic interior & lamp point lights are kept tightly bounded in count and decay radius.
- Users on integrated graphics can toggle **Reduced Motion** and **Floating Tags** in the top-bar Settings modal.
