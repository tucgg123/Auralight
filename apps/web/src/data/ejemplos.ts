/**
 * Datos de ejemplo. Se usan cuando no hay API configurada (API_URL vacío),
 * por ejemplo en la demo o al trabajar solo en el diseño.
 */
import { acentoDeCodigo } from "@/lib/formas";
import type { Acento, Categoria, Feria, Pieza, Promocion, Publicacion } from "@/lib/tipos";

export const categoriasEjemplo: Categoria[] = [
  { slug: "anillos", nombre: "Anillos", singular: "anillo", articulo: "el" },
  { slug: "manillas", nombre: "Manillas", singular: "manilla", articulo: "la" },
  { slug: "collares", nombre: "Collares", singular: "collar", articulo: "el" },
  { slug: "cadenas", nombre: "Cadenas", singular: "cadena", articulo: "la" },
  { slug: "aretes", nombre: "Aretes", singular: "par de aretes", articulo: "el" },
];

type PiezaCruda = Omit<Pieza, "categoria" | "imagenes" | "acento" | "publico"> & {
  categoria: string;
  acento?: Acento;
  publico?: Pieza["publico"];
};

const piezasCrudas: PiezaCruda[] = [
  {
    codigo: "C-021",
    nombre: "Collar Punto de Luz",
    categoria: "collares",
    material: "Acero inoxidable con circón",
    precio: 32000,
    descripcion:
      "Cadena delgada con un dije de circón en forma de gota. Sencillo, lindo y va con todo: de diario o para una salida.",
    estado: "DISPONIBLE",
    acento: "perla",
    creadaEn: "2026-11-24",
  },
  {
    codigo: "C-020",
    nombre: "Collares Cósmicos (pareja)",
    categoria: "collares",
    material: "Acero dorado con imán",
    precio: 45000,
    descripcion:
      "Dos collares con astronautas que se unen por un corazón imantado. Para regalar uno y quedarse con el otro: amores tan grandes como galaxias.",
    estado: "DISPONIBLE",
    acento: "oro",
    creadaEn: "2026-11-22",
  },
  {
    codigo: "A-042",
    publico: "HOMBRE",
    nombre: "Anillo Negro Mate",
    categoria: "anillos",
    material: "Acero inoxidable negro",
    precio: 18000,
    descripcion:
      "Anillo de líneas limpias en negro mate. Esencial para él, resistente al agua y al uso diario.",
    estado: "DISPONIBLE",
    acento: "onix",
    creadaEn: "2026-11-20",
  },
  {
    codigo: "M-013",
    nombre: "Manilla Telaraña",
    categoria: "manillas",
    material: "Hilo trenzado y dije de acero",
    precio: 15000,
    descripcion:
      "Manilla de hilo trenzado a mano con un dije de telaraña en acero. Ajustable con nudo corredizo.",
    estado: "DISPONIBLE",
    acento: "rubi",
    creadaEn: "2026-11-18",
  },
  {
    codigo: "C-019",
    publico: "MUJER",
    nombre: "Collar Corazón Rubí",
    categoria: "collares",
    material: "Aleación plateada con cristal",
    precio: 28000,
    descripcion: "Dije de corazón con cristal rojo y un moño delicado en la parte superior.",
    estado: "DISPONIBLE",
    acento: "rubi",
    creadaEn: "2026-11-15",
  },
  {
    codigo: "A-041",
    publico: "MUJER",
    nombre: "Anillo Serpiente Esmeralda",
    categoria: "anillos",
    material: "Baño de oro con cristales verdes",
    precio: 25000,
    descripcion:
      "Anillo abierto en forma de serpiente con cristales color esmeralda. Ajustable a varias tallas.",
    estado: "DISPONIBLE",
    acento: "esmeralda",
    creadaEn: "2026-11-12",
  },
  {
    codigo: "R-007",
    publico: "MUJER",
    nombre: "Aretes Gota Zafiro",
    categoria: "aretes",
    material: "Acero inoxidable con cristal azul",
    precio: 22000,
    descripcion: "Aretes colgantes en forma de gota con cristal azul profundo, como la pluma del pavo real.",
    estado: "DISPONIBLE",
    acento: "zafiro",
    creadaEn: "2026-11-10",
  },
  {
    codigo: "K-005",
    publico: "HOMBRE",
    nombre: "Cadena Eslabón Cubano",
    categoria: "cadenas",
    material: "Acero inoxidable dorado",
    precio: 38000,
    descripcion: "Cadena de eslabón cubano de 4 mm, 50 cm de largo. No se oscurece con el agua.",
    estado: "DISPONIBLE",
    acento: "oro",
    creadaEn: "2026-11-08",
  },
  {
    codigo: "C-018",
    nombre: "Collar Luna",
    categoria: "collares",
    material: "Acero dorado con esmalte azul",
    precio: 26000,
    descripcion: "Dije de media luna en esmalte azul noche con una pequeña estrella.",
    estado: "RESERVADA",
    acento: "zafiro",
    creadaEn: "2026-11-05",
  },
  {
    codigo: "M-012",
    nombre: "Manilla Hilo Azul Marino",
    categoria: "manillas",
    material: "Hilo encerado trenzado",
    precio: 12000,
    descripcion: "Manilla tejida a mano en azul marino, cierre ajustable. Unisex.",
    estado: "DISPONIBLE",
    acento: "zafiro",
    creadaEn: "2026-11-02",
  },
  {
    codigo: "A-040",
    nombre: "Anillo Turquesa",
    categoria: "anillos",
    material: "Acero plateado con piedra turquesa",
    precio: 24000,
    descripcion: "Anillo con piedra turquesa ovalada y engaste trabajado.",
    estado: "DISPONIBLE",
    acento: "esmeralda",
    creadaEn: "2026-10-28",
  },
  {
    codigo: "R-006",
    publico: "MUJER",
    nombre: "Aretes Argolla Dorada",
    categoria: "aretes",
    material: "Acero con baño de oro",
    precio: 20000,
    descripcion: "Argollas medianas de acabado brillante. Livianas para usar todo el día.",
    estado: "DISPONIBLE",
    acento: "oro",
    creadaEn: "2026-10-25",
  },
  // Vendidas
  {
    codigo: "C-017",
    nombre: "Collar Sol",
    categoria: "collares",
    material: "Acero dorado",
    precio: 26000,
    descripcion: "Dije de sol radiante en acero dorado.",
    estado: "VENDIDA",
    acento: "oro",
    creadaEn: "2026-10-10",
    vendidaEn: "2026-10-14",
  },
  {
    codigo: "C-016",
    publico: "MUJER",
    nombre: "Collar Rosa Plateada",
    categoria: "collares",
    material: "Aleación plateada",
    precio: 24000,
    descripcion: "Dije de rosa de tallo largo.",
    estado: "VENDIDA",
    acento: "perla",
    creadaEn: "2026-09-30",
    vendidaEn: "2026-10-03",
  },
  {
    codigo: "M-011",
    nombre: "Manilla Telaraña Roja",
    categoria: "manillas",
    material: "Hilo trenzado y dije de acero",
    precio: 15000,
    descripcion: "Manilla de hilo rojo con dije de telaraña.",
    estado: "VENDIDA",
    acento: "rubi",
    creadaEn: "2026-09-15",
    vendidaEn: "2026-09-18",
  },
  {
    codigo: "A-039",
    publico: "HOMBRE",
    nombre: "Anillo Negro Liso",
    categoria: "anillos",
    material: "Acero inoxidable negro",
    precio: 18000,
    descripcion: "Anillo liso negro mate de 6 mm.",
    estado: "VENDIDA",
    acento: "onix",
    creadaEn: "2026-09-10",
    vendidaEn: "2026-09-18",
  },
];

