#!/usr/bin/env bash
# pod9.sh — ROUND 9: the GPU run, step by step, against ONE pod created by tools/gpu9.py (never any other pod). usage: tools/pod9.sh <ip> <port> push|start|log|pull
# Only data/*.json from this repo leaves the laptop (public commit records, public npm manifests, hand-written / synthetic briefs) and tools/teacher9.py.
set -euo pipefail
IP=$1; PORT=$2; CMD=$3
SSH="ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -p $PORT root@$IP"
SCP="scp -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -P $PORT"
case $CMD in
  push)
    $SSH "mkdir -p /workspace/data /workspace/out"
    $SCP data/commit-train.json data/commit-val.json data/commit-test.json data/commit-pool.json data/r8-commit-test.json data/scaffold-train.json data/scaffold-val.json data/scaffold-test-flat.json root@$IP:/workspace/data/
    $SCP tools/teacher9.py root@$IP:/workspace/ ;;
  start)
    $SSH "cd /workspace && pip install -q 'transformers==4.46.3' onnx onnxruntime > pip.log 2>&1; pip uninstall -y -q torchvision torchaudio >> pip.log 2>&1 || true; nohup python teacher9.py > t9.log 2>&1 < /dev/null &" ;;
  log) $SSH "tail -n 8 /workspace/t9.log; nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader" ;;
  pull)
    mkdir -p out/teacher/tok
    $SCP root@$IP:/workspace/out/vertex7.json root@$IP:/workspace/out/teacher-nodiff.json root@$IP:/workspace/out/v7-int8.onnx root@$IP:/workspace/out/v7-check.json out/teacher/
    $SCP "root@$IP:/workspace/out/tok/*" out/teacher/tok/
    $SCP root@$IP:/workspace/t9.log out/teacher/t9.log ;;
esac
