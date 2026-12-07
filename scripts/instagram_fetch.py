#!/usr/bin/env python3
"""Busca Reels de perfis do Instagram para a aba Canais do estúdio.

Usa o Instaloader com a sessão já logada no Chrome do usuário (cookies lidos localmente pelo
browser_cookie3). Nunca pede nem grava senha. A sessão fica em library/canais/.sessao (fora do Git).

Comandos:
  login                               importa a sessão do Chrome e informa o usuário logado
  listar <handle> --thumbs <dir> [--max 12]
  baixar <shortcode> --dir <dir>      grava <shortcode>.mp4 e <shortcode>.info.json (formato yt-dlp)

Saída: linhas de progresso e, no fim, uma linha IG_RESULT=<json>.
Códigos de saída: 0 ok, 2 Instagram pediu pausa, 3 login necessário, 4 perfil ou post não encontrado, 1 outro erro.
"""
import argparse
import json
import re
import sys
from datetime import timezone
from pathlib import Path

HANDLE_RE = re.compile(r"^[A-Za-z0-9._]{1,30}$")
CODE_RE = re.compile(r"^[A-Za-z0-9_-]{5,20}$")
ROOT = Path(__file__).resolve().parent.parent
SESSION_DIR = ROOT / "library" / "canais" / ".sessao"


def result(data, code=0):
    print("IG_RESULT=" + json.dumps(data, ensure_ascii=False), flush=True)
    sys.exit(code)


def fail(codigo, mensagem):
    exit_code = {"pausa": 2, "login": 3, "nao-encontrado": 4}.get(codigo, 1)
    result({"ok": False, "codigo": codigo, "erro": mensagem}, exit_code)


def classify(err):
    import instaloader.exceptions as ex
    text = str(err)
    if isinstance(err, getattr(ex, "TooManyRequestsException", ())) or re.search(r"\b429\b|Please wait a few minutes|checkpoint|challenge", text, re.I):
        return "pausa", "O Instagram pediu uma pausa. Tente de novo mais tarde."
    if isinstance(err, (ex.LoginRequiredException, ex.LoginException)) or re.search(r"\b401\b|login", text, re.I):
        return "login", "Entre no Instagram pelo Chrome e tente de novo."
    if isinstance(err, (ex.ProfileNotExistsException, ex.QueryReturnedNotFoundException)):
        return "nao-encontrado", "Perfil ou post não encontrado (ou privado)."
    return "erro", text[:300]


def make_loader():
    import instaloader
    return instaloader.Instaloader(
        quiet=True,
        download_pictures=False,
        download_videos=True,
        download_video_thumbnails=False,
        download_geotags=False,
        download_comments=False,
        save_metadata=False,
        compress_json=False,
        max_connection_attempts=1,
    )


def load_session(L, refresh=False):
    """Usa a sessão salva; se não houver (ou refresh), importa os cookies do Chrome."""
    SESSION_DIR.mkdir(parents=True, exist_ok=True)
    user_file = SESSION_DIR / "usuario.txt"
    if not refresh and user_file.exists():
        user = user_file.read_text().strip()
        sess = SESSION_DIR / f"session-{user}"
        if user and sess.exists():
            L.load_session_from_file(user, str(sess))
            return user
    try:
        import browser_cookie3
    except ImportError:
        fail("login", "Falta o browser_cookie3. Rode npm run setup:canais.")
    try:
        jar = browser_cookie3.chrome(domain_name="instagram.com")
    except Exception as err:  # noqa: BLE001
        fail("login", f"Não consegui ler a sessão do Chrome ({type(err).__name__}). Feche o Chrome e tente de novo.")
    L.context._session.cookies.update(jar)
    user = L.test_login()
    if not user:
        fail("login", "Entre no Instagram pelo Chrome e tente de novo.")
    L.context.username = user
    sess = SESSION_DIR / f"session-{user}"
    L.save_session_to_file(str(sess))
    sess.chmod(0o600)
    user_file.write_text(user)
    return user


