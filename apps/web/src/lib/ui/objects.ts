import { findExercise } from "@musculator/domain";

/** Objeto propio de cada ejercicio. Si no hay uno exacto, manda el equipo que usa. */
/** Cada dibujo con los ejercicios que lo usan. */
const exercisesByObject: Record<string, string> = {
  banco: "bench-press close-grip-bench-press",
  inclinado: "incline-bench-press",
  rack: "back-squat front-squat overhead-press",
  bancoplano: "dumbbell-bench-press dumbbell-fly bulgarian-split-squat",
  bancoman: "incline-dumbbell-press dumbbell-shoulder-press incline-dumbbell-curl",
  pressmaq: "machine-chest-press machine-incline-press",
  pecdeck: "machine-fly machine-reverse-fly",
  asistida: "assisted-dip assisted-pull-up",
  remomaq: "machine-row chest-supported-row",
  remot: "t-bar-row",
  jalon: "lat-pulldown",
  triangulo: "close-grip-pulldown seated-cable-row",
  jalonmaq: "machine-pulldown",
  banco45: "back-extension",
  hombromaq: "machine-shoulder-press",
  lateralmaq: "machine-lateral-raise",
  mancuerna: "dumbbell-row goblet-squat dumbbell-overhead-extension wrist-curl",
  hack: "hack-squat",
  pendulo: "pendulum-squat",
  prensa: "leg-press leg-press-calf-raise",
  prensahor: "horizontal-leg-press",
  extension: "leg-extension",
  cajon: "step-up",
  femoral: "lying-leg-curl",
  femoralsentado: "seated-leg-curl",
  femoralpie: "standing-leg-curl",
  hipthrust: "hip-thrust",
  gluteomaq: "machine-hip-thrust",
  tobillera: "cable-kickback",
  patada: "machine-glute-kickback",
  abductor: "hip-abduction hip-adduction",
  gemelopie: "standing-calf-raise",
  gemelosentado: "seated-calf-raise",
  barraz: "barbell-curl skull-crusher",
  scott: "preacher-curl machine-preacher-curl",
  tricepsmaq: "machine-triceps-extension",
  abdominalmaq: "machine-crunch",
  torsomaq: "torso-rotation",
  "barra-corta": "straight-arm-pulldown bar-pushdown cable-curl",
  soga: "rope-pushdown face-pull overhead-cable-extension cable-crunch",
  manija: "cable-crossover low-cable-fly cable-lateral-raise",
  dominadas: "pull-up chin-up hanging-leg-raise",
  paralelas: "chest-dip",
  rueda: "ab-wheel",
  pullovermaq: "machine-pullover",
  lumbarmaq: "machine-back-extension",
  cinta: "treadmill",
  bici: "stationary-bike",
  eliptico: "elliptical",
  remoergo: "rowing-machine",
  escaladora: "stair-climber",
};

const byExercise = new Map(Object.entries(exercisesByObject).flatMap(([object, slugs]) => slugs.split(" ").map((slug) => [slug, object] as const)));

const byEquipment: Record<string, string> = {
  Barra: "barra",
  Mancuernas: "mancuernas",
  Smith: "smith",
  Polea: "pila",
  Máquina: "pila",
  "Peso corporal": "colchoneta",
  Saco: "saco",
  Cardio: "reloj",
};

export function gearFor(slug: string | undefined) {
  if (!slug) return "discos";
  return byExercise.get(slug) ?? byEquipment[findExercise(slug)?.equipment ?? ""] ?? "discos";
}

