import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-sm text-[#111318] transition-colors duration-state placeholder:text-[#6B7280] focus-visible:outline-none focus-visible:border-[#D9381E] focus-visible:ring-2 focus-visible:ring-[#D9381E]/20 disabled:cursor-not-allowed disabled:bg-[#F1F3F9] disabled:opacity-65",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
