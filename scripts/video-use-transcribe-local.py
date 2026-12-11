"""Transcrição local para a skill video-use, sem chave da ElevenLabs.

Usa faster-whisper (no computador, grátis) e grava a resposta no mesmo formato
do ElevenLabs Scribe em <edit_dir>/transcripts/<nome>.json, que é onde os helpers
do video-use (pack_transcripts.py, render.py, timeline_view.py) procuram. Como o
video-use nunca retranscreve um arquivo que já tem transcrição, basta rodar este
script antes e seguir o fluxo normal da skill.

Diferenças em relação ao Scribe: não separa falantes (tudo vira speaker_0) e não
marca eventos sonoros como (risos). Vícios de fala podem sair normalizados.

Uso (com o Python do ambiente criado por `npm run video-use:setup-local`):
    python scripts/video-use-transcribe-local.py <video ou pasta> [--edit-dir DIR]
        [--language pt] [--model small] [--audio-track 0]
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

VIDEO_EXTS = {".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi", ".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}


def transcript_path(edit_dir: Path, video: Path, audio_track: int) -> Path:
    # Mesmo nome que helpers/transcribe.py usa, para o cache do video-use reconhecer.
    suffix = "" if audio_track == 0 else f".track{audio_track}"
    return edit_dir / "transcripts" / f"{video.stem}{suffix}.json"


def extract_audio(video: Path, out: Path, audio_track: int) -> None:
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(video),
           "-map", f"0:a:{audio_track}", "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(out)]
    subprocess.run(cmd, check=True)


def to_scribe(segments, info) -> dict:
    words: list[dict] = []
    prev_end: float | None = None
    for seg in segments:
        for w in seg.words or []:
            text = (w.word or "").strip()
            if not text:
                continue
            start, end = round(float(w.start), 3), round(float(w.end), 3)
            if prev_end is not None:
                # Entrada "spacing" carrega o intervalo entre palavras, como no Scribe.
                words.append({"text": " ", "start": prev_end, "end": max(prev_end, start),
                              "type": "spacing", "speaker_id": "speaker_0"})
            words.append({"text": text, "start": start, "end": end, "type": "word",
                          "speaker_id": "speaker_0", "logprob": round(float(w.probability), 4)})
            prev_end = end
    text = " ".join(w["text"] for w in words if w["type"] == "word")
    return {
        "language_code": info.language,
        "language_probability": round(float(info.language_probability), 4),
        "text": text,
        "words": words,
        "transcriber": "faster-whisper (local)",
    }


def main() -> None:
    ap = argparse.ArgumentParser(description="Transcrição local para o video-use (sem ElevenLabs)")
    ap.add_argument("input", type=Path, help="Arquivo de vídeo/áudio ou pasta com vários")
    ap.add_argument("--edit-dir", type=Path, default=None, help="Padrão: <pasta do vídeo>/edit")
    ap.add_argument("--language", default="pt", help="Código do idioma (padrão: pt)")
    ap.add_argument("--model", default="small", help="tiny, base, small, medium, large-v3 ou turbo (padrão: small)")
    ap.add_argument("--audio-track", type=int, default=0, help="Faixa de áudio, a partir de 0")
    args = ap.parse_args()

    src = args.input.resolve()
    if src.is_dir():
        videos = sorted(p for p in src.iterdir() if p.is_file() and p.suffix.lower() in VIDEO_EXTS)
        base = src
    elif src.is_file():
        videos, base = [src], src.parent
    else:
        sys.exit(f"não encontrado: {src}")
    if not videos:
        sys.exit("nenhum vídeo ou áudio encontrado")

    edit_dir = (args.edit_dir or (base / "edit")).resolve()
    (edit_dir / "transcripts").mkdir(parents=True, exist_ok=True)
    pending = [v for v in videos if not transcript_path(edit_dir, v, args.audio_track).exists()]
    for v in videos:
        if v not in pending:
            print(f"cached: {transcript_path(edit_dir, v, args.audio_track).name}")
    if not pending:
        return

    import numpy as np
    from faster_whisper import WhisperModel  # import tardio: só carrega se houver trabalho
    from faster_whisper.vad import VadOptions, get_speech_timestamps

    SR = 16000

    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    for video in pending:
        out = transcript_path(edit_dir, video, args.audio_track)
        t0 = time.time()
        print(f"  transcrevendo {video.name} (modelo {args.model}, local)", flush=True)
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "audio.wav"
            extract_audio(video, wav, args.audio_track)
            # Áudio já decodificado: evita o PyAV, cuja versão nova quebra o decode do faster-whisper.
            with wave.open(str(wav), "rb") as wf:
                pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16)
            audio = pcm.astype(np.float32) / 32768.0
            # Cada trecho de fala entre pausas é transcrito sozinho. Numa passada única o Whisper
            # descarta frases repetidas idênticas, e repetir a frase é justamente o que uma
            # regravação faz; o video-use precisa ver todas as tomadas para escolher a melhor.
            chunks = get_speech_timestamps(audio, VadOptions(min_silence_duration_ms=400, speech_pad_ms=150,
                                                              max_speech_duration_s=25))
            segments, info = [], None
            for ch in chunks:
                offset = ch["start"] / SR
                segs, ch_info = model.transcribe(audio[ch["start"]:ch["end"]], language=args.language or None,
                                                 word_timestamps=True, vad_filter=False,
                                                 condition_on_previous_text=False)
                info = info or ch_info
                for seg in segs:
                    for w in seg.words or []:
                        w.start += offset
                        w.end += offset
                    segments.append(seg)
            if info is None:
                print(f"  aviso: nenhuma fala detectada em {video.name}")
                _, info = model.transcribe(audio[:SR], language=args.language or None)
            payload = to_scribe(segments, info)
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=2))
        n = sum(1 for w in payload["words"] if w["type"] == "word")
        print(f"  salvo: {out} ({n} palavras, {time.time() - t0:.1f}s)")


if __name__ == "__main__":
    main()
