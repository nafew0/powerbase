import { Router } from 'express';

// QR join sources and their counts (/api/qr).
// Registered in Phase 0 so P3 (Astra) only fills in this file.
// Every handler must verify the caller from the bearer token (see routes/account.ts)
// and never trust user, role or membership ids sent by the client.
export const qrRouter = Router();

qrRouter.get('/', (_req, res) => {
    res.status(501).json({ error: 'Not implemented yet (P3)' });
});
