import type { Metadata } from "next";
import Link from "next/link";
import { BotonPreferenciasPrivacidad } from "@/components/AvisoPrivacidad";
import { DatosResponsable, TextoLegal } from "@/components/TextoLegal";
import { legal, sitio } from "@/lib/config";

export const metadata: Metadata = {
  alternates: { canonical: "/privacidad" },
  title: "Política de privacidad y tratamiento de datos",
  description: "Cómo Auralight recoge, usa y protege tus datos personales, y qué guarda en tu navegador.",
};

export default function Privacidad() {
  const canal = legal.correo ? (
    <>
      el correo <a href={`mailto:${legal.correo}`}>{legal.correo}</a> o el WhatsApp de la tienda
    </>
  ) : (
    <>el WhatsApp de la tienda</>
  );

  return (
    <TextoLegal titulo="Política de privacidad y tratamiento de datos personales">
      <p>
        En Auralight respetamos tus datos personales. Esta política explica qué datos recogemos, para qué los usamos,
        con quién los compartimos y cómo puedes conocerlos, corregirlos o pedir que los borremos. Se rige por la Ley
        1581 de 2012, el Decreto 1377 de 2013 (incorporado en el Decreto 1074 de 2015) y demás normas colombianas de
        protección de datos personales (habeas data).
      </p>

      <h2 id="responsable">1. Quién es el responsable</h2>
      <DatosResponsable whatsapp={sitio.whatsapp} />

      <h2 id="datos">2. Qué datos recogemos y para qué</h2>
      <p>Recogemos lo mínimo necesario. No pedimos crear una cuenta ni vendemos tus datos.</p>
      <ul>
        <li>
          <strong>Tu correo, si te suscribes a los avisos de piezas nuevas.</strong> Lo usamos únicamente para
          enviarte un correo cuando subamos piezas nuevas y para confirmar tu suscripción. Te puedes dar de baja con
          el enlace que trae cada correo.
        </li>
        <li>
          <strong>Los datos que nos des por WhatsApp al comprar</strong> (por ejemplo, tu nombre, teléfono y dirección
          de envío). Los usamos para atender tu pedido, coordinar el pago y la entrega, atender garantías y cumplir
          obligaciones legales. Esa conversación también queda sujeta a la política de privacidad de WhatsApp (Meta).
        </li>
        <li>
          <strong>Un código anónimo derivado de tu conexión</strong> cuando apartas una pieza con «Lo quiero» o haces
          un pedido desde el carrito. No guardamos tu dirección IP: guardamos una huella cifrada de un solo sentido
          que sirve solo para evitar que una misma conexión aparte todo el catálogo. Se conserva con la reserva.
        </li>
        <li>
          <strong>Registros técnicos</strong> que generan automáticamente nuestros proveedores de servidores (como la
          dirección IP y el navegador en cada visita), por seguridad y para corregir errores. Los conservan por pocos
          días.
        </li>
      </ul>
      <p>
        No recogemos datos sensibles ni datos de niñas, niños o adolescentes. Si eres menor de edad, pide a tu madre,
        padre o acudiente que haga la compra o la suscripción.
      </p>

      <h2 id="autorizacion">3. Tu autorización</h2>
      <p>
        Al marcar la casilla de autorización y confirmar tu correo con el enlace que te enviamos, nos das tu
        autorización previa, expresa e informada para tratar tu correo con la finalidad descrita. Para los datos que
        nos compartes por WhatsApp al comprar, la autorización es tu decisión de escribirnos y hacer el pedido. Puedes
        retirar tu autorización en cualquier momento.
      </p>

      <h2 id="proveedores">4. Con quién compartimos tus datos</h2>
      <p>
        No vendemos ni alquilamos tus datos. Para que la tienda funcione usamos proveedores que guardan o procesan
        datos por cuenta nuestra (encargados del tratamiento), con servidores que pueden estar fuera de Colombia,
        principalmente en Estados Unidos y la Unión Europea:
      </p>
      <ul>
        <li>Vercel (alojamiento del sitio web).</li>
        <li>Render y Neon (servidor y base de datos de la tienda).</li>
        <li>Cloudinary (fotos de las piezas).</li>
        <li>Resend (envío de los correos de avisos).</li>
        <li>WhatsApp, de Meta (atención y cierre de las compras).</li>
      </ul>
      <p>
        Al aceptar esta política autorizas esa transmisión internacional, que hacemos solo con proveedores que cuentan
        con medidas de seguridad adecuadas. También entregaremos datos a una autoridad cuando la ley lo exija.
      </p>

      <h2 id="derechos">5. Tus derechos</h2>
      <p>Como titular de los datos tienes derecho a:</p>
      <ul>
        <li>Conocer, actualizar y corregir tus datos.</li>
        <li>Pedir prueba de la autorización que nos diste.</li>
        <li>Saber qué uso le hemos dado a tus datos.</li>
        <li>Revocar la autorización o pedir que borremos tus datos, cuando no haya un deber legal de conservarlos.</li>
        <li>Acceder gratis a tus datos.</li>
        <li>
          Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) después de haber hecho tu consulta o
          reclamo con nosotros.
        </li>
      </ul>

      <h2 id="como-ejercerlos">6. Cómo hacer una consulta o un reclamo</h2>
      <p>
        Escríbenos por {canal}, diciendo tu nombre, el correo o teléfono relacionado y lo que necesitas. Atendemos las{" "}
        <strong>consultas</strong> en un máximo de 10 días hábiles y los <strong>reclamos</strong> (corregir, borrar o
        revocar) en un máximo de 15 días hábiles. Si necesitamos más tiempo, te avisaremos antes de que se cumpla el
        plazo, como lo permite la ley. Para dejar de recibir correos basta con el enlace «Dejar de recibir avisos» de
        cualquier correo.
      </p>

      <h2 id="seguridad">7. Seguridad y conservación</h2>
      <p>
        Protegemos tus datos con conexiones cifradas (HTTPS), acceso restringido con contraseña al panel de
        administración, límites contra intentos abusivos y proveedores con estándares de seguridad reconocidos.
        Guardamos tu correo mientras sigas suscrito; si te das de baja, dejamos de escribirte de inmediato. Los datos
        de las compras se conservan el tiempo que exijan las normas contables y tributarias.
      </p>

      <h2 id="cookies">8. Cookies y almacenamiento en tu navegador</h2>
      <p>
        El sitio <strong>no usa cookies de publicidad, analítica ni rastreo</strong>, y no te muestra anuncios. Esto es
        lo único que guardamos en tu navegador:
      </p>
      <div className="overflow-x-auto rounded-xl border border-borde">
        <table className="w-full min-w-[32rem] text-left text-xs">
          <thead className="bg-grafito text-marfil">
            <tr>
              <th className="p-3 font-semibold">Qué</th>
              <th className="p-3 font-semibold">Para qué</th>
              <th className="p-3 font-semibold">Tipo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borde">
            <tr>
              <td className="p-3">Tu elección de privacidad</td>
              <td className="p-3">Recordar si aceptaste o no, para no preguntarte en cada página.</td>
              <td className="p-3">Necesario · almacenamiento local</td>
            </tr>
            <tr>
              <td className="p-3">Tu reserva en curso</td>
              <td className="p-3">
                Si apartas una pieza, recordar que la apartaste tú (un código aleatorio y los datos de la pieza), para
                que al volver puedas seguir con el pedido o cancelarlo. Se borra cuando la reserva termina.
              </td>
              <td className="p-3">Necesario · almacenamiento local</td>
            </tr>
            <tr>
              <td className="p-3">Carrito y lista de deseos</td>
              <td className="p-3">
                Que las piezas que guardaste sigan ahí al recargar o volver otro día. Solo queda en tu dispositivo.
              </td>
              <td className="p-3">Funcional · almacenamiento local · desactivable</td>
            </tr>
            <tr>
              <td className="p-3">Sesión del panel de administración</td>
              <td className="p-3">Solo para quien administra la tienda e inicia sesión. Los clientes no la reciben.</td>
              <td className="p-3">Necesario · cookie segura</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Si desactivas el almacenamiento funcional, el carrito y la lista de deseos siguen funcionando mientras tengas
        la página abierta y se borran al cerrarla. Las fotos de las piezas se cargan desde Cloudinary, que recibe
        datos técnicos de la conexión para entregarlas.
      </p>
      <p>
        <BotonPreferenciasPrivacidad className="rounded-full border border-borde px-5 py-2.5 text-sm text-marfil hover:border-oro">
          Cambiar mis preferencias de privacidad
        </BotonPreferenciasPrivacidad>
      </p>

      <h2 id="cambios">9. Cambios a esta política</h2>
      <p>
        Si cambiamos esta política de forma importante, lo publicaremos en esta página y, si estás suscrito, te
        avisaremos por correo antes de aplicar el cambio. Lee también nuestros{" "}
        <Link href="/terminos">términos y condiciones</Link>.
      </p>
    </TextoLegal>
  );
}
