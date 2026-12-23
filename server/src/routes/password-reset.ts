import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { createUserAuthClient, supabaseAdmin } from '../lib/supabase';
import { emailService } from '../services/email';

const router = Router();

// Request password reset schema
const requestResetSchema = z.object({
  email: z.string().email('Invalid email address'),
});

// Reset password schema
const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// Validate token schema
const validateTokenSchema = z.object({
  token: z.string().min(1, 'Token is required'),
});

// Verify current password schema (for logged-in user changing password)
const verifyPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
});

// Change password schema (for logged-in user)
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

/**
 * Generate a secure random token
 */
function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash a token for storage
 */
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * POST /api/auth/request-reset
 * Request a password reset email
 */
router.post('/request-reset', async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validation = requestResetSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validation.error.issues,
      });
    }

    const { email } = validation.data;
    const normalizedEmail = email.toLowerCase().trim();

    // The same answer at the same moment for every address. Sending the email takes
    // longer than finding nobody, and that told strangers who has an account.
    res.json({
      success: true,
      message: 'If an account exists with this email, a reset link has been sent.',
    });

    // Find user by email using the database function
    // This is more efficient than listUsers() which has pagination limits
    const { data: authUser, error: authError } = await supabaseAdmin
      .rpc('get_user_id_by_email', { user_email: normalizedEmail })
      .single<{ id: string; email: string }>();

    if (authError || !authUser) {
      return;
    }

    const userId = authUser.id;

    // Get user's display name from profile
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('display_name, username')
      .eq('id', userId)
      .single();

    const displayName = profile?.display_name || profile?.username || 'there';

    // Invalidate any existing tokens for this user
    await supabaseAdmin
      .from('password_reset_tokens')
      .delete()
      .eq('user_id', userId);

    // Generate new token
    const token = generateToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

    // Store token hash in database
    const { error: insertError } = await supabaseAdmin
      .from('password_reset_tokens')
      .insert({
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt.toISOString(),
      });

    if (insertError) {
      console.error('Error storing reset token:', insertError);
      return;
    }

    // Build reset URL
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5000';
    const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

    // Send email
    const emailSent = await emailService.sendPasswordResetEmail({
      email: normalizedEmail,
      name: displayName,
      resetUrl,
    });

    if (!emailSent) console.error('Failed to send the password reset email of user:', userId);
    return;
  } catch (error) {
    console.error('Error in request-reset:', error);
    if (res.headersSent) return;
    return res.status(500).json({
      error: 'Internal server error',
    });
  }
});

/**
 * POST /api/auth/validate-token
 * Validate a password reset token
 */
router.post('/validate-token', async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validation = validateTokenSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        valid: false,
        error: 'Invalid token format',
      });
    }

    const { token } = validation.data;
    const tokenHash = hashToken(token);

    // Look up token
    const { data: tokenData, error: tokenError } = await supabaseAdmin
      .from('password_reset_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (tokenError || !tokenData) {
      return res.json({
        valid: false,
        error: 'Invalid or expired reset link',
      });
    }

    return res.json({
      valid: true,
    });
  } catch (error) {
    console.error('Error in validate-token:', error);
    return res.status(500).json({
      valid: false,
      error: 'Internal server error',
    });
  }
});

/**
 * POST /api/auth/reset-password
 * Reset password using token
 */
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validation = resetPasswordSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validation.error.issues,
      });
    }

    const { token, password } = validation.data;
    const tokenHash = hashToken(token);

    // Take the token. One statement, so a link that is sent twice works once.
    const { data: tokenData, error: tokenError } = await supabaseAdmin
      .from('password_reset_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('token_hash', tokenHash)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .select('id, user_id')
      .single();

    if (tokenError || !tokenData) {
      return res.status(400).json({
        error: 'Invalid or expired reset link. Please request a new one.',
      });
    }

    // The link proves the address. First that, then the password: confirming an
    // address drops whatever password was set before (migration 20261229100000).
    const { error: confirmError } = await supabaseAdmin.auth.admin.updateUserById(tokenData.user_id, { email_confirm: true });
    const { error: updateError } = confirmError
      ? { error: confirmError }
      : await supabaseAdmin.auth.admin.updateUserById(tokenData.user_id, { password });

    if (updateError) {
      console.error('Error updating password:', updateError);
      // The link stays good for another try, for example with a stronger password.
      await supabaseAdmin.from('password_reset_tokens').update({ used_at: null }).eq('id', tokenData.id);
      return res.status(500).json({
        error: 'Failed to update password. Please try again.',
      });
    }

    // Whoever was signed in with the old password is out.
    const { error: sessionError } = await supabaseAdmin.rpc('end_sessions', { p_user: tokenData.user_id });
    if (sessionError) console.error('Sessions were not ended after a password reset:', sessionError.message);

    console.log(`Password reset successful for user: ${tokenData.user_id}`);

    return res.json({
      success: true,
      message: 'Password has been reset successfully.',
    });
  } catch (error) {
    console.error('Error in reset-password:', error);
    return res.status(500).json({
      error: 'Internal server error',
    });
  }
});

/**
 * POST /api/auth/verify-password
 * Verify current password for logged-in user (used before password change)
 * Requires Authorization header with Bearer token
 */
router.post('/verify-password', async (req: Request, res: Response) => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required',
      });
    }

    const token = authHeader.substring(7);

    // Validate request body
    const validation = verifyPasswordSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validation.error.issues,
      });
    }

    const { currentPassword } = validation.data;

    // Get user from token
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      return res.status(401).json({
        error: 'Invalid or expired session',
      });
    }

    // Verify current password by attempting to sign in
    const { error: signInError } = await createUserAuthClient().auth.signInWithPassword({
      email: user.email!,
      password: currentPassword,
    });

    if (signInError) {
      return res.status(400).json({
        error: 'Current password is incorrect',
      });
    }

    return res.json({
      success: true,
      message: 'Password verified',
    });
  } catch (error) {
    console.error('Error in verify-password:', error);
    return res.status(500).json({
      error: 'Internal server error',
    });
  }
});

/**
 * POST /api/auth/change-password
 * Change password for logged-in user
 * Requires Authorization header with Bearer token
 */
router.post('/change-password', async (req: Request, res: Response) => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required',
      });
    }

    const token = authHeader.substring(7);

    // Validate request body
    const validation = changePasswordSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validation.error.issues,
      });
    }

    const { currentPassword, newPassword } = validation.data;

    // Get user from token
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      return res.status(401).json({
        error: 'Invalid or expired session',
      });
    }

    // Verify current password by attempting to sign in
    const { error: signInError } = await createUserAuthClient().auth.signInWithPassword({
      email: user.email!,
      password: currentPassword,
    });

    if (signInError) {
      return res.status(400).json({
        error: 'Current password is incorrect',
      });
    }

    // Update password using admin API
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Error updating password:', updateError);
      return res.status(500).json({
        error: 'Failed to update password. Please try again.',
      });
    }

    // This device stays signed in, the others do not.
    const { error: signOutError } = await supabaseAdmin.auth.admin.signOut(token, 'others');
    if (signOutError) console.error('Other sessions were not ended after a password change:', signOutError.message);
    console.log(`Password changed successfully for user: ${user.id}`);

    return res.json({
      success: true,
      message: 'Password has been changed successfully.',
    });
  } catch (error) {
    console.error('Error in change-password:', error);
    return res.status(500).json({
      error: 'Internal server error',
    });
  }
});

export default router;
