import { Router } from 'express';

// Admin email invites through the Supabase invite API (/api/invites).
// Registered in Phase 0 so P3 (Astra) only fills in this file.
// Every handler must verify the caller from the bearer token (see routes/account.ts)
// and never trust user, role or membership ids sent by the client.
export const invitesRouter = Router();

invitesRouter.get('/', (_req, res) => {
    res.status(501).json({ error: 'Not implemented yet (P3)' });
});
