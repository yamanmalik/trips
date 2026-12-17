// All trip content lives here. Edit this file to update the site.
//
// Google Maps saved lists: paste the share link of each list into `mapsUrl`.
// (In Google Maps: Saved → your list → Share → Copy link.)
// Leave it as '' and the button shows as "Link coming soon".

export const trips = [
  {
    id: 'china',
    title: 'China',
    subtitle: 'Beijing · Shanghai · Zhangjiajie · Chongqing · Hong Kong',
    year: '2027',
    start: '2027-05-13',
    end: '2027-05-31',
    dateLabel: 'May 13 – 31, 2027',
    image: 'img/china.jpg',
    accent: '#e8563f',
    mapsUrl: '',
    summary:
      'Eighteen days across five cities: the Great Wall and the Forbidden City, the Shanghai skyline, the sandstone pillars of Zhangjiajie, Chongqing by night with a panda day trip, and a Hong Kong finish.',
    costs: {
      note: 'Estimates for 3 travelers, excluding international flights. Hotels not booked yet (prices from Trip.com).',
      perPerson: [
        { label: 'Hotels (share of $1,941)', amount: 647 },
        { label: 'Trains, domestic flights, local transport', amount: 450 },
      ],
      totalPerPerson: 1100,
    },
    flights: [
      {
        label: 'Outbound',
        detail: 'Korean Air · JFK → Seoul (ICN) → Beijing',
        when: 'Departs Thu May 13, 2:00 AM · lands Beijing Fri May 14, 9:40 AM',
      },
      {
        label: 'Home',
        detail: 'Cathay Pacific · Hong Kong (HKG) → JFK',
        when: 'Mon May 31',
      },
    ],
    stops: [
      {
        city: 'Beijing',
        dates: 'May 14 – 17',
        nights: 3,
        image: 'img/greatwall.jpg',
        arrive: 'Land 9:40 AM Fri May 14 from Seoul',
        hotel: { name: 'Orange Hotel Liangma River', price: 325 },
        mapsUrl: '',
        plan: [
          'Great Wall at Mutianyu: cable car up, toboggan down. Go early to beat the crowds.',
          'City day: Forbidden City (book tickets ahead, passports needed), Jingshan Park for the view, then the hutongs.',
          'Niujie, Beijing\'s historic Muslim quarter: the mosque and the halal snack street.',
          'Kung fu class (here or in Shanghai).',
        ],
        food: {
          halal: [
            { name: 'Hong Bin Lou (鸿宾楼)', note: 'Halal institution since 1853. Halal Peking duck and lamb dishes.' },
            { name: 'Niujie Halal Man Heng Ji', note: 'Michelin Bib Gourmand. Copper-pot lamb hot pot in Niujie.' },
            { name: 'Xinjiang Crescent Moon', note: 'Uyghur food in a hutong near Dongsi. Lamb skewers, laghman, big-plate chicken.' },
          ],
          other: [
            { name: 'Zhajiangmian (炸酱面)', note: 'Beijing\'s classic noodle bowl. Look for a halal (清真) version in Niujie.' },
          ],
        },
      },
      {
        city: 'Shanghai',
        dates: 'May 17 – 21',
        nights: 4,
        image: 'img/shanghai.jpg',
        arrive: 'G37 high-speed train, 7:52 AM Mon May 17',
        hotel: { name: 'Jinglai Select Hotel, Changshou Rd', price: 486 },
        mapsUrl: '',
        plan: [
          'The Bund at night, then across to Lujiazui and the Shanghai Tower observation deck.',
          'Yu Garden and the old town; French Concession walks around Wukang Road.',
          'Day trip option: water town of Zhujiajiao or Suzhou gardens.',
          'Kung fu class (if not done in Beijing).',
        ],
        food: {
          halal: [
            { name: 'Huifenglou (回风楼)', note: 'Long-running halal restaurant, known for sliced mutton.' },
            { name: 'Tarhar Muslim Restaurant', note: 'Uyghur favorite in Xujiahui, popular with the local Muslim community.' },
            { name: 'Tajine (on the Bund)', note: 'Moroccan restaurant and lounge, described as halal by diners. Confirm when booking.' },
          ],
          other: [
            { name: 'Omakase: Ochiyo, Hulu Sushi, Uni Shushi', note: 'Top-rated sushi counters. About ¥1,000–1,300 pp, book ahead.' },
            { name: 'Lanzhou beef noodles (兰州拉面)', note: 'Hand-pulled noodles, almost always halal and on every block.' },
          ],
        },
      },
      {
        city: 'Zhangjiajie',
        dates: 'May 21 – 25',
        nights: 4,
        image: 'img/zhangjiajie.jpg',
        arrive: 'Flight PVG → DYG, 6:40 AM Fri May 21. Stay in Wulingyuan.',
        hotel: { name: 'Mountain and Bamboo Holiday Inn (Wulingyuan)', price: 441 },
        mapsUrl: '',
        plan: [
          'National Forest Park: Yuanjiajie (the "Avatar" pillars), Bailong Elevator, Tianzi Mountain.',
          'Golden Whip Stream walk on a quieter morning.',
          'Tianmen Mountain: cable car, glass skywalk and Heaven\'s Gate.',
          'Grand Canyon glass bridge if time allows.',
        ],
        food: {
          halal: [
            { name: 'Wulingyuan Uyghur restaurants', note: 'A few Uyghur / Hui spots near the park gate. About ¥50–80 pp. Halal options are thin here, so pack snacks for park days.' },
          ],
          other: [],
        },
      },
      {
        city: 'Chongqing',
        dates: 'May 25 – 29',
        nights: 4,
        image: 'img/chongqing.jpg',
        arrive: 'Train from Zhangjiajie, Tue May 25',
        hotel: { name: 'HomePlus Riverview Hotel', price: 249 },
        mapsUrl: '',
        plan: [
          'Wed May 26: day trip to Chengdu for the Giant Panda Base (go early, pandas are most active in the morning).',
          'Day trip to Dazu Rock Carvings or Wulong Karst (Three Natural Bridges).',
          'Hongyadong and the river at night; Liziba monorail through the building; Jiefangbei.',
        ],
        food: {
          halal: [
            { name: 'Qingjuzhai (庆聚斋)', note: 'In the Muslim Mansion on Zhongxing Rd. Chinese dishes and halal hot pot.' },
            { name: 'Ningxia Hui restaurants (回乡斋)', note: 'Hui-style halal cooking. Check current branches on Amap / Dianping.' },
          ],
          other: [
            { name: 'Chongqing xiaomian (重庆小面)', note: 'The city\'s spicy breakfast noodles.' },
          ],
        },
      },
      {
        city: 'Hong Kong',
        dates: 'May 29 – 31',
        nights: 2,
        image: 'img/hongkong.jpg',
        arrive: 'Flight CKG → HKG, 8:50 AM Sat May 29',
        hotel: { name: 'The Harbourview, Wan Chai', price: 440 },
        mapsUrl: '',
        plan: [
          'Victoria Peak (tram up, walk the Peak circle).',
          'Star Ferry across the harbor, Tsim Sha Tsui promenade at night.',
          'Kowloon Mosque on Nathan Road.',
        ],
        food: {
          halal: [
            { name: 'Chinesology (IFC Mall)', note: 'Halal-certified Cantonese tasting menu. Book at least a day ahead.' },
            { name: 'Cuisine Cuisine (The Mira)', note: 'Halal Cantonese degustation from a dedicated kitchen. Ask for the halal menu.' },
            { name: 'Grand Café (Grand Hyatt, Wan Chai)', note: 'Halal-certified, a short walk from the hotel.' },
          ],
          other: [],
        },
      },
    ],
    tips: [
      { title: 'Payments', body: 'Set up Alipay and WeChat Pay before you go and link a foreign card. Cash is rarely used.' },
      { title: 'Data', body: 'Get an eSIM (Airalo, Holafly, etc.). Roaming data works around the firewall, so Google Maps and WhatsApp keep working.' },
      { title: 'Trains', body: 'Book high-speed trains on Trip.com. Tickets open about 15 days out; bring passports to the station.' },
      { title: 'Halal food', body: 'Look for 清真 (qīngzhēn) on signs. Always check recent reviews to confirm a place is still halal.' },
      { title: 'Apps', body: 'Amap (高德) for maps in mainland China, Didi for rides, Trip.com for everything else.' },
    ],
  },
  {
    id: 'nyc',
    title: 'NYC Christmas',
    subtitle: 'New York City',
    year: '2026',
    start: '2026-12-25',
    end: '2026-12-30',
    dateLabel: 'Dec 25 – 30, 2026',
    image: 'img/nyc.jpg',
    accent: '#3f7be8',
    mapsUrl: '',
    summary:
      'Six days of New York in its holiday best: a Manhattan day, a morning on the slopes at Mountain Creek, a Long Island day, and some very good dinners.',
    days: [
      {
        when: 'Fri Dec 25',
        title: 'Arrive',
        items: [
          'Evening arrival.',
          'Late dinner from Adel\'s Famous Halal Food (the cart at 49th St & 6th Ave) on the way back.',
        ],
      },
      {
        when: 'Day TBD',
        title: 'Manhattan day',
        items: [
          'One World Observatory and the 9/11 Memorial.',
          'Walk the High Line from Hudson Yards down to Chelsea Market.',
          'Rockefeller Center tree, the rink and the Fifth Avenue windows after dark.',
          'Dinner at a halal steakhouse (see below). Brooklyn Bridge is already done.',
        ],
      },
      {
        when: 'Dec 26 or 27 (TBD)',
        title: 'Snowboarding at Mountain Creek',
        items: [
          'Morning session at Mountain Creek, Vernon NJ (about 1.5 hours from Manhattan).',
          'Book lift tickets and rentals online ahead; holiday week sells out and online is cheaper.',
        ],
      },
      {
        when: 'Day before or after snowboarding',
        title: 'Long Island: Bethpage',
        items: ['Bethpage day on Long Island.'],
      },
    ],
    dining: {
      title: 'Halal fine dining',
      note: 'Halal status can change. Confirm when booking.',
      items: [
        { name: 'Boucherie', note: 'French steakhouse. Ask about the halal options when you book.' },
        { name: 'Gosht (Brooklyn)', note: 'Halal steakhouse and burgers.' },
        { name: 'Al Badawi', note: 'Upscale Palestinian, fully halal menu. Brooklyn Heights and Upper East Side.' },
        { name: 'Adel\'s Famous Halal Food', note: 'The late-night chicken-and-rice cart at 49th & 6th.' },
      ],
    },
  },
  {
    id: 'london-monaco',
    title: 'London & Monaco',
    subtitle: 'Nice · Monaco · London',
    year: '2027',
    start: '2027-01-11',
    end: '2027-01-18',
    dateLabel: 'Jan 11 – 18, 2027',
    image: 'img/london.jpg',
    image2: 'img/monaco.jpg',
    accent: '#c9a24a',
    mapsUrl: '',
    summary:
      'Straight through London to the Riviera for two nights in Nice and a day in Monaco, then back to London for three full days of the big sights.',
    days: [
      {
        when: 'Mon Jan 11',
        title: 'Fly to London',
        items: ['Overnight Virgin Atlantic flight, JFK → London Heathrow.'],
      },
      {
        when: 'Tue Jan 12',
        title: 'Land in London, fly on to Nice',
        items: [
          'Land at Heathrow in the morning, then British Airways LHR → Nice at 11:30 AM.',
          'Check in at the Radisson Blu Hotel, Nice (on the Promenade des Anglais).',
          'Evening walk along the Promenade des Anglais and through Vieux Nice; dinner in town.',
        ],
      },
      {
        when: 'Wed Jan 13',
        title: 'Monaco day',
        items: [
          'Train or bus from Nice to Monaco (about 25–40 minutes).',
          'Monaco-Ville on the Rock: Prince\'s Palace (Changing of the Guard at 11:55) and the old town.',
          'The Prince\'s Car Collection at Port Hercule (about 10 AM–6 PM in winter; check before going).',
          'Monte-Carlo Casino, Casino Square and the Hôtel de Paris; walk part of the Grand Prix circuit.',
          'Sunset Blade helicopter flight between Monaco and Nice.',
        ],
      },
      {
        when: 'Thu Jan 14',
        title: 'Nice morning, back to London',
        items: [
          'Morning in Nice: Castle Hill view, Cours Saleya market, old town.',
          'Evening flight back to London; dinner in London.',
        ],
      },
      {
        when: 'Fri Jan 15',
        title: 'Westminster and the West End',
        items: [
          'Big Ben, Westminster Abbey, then St James\'s Park to Buckingham Palace (check the Changing of the Guard schedule; winter is every other day).',
          'Trafalgar Square and the National Gallery (free), Covent Garden.',
          'London Eye at dusk.',
        ],
      },
      {
        when: 'Sat Jan 16',
        title: 'Tower, the City and the South Bank',
        items: [
          'Tower of London and the Crown Jewels (go at opening), then walk Tower Bridge.',
          'St Paul\'s, Millennium Bridge, Tate Modern, Borough Market for lunch.',
          'Sky Garden at sunset (free, book ahead).',
        ],
      },
      {
        when: 'Sun Jan 17',
        title: 'Museums and Kensington',
        items: [
          'British Museum (free; book a time slot).',
          'Hyde Park, Harrods, Kensington; Notting Hill and Portobello Road.',
          'Last big dinner (see halal picks below).',
        ],
      },
      {
        when: 'Mon Jan 18',
        title: 'Fly home',
        items: ['Last morning in London, then the flight home.'],
      },
    ],
    dining: {
      title: 'Halal fine dining',
      note: 'Halal status can change, and France and Monaco rarely certify. Confirm when booking.',
      items: [
        { name: 'BiBi (London, Mayfair)', note: 'Modern Indian fine dining.' },
        { name: 'Colonel Saab (London, Holborn)', note: 'Indian in a grand old banking hall.' },
        { name: 'Grilandia (London, Mayfair)', note: 'Lebanese charcoal grill.' },
        { name: 'Cue Point (London, Notting Hill)', note: 'Halal barbecue, one of Time Out\'s top picks for 2026.' },
        { name: 'Beyrouth Café (Nice)', note: 'Lebanese, uses halal meat.' },
        { name: 'La Goulette (Nice)', note: 'Halal Tunisian: couscous and tajine.' },
        { name: 'Em Sherif (Monaco, Hôtel de Paris)', note: 'Lebanese fine dining. Not certified; ask about halal meat when booking.' },
      ],
    },
    photos: [
      { src: 'img/monaco.jpg', caption: 'Monaco' },
      { src: 'img/london.jpg', caption: 'London' },
    ],
  },
]

// Photos: all public domain (CC0) from Wikimedia Commons, so no credit is required.
// china.jpg   File:Pudong_skyline_at_night_from_Huangpu_River_20260417_(2).jpg
// shanghai.jpg File:Pudong_Skyline_from_The_Bund_20260417.jpg
// nyc.jpg     File:Manhattan_in_the_distance_(Unsplash).jpg
// london.jpg  File:Cloudy_London_skyline_(Unsplash).jpg
// monaco.jpg  File:Vue_du_Port_Hercule_depuis_le_Palais_de_Monaco_(novembre_2021).jpg
// greatwall.jpg File:Great_Wall_of_China,_China_(Unsplash).jpg
// zhangjiajie.jpg File:张家界山峰.jpg
// chongqing.jpg File:Qiansimen_Bridge_at_night_20251027.jpg
// hongkong.jpg File:Evening_skyline_Hong_Kong._(16048556166).jpg
