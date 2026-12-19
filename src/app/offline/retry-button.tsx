"use client";

export function RetryButton() {
  return (
    <button type="button" className="btn-primary mt-2" onClick={() => window.location.reload()}>
      Try again
    </button>
  );
}
