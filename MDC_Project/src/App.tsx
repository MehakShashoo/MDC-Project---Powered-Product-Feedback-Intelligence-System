import React, { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ThemeProvider } from "./context/ThemeContext";
import { Navbar, NavTab } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { HomePage } from "./pages/HomePage";
import { FeedbackPage } from "./pages/FeedbackPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ReviewsPage } from "./pages/ReviewsPage";
import { AnalyzerPage } from "./pages/AnalyzerPage";
import { ModelInsightsPage } from "./pages/ModelInsightsPage";
import { AccessPage } from "./pages/AccessPage";
import { PasswordSetupPage } from "./pages/PasswordSetupPage";
import { supabase } from "./lib/supabase";
import type { AppRole } from "./server/auth";

const employeeTabs: NavTab[] = ["home", "dashboard", "reviews", "analyzer", "model"];

function AppContent() {
  const [currentTab, setCurrentTab] = useState<NavTab>("access");
  const [selectedProductId, setSelectedProductId] = useState<number | undefined>(undefined);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<{ id: string; email: string } | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mustSetPassword, setMustSetPassword] = useState(
    () => new URLSearchParams(window.location.search).get("setup") === "employee"
  );
  const currentUserId = useRef<string | null>(null);
  const isEmployee = role === "employee" || role === "admin";

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    let lastToken: string | null = null;
    const resolveSession = async (session: Session | null) => {
      if (!active) return;
      if (!session) {
        lastToken = null;
        currentUserId.current = null;
        setAuthUser(null);
        setRole(null);
        setAuthError(null);
        setCurrentTab("access");
        setAuthLoading(false);
        return;
      }
      if (lastToken === session.access_token) return;

      lastToken = session.access_token;
      setAuthLoading(true);
      setAuthError(null);
      try {
        const response = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${session.access_token}` }
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load your account.");
        if (!active) return;

        const nextRole = data.role as AppRole;
        setAuthUser({ id: data.id as string, email: data.email as string });
        setRole(nextRole);
        if (currentUserId.current !== data.id) {
          currentUserId.current = data.id as string;
          setCurrentTab(nextRole === "employee" || nextRole === "admin" ? "dashboard" : "feedback");
        }
      } catch (error) {
        if (active) {
          setAuthError(error instanceof Error ? error.message : "Could not load your account.");
          setAuthUser(null);
          setRole(null);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setMustSetPassword(true);
      window.setTimeout(() => { void resolveSession(session); }, 0);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setAuthError(error.message);
        setAuthLoading(false);
        return;
      }
      void resolveSession(data.session);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleNavigate = (tab: NavTab, params?: { productId?: number }) => {
    if (employeeTabs.includes(tab) && !isEmployee) {
      setCurrentTab(authUser ? "feedback" : "access");
      return;
    }
    if (tab === "feedback" && !authUser) {
      setCurrentTab("access");
      return;
    }
    if (params?.productId !== undefined) {
      setSelectedProductId(params.productId);
    }
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <ThemeProvider>
      <div className="min-h-screen flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
        <Navbar
          currentTab={currentTab}
          isEmployee={isEmployee}
          isAuthenticated={!!authUser}
          onNavigate={handleNavigate}
          onSignOut={() => { void supabase?.auth.signOut(); }}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          {authLoading && (
            <div className="py-24 text-center text-slate-500 dark:text-slate-400">Checking your sign-in...</div>
          )}
          {!authLoading && !authUser && currentTab === "access" && (
            <>
              {authError && <p role="alert" className="mt-6 text-center text-sm text-rose-500">{authError}</p>}
              <AccessPage />
            </>
          )}
          {!authLoading && authUser && authError && (
            <div role="alert" className="max-w-xl mx-auto mt-10 p-4 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              {authError}{" "}
              <button onClick={() => { void supabase?.auth.signOut(); }} className="underline font-semibold">Sign out</button>
            </div>
          )}

          {!authLoading && !mustSetPassword && authUser && currentTab === "feedback" && (
            <FeedbackPage
              initialProductId={selectedProductId}
              canViewAnalytics={isEmployee}
              onNavigate={handleNavigate}
            />
          )}

          {!authLoading && authUser && mustSetPassword && (
            <PasswordSetupPage
              onComplete={() => {
                setMustSetPassword(false);
                window.history.replaceState({}, "", window.location.pathname);
              }}
            />
          )}

          {!authLoading && !mustSetPassword && isEmployee && currentTab === "home" && (
            <HomePage onNavigate={handleNavigate} isAdmin={role === "admin"} />
          )}

          {!authLoading && !mustSetPassword && isEmployee && currentTab === "dashboard" && (
            <DashboardPage
              initialProductId={selectedProductId}
              onNavigate={handleNavigate}
            />
          )}

          {!authLoading && !mustSetPassword && isEmployee && currentTab === "reviews" && (
            <ReviewsPage initialProductId={selectedProductId} />
          )}

          {!authLoading && !mustSetPassword && isEmployee && currentTab === "analyzer" && <AnalyzerPage />}

          {!authLoading && !mustSetPassword && isEmployee && currentTab === "model" && <ModelInsightsPage />}
        </main>

        <Footer />
      </div>
    </ThemeProvider>
  );
}

export function App() {
  return (
    <AppContent />
  );
}

export default App;
