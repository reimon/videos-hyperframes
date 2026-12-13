#!/usr/bin/env python3
"""Baixa vídeos de referência via yt-dlp para alimentar o radar e o Hypit."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

def download_reference(url: str, output_dir: Path, slug: str = None, max_height: int = 0) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    slug = slug or "ref-%(id)s"
    out_template = str(output_dir / f"{slug}.%(ext)s")
    
    # max_height limita a resolução (ex.: 480 para VSLs longas, só para estudo).
    h = f"[height<={max_height}]" if max_height else ""
    fmt = f"bestvideo{h}[ext=mp4]+bestaudio[ext=m4a]/best{h}[ext=mp4]/best{h}/best"
    cmd = [
        "yt-dlp",
        "--format", fmt,
        "--merge-output-format", "mp4",
        "--no-playlist",
        "--output", out_template,
        "--write-info-json",
        url
    ]
    
    print(f"Baixando referência: {url}")
    try:
        subprocess.run(cmd, check=True)
    except subprocess.CalledProcessError:
        print("Tentativa direta falhou ou exigiu login. Tentando com sessão autenticada do Chrome...")
        cmd_chrome = cmd[:-1] + ["--cookies-from-browser", "chrome", url]
        subprocess.run(cmd_chrome, check=True)
    
    # Encontra o arquivo mp4 gerado
    mp4_files = sorted(output_dir.glob(f"{slug[:4]}*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not mp4_files:
        raise FileNotFoundError(f"Não foi possível localizar o vídeo baixado em {output_dir}")
    
    video_path = mp4_files[0]
    print(f"Vídeo salvo em: {video_path}")
    return video_path

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="URL do vídeo (Instagram, TikTok, YouTube Shorts, etc.)")
    parser.add_argument("--dir", default="editorial/radars/references", help="Diretório de destino")
    parser.add_argument("--slug", help="Nome base para o arquivo")
    parser.add_argument("--max-height", type=int, default=0, help="Altura máxima do vídeo (ex.: 480)")
    args = parser.parse_args()
    
    download_reference(args.url, Path(args.dir), args.slug, args.max_height)
