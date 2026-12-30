import { Router } from 'express';
import { env } from '../../config/env';
import { speechSchema, validationError, voiceSchema } from '../schemas/request-schemas';

function decodeDataUrl(value: string) { return Buffer.from(value.includes(',') ? value.split(',')[1] : value, 'base64'); }

export function createVoiceRouter() {
  const router = Router();
  router.post('/projects/:id/voice', async (req, res, next) => {
    try {
      if (!env.groqKey) return res.status(503).json({ error: 'Voice transcription requires GROQ_API_KEY.' });
      const parsed = voiceSchema.safeParse(req.body);
      if (!parsed.success) return res.status(422).json(validationError(parsed));
      const audio = decodeDataUrl(parsed.data.audioBase64);
      const form = new FormData();
      form.append('file', new Blob([audio], { type: parsed.data.mimeType }), 'recording.webm');
      form.append('model', env.groqTranscriptionModel);
      const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${env.groqKey}` }, body: form });
      if (!response.ok) return res.status(502).json({ error: 'Voice transcription failed' });
      res.json(await response.json());
    } catch (error) { next(error); }
  });
  router.post('/voice/speak', async (req, res, next) => {
    try {
      if (!env.groqKey) return res.status(503).json({ error: 'Voice synthesis requires GROQ_API_KEY.' });
      const parsed = speechSchema.safeParse(req.body);
      if (!parsed.success) return res.status(422).json(validationError(parsed));
      const response = await fetch('https://api.groq.com/openai/v1/audio/speech', { method: 'POST', headers: { authorization: `Bearer ${env.groqKey}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: env.groqTtsModel, voice: 'hannah', input: parsed.data.text, response_format: 'wav' }) });
      if (!response.ok) return res.status(502).json({ error: 'Voice synthesis failed' });
      res.setHeader('content-type', response.headers.get('content-type') || 'audio/wav');
      res.send(Buffer.from(await response.arrayBuffer()));
    } catch (error) { next(error); }
  });
  return router;
}
