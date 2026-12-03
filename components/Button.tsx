"use client";

import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "soft" | "success";
  size?: "md" | "lg" | "xl";
};

const baseStyles =
  "inline-flex items-center justify-center gap-3 rounded-2xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-utama active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

const variantStyles = {
  primary: "bg-utama text-white shadow-md hover:bg-biru",
  soft: "bg-hijau-lembut text-teks hover:bg-hijau/30",
  success: "bg-hijau text-white shadow-md hover:bg-hijau/90",
} as const;

const sizeStyles = {
  md: "min-h-12 w-full px-5 text-base",
  lg: "min-h-16 w-full px-6 text-xl",
  xl: "min-h-24 w-full px-8 text-2xl",
} as const;

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    />
  );
}
