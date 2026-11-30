#!/usr/bin/env python3
"""
Pipeline de Áudio Profissional para Vídeos HyperFrames:
1. Biblioteca de SFX Foley orgânico (ruído filtrado, sub-bass e harmônicos suaves)
   com prioridade para arquivos gravados pelo usuário em assets/sfx/foley/
2. Presets de mixagem (editorial, anuncio, podcast, dinamico) com tratamento de voz
3. Ducking dinâmico de trilha sonora (sidechain compression) baseado na voz
4. Normalização broadcast/streaming (-14 ou -16 LUFS) e auditoria automática de loudness/clipping
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import List, Dict, Any, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SFX_DIR = PROJECT_ROOT / "assets" / "sfx"
FOLEY_CUSTOM_DIR = SFX_DIR / "foley"

MIX_PRESETS: Dict[str, Dict[str, Any]] = {
    "editorial": {
        "description": "Voz cristalina com presença suave, trilha discreta e SFX sutis",
        "bgm_volume": 0.16,
        "sfx_scale": 0.85,
        "duck_threshold": 0.07,
        "duck_ratio": 7,
        "duck_release_ms": 380,
        "target_lufs": -14.0,
        "target_tp": -1.0,
        "voice_filter": "highpass=f=80,equalizer=f=240:t=q:w=1.4:g=-1.5,equalizer=f=3500:t=q:w=1.2:g=2.0,acompressor=threshold=-20dB:ratio=2.5:attack=15:release=140:makeup=1.5",
    },
    "anuncio": {
        "description": "Voz mais presente e firme para anúncios de conversão, trilha presente",
        "bgm_volume": 0.20,
        "sfx_scale": 1.0,
        "duck_threshold": 0.06,
        "duck_ratio": 8,
        "duck_release_ms": 300,
        "target_lufs": -14.0,
        "target_tp": -1.0,
        "voice_filter": "highpass=f=85,equalizer=f=260:t=q:w=1.4:g=-2.0,equalizer=f=3800:t=q:w=1.1:g=2.6,acompressor=threshold=-18dB:ratio=3.2:attack=10:release=110:makeup=2.0",
    },
    "podcast": {
        "description": "Voz quente e natural (-16 LUFS), trilha muito sutil e menos compressão",
        "bgm_volume": 0.11,
        "sfx_scale": 0.65,
        "duck_threshold": 0.08,
        "duck_ratio": 6,
        "duck_release_ms": 480,
        "target_lufs": -16.0,
        "target_tp": -1.5,
        "voice_filter": "highpass=f=75,equalizer=f=180:t=q:w=1.3:g=1.2,equalizer=f=3200:t=q:w=1.3:g=1.4,acompressor=threshold=-22dB:ratio=2.0:attack=20:release=180:makeup=1.0",
    },
    "dinamico": {
        "description": "Ritmo rápido para Reels e TikTok, ducking ágil e transições marcantes",
        "bgm_volume": 0.22,
        "sfx_scale": 1.05,
        "duck_threshold": 0.06,
        "duck_ratio": 8,
        "duck_release_ms": 260,
        "target_lufs": -14.0,
        "target_tp": -1.0,
        "voice_filter": "highpass=f=85,equalizer=f=250:t=q:w=1.5:g=-1.8,equalizer=f=4000:t=q:w=1.2:g=2.4,acompressor=threshold=-19dB:ratio=3.0:attack=12:release=100:makeup=1.8",
    },
}

# Receitas de foley orgânico multicamada via FFmpeg (ruído rosa/marrom filtrado + sub-bass + envelopes suaves).
ORGANIC_SFX_RECIPES: Dict[str, List[str]] = {
    "whoosh": [
        "-f", "lavfi", "-i", "anoisesrc=color=pink:duration=0.38:sample_rate=48000",
        "-af", "bandpass=f=750:width_type=q:w=1.1,afade=t=in:st=0:d=0.14:curve=qsin,afade=t=out:st=0.18:d=0.20:curve=exp,aecho=0.7:0.5:22:0.2,volume=1.8,pan=stereo|c0=0.9*c0|c1=1.0*c0",
    ],
    "swoosh": [
        "-f", "lavfi", "-i", "anoisesrc=color=white:duration=0.24:sample_rate=48000",
        "-af", "bandpass=f=1450:width_type=q:w=1.4,highpass=f=400,afade=t=in:st=0:d=0.07:curve=qsin,afade=t=out:st=0.10:d=0.14:curve=exp,volume=1.3,pan=stereo|c0=1.0*c0|c1=0.88*c0",
    ],
    "pop": [
        "-f", "lavfi", "-i", "aevalsrc='(sin(2*PI*(260+420*exp(-38*t))*t)+0.25*sin(2*PI*520*t))*exp(-36*t)':d=0.12:s=48000",
        "-af", "lowpass=f=2200,afade=t=in:st=0:d=0.005,afade=t=out:st=0.05:d=0.07:curve=exp,volume=0.95,pan=stereo|c0=c0|c1=c0",
    ],
    "click": [
        "-f", "lavfi", "-i", "anoisesrc=color=white:duration=0.055:sample_rate=48000",
        "-af", "bandpass=f=2600:width_type=q:w=1.8,afade=t=in:st=0:d=0.003,afade=t=out:st=0.012:d=0.043:curve=exp,volume=1.5,pan=stereo|c0=c0|c1=c0",
    ],
    "impact": [
        "-f", "lavfi", "-i", "aevalsrc='(sin(2*PI*(44+110*exp(-12*t))*t)+0.25*sin(2*PI*88*t))*exp(-4.2*t)':d=0.68:s=48000",
        "-f", "lavfi", "-i", "anoisesrc=color=brown:duration=0.45:sample_rate=48000",
        "-filter_complex", "[1:a]lowpass=f=420,afade=t=out:st=0.04:d=0.40:curve=exp,volume=0.55[n];[0:a][n]amix=inputs=2:duration=first,aecho=0.8:0.6:35:0.25,volume=1.35,pan=stereo|c0=c0|c1=c0[out]",
        "-map", "[out]",
    ],
    "ding": [
        "-f", "lavfi", "-i", "aevalsrc='(0.65*sin(2*PI*1046.5*t)*exp(-4.5*t)+0.25*sin(2*PI*1568*t)*exp(-6.5*t)+0.1*sin(2*PI*2093*t)*exp(-9*t))':d=0.58:s=48000",
        "-af", "lowpass=f=4500,afade=t=in:st=0:d=0.008,aecho=0.8:0.5:48:0.22,volume=0.95,pan=stereo|c0=0.95*c0|c1=1.0*c0",
    ],
    "riser": [
        "-f", "lavfi", "-i", "anoisesrc=color=pink:duration=1.25:sample_rate=48000",
        "-af", "bandpass=f=950:width_type=q:w=0.9,afade=t=in:st=0:d=1.05:curve=qsin,afade=t=out:st=1.12:d=0.13:curve=exp,volume=1.4,pan=stereo|c0=0.95*c0|c1=1.0*c0",
    ],
    "page": [
        "-f", "lavfi", "-i", "anoisesrc=color=pink:duration=0.19:sample_rate=48000",
        "-af", "highpass=f=900,lowpass=f=4800,afade=t=in:st=0:d=0.04,afade=t=out:st=0.08:d=0.11:curve=exp,volume=1.15,pan=stereo|c0=1.0*c0|c1=0.9*c0",
    ],
}


def resolve_sfx_file(sfx_name: str, sfx_lib: Dict[str, Path]) -> Optional[Path]:
    """Resolve SFX dando prioridade a arquivos gravados pelo usuário em assets/sfx/foley/."""
    for ext in (".wav", ".mp3", ".m4a", ".ogg"):
        custom_foley = FOLEY_CUSTOM_DIR / f"{sfx_name}{ext}"
        if custom_foley.exists():
            return custom_foley
    if sfx_name in sfx_lib and sfx_lib[sfx_name].exists():
        return sfx_lib[sfx_name]
    for ext in (".wav", ".mp3", ".m4a"):
        direct = SFX_DIR / f"{sfx_name}{ext}"
        if direct.exists():
            return direct
    return sfx_lib.get("pop")


def ensure_sfx_library(force_rebuild: bool = False) -> Dict[str, Path]:
    """Garante a biblioteca orgânica de SFX em assets/sfx/ (sem sobrescrever foley customizado)."""
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    FOLEY_CUSTOM_DIR.mkdir(parents=True, exist_ok=True)
    available: Dict[str, Path] = {}
    for name, recipe in ORGANIC_SFX_RECIPES.items():
        sfx_file = SFX_DIR / f"{name}.wav"
        if force_rebuild or not sfx_file.exists():
            cmd = [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                *recipe,
                "-ar", "48000",
                str(sfx_file),
            ]
            subprocess.run(cmd, check=True)
        available[name] = sfx_file
    return available


def measure_audio_qa(audio_path: Path) -> Dict[str, Any]:
    """Mede loudness integrado (LUFS) e true peak (dBTP) via filtro ebur128 do FFmpeg."""
    cmd = [
        "ffmpeg", "-hide_banner", "-nostats",
        "-i", str(audio_path),
        "-af", "ebur128=peak=true",
        "-f", "null", "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    stderr = res.stderr or ""
    lufs_match = re.findall(r"I:\s+(-?\d+(?:\.\d+)?)\s+LUFS", stderr)
    lra_match = re.findall(r"LRA:\s+(-?\d+(?:\.\d+)?)\s+LU", stderr)
    peak_match = re.findall(r"Peak:\s+(-?\d+(?:\.\d+)?)\s+dBFS", stderr)
    integrated_lufs = float(lufs_match[-1]) if lufs_match else None
    lra_lu = float(lra_match[-1]) if lra_match else None
    true_peak_db = float(peak_match[-1]) if peak_match else None
    clipping = bool(true_peak_db is not None and true_peak_db > -0.3)
    return {
        "file": str(audio_path),
        "integrated_lufs": integrated_lufs,
        "lra_lu": lra_lu,
        "true_peak_dbfs": true_peak_db,
        "clipping": clipping,
        "pass": (not clipping) and (integrated_lufs is None or -18.5 <= integrated_lufs <= -12.0),
    }


def process_audio(
    voice_path: Path,
    bgm_path: Optional[Path],
    output_path: Path,
    sfx_cues: Optional[List[Dict[str, Any]]] = None,
    preset: str = "editorial",
    bgm_volume: Optional[float] = None,
    duck_threshold: Optional[float] = None,
    target_lufs: Optional[float] = None,
    target_tp: Optional[float] = None,
    apply_voice_fx: bool = True,
    qa_out: Optional[Path] = None,
) -> Dict[str, Any]:
    """
    Executa a mixagem completa:
    Voz tratada + BGM (com sidechain ducking) + SFX foley + Normalização LUFS + QA de áudio.
    """
    if preset not in MIX_PRESETS:
        raise ValueError(f"Preset desconhecido: {preset}. Use: {', '.join(MIX_PRESETS.keys())}")
    if not voice_path.exists():
        raise FileNotFoundError(f"Arquivo de voz não encontrado: {voice_path}")

    cfg = MIX_PRESETS[preset]
    eff_bgm_vol = cfg["bgm_volume"] if bgm_volume is None else bgm_volume
    eff_duck_thr = cfg["duck_threshold"] if duck_threshold is None else duck_threshold
    eff_lufs = cfg["target_lufs"] if target_lufs is None else target_lufs
    eff_tp = cfg["target_tp"] if target_tp is None else target_tp
    sfx_scale = cfg["sfx_scale"]

    output_path.parent.mkdir(parents=True, exist_ok=True)
    sfx_lib = ensure_sfx_library()

    inputs = ["-i", str(voice_path)]
    filter_chains = []

    voice_fx = cfg["voice_filter"] if apply_voice_fx else "anull"
    if bgm_path and bgm_path.exists():
        filter_chains.append(f"[0:a]{voice_fx},asplit=2[voice_main][voice_sc]")
        mix_sources = ["[voice_main]"]
    else:
        filter_chains.append(f"[0:a]{voice_fx}[voice_main]")
        mix_sources = ["[voice_main]"]

    next_input_idx = 1

    # 1. BGM com Sidechain Ducking
    if bgm_path and bgm_path.exists():
        inputs.extend(["-i", str(bgm_path)])
        bgm_idx = next_input_idx
        next_input_idx += 1
        filter_chains.append(
            f"[{bgm_idx}:a]aloop=loop=-1:size=2e+09,volume={eff_bgm_vol}[music_base];"
            f"[music_base][voice_sc]sidechaincompress=threshold={eff_duck_thr}:ratio={cfg['duck_ratio']}:attack=90:release={cfg['duck_release_ms']}[music_ducked]"
        )
        mix_sources.append("[music_ducked]")

    # 2. SFX Cues (foley customizado ou biblioteca orgânica)
    used_sfx = 0
    if sfx_cues:
        for idx, cue in enumerate(sfx_cues):
            sfx_name = str(cue.get("sfx", "pop"))
            sfx_vol = round(float(cue.get("volume", 0.6)) * sfx_scale, 3)
            time_ms = max(0, int(cue.get("time_ms", 0)))
            sfx_file = resolve_sfx_file(sfx_name, sfx_lib)
            if sfx_file:
                inputs.extend(["-i", str(sfx_file)])
                sfx_input_idx = next_input_idx
                next_input_idx += 1
                tag = f"sfx_{idx}"
                filter_chains.append(
                    f"[{sfx_input_idx}:a]volume={sfx_vol},adelay={time_ms}|{time_ms}[{tag}]"
                )
                mix_sources.append(f"[{tag}]")
                used_sfx += 1

    # 3. Mixagem de todas as fontes (normalize=0 preserva níveis calibrados)
    num_inputs = len(mix_sources)
    all_sources = "".join(mix_sources)
    filter_chains.append(
        f"{all_sources}amix=inputs={num_inputs}:duration=first:dropout_transition=2:normalize=0[mixed]"
    )

    # 4. Masterização Broadcast
    filter_chains.append(
        f"[mixed]loudnorm=I={eff_lufs}:TP={eff_tp}:LRA=11[out]"
    )

    full_filter = ";".join(filter_chains)
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *inputs,
        "-filter_complex", full_filter,
        "-map", "[out]",
        "-c:a", "aac",
        "-b:a", "192k",
        str(output_path),
    ]

    print(f"Masterizando áudio (preset '{preset}', {used_sfx} SFX, meta {eff_lufs} LUFS)...")
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"Erro no FFmpeg:\n{res.stderr}", file=sys.stderr)
        raise RuntimeError("Falha ao processar áudio com FFmpeg")

    qa = measure_audio_qa(output_path)
    qa["preset"] = preset
    qa["sfx_count"] = used_sfx
    qa["has_bgm"] = bool(bgm_path and bgm_path.exists())
    if qa_out:
        qa_out.parent.mkdir(parents=True, exist_ok=True)
        qa_out.write_text(json.dumps(qa, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"Áudio masterizado: {output_path} | Loudness: {qa['integrated_lufs']} LUFS | "
        f"True Peak: {qa['true_peak_dbfs']} dBFS | Clipping: {'SIM' if qa['clipping'] else 'NÃO'}"
    )
    return qa


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--voice", type=Path, default=None, help="Caminho do arquivo de voz")
    parser.add_argument("--bgm", type=Path, default=None, help="Caminho da trilha sonora (BGM)")
    parser.add_argument("--output", type=Path, default=None, help="Arquivo final masterizado")
    parser.add_argument("--cues", type=Path, default=None, help="Arquivo JSON contendo cues de SFX")
    parser.add_argument("--preset", choices=list(MIX_PRESETS.keys()), default="editorial", help="Preset de mixagem")
    parser.add_argument("--bgm-volume", type=float, default=None, help="Sobrescrever volume base da BGM")
    parser.add_argument("--lufs", type=float, default=None, help="Sobrescrever meta LUFS")
    parser.add_argument("--no-voice-fx", action="store_true", help="Desativar EQ e compressão na voz")
    parser.add_argument("--qa-out", type=Path, default=None, help="Caminho opcional para salvar audio-qa.json")
    parser.add_argument("--rebuild-sfx", action="store_true", help="Regerar biblioteca orgânica de SFX em assets/sfx/")
    args = parser.parse_args()

    if args.rebuild_sfx:
        lib = ensure_sfx_library(force_rebuild=True)
        print(f"Biblioteca orgânica de SFX atualizada ({len(lib)} efeitos em {SFX_DIR}): {', '.join(sorted(lib.keys()))}")
        if not args.voice:
            return

    if not args.voice or not args.output:
        parser.error("--voice e --output são obrigatórios (ou use --rebuild-sfx sozinho).")

    cues_list = None
    if args.cues and args.cues.exists():
        with open(args.cues, "r", encoding="utf-8") as f:
            cues_list = json.load(f)

    process_audio(
        voice_path=args.voice,
        bgm_path=args.bgm,
        output_path=args.output,
        sfx_cues=cues_list,
        preset=args.preset,
        bgm_volume=args.bgm_volume,
        target_lufs=args.lufs,
        apply_voice_fx=not args.no_voice_fx,
        qa_out=args.qa_out,
    )


if __name__ == "__main__":
    main()
