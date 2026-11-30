import "./App.css";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { captureUtm, initAnalytics, trackPage } from "./utils/analytics";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { ScrollTopButton } from "./components/ScrollTopButton";
import { BottomNav } from "./components/BottomNav";
import { InstallPrompt } from "./components/InstallPrompt";
import { OfflineBanner } from "./components/OfflineBanner";
import { AppRoutes } from "./routes";

// Reklama manbasini eslab qolish va Google Analytics (faqat production, ID berilgan bo'lsa)
captureUtm();
initAnalytics();

function App() {
  const { pathname } = useLocation();

  useEffect(() => trackPage(pathname), [pathname]);

  return (
    <div className="App">
      <OfflineBanner />

      <Header />

      <AppRoutes />

      <Footer />

      <ScrollTopButton />

      {/* Telefonda pastki menyu va "Ilovani o'rnating" taklifi */}
      <BottomNav />

      <InstallPrompt />
    </div>
  );
}

export default App;
