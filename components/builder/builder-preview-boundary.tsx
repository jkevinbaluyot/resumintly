"use client";

import { Component, type ReactNode } from "react";

export type BuilderPreviewBoundaryProps = {
  /** Shown once `children` fail to load or render. */
  fallback: ReactNode;
  children: ReactNode;
};

/** Keeps a failure in the preview from taking down the rest of the builder. */
export class BuilderPreviewBoundary extends Component<BuilderPreviewBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
