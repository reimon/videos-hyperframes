#!/usr/bin/env python3
"""
Módulo de Aquisição de B-Roll Automático:
Busca e baixa clipes de B-Roll em Full HD via Pexels API ou gera placeholders animados via FFmpeg.
Formata diretamente para a proporção do projeto (9:16 vertical 1080x1920 ou 16:9 horizontal 1920x1080).
"""

import argparse
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Optional, Dict, Any

ENV_FILE = Path.home() / ".config" / "videos-hyperframes" / "broll.env"
PEXELS_ENV_LEGACY = Path.home() / ".config" / "videos-hyperframes" / "pexels.env"
DEFAULT_OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "broll"

def load_credentials() -> Dict[str, Optional[str]]:
    """Carrega chaves de API da Pixabay e Pexels via ENV ou arquivos de configuração."""
    creds = {
        "pixabay": os.getenv("PIXABAY_API_KEY"),
        "pexels": os.getenv("PEXELS_API_KEY")
    }
    
    files_to_check = [ENV_FILE, PEXELS_ENV_LEGACY]
    for env_path in files_to_check:
        if env_path.exists():
            for line in env_path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if line.startswith("PIXABAY_API_KEY=") and not creds["pixabay"]:
                    creds["pixabay"] = line.split("=", 1)[1].strip().strip('"').strip("'")
                elif line.startswith("PEXELS_API_KEY=") and not creds["pexels"]:
                    creds["pexels"] = line.split("=", 1)[1].strip().strip('"').strip("'")
    return creds

def search_pixabay_video(query: str, api_key: str) -> Optional[str]:
    """Busca vídeos em alta definição na API da Pixabay (gratuita e ativa)."""
    encoded_query = urllib.parse.quote(query)
    url = f"https://pixabay.com/api/videos/?key={api_key}&q={encoded_query}&video_type=all&per_page=5"
    req = urllib.request.Request(url, headers={"User-Agent": "HyperFrames/1.0"})
    
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            data = json.loads(response.read().decode("utf-8"))
            hits = data.get("hits", [])
            if not hits:
                return None
            
            # Pega o primeiro resultado relevante e escolhe a maior resolução (large -> medium)
            video_obj = hits[0].get("videos", {})
            for res in ["large", "medium", "small"]:
                v_data = video_obj.get(res)
                if v_data and v_data.get("url"):
                    return v_data.get("url")
    except Exception as e:
        print(f"Aviso: Erro na busca Pixabay ({e})", file=sys.stderr)
        return None
    return None

