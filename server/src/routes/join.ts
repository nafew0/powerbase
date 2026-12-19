import { Router } from 'express';

// Applications to join and their approval (/api/join).
// Registered in Phase 0 so P3 (Astra) only fills in this file.
// Every handler must verify the caller from the bearer token (see routes/account.ts)
// and never trust user, role or membership ids sent by the client.
export const joinRouter = Router();

joinRouter.get('/', (_req, res) => {
    res.status(501).json({ error: 'Not implemented yet (P3)' });
});
