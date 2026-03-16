"use client";

import { auth } from "@/lib/firebase/client";
import { useBillingStore } from "@/stores/billing-store";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useInvoiceStore } from "@/stores/invoice-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import { type User, onAuthStateChanged } from "firebase/auth";
import { type ReactNode, createContext, useContext, useEffect, useState } from "react";

interface AuthContextType {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

/** Reset all Zustand stores to initial state */
function resetAllStores() {
  useProjectStore.getState().reset();
  useProductionStore.getState().reset();
  useDispatchStore.getState().reset();
  useBillingStore.getState().reset();
  useCrewStore.getState().reset();
  useInvoiceStore.getState().reset();
  useProductStore.getState().reset();
  useVariableStore.getState().reset();
  useWorkTypeStore.getState().reset();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      // Reset stores when user logs out
      if (!firebaseUser && user) {
        resetAllStores();
      }
      setUser(firebaseUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return context;
}
