"use client";

import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "soft" | "success" | "ghost";
  size?: "md" | "lg" | "xl";
};

const baseStyles =
  "inline-flex items-center justify-center gap-3 rounded-2xl font-semibold transition duration-150 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

const variantStyles = {
  primary: "bg-biru-tua text-white shadow-md hover:bg-biru-tua/90",
  soft: "bg-hijau-lembut text-teks hover:bg-hijau/30",
  ghost:
    "bg-white text-teks ring-1 ring-teks/20 hover:bg-biru-lembut/60",
  success: "bg-hijau-tua text-white shadow-md hover:bg-hijau-tua/90",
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
