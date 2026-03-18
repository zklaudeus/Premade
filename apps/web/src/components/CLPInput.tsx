"use client";

import { Input } from "@premade/ui/components/input";
import { useCallback, useState } from "react";

/**
 * Format a numeric string as CLP (e.g. "1234567" → "$1.234.567").
 * Returns empty string for empty/invalid input.
 */
function formatDisplay(raw: string): string {
  if (!raw) return "";
  const num = Number(raw);
  if (Number.isNaN(num)) return raw;
  return `$${num.toLocaleString("es-CL")}`;
}

interface CLPInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  min?: number;
  disabled?: boolean;
  className?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  /** Called on blur AFTER the internal format switch. */
  onValueBlur?: () => void;
}

/**
 * CLP-formatted input.
 * Shows "$1.234.567" when blurred, raw number when focused.
 */
export function CLPInput({
  value,
  onChange,
  placeholder = "Ej: $5.000.000",
  required,
  min,
  disabled,
  className,
  autoFocus,
  onKeyDown,
  onValueBlur,
}: CLPInputProps) {
  const [focused, setFocused] = useState(false);

  const handleFocus = useCallback(() => setFocused(true), []);
  const handleBlur = useCallback(() => {
    setFocused(false);
    onValueBlur?.();
  }, [onValueBlur]);

  return (
    <Input
      variant="gris"
      type={focused ? "number" : "text"}
      min={min}
      step="1"
      placeholder={placeholder}
      value={focused ? value : formatDisplay(value)}
      onChange={(e) => onChange(e.target.value)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={onKeyDown}
      onWheel={(e) => e.currentTarget.blur()}
      required={required}
      disabled={disabled}
      className={className}
      autoFocus={autoFocus}
    />
  );
}
