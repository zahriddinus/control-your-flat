import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabese";

const AuthContext = createContext(null);

// Login holati butun sayt uchun bitta joyda.
// session: undefined - hali tekshirilmoqda, null - login qilinmagan
export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(undefined);

  // Parolni tiklash havolasidan kelganda "yangi parol" sahifasiga yo'naltirish uchun
  const [recovery, setRecovery] = useState(false);

  // Platforma egasi (/admin panel). SQL hali ishga tushmagan bo'lsa - false
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) {
      setIsPlatformAdmin(false);
      return;
    }

    supabase.rpc("is_platform_admin").then(({ data, error }) => {
      setIsPlatformAdmin(!error && data === true);
    });
  }, [userId]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);

      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const value = {
    session,
    user: session?.user ?? null,
    loading: session === undefined,
    recovery,
    isPlatformAdmin,
    clearRecovery: () => setRecovery(false),
    signOut: () => supabase.auth.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