def post_dict(p):
    return {
        "shortcode": p.shortcode,
        "url": f"https://www.instagram.com/reel/{p.shortcode}/",
        "data": p.date_utc.replace(tzinfo=timezone.utc).isoformat(),
        "legenda": (p.caption or "")[:2200],
        "views": getattr(p, "video_view_count", None) if p.is_video else None,
        "plays": getattr(p, "video_play_count", None) if p.is_video else None,
        "likes": p.likes,
        "comentarios": p.comments,
        "duracao": getattr(p, "video_duration", None),
        "isVideo": bool(p.is_video),
    }


def download_to(L, url, dest: Path):
    resp = L.context.get_raw(url)
    with open(dest, "wb") as fh:
        for chunk in resp.iter_content(1 << 16):
            fh.write(chunk)


def cmd_listar(args):
    import instaloader
    if not HANDLE_RE.match(args.handle):
        fail("erro", "Handle inválido.")
    L = make_loader()
    try:
        load_session(L)
        prof = instaloader.Profile.from_username(L.context, args.handle)
        print(f"Lendo @{args.handle}...", flush=True)
        posts = []
        thumbs = Path(args.thumbs)
        thumbs.mkdir(parents=True, exist_ok=True)
        seen = 0
        for p in prof.get_posts():
            seen += 1
            if seen > args.max * 3:
                break
            if not p.is_video:
                continue
            d = post_dict(p)
            t = thumbs / f"{p.shortcode}.jpg"
            if not t.exists():
                try:
                    download_to(L, p.url, t)
                except Exception:  # noqa: BLE001
                    pass
            posts.append(d)
            if len(posts) >= args.max:
                break
        result({
            "ok": True,
            "perfil": {
                "handle": prof.username,
                "nome": prof.full_name,
                "seguidores": prof.followers,
                "bio": (prof.biography or "")[:500],
                "posts": prof.mediacount,
            },
            "posts": posts,
        })
    except SystemExit:
        raise
    except Exception as err:  # noqa: BLE001
        fail(*classify(err))


def cmd_baixar(args):
    import instaloader
    if not CODE_RE.match(args.shortcode):
        fail("erro", "Código de post inválido.")
    L = make_loader()
    try:
        load_session(L)
        p = instaloader.Post.from_shortcode(L.context, args.shortcode)
        if not p.is_video:
            fail("nao-encontrado", "Este post não é um vídeo.")
        out = Path(args.dir)
        out.mkdir(parents=True, exist_ok=True)
        mp4 = out / f"{p.shortcode}.mp4"
        print("Baixando o vídeo (50%)...", flush=True)
        download_to(L, p.video_url, mp4)
        caption = p.caption or ""
        info = {
            "extractor_key": "Instagram",
            "id": p.shortcode,
            "webpage_url": f"https://www.instagram.com/reel/{p.shortcode}/",
            "title": (caption.strip().splitlines() or [f"Reel de @{p.owner_username}"])[0][:120],
            "uploader": p.owner_profile.full_name if p.owner_profile else p.owner_username,
            "channel": p.owner_username,
            "description": caption,
            "upload_date": p.date_utc.strftime("%Y%m%d"),
            "like_count": p.likes,
            "comment_count": p.comments,
            "view_count": p.video_view_count,
            "duration": p.video_duration,
        }
        (out / f"{p.shortcode}.info.json").write_text(json.dumps(info, ensure_ascii=False, indent=2))
        result({"ok": True, "video": str(mp4), "info": str(out / f"{p.shortcode}.info.json")})
    except SystemExit:
        raise
    except Exception as err:  # noqa: BLE001
        fail(*classify(err))


def cmd_login(_args):
    L = make_loader()
    try:
        user = load_session(L, refresh=True)
        result({"ok": True, "usuario": user})
    except SystemExit:
        raise
    except Exception as err:  # noqa: BLE001
        fail(*classify(err))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("login")
    pl = sub.add_parser("listar")
    pl.add_argument("handle")
    pl.add_argument("--thumbs", required=True)
    pl.add_argument("--max", type=int, default=12)
    pb = sub.add_parser("baixar")
    pb.add_argument("shortcode")
    pb.add_argument("--dir", required=True)
    args = ap.parse_args()
    try:
        import instaloader  # noqa: F401
    except ImportError:
        fail("instalar", "Instaloader não instalado. Rode npm run setup:canais.")
    {"login": cmd_login, "listar": cmd_listar, "baixar": cmd_baixar}[args.cmd](args)


if __name__ == "__main__":
    main()
