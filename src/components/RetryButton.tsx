"use client";
export function RetryButton({ label }: { label: string }) {
  return <button className="btn-primary mt-5" onClick={() => window.location.reload()}>{label}</button>;
}
