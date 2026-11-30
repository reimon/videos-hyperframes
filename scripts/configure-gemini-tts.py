#!/usr/bin/env python3
"""Configura a chave localmente; a entrada não aparece no terminal."""
from pathlib import Path
import getpass
import os

key=getpass.getpass('Cole sua chave da API Gemini (entrada oculta): ').strip()
if not key or '\n' in key or '\r' in key:
    raise SystemExit('Chave vazia ou inválida. Nada foi salvo.')
directory=Path.home()/'.config/videos-hyperframes'
directory.mkdir(parents=True,exist_ok=True,mode=0o700)
os.chmod(directory,0o700)
path=directory/'gemini-tts.env'
fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
with os.fdopen(fd,'w') as file:
    file.write('GEMINI_API_KEY='+key+'\n')
os.chmod(path,0o600)
print('Chave salva com permissão 600 em',path)
