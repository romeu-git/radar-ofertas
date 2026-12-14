import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[13px] font-semibold transition-all duration-state ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[#D9381E] text-white shadow-sm hover:bg-[#B82B14]",
        graphite:
          "bg-[#111318] text-[#F3F4F6] shadow-sm hover:bg-[#1B1F29]",
        accent:
          "bg-[#1D4ED8] text-white shadow-sm hover:bg-[#1E40AF]",
        destructive:
          "bg-[#B91C1C] text-white shadow-sm hover:bg-[#991B1B]",
        outline:
          "border border-[#E5E7EB] bg-white text-[#111318] hover:bg-[#F1F3F9] hover:border-[#D1D5DB]",
        secondary:
          "bg-[#F1F3F9] text-[#111318] border border-[#E5E7EB] hover:bg-[#E5E7EB]/80",
        ghost:
          "text-[#4B5563] hover:bg-[#F1F3F9] hover:text-[#111318]",
        link: "text-[#D9381E] underline-offset-4 hover:underline",
        success:
          "bg-[#047857] text-white shadow-sm hover:bg-[#065F46]",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-5 text-sm",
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
