/** ImageNet labels the classifier can return, mapped to garment types. Anything else is ignored. */
export const LABELS: Record<string, string[]> = {
  jersey: ['tshirt', 'long-tee', 'sport-top'], sweatshirt: ['hoodie', 'sweater'], cardigan: ['cardigan', 'sweater'], 'wool': ['sweater'],
  jean: ['jeans'], miniskirt: ['mini-skirt', 'skirt'], hoopskirt: ['long-skirt', 'lehenga'], overskirt: ['long-skirt', 'skirt'], sarong: ['lungi', 'veshti', 'saree'],
  suit: ['blazer', 'dress-trousers'], 'trench coat': ['coat'], 'fur coat': ['coat'], 'lab coat': ['shirt', 'coat'], poncho: ['cardigan', 'jacket'], cloak: ['abaya', 'coat'],
  abaya: ['abaya', 'jilbab'], kimono: ['jilbab', 'maxi-dress'], gown: ['maxi-dress', 'dress'], 'academic gown': ['abaya'], vestment: ['kurta', 'sherwani'], pajama: ['long-tee', 'joggers'],
  "running shoe": ['sneakers'], loafer: ['loafers', 'formal-shoes'], sandal: ['sandals'], clog: ['sandals', 'flats'], 'cowboy boot': ['boots'],
  'bow tie': ['tie'], 'windsor tie': ['tie'], 'bolo tie': ['necklace'], necklace: ['necklace'], stole: ['scarf', 'dupatta'], velvet: ['saree', 'dupatta'],
  backpack: ['backpack'], purse: ['bag'], mailbag: ['bag'], 'digital watch': ['watch'], 'stopwatch': ['watch'], 'analog clock': ['watch'], buckle: ['belt'],
  'cowboy hat': ['cap'], sombrero: ['cap'], 'baseball cap': ['cap'], 'swimming trunks': ['shorts', 'sport-shorts'], maillot: ['sport-tank'], apron: ['dress'],
}
