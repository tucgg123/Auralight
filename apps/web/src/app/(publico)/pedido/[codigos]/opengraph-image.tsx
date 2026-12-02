import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { fotoCloudinary } from "@/lib/formas";
import { formatearPrecio } from "@/lib/formato";
import { piezasDelPedido } from "./datos";

export const alt = "Fotos del pedido en Auralight";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export const revalidate = 300;

/**
 * Vista previa del enlace del pedido en WhatsApp: las fotos de las piezas pedidas (hasta 4),
 * con la cantidad y el total. Así la tienda ve qué piezas son sin abrir el enlace.
 */
export default async function Imagen({ params }: { params: Promise<{ codigos: string }> }) {
  const piezas = await piezasDelPedido((await params).codigos);
  const logo = await readFile(join(process.cwd(), "public/logo-pavo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  const total = piezas.reduce((s, p) => s + p.precio, 0);
  const visibles = piezas.slice(0, 4);
  const lado = visibles.length <= 2 ? 360 : 230;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "radial-gradient(circle at 20% 30%, #0f3a37 0%, #08080a 60%)",
          color: "#f3ede1",
          padding: 60,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 28, letterSpacing: 8, color: "#d4af6a" }}>AURALIGHT</div>
          <div style={{ fontSize: 34, color: "#ecd29a" }}>
            {piezas.length > 0
              ? `${piezas.length} ${piezas.length === 1 ? "pieza" : "piezas"} · ${formatearPrecio(total)}`
              : "Pedido"}
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", gap: 28 }}>
          {visibles.length === 0 && <img src={logoSrc} width={300} height={385} alt="" />}
          {visibles.map((p) => {
            const url = p.imagenes[0];
            return (
              <div key={p.codigo} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                {url ? (
                  <img
                    src={fotoCloudinary(url, lado).replace("f_auto", "f_png")}
                    width={lado}
                    height={lado}
                    alt=""
                    style={{ borderRadius: 28, objectFit: "cover" }}
                  />
                ) : (
                  <div
                    style={{
                      width: lado,
                      height: lado,
                      borderRadius: 28,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "#0f3a37",
                    }}
                  >
                    <img src={logoSrc} width={lado * 0.45} height={lado * 0.58} alt="" />
                  </div>
                )}
                <div style={{ fontSize: 26, color: "#5fd3c6", marginTop: 14 }}>{`#${p.codigo}`}</div>
              </div>
            );
          })}
        </div>
        {piezas.length > visibles.length && (
          <div style={{ display: "flex", justifyContent: "center", fontSize: 26, color: "#a7a3a0" }}>
            {`y ${piezas.length - visibles.length} más`}
          </div>
        )}
      </div>
    ),
    size,
  );
}
