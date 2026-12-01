// 只限站長本人使用的頁面（資料庫端另有 RLS：public.rc_is_owner()）
export const OWNER_ID = 'eb89c56d-14c1-40d2-ab18-cf2d7dd2fdab'

export const isOwner = (session) => session?.user?.id === OWNER_ID
