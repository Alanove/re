import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PATHS } from '../src/config/paths.js';
import { foodMenuFileSchema, type FoodMenuCategory, type FoodMenuItem, type MenuPriceVariant } from '../src/domain/models.js';

const NOW = '2026-12-24T05:30:00.000Z';

interface Dish {
  ar: string;
  en: string;
  price?: string;
  variants?: MenuPriceVariant[];
  descAr?: string;
  descEn?: string;
}

interface CategorySeed {
  key: string;
  ar: string;
  en: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  dishes: Dish[];
}

function v(label: string, labelEn: string, price: string): MenuPriceVariant {
  return { label, labelEn, price };
}

const categories: CategorySeed[] = [
  {
    key: 'manakish',
    ar: 'مناقيش',
    en: 'Manakish',
    image: '/uploads/menu/categories/manakish.webp',
    imageWidth: 837,
    imageHeight: 850,
    dishes: [
      { ar: 'زعتر', en: 'Zaatar', price: '$1' },
      { ar: 'زعتر وجبنة', en: 'Zaatar & Cheese', price: '$2.5' },
      { ar: 'زعتر وخضار مشكلة', en: 'Zaatar Mixed Vegetables', price: '$2' },
      { ar: 'كشك', en: 'Keshek', price: '$3' },
      { ar: 'زعتر إكسترا', en: 'Zaatar Extra', price: '$2' },
      { ar: 'جبنة عكاوي', en: 'Cheese Akkawi', price: '$4.5' },
      { ar: 'جبنة إيمنتال', en: 'Cheese Emmental', price: '$4' },
      { ar: 'جبنة ولحم مقدد', en: 'Cheese & Ham', price: '$5' },
      { ar: 'كفتة وإيمنتال', en: 'Kafta & Emmental', price: '$6' },
      { ar: 'سجق وجبنة', en: 'Soujouk & Cheese', price: '$6' },
      { ar: 'حبش وجبنة', en: 'Turkey & Cheese', price: '$6' },
      { ar: 'سلامي وجبنة', en: 'Salami & Cheese', price: '$6' },
      { ar: 'أربع أجبان', en: 'Four Cheese', price: '$4' },
      { ar: 'لحمة بعجين', en: 'Lahme b aajin', price: '$3' },
      { ar: 'محمرة', en: 'Mouhammara', price: '$2' },
      { ar: 'محمرة مع جبنة', en: 'Mouhammara with cheese', price: '$3.5' }
    ]
  },
  {
    key: 'mouajanat',
    ar: 'معجنات',
    en: 'Mouajanat',
    image: '/uploads/menu/categories/mouajanat.webp',
    imageWidth: 632,
    imageHeight: 850,
    dishes: [
      { ar: 'حلوم', en: 'Halloumi', variants: [v('دزينة', 'Doz', '$7'), v('قطعة', 'Pc', '$1')] },
      { ar: 'هوت دوغ', en: 'Hot Dog', variants: [v('دزينة', 'Doz', '$7'), v('قطعة', 'Pc', '$1')] },
      { ar: 'سبانخ', en: 'Spinach', variants: [v('دزينة', 'Doz', '$7'), v('قطعة', 'Pc', '$1')] },
      { ar: 'لحمة بعجين', en: 'Lahme b aajin', variants: [v('دزينة', 'Doz', '$7'), v('قطعة', 'Pc', '$1')] },
      { ar: 'زعتر', en: 'Zaatar', variants: [v('دزينة', 'Doz', '$5'), v('قطعة', 'Pc', '$0.5')] },
      { ar: 'كشك', en: 'Keshek', variants: [v('دزينة', 'Doz', '$5'), v('قطعة', 'Pc', '$0.5')] },
      { ar: 'محمرة مع إيمنتال', en: 'Mouhammara with Emmental', variants: [v('دزينة', 'Doz', '$7'), v('قطعة', 'Pc', '$1')] },
      { ar: 'جبنة', en: 'Cheese', variants: [v('دزينة', 'Doz', '$6'), v('قطعة', 'Pc', '$0.5')] },
      { ar: 'بيتزا', en: 'Pizza', variants: [v('دزينة', 'Doz', '$6'), v('قطعة', 'Pc', '$0.5')] },
      { ar: 'عكاوي', en: 'Akkewe', variants: [v('دزينة', 'Doz', '$6'), v('قطعة', 'Pc', '$0.5')] }
    ]
  },
  {
    key: 'mashrouha',
    ar: 'مشروحة',
    en: 'Mashrouha',
    image: '/uploads/menu/categories/olive-oil.svg',
    imageWidth: 79,
    imageHeight: 125,
    dishes: [
      { ar: 'مشروحة لحمة', en: 'Mashrouha Lahme', price: '$6' },
      { ar: 'مشروحة زعتر', en: 'Mashrouha Zaatar', price: '$2' },
      { ar: 'مشروحة جبنة', en: 'Mashrouha Jebneh', price: '$6' },
      { ar: 'مشروحة كشك', en: 'Mashrouha Keshek', price: '$5' },
      { ar: 'مشروحة جبنة وجامبون', en: 'Mashrouha Jebneh & Jambon', price: '$6' }
    ]
  },
  {
    key: 'breakfast-sandwiches',
    ar: 'سندويشات الفطور',
    en: 'Breakfast sandwiches',
    image: '/uploads/menu/categories/breakfast-sandwiches.svg',
    imageWidth: 575,
    imageHeight: 130,
    dishes: [
      { ar: 'بيض وقورما', en: 'Egg & Awarma', price: '$8' },
      { ar: 'لبنة وقورما', en: 'Labneh & Awarma', price: '$7' },
      { ar: 'لبنة وخضار', en: 'Labneh & Vegetables', price: '$4' },
      { ar: 'لبنة زعقلت وخضار', en: 'Labneh Zaqalit & Vegetables', price: '$6' },
      { ar: 'نوتيلا مع موز وبندق', en: 'Nutella with Banana & Hazelnut', price: '$5' },
      { ar: 'بيكون', en: 'Picon', price: '$4' }
    ]
  },
  {
    key: 'eggs',
    ar: 'بيض',
    en: 'Eggs',
    image: '/uploads/menu/categories/eggs.svg',
    imageWidth: 349,
    imageHeight: 344,
    dishes: [
      {
        ar: 'بيض مخفوق',
        en: 'Scrambled Eggs',
        price: '$6',
        descAr: 'يُقدَّم مع لحم مقدد وأفوكادو وبندورة مشوية وخبز طازج.',
        descEn: 'Served with bacon, avocado & grilled tomato with freshly made bread'
      },
      { ar: 'بيض عيون', en: 'Sunny Side Up', price: '$6' },
      { ar: 'أومليت', en: 'Omelette', price: '$6' },
      { ar: 'بيض مسلوق', en: 'Boiled Egg', price: '$6' }
    ]
  },
  {
    key: 'cold-platters',
    ar: 'أطباق باردة',
    en: 'Cold platters',
    image: '/uploads/menu/categories/cold-platters.webp',
    imageWidth: 690,
    imageHeight: 850,
    dishes: [
      { ar: 'لبنة', en: 'Labneh', price: '$4' },
      { ar: 'لبنة زعقلت', en: 'Labneh Zaqalit', price: '$5' },
      { ar: 'زعتر', en: 'Zaatar', price: '$3' },
      { ar: 'حلوم مشوي', en: 'Grilled Halloumi', price: '$6' },
      { ar: 'مكدوس', en: 'Makdous', price: '$3' },
      { ar: 'خضار مشكلة', en: 'Mixed Vegetables', price: '$2' },
      { ar: 'عسل صافي', en: 'Pure Honey', price: '$3' },
      { ar: 'فواكه الموسم', en: 'Season Fruits', price: '$7' }
    ]
  },
  {
    key: 'healthy-bites',
    ar: 'لقيمات صحية',
    en: 'Healthy bites',
    image: '/uploads/menu/categories/healthy-bites.svg',
    imageWidth: 249,
    imageHeight: 288,
    dishes: [
      { ar: 'لبن بالزنجبيل', en: 'Ginger Yogurt', price: '$6', descAr: 'مع الغرانولا والتوت.', descEn: 'Served with granola & berries' },
      { ar: 'بودينغ جوز الهند والشيا', en: 'Coconut Chia Pudding', price: '$6', descAr: 'مع رقائق جوز الهند والفواكه.', descEn: 'Served with coconut flakes & fruits' },
      { ar: 'سلة خبز الساوردو', en: 'Sourdough Bread Basket', price: '$3', descAr: 'مع العسل والمربى.', descEn: 'Served with honey & jam' }
    ]
  },
  {
    key: 'saj',
    ar: 'صاج',
    en: 'Saj',
    image: '/uploads/menu/categories/saj.svg',
    imageWidth: 506,
    imageHeight: 309,
    dishes: [
      { ar: 'زعتر', en: 'Zaatar', price: '$1' },
      { ar: 'زعتر وجبنة', en: 'Zaatar & cheese', price: '$2.5' },
      { ar: 'زعتر وخضار', en: 'Zaatar with vegetables', price: '$2' },
      { ar: 'جبنة عكاوي', en: 'Akkawi cheese', price: '$4.5' },
      { ar: 'محمرة', en: 'Mouhammara', price: '$2' },
      { ar: 'محمرة مع جبنة', en: 'Mouhammara with cheese', price: '$3.5' },
      { ar: 'جبنة وحبش', en: 'Cheese & turkey', price: '$6' },
      { ar: 'جبنة وجامبون', en: 'Jebne & Jambon', price: '$5' },
      { ar: 'كشك', en: 'Keshek', price: '$3' }
    ]
  },
  {
    key: 'salads',
    ar: 'سلطات',
    en: 'Salads',
    image: '/uploads/menu/categories/mezza.svg',
    imageWidth: 418,
    imageHeight: 295,
    dishes: [
      { ar: 'فتوش', en: 'Fattoush', price: '$7' },
      { ar: 'تبولة', en: 'Tabbouleh', price: '$6' },
      { ar: 'سيزر بالدجاج', en: 'Chicken Ceasar', price: '$8' },
      { ar: 'أفوكادو وكيل', en: 'Avocado Kale', price: '$7' }
    ]
  },
  {
    key: 'cold-mezza',
    ar: 'مازة باردة',
    en: 'Cold Mezza',
    image: '/uploads/menu/categories/mezza.svg',
    imageWidth: 418,
    imageHeight: 295,
    dishes: [
      { ar: 'حمص', en: 'Hummus', price: '$5' },
      { ar: 'حمص باللحمة', en: 'Hummus with Meat', price: '$7' },
      { ar: 'ورق عنب', en: 'Stuffed Grape Leaves', price: '$6' },
      { ar: 'لبنة بالثوم', en: 'Labneh with Garlic', price: '$5' },
      { ar: 'متبل', en: 'Moutabbal', price: '$5' }
    ]
  },
  {
    key: 'hot-section',
    ar: 'القسم الساخن',
    en: 'Hot section',
    image: '/uploads/menu/categories/hot-section.svg',
    imageWidth: 603,
    imageHeight: 184,
    dishes: [
      { ar: 'بطاطا مقلية', en: 'French Fries', price: '$5' },
      { ar: 'ودجز', en: 'Wedges', price: '$6' },
      { ar: 'حلقات كلاماري', en: 'Calamari Rings', price: '$6' },
      { ar: 'قريدس', en: 'Shrimps', price: '$6' },
      { ar: 'بطاطا بالكزبرة', en: 'Potatoes with Corriander', price: '$5' },
      { ar: 'معجنات (كبة، سمبوسك، رقاقات جبنة)', en: 'Pastries (Kebbe, Sambousek, Cheese Rkakat)', price: '$8' },
      { ar: 'سجق', en: 'Soujouk', price: '$7' },
      { ar: 'مقانق', en: 'Makanek', price: '$7' },
      { ar: 'عرايس كفتة', en: 'Aarayes Kafta', price: '$6' },
      { ar: 'شوربة عدس', en: 'Red Lentil Soup', price: '$3.5' }
    ]
  },
  {
    key: 'platters',
    ar: 'أطباق رئيسية',
    en: 'Platters',
    image: '/uploads/menu/categories/platters.svg',
    imageWidth: 162,
    imageHeight: 179,
    dishes: [
      { ar: 'ستيك بيت ستّي', en: 'Steak Beit Sitteh', price: '$20', descEn: 'Ribeye Steak' },
      {
        ar: 'دجاج مشوي بصلصة الفطر',
        en: 'Grilled Chicken with Mushroom Sauce',
        price: '$12',
        descAr: 'يُقدَّم مع البطاطا المقلية.',
        descEn: 'Served with French Fries'
      },
      { ar: 'قريدس النمر', en: 'Tiger Prawns', price: '$15', descAr: 'مع صلصة الليمون والزبدة.', descEn: 'Served with Lemon Butter Sauce' },
      {
        ar: 'سمك هامور طازج',
        en: 'Special Fresh Hamour Fish',
        price: '$15',
        descAr: 'مع الخضار المشكلة وصلصة الطحينة.',
        descEn: 'Served with Mixed Vegetables & Tahina Sauce'
      },
      {
        ar: 'أسياخ طاووق',
        en: 'Tawouk Skewers',
        price: '$11',
        descAr: 'مع البطاطا والكولسلو والمخلل والثوم.',
        descEn: 'Served with Fries, Coleslaw, Pickles & Garlic'
      },
      {
        ar: 'أسياخ لحمة',
        en: 'Meat Skewers',
        price: '$14',
        descAr: 'مع الودجز وسلطة البيواز والبندورة والبصل المشوي والحمص والخبز الحار المشوي.',
        descEn: 'Served with Wedges, Biwaz Salad, Grilled Tomatoes & Onions, Hummus & Grilled Spicy Bread'
      },
      {
        ar: 'أسياخ كباب بقري',
        en: 'Beef Kabab Skewers',
        price: '$11',
        descAr: 'مع الودجز وسلطة البيواز والبندورة والبصل المشوي والحمص والخبز الحار المشوي.',
        descEn: 'Served with Wedges, Biwaz Salad, Grilled Tomatoes & Onions, Hummus & Grilled Spicy Bread'
      },
      {
        ar: 'مشاوي مشكلة خاصة',
        en: 'Special Mixed Grill',
        price: '$20',
        descAr: 'نصف كيلو (٢ طاووق، ٢ لحمة، ٢ كباب).',
        descEn: '0.5 Kg (2 tawouk, 2 meat beef, 2 beef kabab)'
      },
      { ar: 'دجاجة مشوية كاملة', en: 'Whole Grilled Chicken', price: '$18' },
      {
        ar: 'ناغتس دجاج',
        en: 'Chicken Nuggets',
        price: '$6',
        descAr: 'تُقدَّم أطباق الدجاج مع البطاطا والكولسلو وصلصة الكوكتيل.',
        descEn: 'Served with Fries, Coleslaw & Cocktail Sauce'
      },
      {
        ar: 'إسكالوب دجاج',
        en: 'Chicken Escaloppe',
        price: '$11',
        descAr: 'يُقدَّم مع البطاطا والكولسلو وصلصة الكوكتيل.',
        descEn: 'Served with Fries, Coleslaw & Cocktail Sauce'
      },
      {
        ar: 'كوردون بلو',
        en: 'Chicken Cordon Bleu',
        price: '$12',
        descAr: 'يُقدَّم مع البطاطا والكولسلو وصلصة الكوكتيل.',
        descEn: 'Served with Fries, Coleslaw & Cocktail Sauce'
      }
    ]
  },
  {
    key: 'pasta',
    ar: 'باستا',
    en: 'Pasta',
    image: '/uploads/menu/categories/pasta.svg',
    imageWidth: 236,
    imageHeight: 144,
    dishes: [
      { ar: 'سباغيتي بالصلصة الحمراء', en: 'Red Sauce Spaghetti', price: '$8', descAr: 'إضافة دجاج أو قريدس $2.', descEn: 'Add chicken or shrimp $2' },
      { ar: 'بيني بالصلصة البيضاء', en: 'White Sauce Penne', price: '$8', descAr: 'إضافة دجاج أو قريدس $2.', descEn: 'Add chicken or shrimp $2' }
    ]
  },
  {
    key: 'pizza',
    ar: 'بيتزا',
    en: 'Pizza',
    image: '/uploads/menu/categories/pizza.svg',
    imageWidth: 188,
    imageHeight: 203,
    dishes: [
      { ar: 'مارغريتا', en: 'Margherita', variants: [v('صغير', 'S', '$5'), v('وسط', 'M', '$7'), v('كبير', 'L', '$10')] },
      { ar: 'نباتية', en: 'Vegetarian', variants: [v('صغير', 'S', '$6'), v('وسط', 'M', '$8'), v('كبير', 'L', '$11')] },
      { ar: 'لبنانية', en: 'Lebanese', variants: [v('صغير', 'S', '$6'), v('وسط', 'M', '$9'), v('كبير', 'L', '$12')] },
      { ar: 'بيبروني', en: 'Pepperoni', variants: [v('صغير', 'S', '$6'), v('وسط', 'M', '$9'), v('كبير', 'L', '$12')] },
      { ar: 'دجاج رانش', en: 'Chicken Ranch', variants: [v('صغير', 'S', '$7'), v('وسط', 'M', '$9'), v('كبير', 'L', '$12')] },
      { ar: 'دجاج باربكيو', en: 'Chicken Barbecue', variants: [v('صغير', 'S', '$7'), v('وسط', 'M', '$9'), v('كبير', 'L', '$12')] },
      { ar: 'قريدس بيت ستّي', en: 'Our Signature Shrimp', variants: [v('صغير', 'S', '$7'), v('وسط', 'M', '$10'), v('كبير', 'L', '$13')] },
      { ar: 'إضافة زيادة', en: 'Extra Topping', price: '$0.5' }
    ]
  },
  {
    key: 'sandwiches',
    ar: 'سندويشات',
    en: 'Sandwiches',
    image: '/uploads/menu/categories/sandwiches.svg',
    imageWidth: 199,
    imageHeight: 157,
    dishes: [
      {
        ar: 'طاووق',
        en: 'Tawouk',
        price: '$5',
        descAr: 'مع الكولسلو والبندورة والمخلل والبطاطا والكاتشب وصلصة الثوم.',
        descEn: 'Served with Coleslaw, Tomato, Pickles, French Fries, Ketchup & Garlic Sauce'
      },
      {
        ar: 'لحمة',
        en: 'Meat',
        price: '$7',
        descAr: 'مع سلطة البيواز والحمص والبندورة المشوية والصلصة الحارة.',
        descEn: 'Served with Biwaz Salad, Hummus, Grilled Tomatoes & Spicy Sauce'
      },
      {
        ar: 'كباب بقري',
        en: 'Beef Kabab',
        price: '$6',
        descAr: 'مع سلطة البيواز والحمص والبندورة المشوية والصلصة الحارة.',
        descEn: 'Served with Biwaz Salad, Hummus, Grilled Tomatoes & Spicy Sauce'
      },
      {
        ar: 'ستربس دجاج',
        en: 'Chicken Strips',
        price: '$5',
        descAr: 'مع الكولسلو والمخلل والبطاطا وصلصة الكوكتيل.',
        descEn: 'Served with Coleslaw, Pickles, French Fries & Cocktail Sauce'
      },
      {
        ar: 'شاورما قريدس بيت ستّي',
        en: 'Our Signature Shrimp Shawarma',
        price: '$7',
        descAr: 'مع أيولي الثوم والخس وصلصة المانجا.',
        descEn: 'Served with Garlic Aioli, Lettuce & Mango Salsa'
      },
      {
        ar: 'بطاطا مقلية',
        en: 'French Fries',
        price: '$3',
        descAr: 'مع الكولسلو والمخلل والكاتشب وصلصة الثوم.',
        descEn: 'Served with Coleslaw, Pickles, Ketchup & Garlic Sauce'
      }
    ]
  },
  {
    key: 'burgers',
    ar: 'برغر',
    en: 'Burgers',
    image: '/uploads/menu/categories/burgers.svg',
    imageWidth: 526,
    imageHeight: 351,
    dishes: [
      {
        ar: 'برغر دجاج',
        en: 'Chicken Burger',
        price: '$7',
        descAr: 'مع أيولي الثوم والخس والبندورة والمخلل وجبنة الشيدر.',
        descEn: 'Served with Garlic Aioli, Lettuce, Tomato, Pickles & Cheddar Cheese'
      },
      {
        ar: 'برغر لبناني',
        en: 'Lebanese Burger',
        price: '$6',
        descAr: 'مع الكاتشب والكولسلو والبندورة والبصل والبطاطا.',
        descEn: 'Served with Ketchup, Coleslaw, Tomato, Onion & French Fries'
      },
      {
        ar: 'برغر بيت ستّي المحشو',
        en: 'Beit Sitteh Signature Stuffed Burger',
        price: '$8',
        descAr: 'مع الصلصة الخاصة والخس والمخلل والبصل المكرمل ولحم الحبش المقدد وجبنة الشيدر.',
        descEn: 'Served with Special Sauce, Lettuce, Pickles, Caramelized Onions, Turkey Bacon & Cheddar Cheese'
      }
    ]
  },
  {
    key: 'desserts',
    ar: 'حلويات',
    en: 'Desserts',
    image: '/uploads/menu/categories/desserts.svg',
    imageWidth: 256,
    imageHeight: 109,
    dishes: [
      { ar: 'كريب نوتيلا', en: 'Nutella Crêpe', price: '$7', descAr: 'مع الفراولة والبندق.', descEn: 'Served with Strawberry & Hazelnut' },
      { ar: 'كريب نوتيلا وشوكولا بيضاء', en: 'Nutella & White Chocolate Crêpe', price: '$8', descAr: 'مع أوريو أو كيندر.', descEn: 'Served with Oreo or Kinder' },
      { ar: 'كريب نوتيلا وفستق وفراولة', en: 'Nutella, Pistachio & Strawberry Crêpe', price: '$8', descAr: 'مع الفستق المجروش.', descEn: 'Served with Crushed Pistachios' }
    ]
  },
  {
    key: 'shisha',
    ar: 'أركيلة',
    en: 'Shisha',
    image: '/uploads/menu/categories/shisha.svg',
    imageWidth: 240,
    imageHeight: 399,
    dishes: [
      { ar: 'أركيلة معسل', en: 'Shisha Mou3assal', price: '$7' },
      { ar: 'تغيير رأس المعسل', en: 'Change Ras Mou3assal', price: '$3' }
    ]
  },
  {
    key: 'cold-beverages',
    ar: 'مشروبات باردة',
    en: 'Cold beverages',
    image: '/uploads/menu/categories/cold-beverages.svg',
    imageWidth: 142,
    imageHeight: 206,
    dishes: [
      { ar: 'مياه صغيرة', en: 'Small Water', price: '$0.5' },
      { ar: 'مياه كبيرة', en: 'Large Water', price: '$2' },
      { ar: 'مياه غازية', en: 'Sparkling Water', price: '$2' },
      { ar: 'مشروبات غازية', en: 'Soft Drinks', price: '$2' },
      { ar: 'شاي مثلج', en: 'Ice Tea', price: '$2' },
      { ar: 'عصير', en: 'Juice', price: '$2' },
      { ar: 'عصير برتقال طازج', en: 'Fresh Orange Juice', price: '$5' }
    ]
  },
  {
    key: 'coffee',
    ar: 'قهوة',
    en: 'Coffee section',
    image: '/uploads/menu/categories/coffee.svg',
    imageWidth: 252,
    imageHeight: 249,
    dishes: [
      { ar: 'إسبريسو', en: 'Espresso', price: '$3' },
      { ar: 'أميركانو', en: 'Americano', price: '$6' },
      { ar: 'نسكافيه', en: 'Nescafe', price: '$3' },
      { ar: 'كابتشينو', en: 'Cappuccino', price: '$6' },
      { ar: 'لاتيه إسباني ساخن', en: 'Hot Spanish Latte', price: '$6' },
      { ar: 'لاتيه إسباني مثلج', en: 'Iced Spanish Latte', price: '$6' },
      { ar: 'قهوة تركية ركوة', en: 'Turkish Coffee Raqwe', variants: [v('ركوة', 'Raqwe', '$3.5'), v('كبير', 'Large', '$5')] },
      { ar: 'إبريق شاي', en: 'Tea Kettle', variants: [v('صغير', 'Small', '$3.5'), v('كبير', 'Large', '$5')] }
    ]
  },
  {
    key: 'whiskey',
    ar: 'ويسكي',
    en: 'Whiskey',
    image: '/uploads/menu/categories/drinks-bottles.svg',
    imageWidth: 324,
    imageHeight: 287,
    dishes: [
      { ar: 'جيمسون', en: 'Jameson', variants: [v('كأس', 'Glass', '$4'), v('قنينة', 'Bottle', '$40')] },
      { ar: 'ريد ليبل', en: 'Red Label', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$50')] },
      { ar: 'ريد ليبل نصف', en: 'Red Label 1/2', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$35')] },
      { ar: 'بلاك ليبل', en: 'Black Label', variants: [v('كأس', 'Glass', '$7'), v('قنينة', 'Bottle', '$75')] },
      { ar: 'بلاك ليبل نصف', en: 'Black Label 1/2', variants: [v('كأس', 'Glass', '$7'), v('قنينة', 'Bottle', '$45')] },
      { ar: 'دبل بلاك', en: 'Double Black', variants: [v('كأس', 'Glass', '$12'), v('قنينة', 'Bottle', '$100')] },
      { ar: 'شيفاز ١٢ سنة', en: 'Chivas 12 years', variants: [v('كأس', 'Glass', '$6'), v('قنينة', 'Bottle', '$80')] },
      { ar: 'غولد ليبل', en: 'Gold Label', variants: [v('كأس', 'Glass', '$15'), v('قنينة', 'Bottle', '$160')] }
    ]
  },
  {
    key: 'arak',
    ar: 'عرق',
    en: 'Arak',
    image: '/uploads/menu/categories/drinks-bottles.svg',
    imageWidth: 324,
    imageHeight: 287,
    dishes: [
      { ar: 'برون', en: 'Brun', variants: [v('إبريق', 'Pitcher', '$10'), v('قنينة', 'Bottle', '$40')] },
      { ar: 'كسارة', en: 'Ksara', variants: [v('إبريق', 'Pitcher', '$8'), v('قنينة', 'Bottle', '$30')] },
      { ar: 'فقرا', en: 'Faqra', variants: [v('إبريق', 'Pitcher', '$8'), v('قنينة', 'Bottle', '$30')] },
      { ar: 'مسايا ٧٥٠ مل', en: 'Massaya 750 ml', variants: [v('إبريق', 'Pitcher', '$12'), v('قنينة', 'Bottle', '$55')] }
    ]
  },
  {
    key: 'vodka',
    ar: 'فودكا',
    en: 'Vodka',
    image: '/uploads/menu/categories/drinks-cocktail.svg',
    imageWidth: 214,
    imageHeight: 341,
    dishes: [
      { ar: 'زوبروفكا', en: 'Zubrowka', variants: [v('كأس', 'Glass', '$3'), v('قنينة', 'Bottle', '$40')] },
      { ar: 'روسيان ستاندرد', en: 'Russian Standard', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$60')] },
      { ar: 'ستولشنايا ريد', en: 'Stolichnaya Red', variants: [v('كأس', 'Glass', '$4'), v('قنينة', 'Bottle', '$55')] }
    ]
  },
  {
    key: 'wine',
    ar: 'نبيذ',
    en: 'Wine',
    image: '/uploads/menu/categories/drinks-bottles.svg',
    imageWidth: 324,
    imageHeight: 287,
    dishes: [
      { ar: 'شاتو كفريا أحمر', en: 'Château Kefraya Red', variants: [v('كأس', 'Glass', '$4'), v('قنينة', 'Bottle', '$25')] },
      { ar: 'شاتو كفريا أبيض', en: 'Château Kefraya Blanc', variants: [v('كأس', 'Glass', '$4'), v('قنينة', 'Bottle', '$25')] },
      { ar: 'شاتو كفريا روزيه', en: 'Château Kefraya Rosé', variants: [v('كأس', 'Glass', '$4'), v('قنينة', 'Bottle', '$25')] },
      { ar: 'كسارة أحمر لو بريوريه', en: 'Ksara Red Le Prieuré', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$30')] },
      { ar: 'كسارة بلان دو بلان', en: 'Ksara Blanc de Blanc', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$30')] },
      { ar: 'كسارة صنسيت روزيه', en: 'Ksara Sunset Rosé', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$30')] },
      { ar: 'بروسيكو', en: 'Prosecco', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$30')] }
    ]
  },
  {
    key: 'liqueurs-beer',
    ar: 'ليكور وبيرة',
    en: 'Liqueurs & Beer',
    image: '/uploads/menu/categories/drinks-cocktail.svg',
    imageWidth: 214,
    imageHeight: 341,
    dishes: [
      { ar: 'ياغرمايستر', en: 'Jägermeister', variants: [v('كأس', 'Glass', '$5'), v('قنينة', 'Bottle', '$30')] },
      { ar: 'بيرة عادية', en: 'Regular Beer', price: '$3' },
      { ar: 'بيرة مكسيكية', en: 'Mexican Beer', price: '$4' }
    ]
  }
];

function buildMenu() {
  const categoryRows: FoodMenuCategory[] = [];
  const items: FoodMenuItem[] = [];
  let itemId = 1;
  categories.forEach((category, index) => {
    const categoryId = index + 1;
    categoryRows.push({
      id: categoryId,
      key: category.key,
      nameAr: category.ar,
      nameEn: category.en,
      image: category.image,
      imageWidth: category.imageWidth,
      imageHeight: category.imageHeight,
      published: true,
      sort: (index + 1) * 10,
      createdAt: NOW,
      updatedAt: NOW
    });
    category.dishes.forEach((dish, dishIndex) => {
      items.push({
        id: itemId,
        categoryId,
        nameAr: dish.ar,
        nameEn: dish.en,
        descriptionAr: dish.descAr ?? '',
        descriptionEn: dish.descEn ?? '',
        price: dish.price ?? '',
        variants: dish.variants ?? [],
        image: '',
        imageWidth: null,
        imageHeight: null,
        published: true,
        sort: (dishIndex + 1) * 10,
        createdAt: NOW,
        updatedAt: NOW
      });
      itemId += 1;
    });
  });
  return foodMenuFileSchema.parse({ categories: categoryRows, items });
}

async function main(): Promise<void> {
  const menu = buildMenu();
  const dest = path.join(PATHS.data, 'menu.json');
  await writeFile(dest, `${JSON.stringify(menu, null, 2)}\n`, 'utf8');
  console.info(`Wrote ${menu.categories.length} categories and ${menu.items.length} dishes to data/menu.json`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
