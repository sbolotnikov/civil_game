import "./style.css";
import "./studio.css";
const title = "Empires: World Architect";
const description =
  "Generate hex worlds, build cities and lead a civilization through ten eras in an offline turn-based strategy game.";
export const viewport = { themeColor: "#0a1c2b" };
export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100",
  ),
  title,
  description,
  applicationName: title,
  appleWebApp: {
    capable: true,
    title: "Empires",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/",
    siteName: title,
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "Empires: World Architect • Shape a world. Lead a civilization.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/share.png"],
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/app-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/app-180.png", sizes: "180x180" }],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
