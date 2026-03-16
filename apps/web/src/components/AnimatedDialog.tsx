"use client";

import { cn } from "@premade/ui/lib/utils";
import { IconX } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

interface AnimatedDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Origin rect to animate from (calendar button position) */
  originRect?: DOMRect | null;
  children: React.ReactNode;
  className?: string;
}

export function AnimatedDialog({
  open,
  onOpenChange,
  originRect,
  children,
  className,
}: AnimatedDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  // Capture origin offset when opening (so exit uses same values)
  useEffect(() => {
    if (open && originRect) {
      const cx = originRect.x + originRect.width / 2;
      const cy = originRect.y + originRect.height / 2;
      originRef.current = {
        x: cx - window.innerWidth / 2,
        y: cy - window.innerHeight / 2,
      };
    }
  }, [open, originRect]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onOpenChange]);

  // Close on overlay click
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onOpenChange(false);
    },
    [onOpenChange]
  );

  const origin = originRef.current ?? { x: 0, y: 0 };

  // Only render portal on client
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        // biome-ignore lint/a11y/useKeyWithClickEvents: overlay uses Escape key via onOpenChange
        <div className="fixed inset-0 z-50" onClick={handleOverlayClick}>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/50"
          />
          {/* Centered content */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <motion.div
              ref={contentRef}
              initial={{
                opacity: 0,
                scale: 0.35,
                x: origin.x,
                y: origin.y,
                borderRadius: 16,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                x: 0,
                y: 0,
                borderRadius: 16,
              }}
              exit={{
                opacity: 0,
                scale: 0.35,
                x: origin.x,
                y: origin.y,
                borderRadius: 16,
              }}
              transition={{
                type: "spring",
                damping: 30,
                stiffness: 350,
                mass: 0.8,
              }}
              className={cn(
                "pointer-events-auto relative w-full max-w-[28rem] bg-white shadow-xl rounded-2xl border border-gray-200",
                className
              )}
            >
              {/* Close button */}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 cursor-pointer z-10"
              >
                <IconX className="size-4" />
                <span className="sr-only">Cerrar</span>
              </button>
              {children}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
