// 第 7 关：雪的线索
// 六组词语来自不同语言和文化背景，找出包含最多与「雪」相关词语或线索的一组。
// - id 是组的固定编号，服务器按 id 判答案（config.json → answers["7"]）
// - 界面上显示的 A~F 是按每队自己的随机顺序重新编的，所以不同队看到的字母不同
// - { art: 'snowflake' } 表示用手绘雪花图代替 emoji
//
// 预设答案 D：Tuyết（越南语：雪）、Alan Yu（同事，中文名与雪有关）、ゆき（日语：雪）、बर्फ़（印地语：雪/冰）= 4 个
// 波斯语词：A امید（希望）、B برف（雪）、E آرامش（宁静）
// 其余：A ❄ / сняг = 2；B 눈 / 长坡厚_（长坡厚雪）/ برف（波斯语：雪）= 3；C 霏 / снег = 2；
//       E blizzard / ձյուն = 2（Defrost 有争议，就算算上也只有 3）；F Niyebe / white Christmas = 2
export const FINAL_GROUPS = [
  { id: 'A', words: ['きぼう', { art: 'snowflake' }, 'Eternity', 'сняг', '소원', 'امید'] },
  { id: 'B', words: ['Hạnh phúc', '눈', '长坡厚_', 'Serendipity', 'برف', '同理心'] },
  { id: 'C', words: ['мечта', '霏', 'アンジェリカ', 'снег', 'Pag-asa', 'щастие'] },
  { id: 'D', words: ['Tuyết', '协作共赢', 'Alan Yu', 'Bình yên', 'ゆき', 'बर्फ़'] },
  { id: 'E', words: ['Defrost', 'blizzard', 'Ligaya', 'երազանք', 'ձյուն', 'آرامش'] },
  { id: 'F', words: ['надежда', 'Niyebe', 'чудо', 'white Christmas', '행복', 'սեր'] },
];
