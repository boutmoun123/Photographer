"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  getMediaImageCandidates,
  getMediaVariantSrc,
  isOptimizedMediaSrc
} from "@/lib/mediaVariants.mjs";

const VARIANT_RANK = { thumbnail: 0, grid: 1, full: 2 };

function normalizeVariant(variant) {
  return Object.hasOwn(VARIANT_RANK, variant) ? variant : "grid";
}

function responsiveVariant(width, maximumVariant) {
  const preferredVariant = width <= 960 ? "thumbnail" : width <= 1600 ? "grid" : "full";
  return VARIANT_RANK[preferredVariant] <= VARIANT_RANK[maximumVariant]
    ? preferredVariant
    : maximumVariant;
}

function canUseNextImageOptimizer(src) {
  return typeof src === "string" && src.startsWith("/") && !src.startsWith("//");
}

export default function SafeImage({
  src,
  variant = "grid",
  onLoad,
  onError,
  onLoadError,
  className = "",
  unoptimized: unoptimizedOverride,
  ...props
}) {
  const source = typeof src === "string" ? src.trim() : "";
  const requestedVariant = normalizeVariant(variant);
  const candidates = useMemo(() => {
    if (!source) return [];
    const availableCandidates = getMediaImageCandidates(source, requestedVariant);
    return [...new Set([...availableCandidates, source].filter(Boolean))];
  }, [requestedVariant, source]);
  const stateKey = `${source}|${requestedVariant}`;
  const [imageState, setImageState] = useState({
    key: stateKey,
    candidateIndex: 0,
    loaded: false,
    useResponsiveLoader: true
  });
  const currentState = imageState.key === stateKey
    ? imageState
    : { key: stateKey, candidateIndex: 0, loaded: false, useResponsiveLoader: true };
  const currentSource = candidates[currentState.candidateIndex] || "";
  const useMediaVariantLoader = Boolean(
    currentState.useResponsiveLoader
    && currentState.candidateIndex === 0
    && unoptimizedOverride !== true
    && isOptimizedMediaSrc(currentSource)
  );
  const useNextImageOptimizer = Boolean(
    currentState.useResponsiveLoader
    && currentState.candidateIndex === 0
    && unoptimizedOverride !== true
    && !useMediaVariantLoader
    && canUseNextImageOptimizer(currentSource)
  );
  const useOptimizedDelivery = useMediaVariantLoader || useNextImageOptimizer;

  if (!currentSource) return null;

  const loader = useMediaVariantLoader
    ? ({ src: loaderSource, width }) => getMediaVariantSrc(
      loaderSource,
      responsiveVariant(width, requestedVariant)
    )
    : undefined;

  return (
    <Image
      {...props}
      key={`${stateKey}|${currentState.candidateIndex}|${useOptimizedDelivery ? "responsive" : "direct"}`}
      src={currentSource}
      loader={loader}
      unoptimized={!useOptimizedDelivery}
      className={`transition-opacity duration-300 ease-out motion-reduce:transition-none ${currentState.loaded ? "opacity-100" : "opacity-0"} ${className}`}
      onLoad={(event) => {
        setImageState((current) => ({
          ...(current.key === stateKey ? current : currentState),
          loaded: true
        }));
        onLoad?.(event);
      }}
      onError={(event) => {
        if (useOptimizedDelivery) {
          setImageState({
            ...currentState,
            loaded: false,
            useResponsiveLoader: false
          });
          return;
        }

        const nextCandidateIndex = currentState.candidateIndex + 1;
        if (nextCandidateIndex < candidates.length) {
          setImageState({
            ...currentState,
            candidateIndex: nextCandidateIndex,
            loaded: false,
            useResponsiveLoader: false
          });
          return;
        }

        setImageState({
          ...currentState,
          candidateIndex: candidates.length,
          loaded: false,
          useResponsiveLoader: false
        });
        onError?.(event);
        onLoadError?.(source);
      }}
    />
  );
}
