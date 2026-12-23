var Hop = globalThis.Hop || (globalThis.Hop = {})

Hop.words = (() => {
  const LANGS = ['zh', 'en', 'ja']
  const table = {
    title: ['团子跳跳', 'Tuanzi Hop', 'だんごジャンプ'],
    hold: ['按住蓄力，松手起跳', 'Hold to wind up, let go to hop', '長押しでためて、離してジャンプ'],
    keys: ['鼠标、触屏或空格键都行', 'Mouse, touch or the space bar', 'マウス・タッチ・スペースキーで'],
    middle: ['踩中正中间，连着加分', 'Land dead centre to build a streak', '真ん中に乗ると連続ボーナス'],
    best: ['最高 {n}', 'Best {n}', 'ベスト {n}'],
    score: ['{n} 分', '{n} points', '{n} 点'],
    record: ['新纪录', 'New best', '新記録'],
    again: ['再来一局', 'Play again', 'もう一回'],
    go: ['开始玩', 'Play', 'はじめる'],
    resume: ['继续玩', 'Keep playing', 'つづける'],
    board: ['本空间排行', 'This space', 'このスペース'],
    empty: ['还没有人上榜', 'Nobody is on the board yet', 'まだ誰もいません'],
    join: ['我也上榜', 'Put me on it', '参加する'],
    joinNote: ['会显示你的名字和最高分', 'Shows name and score', '名前とベストが表示されます'],
    leave: ['退出排行', 'Take me off', '参加をやめる'],
    you: ['你', 'You', 'あなた'],
    sound: ['声音', 'Sound', 'サウンド'],
    close: ['关闭', 'Close', '閉じる'],
    lang: ['中文', 'English', '日本語'],
    line: ['团子跳跳 · 最高 {n} 分', 'Tuanzi Hop · best {n}', 'だんごジャンプ · ベスト {n}'],
    failed: ['没有存上，稍后再试', 'Could not save that. Try again later', '保存できませんでした'],
  }
  let at = 1
  /** Mira's own language where it says so (newer versions), else the system's. */
  const detect = () => {
    const l = String(space.ui.locale?.() || navigator.language || '').toLowerCase()
    return l.startsWith('zh') ? 'zh' : l.startsWith('ja') ? 'ja' : 'en'
  }
  const use = lang => {
    at = Math.max(0, LANGS.indexOf(lang))
    document.documentElement.lang = LANGS[at]
  }
  use(detect())
  return {
    use,
    detect,
    get lang() { return LANGS[at] },
    next: () => LANGS[(at + 1) % LANGS.length],
    say: (key, n) => table[key][at].replace('{n}', n),
  }
})()
