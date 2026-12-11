#!/usr/bin/env python3
"""Gera o fundo limpo (clean plate) removendo a pessoa mascarada via LaMa (ou fallback)."""
import argparse
import os
import sys


def parse_args():
    p = argparse.ArgumentParser(description='Reconstrói o fundo limpo atrás da pessoa recortada.')
    p.add_argument('--image', required=True, help='Frame RGB de referência (.jpg/.png)')
    p.add_argument('--mask', required=True, help='Máscara da pessoa em escala de cinza (.png)')
    p.add_argument('--output', required=True, help='Caminho de saída do clean plate (.png)')
    p.add_argument('--dilate', type=int, default=22, help='Dilatação da máscara em pixels (padrão: 22)')
    return p.parse_args()


def main():
    args = parse_args()
    from PIL import Image, ImageFilter
    import numpy as np

    img = Image.open(args.image).convert('RGB')
    mask = Image.open(args.mask).convert('L')
    if mask.size != img.size:
        mask = mask.resize(img.size, Image.Resampling.BILINEAR)

    # Binariza e dilata para cobrir halos de cabelo e contorno da pessoa
    mask_arr = (np.array(mask) > 96).astype(np.uint8) * 255
    mask_bin = Image.fromarray(mask_arr, mode='L')
    if args.dilate > 0:
        k = args.dilate * 2 + 1
        mask_bin = mask_bin.filter(ImageFilter.MaxFilter(k))

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)

    try:
        from simple_lama_inpainting import SimpleLama
        lama = SimpleLama()
        result = lama(img, mask_bin)
        result.save(args.output, format='PNG')
        print(f'clean-plate:lama:{args.output}')
        return 0
    except ImportError:
        pass

    try:
        import cv2
        bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
        m = np.array(mask_bin)
        inpainted = cv2.inpaint(bgr, m, 9, cv2.INPAINT_TELEA)
        rgb = cv2.cvtColor(inpainted, cv2.COLOR_BGR2RGB)
        Image.fromarray(rgb).save(args.output, format='PNG')
        print(f'clean-plate:cv2:{args.output}')
        return 0
    except ImportError:
        sys.stderr.write('simple-lama-inpainting e cv2 não instalados.\n')
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
