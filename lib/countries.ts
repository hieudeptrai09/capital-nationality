export interface Capital {
  /** Accepted spellings; the first one is canonical. */
  names: string[];
  /** Only for countries with several capitals, e.g. "judicial". */
  role?: string;
}

export interface Country {
  /** Common English short name, e.g. "Netherlands". */
  name: string;
  /** Whether the name takes "the" in a sentence ("the Netherlands"). */
  the: boolean;
  /** Other accepted names; a leading "the " is optional when answering. */
  aliases: string[];
  /** One entry per distinct capital; nearly always just one. */
  capitals: Capital[];
  /** Accepted nationality adjectives (e.g. "Danish"); first is canonical. */
  adjectives: string[];
  /** Accepted nouns for a person (e.g. "Dane"); first is canonical. */
  demonyms: string[];
  /** Fact about the capital (shown after capital/country questions). */
  note?: string;
  /** Language tip (shown after nationality/demonym questions). */
  tip?: string;
}

interface Options {
  the?: boolean;
  aka?: string;
  note?: string;
  tip?: string;
}

const split = (s: string) =>
  s
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);

/** "Kyiv|Kiev", or "executive: Pretoria; legislative: Cape Town" for several. */
const parseCapitals = (s: string): Capital[] =>
  s.split(";").map((part) => {
    const [names, role] = part.split(":").reverse();
    return { names: split(names), role: role?.trim() };
  });

function c(
  name: string,
  capital: string,
  adjective: string,
  demonym?: string | null,
  o: Options = {},
): Country {
  const adjectives = split(adjective);
  return {
    name,
    the: o.the ?? false,
    aliases: o.aka ? split(o.aka) : [],
    capitals: parseCapitals(capital),
    adjectives,
    demonyms: demonym ? split(demonym) : adjectives,
    note: o.note,
    tip: o.tip,
  };
}

