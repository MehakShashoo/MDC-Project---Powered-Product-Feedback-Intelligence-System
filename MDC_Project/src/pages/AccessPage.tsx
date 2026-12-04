import React, { FormEvent, useState } from "react";
import { AlertTriangle, ArrowRight, Loader2, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { supabase } from "../lib/supabase";

export const AccessPage: React.FC = () => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!supabase) {
      setErrorMessage("Supabase client settings are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
      return;
    }

    setSubmitting(true);
    try {
      if (isResetting) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin
        });
        if (error) throw error;
        setSuccessMessage("If an account exists for that email, a password reset link has been sent.");
      } else if (isRegistering) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) {
          setSuccessMessage("Account created. Signing you in...");
        } else {
          setSuccessMessage("Account created. Check your email to confirm your address, then sign in.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto py-10 sm:py-16 px-4">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          EmotiLens Feedback Intelligence
        </div>
        <h1 className="mt-5 text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-slate-900 dark:text-white">
          {isResetting ? "Reset your password" : isRegistering ? "Create your customer account" : "Sign in to EmotiLens"}
        </h1>
        <p className="mt-3 text-slate-500 dark:text-slate-400">
          Customers can create an account. Employee access is invitation-only.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-md mx-auto p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
        {errorMessage && (
          <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-sm flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm">
            {successMessage}
          </div>
        )}
        {!supabase && (
          <div role="alert" className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-sm">
            Authentication is not configured yet. Add the Supabase public URL and anon key to your local environment.
          </div>
        )}

        <label className="block space-y-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Email</span>
          <span className="relative block">
            <Mail className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </span>
        </label>

        {!isResetting && <label className="block space-y-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Password</span>
          <span className="relative block">
            <LockKeyhole className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
            <input
              type="password"
              autoComplete={isRegistering ? "new-password" : "current-password"}
              minLength={8}
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </span>
        </label>}

        <button
          type="submit"
          disabled={submitting || !supabase}
          className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
          {isResetting ? "Send reset link" : isRegistering ? "Create customer account" : "Sign in"}
        </button>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          {isResetting ? "Remembered your password?" : isRegistering ? "Already have an account?" : "New customer?"}{" "}
          <button
            type="button"
            onClick={() => {
              if (isResetting) {
                setIsResetting(false);
              } else {
                setIsRegistering(value => !value);
              }
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {isResetting ? "Sign in" : isRegistering ? "Sign in" : "Create account"}
          </button>
        </p>
        {!isRegistering && !isResetting && (
          <p className="text-center text-sm">
            <button
              type="button"
              onClick={() => {
                setIsResetting(true);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className="text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Forgot password?
            </button>
          </p>
        )}
        {!isRegistering && (
          <p className="text-center text-xs text-slate-400">
            Employees must be invited by an administrator. Employee access cannot be selected here.
          </p>
        )}
      </form>
    </main>
  );
};
