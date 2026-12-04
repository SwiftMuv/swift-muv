import { useI18n } from "@/contexts/I18nContext";

const en = {
  navHow: "How It Works", navFleet: "Fleet & Pricing", navDrive: "Drive with Us", navBusiness: "Business",
  signIn: "Sign In", getQuote: "Get a Quote", myAccount: "My Account", menu: "Menu",
  heroTitle: "On-Demand Moving & Furniture Delivery, Simplified",
  heroSub: "Fast, reliable local moves with a vetted driver at your door — and real-time GPS tracking from pickup to drop-off.",
  badgeInsured: "Insured Drivers", badgeUpfront: "Upfront Pricing", badgeGps: "Live GPS Tracking",
  playGet: "GET IT ON", playStore: "Google Play",
  quoteTitle: "Get your instant price", quotePickup: "Pickup address", quoteDropoff: "Drop-off address",
  quoteVehicle: "Vehicle", quoteSee: "See Instant Price", quoteNote: "No charge until you confirm your booking.",
  fleetTitle: "Fleet & Pricing", fleetSub: "Pick the right size for your load. Every price is shown before you pay.",
  from: "From", select: "Select Vehicle", capacity: "Capacity", idealFor: "Ideal for",
  suvUse: "Single items, bags, boxes and flat-pack furniture", pickupUse: "Studio moves, appliances and bulky items",
  vanUse: "One to two rooms, furniture deliveries", boxUse: "Full apartment or one-bedroom home",
  howTitle: "How It Works",
  step1: "Enter Details & Get Instant Price", step1d: "Add your pickup and drop-off and choose a vehicle. Your price appears instantly.",
  step2: "Match with a Vetted Driver", step2d: "A verified nearby driver accepts. See their name, vehicle and arrival time.",
  step3: "Track Live to Your Door", step3d: "Follow your move on a live map with alerts as your driver gets close.",
  custTitle: "Book a move in 60 seconds", custText: "Upfront prices, verified drivers and live tracking for every move.", custCta: "Book Now",
  drvTitle: "Earn money on your schedule", drvText: "Use your vehicle to earn on SwiftMuv. Go online whenever it suits you.", drvCta: "Drive with Us",
  footBrand: "On-demand moving and furniture delivery across Canada, with upfront pricing and live tracking.",
  quick: "Quick links", services: "Services", drivers: "Drivers", business: "Business", faq: "FAQ",
  legal: "Legal", privacy: "Privacy Policy", terms: "Terms of Service", support: "Support", rights: "All rights reserved.",
};
type Copy = typeof en;

const fr: Copy = {
  navHow: "Fonctionnement", navFleet: "Flotte et tarifs", navDrive: "Devenir chauffeur", navBusiness: "Entreprises",
  signIn: "Connexion", getQuote: "Obtenir un prix", myAccount: "Mon compte", menu: "Menu",
  heroTitle: "Déménagement et livraison de meubles sur demande, simplifiés",
  heroSub: "Des déménagements locaux rapides et fiables avec un chauffeur vérifié — et un suivi GPS en temps réel du départ à l'arrivée.",
  badgeInsured: "Chauffeurs assurés", badgeUpfront: "Prix affichés d'avance", badgeGps: "Suivi GPS en direct",
  playGet: "DISPONIBLE SUR", playStore: "Google Play",
  quoteTitle: "Obtenez votre prix instantané", quotePickup: "Adresse de départ", quoteDropoff: "Adresse d'arrivée",
  quoteVehicle: "Véhicule", quoteSee: "Voir le prix", quoteNote: "Aucun frais avant la confirmation.",
  fleetTitle: "Flotte et tarifs", fleetSub: "Choisissez la bonne taille pour votre chargement. Le prix est affiché avant de payer.",
  from: "À partir de", select: "Choisir ce véhicule", capacity: "Capacité", idealFor: "Idéal pour",
  suvUse: "Articles uniques, sacs, boîtes et meubles en kit", pickupUse: "Studios, électroménagers et objets encombrants",
  vanUse: "Une à deux pièces, livraisons de meubles", boxUse: "Appartement complet ou maison d'une chambre",
  howTitle: "Comment ça marche",
  step1: "Entrez les détails et obtenez un prix", step1d: "Ajoutez départ et arrivée, choisissez un véhicule. Le prix s'affiche aussitôt.",
  step2: "Un chauffeur vérifié accepte", step2d: "Voyez son nom, son véhicule et son heure d'arrivée.",
  step3: "Suivez en direct jusqu'à votre porte", step3d: "Suivez votre déménagement sur une carte en direct avec des alertes.",
  custTitle: "Réservez en 60 secondes", custText: "Prix d'avance, chauffeurs vérifiés et suivi en direct.", custCta: "Réserver",
  drvTitle: "Gagnez de l'argent à votre rythme", drvText: "Utilisez votre véhicule pour gagner avec SwiftMuv.", drvCta: "Devenir chauffeur",
  footBrand: "Déménagement et livraison de meubles sur demande partout au Canada, avec prix d'avance et suivi en direct.",
  quick: "Liens rapides", services: "Services", drivers: "Chauffeurs", business: "Entreprises", faq: "FAQ",
  legal: "Mentions légales", privacy: "Politique de confidentialité", terms: "Conditions d'utilisation", support: "Assistance", rights: "Tous droits réservés.",
};

