"use client";

import Image from "next/image";
import { useState } from "react";

export default function SafeImage({ src, onLoadError, ...props }) {
  const source = typeof src === "string" ? src.trim() : "";
  const [failedSource, setFailedSource] = useState("");

  if (!source || failedSource === source) return null;

  return (
    <Image
      {...props}
      src={source}
      onError={() => {
        setFailedSource(source);
        onLoadError?.(source);
      }}
    />
  );
}
