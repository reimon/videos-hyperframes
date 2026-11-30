#!/usr/bin/env python3
"""Aplica Audio Ducking profissional via FFmpeg (reduz música de fundo quando a voz fala)."""
import argparse
import subprocess
from pathlib import Path

def apply_audio_ducking(voice_path: Path, bgm_path: Path, output_path: Path, bgm_volume: float = 0.18, duck_ratio: float = 0.25) -> Path:
    """
    Mistura voz e trilha sonora de fundo.
    Quando a voz atinge um limiar, o volume da música é comprimido (ducking) suavemente.
    """
    if not voice_path.exists():
        raise FileNotFoundError(f"Voz não encontrada: {voice_path}")
    if not bgm_path.exists():
        raise FileNotFoundError(f"BGM não encontrada: {bgm_path}")
        
    output_path.parent.mkdir(parents=True, exist_ok=True)
    
    # Filtro FFmpeg sidechaincompress:
    # [1:a] é a música, ajustada para volume base e colocada em loop se for menor que a voz.
    # [0:a] é a voz que serve como sinal de controle para abaixar [1:a].
    filter_complex = (
        f"[1:a]aloop=loop=-1:size=2e+09,volume={bgm_volume}[music];"
        f"[music][0:a]sidechaincompress=threshold=0.08:ratio=6:attack=150:release=450[ducked];"
        f"[0:a][ducked]amix=inputs=2:duration=first:dropout_transition=2[out]"
    )
    
    cmd = [
        "ffmpeg", "-y",
        "-i", str(voice_path),
        "-i", str(bgm_path),
        "-filter_complex", filter_complex,
        "-map", "[out]",
        "-c:a", "aac",
        "-b:a", "192k",
        str(output_path)
    ]
    
    print(f"Misturando voz ({voice_path.name}) e BGM ({bgm_path.name}) com Ducking...")
    subprocess.run(cmd, check=True)
    print(f"Áudio final mixado em: {output_path}")
    return output_path

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--voice", required=True, type=Path, help="Arquivo de áudio da voz principal")
    parser.add_argument("--bgm", required=True, type=Path, help="Arquivo de áudio da trilha de fundo")
    parser.add_argument("--output", required=True, type=Path, help="Arquivo de saída mixado")
    parser.add_argument("--bgm-volume", default=0.20, type=float, help="Volume inicial da música (ex: 0.20)")
    args = parser.parse_args()
    
    apply_audio_ducking(args.voice, args.bgm, args.output, args.bgm_volume)
