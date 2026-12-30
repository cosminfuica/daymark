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
    tier('Pro 100',10000,null,{apple:appStore(10000,51999)}),
    tier('Pro 200',20000,null,{apple:appStore(20000,99999)}),
    tier('Pro 500',50000,null,{apple:appStore(50000,259999)}),
    tier('Business Standard',2500,24000,seat), tier('Business Premium',12500,120000,seat),
    tier('Enterprise'), tier('Edu'), tier('Healthcare'), free
  ];
  const google = [
    tier('Google AI Pro',1999,19999,{ron:{monthly:10999}}),
    tier('Ultra 5x',9999,null,{ron:{monthly:49999}}),
    tier('Ultra 20x',19999,null,{ron:{monthly:109999}}),
    tier('Team Standard',2500,24000,seat), tier('Team Premium',12500,120000,seat),
    tier('Enterprise'), free
  ];
  const services = [
    {name:'Codex',logo:'codex-color',aliases:['OpenAI Codex','ChatGPT Codex'],plans:openai},
    {name:'Claude Code',logo:'claude-color',aliases:['Claude','Anthropic Claude Code'],plans:[
      tier('Pro',2000,20000,{apple:appStore(2000,9999,21499,119999)}),
      tier('Max',10000,null,{apple:appStore(12499,69999)}),
      tier('Ultra',20000,null,{apple:appStore(24999,129999)}),
      tier('Team Standard',2500,24000,seat), tier('Team Premium',12500,120000,seat),
      tier('Enterprise'), free, tier('Max 5x',10000,null,legacy), tier('Max 20x',20000,null,legacy)
    ]},
    {name:'Antigravity',logo:'antigravity-color',aliases:['Google Antigravity'],plans:google},
    {name:'Cursor',logo:'cursor',aliases:['Grok Build'],plans:[
      tier('Plus',800,8000), tier('Premium',3000,30000),
      tier('Super',10000,100000), tier('Grok Ultra',20000,200000),
      tier('Teams Premium',3000,null,seat), tier('Teams Super',10000,null,seat),
      tier('Teams Ultra',20000,null,seat), tier('Enterprise'), free,
      tier('Pro',2000,19200,legacy), tier('Pro+',6000,57600,legacy),
      tier('Ultra',20000,192000,legacy), tier('Teams Standard',4000,38400,{...legacy,...seat}),
      tier('Teams Premium (Cursor)',12000,115200,{...legacy,...seat}),
      tier('Start',null,null,{...legacy,inr:{monthly:64900}}), {name:'Hobby',free:true,legacy:true}
    ]},
    {name:'Kimi',logo:'kimi-color',aliases:['Kimi Code','Kimi AI','Moonshot Kimi'],plans:[
      tier('Plus',1900,18000,{cny:{monthly:9900,yearly:94800}}),
      tier('Pro',3900,37200,{cny:{monthly:19900,yearly:190800}}),
      tier('Max',9900,94800,{cny:{monthly:69900,yearly:670800}}),
      tier('Ultra',19900,190800,{cny:{monthly:139900,yearly:1342800}}),
      tier('Go',null,null,{cny:{monthly:4900,yearly:46800}}), free,
      tier('Moderato',1900,18000,legacy), tier('Allegretto',3900,37200,legacy),
      tier('Allegro',9900,94800,legacy), tier('Vivace',19900,190800,legacy),
      tier('Andante',null,null,legacy)
    ]},
    {name:'GLM',logo:'zai',aliases:['Z.ai','ZAI','GLM Code','GLM Coding','GLM Coding Plan','Z.ai Coding Plan','Zhipu'],plans:[
      tier('Lite',1800,15120,{quarterly:4320}),tier('Pro',8000,67200,{quarterly:19200}),
      tier('Max',16800,141120,{quarterly:40320}),tier('Team Standard'),tier('Team Premium'),free
    ]},
    {name:'ChatGPT',logo:'openai',aliases:['OpenAI','OpenAI ChatGPT'],plans:openai},
    {name:'Gemini',logo:'gemini-color',aliases:['Google Gemini'],plans:[
      tier('Google AI Plus',499,null,{ron:{monthly:2699}}), ...google
    ]},
    {name:'GitHub Copilot',logo:'githubcopilot',plans:[
      tier('Pro',1000),tier('Pro+',3900),tier('Max',10000),
      tier('Business',1900,null,seat),tier('Enterprise',3900,null,seat),free
    ]},
    {name:'Perplexity',logo:'perplexity-color',plans:[
      tier('Pro',2000,20000),tier('Max',20000,200000),tier('Education Pro',1000),
      tier('Enterprise Pro',4000,40000,seat),tier('Enterprise Max',32500,325000,seat),free
    ]}
  ];

  function normalize(value) {
    return value.trim().toLowerCase().replaceAll(/[-_ ]+/g,'');
  }
  const lookup = new Map();
  for (const service of services) {
    for (const label of [service.name,...(service.aliases || [])]) lookup.set(normalize(label),service);
  }
  const find = name => lookup.get(normalize(name));
  const serviceKey = name => (find(name)?.name || name.trim()).toLowerCase();
  const plan = (service,name) => find(service)?.plans.find(p=>p.name === name);

  function price(service,name,via,currency,cycle) {
    return plan(service,name)?.[via]?.[currency]?.[cycle] ?? null;
  }

  return {channels,services,find,serviceKey,plan,price};
})();

if (typeof module !== 'undefined') module.exports = Catalog;
