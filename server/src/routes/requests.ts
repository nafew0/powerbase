import { Router } from 'express';

// Service request jobs that need the server, such as follow-up emails (/api/requests).
// Registered in Phase 0 so P7 (Astra) only fills in this file.
// Every handler must verify the caller from the bearer token (see routes/account.ts)
// and never trust user, role or membership ids sent by the client.
export const requestsRouter = Router();

requestsRouter.get('/', (_req, res) => {
    res.status(501).json({ error: 'Not implemented yet (P7)' });
});
