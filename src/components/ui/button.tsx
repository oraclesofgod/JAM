import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "outline" | "quiet";
  size?: "small" | "medium" | "large";
};

export function Button({
  variant = "solid",
  size = "medium",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`jam-button jam-button--${variant} jam-button--${size} ${className}`.trim()}
      {...props}
    />
  );
}
