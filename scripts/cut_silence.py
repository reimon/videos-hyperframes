#!/usr/bin/env python3
"""Remove pausas e silêncios automaticamente usando auto-editor."""
import argparse
import subprocess
import sys
from pathlib import Path

def cut_silence(input_file: Path, output_file: Path = None, margin: str = "0.2s", threshold: str = "4%") -> Path:
    if not input_file.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {input_file}")
        
    if output_file is None:
        output_file = input_file.with_name(f"{input_file.stem}-cut{input_file.suffix}")
        
    cmd = [
        "auto-editor",
        str(input_file),
        "--edit", f"audio:threshold={threshold}",
        "--margin", margin,
        "--output", str(output_file),
        "--no-open"
    ]
    
    print(f"Cortando silêncios de: {input_file}")
    print(f"Executando: {' '.join(cmd)}")
    subprocess.run(cmd, check=True)
    print(f"Vídeo com jump cuts gerado em: {output_file}")
    return output_file

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Arquivo de vídeo ou áudio de entrada")
    parser.add_argument("--output", type=Path, help="Arquivo de saída (opcional)")
    parser.add_argument("--margin", default="0.15s", help="Margem de respiro antes/depois do corte (ex: 0.15s)")
    parser.add_argument("--threshold", default="4%", help="Limiar de volume para considerar silêncio (ex: 4%% ou -30dB)")
    args = parser.parse_args()
    
    cut_silence(args.input, args.output, args.margin, args.threshold)
