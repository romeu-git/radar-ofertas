import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors duration-state",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#D9381E] text-white",
        coral: "border-[#D9381E]/20 bg-[#FFF1EE] text-[#9A2411]",
        accent: "border-[#1D4ED8]/20 bg-[#EFF6FF] text-[#1E40AF]",
        secondary: "border-[#E5E7EB] bg-[#F1F3F9] text-[#4B5563]",
        destructive: "border-[#B91C1C]/20 bg-[#FEF2F2] text-[#B91C1C]",
        success: "border-[#047857]/20 bg-[#ECFDF5] text-[#047857]",
        warning: "border-[#92400E]/20 bg-[#FEF3C7] text-[#92400E]",
        outline: "border-[#E5E7EB] bg-white text-[#4B5563]",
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
