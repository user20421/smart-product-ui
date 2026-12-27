import { get } from '../../../shared/api/http'
import type { PromotionWindow } from '../types/promotion'

export function getCurrentPromotionApi() {
  return get<PromotionWindow>('/open/promotions/current')
}
