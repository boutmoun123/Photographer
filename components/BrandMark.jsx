"use client";

import { useState } from "react";
import SafeImage from "@/components/SafeImage";

export default function BrandMark({
  src,
  className = "",
  priority = false,
  sizes = "(min-width: 1280px) 208px, 128px",
  alt = "Yazan Hamarneh mark"
}) {
  const source = typeof src === "string" ? src.trim() : "";
  const [failedSource, setFailedSource] = useState("");
  const showImage = source && failedSource !== source;

  return (
    <span role="img" aria-label={alt} className={`relative block overflow-hidden rounded-full ${className}`}>
      {!showImage ? (
        <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="2" />
          <text x="50" y="57" textAnchor="middle" fill="currentColor" fontFamily="Arial, sans-serif" fontSize="23" fontWeight="600" letterSpacing="-1">YH</text>
        </svg>
      ) : null}
      {showImage ? (
        <SafeImage
          src={source}
          variant="thumbnail"
          alt=""
          fill
          priority={priority}
          sizes={sizes}
          className="object-contain"
          onLoadError={() => setFailedSource(source)}
        />
      ) : null}
    </span>
  );
}
