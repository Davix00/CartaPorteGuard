/**
 * Palabras bien escritas que el catálogo del SAT no trae: la ortografía nunca
 * las cambia por otra que se les parezca («Bimbo» no es «biombo», «Dico» no es
 * «disco»). No dicen qué es el artículo; solo se dejan como están.
 */

/** Marcas y tiendas que se escriben en una factura mexicana. */
const MARCAS = `
bimbo lala alpura marinela barcel sabritas gamesa cuetara herdez jumex boing bonafont epura ciel penafiel jarritos corona modelo tecate victoria indio pacifico negra bohemia superior carta heineken
maseca minsa selecta nutrioli capullo mazola patrona verde valle morelos sultana isadora valentina tamazula buffalo costena clemente jacques mccormick hellmanns knorr maggi rosa blanca nescafe dolca legal garat
abuelita ibarra choco milk nesquik cholula tajin karo aunt jemima dolores tuny calmex nair fud zwan kir sanrafael bafar sukarne pilgrims bachoco tyson gruma danone yoplait oikos nestle carnation clavel lyncott esmeralda
kelloggs quaker kellogs nabisco oreo emperador ricolino hershey ferrero kinder turin larin vero sonrics delmonte zulka splenda chantilly gloria eugenia primavera iberia
colgate oral crest palmolive zote ariel ace foca roma salvo axion downy ensueno suavitel vel persil tide fabuloso pinol cloralex clorox lysol harpic windex ajax brasso scotch brite petalo regio suavel kleenex elite charmin cottonelle huggies pampers kbb bbtips tena saba kotex always
head shoulders pantene sedal elvive savile caprice rexona axe dove nivea ponds lubriderm gillette schick loreal maybelline avon natura jafra fuller arabela asepxia cicatricure
bayer pfizer roche novartis sanofi glaxo merck takeda bago mavi genomma liomont pisa silanes sophia chinoin similares armstrong senosiain psicofarma teva sandoz tempra tylenol advil aspirina pepto bismol alka seltzer vick dolex cafiaspirina
mabe whirlpool samsung hisense daewoo panasonic sony toshiba sharp philips oster hamilton beach taurus koblenz easy acros maytag frigidaire midea hyundai haier winia vitrex tfal ekco vasconia cinsa turmix nutribullet ninja black decker lasko birtman
apple motorola xiaomi huawei honor oppo realme nokia alcatel zte lenovo acer asus epson canon brother kingston logitech steren steelseries intel nvidia ryzen adata sandisk cisco tplink ubiquiti hikvision dahua
truper pretul urrea stanley dewalt makita bosch milwaukee craftsman surtek foy volteck fiero infra lincoln hyster yale toyota crown bobcat festo parker siemens schneider square condumex indiana viakon argos abb allen bradley
cemex tolteca apasco moctezuma cruz azul fester comex berel sayer osel prisa rotoplas helvex interceramic vitromex dica porcelanite usg panel rey ternium villacero deacero hylsa tisa resistol sista pritt kola loka sika crest niasa perdura
levis cider shein temu wrangler furor yazbek optima dickies nike adidas puma reebok charly pirma panam converse vans skechers flexi andrea cuadra caborca coqueta dogi carnival ilusion vicky form berlei zara bershka ermenegildo milano vianney intima colap providencia concord
dico elektra coppel liverpool sears walmart soriana chedraui costco famsa troncoso placencia hermanos vazquez restonic sealy simmons selther america spring air luuna ikea lifetime
scribe norma bic pelikan maped barrilito azor berol mirado faber castell sharpie crayola stabilo acme pegaso kyma estrella baco janel tuk navitek
pemex mobil shell chevron gulf total repsol castrol quaker state valvoline pennzoil roshfrans akron bardahl motul gonher lth duralast prestone interstate optima
nissan honda mazda volkswagen seat hino foton jac italika bajaj yamaha suzuki kawasaki vento benotto mercurio bimex huffy voit molten wilson spalding rawlings everlast mattel barbie fisher price hasbro lego playmobil
purina pedigree whiskas dogchow nucan ganador eukanuba royal canin felix minino bayticol syngenta corteva basf monsanto fmc yara cosmocel cargill malta
zebra oxford printaform kimberly clark dupont dow pq fermont meyer reproquifin alquimia cydsa mexichem axalta ppg sherwin williams dart reyma tetra pak smurfit titan biopappel zurich
tork gonzalez garcia hernandez lopez martinez rodriguez perez sanchez ramirez guadalupe jalisco monterrey mexico puebla toluca queretaro guanajuato veracruz sonora sinaloa chihuahua michoacan oaxaca yucatan tabasco morelia tijuana
siga bans unimount poly mission driscoll driscolls schein torrey vinimex cetto alcoa teka versa maya levi levis ban unigas orfire corelle anchor pyrex rubbermaid sterilite cuisinart kitchenaid braun rowenta philco hitachi carrier trane mirage lennox york rheem bosch hella osram tecnolite volteck
wd loctite permatex molykote bardahl lucas chevron delo rimula urania mystik tellus rando
domino montana sidral mundet manzanita sangria senorial electrolit pedialyte powerade gatorade vive monster boost
paccar mansfield hyva hyundai kia renault peugeot fiat ram dodge jeep chrysler audi bmw mitsubishi subaru toyota lexus acura infiniti
`;