def generate_procedural_broll(output_path: Path, orientation: str, duration: float, query: str) -> Path:
    """Gera um B-Roll procedural elegante e moderno com FFmpeg quando offline ou sem API key."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    w, h = (1080, 1920) if orientation == "portrait" else (1920, 1080)
    
    # Fundo escuro com grid tecnológico, brilho suave e vignette cinematográfica (renderiza em <1s)
    filter_expr = (
        f"color=c=0x0a0f1d:s={w}x{h}:d={duration}:r=60,"
        f"drawgrid=width=120:height=120:thickness=2:color=0x38bdf8@0.12,"
        f"vignette=PI/4,"
        f"format=yuv420p"
    )
    
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", filter_expr,
        "-t", str(duration),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        str(output_path)
    ]
    print(f"Gerando B-Roll procedural ({orientation} {w}x{h}, {duration}s) para '{query}'...")
    subprocess.run(cmd, check=True)
    print(f"B-Roll salvo em: {output_path}")
    return output_path

def search_pexels_video(query: str, orientation: str, api_key: str) -> Optional[str]:
    """Busca o melhor vídeo no Pexels e retorna a URL direta para download em alta definição."""
    encoded_query = urllib.parse.quote(query)
    url = f"https://api.pexels.com/videos/search?query={encoded_query}&orientation={orientation}&per_page=5"
    req = urllib.request.Request(url, headers={"Authorization": api_key})
    
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            data = json.loads(response.read().decode("utf-8"))
            videos = data.get("videos", [])
            if not videos:
                return None
            
            # Pega o primeiro vídeo retornado e busca o arquivo de melhor qualidade (preferencialmente HD/FullHD)
            video_files = videos[0].get("video_files", [])
            # Ordena por largura descrescente para pegar a melhor resolução
            video_files.sort(key=lambda x: x.get("width") or 0, reverse=True)
            
            for vf in video_files:
                link = vf.get("link")
                if link and vf.get("quality") in ["hd", "uhd"]:
                    return link
            if video_files:
                return video_files[0].get("link")
    except Exception as e:
        print(f"Aviso: Erro na busca do Pexels ({e})", file=sys.stderr)
        return None
    return None

def fetch_broll(
    query: str,
    output_path: Optional[Path] = None,
    orientation: str = "portrait",
    duration: float = 4.0,
    api_key: Optional[str] = None,
    mock: bool = False
) -> Path:
    """Busca, baixa e adapta o B-Roll via Pixabay, Pexels ou gerador procedural."""
    clean_name = re.sub(r"[^a-zA-Z0-9_-]", "_", query.lower())[:30]
    if not output_path:
        output_path = DEFAULT_OUTPUT_DIR / f"broll_{clean_name}_{orientation}.mp4"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    creds = load_credentials()
    download_url = None
    provider_name = None

    if not mock:
        # 1. Tenta Pixabay (mais confiável e aberto para novas chaves)
        pixabay_key = api_key if (api_key and "-" in api_key) else creds.get("pixabay")
        if pixabay_key:
            print(f"Buscando B-Roll na Pixabay para: '{query}'...")
            download_url = search_pixabay_video(query, pixabay_key)
            if download_url:
                provider_name = "Pixabay"

        # 2. Tenta Pexels caso Pixabay não tenha chave ou resultado
        if not download_url:
            pexels_key = api_key if (api_key and "-" not in api_key) else creds.get("pexels")
            if pexels_key:
                print(f"Buscando B-Roll no Pexels para: '{query}' ({orientation})...")
                download_url = search_pexels_video(query, orientation, pexels_key)
                if download_url:
                    provider_name = "Pexels"

    if not download_url:
        if not mock:
            print(f"Nenhuma chave ativa encontrada para Pixabay ou Pexels.")
            print(f"Para ativar download automático de vídeos reais, configure sua chave Pixabay gratuita em:\n  ~/.config/videos-hyperframes/broll.env")
            print(f"Usando fallback procedural de alta qualidade.")
        return generate_procedural_broll(output_path, orientation, duration, query)

    temp_raw = output_path.with_name(f"temp_raw_{output_path.name}")
    try:
        print(f"Baixando vídeo de alta resolução ({provider_name})...")
        req = urllib.request.Request(download_url, headers={"User-Agent": "HyperFrames/1.0"})
        with urllib.request.urlopen(req) as resp, open(temp_raw, "wb") as f_out:
            f_out.write(resp.read())
        
        # Converte, ajusta duração e escala para 1080x1920 (crop/scale inteligente)
        w, h = (1080, 1920) if orientation == "portrait" else (1920, 1080)
        vf_scale = f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps=60"
        
        cmd = [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(temp_raw),
            "-t", str(duration),
            "-vf", vf_scale,
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-an", # Sem áudio para não conflitar com narração/música
            "-movflags", "+faststart",
            str(output_path)
        ]
        subprocess.run(cmd, check=True)
        print(f"Sucesso! B-Roll ({provider_name}) salvo em: {output_path}")
        return output_path
    finally:
        if temp_raw.exists():
            temp_raw.unlink()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--query", required=True, type=str, help="Termo de busca (ex: 'artificial intelligence code')")
    parser.add_argument("--orientation", choices=["portrait", "landscape"], default="portrait", help="Orientação do vídeo")
    parser.add_argument("--duration", type=float, default=4.0, help="Duração do clipe em segundos (default: 4.0)")
    parser.add_argument("--output", type=Path, default=None, help="Caminho de saída")
    parser.add_argument("--api-key", type=str, default=None, help="Chave da API Pexels")
    parser.add_argument("--mock", action="store_true", help="Força geração de B-Roll procedural")
    args = parser.parse_args()

    fetch_broll(
        query=args.query,
        output_path=args.output,
        orientation=args.orientation,
        duration=args.duration,
        api_key=args.api_key,
        mock=args.mock
    )

if __name__ == "__main__":
    main()