const es: Copy = {
  navHow: "Cómo funciona", navFleet: "Flota y precios", navDrive: "Conduce con nosotros", navBusiness: "Empresas",
  signIn: "Iniciar sesión", getQuote: "Cotizar", myAccount: "Mi cuenta", menu: "Menú",
  heroTitle: "Mudanzas y entrega de muebles bajo demanda, simplificadas",
  heroSub: "Mudanzas locales rápidas y fiables con un conductor verificado — y seguimiento GPS en tiempo real de origen a destino.",
  badgeInsured: "Conductores asegurados", badgeUpfront: "Precio por adelantado", badgeGps: "Seguimiento GPS en vivo",
  playGet: "DISPONIBLE EN", playStore: "Google Play",
  quoteTitle: "Obtén tu precio al instante", quotePickup: "Dirección de recogida", quoteDropoff: "Dirección de entrega",
  quoteVehicle: "Vehículo", quoteSee: "Ver precio", quoteNote: "Sin cargo hasta confirmar tu reserva.",
  fleetTitle: "Flota y precios", fleetSub: "Elige el tamaño adecuado. El precio se muestra antes de pagar.",
  from: "Desde", select: "Elegir vehículo", capacity: "Capacidad", idealFor: "Ideal para",
  suvUse: "Artículos sueltos, bolsas, cajas y muebles planos", pickupUse: "Estudios, electrodomésticos y objetos voluminosos",
  vanUse: "Una o dos habitaciones, entregas de muebles", boxUse: "Apartamento completo o casa de un dormitorio",
  howTitle: "Cómo funciona",
  step1: "Ingresa los datos y obtén tu precio", step1d: "Añade origen y destino y elige un vehículo. El precio aparece al instante.",
  step2: "Te asignamos un conductor verificado", step2d: "Ve su nombre, vehículo y hora de llegada.",
  step3: "Sigue en vivo hasta tu puerta", step3d: "Sigue tu mudanza en un mapa en vivo con avisos de llegada.",
  custTitle: "Reserva en 60 segundos", custText: "Precios por adelantado, conductores verificados y seguimiento en vivo.", custCta: "Reservar",
  drvTitle: "Gana dinero a tu ritmo", drvText: "Usa tu vehículo para ganar con SwiftMuv.", drvCta: "Conduce con nosotros",
  footBrand: "Mudanzas y entrega de muebles bajo demanda en Canadá, con precios por adelantado y seguimiento en vivo.",
  quick: "Enlaces", services: "Servicios", drivers: "Conductores", business: "Empresas", faq: "Preguntas",
  legal: "Legal", privacy: "Política de privacidad", terms: "Términos del servicio", support: "Soporte", rights: "Todos los derechos reservados.",
};

const COPY: Record<string, Copy> = { en, fr, es };

export const useSiteCopy = () => {
  const { lang } = useI18n();
  return COPY[lang] ?? en;
};
