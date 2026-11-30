// Variables para las pruebas de integración. DATABASE_URL debe apuntar a una base SOLO de pruebas:
// las pruebas borran todos sus datos.
process.env.DATABASE_URL ??= "postgresql://auralight@localhost:5432/auralight_test";
process.env.JWT_ACCESS_SECRET = "prueba-access-secret-0123456789";
process.env.JWT_REFRESH_SECRET = "prueba-refresh-secret-0123456789";
process.env.WEB_ORIGIN = "http://localhost:3000";
process.env.CLOUDINARY_CLOUD_NAME = "demo-auralight";
process.env.CLOUDINARY_API_KEY = "123456";
process.env.CLOUDINARY_API_SECRET = "secreto-de-prueba";
process.env.CLOUDINARY_FOLDER = "auralight";
process.env.CRON_SECRET = "cron-secreto-de-prueba-0123";
process.env.RESEND_API_KEY = "re_prueba_0123456789";
process.env.AVISOS_REMITENTE = "Auralight <avisos@auralight.test>";
process.env.SITIO_URL = "https://tienda.test";
process.env.API_PUBLIC_URL = "https://api.tienda.test";
// Claves VAPID de usar y tirar: se generan en cada corrida, los avisos de prueba nunca salen a internet.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const vapid = (require("web-push") as typeof import("web-push")).generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
process.env.VAPID_SUBJECT = "mailto:pruebas@auralight.co";
