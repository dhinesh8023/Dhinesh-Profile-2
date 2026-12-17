import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  isValidSubmissionId,
  validateContactInput,
  type StoredContactMessage,
} from './src/utils/contactDelivery';
import {
  dispatchContactMessage,
  getConfiguredProviders,
} from './server/contactDispatcher';
import {
  claimOwnerPasscode,
  getAuthFilePath,
  getInboxAuthStatus,
  unlockWithPasscode,
  verifyInboxBearerToken,
} from './server/inboxAuth';
import {
  buildResumeResponseHeaders,
  readResumeAsset,
  RESUME_FILENAME,
} from './server/resumeAsset';

dotenv.config();

export const validateContactPayload = validateContactInput;

function readSubmissions(submissionsFile: string): StoredContactMessage[] {
  if (!fs.existsSync(submissionsFile)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(submissionsFile, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSubmissions(
  dataDir: string,
  submissionsFile: string,
  entries: StoredContactMessage[],
) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(submissionsFile, JSON.stringify(entries.slice(-200), null, 2));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const dataDir = path.resolve(process.cwd(), '.data');
  const submissionsFile = path.join(dataDir, 'contact-submissions.json');
  const authFile = getAuthFilePath(dataDir);

  app.post('/api/contact', async (req, res) => {
    const check = validateContactInput(req.body);
    if (!check.valid || !check.data) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    const receivedAt = new Date().toISOString();
    const id = `msg_${Date.now()}`;
    const result = await dispatchContactMessage(check.data, id, receivedAt);

    const entry: StoredContactMessage = {
      id,
      ...check.data,
      createdAt: receivedAt,
      delivery: result.delivery,
    };

    try {
      const existing = readSubmissions(submissionsFile);
      existing.push(entry);
      writeSubmissions(dataDir, submissionsFile, existing);
    } catch (err) {
      console.error('Failed to store contact message:', err);
    }

    res.status(200).json(result);
  });

  app.get('/api/contact/inbox/status', (_req, res) => {
    const authStatus = getInboxAuthStatus(authFile);
    const providers = getConfiguredProviders();
    res.json({
      ok: true,
      claimed: authStatus.claimed,
      envConfigured: authStatus.envConfigured,
      ...providers,
    });
  });

  app.post('/api/contact/inbox/claim', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const claimed = claimOwnerPasscode(authFile, passcode);
    if (claimed.ok === false) {
      res.status(claimed.status).json({ ok: false, error: claimed.error });
      return;
    }
    res.status(201).json({ ok: true, token: claimed.token });
  });

  app.post('/api/contact/inbox/unlock', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const unlocked = unlockWithPasscode(authFile, passcode);
    if (unlocked.ok === false) {
      res.status(unlocked.status).json({ ok: false, error: unlocked.error });
      return;
    }
    res.status(200).json({ ok: true, token: unlocked.token });
  });

  const requireInboxAuth: express.RequestHandler = (req, res, next) => {
    if (!verifyInboxBearerToken(req.headers.authorization)) {
      res.status(401).json({ ok: false, error: 'Unauthorized. Unlock Owner Inbox first.' });
      return;
    }
    next();
  };

  app.get('/api/contact/inbox', requireInboxAuth, (_req, res) => {
    const messages = readSubmissions(submissionsFile).slice().reverse();
    res.json({ ok: true, messages, ...getConfiguredProviders() });
  });

  app.post('/api/contact/inbox/:id/retry', requireInboxAuth, async (req, res) => {
    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      res.status(400).json({ ok: false, error: 'Invalid message ID.' });
      return;
    }
    const existing = readSubmissions(submissionsFile);
    const idx = existing.findIndex((item) => item.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Message not found.' });
      return;
    }

    const msg = existing[idx];
    const retried = await dispatchContactMessage(
      {
        name: msg.name,
        email: msg.email,
        phone: msg.phone,
        subject: msg.subject,
        message: msg.message,
        channel: msg.channel,
      },
      msg.id,
      msg.createdAt,
    );
    existing[idx] = { ...msg, delivery: retried.delivery };
    try {
      writeSubmissions(dataDir, submissionsFile, existing);
    } catch (err) {
      console.error('Failed to update retried contact message:', err);
    }
    res.json({ ok: true, entry: existing[idx], message: retried.message });
  });

  app.delete('/api/contact/inbox/:id', requireInboxAuth, (req, res) => {
    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      res.status(400).json({ ok: false, error: 'Invalid message ID.' });
      return;
    }
    const existing = readSubmissions(submissionsFile);
    const next = existing.filter((item) => item.id !== id);
    if (next.length === existing.length) {
      res.status(404).json({ ok: false, error: 'Message not found.' });
      return;
    }
    try {
      writeSubmissions(dataDir, submissionsFile, next);
    } catch (err) {
      console.error('Failed to delete contact message:', err);
      res.status(500).json({ ok: false, error: 'Failed to delete message.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/resume', (req, res) => {
    const asset = readResumeAsset();
    if (asset.ok === false) {
      res.status(404).json({ ok: false, error: asset.error });
      return;
    }
    const inlineView = req.query.view === '1' || req.query.view === 'true';
    const headers = buildResumeResponseHeaders(inlineView, asset.buffer.byteLength);
    res.set(headers);
    res.status(200).send(asset.buffer);
  });

  app.get(`/assets/${RESUME_FILENAME}`, (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.query.download === '1' || req.query.download === 'true') {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${RESUME_FILENAME}"; filename*=UTF-8''${encodeURIComponent(RESUME_FILENAME)}`,
      );
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer();
