<script setup>
// 手绘 SVG 图库（全局不用 emoji）。尺寸由外部 CSS 控制宽高
// name: reindeer | candy | sleigh | tree | bell | star | santa | gift | hourglass | tv |
//       gingerbread | gingerbread-pair | medal-1 | medal-2 | medal-3 | flying-sleigh | wip
defineProps({ name: String });
const medal = { 'medal-1': ['#f4c04e', '#c98d1a'], 'medal-2': ['#dfe6ee', '#9aa7b4'], 'medal-3': ['#e09a5f', '#a8622b'] };
</script>

<template>
  <!-- 驯鹿（正脸） -->
  <svg v-if="name === 'reindeer'" viewBox="0 0 64 64" aria-hidden="true">
    <g stroke="#7a4a22" stroke-width="3.6" stroke-linecap="round" fill="none">
      <path d="M25 22 Q21 12 12 6 M19 14 Q14 14 9 17 M22 18 Q17 21 14 25" />
      <path d="M39 22 Q43 12 52 6 M45 14 Q50 14 55 17 M42 18 Q47 21 50 25" />
    </g>
    <ellipse cx="17" cy="29" rx="7" ry="3.6" fill="#a86b3c" transform="rotate(-28 17 29)" />
    <ellipse cx="47" cy="29" rx="7" ry="3.6" fill="#a86b3c" transform="rotate(28 47 29)" />
    <ellipse cx="17.5" cy="29" rx="4" ry="1.6" fill="#f3b3a6" transform="rotate(-28 17.5 29)" />
    <ellipse cx="46.5" cy="29" rx="4" ry="1.6" fill="#f3b3a6" transform="rotate(28 46.5 29)" />
    <ellipse cx="32" cy="37" rx="13.5" ry="16" fill="#b87a45" />
    <ellipse cx="32" cy="46" rx="9.5" ry="7.5" fill="#e2b48a" />
    <circle cx="26.5" cy="33" r="2.4" fill="#3b2414" /><circle cx="37.5" cy="33" r="2.4" fill="#3b2414" />
    <circle cx="27.3" cy="32.2" r=".8" fill="#fff" /><circle cx="38.3" cy="32.2" r=".8" fill="#fff" />
    <circle cx="32" cy="42" r="4.8" fill="#e23b3b" /><circle cx="30.5" cy="40.5" r="1.4" fill="#ff9a9a" />
    <path d="M28.5 49 Q32 51.5 35.5 49" stroke="#7a4a22" stroke-width="1.6" fill="none" stroke-linecap="round" />
  </svg>

  <!-- 拐杖糖 -->
  <svg v-else-if="name === 'candy'" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M40 57 V25 a9.5 9.5 0 0 0 -19 0" stroke="#d9c9b4" stroke-width="12" fill="none" stroke-linecap="round" />
    <path d="M40 57 V25 a9.5 9.5 0 0 0 -19 0" stroke="#fffaf0" stroke-width="9" fill="none" stroke-linecap="round" />
    <path d="M40 57 V25 a9.5 9.5 0 0 0 -19 0" stroke="#d8343f" stroke-width="9" fill="none" stroke-dasharray="4.5 5" />
    <path d="M37.5 54 V26" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round" />
    <g transform="translate(44 12)">
      <path d="M0 6 Q-6 -2 -9 4 Q-6 8 0 6Z M0 6 Q6 -2 9 4 Q6 8 0 6Z" fill="#2f8f5b" />
      <circle cx="0" cy="6" r="2.6" fill="#d8343f" />
    </g>
  </svg>

  <!-- 雪橇 -->
  <svg v-else-if="name === 'sleigh'" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="15" y="10" width="13" height="12" rx="2" fill="#2f8f5b" />
    <rect x="20" y="10" width="3" height="12" fill="#f4c04e" />
    <rect x="29" y="14" width="10" height="9" rx="2" fill="#5ab6ff" />
    <rect x="32.5" y="14" width="3" height="9" fill="#fffaf0" />
    <path d="M9 20 H36 Q40 20 40 25 V28 H53 Q58 28 57 33 Q55 43 45 43 H20 Q9 43 9 31Z" fill="#d8343f" />
    <path d="M9 31 Q10 39 20 39 H46" stroke="#f4c04e" stroke-width="2.4" fill="none" stroke-linecap="round" />
    <path d="M9 20 H36 Q40 20 40 25" stroke="#9e1d2a" stroke-width="2" fill="none" />
    <g stroke="#c98d1a" stroke-width="3.2" stroke-linecap="round" fill="none">
      <path d="M18 43 V51 M44 43 V51" />
      <path d="M10 51 H50 Q58 51 58 44" />
      <path d="M10 51 Q4 51 4 47 Q4 43 8 44" />
    </g>
  </svg>

  <!-- 圣诞树 -->
  <svg v-else-if="name === 'tree'" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="28" y="50" width="8" height="9" rx="1.5" fill="#7a4a22" />
    <path d="M32 26 L55 52 H9Z" fill="#1f7046" />
    <path d="M32 17 L50 39 H14Z" fill="#278050" />
    <path d="M32 9 L45 27 H19Z" fill="#2f8f5b" />
    <path d="M16 49 Q32 42 48 46 M19 36 Q32 31 45 34" stroke="#f4c04e" stroke-width="1.8" fill="none" stroke-linecap="round" />
    <circle cx="24" cy="44" r="2.6" fill="#d8343f" /><circle cx="40" cy="47" r="2.6" fill="#5ab6ff" />
    <circle cx="33" cy="38" r="2.4" fill="#f4c04e" /><circle cx="26" cy="31" r="2.2" fill="#5ab6ff" />
    <circle cx="38" cy="29" r="2.2" fill="#d8343f" /><circle cx="31" cy="22" r="2" fill="#fffaf0" />
    <path d="M32 2.5 l2 4.2 4.6.6-3.4 3.2.9 4.6-4.1-2.3-4.1 2.3.9-4.6-3.4-3.2 4.6-.6z" fill="#f4c04e" stroke="#c98d1a" stroke-width="1" stroke-linejoin="round" />
  </svg>

  <!-- 铃铛 -->
  <svg v-else-if="name === 'bell'" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="52" r="5" fill="#c98d1a" />
    <path d="M32 13 C22 13 18 21 18 31 V40 L12 48 H52 L46 40 V31 C46 21 42 13 32 13Z" fill="#f4c04e" stroke="#c98d1a" stroke-width="2" stroke-linejoin="round" />
    <path d="M23 38 V31 C23 24 26 19 30 18" stroke="#fff6d6" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8" />
    <rect x="12" y="45" width="40" height="4" rx="2" fill="#e0a630" />
    <path d="M32 11 Q22 2 19 9 Q20 14 32 12Z M32 11 Q42 2 45 9 Q44 14 32 12Z" fill="#d8343f" />
    <path d="M31 12 L26 21 M33 12 L38 21" stroke="#d8343f" stroke-width="3" stroke-linecap="round" />
    <circle cx="32" cy="11.5" r="3" fill="#9e1d2a" />
  </svg>

  <!-- 星星 -->
  <svg v-else-if="name === 'star'" viewBox="0 0 64 64" aria-hidden="true">
    <polygon points="32,6 38.6,23.6 56.9,24.8 42.7,36.4 47.4,54.2 32,44.2 16.6,54.2 21.3,36.4 7.1,24.8 25.4,23.6" fill="#f4c04e" stroke="#c98d1a" stroke-width="2.4" stroke-linejoin="round" />
    <path d="M27 26 L31 15" stroke="#fff6d6" stroke-width="3" stroke-linecap="round" opacity=".8" />
    <circle cx="27" cy="35" r="1.8" fill="#7a4a22" /><circle cx="37" cy="35" r="1.8" fill="#7a4a22" />
    <path d="M29 40 Q32 42.5 35 40" stroke="#7a4a22" stroke-width="1.6" fill="none" stroke-linecap="round" />
  </svg>

  <!-- 圣诞老人（头像） -->
  <svg v-else-if="name === 'santa'" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="35" r="13" fill="#f6c9a8" />
    <path d="M17 34 Q16 58 32 61 Q48 58 47 34 Q44 45 32 45 Q20 45 17 34Z" fill="#fffaf0" stroke="#e6dccb" stroke-width="1" />
    <circle cx="26.5" cy="34" r="1.9" fill="#3b2414" /><circle cx="37.5" cy="34" r="1.9" fill="#3b2414" />
    <circle cx="23.5" cy="39" r="2.6" fill="#f29a8c" opacity=".6" /><circle cx="40.5" cy="39" r="2.6" fill="#f29a8c" opacity=".6" />
    <path d="M32 43 Q26 39 21 44 Q26 47 32 44 Q38 47 43 44 Q38 39 32 43Z" fill="#fffaf0" stroke="#e6dccb" stroke-width="1" />
    <circle cx="32" cy="40" r="3" fill="#e88b7a" />
    <path d="M15 27 Q19 6 39 7 Q52 8 56 21 Q50 17 45 19 Q49 23 50 27Z" fill="#d8343f" />
    <path d="M24 12 Q30 9 36 10" stroke="#ff7480" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7" />
    <rect x="12" y="23" width="40" height="9" rx="4.5" fill="#fffaf0" />
    <circle cx="56" cy="22" r="5" fill="#fffaf0" />
  </svg>

  <!-- 圣诞老人（全身，一手挥手一手扛礼物袋） -->
  <svg v-else-if="name === 'santa-full'" viewBox="0 0 100 140" aria-hidden="true">
    <rect x="33" y="118" width="14" height="18" rx="4" fill="#2b1a10" /><rect x="53" y="118" width="14" height="18" rx="4" fill="#2b1a10" />
    <path d="M70 66 Q100 60 98 96 Q96 122 76 118 Q66 96 70 66Z" fill="#a0682f" />
    <path d="M74 70 Q86 62 92 70" stroke="#7a4a22" stroke-width="3" fill="none" stroke-linecap="round" />
    <rect x="80" y="84" width="10" height="9" rx="2" fill="#2f8f5b" /><rect x="83" y="98" width="9" height="8" rx="2" fill="#5ab6ff" />
    <path d="M24 72 Q20 122 30 124 H70 Q80 122 76 72 Q72 56 50 56 Q28 56 24 72Z" fill="#d8343f" />
    <rect x="26" y="113" width="48" height="11" rx="5.5" fill="#fffaf0" />
    <rect x="46" y="60" width="8" height="54" fill="#fffaf0" />
    <rect x="23" y="91" width="54" height="8" rx="2" fill="#2b1a10" />
    <rect x="43" y="88.5" width="14" height="13" rx="2" fill="none" stroke="#f4c04e" stroke-width="3" />
    <path d="M28 72 Q16 66 12 50" stroke="#d8343f" stroke-width="10" fill="none" stroke-linecap="round" />
    <rect x="5" y="44" width="14" height="6" rx="3" fill="#fffaf0" transform="rotate(-20 12 47)" />
    <circle cx="10" cy="40" r="6" fill="#1f7046" />
    <path d="M72 72 Q80 80 78 90" stroke="#d8343f" stroke-width="10" fill="none" stroke-linecap="round" />
    <circle cx="78" cy="92" r="5.5" fill="#1f7046" />
    <g transform="translate(18 0)">
      <circle cx="32" cy="35" r="13" fill="#f6c9a8" />
      <path d="M17 34 Q16 58 32 61 Q48 58 47 34 Q44 45 32 45 Q20 45 17 34Z" fill="#fffaf0" stroke="#e6dccb" stroke-width="1" />
      <circle cx="26.5" cy="34" r="1.9" fill="#3b2414" /><circle cx="37.5" cy="34" r="1.9" fill="#3b2414" />
      <circle cx="23.5" cy="39" r="2.6" fill="#f29a8c" opacity=".6" /><circle cx="40.5" cy="39" r="2.6" fill="#f29a8c" opacity=".6" />
      <path d="M32 43 Q26 39 21 44 Q26 47 32 44 Q38 47 43 44 Q38 39 32 43Z" fill="#fffaf0" stroke="#e6dccb" stroke-width="1" />
      <circle cx="32" cy="40" r="3" fill="#e88b7a" />
      <path d="M15 27 Q19 6 39 7 Q52 8 56 21 Q50 17 45 19 Q49 23 50 27Z" fill="#d8343f" />
      <rect x="12" y="23" width="40" height="9" rx="4.5" fill="#fffaf0" />
      <circle cx="56" cy="22" r="5" fill="#fffaf0" />
    </g>
  </svg>

  <!-- 雪花 -->
  <svg v-else-if="name === 'snowflake'" viewBox="0 0 64 64" aria-hidden="true">
    <g stroke="#7cc4ff" stroke-width="4" stroke-linecap="round" fill="none">
      <g v-for="a in [0, 60, 120]" :key="a" :transform="`rotate(${a} 32 32)`">
        <path d="M32 6 V58" />
        <path d="M32 14 L25 8 M32 14 L39 8 M32 50 L25 56 M32 50 L39 56" />
        <path d="M32 24 L26 19 M32 24 L38 19 M32 40 L26 45 M32 40 L38 45" />
      </g>
    </g>
    <circle cx="32" cy="32" r="4" fill="#dff1ff" />
  </svg>

  <!-- 棒棒糖 -->
  <svg v-else-if="name === 'lollipop'" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="29.5" y="34" width="5" height="27" rx="2.5" fill="#efe3cc" />
    <circle cx="32" cy="24" r="20" fill="#e8344a" />
    <path d="M32 24 m0 -14 a14 14 0 0 1 0 28 a10 10 0 0 1 0 -20 a6 6 0 0 1 0 12 a2.5 2.5 0 0 1 0 -5" stroke="#fffaf0" stroke-width="3.6" fill="none" stroke-linecap="round" />
    <path d="M22 13 Q26 9 31 8.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".6" />
    <path d="M26 41 L32 37 L38 41" stroke="#2f8f5b" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />
  </svg>

  <!-- 巧克力 -->
  <svg v-else-if="name === 'chocolate'" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="15" y="4" width="34" height="34" rx="3" fill="#4a2410" />
    <g fill="#7a4320"><rect x="18" y="7" width="12" height="9" rx="1.5" /><rect x="34" y="7" width="12" height="9" rx="1.5" /><rect x="18" y="19" width="12" height="9" rx="1.5" /><rect x="34" y="19" width="12" height="9" rx="1.5" /></g>
    <path d="M13 34 H51 V60 H13Z" fill="#d8343f" />
    <path d="M13 34 L17 31 L21 34 L25 31 L29 34 L33 31 L37 34 L41 31 L45 34 L49 31 L51 34" fill="#d8343f" />
    <rect x="13" y="40" width="38" height="8" fill="#f4c04e" />
    <path d="M17 52 V57" stroke="#fff" stroke-width="2" opacity=".4" stroke-linecap="round" />
  </svg>

  <!-- 小熊软糖 -->
  <svg v-else-if="name === 'gummy'" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="#2fbf5f">
      <circle cx="22" cy="9" r="6" /><circle cx="42" cy="9" r="6" />
      <circle cx="32" cy="19" r="12" />
      <ellipse cx="32" cy="42" rx="16" ry="17" />
      <circle cx="15" cy="35" r="6" /><circle cx="49" cy="35" r="6" />
      <circle cx="22" cy="57" r="6.5" /><circle cx="42" cy="57" r="6.5" />
    </g>
    <ellipse cx="32" cy="44" rx="8" ry="9" fill="#9be8b2" />
    <circle cx="27.5" cy="17" r="2" fill="#0f5a2a" /><circle cx="36.5" cy="17" r="2" fill="#0f5a2a" />
    <ellipse cx="32" cy="23" rx="2.4" ry="1.8" fill="#0f5a2a" />
    <path d="M23 12 Q26 9 29 9" stroke="#e6fff0" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7" />
  </svg>

  <!-- 果味硬糖 -->
  <svg v-else-if="name === 'hardcandy'" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M3 20 V44 L20 32Z M61 20 V44 L44 32Z" fill="#ffd23f" />
    <path d="M3 26 V38 L12 32Z M61 26 V38 L52 32Z" fill="#f39a10" />
    <ellipse cx="32" cy="32" rx="16" ry="14" fill="#ff7a1a" />
    <ellipse cx="26" cy="26" rx="5" ry="3" fill="#ffe1b8" transform="rotate(-30 26 26)" />
  </svg>

  <!-- 礼物 -->
  <svg v-else-if="name === 'gift'" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="11" y="29" width="42" height="28" rx="3" fill="#d8343f" />
    <rect x="11" y="29" width="42" height="5" fill="#9e1d2a" opacity=".5" />
    <rect x="8" y="21" width="48" height="10" rx="3" fill="#e8545e" />
    <rect x="28" y="21" width="8" height="36" fill="#f4c04e" />
    <path d="M32 21 Q20 6 15 14 Q14 20 32 21Z M32 21 Q44 6 49 14 Q50 20 32 21Z" fill="#f4c04e" stroke="#c98d1a" stroke-width="1.6" />
    <circle cx="32" cy="20" r="3.4" fill="#c98d1a" />
    <path d="M14 36 V52" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round" />
  </svg>

  <!-- 沙漏 -->
  <svg v-else-if="name === 'hourglass'" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M20 10 H44 Q44 26 34 32 Q44 38 44 54 H20 Q20 38 30 32 Q20 26 20 10Z" fill="#dff1ff" opacity=".85" />
    <path d="M24 16 H40 Q38 24 32 28 Q26 24 24 16Z" fill="#f4c04e" />
    <path d="M32 33 V46 M24 52 Q32 42 40 52Z" fill="#f4c04e" stroke="#f4c04e" stroke-width="2" />
    <rect x="15" y="5" width="34" height="6" rx="3" fill="#8a4f22" />
    <rect x="15" y="53" width="34" height="6" rx="3" fill="#8a4f22" />
  </svg>

  <!-- 电视（故事视频） -->
  <svg v-else-if="name === 'tv'" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M24 6 L32 16 L42 4" stroke="#8a4f22" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="6" y="16" width="52" height="38" rx="8" fill="#8a4f22" />
    <rect x="11" y="21" width="34" height="28" rx="5" fill="#18324f" />
    <path d="M24 28 V42 L36 35Z" fill="#fffaf0" />
    <circle cx="51" cy="27" r="3" fill="#f4c04e" /><circle cx="51" cy="36" r="3" fill="#d8343f" />
    <rect x="14" y="54" width="6" height="5" rx="1" fill="#5e3313" /><rect x="44" y="54" width="6" height="5" rx="1" fill="#5e3313" />
  </svg>

  <!-- 姜饼人 -->
  <svg v-else-if="name === 'gingerbread'" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="14" r="10" fill="#b8733a" />
    <path d="M23 24 H41 Q53 24 55 30 Q56 36 49 36 H43 V41 L50 54 Q52 60 46 61 Q42 61 40 57 L32 47 L24 57 Q22 61 18 61 Q12 60 14 54 L21 41 V36 H15 Q8 36 9 30 Q11 24 23 24Z" fill="#b8733a" />
    <g stroke="#fffaf0" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 30 l2-2 2 2 2-2 M46 30 l2-2 2 2 2-2" />
      <path d="M16 56 l2-2 2 2 M44 56 l2-2 2 2" />
      <path d="M28 18 Q32 21 36 18" />
    </g>
    <circle cx="28.5" cy="12" r="1.8" fill="#3b2414" /><circle cx="35.5" cy="12" r="1.8" fill="#3b2414" />
    <circle cx="32" cy="30" r="2.2" fill="#d8343f" /><circle cx="32" cy="37" r="2.2" fill="#2f8f5b" />
    <path d="M27 24 L32 27 L37 24 L32 21Z" fill="#d8343f" />
  </svg>

  <!-- 两个手拉手的姜饼人（队伍） -->
  <svg v-else-if="name === 'gingerbread-pair'" viewBox="0 0 120 64" aria-hidden="true">
    <g v-for="(x, i) in [0, 56]" :key="i" :transform="`translate(${x} 0)`">
      <circle cx="32" cy="14" r="10" fill="#b8733a" />
      <path d="M23 24 H41 Q53 24 55 30 Q56 36 49 36 H43 V41 L50 54 Q52 60 46 61 Q42 61 40 57 L32 47 L24 57 Q22 61 18 61 Q12 60 14 54 L21 41 V36 H15 Q8 36 9 30 Q11 24 23 24Z" fill="#b8733a" />
      <g stroke="#fffaf0" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M16 56 l2-2 2 2 M44 56 l2-2 2 2" />
        <path d="M28 18 Q32 21 36 18" />
      </g>
      <circle cx="28.5" cy="12" r="1.8" fill="#3b2414" /><circle cx="35.5" cy="12" r="1.8" fill="#3b2414" />
      <circle cx="32" cy="30" r="2.2" :fill="i ? '#2f8f5b' : '#d8343f'" /><circle cx="32" cy="37" r="2.2" :fill="i ? '#d8343f' : '#2f8f5b'" />
      <path d="M27 24 L32 27 L37 24 L32 21Z" :fill="i ? '#2f8f5b' : '#d8343f'" />
    </g>
    <circle cx="60" cy="31" r="5.5" fill="#c98448" />
    <path d="M58 6 q2 -4 4 0 q2 -4 4 0 q0 4 -4 7 q-4 -3 -4 -7z" fill="#d8343f" transform="translate(-2 2)" />
  </svg>

  <!-- 奖牌 1/2/3 -->
  <svg v-else-if="medal[name]" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M18 4 H30 L38 28 H26Z" fill="#d8343f" /><path d="M46 4 H34 L26 28 H38Z" fill="#2f8f5b" />
    <circle cx="32" cy="40" r="17" :fill="medal[name][0]" :stroke="medal[name][1]" stroke-width="3" />
    <circle cx="32" cy="40" r="11.5" fill="none" :stroke="medal[name][1]" stroke-width="1.6" opacity=".7" />
    <text x="32" y="46.5" text-anchor="middle" font-size="18" font-weight="900" :fill="medal[name][1]" font-family="Nunito, sans-serif">{{ name.slice(-1) }}</text>
  </svg>

  <!-- 飞过月亮的雪橇剪影（开场） -->
  <svg v-else-if="name === 'flying-sleigh'" viewBox="0 0 200 64" aria-hidden="true">
    <g fill="#fff3dd">
      <!-- 雪橇 -->
      <path d="M8 26 H30 Q34 26 34 31 V33 H52 Q57 33 56 38 Q54 46 44 46 H18 Q8 46 8 36Z" />
      <path d="M8 52 H50 Q57 52 58 45 M8 52 Q3 52 3 48 Q3 45 7 46 M18 46 V52 M42 46 V52" stroke="#fff3dd" stroke-width="2.6" fill="none" stroke-linecap="round" />
      <circle cx="20" cy="20" r="7" /><path d="M14 26 Q20 14 26 26Z" />
      <!-- 缰绳 -->
      <path d="M54 34 Q90 26 120 30 Q140 32 160 26" stroke="#fff3dd" stroke-width="1.4" fill="none" opacity=".8" />
      <!-- 两只驯鹿 -->
      <g v-for="(x, i) in [104, 150]" :key="i" :transform="`translate(${x} ${i ? -4 : 0})`">
        <ellipse cx="0" cy="32" rx="16" ry="7" />
        <path d="M11 28 Q16 18 20 14 L26 15 Q27 19 22 20 Q19 26 15 33Z" />
        <path d="M20 14 Q18 6 14 3 M19 9 Q22 6 25 6 M22 13 Q26 8 30 7" stroke="#fff3dd" stroke-width="2" fill="none" stroke-linecap="round" />
        <path d="M-12 36 L-20 46 M-6 37 L-9 48 M8 37 L16 46 M12 35 L22 42" stroke="#fff3dd" stroke-width="3" fill="none" stroke-linecap="round" />
        <path d="M-15 30 Q-20 27 -22 30" stroke="#fff3dd" stroke-width="3" fill="none" stroke-linecap="round" />
      </g>
      <circle cx="176" cy="11" r="2.4" fill="#ff5a5a" />
    </g>
  </svg>

  <!-- 施工中小牌子 -->
  <svg v-else-if="name === 'wip'" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="14" y="40" width="4" height="20" rx="1" fill="#8a4f22" /><rect x="46" y="40" width="4" height="20" rx="1" fill="#8a4f22" />
    <rect x="6" y="14" width="52" height="28" rx="5" fill="#fffaf0" stroke="#c98d1a" stroke-width="2" />
    <path d="M12 14 L22 42 M26 14 L36 42 M40 14 L50 42" stroke="#d8343f" stroke-width="6" />
    <rect x="6" y="14" width="52" height="28" rx="5" fill="none" stroke="#9e1d2a" stroke-width="2" />
  </svg>
</template>

<style scoped>
svg { display: block; width: 100%; height: 100%; overflow: visible; }
</style>
