import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors duration-state",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#D63010] text-white",
        coral:
          "border-[#EA3815]/20 bg-[#FFF1EE] text-[#9A2411] dark:border-[#FF4D2D]/30 dark:bg-[#EA3815]/15 dark:text-[#FED7AA]",
        accent:
          "border-[#2563EB]/20 bg-[#EFF6FF] text-[#1E40AF] dark:border-[#60A5FA]/30 dark:bg-[#2563EB]/15 dark:text-[#BFDBFE]",
        secondary:
          "border-[#E2E8F0] bg-[#EEF2F7] text-[#475569] dark:border-white/10 dark:bg-white/10 dark:text-[#CBD5E1]",
        destructive:
          "border-[#DC2626]/20 bg-[#FEF2F2] text-[#B91C1C] dark:border-[#EF4444]/30 dark:bg-[#DC2626]/15 dark:text-[#FCA5A5]",
        success:
          "border-[#059669]/25 bg-[#ECFDF5] text-[#047857] dark:border-[#22C55E]/30 dark:bg-[#22C55E]/15 dark:text-[#4ADE80]",
        warning:
          "border-[#92400E]/20 bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 dark:text-[#FDE68A]",
        outline:
          "border-[#E2E8F0] bg-white/80 text-[#475569] dark:border-white/15 dark:bg-white/5 dark:text-[#CBD5E1]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
