import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LinkedIn AI Assistant",
  description: "Auto-reply to LinkedIn comments with AI that mimics your unique writing style. Manage posts, analyze sentiment, and respond professionally.",
  keywords: ["LinkedIn", "AI", "Auto-reply", "Sentiment Analysis", "Writing Style", "Comments Management", "Next.js", "TypeScript"],
  authors: [{ name: "LinkedIn AI Assistant" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "LinkedIn AI Assistant",
    description: "Auto-reply to LinkedIn comments with AI that mimics your writing style",
    url: "https://chat.z.ai",
    siteName: "LinkedIn AI Assistant",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LinkedIn AI Assistant",
    description: "Auto-reply to LinkedIn comments with AI that mimics your writing style",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