/** The 193 member states of the United Nations. */
const RAW: Country[] = [
  c("Afghanistan", "Kabul", "Afghan"),
  c("Albania", "Tirana", "Albanian"),
  c("Algeria", "Algiers", "Algerian"),
  c("Andorra", "Andorra la Vella", "Andorran"),
  c("Angola", "Luanda", "Angolan"),
  c(
    "Antigua and Barbuda",
    "Saint John's|St. John's",
    "Antiguan|Barbudan|Antiguan and Barbudan",
  ),
  c("Argentina", "Buenos Aires", "Argentine|Argentinian"),
  c("Armenia", "Yerevan", "Armenian"),
  c("Australia", "Canberra", "Australian", "Australian|Aussie"),
  c("Austria", "Vienna", "Austrian"),
  c("Azerbaijan", "Baku", "Azerbaijani|Azeri"),
  c("Bahamas", "Nassau", "Bahamian", null, { the: true }),
  c("Bahrain", "Manama", "Bahraini"),
  c("Bangladesh", "Dhaka", "Bangladeshi"),
  c("Barbados", "Bridgetown", "Barbadian|Bajan"),
  c("Belarus", "Minsk", "Belarusian"),
  c("Belgium", "Brussels", "Belgian"),
  c("Belize", "Belmopan", "Belizean"),
  c(
    "Benin",
    "official: Porto-Novo; administrative: Cotonou",
    "Beninese",
    null,
    {
      note: "Porto-Novo is the official capital; Cotonou is the seat of government.",
    },
  ),
  c("Bhutan", "Thimphu", "Bhutanese"),
  c(
    "Bolivia",
    "constitutional: Sucre; administrative: La Paz",
    "Bolivian",
    null,
    {
      note: "Sucre is the constitutional capital; La Paz is the administrative capital (seat of government).",
    },
  ),
  c("Bosnia and Herzegovina", "Sarajevo", "Bosnian|Herzegovinian", null, {
    aka: "Bosnia",
  }),
  c(
    "Botswana",
    "Gaborone",
    "Botswanan|Motswana|Batswana",
    "Motswana|Botswanan|Batswana",
    {
      tip: "One person is a Motswana; the people are the Batswana.",
    },
  ),
  c("Brazil", "Brasília", "Brazilian"),
  c("Brunei", "Bandar Seri Begawan", "Bruneian", null, {
    aka: "Brunei Darussalam",
  }),
  c("Bulgaria", "Sofia", "Bulgarian"),
  c("Burkina Faso", "Ouagadougou", "Burkinabè"),
  c("Burundi", "Gitega", "Burundian", null, {
    note: "Gitega replaced Bujumbura as the political capital in 2019.",
  }),
  c("Cabo Verde", "Praia", "Cabo Verdean|Cape Verdean", null, {
    aka: "Cape Verde",
  }),
  c("Cambodia", "Phnom Penh", "Cambodian|Khmer"),
  c("Cameroon", "Yaoundé", "Cameroonian"),
  c("Canada", "Ottawa", "Canadian"),
  c("Central African Republic", "Bangui", "Central African", null, {
    the: true,
    aka: "the CAR",
  }),
  c("Chad", "N'Djamena", "Chadian"),
  c("Chile", "Santiago", "Chilean"),
  c("China", "Beijing", "Chinese"),
  c("Colombia", "Bogotá", "Colombian"),
  c("Comoros", "Moroni", "Comorian|Comoran", null, { the: true }),
  c("Republic of the Congo", "Brazzaville", "Congolese", null, {
    the: true,
    aka: "the Congo|Congo-Brazzaville|the Congo Republic",
  }),
  c("Costa Rica", "San José", "Costa Rican"),
  c("Côte d'Ivoire", "Yamoussoukro", "Ivorian", null, {
    aka: "Ivory Coast",
    note: "Yamoussoukro is the official capital; Abidjan is the economic capital.",
  }),
  c("Croatia", "Zagreb", "Croatian", "Croat|Croatian"),
  c("Cuba", "Havana", "Cuban"),
  c("Cyprus", "Nicosia", "Cypriot"),
  c("Czechia", "Prague", "Czech", null, { aka: "the Czech Republic" }),
  c("Democratic Republic of the Congo", "Kinshasa", "Congolese", null, {
    the: true,
    aka: "the DR Congo|the DRC|Congo-Kinshasa",
  }),
  c("Denmark", "Copenhagen", "Danish", "Dane"),
  c("Djibouti", "Djibouti|Djibouti City", "Djiboutian"),
  c("Dominica", "Roseau", "Dominican", null, {
    tip: "Don't confuse Dominica with the Dominican Republic.",
  }),
  c("Dominican Republic", "Santo Domingo", "Dominican", null, { the: true }),
  c("Ecuador", "Quito", "Ecuadorian|Ecuadorean"),
  c("Egypt", "Cairo", "Egyptian"),
  c("El Salvador", "San Salvador", "Salvadoran|Salvadorean"),
  c(
    "Equatorial Guinea",
    "Ciudad de la Paz|La Paz",
    "Equatorial Guinean|Equatoguinean",
    null,
    {
      note: "Ciudad de la Paz (formerly Oyala) replaced Malabo as the capital in January 2026.",
    },
  ),
  c("Eritrea", "Asmara", "Eritrean"),
  c("Estonia", "Tallinn", "Estonian"),
  c(
    "Eswatini",
    "administrative: Mbabane; legislative: Lobamba",
    "Swazi",
    "Swazi|Liswati",
    {
      aka: "Swaziland",
      note: "Mbabane is the administrative capital; Lobamba is the royal and legislative capital.",
    },
  ),
  c("Ethiopia", "Addis Ababa", "Ethiopian"),
  c("Fiji", "Suva", "Fijian"),
  c("Finland", "Helsinki", "Finnish", "Finn"),
  c("France", "Paris", "French", "Frenchman|Frenchwoman"),
  c("Gabon", "Libreville", "Gabonese"),
  c("Gambia", "Banjul", "Gambian", null, { the: true }),
  c("Georgia", "Tbilisi", "Georgian"),
  c("Germany", "Berlin", "German"),
  c("Ghana", "Accra", "Ghanaian"),
  c("Greece", "Athens", "Greek"),
  c("Grenada", "Saint George's|St. George's", "Grenadian"),
  c("Guatemala", "Guatemala City", "Guatemalan"),
  c("Guinea", "Conakry", "Guinean"),
  c("Guinea-Bissau", "Bissau", "Bissau-Guinean"),
  c("Guyana", "Georgetown", "Guyanese"),
  c("Haiti", "Port-au-Prince", "Haitian"),
  c("Honduras", "Tegucigalpa", "Honduran"),
  c("Hungary", "Budapest", "Hungarian"),
  c("Iceland", "Reykjavík", "Icelandic", "Icelander"),
  c("India", "New Delhi", "Indian"),
  c("Indonesia", "Jakarta", "Indonesian", null, {
    note: "Nusantara, on Borneo, is being built as the future capital.",
  }),
  c("Iran", "Tehran", "Iranian|Persian", "Iranian|Persian"),
  c("Iraq", "Baghdad", "Iraqi"),
  c("Ireland", "Dublin", "Irish", "Irishman|Irishwoman"),
  c("Israel", "Jerusalem", "Israeli", null, {
    note: "Jerusalem's status is disputed internationally; most embassies are in Tel Aviv.",
  }),
  c("Italy", "Rome", "Italian"),
  c("Jamaica", "Kingston", "Jamaican"),
  c("Japan", "Tokyo", "Japanese"),
  c("Jordan", "Amman", "Jordanian"),
  c("Kazakhstan", "Astana", "Kazakh|Kazakhstani"),
  c("Kenya", "Nairobi", "Kenyan"),
  c("Kiribati", "South Tarawa|Tarawa", "I-Kiribati"),
  c("Kuwait", "Kuwait City", "Kuwaiti"),
  c("Kyrgyzstan", "Bishkek", "Kyrgyz|Kyrgyzstani"),
  c("Laos", "Vientiane", "Lao|Laotian", null, { aka: "the Lao PDR" }),
  c("Latvia", "Riga", "Latvian"),
  c("Lebanon", "Beirut", "Lebanese"),
  c("Lesotho", "Maseru", "Basotho|Mosotho", "Mosotho|Basotho", {
    tip: "One person is a Mosotho; the people are the Basotho.",
  }),
  c("Liberia", "Monrovia", "Liberian"),
  c("Libya", "Tripoli", "Libyan"),
  c(
    "Liechtenstein",
    "Vaduz",
    "Liechtenstein|Liechtensteiner",
    "Liechtensteiner",
  ),
  c("Lithuania", "Vilnius", "Lithuanian"),
  c(
    "Luxembourg",
    "Luxembourg|Luxembourg City",
    "Luxembourgish|Luxembourg",
    "Luxembourger",
  ),
  c("Madagascar", "Antananarivo", "Malagasy"),
  c("Malawi", "Lilongwe", "Malawian"),
  c("Malaysia", "Kuala Lumpur", "Malaysian", null, {
    note: "Putrajaya is the administrative centre.",
  }),
  c("Maldives", "Malé", "Maldivian", null, { the: true }),
  c("Mali", "Bamako", "Malian"),
  c("Malta", "Valletta", "Maltese"),
  c("Marshall Islands", "Majuro", "Marshallese", null, { the: true }),
  c("Mauritania", "Nouakchott", "Mauritanian"),
  c("Mauritius", "Port Louis", "Mauritian"),
  c("Mexico", "Mexico City", "Mexican"),
  c("Micronesia", "Palikir", "Micronesian", null, {
    aka: "the Federated States of Micronesia|the FSM",
  }),
  c("Moldova", "Chișinău", "Moldovan", null, {
    aka: "the Republic of Moldova",
  }),
  c("Monaco", "Monaco", "Monégasque|Monacan"),
  c("Mongolia", "Ulaanbaatar|Ulan Bator", "Mongolian", "Mongolian|Mongol"),
  c("Montenegro", "Podgorica", "Montenegrin", null, {
    note: "Cetinje is the old royal capital.",
  }),
  c("Morocco", "Rabat", "Moroccan"),
  c("Mozambique", "Maputo", "Mozambican"),
  c(
    "Myanmar",
    "Naypyidaw|Nay Pyi Taw|Naypyitaw",
    "Burmese|Myanmar",
    "Burmese|Myanmar",
    {
      aka: "Burma",
      note: "Yangon (Rangoon) was the capital until 2006.",
    },
  ),
  c("Namibia", "Windhoek", "Namibian"),
  c("Nauru", "Yaren", "Nauruan", null, {
    note: "Nauru has no official capital; government offices are in Yaren District.",
  }),
  c("Nepal", "Kathmandu", "Nepali|Nepalese"),
  c(
    "Netherlands",
    "official: Amsterdam; administrative: The Hague",
    "Dutch",
    "Dutchman|Dutchwoman",
    {
      the: true,
      aka: "Holland",
      note: "Amsterdam is the capital; The Hague is the seat of government.",
    },
  ),
  c("New Zealand", "Wellington", "New Zealand|Kiwi", "New Zealander|Kiwi"),
  c("Nicaragua", "Managua", "Nicaraguan"),
  c("Niger", "Niamey", "Nigerien", null, {
    tip: "Don't confuse Niger (Nigerien) with Nigeria (Nigerian).",
  }),
  c("Nigeria", "Abuja", "Nigerian"),
  c("North Korea", "Pyongyang", "North Korean|Korean", null, {
    aka: "the DPRK|the Democratic People's Republic of Korea",
  }),
  c("North Macedonia", "Skopje", "North Macedonian|Macedonian", null, {
    aka: "Macedonia",
  }),
  c("Norway", "Oslo", "Norwegian"),
  c("Oman", "Muscat", "Omani"),
  c("Pakistan", "Islamabad", "Pakistani"),
  c("Palau", "Ngerulmud", "Palauan", null, {
    note: "Ngerulmud replaced Koror as the capital in 2006.",
  }),
  c("Panama", "Panama City", "Panamanian"),
  c("Papua New Guinea", "Port Moresby", "Papua New Guinean|Papuan"),
  c("Paraguay", "Asunción", "Paraguayan"),
  c("Peru", "Lima", "Peruvian"),
  c("Philippines", "Manila", "Filipino|Philippine", "Filipino|Filipina", {
    the: true,
  }),
  c("Poland", "Warsaw", "Polish", "Pole"),
  c("Portugal", "Lisbon", "Portuguese"),
  c("Qatar", "Doha", "Qatari"),
  c("Romania", "Bucharest", "Romanian"),
  c("Russia", "Moscow", "Russian", null, { aka: "the Russian Federation" }),
  c("Rwanda", "Kigali", "Rwandan"),
  c("Saint Kitts and Nevis", "Basseterre", "Kittitian|Nevisian", null, {
    aka: "St. Kitts and Nevis",
  }),
  c("Saint Lucia", "Castries", "Saint Lucian|St. Lucian", null, {
    aka: "St. Lucia",
  }),
  c("Saint Vincent and the Grenadines", "Kingstown", "Vincentian", null, {
    aka: "St. Vincent and the Grenadines",
    note: "Kingstown (St Vincent) — not Kingston (Jamaica).",
  }),
  c("Samoa", "Apia", "Samoan"),
  c("San Marino", "San Marino", "Sammarinese"),
  c("São Tomé and Príncipe", "São Tomé", "São Toméan|Santomean"),
  c("Saudi Arabia", "Riyadh", "Saudi|Saudi Arabian"),
  c("Senegal", "Dakar", "Senegalese"),
  c("Serbia", "Belgrade", "Serbian", "Serb|Serbian"),
  c("Seychelles", "Victoria", "Seychellois", null, { the: true }),
  c("Sierra Leone", "Freetown", "Sierra Leonean"),
  c("Singapore", "Singapore", "Singaporean"),
  c("Slovakia", "Bratislava", "Slovak"),
  c("Slovenia", "Ljubljana", "Slovenian|Slovene", "Slovene|Slovenian"),
  c(
    "Solomon Islands",
    "Honiara",
    "Solomon Islands|Solomon Island",
    "Solomon Islander",
    {
      the: true,
    },
  ),
  c("Somalia", "Mogadishu", "Somali"),
  c(
    "South Africa",
    "executive: Pretoria; legislative: Cape Town; judicial: Bloemfontein",
    "South African",
    null,
    {
      note: "Three capitals: Pretoria (executive), Cape Town (legislative), Bloemfontein (judicial).",
    },
  ),
  c("South Korea", "Seoul", "South Korean|Korean", null, {
    aka: "Korea|the Republic of Korea",
  }),
  c("South Sudan", "Juba", "South Sudanese"),
  c("Spain", "Madrid", "Spanish", "Spaniard"),
  c(
    "Sri Lanka",
    "legislative: Sri Jayawardenepura Kotte|Kotte; executive: Colombo",
    "Sri Lankan",
    null,
    {
      note: "Sri Jayawardenepura Kotte is the legislative capital; Colombo is the executive and commercial capital.",
    },
  ),
  c("Sudan", "Khartoum", "Sudanese"),
  c("Suriname", "Paramaribo", "Surinamese", "Surinamer|Surinamese"),
  c("Sweden", "Stockholm", "Swedish", "Swede"),
  c("Switzerland", "Bern|Berne", "Swiss", null, {
    note: "Officially Bern is the 'federal city', not the capital.",
  }),
  c("Syria", "Damascus", "Syrian"),
  c("Tajikistan", "Dushanbe", "Tajik|Tajikistani"),
  c("Tanzania", "Dodoma", "Tanzanian", null, {
    aka: "the United Republic of Tanzania",
    note: "Dar es Salaam is the largest city and the former capital.",
  }),
  c("Thailand", "Bangkok", "Thai"),
  c("Timor-Leste", "Dili", "Timorese|East Timorese", null, {
    aka: "East Timor",
  }),
  c("Togo", "Lomé", "Togolese"),
  c("Tonga", "Nukuʻalofa", "Tongan"),
  c("Trinidad and Tobago", "Port of Spain", "Trinidadian|Tobagonian"),
  c("Tunisia", "Tunis", "Tunisian"),
  c("Türkiye", "Ankara", "Turkish", "Turk", { aka: "Turkey" }),
  c("Turkmenistan", "Ashgabat", "Turkmen"),
  c("Tuvalu", "Funafuti", "Tuvaluan"),
  c("Uganda", "Kampala", "Ugandan"),
  c("Ukraine", "Kyiv|Kiev", "Ukrainian"),
  c("United Arab Emirates", "Abu Dhabi", "Emirati", null, {
    the: true,
    aka: "the UAE|the Emirates",
  }),
  c("United Kingdom", "London", "British", "Briton|Brit", {
    the: true,
    aka: "the UK|Britain|Great Britain",
  }),
  c("United States", "Washington, D.C.|Washington", "American", null, {
    the: true,
    aka: "the USA|the US|America|the United States of America",
  }),
  c("Uruguay", "Montevideo", "Uruguayan"),
  c("Uzbekistan", "Tashkent", "Uzbek|Uzbekistani"),
  c("Vanuatu", "Port Vila", "Ni-Vanuatu"),
  c("Venezuela", "Caracas", "Venezuelan"),
  c("Vietnam", "Hanoi", "Vietnamese", null, { aka: "Viet Nam" }),
  c("Yemen", "Sanaa", "Yemeni"),
  c("Zambia", "Lusaka", "Zambian"),
  c("Zimbabwe", "Harare", "Zimbabwean"),
];

const sortKey = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

export const COUNTRIES: readonly Country[] = [...RAW].sort((a, b) =>
  sortKey(a.name).localeCompare(sortKey(b.name), "en"),
);
