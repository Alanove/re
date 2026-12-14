import type { Metadata, Viewport } from "next";
import { AppFrame } from "@/vendor/family-finance/react/index.js";

export const metadata: Metadata = {
  title: "Family Finance",
  description: "Household books for every family.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#0f6b4c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
