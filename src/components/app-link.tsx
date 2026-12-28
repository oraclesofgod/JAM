import { Link as RouterLink } from "react-router-dom";
import type { ComponentProps } from "react";

type AppLinkProps = Omit<ComponentProps<typeof RouterLink>, "to"> & { href: string };

export function AppLink({ href, ...props }: AppLinkProps) {
  return <RouterLink to={href} {...props} />;
}
