import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[13px] font-semibold transition-all duration-state ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA3815]/40 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#0B0F19] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[#D63010] text-white shadow-sm hover:bg-[#C82D0E]",
        graphite:
          "bg-[#111827] text-[#F8FAFC] shadow-sm hover:bg-[#1F2937] dark:bg-white/10 dark:text-[#F8FAFC] dark:border dark:border-white/15 dark:hover:bg-white/15",
        accent:
          "bg-[#2563EB] text-white shadow-sm hover:bg-[#1D4ED8]",
        destructive:
          "bg-[#DC2626] text-white shadow-sm hover:bg-[#B91C1C]",
        outline:
          "border border-[#E2E8F0] bg-white/90 text-[#111827] hover:bg-[#EEF2F7] hover:border-[#CBD5E1] dark:border-white/15 dark:bg-white/5 dark:text-[#F8FAFC] dark:hover:bg-white/10",
        secondary:
          "bg-[#EEF2F7] text-[#111827] border border-[#E2E8F0] hover:bg-[#E2E8F0] dark:bg-white/10 dark:text-[#F8FAFC] dark:border-white/10 dark:hover:bg-white/15",
        ghost:
          "text-[#475569] hover:bg-[#EEF2F7] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-[#F8FAFC]",
        link: "text-[#D63010] dark:text-[#FF4D2D] underline-offset-4 hover:underline",
        success:
          "bg-[#047857] text-white shadow-sm hover:bg-[#065F46]",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-5 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
