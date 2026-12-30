// SMASHY ROAD 2 - OFFLINE EDITION: Game Catalog Data (100% Original IP)
(function (global) {
  const WORLD_SIZE = 420; // World extends from -420 to +420 (840x840)

  const REGIONS = [
    { id: "city", name: { en: "Metro City", ar: "المدينة الكبرى" }, bounds: [-120, -110, 120, 110], color: "#55606e", desc: { en: "Downtown towers, shops & traffic", ar: "ناطحات سحاب وشوارع وحركة مرور" } },
    { id: "desert", name: { en: "Red Dunes Desert", ar: "صحراء الكثبان" }, bounds: [-400, 110, -40, 400], color: "#d8a863", desc: { en: "Wide dunes, mesas & oasis", ar: "صحراء واسعة وكثبان وواحة" } },
    { id: "village", name: { en: "Sun Village", ar: "القرية الهادئة" }, bounds: [-380, -110, -120, 110], color: "#7da85c", desc: { en: "Cozy homes, fences & windmill", ar: "منازل ريفية وطواحين ومزارع" } },
    { id: "industrial", name: { en: "Ironworks Zone", ar: "المنطقة الصناعية" }, bounds: [120, -110, 390, 110], color: "#6c6960", desc: { en: "Factories, warehouses & cranes", ar: "مصانع ومستودعات ورافعات" } },
    { id: "airport", name: { en: "Skyline Airport", ar: "المطار الدولي" }, bounds: [60, -390, 390, -110], color: "#8a99a8", desc: { en: "Runway, hangars & helipad", ar: "مدرج طائرات وحظائر ومهبط" } },
    { id: "port", name: { en: "Harbor & Lakes", ar: "الميناء والبحيرات" }, bounds: [-40, 110, 390, 400], color: "#2b7fa8", desc: { en: "Docks, piers & open water", ar: "أرصفة بحرية ومياه مفتوحة" } },
    { id: "rural", name: { en: "North Valley", ar: "الوادي الشمالي والأنفاق" }, bounds: [-390, -390, 60, -110], color: "#5e8f4e", desc: { en: "Bridges, tunnels & hidden cabins", ar: "جسور وأنفاق ومناطق ريفية" } },
    { id: "highway", name: { en: "Ring Highway", ar: "الطريق السريع" }, bounds: [-420, -420, 420, 420], color: "#444952", desc: { en: "High-speed loop linking all zones", ar: "طريق سريع يربط جميع المناطق" } }
  ];

  const VEHICLES = [
    {
      id: "sedan", name: { en: "Civic Cruiser", ar: "سيارة مدينة" }, category: "normal",
      price: 0, unlockedByDefault: true, terrain: "land",
      color: 0xe63946, accent: 0xf1faee,
      maxSpeed: 38, accel: 26, handling: 2.7, drift: 0.92, armor: 110,
      size: { w: 2.2, h: 1.5, l: 4.5 }, enginePitch: 1.0
    },
    {
      id: "sports", name: { en: "Viper GT", ar: "سيارة رياضية GT" }, category: "sports",
      price: 350, unlockedByDefault: false, terrain: "land",
      color: 0xff6b00, accent: 0x1d1d1f,
      maxSpeed: 54, accel: 38, handling: 3.1, drift: 0.94, armor: 90,
      size: { w: 2.3, h: 1.25, l: 4.7 }, enginePitch: 1.35
    },
    {
      id: "taxi", name: { en: "Metro Taxi", ar: "سيارة أجرة" }, category: "taxi",
      price: 180, unlockedByDefault: false, terrain: "land",
      color: 0xf9c74f, accent: 0x222222,
      maxSpeed: 40, accel: 28, handling: 2.8, drift: 0.92, armor: 115,
      size: { w: 2.2, h: 1.55, l: 4.5 }, enginePitch: 0.95
    },
    {
      id: "police", name: { en: "Interceptor Unit", ar: "سيارة شرطة" }, category: "police",
      price: 500, unlockedByDefault: false, terrain: "land",
      color: 0x1d3557, accent: 0xffffff,
      maxSpeed: 50, accel: 35, handling: 3.0, drift: 0.93, armor: 140,
      size: { w: 2.25, h: 1.6, l: 4.7 }, enginePitch: 1.2, hasSiren: true
    },
    {
      id: "suv", name: { en: "Dune 4x4", ar: "دفع رباعي" }, category: "suv",
      price: 420, unlockedByDefault: false, terrain: "land",
      color: 0x2a9d8f, accent: 0x264653,
      maxSpeed: 42, accel: 29, handling: 2.5, drift: 0.9, armor: 170,
      size: { w: 2.5, h: 2.0, l: 4.9 }, enginePitch: 0.8
    },
    {
      id: "truck", name: { en: "Cargo Titan", ar: "شاحنة ثقيلة" }, category: "truck",
      price: 650, unlockedByDefault: false, terrain: "land",
      color: 0x577590, accent: 0xf3722c,
      maxSpeed: 33, accel: 20, handling: 2.0, drift: 0.88, armor: 260,
      size: { w: 2.8, h: 2.9, l: 6.8 }, enginePitch: 0.55
    },
    {
      id: "race", name: { en: "Apex Formula", ar: "سيارة سباق" }, category: "race",
      price: 900, unlockedByDefault: false, terrain: "land",
      color: 0xd90429, accent: 0xffd60a,
      maxSpeed: 62, accel: 46, handling: 3.4, drift: 0.95, armor: 80,
      size: { w: 2.35, h: 1.05, l: 5.0 }, enginePitch: 1.7
    },
    {
      id: "muscle", name: { en: "Thunder V8", ar: "كلاسيك V8" }, category: "sports",
      price: 550, unlockedByDefault: false, terrain: "land",
      color: 0x3a0ca3, accent: 0xffffff,
      maxSpeed: 52, accel: 40, handling: 2.85, drift: 0.96, armor: 125,
      size: { w: 2.35, h: 1.35, l: 4.9 }, enginePitch: 0.72
    },
    {
      id: "banana", name: { en: "Turbo Banana", ar: "سيارة الموزة المضحكة" }, category: "quirky",
      price: 750, unlockedByDefault: false, terrain: "land",
      color: 0xffe600, accent: 0x6b4f1d,
      maxSpeed: 48, accel: 36, handling: 3.3, drift: 0.95, armor: 105,
      size: { w: 1.9, h: 1.7, l: 5.2 }, enginePitch: 1.45
    },
    {
      id: "rover", name: { en: "Blocky Rover", ar: "مركبة فضائية" }, category: "quirky",
      price: 1000, unlockedByDefault: false, terrain: "land",
      color: 0x00f5d4, accent: 0x3c096c,
      maxSpeed: 49, accel: 39, handling: 3.0, drift: 0.91, armor: 190,
      size: { w: 2.7, h: 2.0, l: 4.6 }, enginePitch: 1.55
    },
    {
      id: "boat", name: { en: "Wave Runner", ar: "قارب سريع" }, category: "water",
      price: 600, unlockedByDefault: false, terrain: "water",
      color: 0x00b4d8, accent: 0xffffff,
      maxSpeed: 46, accel: 30, handling: 2.9, drift: 0.96, armor: 130,
      size: { w: 2.4, h: 1.2, l: 5.2 }, enginePitch: 1.15
    },
    {
      id: "heli", name: { en: "Sky Chopper", ar: "مروحية طائرة" }, category: "air",
      price: 1400, unlockedByDefault: false, terrain: "air",
      color: 0xef233c, accent: 0xedf2f4,
      maxSpeed: 56, accel: 34, handling: 2.8, drift: 0.94, armor: 150,
      size: { w: 2.6, h: 2.8, l: 5.8 }, enginePitch: 0.5
    }
  ];

  const CHARACTERS = [
    { id: "runner", name: { en: "Tariq", ar: "طارق" }, role: { en: "Street Driver", ar: "سائق شوارع" }, price: 0, unlockedByDefault: true, skin: 0xf1c27d, shirt: 0xe63946, pants: 0x1d3557, hat: 0x222222, speedBonus: 1.0 },
    { id: "racer", name: { en: "Layla", ar: "ليلى" }, role: { en: "Pro Racer", ar: "متسابقة محترفة" }, price: 250, unlockedByDefault: false, skin: 0xe0ac69, shirt: 0xff6b00, pants: 0x1d1d1f, hat: 0xd90429, speedBonus: 1.12 },
    { id: "mechanic", name: { en: "Omar", ar: "عمر" }, role: { en: "Mechanic", ar: "ميكانيكي" }, price: 300, unlockedByDefault: false, skin: 0xc68642, shirt: 0x2a9d8f, pants: 0x264653, hat: 0xf4a261, speedBonus: 1.05 },
    { id: "explorer", name: { en: "Nadia", ar: "نادية" }, role: { en: "Explorer", ar: "مستكشفة" }, price: 400, unlockedByDefault: false, skin: 0xf1c27d, shirt: 0x8ab17d, pants: 0x6b4f1d, hat: 0x5c4033, speedBonus: 1.15 },
    { id: "pilot", name: { en: "Kareem", ar: "كريم" }, role: { en: "Sky Pilot", ar: "طيار محترف" }, price: 650, unlockedByDefault: false, skin: 0xd2996c, shirt: 0x1d3557, pants: 0x333333, hat: 0x0b132b, speedBonus: 1.08 },
    { id: "detective", name: { en: "Salma", ar: "سلمى" }, role: { en: "Detective", ar: "محققة" }, price: 500, unlockedByDefault: false, skin: 0xfad2b4, shirt: 0x6c757d, pants: 0x212529, hat: 0x343a40, speedBonus: 1.1 },
    { id: "builder", name: { en: "Ziad", ar: "زياد" }, role: { en: "Heavy Ops", ar: "عامل ثقيل" }, price: 350, unlockedByDefault: false, skin: 0xb57c4c, shirt: 0xf9c74f, pants: 0x457b9d, hat: 0xffc300, speedBonus: 1.02 },
    { id: "champion", name: { en: "Nova", ar: "نوفا" }, role: { en: "Gold Legend", ar: "أسطورة ذهبية" }, price: 1200, unlockedByDefault: false, skin: 0xf1c27d, shirt: 0xffd60a, pants: 0x14213d, hat: 0xffffff, speedBonus: 1.2 }
  ];

  const MISSIONS = [
    {
      id: "m_survival_1", type: "survival",
      name: { en: "Heat Survival 60s", ar: "تحدي البقاء 60 ثانية" },
      desc: { en: "Survive a live chase for 60 seconds without getting busted.", ar: "ابقَ على قيد الحياة أثناء المطاردة لمدة 60 ثانية." },
      target: 60, timeLimit: 0, rewardCoins: 200, rewardXp: 150, unlockChar: null
    },
    {
      id: "m_drive_city", type: "driving",
      name: { en: "Downtown Express", ar: "توصيلة وسط المدينة" },
      desc: { en: "Reach all 4 checkpoints across Metro City.", ar: "صل إلى جميع النقاط الأربع في وسط المدينة." },
      checkpoints: [{ x: 0, z: -60 }, { x: 80, z: -20 }, { x: 60, z: 75 }, { x: -75, z: 50 }],
      timeLimit: 75, rewardCoins: 220, rewardXp: 160
    },
    {
      id: "m_time_highway", type: "time",
      name: { en: "Highway Blitz", ar: "سباق الطريق السريع" },
      desc: { en: "Race through the airport & industrial highway checkpoints before time runs out.", ar: "اقطع نقاط المطار والمنطقة الصناعية قبل نفاد الوقت." },
      checkpoints: [{ x: 140, z: -220 }, { x: 260, z: -150 }, { x: 260, z: 20 }, { x: 150, z: 80 }],
      timeLimit: 65, rewardCoins: 300, rewardXp: 220
    },
    {
      id: "m_explore_desert", type: "exploration",
      name: { en: "Desert Oasis Discovery", ar: "اكتشاف واحة الصحراء" },
      desc: { en: "Explore Red Dunes Desert and discover the secret oasis beacon.", ar: "استكشف صحراء الكثبان واعثر على الواحة المخفية." },
      checkpoints: [{ x: -240, z: 240 }],
      timeLimit: 0, rewardCoins: 250, rewardXp: 180
    },
    {
      id: "m_npc_village", type: "npc",
      name: { en: "Meet the Village Elder", ar: "مقابلة شيخ القرية" },
      desc: { en: "Travel to Sun Village and meet the contact near the windmill.", ar: "توجه إلى القرية الهادئة وقابل الشخصية بجانب الطاحونة." },
      checkpoints: [{ x: -245, z: 0 }],
      timeLimit: 90, rewardCoins: 240, rewardXp: 175
    },
    {
      id: "m_vehicle_airport", type: "vehicle",
      name: { en: "Runway Speed Run", ar: "تحدي سرعة المدرج" },
      desc: { en: "Blast down the Skyline Airport runway and hit both beacons.", ar: "انطلق بأقصى سرعة عبر مدرج المطار وحقق النقطتين." },
      checkpoints: [{ x: 130, z: -250 }, { x: 330, z: -250 }],
      timeLimit: 55, rewardCoins: 280, rewardXp: 200
    },
    {
      id: "m_port_dock", type: "driving",
      name: { en: "Harbor Delivery", ar: "مهمة الميناء البحري" },
      desc: { en: "Navigate the harbor piers and reach the lighthouse dock.", ar: "تجوّل بين أرصفة الميناء وصل إلى نهاية الرصيف." },
      checkpoints: [{ x: 160, z: 160 }, { x: 240, z: 215 }],
      timeLimit: 80, rewardCoins: 260, rewardXp: 190
    },
    {
      id: "m_secret_tunnel", type: "secret",
      name: { en: "Secret Valley Cabin", ar: "الكوخ السري في الوادي" },
      desc: { en: "Pass through North Valley bridge & tunnel to uncover a hidden reward.", ar: "اعبر الجسر والنفق في الوادي الشمالي لاكتشاف المكافأة السرية." },
      checkpoints: [{ x: -200, z: -240 }, { x: -310, z: -310 }],
      timeLimit: 0, rewardCoins: 420, rewardXp: 320, unlockChar: "explorer"
    },
    {
      id: "m_survival_elite", type: "survival",
      name: { en: "Most Wanted 120s", ar: "الأكثر طلباً 120 ثانية" },
      desc: { en: "Outlast interceptors, roadblocks, and choppers for 2 minutes!", ar: "انجُ من المطاردات والحواجز والمروحية لمدة دقيقتين!" },
      target: 120, timeLimit: 0, rewardCoins: 550, rewardXp: 400
    },
    {
      id: "m_friend_score", type: "friend",
      name: { en: "Score Hunter 1500", ar: "تحدي 1500 نقطة" },
      desc: { en: "Score 1500 points in a single run. Great for local friend duels!", ar: "حقق 1500 نقطة في جولة واحدة لتحدي أصدقائك!" },
      targetScore: 1500, timeLimit: 120, rewardCoins: 380, rewardXp: 280
    }
  ];

  // 16 hidden collectibles across all 8 regions
  const COLLECTIBLES = [
    { id: "c01", region: "city", x: 0, z: -90, name: { en: "Plaza Star", ar: "نجمة الساحة" } },
    { id: "c02", region: "city", x: 92, z: 45, name: { en: "Rooftop Token", ar: "رمز المدينة" } },
    { id: "c03", region: "desert", x: -160, z: 200, name: { en: "Dune Gem", ar: "جوهرة الكثبان" } },
    { id: "c04", region: "desert", x: -310, z: 300, name: { en: "Canyon Relic", ar: "أثر الوادي" } },
    { id: "c05", region: "desert", x: -240, z: 245, name: { en: "Oasis Pearl", ar: "لؤلؤة الواحة" } },
    { id: "c06", region: "village", x: -230, z: -30, name: { en: "Mill Key", ar: "مفتاح الطاحونة" } },
    { id: "c07", region: "village", x: -320, z: 65, name: { en: "Barn Crest", ar: "شعار المزرعة" } },
    { id: "c08", region: "industrial", x: 240, z: -40, name: { en: "Iron Gear", ar: "الترس الحديدي" } },
    { id: "c09", region: "industrial", x: 320, z: 75, name: { en: "Factory Core", ar: "نواة المصنع" } },
    { id: "c10", region: "airport", x: 180, z: -290, name: { en: "Pilot Wing", ar: "جناح الطيار" } },
    { id: "c11", region: "airport", x: 340, z: -210, name: { en: "Tower Beacon", ar: "منارة البرج" } },
    { id: "c12", region: "port", x: 180, z: 180, name: { en: "Anchor Coin", ar: "عملة المرساة" } },
    { id: "c13", region: "port", x: 295, z: 280, name: { en: "Lake Crystal", ar: "كريستال البحيرة" } },
    { id: "c14", region: "rural", x: -160, z: -230, name: { en: "Bridge Seal", ar: "ختم الجسر" } },
    { id: "c15", region: "rural", x: -310, z: -305, name: { en: "Secret Compass", ar: "البوصلة السرية" } },
    { id: "c16", region: "highway", x: 0, z: -360, name: { en: "Highway Crown", ar: "تاج الطريق" } }
  ];

  const ACHIEVEMENTS = [
    { id: "a_first_drive", name: { en: "First Ride", ar: "أول قيادة" }, desc: { en: "Get into any vehicle.", ar: "اركب أي مركبة." }, reward: 100 },
    { id: "a_wanted_3", name: { en: "Public Enemy", ar: "مطلوب بقوة" }, desc: { en: "Reach Wanted Level 3.", ar: "صل إلى مستوى مطاردة 3." }, reward: 200 },
    { id: "a_wanted_5", name: { en: "Legend of the Road", ar: "أسطورة المطاردة" }, desc: { en: "Reach Wanted Level 5.", ar: "صل إلى مستوى مطاردة 5." }, reward: 500 },
    { id: "a_mission_1", name: { en: "Mission Complete", ar: "مهمة أولى" }, desc: { en: "Complete your first mission.", ar: "أكمل أول مهمة." }, reward: 150 },
    { id: "a_mission_5", name: { en: "Pro Operative", ar: "محترف المهام" }, desc: { en: "Complete 5 missions.", ar: "أكمل 5 مهام." }, reward: 400 },
    { id: "a_collect_5", name: { en: "Treasure Seeker", ar: "باحث عن الكنوز" }, desc: { en: "Find 5 hidden artifacts.", ar: "اعثر على 5 مقتنيات مخفية." }, reward: 250 },
    { id: "a_collect_16", name: { en: "Master Collector", ar: "جامع الأسرار" }, desc: { en: "Find all 16 artifacts.", ar: "اعثر على جميع المقتنيات الـ 16." }, reward: 1000 },
    { id: "a_distance_5k", name: { en: "Road Warrior", ar: "بطل الطرق" }, desc: { en: "Travel 5,000 meters total.", ar: "اقطع مسافة 5000 متر إجمالاً." }, reward: 300 },
    { id: "a_score_2000", name: { en: "High Roller", ar: "نتيجة خارقة" }, desc: { en: "Score 2,000+ in one run.", ar: "حقق 2000 نقطة في جولة واحدة." }, reward: 350 },
    { id: "a_garage_4", name: { en: "Car Collector", ar: "عاشق السيارات" }, desc: { en: "Own 4 vehicles.", ar: "امتلك 4 مركبات." }, reward: 300 },
    { id: "a_explorer_all", name: { en: "World Traveler", ar: "رحّالة العالم" }, desc: { en: "Visit all 7 main regions.", ar: "زر جميع المناطق السبع الرئيسية." }, reward: 450 },
    { id: "a_multi_join", name: { en: "Squad Up", ar: "روح الفريق" }, desc: { en: "Play a local multiplayer match.", ar: "العب جولة جماعية محلية." }, reward: 250 }
  ];

  global.GAME_DATA = {
    WORLD_SIZE,
    REGIONS,
    VEHICLES,
    CHARACTERS,
    MISSIONS,
    COLLECTIBLES,
    ACHIEVEMENTS
  };
})(window);
