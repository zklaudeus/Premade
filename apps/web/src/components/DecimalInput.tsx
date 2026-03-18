"use client";

import { Input } from "@premade/ui/components/input";
import { useCallback, useState } from "react";

/**
 * Normalise a user-typed string so the internal value always uses "." as
 * the decimal separator.  Accepts both "12,5" (es-CL) and "12.5".
 */
function normalise(raw: string): string {
  return raw.replace(",", ".");
}

/**
 * Format a numeric-string for *display* using the Spanish comma:
 * "12.5" → "12,5".  Returns "" for empty input.
 */
function toDisplay(raw: string): string {
  if (!raw) return "";
  return raw.replace(".", ",");
}

interface DecimalInputProps {
  /** Internal value – always uses "." as decimal separator. */
  value: string;
  /** Called with the normalised value (dot-decimal). */
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  min?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Decimal input that accepts both comma and dot as decimal separator.
 *
 * - Uses `type="text"` + `inputMode="decimal"` so the mobile keyboard
 *   shows a comma on es-CL devices.
 * - Internally stores the value with "." (dot), so `Number.parseFloat`
 *   works without surprises.
 * - Displays with "," (comma) when blurred.
 */
export function DecimalInput({
  value,
  onChange,
  placeholder,
  required,
  min,
  className,
  disabled,
}: DecimalInputProps) {
  const [focused, setFocused] = useState(false);

  const handleFocus = useCallback(() => setFocused(true), []);
  const handleBlur = useCallback(() => setFocused(false), []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      // Only allow digits, one dot or comma, and optional leading minus
      const cleaned = raw.replace(/[^0-9.,-]/g, "");
      onChange(normalise(cleaned));
    },
    [onChange],
  );

  // Prevent non-numeric keys (allow navigation, backspace, etc.)
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    const allowed = [
      "Backspace",
      "Delete",
      "Tab",
      "ArrowLeft",
      "ArrowRight",
      "Home",
      "End",
      "Enter",
    ];
    if (allowed.includes(e.key)) return;
    // Allow digits, dot, comma, minus
    if (/^[0-9.,-]$/.test(e.key)) return;
    // Allow Ctrl/Cmd shortcuts (copy, paste, select all)
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
  }, []);

  return (
    <Input
      variant="gris"
      type="text"
      inputMode="decimal"
      min={min}
      placeholder={placeholder}
      value={focused ? value : toDisplay(value)}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onWheel={(e) => e.currentTarget.blur()}
      required={required}
      disabled={disabled}
      className={className}
    />
  );
}
