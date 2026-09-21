export function isShowcaseDemand(demand) {
  return demand?.zone_tag === 'public_showcase' && /^showcase_demand_v1_cat_\d+_[0-9a-f]+_[1-6]$/.test(String(demand?.id || demand?._id || ''))
}