/** Palabras de factura y de uso diario: verbos, calificativos, tallas y trámites. */
export const COMUNES = `
abierto abierta ademas adicional agotado ahora alto alta amplio ancha ancho anejo antes apilable aproximado aproximadamente armado armada articulos asignacion asorted assorted autorizado baja barato basico basica bonito bonita bueno buena caducidad
calidad cantidad caro central chicos cincuenta clasico clasica cliente color colores comodo completo completa compra compras concentrado condicion con contado contra credito cuarenta cuatro cuidado decorado decorada delgado delgada desarmado descuento
descripcion deslactosada deslactosado diario diferente directo disponible diversos docena doce doble doblez economico economica embarque empacado empaque encargo entero entera entrega envio envios especial especiales especificacion estampado estilo etapa eventual
exclusivo exhibicion exportacion extra factura familiar fecha ferial fina fino finos flete folio frio fria fragil fuerte garantia gastos genuino gigante grado grandes gratis guia hechizo hoja horario hombre importado importadora incluido incluye individual infantil integral
invierno jumbo junior juvenil kilo kilos lavado ligero ligera linea litro litros local lote lotes maduro maduros maestro magna matrimonial mayoreo mediano mediana medio menudeo menor mercado mexicana mexicano mezcla minimo mitad mixto modelo moderno moderna moreno
muestra nacional natural navidad noche normal nueve numero ocho oferta oficial once orden origen original otro otros paquete pares pedido peso petit planta porcion precio premium presentacion primera primavera privado producto promocion propio provisional proveedor publico
quince rebaja recibo referencia regalo regalia regular remate remision renta reserva reservado retornable retorno rustico rustica saldo segunda seleccion selecto semana semi sencillo sencilla serie servicio siete sobrante solicitud sucursal suelto suelta sugerido super surtido surtida
tamano tarde temporada tercera termino ticket tienda tiendas tinto toda todo todos tono trabajo traspaso transferencia transporte transportes traslado treinta tres turno unico unica unidad unidades unitalla urgente usado usada valor variado varios vendido venta ventas verano verdes vigencia vintage voluntad
almacen almacenes bodega comercial comercializadora distribuidor distribuidora empresa fabrica fabricante grupo industrias ingenio negocio renta sociedad taller
mezclilla tapiceria capeado caoba parota encino roble cedro laminado minimalista antiadherente recocido satinado mate brillante blackout matizado plisado bordado cromado ahumado marinada marinado adobado adobada empanizado natural bebible griego
autotanque hass saladette cherry roma kernel rayada marqueta vena full doble sencilla torton planchado confeccion maquilado calzada calzado bolsas etiquetado
arpilla reja manojo ramo gajo tramo atado plaza cargo cargos bajio escama escamas hojuelas unisex abarrote abarrotes calidra germinadora relevadora tejado mision hechura rayado rayada floreado liso vaporera charola charolas
nochebuena quinceanera graduacion boda bautizo comunion disfraces mariachi charro charra ranchero ranchera artesanal casero casera tradicional gourmet organico vegano light zero deslactosado descremado descremada semidescremada pasteurizado
ovalado cuadrado rectangular redondo angosto angosta hondo honda profundo ajustable plegable portatil inalambrico alambrico recargable giratorio giratoria reclinable apilables extensible telescopico telescopica reversible lavable desechables reusable resistente
antiderrapante antirreflejante antibacterial antiadherentes antioxidante impermeables transparente opaco translucido fosforescente fluorescente metalizado niquelado pavonado templado fundido forjado troquelado soldado roscado roscada
bifasico trifasico monofasico digital analogico automatico automatica manual semiautomatico programable compatible interno interna externo externa frontal lateral central doble triple cuadruple
clave claves consignado consignatario destinatario remitente cotizacion ordenes nota notas anexo adjunto certificado permiso placas operador chofer ruta viaje viajes maniobra maniobras custodia seguro aduana arancel fraccion
abrasivo adhesiva aromatico corrosivo inflamable toxico soluble insoluble liquido liquida solido solida gaseoso granulado granulada pulverizado cristalizado crudo cruda cocido cocida tostado tostada molido molida picado picada rebanado rebanada deshebrada pelado pelada
guero manzano perico habanero ataulfo tommy manila criollo criolla bola saladet hidroponico
hogar oficina cocina bano recamara cochera azotea banqueta barda patio terraza alberca escuela hospital restaurante hotel taqueria panaderia tortilleria
`;

