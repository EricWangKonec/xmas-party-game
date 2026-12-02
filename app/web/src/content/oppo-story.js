// 通关小故事：OPPO Australia（澳洲公司本身，不是 OPPO 全球）的历程，每过一关（1~6 关）显示一段
// ★ 根据公开报道整理（Ausdroid 2014、WhistleOut 2024、GadgetGuy 2018、Canstar Blue），活动前请找公司的人核对、改成内部说法 ★
// 改法：直接改下面的文字；每段有 en（英文）和 zh-Hans（简体）。
// 其他语言没写的会自动用英文（繁体先用简体）。想加某种语言，照着加一个 key 就行，比如 vi: { title, text }
// 对应关系按关卡号（不是解开的先后），所以同一关重玩看到的是同一段

export const STORY_LABEL = {
  en: 'The OPPO Australia Story',
  'zh-Hans': 'OPPO Australia 的故事',
};
export const CHAPTERS = {
  1: {
    year: '2014',
    en: { title: 'G\'day, Australia', text: 'In September 2014 OPPO Australia opened for business with four phones, led by the Find 7. Australia was OPPO\'s first step into a Western market, and it started with online orders and a handful of passionate people.' },
    'zh-Hans': { title: '你好，澳大利亚', text: '2014 年 9 月，OPPO Australia 正式开张，第一批只有 4 款手机，打头阵的是 Find 7。澳洲是 OPPO 进入西方市场的第一站，一开始只是网上下单，加上一小群充满热情的人。' },
  },
  2: {
    year: '2014',
    en: { title: 'Into the shops', text: 'Soon after launch, OPPO phones landed in 71 Allphones stores, the first time Australians could pick one up in a shop. The early days were all about learning fast and never giving up.' },
    'zh-Hans': { title: '走进实体店', text: '开张后不久，OPPO 手机进驻 71 家 Allphones 门店，澳洲人第一次能在店里拿起一台 OPPO。那段日子，靠的就是边做边学、绝不放弃。' },
  },
  3: {
    year: '2016',
    en: { title: 'Big partners', text: 'In 2016 OPPO Australia signed with JB Hi-Fi, a partnership still going strong today. Step by step the team also won places with Telstra, Optus and Vodafone, which once felt almost impossible.' },
    'zh-Hans': { title: '牵手大伙伴', text: '2016 年，OPPO Australia 和 JB Hi-Fi 签约，这段合作一直延续到今天。团队又一步步打进了 Telstra、Optus 和 Vodafone，这在当年几乎是不敢想的事。' },
  },
  4: {
    year: '2017 - 2019',
    en: { title: 'Happiest customers', text: 'Three years in a row, 2017, 2018 and 2019, OPPO Australia won the Canstar Blue award for Most Satisfied Customers in smartphones, ahead of the biggest names in the market.' },
    'zh-Hans': { title: '最满意的顾客', text: '2017、2018、2019 连续三年，OPPO Australia 拿下 Canstar Blue 智能手机「顾客满意度最高」大奖，力压市场上最大牌的那几家。' },
  },
  5: {
    year: '2018',
    en: { title: 'Climbing the charts', text: 'By 2018 OPPO Australia was number one in the $200 to $500 phone segment and number three by volume, right behind Apple and Samsung. The R9 series became its best seller here.' },
    'zh-Hans': { title: '一路往上爬', text: '到 2018 年，OPPO Australia 已经是 200 到 500 澳元价位段的第一名，销量排名全澳第三，仅次于苹果和三星。R9 系列成了在澳洲卖得最好的一代。' },
  },
  6: {
    year: '10 years',
    en: { title: 'A decade Down Under', text: 'In 2024 OPPO Australia celebrated ten years, with more than one million devices sold and a solid number three spot. None of it happens without the people in this room. Merry Christmas!' },
    'zh-Hans': { title: '澳洲十年', text: '2024 年，OPPO Australia 走过了第十个年头：卖出超过一百万台设备，稳坐澳洲第三。这一切，都离不开在座的每一位。圣诞快乐！' },
  },
};

const pick = (obj, locale) => obj[locale] ?? (locale === 'zh-Hant' ? obj['zh-Hans'] : null) ?? obj.en;

export function chapterFor(level, locale) {
  const c = CHAPTERS[level];
  if (!c) return null;
  return { ...pick(c, locale), year: c.year, label: pick(STORY_LABEL, locale) };
}
