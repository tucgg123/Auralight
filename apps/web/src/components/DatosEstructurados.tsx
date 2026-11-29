import { sitio } from "@/lib/config";
import type { Pieza } from "@/lib/tipos";

/**
 * Datos estructurados (JSON-LD) para que Google entienda la página:
 * puede mostrar precio y si está disponible directamente en los resultados.
 */
function JsonLd({ datos }: { datos: object }) {
  return (
    <script
      type="application/ld+json"
      // "<" se escapa para que un texto con </script> no pueda cerrar la etiqueta.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }}
    />
  );
}

const disponibilidad = {
  DISPONIBLE: "https://schema.org/InStock",
  RESERVADA: "https://schema.org/LimitedAvailability",
  VENDIDA: "https://schema.org/SoldOut",
  OCULTA: "https://schema.org/Discontinued",
} as const;

export function DatosPieza({ pieza }: { pieza: Pieza }) {
  return (
    <JsonLd
      datos={{
        "@context": "https://schema.org",
        "@type": "Product",
        name: pieza.nombre,
        sku: pieza.codigo,
        description: pieza.descripcion || `${pieza.categoria.singular} único de ${pieza.material}.`,
        material: pieza.material,
        category: pieza.categoria.nombre,
        image: pieza.imagenes.length ? pieza.imagenes : [`${sitio.url}/pieza/${pieza.codigo}/opengraph-image`],
        brand: { "@type": "Brand", name: sitio.nombre },
        offers: {
          "@type": "Offer",
          url: `${sitio.url}/pieza/${pieza.codigo}`,
          price: pieza.precio,
          priceCurrency: "COP",
          availability: disponibilidad[pieza.estado],
          itemCondition: "https://schema.org/NewCondition",
        },
      }}
    />
  );
}

export function DatosTienda() {
  return (
    <JsonLd
      datos={{
        "@context": "https://schema.org",
        "@type": "Store",
        name: sitio.nombre,
        description: sitio.descripcion,
        url: sitio.url,
        logo: `${sitio.url}/logo-pavo.png`,
        image: `${sitio.url}/opengraph-image`,
        telephone: `+${sitio.whatsapp}`,
        currenciesAccepted: "COP",
        address: { "@type": "PostalAddress", addressCountry: "CO" },
      }}
    />
  );
}
