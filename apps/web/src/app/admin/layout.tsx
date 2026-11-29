import type { Metadata, Viewport } from "next";
import { RegistrarAppAdmin } from "@/components/admin/AppAdmin";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel Auralight" },
  robots: { index: false, follow: false },
  // App instalable: el manifiesto solo cubre /admin, así la tienda sigue siendo una página normal.
  manifest: "/app-admin/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Auralight", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#08080a",
};

export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RegistrarAppAdmin />
      {children}
    </>
  );
}
