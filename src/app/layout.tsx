import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { getSessionUser, isAdminUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "BlindDeck — Pattern-Balanced LeetCode Practice",
  description:
    "Flexible weekly LeetCode practice tracker that covers all NeetCode 150 patterns blindly without repeats.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BlindDeck",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  const showAdmin = user?.isDemo
    ? false
    : user?.isAdmin !== undefined
    ? user.isAdmin
    : (await isAdminUser(user)).allowed;

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <Navbar
          username={user?.username ?? null}
          isAdmin={showAdmin}
          isDemo={Boolean(user?.isDemo)}
        />
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </body>
    </html>
  );
}
