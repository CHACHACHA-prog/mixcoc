// H01. Stable keys are independent of display order. Strength is an editorial estimate.
const hookahData = (() => {
  const flavors = {
    fruit:['Фрукты','Fruit'],leaf:['Табачный','Tobacco'],herb:['Травы','Herbs'],
    perfume:['Парфюм','Perfume'],other:['Другие','Other'],
    apple:['Яблоко','Apple'], grape:['Виноград','Grape'], peach:['Персик','Peach'],
    melon:['Дыня','Melon'], watermelon:['Арбуз','Watermelon'], mango:['Манго','Mango'],
    pineapple:['Ананас','Pineapple'], cherry:['Вишня','Cherry'], berry:['Ягоды','Berries'],
    citrus:['Цитрус','Citrus'], mint:['Мята','Mint'], ice:['Холод','Cooling'],
    tropical:['Тропики','Tropical'], cream:['Сливочный','Creamy'], dessert:['Десерт','Dessert'],
    spice:['Пряный','Spiced'], tea:['Чай','Tea'], drink:['Напитки','Drinks'],
    floral:['Цветочный','Floral'], nut:['Орехи','Nuts'], pear:['Груша','Pear'],
    banana:['Банан','Banana'], kiwi:['Киви','Kiwi'], plum:['Слива','Plum']
  };
  // H02: approximate sensory groups inferred from notes, not manufacturer ratings.
  const profiles={
    sour:['Кислый','Sour',['citrus','kiwi']],
    sweet:['Сладкий','Sweet',['apple','grape','peach','melon','watermelon','mango','pineapple','cherry','berry','tropical','dessert','pear','banana','plum']],
    tangy:['Кисло-сладкий','Sweet and sour',['pineapple','cherry','berry','kiwi','plum']],
    cool:['Прохладный','Cooling',['mint','ice']],
    spicy:['Пряный','Spiced',['spice']],
    creamy:['Сливочный','Creamy',['cream']],
    dry:['Терпкий','Astringent',['tea']],
    floral:['Цветочный','Floral',['floral']]
  };
  function profileKeys(item){
    const keys=Object.keys(profiles).filter(k=>item.tags.some(tag=>profiles[k][2].includes(tag)));
    if(item.name==='Cola'&&!keys.includes('sweet'))keys.push('sweet');
    if(keys.includes('sour')&&keys.includes('sweet')&&!keys.includes('tangy'))keys.push('tangy');
    if(item.notes?.includes('Кислый')&&!keys.includes('sour'))keys.push('sour');
    return keys;
  }
  const items=[];
  function line(brand, series, strength, list){
    for(const spec of list.split('|')){
      const [name, tags]=spec.split(':');
      items.push({id:[brand,series,name].join('/'),brand,series,name,strength,tags:tags.split(' ')});
    }
  }
  line('DARKSIDE','Core',2,
    'Supernova:ice|Bananapapa:banana|Bounty Hunter:tropical dessert|Cosmo Flower:floral|Dark Ice Cream:cream dessert|Falling Star:mango tropical|Grape Core:grape|Kalee Grap:citrus|Lemonblast:citrus|Mango Lassi:mango cream drink|Needls:spice|Pear:pear|Red Tea:tea|Space Lychee:tropical|Wild Forest:berry|Blackberry:berry|Cola:drink|Double Apple:apple spice');
  line('MustHave','',2,
    'Pinkman:citrus berry|Frosty:ice|Pineapple Rings:pineapple tropical|Melonaide:melon drink|Rocketman:berry cream|Strawberry-Lychee:berry tropical|Kiwi Smoothie:kiwi drink|Mango Slingback:mango tropical|Orange Team:citrus|Lemon-Lime:citrus|Watermelon:watermelon|Milky Rice:cream dessert|Cinnabon:dessert spice|Blueberry:berry|Grapefruit:citrus|Cherry Cola:cherry drink|Choco Mint:dessert mint|Pear:pear|Banana Mama:banana|Ice Cream:cream dessert');
  line('Tangiers','Noir',3,
    'Cane Mint:mint ice|Kashmir Peach:peach spice|Orange Soda:citrus drink|Horchata:drink spice|Peach Iced Tea:peach tea|Blueberry:berry|Watermelon:watermelon|Maraschino Cherry:cherry|Double Orange:citrus|Lemon-Lime:citrus|Brambleberry:berry|Mint:mint|Pineapple:pineapple tropical');
  line('Starbuzz','Exotic',1,
    'Blue Mist:berry ice|White Peach:peach|Pirate’s Cave:citrus drink|Code 69:tropical|Pink:berry|Citrus Mist:citrus|Strawberry Margarita:berry drink|Coconut:tropical cream|Irish Cream:drink cream|Sex on the Beach:tropical drink');
  line('Fumari','',1,
    'White Gummi Bear:pineapple dessert|Ambrosia:melon cream|Spiced Chai:tea spice cream|Mint Chocolate Chill:mint dessert ice|Blueberry Muffin:berry dessert|Island Papaya:tropical|Lemon Loaf:citrus dessert|Watermelon:watermelon|White Peach:peach|Mandarin Zest:citrus|Prickly Pear:tropical|Red Gummi Bear:berry dessert');
  line('Nakhla','Classic',3,
    'Double Apple:apple spice|Mint:mint|Melon:melon|Peach:peach|Cherry:cherry|Grape:grape|Strawberry:berry|Orange:citrus|Lemon:citrus|Mango:mango tropical');
  line('Serbetli','',1,
    'Ice Berry:berry ice|Ice Grapefruit:citrus ice|Lemon Cake:citrus dessert|Double Apple:apple spice|Ice Watermelon:watermelon ice|Ice Mint:mint ice|Ice Peach:peach ice|Ice Lemon:citrus ice');
  line('Element','Water',2,
    'Basil:spice|Lemon:citrus|Mango:mango tropical|Pineapple:pineapple tropical|Grape:grape|Peach:peach|Lychee:tropical|Wildberry:berry');
  // Keep existing shelf keys when the brand, series and Latin flavor name agree.
  const english=name=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
  const legacy=new Map(items.map((x,i)=>[[x.brand,x.series,english(x.name)].join('/'),i]));
  for(const x of marketTobaccos){
    const index=legacy.get([x.brand,x.series,english(x.name)].join('/'));
    if(index!==undefined&&!items[index].packs){
      const old=items[index];
      items[index]={...x,id:old.id,tags:[...new Set([...x.tags.filter(k=>k!=='other'),...old.tags])]};
    }else items.push({...x,id:'market:'+x.packs[0][0]});
  }
  for(const item of items){
    if(item.brand==='MustHave'&&!item.series){
      item.strength=2;
      item.strengthSource={url:'https://musthave.ru/o-brende/',label:['MustHave · 6/10','MustHave · 6/10']};
    }
    if(item.brand==='Tangiers'&&item.series==='Noir'){
      item.strength=2;
      item.strengthSource={url:'https://www.tangiers.us/tobacco',label:['Tangiers Noir · среднее содержание никотина в линейке','Tangiers Noir · medium nicotine content']};
    }
  }
  // Original flavor pairings. Each component refers to a taste, not a specific SKU.
  const blends=[
    ['Виноградный сад','Vineyard','grape mint',80],
    ['Персиковый чай','Peach tea','peach tea',60],
    ['Яблочный пирог','Apple pie','apple dessert',65],
    ['Мятный арбуз','Mint melon','watermelon mint',80],
    ['Лимонный сорбет','Lemon sorbet','citrus cream',65],
    ['Ягодный берег','Berry coast','berry citrus',60],
    ['Манго со сливками','Mango cream','mango cream',70],
    ['Тропический лёд','Tropical ice','pineapple ice',90],
    ['Вишнёвый крем','Cherry cream','cherry cream',60],
    ['Дыня и киви','Melon kiwi','melon kiwi',60],
    ['Цветочный чай','Floral tea','tea floral',85],
    ['Груша с пряностями','Spiced pear','pear spice',80],
    ['Банановый десерт','Banana dessert','banana dessert',65],
    ['Сливовый сад','Plum orchard','plum apple',55],
    ['Тропическое манго','Tropical mango','mango tropical',60],
    ['Ягодная прохлада','Cool berries','berry ice',90],
    ['Цитрусовый чай','Citrus tea','tea citrus',70],
    ['Персик и дыня','Peach melon','peach melon',50]
  ].map(([ru,en,tags,percent])=>({ru,en,tags:tags.split(' '),percent}));
  return {items,flavors,blends,profiles,profileKeys};
})();
