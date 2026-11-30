#!/usr/bin/env python3
"""Ordena uma amostra conferida; não coleta nem comprova viralização global."""
import argparse
from datetime import datetime
import json
import math
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit, parse_qs


def date(value):
    d = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if d.tzinfo is None:
        raise ValueError('Datas precisam de fuso.')
    return d


def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and value >= 0


def canonical(url):
    u = urlsplit(url)
    host = (u.hostname or '').lower().removeprefix('www.')
    if u.scheme != 'https' or not host:
        raise ValueError('Referência precisa de URL HTTPS.')
    if host in ('youtube.com', 'm.youtube.com'):
        vid = parse_qs(u.query).get('v', [None])[0]
        if not vid and u.path.startswith('/shorts/'):
            vid = u.path.split('/')[2]
        if vid:
            return 'https://www.youtube.com/watch?v=' + vid
    if host == 'youtu.be':
        return 'https://www.youtube.com/watch?v=' + u.path.strip('/').split('/')[0]
    return urlunsplit(('https', host, u.path.rstrip('/'), '', ''))


def rank(rows):
    by_url = {}
    for original in rows:
        row = dict(original)
        row['url'] = canonical(row['url'])
        observed = date(row['observed_at'])
        published = date(row['published_at'])
        if published > observed:
            raise ValueError('Publicação não pode ser posterior à observação.')
        for key in ('relevance', 'utility'):
            if not number(row.get(key)) or row[key] > 5:
                raise ValueError(f'{key} deve estar entre 0 e 5.')
        valid = number(row.get('views')) and bool(row.get('metric_source_url'))
        views = row['views'] if valid else None
        row['views'] = views
        age = max((observed - published).total_seconds() / 86400, 1)
        row['views_per_day_proxy'] = views / age if views is not None else None
        row['observed_growth_per_day'] = None
        previous = row.get('previous_observation')
        if valid and previous and number(previous.get('views')):
            delta = (observed - date(previous['at'])).total_seconds() / 86400
            if delta > 0 and views >= previous['views']:
                row['observed_growth_per_day'] = (views - previous['views']) / delta
        row['evidence_class'] = ('crescimento-observado' if row['observed_growth_per_day'] is not None else ('tracao-estimada' if age <= 30 else 'alcance-acumulado') if valid else 'metrica-indisponivel')
        current = by_url.get(row['url'])
        if current is None or observed > date(current['observed_at']):
            by_url[row['url']] = row
    result = list(by_url.values())
    for row in result:
        peers = [r for r in result if (r['pillar'], r['platform'], r['evidence_class']) == (row['pillar'], row['platform'], row['evidence_class'])]
        field = 'observed_growth_per_day' if row['observed_growth_per_day'] is not None else 'views_per_day_proxy'
        measured = [r[field] for r in peers if r[field] is not None]
        value = row[field]
        percentile = sum(n < value for n in measured) / max(1, len(measured) - 1) if value is not None and len(measured) > 1 else 0
        row['sample_traction_percentile'] = round(percentile, 4) if value is not None else None
        row['editorial_score'] = round(row['relevance'] * 10 + row['utility'] * 6 + percentile * 20, 2)
        row['comparison_scope'] = 'amostra-do-mesmo-pilar-plataforma-e-tipo-de-evidencia'
    return sorted(result, key=lambda r: (r['pillar'], r['platform'], -r['editorial_score'], r['id']))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('input'); p.add_argument('--output', required=True)
    a = p.parse_args()
    rows = rank(json.loads(Path(a.input).read_text()))
    Path(a.output).write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'candidates': len(rows), 'output': a.output, 'global_virality_verified': False}))
