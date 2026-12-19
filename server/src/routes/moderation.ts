import { Router } from 'express';

// Reports, warnings and removals that need the server (/api/moderation).
// Registered in Phase 0 so P8 (Astra) only fills in this file.
// Every handler must verify the caller from the bearer token (see routes/account.ts)
// and never trust user, role or membership ids sent by the client.
export const moderationRouter = Router();

moderationRouter.get('/', (_req, res) => {
    res.status(501).json({ error: 'Not implemented yet (P8)' });
});
