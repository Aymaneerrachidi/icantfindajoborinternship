"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60 * 1000, retry: 1 },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#111827",
            color: "#f9fafb",
            border: "1px solid #374151",
            borderRadius: "0.75rem",
          },
          success: { iconTheme: { primary: "#10b981", secondary: "#111827" } },
          error:   { iconTheme: { primary: "#ef4444", secondary: "#111827" } },
        }}
      />
    </QueryClientProvider>
  );
}
