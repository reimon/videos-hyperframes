#!/usr/bin/env python3
"""Segmentação de pessoa quadro a quadro, sem Apple Vision.

Usado por person_cutout.mjs fora do macOS. Lê os JPGs f_XXXXX.jpg de rgb_dir e
grava máscaras PNG em tons de cinza (f_XXXXX.png) em mask_dir.

Backends, na ordem de preferência:
  1. MediaPipe Selfie Segmentation  (pip install mediapipe opencv-python)
  2. rembg com o modelo u2net_human_seg (pip install "rembg[cpu]")

Saída em stdout: JSON {"total": n, "segmented": k, "method": "..."}.
"""
import argparse
import json
import os
import re
import sys

FRAME_RE = re.compile(r"^f_\d+\.jpg$", re.IGNORECASE)


def list_frames(rgb_dir):
    return sorted(f for f in os.listdir(rgb_dir) if FRAME_RE.match(f))


def mask_name(frame):
    return re.sub(r"\.jpg$", ".png", frame, flags=re.IGNORECASE)


def run_mediapipe(rgb_dir, mask_dir, frames, quality):
    import cv2
    import mediapipe as mp
    import numpy as np

    if not hasattr(mp, "solutions"):
        # Versões recentes do MediaPipe removeram a API legada de soluções.
        raise ImportError(f"mediapipe {getattr(mp, '__version__', '?')} sem mp.solutions", name="mediapipe.solutions")

    # model_selection 0 = geral (mais preciso), 1 = paisagem (mais rápido).
    model = 0 if quality <= 1 else 1
    count = 0
    with mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=model) as seg:
        for name in frames:
            img = cv2.imread(os.path.join(rgb_dir, name))
            if img is None:
                continue
            result = seg.process(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
            if result.segmentation_mask is None:
                continue
            mask = (np.clip(result.segmentation_mask, 0.0, 1.0) * 255).astype("uint8")
            if cv2.imwrite(os.path.join(mask_dir, mask_name(name)), mask):
                count += 1
    return count


def run_rembg(rgb_dir, mask_dir, frames, quality):
    from PIL import Image
    from rembg import new_session, remove

    session = new_session("u2net_human_seg")
    count = 0
    for name in frames:
        with Image.open(os.path.join(rgb_dir, name)) as img:
            mask = remove(img.convert("RGB"), session=session, only_mask=True)
        mask.convert("L").save(os.path.join(mask_dir, mask_name(name)))
        count += 1
    return count


BACKENDS = [("mediapipe-selfie", run_mediapipe), ("rembg-u2net-human", run_rembg)]


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("rgb_dir")
    parser.add_argument("mask_dir")
    parser.add_argument("--quality", type=int, default=1, help="0 preciso, 1 equilibrado, 2 rápido")
    args = parser.parse_args()

    frames = list_frames(args.rgb_dir)
    if not frames:
        print("Nenhum quadro extraído para segmentação.", file=sys.stderr)
        return 2
    os.makedirs(args.mask_dir, exist_ok=True)

    missing = []
    for method, fn in BACKENDS:
        try:
            segmented = fn(args.rgb_dir, args.mask_dir, frames, args.quality)
        except ImportError as exc:
            missing.append(f"{method}: {exc.name or exc}")
            continue
        print(json.dumps({"total": len(frames), "segmented": segmented, "method": method}))
        return 0

    print(
        "Nenhum backend de segmentação disponível. Instale um deles: "
        "pip install mediapipe opencv-python  ou  pip install \"rembg[cpu]\". "
        f"Ausentes: {'; '.join(missing)}",
        file=sys.stderr,
    )
    return 3


if __name__ == "__main__":
    sys.exit(main())
