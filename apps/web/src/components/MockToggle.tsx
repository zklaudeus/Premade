"use client";

import { useMockData } from "@/stores/mock-store";

export function MockToggle() {
  const { useMock, isDev, toggleMock } = useMockData();

  if (!isDev) return null;

  return (
    <button
      type="button"
      onClick={toggleMock}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
        useMock
          ? "bg-violet-100 text-violet-700 border border-violet-300"
          : "bg-gris text-gray-500 border border-gray-200"
      }`}
    >
      <span
        className={`size-2 rounded-full ${useMock ? "bg-violet-500" : "bg-gray-300"}`}
      />
      Mock data
    </button>
  );
}
