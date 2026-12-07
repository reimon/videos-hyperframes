#!/usr/bin/env bash
# Instala as ferramentas da aba Canais em .venv-canais/ (dentro do projeto, fora do Git):
#   instaloader + browser_cookie3  busca os Reels com a sessão do Chrome
#   openai-whisper (torch CPU)     transcreve a fala; o modelo "small" (~460 MB) baixa na primeira vez
# Uso: npm run setup:canais            (precisa do pacote python3-venv do sistema)
#      npm run setup:canais -- --get-pip  (sem python3-venv: usa o instalador oficial do pip, bootstrap.pypa.io)
set -euo pipefail
cd "$(dirname "$0")/.."
VENV=.venv-canais
PY=${PYTHON:-python3}

if [ ! -x "$VENV/bin/python" ] || ! "$VENV/bin/python" -m pip --version >/dev/null 2>&1; then
  rm -rf "$VENV"
  if "$PY" -m venv "$VENV" 2>/dev/null; then
    echo "Ambiente criado em $VENV."
  elif [ "${1:-}" = "--get-pip" ]; then
    "$PY" -m venv --without-pip "$VENV"
    tmp=$(mktemp -d)
    curl -fsSL https://bootstrap.pypa.io/get-pip.py -o "$tmp/get-pip.py"
    "$VENV/bin/python" -I "$tmp/get-pip.py" -q
    rm -rf "$tmp"
  else
    rm -rf "$VENV"
    echo "Não consegui criar o ambiente Python: falta o pacote venv do sistema."
    echo "Instale com:  sudo apt install python3-venv   (ou python$($PY -c 'import sys;print(f"{sys.version_info[0]}.{sys.version_info[1]}")')-venv)"
    echo "Ou rode:      npm run setup:canais -- --get-pip"
    exit 1
  fi
fi

"$VENV/bin/python" -m pip install -q --upgrade pip
echo "Instalando instaloader e browser_cookie3..."
"$VENV/bin/python" -m pip install -q instaloader browser_cookie3
echo "Instalando torch (CPU) e openai-whisper; pode levar alguns minutos..."
"$VENV/bin/python" -m pip install -q torch --index-url https://download.pytorch.org/whl/cpu
"$VENV/bin/python" -m pip install -q openai-whisper
"$VENV/bin/python" -c "import instaloader, whisper; print('instaloader', instaloader.__version__, '| whisper ok')"
echo "Pronto. Abra o Instagram no Chrome (logado) e use a aba Canais do estúdio."
