/** Deletes the account the token belongs to, through the server (server/src/routes/account.ts). */
export async function deleteAccount(token: string) {
    const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/auth/account`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirmation: 'DELETE' }),
    }).catch(() => { throw new Error('Check your connection and try again.'); });
    if (response.ok) return;
    const result = await response.json().catch(() => ({}));
    if (result.code === 'MFA_REQUIRED') throw new Error('This account has two-step sign-in. Sign in with your authenticator code first, then delete it in Settings.');
    throw new Error(result.error || 'The account could not be deleted. Please try again.');
}
