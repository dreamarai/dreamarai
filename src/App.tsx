import { useEffect, Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { usePlatform } from "@/hooks/usePlatform";
import { initializeIAP } from "@/lib/iap";

// Eager load the index page for fast initial load
import Index from "./pages/Index";

// Lazy load all other pages
const Auth = lazy(() => import("./pages/Auth"));
const DreamJournal = lazy(() => import("./pages/DreamJournal"));
const DreamResult = lazy(() => import("./pages/DreamResult"));
const Dreams = lazy(() => import("./pages/Dreams"));
const DreamDetail = lazy(() => import("./pages/DreamDetail"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const Subscriptions = lazy(() => import("./pages/Subscriptions"));
const Map = lazy(() => import("./pages/Map"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

// Minimal loading fallback
const PageLoader = () => (
  <div className="min-h-screen bg-gradient-nebula flex items-center justify-center">
    <div className="animate-pulse text-muted-foreground">Loading...</div>
  </div>
);

const App = () => {
  const { isNative } = usePlatform();

  useEffect(() => {
    if (isNative) {
      const apiKey = import.meta.env.VITE_REVENUECAT_PUBLIC_API_KEY;
      if (apiKey) {
        initializeIAP(apiKey).catch(error => {
          console.error('Failed to initialize IAP:', error);
        });
      } else {
        console.warn('REVENUECAT_PUBLIC_API_KEY not found');
      }
    }
  }, [isNative]);

  return (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/journal" element={<DreamJournal />} />
            <Route path="/dream-result" element={<DreamResult />} />
            <Route path="/dreams" element={<Dreams />} />
            <Route path="/dream/:id" element={<DreamDetail />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/subscriptions" element={<Subscriptions />} />
            <Route path="/map" element={<Map />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  );
};

export default App;
