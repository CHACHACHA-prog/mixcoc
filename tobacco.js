// H01. Stable keys are independent of display order. Strength is an editorial estimate.
const hookahData = (() => {
  const flavors = {
    menthol:['Ментол','Menthol'],coffee:['Кофе','Coffee'],pine:['Хвоя','Pine'],candy:['Сладости','Candy'],
    pastry:['Выпечка','Pastry'],chocolate:['Шоколад','Chocolate'],cocktail:['Коктейли','Cocktails'],
    soda:['Газировки','Sodas'],coconut:['Кокос','Coconut'],tart:['Кислинка','Tart'],bitter:['Горечь','Bitterness'],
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
    sour:['Кислый','Sour',['citrus','kiwi','tart']],
    sweet:['Сладкий','Sweet',['apple','grape','peach','melon','watermelon','mango','pineapple','cherry','berry','tropical','dessert','pear','banana','plum']],
    tangy:['Кисло-сладкий','Sweet and sour',['pineapple','cherry','berry','kiwi','plum']],
    cool:['Прохладный','Cooling',['mint','ice','menthol']],
    spicy:['Пряный','Spiced',['spice']],
    creamy:['Сливочный','Creamy',['cream','coconut']],
    dry:['Терпкий','Astringent',['tea','coffee']],
    floral:['Цветочный','Floral',['floral']]
  };
  function profileKeys(item){
    const keys=Object.keys(profiles).filter(k=>item.tags.some(tag=>profiles[k][2].includes(tag)));
    if(item.name==='Cola'&&!keys.includes('sweet'))keys.push('sweet');
    if(item.notes?.includes('Кислый')&&!keys.includes('sour'))keys.push('sour');
    if(keys.includes('sour')&&keys.includes('sweet')&&!keys.includes('tangy'))keys.push('tangy');
    return keys;
  }
  const notePatterns={
    menthol:/ментол|menthol/i,coffee:/кофе|капучино|эспрессо|coffee|espresso|cappuccino/i,
    pine:/хво|можжевел|еловый|pine needle|juniper/i, candy:/леден|мармелад|жвач|конфет|candy|bubble ?gum/i,
    pastry:/пирог|печенье|выпеч|кекс|маффин|cookie|muffin|cake/i, chocolate:/шоколад|какао|choco|cacao/i,
    cocktail:/мохито|колада|маргарита|дайкири|mojito|colada|margarita/i,
    soda:/лимонад|газиров|кола\b|lemonade|soda|\bcola\b/i, coconut:/кокос|coconut/i,
    tart:/кисл|кислин|sour|nord star/i, bitter:/горьк|гореч|bitter/i
  };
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
  // Listed in Fumari's Mix Series. Leave unverified strength unknown.
  line('Fumari','',0,
    'Blueberry N’ice:berry ice|Tangelo:citrus|Watermelon Sugamint:watermelon mint|Sweet Mint:mint|Caribbean Colada:pineapple tropical cream|Razzberry Bliss:berry|Caramel Kiss:dessert|Mint:mint|Aloha Mango:mango|Citrus Mint:citrus mint|Strawberry Jam:berry dessert|Passionfruit Sangria:tropical drink|Citrus Tea:citrus tea|Banana Custard:banana cream dessert|French Vanilla:cream dessert|Mojito Mojo:citrus mint cocktail|Guava:tropical|Lemon Mint:citrus mint|Purple Grape:grape');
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
  // H12. Exact Russian names and product URLs from the MustHave catalog.
  for(const [id,ru,keys,maker] of [
    ["MustHave//Quince", "Айва", "fruit", "/tabak-dlya-kalyana-musthave-quince/"],
    ["MustHave//Elderberry", "Бузина", "berry", "/tabak-dlya-kalyana-musthave-elderberry/"],
    ["MustHave//Vanilla Cream", "Ванильный крем", "cream dessert", "/tabak-dlya-kalyana-musthave-vanilla-cream/"],
    ["MustHave//Mulled Wine", "Глинтвейн", "drink spice", "/tabak-dlya-kalyana-musthave-mulled-wine/"],
    ["MustHave//Red Bomb", "Гранат", "fruit", "/tabak-dlya-kalyana-musthave-red-bomb/"],
    ["MustHave//Garnet Grape", "Гранат и виноград", "fruit grape", "/tabak-dlya-kalyana-musthave-garnet-grape/"],
    ["MustHave//Guanapapa", "Гуанабана и папайя", "tropical", "/tabak-dlya-kalyana-musthave-guanapapa/"],
    ["MustHave//Blackberry", "Ежевика", "berry", "/tabak-dlya-kalyana-musthave-blackberry/"],
    ["MustHave//Cacao", "Какао и маршмеллоу", "dessert", "/tabak-dlya-kalyana-musthave-cacao/"],
    ["MustHave//Caribbean Rum", "Карибский ром", "drink", "/tabak-dlya-kalyana-musthave-caribbean-rum/"],
    ["MustHave//Green Fizz", "Киви, кактус и абсент", "kiwi drink", "/tabak-dlya-kalyana-musthave-green-fizz/"],
    ["MustHave//Nord Star", "Кислая вишня", "cherry", "/tabak-dlya-kalyana-musthave-nord-star/"],
    ["MustHave//Sour Apple", "Кислое яблоко", "apple", "/tabak-dlya-kalyana-musthave-sour-apple/"],
    ["MustHave//Sour Citrus", "Кислые цитрусы", "citrus", "/tabak-dlya-kalyana-musthave-sour-citrus/"],
    ["MustHave//Maple Pecan", "Кленовый пекан", "nut dessert", "/tabak-dlya-kalyana-musthave-maple-pecan/"],
    ["MustHave//Cranberry", "Клюква", "berry", "/tabak-dlya-kalyana-musthave-cranberry/"],
    ["MustHave//Coconut Shake", "Кокосовый шейк", "tropical cream", "/tabak-dlya-kalyana-musthave-coconut-shake/"],
    ["MustHave//Cola", "Кола", "drink", "/tabak-dlya-kalyana-musthave-cola/"],
    ["MustHave//Red Tea", "Красный чай", "tea", "/tabak-dlya-kalyana-musthave-red-tea/"],
    ["MustHave//Cream Soda", "Крем сода", "drink cream", "/tabak-dlya-kalyana-musthave-cream-soda/"],
    ["MustHave//Gooseberry", "Крыжовник", "berry", "/tabak-dlya-kalyana-musthave-gooseberry/"],
    ["MustHave//Unicorn Treats", "Кукурузные палочки и безе", "dessert", "/tabak-dlya-kalyana-musthave-unicorn-treats/"],
    ["MustHave//Lemongrass", "Лемонграсс", "herb citrus", "/tabak-dlya-kalyana-musthave-lemongrass/"],
    ["MustHave//Baikal", "Лесные травы и хвоя", "herb", "/tabak-dlya-kalyana-musthave-baikal/"],
    ["MustHave//Lemon Pie", "Лимонный пирог", "citrus dessert", "/tabak-dlya-kalyana-musthave-lemon-pie/"],
    ["MustHave//Mandarin", "Мандарин", "citrus", "/tabak-dlya-kalyana-musthave-mandarin/"],
    ["MustHave//Marula", "Марула", "tropical", "/tabak-dlya-kalyana-musthave-marula/"],
    ["MustHave//Honey Holls", "Медовые леденцы", "dessert", "/tabak-dlya-kalyana-musthave-honey-holls/"],
    ["MustHave//Milk Oolong", "Молочный улун", "tea cream", "/tabak-dlya-kalyana-musthave-milk-oolong/"],
    ["MustHave//Pearl Pool", "Моринга и тропические фрукты", "herb tropical", "/tabak-dlya-kalyana-musthave-pearl-pool/"],
    ["MustHave//Sea Buckthorn Tea", "Облепиховый чай", "berry tea", "/tabak-dlya-kalyana-musthave-sea-backthorn-tea/"],
    ["MustHave//Cucunade", "Огуречный лимонад", "drink", "/tabak-dlya-kalyana-musthave-cucunade/"],
    ["MustHave//Prosecco", "Просекко", "drink", "/tabak-dlya-kalyana-musthave-prosecco/"],
    ["MustHave//Passion Plum", "Слива и маракуйя", "plum tropical", "/tabak-dlya-kalyana-musthave-passion-plum/"],
    ["MustHave//Candy Cow", "Сливочная карамель", "cream dessert", "/tabak-dlya-kalyana-musthave-candy-cow/"],
    ["MustHave//Feijoa", "Фейхоа", "tropical", "/tabak-dlya-kalyana-musthave-feijoa/"],
    ["MustHave//Pistachio", "Фисташка", "nut", "/tabak-dlya-kalyana-musthave-pistachio/"],
    ["MustHave//Pistachio Cake", "Фисташковый пирог", "nut dessert", "/tabak-dlya-kalyana-musthave-pistachio-cake/"],
    ["MustHave//Citrus Spritz", "Цитрусовый коктейль", "citrus drink", "/tabak-dlya-kalyana-musthave-citrus-spritz/"],
    ["MustHave//Earl Grey", "Чай Эрл Грей", "tea", "/tabak-dlya-kalyana-musthave-earl-grey/"],
    ["MustHave//Masala Tea", "Чай масла", "tea spice", "/tabak-dlya-kalyana-musthave-masala-tea/"],
    ["MustHave//Cheesecake", "Чизкейк", "cream dessert", "/tabak-dlya-kalyana-musthave-cheesecake/"],
    ["MustHave//Cookie", "Шоколадное печенье", "dessert", "/tabak-dlya-kalyana-musthave-cookie/"],
    ["MustHave//Violet", "Экзотический лимонад", "tropical drink", "/tabak-dlya-kalyana-musthave-violet/"],
    ["MustHave//Estragon", "Эстрагон", "herb", "/tabak-dlya-kalyana-musthave-estragon/"],
    ["MustHave//Charlotte Pie", "Яблочный пирог", "apple dessert", "/tabak-dlya-kalyana-musthave-charlotte-pie/"],
  ])items.push({id,name:id.split('//')[1]+' · '+ru,brand:'MustHave',series:'',tags:keys.split(' '),maker});
  for(const item of items){
    const label=[item.name,...(item.notes||[])].join(' ');
    for(const [key,pattern] of Object.entries(notePatterns)){
      if(pattern.test(label)&&!item.tags.includes(key))item.tags.push(key);
    }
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
  const battle='https://hub.hookahbattle.com/en/report-hookah-battle-mix-stories-2026/';
  const fumari='https://www.fumari.com/blog/hookah-master-mix-series-';
  const mh='https://musthave.ru/showmixes/view/';
  // Each component keeps the source name, proportions and an exact catalog ID when available.
  const recommendations=[
    ['oh-she-nice','Oh She N’ice','Oh She N’ice','venue','Palmz Hookah Lounge · Tracie',fumari+'oh-she-nice/',3,[
      ['Fumari Blueberry N’ice','berry ice',1],
      ['Fumari Ambrosia','melon cream',1,'Fumari//Ambrosia'],
      ['Fumari Tangelo','citrus',1]
    ]],
    ['secret-oasis','Secret Oasis','Secret Oasis','venue','Tabac Cafe & Hookah · Fatma',fumari+'secret-oasis/',3,[
      ['Fumari Watermelon Sugamint','watermelon mint',1],
      ['Fumari White Peach','peach',1,'Fumari//White Peach'],
      ['Fumari Sweet Mint','mint',1]
    ]],
    ['malibu-bliss','Malibu Bliss','Malibu Bliss','venue','Puffin O’s Hookah Catering · Patrick Andriasian',fumari+'malibu-bliss/',100,[
      ['Fumari Blueberry Muffin','berry dessert',50,'Fumari//Blueberry Muffin'],
      ['Fumari Caribbean Colada','pineapple tropical cream',25],
      ['Fumari Razzberry Bliss','berry',25]
    ]],
    ['dont-be-chai','Don’t Be Chai','Don’t Be Chai','published','Fumari · Jabbar',fumari+'dont-be-chai/',100,[
      ['Fumari Caramel Kiss','dessert',50],
      ['Fumari Spiced Chai','tea spice cream',40,'Fumari//Spiced Chai'],
      ['Fumari Mint','mint',10]
    ]],
    ['cali-cruisin','Cali Cruisin’','Cali Cruisin’','venue','Tabac San Diego · Wendy Louthanova',fumari+'cali-cruisin/',100,[
      ['Fumari Aloha Mango','mango',25],['Fumari Citrus Mint','citrus mint',25],
      ['Fumari Strawberry Jam','berry dessert',25],['Fumari Watermelon','watermelon',25]
    ]],
    ['chill-potion','Chill Potion','Chill Potion','venue','Tabac Cafe & Hookah · Wendy Louthanova',fumari+'chill-potion/',100,[
      ['Fumari Passionfruit Sangria','tropical drink',20],['Fumari Watermelon','watermelon',30],
      ['Fumari Ambrosia','melon cream',20],['Fumari Mint','mint',30]
    ]],
    ['just-cozy','Just Cozy','Just Cozy','venue','Tabac Cafe & Hookah · Wendy Louthanova',fumari+'just-cozy/',100,[
      ['Fumari Banana Custard','banana cream dessert',25],['Fumari French Vanilla','cream dessert',25],
      ['Fumari Blueberry Muffin','berry dessert',25],['Fumari Spiced Chai','tea spice cream',25]
    ]],
    ['holly-berry','Holly-Berry','Holly-Berry','published','Fumari · Bayram Aliyev',fumari+'holly-berry/',100,[
      ['Fumari Blueberry Muffin','berry dessert',50],['Fumari Caribbean Colada','pineapple tropical cream',25],
      ['Fumari Citrus Tea','citrus tea',25]
    ]],
    ['tropic-hot','Tropic Like It’s Hot','Tropic Like It’s Hot','published','Fumari · Rob Pecoraro',fumari+'tropic-like-its-hot/',100,[
      ['Fumari Caribbean Colada','pineapple tropical cream',50],['Fumari Banana Custard','banana cream dessert',30],
      ['Fumari Island Papaya','tropical',20]
    ]],
    ['jam-boozy','Jam Boozy','Jam Boozy','venue','Nimbus Hookahs · Taz Hashemee',fumari+'jam-boozy/',100,[
      ['Fumari Strawberry Jam','berry dessert',50],['Fumari Mojito Mojo','citrus mint cocktail',30],['Fumari Watermelon','watermelon',20]
    ]],
    ['nimbus-nights','Nimbus Nights','Nimbus Nights','venue','Nimbus Hookahs · Taz Hashemee',fumari+'nimbus-nights/',3,[
      ['Fumari White Peach','peach',1],['Fumari Guava','tropical',1],['Fumari Lemon Mint','citrus mint',1]
    ]],
    ['spiced-punch','Spiced Punch','Spiced Punch','venue','Daniil · Hookah Battle Hall of Fame',fumari+'spiced-punch/',3,[
      ['Fumari Purple Grape','grape',1],['Fumari Spiced Chai','tea spice cream',1],['Fumari Tangelo','citrus',1]
    ]],
    ['seoul-night-breeze','Seoul Night Breeze','Seoul Night Breeze','venue','Shisha Nuevo · Hookah Battle Mix & Stories 2026',battle,100,[
      ['MustHave Citrus Spritz','citrus cocktail',35,'MustHave//Citrus Spritz'],['MustHave Prosecco','drink',35,'MustHave//Prosecco'],
      ['BAZA Peony','floral',20],['MustHave Frosty','ice',10,'MustHave//Frosty']
    ]],
    ['bekethelltbc-2026','Микс BeketHellTBC','BeketHellTBC blend','venue','BeketHellTBC · Hookah Battle Mix & Stories 2026',battle,100,[
      ['HELL Zmorra','other',40],['SARMA Banana Soufflé','banana dessert',40],
      ['DARKSIDE Bergamonstr','citrus',10],['Black Burn Green Tea','tea',10]
    ]],
    ['shishafame-2026','Микс ShishaFame','ShishaFame blend','venue','ShishaFame · Hookah Battle Mix & Stories 2026',battle,100,[
      ['MustHave Kiwi Smoothie','kiwi drink',40,'MustHave//Kiwi Smoothie'],['DARKSIDE Wild Forest','berry',40,'DARKSIDE/Core/Wild Forest'],
      ['Black Burn Grape','grape',20]
    ]],
    ['pina-colada','Пина колада','Piña Colada','classic','MustHave',mh+'928/',100,[
      ['MustHave Pineapple Rings','pineapple tropical',40,'MustHave//Pineapple Rings'],
      ['MustHave Кокосовый шейк','tropical cream',30,'MustHave//Coconut Shake'],
      ['MustHave Карибский ром','drink',20,'MustHave//Caribbean Rum'],
      ['MustHave Охлаждающий','ice',10,'MustHave//Frosty']
    ]],
    ['sour-gum','Кисло-сладкая жвачка','Sweet and Sour Gum','published','MustHave',mh+'1142/',100,[
      ['MustHave Lemon-Lime','citrus',50,'market:1368'],
      ['MustHave Sweet Melon','melon',40,'market:1272'],
      ['MustHave Ice Mint','mint',10,'market:1023']
    ]],
    ['green-detox','Зелёный детокс','Green Detox','published','MustHave',mh+'503/',100,[
      ['MustHave Kiwi Smoothie','kiwi drink',40,'MustHave//Kiwi Smoothie'],
      ['MustHave Эстрагон','herb',30,'MustHave//Estragon'],
      ['MustHave Фейхоа','tropical',20,'MustHave//Feijoa'],
      ['MustHave Охлаждающий','ice',10,'MustHave//Frosty']
    ]],
    ['double-apple-mint','Двойное яблоко и мята','Double Apple and Mint','classic','MixLab','',100,[
      ['Nakhla Double Apple','apple spice',80,'Nakhla/Classic/Double Apple'],
      ['Nakhla Mint','mint',20,'Nakhla/Classic/Mint']
    ]],
    ['classic-lemon-mint','Лимон и мята','Lemon and Mint','classic','MixLab','',100,[
      ['Nakhla Lemon','citrus',80,'Nakhla/Classic/Lemon'],
      ['Nakhla Mint','mint',20,'Nakhla/Classic/Mint']
    ]],
    ['classic-grape-mint','Виноград и мята','Grape and Mint','classic','MixLab','',100,[
      ['Nakhla Grape','grape',80,'Nakhla/Classic/Grape'],
      ['Nakhla Mint','mint',20,'Nakhla/Classic/Mint']
    ]]
  ].map(([id,ru,en,category,credit,url,total,parts])=>({
    id,ru,en,category,credit,url,total,parts:parts.map(([name,tags,share,id])=>({
      name,tags:tags.split(' '),share,id:id||(name.startsWith('Fumari ')?'Fumari//'+name.slice(7):null)
    }))
  }));
  return {items,flavors,blends,recommendations,profiles,profileKeys};
})();
