#!/usr/bin/env python3
"""
Módulo de Geração de Avatar HeyGen:
1. Conecta à API do HeyGen para gerar o vídeo do avatar selecionado.
2. Suporta geração com fundo Chroma Key (#00FF00) para integração transparente.
3. Baixa o vídeo e executa segmentação alfa e cálculo de Safe Zone automaticamente.
"""

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Optional, Dict, Any

ENV_FILE = Path.home() / ".config" / "videos-hyperframes" / "heygen.env"
DEFAULT_AVATAR_ID = "8ce51b0330444c599eb3f897311b555d"
LEGACY_TALKING_PHOTO_IDS = {"8ce51b0330444c599eb3f897311b555d", "07e5e8c3a7624d3eb4a40cee42bdbbf5"}
DEFAULT_OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "avatar"

def load_heygen_credentials() -> Dict[str, Optional[str]]:
    """Carrega HEYGEN_API_KEY, HEYGEN_AVATAR_ID e HEYGEN_VOICE_ID via ambiente ou arquivo de configuração."""
    creds = {
        "api_key": os.getenv("HEYGEN_API_KEY"),
        "avatar_id": os.getenv("HEYGEN_AVATAR_ID", DEFAULT_AVATAR_ID),
        "voice_id": os.getenv("HEYGEN_VOICE_ID", "52a61b3eb2e343fbac5b8cd044ec91b4"),
        "avatar_type": os.getenv("HEYGEN_AVATAR_TYPE", "")
    }
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("HEYGEN_API_KEY=") and not creds["api_key"]:
                creds["api_key"] = line.split("=", 1)[1].strip().strip('"').strip("'")
            elif line.startswith("HEYGEN_AVATAR_ID="):
                creds["avatar_id"] = line.split("=", 1)[1].strip().strip('"').strip("'")
            elif line.startswith("HEYGEN_VOICE_ID="):
                creds["voice_id"] = line.split("=", 1)[1].strip().strip('"').strip("'")
            elif line.startswith("HEYGEN_AVATAR_TYPE=") and not creds["avatar_type"]:
                creds["avatar_type"] = line.split("=", 1)[1].strip().strip('"').strip("'")
    return creds

