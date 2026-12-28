import type { ImgHTMLAttributes } from "react";
type ImageProps = ImgHTMLAttributes<HTMLImageElement> & { width?: number; height?: number; priority?: boolean; fill?: boolean };
export default function Image({ priority, fill, style, ...props }: ImageProps) {
  return <img {...props} loading={priority ? "eager" : props.loading} style={fill ? { ...style, width: "100%", height: "100%", objectFit: "cover" } : style} />;
}