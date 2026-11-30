#!/usr/bin/env python3
"""Segmenta palavras do Whisper em grupos semânticos ideais para HyperFrames e Remotion."""
import argparse
import json
import re
from pathlib import Path
from typing import List, Dict, Any

def segment_words(words: List[Dict[str, Any]], max_words: int = 5, max_chars: int = 42, pause_threshold: float = 0.35) -> List[Dict[str, Any]]:
    """
    Agrupa palavras em blocos de legenda sem quebrar expressões estranhamente:
    1. Pausas maiores que pause_threshold forçam nova legenda.
    2. Pontuação (. , ? ! : ;) encoraja quebra semântica.
    3. Respeita limites estritos de palavras (max_words) e caracteres (max_chars).
    """
    segments = []
    current_words = []
    
    def flush():
        nonlocal current_words
        if not current_words:
            return
        seg_text = " ".join(w["word"].strip() for w in current_words)
        start = current_words[0]["start"]
        end = current_words[-1]["end"]
        segments.append({
            "start": round(start, 3),
            "end": round(end, 3),
            "duration": round(end - start, 3),
            "text": seg_text,
            "words": [
                {
                    "word": w["word"].strip(),
                    "start": round(w["start"], 3),
                    "end": round(w["end"], 3)
                }
                for w in current_words
            ]
        })
        current_words = []

    for i, w in enumerate(words):
        word_text = w.get("word", "").strip()
        if not word_text:
            continue
            
        if current_words:
            prev_w = current_words[-1]
            prev_text = prev_w.get("word", "").strip()
            pause = w.get("start", 0) - prev_w.get("end", 0)
            
            # Condição 1: Pausa perceptível de respiração
            if pause >= pause_threshold:
                flush()
            # Condição 2: Pontuação forte no final da palavra anterior
            elif prev_text and prev_text[-1] in ".?!;":
                flush()
            # Condição 3: Limite de palavras atingido
            elif len(current_words) >= max_words:
                flush()
            # Condição 4: Limite de caracteres atingido
            elif len(" ".join(x["word"].strip() for x in current_words) + " " + word_text) > max_chars:
                flush()
                
        current_words.append(w)
        
    flush()
    return segments

def process_whisper_json(whisper_json_path: Path, output_json_path: Path):
    data = json.loads(whisper_json_path.read_text())
    
    # Extrai lista plana de palavras com timestamps
    all_words = []
    if "segments" in data:
        for seg in data["segments"]:
            if "words" in seg:
                all_words.extend(seg["words"])
            else:
                # Fallback se não houver word_timestamps
                all_words.append({"word": seg.get("text", ""), "start": seg.get("start", 0), "end": seg.get("end", 0)})
    elif "words" in data:
        all_words = data["words"]
        
    semantic_segments = segment_words(all_words)
    output_json_path.write_text(json.dumps(semantic_segments, ensure_ascii=False, indent=2))
    print(f"Legendas semânticas geradas: {len(semantic_segments)} grupos -> {output_json_path}")
    return semantic_segments

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Arquivo JSON de saída do Whisper")
    parser.add_argument("--output", type=Path, help="Arquivo JSON de legendas formatadas")
    args = parser.parse_args()
    
    out = args.output or args.input.with_name("legendas-semanticas.json")
    process_whisper_json(args.input, out)
