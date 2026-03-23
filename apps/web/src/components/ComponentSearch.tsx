"use client";

import { Input } from "@premade/ui/components/input";
import { IconSearch, IconX } from "@tabler/icons-react";

interface ComponentSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * Reusable search input for filtering components/variables by name or code.
 * Styled with variant="gris", compact, and includes clear button.
 */
export function ComponentSearch({
  value,
  onChange,
  placeholder = "Buscar componente...",
}: ComponentSearchProps) {
  return (
    <div className="relative">
      <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-gray-400 pointer-events-none" />
      <Input
        variant="gris"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-8 pr-8"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
        >
          <IconX className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * Utility: filters items by matching search query against name and code fields.
 * Case-insensitive, matches partial strings.
 */
export function filterByNameOrCode<T extends { variableName: string; variableCode: string }>(
  items: T[],
  query: string
): T[] {
  if (!query.trim()) return items;
  const q = query.toLowerCase().trim();
  return items.filter(
    (item) =>
      item.variableName.toLowerCase().includes(q) || item.variableCode.toLowerCase().includes(q)
  );
}

/**
 * Utility: sorts items alphabetically by name, then by code if names are equal.
 */
export function sortByNameThenCode<T extends { variableName: string; variableCode: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const nameCompare = a.variableName.localeCompare(b.variableName, "es");
    if (nameCompare !== 0) return nameCompare;
    return a.variableCode.localeCompare(b.variableCode, "es");
  });
}
