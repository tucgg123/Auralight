import { legal } from "@/lib/config";

/** Contenedor con estilos de lectura para los términos y la política de privacidad. */
export function TextoLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10 pb-6">
      <h1 className="font-display text-3xl text-marfil sm:text-4xl">{titulo}</h1>
      <p className="mt-2 text-xs text-humo">Vigente desde el {legal.vigenteDesde}.</p>
      <div className="mt-8 space-y-4 text-sm leading-relaxed text-marfil/85 [&_a]:text-pavo-claro [&_a]:underline-offset-2 hover:[&_a]:underline [&_h2]:scroll-mt-24 [&_h2]:pt-6 [&_h2]:font-display [&_h2]:text-xl [&_h2]:text-marfil [&_h3]:pt-2 [&_h3]:font-semibold [&_h3]:text-marfil [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_strong]:text-marfil [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}

/** Ficha del responsable: nombre, documento, domicilio y canales de contacto. */
export function DatosResponsable({ whatsapp }: { whatsapp: string }) {
  const telefono = `+${whatsapp.slice(0, 2)} ${whatsapp.slice(2)}`;
  return (
    <ul>
      <li>
        <strong>Responsable:</strong> {legal.responsable}
        {legal.documento && <> ({legal.documento})</>}, que opera la tienda Auralight.
      </li>
      <li>
        <strong>Domicilio:</strong> {legal.domicilio}.
      </li>
      {legal.correo && (
        <li>
          <strong>Correo:</strong> <a href={`mailto:${legal.correo}`}>{legal.correo}</a>
        </li>
      )}
      <li>
        <strong>WhatsApp y teléfono:</strong>{" "}
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
          {telefono}
        </a>
      </li>
    </ul>
  );
}
