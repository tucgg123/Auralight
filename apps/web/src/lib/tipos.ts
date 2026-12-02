export type EstadoPieza = "DISPONIBLE" | "RESERVADA" | "VENDIDA" | "OCULTA";

/** A quién va dirigida una pieza. */
export type Publico = "HOMBRE" | "MUJER" | "UNISEX";

export type Acento = "esmeralda" | "zafiro" | "rubi" | "oro" | "onix" | "perla";

export type Forma = "anillo" | "manilla" | "collar" | "aretes" | "cadena";

export interface Categoria {
  slug: string;
  nombre: string;
  /** Nombre en singular para el mensaje de WhatsApp ("quiero el anillo…") */
  singular: string;
  articulo: string;
}

export interface Pieza {
  codigo: string;
  nombre: string;
  categoria: Categoria;
  material: string;
  /** Pesos colombianos, entero sin decimales */
  precio: number;
  descripcion: string;
  estado: EstadoPieza;
  /** Fecha ISO hasta la que está apartada. null si no está reservada o si la reserva no vence. */
  reservadaHasta?: string | null;
  publico: Publico;
  /** URLs de Cloudinary, la primera es la principal. Vacío = se muestra una ilustración. */
  imagenes: string[];
  /** Color de la ilustración cuando no hay foto */
  acento: Acento;
  /** Fecha ISO de publicación */
  creadaEn: string;
  /** Fecha ISO de venta, solo si estado = VENDIDA */
  vendidaEn?: string | null;
}

export interface Feria {
  id: string;
  nombre: string;
  lugar: string;
  /** Fecha ISO (día) */
  fecha: string;
  horario?: string | null;
  /** true si es un dato inventado para la demo */
  ejemplo?: boolean;
}

/** Pieza dentro de un combo (lo justo para mostrarla y armar el mensaje de WhatsApp). */
export interface PiezaDeCombo {
  codigo: string;
  nombre: string;
  precio: number;
  estado: EstadoPieza;
  categoria: Categoria;
  /** URL de Cloudinary de la foto principal, o null. */
  foto: string | null;
  acento: Acento;
}

export interface Promocion {
  id: string;
  /** COMBO: varias piezas juntas por un precio. PROMO: oferta libre (descuento, 2x1…). */
  tipo: "COMBO" | "PROMO";
  titulo: string;
  descripcion: string;
  /** Precio del combo o la promo. null = sin precio fijo. */
  precio: number | null;
  /** Lo que costarían las piezas por separado. null si no tiene piezas. */
  precioNormal: number | null;
  /** Foto propia. Sin ella se muestran las fotos de las piezas. */
  imagen: string | null;
  /** Último día en que se muestra (ISO). */
  venceEn: string | null;
  piezas: PiezaDeCombo[];
  ejemplo?: boolean;
}

export interface Publicacion {
  slug: string;
  titulo: string;
  resumen: string;
  /** Solo en el detalle. Una línea en blanco separa los párrafos. */
  contenido?: string;
  imagen: string | null;
  /** Fecha ISO */
  publicadaEn: string;
  ejemplo?: boolean;
}
