// Only known fixture IDs qualify. Never rewrite real users whose names contain these words.
export function isShowcaseProfile(person) {
  return /^showcase_(?:matrix_v1_cat_\d+_[0-9a-f]+_\d+|20260921_[a-z]+)$/.test(String(person?.id || person?._id || ''))
}
export function displayProfile(person) {
  if (!person || !isShowcaseProfile(person)) return person
  return {
    ...person,
    nickname: String(person.nickname || '').replace(/^演示·/, ''),
    company: String(person.company || '').replace(/^虚构示例｜/, ''),
    title: String(person.title || '').replace(/（展示用）$/, ''),
    bio: '示例资料，非真实用户；用于了解平台，不提供实际业务或回复。'
  }
}
