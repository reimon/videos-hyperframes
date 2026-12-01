#!/usr/bin/env python3
"""
Pipeline Open-Source de Estúdio para Voz (Apple Silicon / CPU):
1. Resemble Enhance (MIT): remoção neural de ruído, eco de sala (dereverb) e restauração de voz em 44.1 kHz.
2. Spotify Pedalboard (open-source): cadeia de estúdio broadcast (Highpass 75 Hz, Noise Gate suave,
   EQ vocal quente de microfone condensador, Compressor óptico suave e Limiter transparente).
3. FFmpeg loudnorm: normalização final em -14 LUFS (True Peak -1.0 dBFS).
"""
import argparse
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from pedalboard import (
    Compressor,
    HighShelfFilter,
    HighpassFilter,
    Limiter,
    LowShelfFilter,
    NoiseGate,
    PeakFilter,
    Pedalboard,
)
from resemble_enhance.enhancer.inference import denoise, enhance


def pick_device() -> str:
    # Resemble Enhance pode ter ops de STFT complexas não suportadas no MPS em algumas versões do PyTorch;
    # testamos CPU por padrão para 100% de estabilidade e qualidade bit-exata.
    return "cpu"


def run_studio_chain(
    input_path: Path,
    output_path: Path,
    blend_original: float = 0.12,
    nfe: int = 64,
    lambd: float = 0.85,
    tau: float = 0.5,
    lufs: float = -14.0,
) -> None:
    tmp_dir = output_path.parent / ".enhance-tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    in_wav = tmp_dir / "input_44k.wav"

    # 1. Converter entrada para WAV 44.1 kHz mono float32 e cortar silêncio excessivo no início/fim
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(input_path),
            "-ar", "44100", "-ac", "1",
            "-af", "silenceremove=start_periods=1:start_silence=0.15:start_threshold=-42dB",
            "-c:a", "pcm_f32le",
            str(in_wav),
        ],
        check=True,
    )

    data, sr = sf.read(str(in_wav), dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)

    dwav = torch.from_numpy(data)
    device = pick_device()

    print(f"[1/3] Rodando Resemble Enhance (denoise + dereverb + restauração neural, nfe={nfe})...", flush=True)
    enh_wav, new_sr = enhance(dwav, sr, device, nfe=nfe, solver="midpoint", lambd=lambd, tau=tau)
    enh_np = enh_wav.cpu().numpy().astype(np.float32)

    # 2. Mistura sutil com a versão apenas denoised para preservar micro-textura natural da voz humana
    if blend_original > 0.0:
        print(f"[2/3] Calculando textura natural (denoise blend={int(blend_original*100)}%)...", flush=True)
        den_wav, den_sr = denoise(dwav, sr, device)
        den_np = den_wav.cpu().numpy().astype(np.float32)
        min_len = min(len(enh_np), len(den_np))
        mixed = (1.0 - blend_original) * enh_np[:min_len] + blend_original * den_np[:min_len]
    else:
        mixed = enh_np

    # Normalizar pico antes do Pedalboard para resposta consistente do compressor/gate
    peak = float(np.max(np.abs(mixed))) or 1.0
    if peak > 0.0:
        mixed = mixed * (0.85 / peak)

    # 3. Cadeia de estúdio com Spotify Pedalboard
    print("[3/3] Aplicando cadeia de estúdio (Spotify Pedalboard + Loudness -14 LUFS)...", flush=True)
    board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=75.0),
        NoiseGate(threshold_db=-44.0, ratio=2.5, attack_ms=10.0, release_ms=180.0),
        LowShelfFilter(cutoff_frequency_hz=175.0, gain_db=2.0, q=0.8),       # Calor / proximidade de microfone
        PeakFilter(cutoff_frequency_hz=380.0, gain_db=-1.8, q=1.2),          # Tira som "encaixotado" de sala
        PeakFilter(cutoff_frequency_hz=3200.0, gain_db=1.6, q=1.1),          # Clareza / inteligibilidade
        HighShelfFilter(cutoff_frequency_hz=9500.0, gain_db=1.2, q=0.7),     # Ar / brilho suave
        Compressor(threshold_db=-18.0, ratio=2.4, attack_ms=12.0, release_ms=140.0),
        Limiter(threshold_db=-1.5, release_ms=80.0),
    ])
    processed = board(mixed[np.newaxis, :], new_sr)[0]

    pb_wav = tmp_dir / "pedalboard_out.wav"
    sf.write(str(pb_wav), processed, new_sr, subtype="PCM_24")

    # 4. Loudnorm broadcast final em 48 kHz (padrão de vídeo)
    out_ext = output_path.suffix.lower()
    codec_args = ["-c:a", "aac", "-b:a", "256k"] if out_ext == ".m4a" else ["-c:a", "pcm_s24le"]
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(pb_wav),
            "-ar", "48000", "-ac", "1",
            "-af", f"loudnorm=I={lufs}:TP=-1.0:LRA=9",
            *codec_args,
            str(output_path),
        ],
        check=True,
    )
    print(f"OK! Áudio profissional salvo em: {output_path}", flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--blend", type=float, default=0.12, help="Percentual de mistura com voz denoised natural (0.0 a 0.3)")
    p.add_argument("--nfe", type=int, default=64, help="Passos de difusão do Resemble Enhance (32=rápido, 64=estúdio)")
    p.add_argument("--lufs", type=float, default=-14.0)
    args = p.parse_args()
    run_studio_chain(args.input, args.output, blend_original=args.blend, nfe=args.nfe, lufs=args.lufs)


if __name__ == "__main__":
    main()
