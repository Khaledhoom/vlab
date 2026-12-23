#!/usr/bin/env bash
# The lab's AI assistant on a local language model, on this server: no cloud service, no fee, no internet after setup.
# Builds llama.cpp, downloads one open model (Qwen2.5 3B Instruct, Apache-2.0, ~2 GB, good Arabic), runs it on
# 127.0.0.1 only (never open to the internet) as the systemd service vlab-llm, and points the lab to it.
# Needs about 4 GB of free memory (Oracle's free Ampere A1 machine has enough; the 1 GB micro machine does not).
# usage: sudo ./tools/oracle/local_llm.sh          (run again to update; safe to repeat)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo."; exit 1; }
MODEL_URL='https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf'
DIR=/opt/vlab-llm; PORT=8081; ENVF=/etc/vlab/vlab.env; CTX_SIZE="${LLM_CTX_SIZE:-8192}"; PARALLEL="${LLM_PARALLEL:-1}"
systemctl stop vlab-llm 2>/dev/null || true                 # a model already running holds its own memory: count it as free
mem=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$mem" -ge 3500 ] || { echo "Only ${mem} MB of memory is free; the local model needs about 4 GB. Stopping."; exit 1; }

export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l     # never stop on a hidden question; list services to restart, restart none
echo "1/5 tools"; apt-get update -qq; apt-get install -y -qq git cmake build-essential curl >/dev/null
echo "2/5 llama.cpp (building takes 5-15 minutes with no output; this is normal)"; mkdir -p "$DIR"
if [ -d "$DIR/llama.cpp/.git" ]; then git -C "$DIR/llama.cpp" pull -q; else git clone -q --depth 1 https://github.com/ggml-org/llama.cpp "$DIR/llama.cpp"; fi
cmake -S "$DIR/llama.cpp" -B "$DIR/build" -DCMAKE_BUILD_TYPE=Release -DLLAMA_CURL=OFF -DGGML_NATIVE=ON >/dev/null
cmake --build "$DIR/build" --target llama-server -j "$(nproc)" >/dev/null
echo "3/5 model (about 2 GB, once)"
if [ ! -s "$DIR/model.gguf" ]; then curl -fL --retry 3 -o "$DIR/model.gguf.part" "$MODEL_URL"; mv "$DIR/model.gguf.part" "$DIR/model.gguf"; fi

echo "4/5 service"
id vlabllm >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin vlabllm
KEY_FILE=/etc/vlab/llm.key                                 # a new key on every run; the service reads it from a file, so it never shows in ps or systemctl status
head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$KEY_FILE"; chmod 600 "$KEY_FILE"
install -m 600 -o vlabllm -g vlabllm "$KEY_FILE" "$DIR/api.key"
KEY=$(cat "$KEY_FILE")
[ "$(nproc)" -ge 2 ] || echo "Warning: this server has 1 CPU core; answers will take minutes. 4 cores (Oracle's free Ampere limit) make it about 4 times faster."
cat > /etc/systemd/system/vlab-llm.service <<EOF
[Unit]
Description=VLab local language model (llama.cpp, 127.0.0.1 only)
After=network.target
[Service]
User=vlabllm
ExecStart=$DIR/build/bin/llama-server -m $DIR/model.gguf --host 127.0.0.1 --port $PORT -c $CTX_SIZE --parallel $PARALLEL -t $(nproc) --api-key-file $DIR/api.key --alias local
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadOnlyPaths=$DIR
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload; systemctl enable --now vlab-llm >/dev/null; systemctl restart vlab-llm

echo "5/5 the lab uses it"
touch "$ENVF"; sed -i '/^LLM_BASE_URL=/d;/^LLM_API_KEY=/d;/^LLM_MODEL=/d' "$ENVF"
printf 'LLM_BASE_URL=http://127.0.0.1:%s/v1\nLLM_API_KEY=%s\nLLM_MODEL=local\n' "$PORT" "$KEY" >> "$ENVF"
if grep -q '^ANTHROPIC_API_KEY=' "$ENVF"; then echo "Note: ANTHROPIC_API_KEY is also set and takes precedence; remove it from $ENVF to use only the local model."; fi
systemctl restart vlab
for _ in $(seq 1 60); do curl -fs -H "Authorization: Bearer $KEY" "http://127.0.0.1:$PORT/v1/models" >/dev/null && break; sleep 2; done
if curl -fs -H "Authorization: Bearer $KEY" "http://127.0.0.1:$PORT/v1/models" >/dev/null; then echo "Done: the assistant now answers from the local model on this server."
else echo "The model service did not answer; see: journalctl -u vlab-llm -n 50"; exit 1; fi