export const feriasEjemplo: Feria[] = [
  {
    id: "cuc-connections-2026",
    nombre: "Feria de Emprendimiento CUC Connections",
    lugar: "Cafetería Central (Zona Coworking), Universidad de la Costa",
    fecha: "2026-09-18",
    horario: "9:00 a. m. – 4:00 p. m.",
  },
  {
    id: "navidad-2026",
    nombre: "Feria Navideña de Emprendedores",
    lugar: "Lugar por confirmar",
    fecha: "2026-12-12",
    horario: "10:00 a. m. – 6:00 p. m.",
    ejemplo: true,
  },
  {
    id: "enero-2027",
    nombre: "Mercado de Emprendimiento de Enero",
    lugar: "Lugar por confirmar",
    fecha: "2027-01-23",
    horario: "9:00 a. m. – 5:00 p. m.",
    ejemplo: true,
  },
];


export const piezasEjemplo: Pieza[] = piezasCrudas.map((p) => ({
  ...p,
  publico: p.publico ?? "UNISEX",
  categoria: categoriasEjemplo.find((c) => c.slug === p.categoria)!,
  imagenes: [],
  acento: p.acento ?? acentoDeCodigo(p.codigo),
}));

function piezasDeCombo(...codigos: string[]) {
  return codigos.map((codigo) => {
    const p = piezasEjemplo.find((x) => x.codigo === codigo)!;
    return {
      codigo: p.codigo,
      nombre: p.nombre,
      precio: p.precio,
      estado: p.estado,
      categoria: p.categoria,
      foto: p.imagenes[0] ?? null,
      acento: p.acento,
    };
  });
}

