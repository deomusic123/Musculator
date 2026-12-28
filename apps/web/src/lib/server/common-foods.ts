/** Alimentos de todos los dias en español: [id del USDA, nombre, porcion habitual en gramos]. */
export const commonFoods: [number, string, number][] = [
  [171477, "Pechuga de pollo a la plancha", 150], [172388, "Pata y muslo de pollo sin piel", 150], [171078, "Pechuga de pollo frita", 150],
  [168634, "Bife de cuadril magro", 180], [168733, "Vacío a la parrilla", 200], [168744, "Entraña a la parrilla", 180], [169543, "Lomo de vaca", 180],
  [170633, "Peceto al horno", 150], [174031, "Hamburguesa magra (10% grasa)", 120], [171797, "Hamburguesa común (20% grasa)", 120], [171794, "Carne picada magra cocida", 120],
  [168250, "Carré o solomillo de cerdo", 150], [173864, "Jamón cocido", 40], [174579, "Chorizo de cerdo y vaca", 100], [172935, "Salame", 30],
  [175168, "Salmón rosado cocido", 150], [175161, "Merluza cocida", 180], [173709, "Atún al natural escurrido", 120], [171987, "Atún en aceite escurrido", 120],
  [171287, "Huevo crudo", 50], [173424, "Huevo duro", 50], [173423, "Huevo frito", 50], [172187, "Huevos revueltos", 100], [172183, "Clara de huevo", 100],
  [168878, "Arroz blanco cocido", 180], [169704, "Arroz integral cocido", 180], [168928, "Fideos cocidos", 200], [168917, "Quinoa cocida", 150],
  [170440, "Papa hervida", 200], [170093, "Papa al horno con piel", 200], [170493, "Puré de papas", 200], [170698, "Papas fritas", 120], [168484, "Batata hervida", 200], [169296, "Calabaza al horno", 200], [169999, "Choclo cocido", 100],
  [172421, "Lentejas cocidas", 200], [173757, "Garbanzos cocidos", 150], [173735, "Porotos negros cocidos", 150], [170420, "Arvejas cocidas", 100],
  [173904, "Avena cruda", 50], [174924, "Pan blanco", 50], [172688, "Pan integral", 50], [172675, "Pan francés", 50], [172746, "Galletitas de agua", 30],
  [171265, "Leche entera", 200], [172217, "Leche entera sin fortificar", 200], [170872, "Leche parcialmente descremada", 200], [171269, "Leche descremada", 200], [171284, "Yogur natural entero", 190], [170886, "Yogur natural descremado", 190], [170894, "Yogur griego descremado", 170], [171304, "Yogur griego entero", 170],
  [170846, "Muzzarella", 40], [170849, "Queso port salut", 40], [170848, "Queso parmesano o reggianito", 20], [168114, "Queso cottage light", 100],
  [173180, "Proteína en polvo (whey)", 30], [173944, "Banana", 120], [171688, "Manzana", 180], [169097, "Naranja", 150], [169105, "Mandarina", 100], [167762, "Frutillas", 150], [171711, "Arándanos", 100], [174683, "Uvas", 120], [168153, "Kiwi", 75], [169928, "Durazno", 150], [169124, "Ananá", 150], [167765, "Sandía", 250], [171705, "Palta", 80],
  [170457, "Tomate", 150], [169249, "Lechuga", 60], [170000, "Cebolla", 60], [170393, "Zanahoria cruda", 80], [169967, "Brócoli cocido", 150], [168463, "Espinaca cocida", 120], [170108, "Morrón rojo", 80],
  [171413, "Aceite de oliva", 10], [171025, "Aceite de girasol", 10], [173410, "Manteca", 10], [171009, "Mayonesa", 15], [172470, "Mantequilla de maní", 20],
  [170567, "Almendras", 25], [170187, "Nueces", 25], [172430, "Maní crudo", 25], [173806, "Maní tostado", 25],
  [169655, "Azúcar", 8], [169640, "Miel", 15], [169641, "Mermelada", 20], [167976, "Chocolate semiamargo", 25], [167587, "Chocolate con leche", 25],
  [170317, "Pizza de muzzarella", 200], [174852, "Gaseosa cola", 350], [171890, "Café negro", 200], [168746, "Cerveza", 350], [173190, "Vino tinto", 150],
  [167660, "Empanada de carne", 90], [170693, "Hamburguesa con pan", 110], [170690, "Hamburguesa con queso y pan", 120], [172185, "Omelette", 120], [175009, "Panqueques", 80],
  [168613, "Asado de tira", 180], [167852, "Bondiola de cerdo magra al horno", 150], [171496, "Pechuga de pavo al horno", 150], [173718, "Trucha cocida", 150],
  [173418, "Queso crema", 30], [170851, "Ricota entera", 60], [173414, "Queso cheddar", 30],
  [169118, "Pera", 170], [169914, "Nectarina", 140], [171697, "Damasco", 70], [171719, "Cerezas", 100], [169134, "Granada", 100], [167746, "Limón", 60], [168155, "Lima", 60],
  [168409, "Pepino con cáscara", 100], [169251, "Champiñones crudos", 80], [169387, "Rúcula", 30], [170401, "Acelga cocida", 120], [170394, "Zanahoria cocida", 100], [169700, "Cuscús cocido", 150],
  [173461, "Dulce de leche", 20], [174987, "Medialuna o croissant de manteca", 45], [167575, "Helado de vainilla", 100], [172697, "Torta de chocolate", 80], [167542, "Barrita de cereal", 25], [171646, "Granola casera", 40],
  [169098, "Jugo de naranja exprimido", 200], [173227, "Té negro", 200], [171917, "Té verde", 200],
];

const foodWords = (text: string) => (text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[a-z]{4,}/g) ?? []).map((word) => word.replace(/s$/, ""));

/** Los que comparten palabras con un nombre en español, del mas parecido al menos. */
export function matchCommonFoods(name: string, limit = 4) {
  const wanted = new Set(foodWords(name));

  return commonFoods
    .map((food) => {
      const own = foodWords(food[1]);
      return { food, shared: own.filter((word) => wanted.has(word)).length / Math.max(own.length, 1) };
    })
    .filter((item) => item.shared > 0)
    .sort((left, right) => right.shared - left.shared)
    .slice(0, limit)
    .map((item) => item.food);
}
