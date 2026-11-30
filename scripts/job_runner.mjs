// Gerenciador de tarefas com streaming em tempo real (SSE) e detecção do servidor Preview/Studio.
import net from 'node:net';
import { spawn } from 'node:child_process';

const jobs = new Map();

function parseProgressHint(line, currentPct) {
  const pctMatch = line.match(/(\d{1,3}(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    const val = Math.max(0, Math.min(100, Math.round(Number(pctMatch[1]))));
    return val;
  }
  const frameMatch = line.match(/frame\s+(\d+)\s*\/\s*(\d+)/i);
  if (frameMatch) {
    const cur = Number(frameMatch[1]), tot = Number(frameMatch[2]);
    if (tot > 0) return Math.min(99, Math.round((cur / tot) * 100));
  }
  return currentPct;
}

export function createJob({ label, command, args, cwd, onFinish }) {
  const id = `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const job = {
    id,
    label,
    status: 'running',
    progress: 5,
    exitCode: null,
    logs: [],
    listeners: new Set(),
    startedAt: Date.now(),
  };
  jobs.set(id, job);

  const emit = (event, data) => {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of job.listeners) {
      try {
        res.write(payload);
      } catch {
        job.listeners.delete(res);
      }
    }
  };

  const pushLog = (text, stream = 'stdout') => {
    const chunk = String(text);
    job.logs.push({ stream, text: chunk });
    if (job.logs.length > 400) job.logs.shift();
    const nextPct = parseProgressHint(chunk, job.progress);
    if (nextPct !== job.progress) {
      job.progress = nextPct;
      emit('progress', { progress: job.progress });
    }
    emit('log', { stream, text: chunk, progress: job.progress });
  };

  const child = spawn(command, args, { cwd, env: process.env });
  child.stdout.on('data', (d) => pushLog(d.toString(), 'stdout'));
  child.stderr.on('data', (d) => pushLog(d.toString(), 'stderr'));

  child.on('error', (err) => {
    job.status = 'error';
    job.exitCode = 1;
    pushLog(err.message, 'stderr');
    emit('done', { ok: false, exitCode: 1, progress: job.progress });
    if (onFinish) onFinish(false, job);
  });

  child.on('close', (code) => {
    const ok = code === 0;
    job.status = ok ? 'done' : 'error';
    job.exitCode = code ?? 1;
    job.progress = ok ? 100 : job.progress;
    emit('done', { ok, exitCode: job.exitCode, progress: job.progress });
    if (onFinish) onFinish(ok, job);
    const cleanupTimer = setTimeout(() => jobs.delete(id), 10 * 60 * 1000);
    cleanupTimer.unref();
  });

  return job;
}

export function getJob(id) {
  return jobs.get(id) || null;
}

export function attachSseClient(job, req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  for (const entry of job.logs) {
    res.write(`event: log\ndata: ${JSON.stringify({ ...entry, progress: job.progress })}\n\n`);
  }
  if (job.status !== 'running') {
    res.write(`event: done\ndata: ${JSON.stringify({ ok: job.status === 'done', exitCode: job.exitCode, progress: job.progress })}\n\n`);
    res.end();
    return;
  }
  job.listeners.add(res);
  req.on('close', () => {
    job.listeners.delete(res);
  });
}

export function probeLocalPort(port = 4567, host = '127.0.0.1', timeoutMs = 600) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (up) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(up);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    try {
      socket.connect(port, host);
    } catch {
      finish(false);
    }
  });
}
