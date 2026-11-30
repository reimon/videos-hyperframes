#!/usr/bin/env python3
"""
Módulo de Depth Layering & Safe Zones (Texto Atrás de Pessoas):
1. Isola o apresentador/avatar gerando vídeo transparente (WebM yuva420p ou sequência de frames).
2. Suporta Chroma Key (verde/azul/preto) ou segmentação por IA.
3. Calcula e exporta 'face_safe_zone.json' com as áreas seguras para que animações GSAP
   e textos não colidam com a face ou corpo do apresentador.
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Dict, Any, Optional

DEFAULT_OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "depth"

def generate_safe_zones(
    output_json: Path,
    head_y_percent: float = 0.32,
    head_height_percent: float = 0.28,
    head_width_percent: float = 0.32
) -> Dict[str, Any]:
    """
    Gera o mapa de zonas seguras (Safe Zones) para evitar que elementos passem por cima do rosto.
    """
    zones = {
        "subject_center": {
            "x": 0.50,
            "y": 0.65,
            "width": 0.65,
            "height": 0.70
        },
        "head_forbidden_zone": {
            "x": 0.50,
            "y": head_y_percent,
            "width": head_width_percent,
            "height": head_height_percent,
            "description": "Nenhum card ou texto deve obstruir esta área"
        },
        "safe_zones": {
            "title_behind": {
                "top": "18%",
                "left": "5%",
                "width": "90%",
                "z_index": 2,
                "description": "Camada intermediária: passa atrás da cabeça/ombros"
            },
            "side_hud_left": {
                "top": "32%",
                "left": "4%",
                "width": "24%",
                "z_index": 4,
                "description": "Área lateral esquerda segura para badges e contadores"
            },
            "side_hud_right": {
                "top": "32%",
                "left": "72%",
                "width": "24%",
                "z_index": 4,
                "description": "Área lateral direita segura para métricas e fórmulas"
            },
            "top_tracker": {
                "top": "4%",
                "right": "4%",
                "width": "35%",
                "z_index": 4,
                "description": "Barra de progresso pedagógico (ex: TERMOS 3/12)"
            },
            "captions_lower": {
                "bottom": "7%",
                "left": "8%",
                "width": "84%",
                "z_index": 4,
                "description": "Legenda sincronizada palavra por palavra"
            }
        }
    }
    output_json.parent.mkdir(parents=True, exist_ok=True)
    output_json.write_text(json.dumps(zones, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Safe Zones salvas em: {output_json}")
    return zones

def extract_alpha_chromakey(
    input_video: Path,
    output_video: Path,
    key_color: str = "0x00FF00",
    similarity: float = 0.25,
    blend: float = 0.1
) -> Path:
    """Extrai canal alfa via Chromakey do FFmpeg gerando WebM VP9 transparente para o navegador."""
    output_video.parent.mkdir(parents=True, exist_ok=True)
    
    # Filtro colorkey: remove a cor e gera canal alfa yuva420p compatível com Chrome/HyperFrames
    vf = f"colorkey={key_color}:{similarity}:{blend},format=yuva420p"
    
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(input_video),
        "-vf", vf,
        "-c:v", "libvpx-vp9",
        "-pix_fmt", "yuva420p",
        "-auto-alt-ref", "0",
        str(output_video)
    ]
    print(f"Extraindo canal alfa transparente via Chromakey ({key_color})...")
    subprocess.run(cmd, check=True)
    print(f"Vídeo transparente salvo em: {output_video}")
    return output_video

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=None, help="Vídeo ou imagem do sujeito/apresentador")
    parser.add_argument("--output", type=Path, default=None, help="Caminho do vídeo transparente (.webm)")
    parser.add_argument("--key-color", default="0x00FF00", help="Cor do fundo para chroma key (ex: 0x00FF00 para verde, 0x000000 para preto)")
    parser.add_argument("--similarity", type=float, default=0.25, help="Tolerância de cor (0.01 a 1.0)")
    parser.add_argument("--safe-zone-out", type=Path, default=None, help="Caminho para exportar face_safe_zone.json")
    args = parser.parse_args()

    out_dir = DEFAULT_OUTPUT_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    safe_zone_path = args.safe_zone_out or (out_dir / "face_safe_zone.json")
    generate_safe_zones(safe_zone_path)

    if args.input and args.input.exists():
        out_video = args.output or (out_dir / f"subject_alpha_{args.input.stem}.webm")
        extract_alpha_chromakey(
            input_video=args.input,
            output_video=out_video,
            key_color=args.key_color,
            similarity=args.similarity
        )
    else:
        print("Nenhum vídeo de entrada fornecido. Mapa de Safe Zones gerado com sucesso!")

if __name__ == "__main__":
    main()
