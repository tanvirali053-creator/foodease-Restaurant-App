import { useState, type FormEvent } from 'react';
import { Lock, Mail, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthMode = 'login' | 'signup' | 'reset';

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { signInGoogle, signInEmail, signUpEmail, resetPassword, authBusy, authError, clearAuthError } =
    useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    clearAuthError();
    setInfoMessage(null);
    setMode(next);
  };

  const handleGoogle = async () => {
    clearAuthError();
    setInfoMessage(null);
    const ok = await signInGoogle();
    if (ok) onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInfoMessage(null);
    if (mode === 'login') {
      const ok = await signInEmail(email, password);
      if (ok) onClose();
    } else if (mode === 'signup') {
      if (!name.trim()) return;
      const ok = await signUpEmail(name, email, password);
      if (ok) {
        setInfoMessage('Account created. Please check your inbox to verify your email address.');
      }
    } else {
      const ok = await resetPassword(email);
      if (ok) {
        setInfoMessage('Password reset instructions have been sent to your email.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#174C3C]/15 bg-[#F7F3E9] p-6 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#252525]/60 transition-colors hover:bg-[#174C3C]/10 hover:text-[#174C3C]"
        >
          <X className="h-5 w-5" />
        </button>

        <p className="text-xs font-semibold tracking-wide text-[#174C3C]">FoodEase Dining Account</p>
        <h2 id="auth-modal-title" className="mt-1 font-display text-2xl font-semibold text-[#252525]">
          {mode === 'login'
            ? 'Welcome back to the table'
            : mode === 'signup'
              ? 'Create your guest profile'
              : 'Reset your password'}
        </h2>
        <p className="mt-1.5 text-sm text-[#252525]/70">
          {mode === 'login'
            ? 'Sign in to place orders, reserve dining tables, and track live kitchen updates.'
            : mode === 'signup'
              ? 'Save delivery addresses, favorite dishes, and manage bookings seamlessly.'
              : 'Enter your account email and we will send a recovery link.'}
        </p>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={authBusy}
          className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border border-[#174C3C]/20 bg-white px-4 py-3 text-sm font-semibold text-[#252525] shadow-xs transition-colors hover:bg-[#174C3C]/5 disabled:opacity-60"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#252525]/45">
          <div className="h-px flex-1 bg-[#252525]/12" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-[#252525]/12" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#252525]/80">Full Name</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/40" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ayesha Khan"
                  className="w-full rounded-xl border border-[#252525]/15 bg-white py-2.5 pl-9 pr-3 text-sm text-[#252525] outline-none focus:border-[#174C3C]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#252525]/80">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/40" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#252525]/15 bg-white py-2.5 pl-9 pr-3 text-sm text-[#252525] outline-none focus:border-[#174C3C]"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#252525]/80">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/40" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#252525]/15 bg-white py-2.5 pl-9 pr-3 text-sm text-[#252525] outline-none focus:border-[#174C3C]"
                />
              </div>
            </div>
          )}

          {authError && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-800">
              {authError}
            </div>
          )}

          {infoMessage && (
            <div className="rounded-xl border border-[#174C3C]/25 bg-[#174C3C]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#174C3C]">
              {infoMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full rounded-xl bg-[#174C3C] py-3 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] disabled:opacity-60"
          >
            {authBusy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#252525]/70">
          {mode === 'login' ? (
            <>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-medium text-[#174C3C] hover:underline"
              >
                New guest? Create account
              </button>
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="hover:text-[#174C3C] hover:underline"
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="font-medium text-[#174C3C] hover:underline"
            >
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
