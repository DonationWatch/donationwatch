import { NotFoundShell } from "@/components/layout/not-found-shell";

// We don't use translations here as the build seems to embed then into all pages

export default function NotFound() {
  return (
    <html lang="en">
      <body className="@container flex min-h-screen flex-col">
        <NotFoundShell>
          <h1 className="text-2xl font-bold">Page not found</h1>
          <p>{"I can't see what you're looking for."}</p>
        </NotFoundShell>
      </body>
    </html>
  );
}
