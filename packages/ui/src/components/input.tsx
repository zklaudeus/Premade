import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../lib/utils";

const inputVariants = cva(
  "flex w-full rounded-md text-sm font-semibold transition-colors file:border-0 file:bg-transparent file:text-sm file:font-semibold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "h-9 border border-input bg-transparent px-3 py-1 shadow-sm placeholder:text-muted-foreground",
        gris: "bg-gris border-0 text-gray-600 rounded-lg h-auto py-2.5 px-2.5 text-sm font-semibold placeholder:text-gray-400 placeholder:font-semibold",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, variant, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(inputVariants({ variant, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input, inputVariants };