const plain = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** En orden: lo primero que coincide manda. Los platos van antes que sus ingredientes. */
const foods: [RegExp, string][] = [
  [/pollo.*arroz|arroz.*pollo|chicken.*rice/, "plato"],
  [/ensalada|salad\b/, "ensalada"],
  [/milanesa|napolitana|breaded cutlet|schnitzel/, "milanesa"],
  [/empanada/, "empanada"],
  [/pizza|fugazz/, "pizza"],
  [/hamburguesa (completa|con pan|con queso)|cheeseburger|mcdonald|burger king/, "hamburguesa"],
  [/hamburguesa|medallon|burger|ground beef.*patt/, "medallon"],
  [/sandwich|sanguche|tostado|wrap/, "sandwich"],
  [/\btarta|quiche/, "tarta"],
  [/\btortilla|omelet/, "tortilla"],
  [/panqueque|pancake|hotcake/, "panqueques"],
  [/\bsopa|\bcrema de|\bsoup/, "sopa"],
  [/guiso|estofado|locro|\bstew/, "guiso"],
  [/alfajor/, "alfajor"],
  [/helado|ice cream/, "helado"],
  [/\btorta|bizcochuelo|budin|\bcake|brownie/, "torta"],
  [/barrita|barra de (proteina|cereal)|protein bar|granola bar/, "barrita"],
  [/whey|proteina en polvo|protein powder|scoop|creatina/, "whey"],
  [/medialuna|croissant|factura/, "medialuna"],
  [/dulce de leche/, "dulcedeleche"],
  [/mermelada|\bjam\b|\bjelly/, "mermelada"],
  [/(manteca|mantequilla|pasta|crema) de mani|peanut butter/, "mantecamani"],
  [/mayonesa|mayonnaise/, "mayonesa"],
  [/\bmiel\b|honey/, "miel"],
  [/chocolate con leche|milk chocolate/, "chocolateleche"],
  [/chocolate|cacao|cocoa/, "chocolate"],
  [/\batun|\btuna/, "atun"],
  [/salmon|trucha|trout/, "salmon"],
  [/merluza|pescado|\bfish|\bcod\b|hake|lenguado|tilapia/, "merluza"],
  [/jamon|\bham\b|paleta cocida/, "jamon"],
  [/salame|salami|pepperoni/, "salame"],
  [/chorizo|salchicha|sausage|morcilla/, "chorizo"],
  [/\bcerdo|carre\b|bondiola|\bpork/, "cerdo"],
  [/\bmuslo|\bpata|thigh|drumstick|chicken leg/, "muslo"],
  [/\b(pollo|pechuga|pavo|suprema|chicken|turkey)/, "pollo"],
  [/carne picada|bolognesa|ground beef/, "picada"],
  [/\b(bife|carne|lomo|vacio|entrana|asado|churrasco|beef|steak|peceto|cuadril|nalga)/, "carne"],
  [/\bclaras?\b|egg white/, "claras"],
  [/huevos? fritos?|fried egg|egg.*fried/, "huevofrito"],
  [/huevos? revueltos?|scrambled/, "revueltos"],
  [/\bhuevo|\begg(s|,|\b)(?!plant)/, "huevos"],
  [/arroz integral|brown rice/, "arrozintegral"],
  [/\barroz|\brice\b/, "arroz"],
  [/quinoa|cuscus|couscous/, "quinoa"],
  [/noqui|gnocchi/, "noquis"],
  [/fideo|tallarin|spaghetti|espagueti|\bpasta|macarron|noodle|macaroni/, "fideos"],
  [/lenteja|lentil/, "lentejas"],
  [/garbanzo|chickpea/, "garbanzos"],
  [/poroto|frijol|\bbeans, black|black bean|kidney bean/, "porotos"],
  [/arveja|\bpeas\b/, "arvejas"],
  [/\bavena|\boat|granola/, "avena"],
  [/pan (integral|de salvado|negro)|whole.wheat bread|bread, whole/, "panintegral"],
  [/pan frances|baguette|french bread|bread, french/, "baguette"],
  [/galletita|cracker|cookie|galleta/, "galletitas"],
  [/\b(pan|tostadas?|bread|toast)\b/, "pan"],
  [/batata|boniato|sweet potato/, "batata"],
  [/papas? fritas?|french fr/, "fritas"],
  [/\bpure\b|mashed potato/, "pure"],
  [/\bpapas?\b|potato/, "papa"],
  [/calabaza|zapallo|squash|pumpkin/, "calabaza"],
  [/choclo|\bmaiz|sweet corn|\bcorn, sweet/, "choclo"],
  [/cottage|ricota|ricotta|queso (crema|untable)|cream cheese/, "cottage"],
  [/muzzarella|mozzarella/, "muzzarella"],
  [/parmesano|reggianito|sardo|parmesan/, "parmesano"],
  [/\bqueso|cheese/, "queso"],
  [/\b(yogur|yogurt|skyr)/, "yogur"],
  [/\bcafe\b|coffee|cortado|capuchino|cappuccino/, "cafe"],
  [/\bte\b|\btea\b/, "te"],
  [/\bmates?\b|yerba/, "mate"],
  [/\bleche\b|\bmilk\b/, "leche"],
  [/\bjugo|\bjuice|licuado/, "jugo"],
  [/gaseosa|\bcola\b|\bsoda\b/, "cola"],
  [/cerveza|\bbeer/, "cerveza"],
  [/\bvino\b|\bwine/, "vino"],
  [/\baceite|\boil\b/, "aceite"],
  [/manteca|\bbutter|margarina/, "manteca"],
  [/azucar|\bsugar/, "azucar"],
  [/almendra|almond/, "almendras"],
  [/\bnuez|nueces|walnut/, "nueces"],
  [/\bmani\b|peanut/, "mani"],
  [/banana|platano/, "banana"],
  [/\bpaltas?\b|aguacate|avocado|guacamole/, "palta"],
  [/mandarina|tangerine|clementin/, "mandarina"],
  [/naranja|\borange/, "naranja"],
  [/\blimas?\b|\blime/, "lima"],
  [/\blimon|\blemon/, "limon"],
  [/frutilla|fresa|strawberr/, "frutillas"],
  [/arandano|blueberr/, "arandanos"],
  [/cereza|cherr(y|ies)(?!.*tomat)/, "cereza"],
  [/\buvas?\b|\bgrape/, "uvas"],
  [/durazno|melocoton|\bpeach|nectarin|damasco/, "durazno"],
  [/\banana\b|\bpina\b|pineapple/, "anana"],
  [/sandia|watermelon/, "sandia"],
  [/\bperas?\b|\bpear/, "pera"],
  [/\bkiwi/, "kiwi"],
  [/\bgranada|pomegranate/, "granada"],
  [/manzana|\bapple/, "manzana"],
  [/tomate|tomato/, "tomate"],
  [/espinaca|spinach|acelga|rucula/, "espinaca"],
  [/lechuga|lettuce|repollo|kale/, "lechuga"],
  [/cebolla|\bonion/, "cebolla"],
  [/zanahoria|carrot/, "zanahoria"],
  [/brocoli|broccoli/, "brocoli"],
  [/morron|pimiento|bell pepper|peppers, sweet/, "morron"],
  [/pepino|cucumber/, "pepino"],
  [/champinon|\bhongo|mushroom/, "champinon"],
  [/jengibre|ginger/, "jengibre"],
  [/\bagua\b|\bwater\b/, "botella"],
];

