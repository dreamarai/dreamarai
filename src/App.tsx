import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { usePlatform } from "@/hooks/usePlatform";
import { StatusBar, Style } from "@capacitor/status-bar";
import { initializeIAP } from "@/lib/iap";
import { initSentry, setUserContext, clearUserContext } from "@/lib/sentry";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { supabase } from "@/integrations/supabase/client";
import { GlobalPendingDreamsIndicator } from "@/components/GlobalPendingDreamsIndicator";
import { VideoNotificationListener } from "@/components/VideoNotificationListener";
import { SwipeBackProvider } from "@/components/SwipeBackProvider";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import DreamJournal from "./pages/DreamJournal";
import DreamResult from "./pages/DreamResult";
import Dreams from "./pages/Dreams";
import DreamDetail from "./pages/DreamDetail";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import Subscriptions from "./pages/Subscriptions";
import Map from "./pages/Map";
import Dreamflix from "./pages/Dreamflix";
import DreamCoach from "./pages/DreamCoach";
import Ethics from "./pages/Ethics";
import TermsOfService from "./pages/TermsOfService";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import NotFound from "./pages/NotFound";

// Initialize Sentry early
initSentry();

const queryClient = new QueryClient();

const App = () => {
  const { isNative } = usePlatform();

  useEffect(() => {
    if (isNative) {
      // Ensure content does not render under the iOS status bar / Dynamic Island
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

      const apiKey = import.meta.env.VITE_REVENUECAT_PUBLIC_API_KEY;
      if (apiKey) {
        initializeIAP(apiKey).catch((error) => {
          console.error("Failed to initialize IAP:", error);
        });
      } else {
        console.warn("REVENUECAT_PUBLIC_API_KEY not found");
      }
    }
  }, [isNative]);

  // Set user context for Sentry when auth state changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUserContext(session.user.id, session.user.email);
      } else {
        clearUserContext();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <SwipeBackProvider />
          <GlobalPendingDreamsIndicator />
          <VideoNotificationListener />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/journal" element={<DreamJournal />} />
            <Route path="/dream-result" element={<DreamResult />} />
            <Route path="/dreams" element={<Dreams />} />
            <Route path="/dream/:id" element={<DreamDetail />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/subscriptions" element={<Subscriptions />} />
            <Route path="/map" element={<Map />} />
            <Route path="/dreamflix" element={<Dreamflix />} />
            <Route path="/dream-coach" element={<DreamCoach />} />
            <Route path="/ethics" element={<Ethics />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
  );
};

export default App;
