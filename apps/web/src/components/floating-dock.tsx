"use client";
import { cn } from "@premade/ui/lib/utils";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

export type DockColor = "claro" | "oscuro";

export function FloatingDock({
  items,
  className,
  color,
}: {
  items: { title: string; icon: React.ReactNode; activeIcon: React.ReactNode; href: string }[];
  className?: string;
  color?: DockColor;
}) {
  const pathname = usePathname();
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-fit">
      <FloatingDockDesktop items={items} className={className} color={color ?? "claro"} pathname={pathname} />
    </div>
  );
}

function FloatingDockDesktop({
  items,
  className,
  color,
  pathname,
}: {
  items: { title: string; icon: React.ReactNode; activeIcon: React.ReactNode; href: string }[];
  className?: string;
  color: DockColor;
  pathname: string;
}) {
  const isDark = color === "oscuro";
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);
  return (
    <motion.div
      onMouseMove={(e) => mouseX.set(e.pageX)}
      onMouseLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
      className={cn(
        "mx-auto flex h-[3.2rem] items-end gap-3 rounded-2xl px-3.5 pb-2.5",
        isDark ? "bg-neutral-900" : "bg-gray-50",
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.href === "/dash"
          ? pathname === "/dash"
          : pathname.startsWith(item.href);
        return (
          <IconContainer mouseX={mouseX} key={item.title} color={color} {...item} active={isActive} />
        );
      })}
    </motion.div>
  );
}

function IconContainer({
  mouseX,
  title,
  icon,
  activeIcon,
  href,
  color,
  active,
}: {
  mouseX: ReturnType<typeof useMotionValue<number>>;
  title: string;
  icon: React.ReactNode;
  activeIcon: React.ReactNode;
  href: string;
  color: DockColor;
  active: boolean;
}) {
  const isDark = color === "oscuro";
  const ref = useRef<HTMLDivElement>(null);
  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });
  // ~10% smaller: 36/72/36 base, 18/36/18 icon
  const widthTransform = useTransform(distance, [-150, 0, 150], [36, 72, 36]);
  const heightTransform = useTransform(distance, [-150, 0, 150], [36, 72, 36]);
  const widthTransformIcon = useTransform(distance, [-150, 0, 150], [18, 36, 18]);
  const heightTransformIcon = useTransform(distance, [-150, 0, 150], [18, 36, 18]);
  const width = useSpring(widthTransform, { mass: 0.1, stiffness: 150, damping: 12 });
  const height = useSpring(heightTransform, { mass: 0.1, stiffness: 150, damping: 12 });
  const widthIcon = useSpring(widthTransformIcon, { mass: 0.1, stiffness: 150, damping: 12 });
  const heightIcon = useSpring(heightTransformIcon, { mass: 0.1, stiffness: 150, damping: 12 });
  const [hovered, setHovered] = useState(false);
  return (
    <a href={href}>
      <motion.div
        ref={ref}
        style={{ width, height }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={cn(
          "relative flex aspect-square items-center justify-center rounded-full",
          isDark ? "bg-neutral-700" : "bg-gray-200"
        )}
      >
        <AnimatePresence>
          {hovered && (
            <motion.div
              initial={{ opacity: 0, y: 10, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 2, x: "-50%" }}
              className={cn(
                "absolute -top-8 left-1/2 w-fit rounded-md border px-2 py-0.5 text-xs font-medium whitespace-pre",
                isDark
                  ? "border-neutral-600 bg-neutral-800 text-neutral-200"
                  : "border-gray-200 bg-gray-100 text-neutral-700"
              )}
            >
              {title}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          style={{ width: widthIcon, height: heightIcon }}
          className="flex items-center justify-center"
        >
          {active ? activeIcon : icon}
        </motion.div>
      </motion.div>
    </a>
  );
}
