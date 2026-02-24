import type { MOCK_DATA as MockDataType } from "@/lib/mock-data";
import { useEffect } from "react";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

const isDev = process.env.NODE_ENV === "development";

function getInitialMockState(): boolean {
  if (typeof window === "undefined") return false;
  return isDev && localStorage.getItem("premade-use-mock") === "true";
}

interface MockStore {
  useMock: boolean;
  mockData: typeof MockDataType | null;
  toggleMock: () => void;
}

export const useMockStore = create<MockStore>()(
  devtools((set, get) => ({
    useMock: getInitialMockState(),
    mockData: null,
    toggleMock: () => {
      const next = !get().useMock;
      if (typeof window !== "undefined") {
        localStorage.setItem("premade-use-mock", String(next));
      }
      set({ useMock: next });
      if (next && !get().mockData) {
        import("@/lib/mock-data").then((m) => set({ mockData: m.MOCK_DATA }));
      }
    },
  })),
);

/**
 * Hook that provides mock data state and ensures lazy loading.
 * Use this in any page that needs mock data support.
 */
export function useMockData() {
  const useMock = useMockStore((s) => s.useMock);
  const mockData = useMockStore((s) => s.mockData);
  const toggleMock = useMockStore((s) => s.toggleMock);

  // Ensure mock data is loaded when toggle is on
  useEffect(() => {
    if (useMock && !mockData) {
      import("@/lib/mock-data").then((m) => useMockStore.setState({ mockData: m.MOCK_DATA }));
    }
  }, [useMock, mockData]);

  return {
    useMock,
    mockData,
    hasMock: useMock && mockData !== null,
    toggleMock,
    isDev,
  };
}