const findFood = (name: string) => {
  const text = plain(name);
  return foods.find(([pattern]) => pattern.test(text))?.[1];
};

/** Lo que no se reconoce queda como plato tapado, nunca como otra comida. */
export const foodPicture = (...names: string[]) => names.map(findFood).find(Boolean) ?? "campana";

/** Los dibujos de una comida: el plato si tiene nombre propio, o sus alimentos de más a menos calorías. */
export function mealPictures(meal: { name: string; items: { name: string; kcal: number }[] }) {
  const own = findFood(meal.name);
  if (own) return [own];
  const parts = [...meal.items].sort((left, right) => right.kcal - left.kcal).flatMap((item) => findFood(item.name) ?? []);
  const seen = Array.from(new Set(parts));
  // El aceite o la manteca suman calorías, pero no son la cara del plato.
  const main = seen.filter((name) => !["aceite", "manteca", "azucar", "mayonesa"].includes(name));
  const pictures = (main.length > 0 ? main : seen).slice(0, 3);
  return pictures.length > 0 ? pictures : ["campana"];
}

/** Luz que acompaña a cada objeto en la cabecera de la pantalla. */
const objectsByGlow: Record<string, string> = {
  "#1b4a96": "discos smith prensa rack botella cama hipthrust hack pendulo remot gluteomaq jalonmaq gemelosentado atun mayonesa arandanos",
  "#3f4c5a": "mancuernas mancuerna soga jalon manija triangulo barra-corta pila reloj tobillera cola",
  "#7a2226": "saco manzana salame chorizo jamon tomate morron frutillas cereza sandia mermelada fritas granada vino pizza salmon",
  "#7a4a24": "plato pollo muslo carne cerdo picada medallon pan panintegral baguette galletitas medialuna hamburguesa milanesa empanada sandwich tarta tortilla guiso sopa lentejas garbanzos porotos arrozintegral avena quinoa cafe te mate cajon mantecamani mani almendras nueces dulcedeleche chocolate chocolateleche alfajor torta panqueques calabaza zanahoria naranja mandarina durazno cebolla jengibre champinon barrita",
  "#6a3340": "batata uvas",
  "#7a5a1c": "trofeo miel cerveza",
  "#6d5a22": "banana limon huevos huevofrito revueltos queso parmesano manteca choclo papa pure fideos noquis jugo anana aceite",
  "#5f4526": "kiwi",
  "#35506a": "arroz yogur leche claras cottage muzzarella merluza whey azucar helado campana",
  "#2f4a63": "plato-vacio",
};

const glows = new Map(Object.entries(objectsByGlow).flatMap(([color, names]) => names.split(" ").map((name) => [name, color] as const)));

export const glowFor = (name: string) => glows.get(name) ?? "#1d6a4a";

/* ------------------------------------------------------- Discos de la barra */

export const BAR_KG = 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/** Discos de cada lado para llegar al peso con una barra de 20 kg. `missing` es lo que no se puede armar. */
export function platesPerSide(total: number) {
  let side = Math.round(((total - BAR_KG) / 2) * 1000) / 1000;
  const plates: number[] = [];
  if (side < 0) return { plates, missing: 0 };
  for (const plate of PLATES) {
    while (side >= plate - 1e-6) {
      plates.push(plate);
      side = Math.round((side - plate) * 1000) / 1000;
    }
  }
  return { plates, missing: Math.round(side * 2 * 100) / 100 };
}
