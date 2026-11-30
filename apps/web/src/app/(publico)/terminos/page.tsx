import type { Metadata } from "next";
import Link from "next/link";
import { DatosResponsable, TextoLegal } from "@/components/TextoLegal";
import { sitio } from "@/lib/config";

export const metadata: Metadata = {
  alternates: { canonical: "/terminos" },
  title: "Términos y condiciones",
  description: "Condiciones de uso del sitio de Auralight y de compra de sus piezas únicas.",
};

export default function Terminos() {
  return (
    <TextoLegal titulo="Términos y condiciones">
      <p>
        Estos términos explican cómo funciona el sitio de Auralight y las condiciones para comprar nuestras piezas. Al
        navegar el sitio, apartar una pieza o hacer un pedido, aceptas estos términos. Se rigen por las leyes de
        Colombia, en especial el Estatuto del Consumidor (Ley 1480 de 2011) y la Ley 527 de 1999 de comercio
        electrónico.
      </p>

      <h2 id="quienes-somos">1. Quiénes somos</h2>
      <DatosResponsable whatsapp={sitio.whatsapp} />

      <h2 id="piezas">2. Las piezas</h2>
      <ul>
        <li>
          Cada pieza es única: existe una sola vez. Cuando se vende, deja de estar disponible y no se vuelve a fabricar
          igual.
        </li>
        <li>
          Las fotos son de la pieza real. Por la luz y la pantalla de cada dispositivo, el color puede verse un poco
          distinto en persona. La descripción indica el material y el tipo de pieza.
        </li>
        <li>
          Los precios están en pesos colombianos (COP). El costo de envío, si aplica, se informa por WhatsApp antes de
          que confirmes la compra.
        </li>
      </ul>

      <h2 id="apartar">3. Apartar una pieza («Lo quiero») y pedidos del carrito</h2>
      <ul>
        <li>
          Al tocar «Lo quiero» o «Hacer el pedido», la pieza queda apartada para ti por un tiempo corto (normalmente
          30 minutos) mientras nos escribes por WhatsApp. Apartar no tiene costo ni te obliga a comprar.
        </li>
        <li>
          Si no nos escribes en ese tiempo, la pieza vuelve a quedar disponible para otras personas. Si nos escribes,
          la mantenemos apartada mientras acordamos el pago y la entrega.
        </li>
        <li>
          Para que todos tengan oportunidad, limitamos cuántas piezas puede apartar una misma conexión al mismo tiempo,
          y podemos liberar reservas hechas de forma abusiva o automatizada.
        </li>
      </ul>

      <h2 id="compra">4. Cómo se hace la compra</h2>
      <p>
        La compra se cierra por WhatsApp: ahí te confirmamos la disponibilidad, el precio total con envío, el medio de
        pago y el tiempo de entrega. La compra queda hecha cuando confirmas el pedido y se recibe el pago acordado. Si
        por un error evidente el precio publicado no corresponde, te lo diremos antes de cobrar y podrás decidir si
        sigues o no.
      </p>

      <h2 id="retracto">5. Derecho de retracto</h2>
      <p>
        Como la compra se hace a distancia, tienes derecho a retractarte dentro de los cinco (5) días hábiles
        siguientes a la entrega de la pieza (artículo 47 de la Ley 1480 de 2011). Avísanos por WhatsApp dentro de ese
        plazo y devuelve la pieza en las mismas condiciones en que la recibiste, sin uso y con su empaque. Los costos
        de transporte de la devolución corren por tu cuenta. Te devolvemos el dinero pagado, sin descuentos, en un
        máximo de treinta (30) días calendario. El retracto no aplica a piezas hechas por encargo o personalizadas
        según tus indicaciones, ni a aretes que por higiene ya fueron usados.
      </p>

      <h2 id="garantia">6. Garantía</h2>
      <p>
        Todas las piezas tienen la garantía legal de calidad e idoneidad de la Ley 1480 de 2011. Si al comprar no te
        informamos por escrito un término distinto, la garantía es de un (1) año desde la entrega. Si la pieza llega
        con un defecto o falla por calidad, escríbenos con fotos y la repararemos, cambiaremos o, si no es posible, te
        devolveremos el dinero. La garantía no cubre el desgaste normal por uso, ni daños por golpes, contacto con
        agua, perfumes, cremas o químicos, ni por no seguir los cuidados que te indiquemos.
      </p>

      <h2 id="reversion">7. Reversión del pago</h2>
      <p>
        Si pagaste con un medio electrónico (tarjeta, PSE u otro) y fuiste víctima de fraude, la operación no fue
        solicitada, la pieza no llegó o no corresponde a lo pedido, puedes pedir la reversión del pago según el
        artículo 51 de la Ley 1480 de 2011. Avísanos dentro de los cinco (5) días hábiles siguientes a que conociste
        el problema o recibiste la pieza, y avisa también al emisor de tu medio de pago.
      </p>

      <h2 id="uso">8. Uso del sitio</h2>
      <p>Al usar el sitio te comprometes a no:</p>
      <ul>
        <li>Apartar piezas sin intención de comprarlas, o usar programas automáticos para apartar, copiar o recorrer el sitio.</li>
        <li>Intentar entrar al panel de administración o a la información de otras personas.</li>
        <li>Atacar, sobrecargar o intentar dañar el sitio o sus servidores.</li>
        <li>Suscribir correos que no son tuyos a los avisos.</li>
      </ul>
      <p>Podemos bloquear el acceso a quien incumpla estas reglas.</p>

      <h2 id="propiedad">9. Propiedad intelectual</h2>
      <p>
        El nombre Auralight, el logo, las fotos, los diseños de las piezas y los textos del sitio pertenecen a
        Auralight. Puedes compartir los enlaces de las piezas, pero no copiar ni usar las fotos o el logo con fines
        comerciales sin nuestra autorización.
      </p>

      <h2 id="responsabilidad">10. Disponibilidad del sitio</h2>
      <p>
        Hacemos lo posible para que el sitio funcione siempre y la información esté al día, pero puede haber
        interrupciones o algún dato desactualizado (por ejemplo, una pieza que se acaba de vender en una feria). En ese
        caso, lo que te confirmemos por WhatsApp es lo que vale. Nada de esto limita los derechos que te da la ley como
        consumidor.
      </p>

      <h2 id="datos">11. Tus datos personales</h2>
      <p>
        Tratamos tus datos según nuestra <Link href="/privacidad">política de privacidad y tratamiento de datos</Link>,
        que también explica qué guardamos en tu navegador.
      </p>

      <h2 id="pqr">12. Preguntas, quejas y reclamos</h2>
      <p>
        Para cualquier pregunta, queja o reclamo escríbenos por WhatsApp; te respondemos en un máximo de quince (15)
        días hábiles. Si no quedas satisfecho, puedes acudir a la Superintendencia de Industria y Comercio en{" "}
        <a href="https://www.sic.gov.co" target="_blank" rel="noopener noreferrer">
          www.sic.gov.co
        </a>
        .
      </p>

      <h2 id="cambios">13. Cambios a estos términos</h2>
      <p>
        Podemos actualizar estos términos. La versión vigente es la publicada en esta página, con su fecha. Los cambios
        no afectan las compras que ya hiciste.
      </p>
    </TextoLegal>
  );
}
