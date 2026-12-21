// Order categories stored in idesign_cases.order_type. Both share the same case, plan and schedule
// tables; everything that tells them apart (names, URLs, order numbers) is kept here. Client-safe.

export const CLEAR_ALIGNER = 'clear_aligner'
export const OCCLUSAL_POSITIONER = 'occlusal_positioner'
export type IDesignOrderType = typeof CLEAR_ALIGNER | typeof OCCLUSAL_POSITIONER

export const ORDER_TYPE_INFO: Record<IDesignOrderType, { title: string; name: string; path: string; orderNoPrefix: string }> = {
  [CLEAR_ALIGNER]: { title: 'Clear Aligners', name: 'clear aligner', path: 'idesign', orderNoPrefix: 'IDA' },
  [OCCLUSAL_POSITIONER]: { title: 'Occlusal Positioner', name: 'occlusal positioner', path: 'occlusal-positioner', orderNoPrefix: 'OCP' },
}

/** Rows and requests without a known type are clear aligners, the only category before Occlusal Positioner. */
export function parseOrderType(value: unknown): IDesignOrderType {
  return value === OCCLUSAL_POSITIONER ? OCCLUSAL_POSITIONER : CLEAR_ALIGNER
}

export function orderTypeInfo(value: unknown) {
  return ORDER_TYPE_INFO[parseOrderType(value)]
}

/** The My Orders page of a category; a case's page is this plus `/${caseId}`. */
export function caseListPath(area: 'admin' | 'portal', orderType: unknown) {
  return `/${area}/${orderTypeInfo(orderType).path}/orders`
}

/** Area and category of the case page being viewed. */
export function caseContextFromPath(pathname: string) {
  const area = pathname.startsWith('/portal') ? 'portal' as const : 'admin' as const
  const orderType: IDesignOrderType = pathname.startsWith(`/${area}/${ORDER_TYPE_INFO[OCCLUSAL_POSITIONER].path}`) ? OCCLUSAL_POSITIONER : CLEAR_ALIGNER
  return { area, orderType, listHref: caseListPath(area, orderType) }
}
