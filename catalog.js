'use strict';

const Catalog = (() => {
  const channels = {web:'Official website', android:'Google Play', apple:'Apple App Store', other:'Other'};

  /** Full charges in minor units, including annual and quarterly totals. See PRICING.md. */
  function tier(name, monthly, yearly, {quarterly, apple, ron, cny, inr, legacy, seat} = {}) {
    return {name, legacy, seat, web:{USD:{monthly, yearly, quarterly}, RON:ron, CNY:cny, INR:inr}, apple};
  }

  function appStore(monthly, lei, yearly, annualLei) {
    return {USD:{monthly,yearly},RON:{monthly:lei,yearly:annualLei}};
  }
  const legacy = {legacy:true};
  const seat = {seat:true};
  const free = {name:'Free',free:true};
  const openai = [
    tier('Go',800,null,{apple:appStore(800,2999)}),
    tier('Plus',2000,null,{apple:appStore(1999,9999)}),
    tier('Pro 100',10_000,null,{apple:appStore(10_000,51_999)}),
    tier('Pro 200',20_000,null,{apple:appStore(20_000,99_999)}),
    tier('Pro 500',50_000,null,{apple:appStore(50_000,259_999)}),
    tier('Business Standard',2500,24_000,seat), tier('Business Premium',12_500,120_000,seat),
    tier('Enterprise'), tier('Edu'), tier('Healthcare'), free
  ];
  const google = [
    tier('Google AI Plus',499,null,{ron:{monthly:2699}}),
    tier('Google AI Pro',1999,19_999,{ron:{monthly:10_999}}),
    tier('Ultra 5x',9999,null,{ron:{monthly:49_999}}),
    tier('Ultra 20x',19_999,null,{ron:{monthly:109_999}}),
    tier('Team Standard',2500,24_000,seat), tier('Team Premium',12_500,120_000,seat),
    tier('Enterprise'), free
  ];
  const services = [
    {name:'Codex',logo:'codex-color',aliases:['OpenAI Codex','ChatGPT Codex'],shared:['ChatGPT','OpenAI','OpenAI ChatGPT'],plans:openai},
    {name:'Claude Code',logo:'claude-color',aliases:['Claude','Anthropic Claude Code'],plans:[
      tier('Pro',2000,20_000,{apple:appStore(2000,9999,21_499,119_999)}),
      tier('Max',10_000,null,{apple:appStore(12_499,69_999)}),
      tier('Ultra',20_000,null,{apple:appStore(24_999,129_999)}),
      tier('Team Standard',2500,24_000,seat), tier('Team Premium',12_500,120_000,seat),
      tier('Enterprise'), free, tier('Max 5x',10_000,null,legacy), tier('Max 20x',20_000,null,legacy)
    ]},
    {name:'Antigravity',logo:'antigravity-color',aliases:['Google Antigravity'],shared:['Gemini','Google Gemini'],plans:google},
    {name:'Cursor',logo:'cursor',aliases:['Grok Build'],plans:[
      tier('Plus',800,8000), tier('Premium',3000,30_000),
      tier('Super',10_000,100_000), tier('Grok Ultra',20_000,200_000),
      tier('Teams Premium',3000,null,seat), tier('Teams Super',10_000,null,seat),
      tier('Teams Ultra',20_000,null,seat), tier('Enterprise'), free,
      tier('Pro',2000,19_200,legacy), tier('Pro+',6000,57_600,legacy),
      tier('Ultra',20_000,192_000,legacy), tier('Teams Standard',4000,38_400,{...legacy,...seat}),
      tier('Teams Premium (Cursor)',12_000,115_200,{...legacy,...seat}),
      tier('Start',null,null,{...legacy,inr:{monthly:64_900}}), {name:'Hobby',free:true,legacy:true}
    ]},
    {name:'Kimi',logo:'kimi-color',aliases:['Kimi Code','Kimi AI','Moonshot Kimi'],plans:[
      tier('Plus',1900,18_000,{cny:{monthly:9900,yearly:94_800}}),
      tier('Pro',3900,37_200,{cny:{monthly:19_900,yearly:190_800}}),
      tier('Max',9900,94_800,{cny:{monthly:69_900,yearly:670_800}}),
      tier('Ultra',19_900,190_800,{cny:{monthly:139_900,yearly:1_342_800}}),
      tier('Go',null,null,{cny:{monthly:4900,yearly:46_800}}), free,
      tier('Moderato',1900,18_000,legacy), tier('Allegretto',3900,37_200,legacy),
      tier('Allegro',9900,94_800,legacy), tier('Vivace',19_900,190_800,legacy),
      tier('Andante',null,null,legacy)
    ]},
    {name:'GLM',logo:'zai',aliases:['Z.ai','ZAI','GLM Code','GLM Coding','GLM Coding Plan','Z.ai Coding Plan','Zhipu'],plans:[
      tier('Lite',1800,15_120,{quarterly:4320}),tier('Pro',8000,67_200,{quarterly:19_200}),
      tier('Max',16_800,141_120,{quarterly:40_320}),tier('Team Standard'),tier('Team Premium'),free
    ]},
    {name:'GitHub Copilot',logo:'githubcopilot',plans:[
      tier('Pro',1000),tier('Pro+',3900),tier('Max',10_000),
      tier('Business',1900,null,seat),tier('Enterprise',3900,null,seat),free
    ]},
    {name:'Perplexity',logo:'perplexity-color',plans:[
      tier('Pro',2000,20_000),tier('Max',20_000,200_000),tier('Education Pro',1000),
      tier('Enterprise Pro',4000,40_000,seat),tier('Enterprise Max',32_500,325_000,seat),free
    ]}
  ];

  function normalize(value) {
    return value.trim().toLowerCase().replaceAll(/[-_ ]+/g,'');
  }
  const lookup = new Map();
  const legacyKeys = new Map();
  for (const service of services) {
    for (const label of [service.name,...(service.aliases || [])]) { lookup.set(normalize(label),service); }
    for (const label of service.shared || []) {
      lookup.set(normalize(label),service);
      legacyKeys.set(normalize(label),service.shared[0].toLowerCase());
    }
  }
  const find = name => lookup.get(normalize(name));
  const serviceKey = name => (find(name)?.name || name.trim()).toLowerCase();
  const legacyKey = name => legacyKeys.get(normalize(name)) || serviceKey(name);
  const label = name => {
    const service = find(name);
    return service?.shared ? `${service.name} / ${service.shared[0]}` : name;
  };
  const plan = (service,name) => find(service)?.plans.find(p=>p.name === name);

  function price(service,name,via,currency,cycle) {
    return plan(service,name)?.[via]?.[currency]?.[cycle] ?? null;
  }

  return {channels,services,find,serviceKey,legacyKey,label,plan,price};
})();

if (typeof module !== 'undefined') { module.exports = Catalog; }