/** Palabras en inglés de empaques y manifiestos que el glosario no traduce. */
const INGLES = `
bubble bubbles bucket buckets carboy carboys clamshell clamshells reflective solution sulfuric hydrochloric memory expres express alpha beam seat seats cannon machine machines machinery wheel wheels tray trays sleeve sleeves liner liners sheet sheets
stretch wrap shrink film foam rubber metal steel brass iron copper nickel chrome silver gold black white green blue yellow orange purple brown grey gray pink large medium small extra heavy light duty hand made mexico china assembly spare parts part unit units
model serial number brand type grade size color weight gross tare dozen pair pairs each per pack packed loose grade food industrial commercial household premium deluxe classic original regular slim fit wash smart plus mini micro ultra power turbo energy sport
team star king queen royal gold golden sun moon home garden kitchen bath living room power tools tool hardware cleaning care health beauty fashion style shop store market center group company corp
`;

/** Palabras de factura que el catálogo no trae y a las que sí se corrige («hindustrial», «bufete»): además de las de arriba. */
export const TAMBIEN_SE_CORRIGE = `
vaquera vaquero vaqueras vaqueros bufet bufete buffet industrial reforzado reforzada acolchado acolchada prensado prensada compactado compactada triturado reciclado recuperado demolicion cantaloupe persa morado morada tapizado tapizada
multigrado sintetico estructural corrugado corrugada sulfatada sulfatado sellada sellado sistemico sistemica optico optica continuo continua concentrado concentrada galvanizado galvanizada acanalado acanalada hidraulico hidraulica electrico electrica industriales comerciales naturales premium
`;

/** Palabras cortas: la ortografía no alcanza a corregirlas por sí solas, y así se escriben mal («rez», «toz», «gaz»). */
export const CORTAS_COMUNES = 'sal res tos gas ajo cal ron pan uva luz pvc pet vino rin'.split(' ');

/** Escritas así son otra palabra o una errata del propio catálogo, pero junto a estas dicen otra cosa. */
export const CONFUNDIDAS: readonly [RegExp, string][] = [
  [/\bcemilla(s?)\b/g, 'semilla$1'],
  [/\bpbc\b/g, 'pvc'],
  [/\baros(?= (?:super extra|integral|basmati|jazmin|precocido|morelos|grano|blanco entero))/g, 'arroz'],
  [/\btuvo(s?)\b/g, 'tubo$1'],
  [/\bbase vox\b/g, 'base box'],
  [/\bmousse(?= (?:optico|inalambrico|gamer|usb|para (?:pc|computadora|laptop)))/g, 'mouse'],
  [/\bwd40\b/g, 'wd 40'],
  [/\brefri(s?)\b/g, 'refrigerador'],
  [/\boya(s?)(?= (?:de (?:presion|barro|peltre|aluminio|acero)|expres|arrocera|electrica))/g, 'olla$1'],
  [/(?<=[a-z] )deacero\b/g, 'de acero'],
  [/(?<!alga )\bdulse(s?)\b/g, 'dulce$1'],
  [/\bh?us[bv]\b/g, 'usb'],
  [/\bcamara wev\b/g, 'camara web'],
  [/\bmaya(?= (?:electro|ciclonica|sombra|mosquiter|metalica|galvaniz|de (?:acero|alambre)))/g, 'malla'],
  [/\bloza(?= (?:prefabricad|de (?:concreto|cemento)|aligerad))/g, 'losa'],
  [/\bbovina(?= de (?:papel|acero|lamina|plastic|polietileno|cable|alambre|ignicion|encendido))/g, 'bobina'],
  [/\bliga(s?)(?= (?:al agua|de agua|para madera|para metal))/g, 'lija$1'],
];

/** Marcas y tiendas, sin las palabras de factura. */
export const NOMBRES_DE_MARCA: ReadonlySet<string> = new Set(MARCAS.split(/\s+/).filter((w) => w && !COMUNES.split(/\s+/).includes(w)));

export const PROTEGIDAS: ReadonlySet<string> = new Set(`${MARCAS} ${COMUNES} ${INGLES}`.split(/\s+/).filter(Boolean));
