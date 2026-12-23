// All trip content lives here. Edit this file to update the site.
//
// Google Maps saved lists: paste the share link of each list into `mapsUrl`.
// (In Google Maps: Saved → your list → Share → Copy link.)
// Leave it as '' and the button stays hidden.
//
// participants: id + initials draw the round avatars; `from` is the airport shown in "Who's going".
// currencies: shown first when adding an expense (first one is the default). Any other
// currency can still be picked. Balances are kept in US dollars.
// arrivals: one leg per destination airport. Each leg lists the airports people fly in from
// (`from`, by participant id) and who is already there (`here`). Legs draw the merged route ticket.

export const trips = [
  {
    id: 'china',
    currencies: ['CNY', 'HKD', 'USD', 'CAD'],
    participants: [
      { id: 'yaman', initials: 'YM', name: 'Yaman Malik', city: 'New York City', country: 'US', from: 'JFK' },
      { id: 'shehryar', initials: 'SM', name: 'Shehryar Malik', city: 'Ottawa', country: 'CA', from: 'YUL' },
      { id: 'abeer', initials: 'AL', name: 'Abeer Liaqat', city: 'Mississauga', country: 'CA', from: 'YYZ' },
    ],
    arrivals: [
      {
        to: 'PEK',
        label: 'Beijing · May 14',
        from: [
          { code: 'JFK', who: ['yaman'] },
          { code: 'YUL', who: ['shehryar'] },
          { code: 'YYZ', who: ['abeer'] },
        ],
      },
    ],
    departLeg: { when: 'Thu May 13 · everyone flies to Beijing', title: 'JFK, YUL and YYZ to PEK' },
    homeLeg: { when: 'Mon May 31 · Cathay Pacific', title: 'Home from Hong Kong' },
    title: 'China',
    subtitle: 'Beijing · Shanghai · Zhangjiajie · Chongqing · Hong Kong',
    year: '2027',
    start: '2027-05-13',
    end: '2027-05-31',
    dateLabel: 'May 13 – 31, 2027',
    shortDates: 'May 13–31',
    length: '18 days',
    stat: { label: 'Per person', value: '~$1,900' },
    cardStat: { label: 'Cities', value: '5' },
    image: 'img/china.jpg',
    accent: '#e8563f',
    mapsUrl: '',
    summary:
      'Eighteen days across five cities: the Great Wall and the Forbidden City, the Shanghai skyline, the sandstone pillars of Zhangjiajie, Chongqing by night with a panda day trip, and a Hong Kong finish.',
    projection: {
      note: 'Estimates for 3 travelers, excluding flights to and from home. Hotels not booked yet (prices from Trip.com).',
      items: [
        { key: 'hotels', label: 'Hotels', amount: 647, note: 'Share of $1,941 for 17 nights' },
        { key: 'transport', label: 'Trains, flights, local transport', amount: 450, note: 'High-speed trains, two domestic flights, metro' },
        { key: 'food', label: 'Food', amount: 540, note: 'About $30 a day, halal spots and street food' },
        { key: 'activities', label: 'Activities', amount: 280, note: 'Great Wall cable car, Forbidden City, Shanghai Tower, Zhangjiajie, pandas, kung fu' },
      ],
      curve: [0.3, 1.2, 1.5, 1, 1.3, 1, 1, 1, 1.4, 1.6, 1.4, 1, 1.3, 1, 1, 1.2, 1, 0.4],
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
        code: 'PEK',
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
        code: 'SHA',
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
        code: 'DYG',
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
        code: 'CKG',
        dates: 'May 25 – 29',
        nights: 4,
        image: 'img/chongqing.jpg',
        arrive: 'Train from Zhangjiajie, Tue May 25',
        hotel: { name: 'HomePlus Riverview Hotel', price: 249 },
        mapsUrl: '',
        plan: [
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
        dayTrips: [
          {
            when: 'Wed May 26',
            title: 'Chengdu Pandas Day Trip',
            sub: 'From Chongqing · bullet train',
            image: 'img/chongqing.jpg',
            from: { code: 'CKG', name: 'Chongqing' },
            to: { code: 'CTU', name: 'Chengdu' },
            ride: '1–1.5 h bullet train',
            stops: [
              { when: 'Early', title: 'Bullet train to Chengdu', note: 'Chongqing to Chengdu East, about 1 to 1.5 hours. Book on Trip.com.' },
              { when: 'Morning', title: 'Giant Panda Base', note: 'Go as close to opening (7:30 AM) as you can: pandas are most active in the morning. Allow 3 to 4 hours.' },
              { when: 'Afternoon', title: 'Wide and Narrow Alleys', note: 'Kuanzhai Xiangzi, the restored Qing-era lanes in the city centre.' },
              { when: 'Evening', title: 'Train back to Chongqing', note: 'Trains run late; book the return when you book the morning train.' },
            ],
          },
        ],
      },
      {
        city: 'Hong Kong',
        code: 'HKG',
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
    currencies: ['USD', 'CAD'],
    participants: [
      { id: 'yaman', initials: 'YM', name: 'Yaman Malik', city: 'New York City', country: 'US', from: 'Home base' },
      { id: 'fehaan', initials: 'FM', name: 'Fehaan Malik', city: 'Mississauga', country: 'CA', from: 'YYZ' },
      { id: 'abeer', initials: 'AL', name: 'Abeer Liaqat', city: 'Mississauga', country: 'CA', from: 'YYZ' },
    ],
    guests: [{ id: 'ammar', initials: 'AA', name: 'Ammar Ali' }],
    arrivals: [
      { to: 'NYC', label: 'Home base', here: ['yaman'], from: [{ code: 'YYZ', who: ['fehaan', 'abeer'] }] },
    ],
    title: 'NYC Christmas',
    subtitle: 'New York City',
    year: '2026',
    start: '2026-12-25',
    end: '2026-12-30',
    dateLabel: 'Dec 25 – 30, 2026',
    shortDates: 'Dec 25–30',
    length: '6 days',
    stat: { label: 'Guests', value: '2' },
    image: 'img/nyc.jpg',
    accent: '#3f7be8',
    mapsUrl: '',
    summary:
      'Six days of New York in its holiday best: One World Observatory, SoHo, the Rockefeller tree at night, indoor snowboarding at Big Snow, a Long Island day, the Bryant Park market, the High Line and a rooftop night in Astoria.',
    days: [
      {
        when: 'Fri Dec 25',
        title: 'Arrive',
        who: ['fehaan', 'abeer'],
        tag: 'Flying in from YYZ',
        image: 'img/d-plane.jpg',
        items: [
          'Fehaan and Abeer land at LaGuardia at 5:58 PM.',
          'Free Q70 shuttle to Roosevelt Ave, then the F train to 47-50 Sts-Rockefeller Center. Trains run a Sunday schedule on Christmas, so plan on the F, not the M.',
          'Adel\'s Famous Halal Food, the cart at 49th St & 6th Ave (Christmas night hours not confirmed).',
          'D train home to Brooklyn.',
          'Rest, PS5 and games.',
        ],
      },
      {
        when: 'Sat Dec 26',
        title: 'One World, SoHo and the tree',
        image: 'img/d-wtc.jpg',
        items: [
          'Morning: brunch at Milk and Honey in Bay Ridge.',
          'Around 2 PM: One World Observatory, about an hour. Book a timed slot ahead.',
          'Then shopping in SoHo until about 5:30 PM.',
          '6 PM: dinner at Au Za\'atar in the East Village: the tableside shawarma to share. Reserve ahead and ask if the meat is halal.',
          'Finish uptown at the Rockefeller Center tree.',
        ],
      },
      {
        when: 'Sun Dec 27',
        title: 'Big Snow and Long Island',
        who: ['ammar'],
        tag: 'Ammar joins',
        image: 'img/d-snow.jpg',
        items: [
          'Ammar Ali joins for snowboarding.',
          'Morning: indoor snowboarding at Big Snow, American Dream mall, NJ. Opens at 9 AM; go early and book tickets and rentals ahead.',
          'Afternoon and evening: Bethpage and Hicksville on Long Island.',
        ],
      },
      {
        when: 'Mon Dec 28',
        title: 'Library and Bryant Park',
        image: 'img/d-tree.jpg',
        items: [
          'Fehaan and Abeer: brunch, then the New York Public Library on 5th Ave (check the day\'s hours).',
          'After Yaman\'s work: meet at the Bryant Park holiday market, right behind the library. Open until 8 PM.',
        ],
      },
      {
        when: 'Tue Dec 29',
        title: 'High Line, Chelsea and Astoria',
        image: 'img/nyc.jpg',
        items: [
          'Walk the High Line.',
          'Chelsea Market.',
          'Astoria night: dinner and shisha at Boathouse Rooftop on Steinway St. Confirm they\'re open that Tuesday, and ask for a heated table.',
        ],
      },
      {
        when: 'Wed Dec 30',
        title: 'Drive to Canada',
        image: 'img/nyc.jpg',
        items: [
          'After Yaman\'s work: pickup in Jersey City.',
          'Everyone heads to Canada.',
        ],
      },
    ],
    projection: {
      note: 'Estimates per guest, excluding flights from Toronto, shopping and the drive to Canada. Staying at Yaman\'s, so no hotel.',
      items: [
        { key: 'hotels', label: 'Hotels', amount: 0, note: 'Staying at Yaman\'s place' },
        { key: 'transport', label: 'Transport', amount: 100, note: 'Subway, getting to Big Snow, Bethpage and Hicksville' },
        { key: 'food', label: 'Food', amount: 440, note: 'About $50 a day, plus about $65 for Au Za\'atar and $75 for Boathouse with shisha (price not confirmed)' },
        { key: 'activities', label: 'Activities', amount: 150, note: 'One World Observatory (from $49 plus fee and tax) and Big Snow (about $90 for 2 hours with rentals)' },
      ],
      curve: [0.4, 2, 1.8, 0.7, 1.5, 0.4],
    },
    food: {
      title: 'Where we\'re eating',
      note: 'Halal status can change. Confirm before you go.',
      items: [
        { name: 'Adel\'s Famous Halal Food', note: 'Friday night. The chicken-and-rice cart at 49th & 6th.', halal: true },
        { name: 'Milk and Honey', note: 'Saturday brunch. 9402 3rd Ave, Bay Ridge. Listed as fully halal on Zabihah.', halal: true },
        { name: 'Au Za\'atar', note: 'Saturday dinner, 6 PM. 188 Avenue A, East Village. Tableside shawarma for 2-4 people, about $138 chicken or $158 beef or lamb. Halal not confirmed, so ask when you book.', halal: false },
        { name: 'Boathouse Rooftop', note: 'Tuesday night. 32-72 Steinway St, 6th floor, Astoria. Dinner and shisha. Listed as partially halal, so ask which meats are.', halal: false },
      ],
    },
    maps: [
      {
        title: 'New York City',
        pins: [
          { name: 'LaGuardia Airport', icon: '✈️', lat: 40.7769, lng: -73.874 },
          { name: 'Adel\'s Famous Halal Food', icon: '🍛', lat: 40.7605, lng: -73.9798 },
          { name: 'Milk and Honey', icon: '🍳', lat: 40.6179, lng: -74.0336 },
          { name: 'One World Observatory', icon: '🏙️', lat: 40.7129, lng: -74.013 },
          { name: 'SoHo', icon: '🛍️', lat: 40.7233, lng: -74.002 },
          { name: 'Au Za\'atar', icon: '🥙', lat: 40.7292, lng: -73.9808 },
          { name: 'Rockefeller Center tree', icon: '🎄', lat: 40.7587, lng: -73.9787 },
          { name: 'New York Public Library', icon: '📚', lat: 40.7532, lng: -73.9822 },
          { name: 'Bryant Park market', icon: '🎁', lat: 40.7536, lng: -73.9839 },
          { name: 'High Line', icon: '🌿', lat: 40.748, lng: -74.0048 },
          { name: 'Chelsea Market', icon: '🍽️', lat: 40.7424, lng: -74.006 },
          { name: 'Boathouse Rooftop (shisha)', icon: '💨', lat: 40.7573, lng: -73.9207 },
        ],
      },
      {
        title: 'Sunday: Big Snow and Long Island',
        pins: [
          { name: 'Big Snow, American Dream', icon: '🏂', lat: 40.8095, lng: -74.0685 },
          { name: 'Bethpage', icon: '📍', lat: 40.7443, lng: -73.4821 },
          { name: 'Hicksville', icon: '📍', lat: 40.7684, lng: -73.5251 },
        ],
      },
    ],
  },
  {
    id: 'london-monaco',
    currencies: ['GBP', 'EUR', 'USD', 'CAD'],
    participants: [
      { id: 'yaman', initials: 'YM', name: 'Yaman Malik', city: 'New York City', country: 'US', from: 'JFK' },
      { id: 'abeer', initials: 'AL', name: 'Abeer Liaqat', city: 'Mississauga', country: 'CA', from: 'YYZ → LGW' },
      { id: 'abdullah', initials: 'AA', name: 'Abdullah Al-Rubaye', city: 'Mississauga', country: 'CA', from: 'YYZ → LGW' },
      { id: 'mohib', initials: 'MM', name: 'Mohib Mahmood', city: 'London', country: 'GB', from: 'In London' },
    ],
    arrivals: [
      { to: 'LHR', label: 'Heathrow', here: ['mohib'], from: [{ code: 'JFK', who: ['yaman'] }] },
      { to: 'LGW', label: 'Gatwick · a day early', from: [{ code: 'YYZ', who: ['abeer', 'abdullah'] }] },
    ],
    title: 'London & Monaco',
    subtitle: 'Nice · Monaco · London',
    year: '2027',
    start: '2027-01-11',
    end: '2027-01-18',
    dateLabel: 'Jan 11 – 18, 2027',
    shortDates: 'Jan 11–18',
    length: '8 days',
    stat: { label: 'Cities', value: '3' },
    image: 'img/london.jpg',
    image2: 'img/monaco.jpg',
    accent: '#c9a24a',
    mapsUrl: '',
    summary:
      'Straight through London to the Riviera for two nights in Nice and a day in Monaco, then back to London for a wedding, a Spurs game and the big sights.',
    days: [
      {
        when: 'Mon Jan 11',
        title: 'Gatwick, bowling and planespotting',
        image: 'img/d-plane.jpg',
        who: ['abeer', 'abdullah'],
        tag: 'Early arrivals',
        schedule: [
          ['Morning', 'Land at Gatwick, head over to Heathrow.'],
          ['Check in', 'The new Marriott near Heathrow, the one with the rooftop.'],
          ['Afternoon', 'Airport Bowl in Harlington.'],
          ['Sunset', 'Watch planes land at Heathrow from the Marriott roof.'],
          ['Dinner', 'Out in Hounslow.'],
        ],
      },
      {
        when: 'Mon Jan 11',
        title: 'Overnight to Heathrow',
        image: 'img/d-plane.jpg',
        who: ['yaman'],
        items: ['Overnight Virgin Atlantic flight, JFK → London Heathrow.'],
      },
      {
        when: 'Tue Jan 12',
        title: 'Heathrow to Nice',
        image: 'img/d-nice.jpg',
        items: [
          'Yaman lands at Heathrow in the morning and everyone meets there. British Airways LHR → Nice at 11:30 AM.',
          'Check in at the Radisson Blu Hotel, Nice (on the Promenade des Anglais).',
          'Sunset walk along the Promenade des Anglais, then Vieux Nice for dinner.',
        ],
      },
      {
        when: 'Wed Jan 13',
        title: 'Monaco day',
        image: 'img/monaco.jpg',
        dayTrip: {
          title: 'Monaco Day Trip',
          sub: 'From Nice · 25 min train',
          image: 'img/monaco.jpg',
          from: { code: 'NCE', name: 'Nice-Ville' },
          to: { code: 'MC', name: 'Monaco' },
          ride: '25 min train',
          stops: [
            { when: 'Morning', title: 'Train from Nice to Monaco', note: 'Nice-Ville to Monaco-Monte-Carlo, about 25 minutes along the coast.' },
            { when: 'Late morning', title: 'Prince\'s Palace and the Rock', note: 'The old town lanes, then the Changing of the Guard at 11:55.' },
            { when: 'Afternoon', title: 'Prince\'s Car Collection', note: 'At Port Hercule. About 10 AM–6 PM in winter; check before going.' },
            { when: 'Late afternoon', title: 'Monte-Carlo Casino', note: 'Casino Square and the Hôtel de Paris.' },
            { when: 'Sunset', title: 'Blade helicopter back to Nice', note: 'A short hop over the coast at sunset.' },
          ],
        },
      },
      {
        when: 'Thu Jan 14',
        title: 'Nice brunch, back to London',
        image: 'img/d-nice.jpg',
        items: [
          'Brunch in Vieux Nice (Café Marché), Cours Saleya market, then the view from Castle Hill.',
          'Evening flight back to London; dinner in London.',
        ],
      },
      {
        when: 'Fri Jan 15',
        title: 'Central: Westminster, Piccadilly, Oxford St',
        image: 'img/d-palace.jpg',
        image2: 'img/d-piccadilly.jpg',
        tag: 'Central London',
        schedule: [
          ['Morning', 'Buckingham Palace (check the Changing of the Guard schedule; winter is every other day), then Big Ben and Westminster.'],
          ['Midday', 'Walk up through St James\'s to Piccadilly Circus.'],
          ['Afternoon', 'Shopping on Regent Street and Oxford Street.'],
          ['Late afternoon', 'Optional: Camden Market, 10 minutes up the Northern line, for street food and the canal stalls (most close around 6 PM).'],
          ['Dinner', 'Reservation at Bacchanalia, Mount Street, Mayfair. Not halal-certified, so ask what meat they serve when booking.'],
        ],
      },
      {
        when: 'Sat Jan 16',
        title: 'The Shard, Canary Wharf and Greenwich',
        image: 'img/d-greenwich.jpg',
        tag: 'East London · Jubilee line',
        schedule: [
          ['Morning', 'The View from The Shard at London Bridge (opens 10 AM; book a timed slot).'],
          ['Late morning', 'Jubilee line to Canary Wharf: walk the docks and grab lunch.'],
          ['Afternoon', 'Greenwich Peninsula Golf Range by the O2 (North Greenwich station), then the IFS Cloud Cable Car across the Thames to Royal Docks and back. Winter hours vary, so check TfL.'],
          ['If time', 'Cutty Sark and the view from Greenwich Park.'],
          ['Evening', 'The wedding.'],
        ],
      },
      {
        when: 'Sun Jan 17',
        title: 'Ealing, VR and the Spurs game',
        image: 'img/london.jpg',
        tag: 'West London, then Tottenham',
        schedule: [
          ['Morning', 'West Ealing.'],
          ['10 AM', 'Navrtar free-roam VR at Dickens Yard, Ealing Broadway (60-minute games like Overrun and Strike Team Delta; book ahead).'],
          ['Lunch', 'Pepe\'s Piri Piri on The Mall, Ealing.'],
          ['4:30 PM', 'Tottenham Hotspur vs Leeds United at Tottenham Hotspur Stadium. Allow over an hour from Ealing; kick-off times can move, so check the club site.'],
          ['Dinner', 'Halal steak at CUT at 45 Park Lane, Mayfair. Reserve, and confirm the halal cuts when booking.'],
        ],
      },
      {
        when: 'Mon Jan 18',
        title: 'Fly home',
        image: 'img/d-plane.jpg',
        items: ['Last morning in London, then the flight home from Heathrow.'],
      },
    ],
    projection: {
      note: 'Estimates per traveler, excluding flights to and from home. Hotels shared two to a room; London nights assume a mid-range hotel.',
      items: [
        { key: 'hotels', label: 'Hotels', amount: 560, note: 'Radisson Blu Nice (2 nights) and London (4 nights), shared' },
        { key: 'transport', label: 'Flights and transport', amount: 350, note: 'BA to Nice and back, train to Monaco, Tube' },
        { key: 'food', label: 'Food', amount: 700, note: 'About $80 a day, with CUT and Bacchanalia' },
        { key: 'activities', label: 'Activities', amount: 430, note: 'Blade helicopter, the Shard, Spurs vs Leeds, VR, cable car' },
      ],
      curve: [0.8, 1.6, 2, 1.2, 1.3, 1.3, 1.6, 0.4],
    },
    food: {
      title: 'Food spots',
      note: 'London spots for this trip. Halal status can change, so confirm when you book or order.',
      items: [
        { name: 'CUT at 45 Park Lane (Mayfair)', note: 'Halal steakhouse. Sunday dinner after the Spurs game.', halal: true },
        { name: 'Bacchanalia (Mayfair)', note: 'Greek-Italian on Mount Street. Friday dinner. Not certified; ask about halal meat.', halal: false },
        { name: 'Pepe\'s Piri Piri (Ealing)', note: 'Piri piri chicken on The Mall, W5. Sunday lunch. The chain says its chicken is halal.', halal: true },
        { name: 'Burger Firm (Whitechapel)', note: 'Fully halal burgers, 5 Mile End Road. Opens around 4 PM on weekdays.', halal: true },
        { name: 'Camden Market', note: 'Street food stalls, several halal. Friday afternoon option.', halal: true },
      ],
    },
    dining: {
      title: 'Halal fine dining',
      note: 'Halal status can change, and France and Monaco rarely certify. Confirm when booking.',
      items: [
        { name: 'BiBi (London, Mayfair)', note: 'Modern Indian fine dining.' },
        { name: 'Colonel Saab (London, Holborn)', note: 'Indian in a grand old banking hall.' },
        { name: 'Cue Point (London, Notting Hill)', note: 'Halal barbecue, one of Time Out\'s top picks for 2026.' },
        { name: 'Beyrouth Café (Nice)', note: 'Lebanese, uses halal meat.' },
        { name: 'La Goulette (Nice)', note: 'Halal Tunisian: couscous and tajine.' },
        { name: 'Em Sherif (Monaco, Hôtel de Paris)', note: 'Lebanese fine dining. Not certified; ask about halal meat when booking.' },
      ],
    },
    maps: [
      {
        title: 'London',
        pins: [
          { name: 'Heathrow', icon: '✈️', lat: 51.4677, lng: -0.4588 },
          { name: 'Airport Bowl', icon: '🎳', lat: 51.4811, lng: -0.4316 },
          { name: 'Camden Market', icon: '🛍️', lat: 51.5415, lng: -0.1466 },
          { name: 'West Ealing', icon: '🏘️', lat: 51.5136, lng: -0.3209 },
          { name: 'Buckingham Palace', icon: '👑', lat: 51.5008, lng: -0.143 },
          { name: 'Big Ben', icon: '🕰️', lat: 51.5007, lng: -0.1246 },
          { name: 'Piccadilly Circus', icon: '🎡', lat: 51.5101, lng: -0.1339 },
          { name: 'Oxford Street', icon: '🛍️', lat: 51.5157, lng: -0.1418 },
          { name: 'Tower Bridge', icon: '🌉', lat: 51.5055, lng: -0.0754 },
          { name: 'Greenwich Peninsula Golf Range', icon: '⛳', lat: 51.4987, lng: -0.0002 },
          { name: 'Cutty Sark', icon: '⛵', lat: 51.4829, lng: -0.0096 },
          { name: 'Tottenham Hotspur Stadium', icon: '⚽', lat: 51.6042, lng: -0.0663 },
          { name: 'Colonel Saab', icon: '🍽️', lat: 51.517, lng: -0.1227 },
          { name: 'The Shard', icon: '🏙️', lat: 51.5045, lng: -0.0865 },
          { name: 'Canary Wharf', icon: '🏦', lat: 51.5054, lng: -0.0235 },
          { name: 'Cable car (Greenwich)', icon: '🚡', lat: 51.4995, lng: 0.008 },
          { name: 'Cable car (Royal Docks)', icon: '🚡', lat: 51.5075, lng: 0.0175 },
          { name: 'Navrtar VR (Ealing)', icon: '🥽', lat: 51.5142, lng: -0.304 },
          { name: 'Pepe\'s Piri Piri (Ealing)', icon: '🍗', lat: 51.5128, lng: -0.3035 },
          { name: 'Bacchanalia', icon: '🍽️', lat: 51.51, lng: -0.1525 },
          { name: 'CUT at 45 Park Lane', icon: '🥩', lat: 51.5062, lng: -0.152 },
          { name: 'Burger Firm', icon: '🍔', lat: 51.5205, lng: -0.064 },
        ],
      },
      {
        title: 'Monaco',
        pins: [
          { name: 'Monaco station', icon: '🚆', lat: 43.7383, lng: 7.4195 },
          { name: 'Prince\'s Palace', icon: '🏰', lat: 43.7313, lng: 7.4198 },
          { name: 'Prince\'s Car Collection', icon: '🏎️', lat: 43.7353, lng: 7.4219 },
          { name: 'Port Hercule', icon: '🛥️', lat: 43.7371, lng: 7.4212 },
          { name: 'Monte-Carlo Casino', icon: '🎰', lat: 43.7392, lng: 7.428 },
          { name: 'Hôtel de Paris · Em Sherif', icon: '🍽️', lat: 43.739, lng: 7.4275 },
          { name: 'Oceanographic Museum', icon: '🐠', lat: 43.7307, lng: 7.4255 },
          { name: 'Heliport (Blade)', icon: '🚁', lat: 43.7259, lng: 7.4197 },
        ],
      },
      {
        title: 'Nice',
        pins: [
          { name: 'Radisson Blu Hotel (stay)', icon: '🏨', lat: 43.6847, lng: 7.2351 },
          { name: 'Nice airport', icon: '✈️', lat: 43.6598, lng: 7.2137 },
          { name: 'Promenade des Anglais', icon: '🌊', lat: 43.6935, lng: 7.2555 },
          { name: 'Café Marché (brunch)', icon: '🥐', lat: 43.6959, lng: 7.2769 },
          { name: 'Cours Saleya market', icon: '💐', lat: 43.6956, lng: 7.2751 },
          { name: 'Castle Hill', icon: '⛰️', lat: 43.6963, lng: 7.2806 },
          { name: 'Beyrouth Café', icon: '🍽️', lat: 43.6973, lng: 7.2627 },
        ],
      },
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