const promocionesCrudas: Promocion[] = [
  {
    id: "combo-punto-de-luz",
    tipo: "COMBO",
    titulo: "Combo Punto de Luz",
    descripcion: "Collar y aretes que combinan, juntos con descuento. Perfecto para regalar en diciembre.",
    precio: 48000,
    precioNormal: null,
    imagen: null,
    venceEn: null,
    piezas: piezasDeCombo("C-021", "R-006"),
    ejemplo: true,
  },
  {
    id: "combo-manillas",
    tipo: "COMBO",
    titulo: "Dúo de manillas",
    descripcion: "Dos manillas para llevar juntas o compartir con tu mejor amiga.",
    precio: 24000,
    precioNormal: null,
    imagen: null,
    venceEn: null,
    piezas: piezasDeCombo("M-013", "M-012"),
    ejemplo: true,
  },
  {
    id: "promo-envio",
    tipo: "PROMO",
    titulo: "Envío gratis en Barranquilla",
    descripcion: "Por compras desde $60.000 te llevamos el pedido sin costo. Escríbenos para coordinar.",
    precio: null,
    precioNormal: null,
    imagen: null,
    venceEn: "2026-12-31",
    piezas: [],
    ejemplo: true,
  },
];

export const promocionesEjemplo: Promocion[] = promocionesCrudas.map((p) => ({
  ...p,
  precioNormal: p.piezas.length ? p.piezas.reduce((s, x) => s + x.precio, 0) : null,
}));

export const publicacionesEjemplo: Publicacion[] = [
  {
    slug: "como-cuidar-tus-piezas",
    titulo: "Cómo cuidar tus piezas para que duren",
    resumen: "Tres hábitos sencillos para que tus anillos, collares y aretes brillen como el primer día.",
    contenido:
      "Cada pieza de Auralight es única, así que vale la pena cuidarla.\n\nGuárdala sola, en una bolsita o en su caja, para que no se raye con otras. Quítatela antes de bañarte, ir a la piscina o hacer ejercicio. Y aplícate el perfume y la crema antes de ponértela, no después.\n\nSi se opaca, límpiala con un paño suave y seco. ¿Tienes dudas con una pieza en particular? Escríbenos por WhatsApp.",
    imagen: null,
    publicadaEn: "2026-11-28T15:00:00.000Z",
    ejemplo: true,
  },
  {
    slug: "regalos-de-navidad",
    titulo: "Ideas de regalo para esta Navidad",
    resumen: "Combos listos para regalar y piezas que no va a tener nadie más.",
    contenido:
      "Este diciembre armamos combos de collar y aretes, y dúos de manillas para compartir. Los encuentras en la sección de promos.\n\nComo cada pieza existe una sola vez, tu regalo va a ser de verdad único. Si te gusta algo, pídelo pronto: cuando se vende, no vuelve.",
    imagen: null,
    publicadaEn: "2026-12-01T15:00:00.000Z",
    ejemplo: true,
  },
];
