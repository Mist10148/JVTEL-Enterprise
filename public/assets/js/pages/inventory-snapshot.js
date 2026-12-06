// Public catalog from the November 8, 2026 inventory listing.
// Columns: brand, model, storage, listed price, category, photo filename.
const photoFolder = new URL('../../img/ProductPage_IMG/Product_IMG/', import.meta.url);
const phones = 'Smartphones';
const tablets = 'Tablets';

export const inventorySnapshot = [
  ["Apple", "iPhone 13", "128GB", 21990, phones, "Apple-iPhone13-128GB-White.png"],
  ["Apple", "iPhone X", "256GB", 10990, phones, "Apple-iPhoneX-256GB-Black.png"],
  ["Honor", "X5c Plus", "128GB", 10990, phones, "Honor-X5cPlus-128GB-MeteorSilver.png"],
  ["Itel", "A100C", "128GB", 6590, phones, "itel-A100C-128GB-CloudWhite.png"],
  ["Itel", "A300+", "64GB", 7999, phones, "itel-A300+-64GB-SunsetGold.png"],
  ["Nubia", "Music 2", "128GB", 9990, phones, "Music2-128GB-PopArt.png"],
  ["Realme", "Note 80", "64GB", 7590, phones, "realme-Note80-64GB-GlacierBlue.png"],
  ["Realme", "Note 80", "128GB", 10990, phones],
  ["Samsung", "Galaxy A07", "64GB", 6990, phones, "Samsung-GalaxyA07-64GB-Black.png"],
  ["Samsung", "Galaxy A07", "64GB", 8590, phones, "Samsung-GalaxyA07-64GB-Black.png"],
  ["Samsung", "Galaxy A07", "64GB", 8990, phones, "Samsung-GalaxyA07-64GB-Black.png"],
  ["Samsung", "Galaxy A07", "128GB", 10590, phones],
  ["Samsung", "Galaxy A07 5G", "128GB", 12990, phones, "Samsung-GalaxyA07-5G-128GB-Black.png"],
  ["Samsung", "Galaxy A17 5G", "256GB", 14990, phones],
  ["Samsung", "Galaxy Tab A11+", "128GB", 19990, tablets],
  ["Techlife", "Pad Mini", "64GB", 10590, tablets, "techlife-PadMini-64GB-GoldBluePink.png"],
  ["Techlife", "Pad Plus 12", "256GB", 13990, tablets, "techlife-PadPlus12-256GB-StormGrey.png"],
  ["Techlife", "Pad Plus 2", "128GB", 16990, tablets, "techlife-PadPlus2-128GB-Pink.png"],
  ["Tecno", "Spark 50", "Storage not recorded", 9990, phones],
  ["Tecno", "Spark 50", "128GB", 9990, phones, "tecno-Spark50-128GB-Orange.png"],
  ["Tecno", "Spark 50 5G", "128GB", 11990, phones, "tecno-Spark50-5G-128GB-ChampagneGold.png"],
  ["Tecno", "Spark 50 5G", "256GB", 15990, phones, "tecno-Spark50-5G-256GB-TitaniumGrey.png"],
  ["Tecno", "Spark 50 LTE", "Storage not recorded", 10990, phones],
  ["Tecno", "Spark Go 3", "128GB", 7990, phones, "tecno-SparkGo3-128GB-FlareWhite.png"],
  ["Tecno", "MegaPad 2", "128GB", 17990, tablets, "tecno-MegaPad2-128GB-SpaceGrey.png"],
  ["Tecno", "MegaPad 2", "256GB", 20990, tablets, "tecno-MegaPad2-256GB-SpaceGrey.png"],
  ["Tecno", "MegaPad SE 2", "128GB", 12990, tablets, "tecno-MegaPadSE2-128GB-DeepGrey.png"],
  ["Vivo", "Y05", "128GB", 9590, phones, "vivo-Y05-128GB-Black.png"],
  ["Vivo", "Y11d", "128GB", 10990, phones, "vivo-Y11d-128GB-Black.png"],
].map(([brand, name, storage, price, category, photo]) => ({
  brand,
  name,
  category,
  variant: { storage },
  selling_price: price,
  image_url: photo ? new URL(photo, photoFolder).href : null,
  snapshot: true,
}));
