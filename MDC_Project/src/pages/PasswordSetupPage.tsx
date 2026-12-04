import React, { FormEvent, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, LockKeyhole } from "lucide-react";
import { supabase } from "../lib/supabase";

interface PasswordSetupPageProps {
  onComplete: () => void;
}

export const PasswordSetupPage: React.FC<PasswordSetupPageProps> = ({ onComplete }) => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    if (password !== confirmPassword) {
      setErrorMessage("The passwords do not match.");
      return;
    }
    if (!supabase) {
      setErrorMessage("Supabase authentication is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      onComplete();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not set your password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto py-16 px-4">
      <form onSubmit={handleSubmit} className="max-w-md mx-auto p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
        <div className="text-center">
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
          <h1 className="mt-4 text-2xl font-heading font-bold text-slate-900 dark:text-white">Finish setting up your account</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Choose a password for future employee sign-ins.</p>
        </div>
        {errorMessage && (
          <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-sm flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
        <label className="block space-y-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">New password</span>
          <span className="relative block">
            <LockKeyhole className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </span>
        </label>
        <label className="block space-y-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Confirm password</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={event => setConfirmPassword(event.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Save password
        </button>
      </form>
    </main>
  );
};