def request_heygen_video(
    text: str,
    avatar_id: str,
    api_key: str,
    orientation: str = "portrait",
    background_color: str = "#00FF00",
    voice_id: Optional[str] = None,
    avatar_type: str = ""
) -> str:
    """Dispara a geração de vídeo no HeyGen e retorna o video_id."""
    url = "https://api.heygen.com/v2/video/generate"
    
    w, h = (1080, 1920) if orientation == "portrait" else (1920, 1080)
    aspect = "9:16" if orientation == "portrait" else "16:9"

    voice_payload: Dict[str, Any] = {
        "type": "text",
        "input_text": text,
        "speed": 1.0
    }
    if voice_id:
        voice_payload["voice_id"] = voice_id

    # Tipo explícito (HEYGEN_AVATAR_TYPE ou --avatar-type) vence; sem ele, vale a lista legada.
    if avatar_type in ("avatar", "talking_photo"):
        is_talking_photo = avatar_type == "talking_photo"
    else:
        is_talking_photo = avatar_id in LEGACY_TALKING_PHOTO_IDS
    
    character_obj: Dict[str, Any] = {}
    if is_talking_photo:
        character_obj = {
            "type": "talking_photo",
            "talking_photo_id": avatar_id
        }
    else:
        character_obj = {
            "type": "avatar",
            "avatar_id": avatar_id,
            "avatar_style": "normal"
        }

    payload = {
        "title": "HyperFrames Avatar Scene",
        "aspect_ratio": aspect,
        "dimension": {
            "width": w,
            "height": h
        },
        "video_inputs": [
            {
                "character": character_obj,
                "voice": voice_payload,
                "background": {
                    "type": "color",
                    "value": background_color
                }
            }
        ]
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-Api-Key": api_key,
            "User-Agent": "HyperFrames/1.0"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data.get("error"):
                raise RuntimeError(f"Erro na API do HeyGen: {data.get('error')}")
            video_id = data.get("data", {}).get("video_id")
            if not video_id:
                raise RuntimeError(f"Resposta inesperada do HeyGen: {data}")
            return video_id
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode("utf-8")
        raise RuntimeError(f"Falha na requisição HeyGen ({e.code}): {err_msg}")

class HeyGenRenderError(RuntimeError):
    """Falha definitiva informada pelo HeyGen: não adianta continuar consultando."""


def poll_video_status(video_id: str, api_key: str, max_wait_seconds: int = 1800) -> str:
    """Aguarda a renderização do HeyGen e retorna a URL final de download."""
    url = f"https://api.heygen.com/v1/video_status.get?video_id={video_id}"
    req = urllib.request.Request(url, headers={"X-Api-Key": api_key})

    print(f"Aguardando renderização do avatar no HeyGen (video_id: {video_id})...")
    start = time.time()
    while time.time() - start < max_wait_seconds:
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            print(f"\nAviso temporário ao consultar status: {e}", file=sys.stderr)
            time.sleep(5)
            continue

        status = data.get("data", {}).get("status")
        if status == "completed":
            video_url = data.get("data", {}).get("video_url")
            if not video_url:
                raise HeyGenRenderError("HeyGen informou conclusão sem URL do vídeo.")
            print("\nRenderização do HeyGen concluída com sucesso!")
            return video_url
        if status in ("failed", "error"):
            err = data.get("data", {}).get("error") or "Erro desconhecido"
            raise HeyGenRenderError(f"Renderização do HeyGen falhou: {err}")
        sys.stdout.write(".")
        sys.stdout.flush()
        time.sleep(5)

    raise TimeoutError(f"Tempo limite de {max_wait_seconds} s excedido aguardando o HeyGen (video_id: {video_id}).")

def generate_avatar_video(
    text: str,
    output_mp4: Optional[Path] = None,
    avatar_id: Optional[str] = None,
    voice_id: Optional[str] = None,
    api_key: Optional[str] = None,
    orientation: str = "portrait",
    auto_segment: bool = True,
    avatar_type: Optional[str] = None,
    max_wait_seconds: int = 1800
) -> Path:
    """Gera o vídeo do avatar via HeyGen e opcionalmente extrai a transparência."""
    creds = load_heygen_credentials()
    actual_key = api_key or creds.get("api_key")
    actual_avatar_id = avatar_id or creds.get("avatar_id") or DEFAULT_AVATAR_ID
    actual_voice_id = voice_id or creds.get("voice_id")
    actual_avatar_type = avatar_type or creds.get("avatar_type") or ""

    if not actual_key:
        print("Erro: HEYGEN_API_KEY não encontrada.", file=sys.stderr)
        print("Configure sua chave em: ~/.config/videos-hyperframes/heygen.env com a linha:\nHEYGEN_API_KEY=sua_chave_aqui\nHEYGEN_AVATAR_ID=07e5e8c3a7624d3eb4a40cee42bdbbf5", file=sys.stderr)
        sys.exit(1)

    if not output_mp4:
        output_mp4 = DEFAULT_OUTPUT_DIR / f"avatar_{actual_avatar_id[:8]}_{int(time.time())}.mp4"
    output_mp4.parent.mkdir(parents=True, exist_ok=True)

    print(f"Iniciando geração de avatar HeyGen:")
    print(f"  Avatar ID: {actual_avatar_id}")
    print(f"  Voz ID: {actual_voice_id}")
    print(f"  Orientação: {orientation}")
    print(f"  Texto: {text[:60]}...")

    video_id = request_heygen_video(
        text=text,
        avatar_id=actual_avatar_id,
        api_key=actual_key,
        orientation=orientation,
        background_color="#00FF00",
        voice_id=actual_voice_id,
        avatar_type=actual_avatar_type
    )

    download_url = poll_video_status(video_id, actual_key, max_wait_seconds)
    print(f"Baixando vídeo renderizado do HeyGen...")
    urllib.request.urlretrieve(download_url, output_mp4)
    print(f"Vídeo bruto do avatar salvo em: {output_mp4}")

    if auto_segment:
        # Aciona o segment_depth.py para gerar o WebM com canal alfa transparente e o Safe Zone
        segment_script = Path(__file__).resolve().parent / "segment_depth.py"
        if segment_script.exists():
            out_webm = output_mp4.with_suffix(".webm")
            print("Extraindo canal alfa transparente e gerando Safe Zones...")
            cmd = [
                sys.executable, str(segment_script),
                "--input", str(output_mp4),
                "--output", str(out_webm),
                "--key-color", "0x00FF00"
            ]
            subprocess.run(cmd, check=True)
            print(f"Avatar com fundo transparente pronto para o DOM: {out_webm}")

    return output_mp4

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--text", required=True, help="Texto que o avatar irá falar")
    parser.add_argument("--avatar-id", default=None, help="ID do Avatar no HeyGen (padrão: HEYGEN_AVATAR_ID)")
    parser.add_argument("--voice-id", default=None, help="ID da voz no HeyGen (padrão: HEYGEN_VOICE_ID)")
    parser.add_argument("--avatar-type", choices=["avatar", "talking_photo"], default=None, help="Tipo do personagem (padrão: HEYGEN_AVATAR_TYPE)")
    parser.add_argument("--max-wait", type=int, default=1800, help="Segundos de espera pela renderização")
    parser.add_argument("--api-key", default=None, help="Chave da API do HeyGen")
    parser.add_argument("--output", type=Path, default=None, help="Arquivo MP4 de saída")
    parser.add_argument("--orientation", choices=["portrait", "landscape"], default="portrait", help="Orientação do vídeo")
    parser.add_argument("--no-segment", action="store_true", help="Não extrair canal alfa transparente")
    args = parser.parse_args()

    generate_avatar_video(
        text=args.text,
        output_mp4=args.output,
        avatar_id=args.avatar_id,
        voice_id=args.voice_id,
        api_key=args.api_key,
        orientation=args.orientation,
        auto_segment=not args.no_segment,
        avatar_type=args.avatar_type,
        max_wait_seconds=args.max_wait
    )

if __name__ == "__main__":
    main()
