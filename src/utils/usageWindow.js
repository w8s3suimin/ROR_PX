// ROS 助手的滾動 24 小時時數計算（與 PC 端 RuntimeState.ahk 邏輯一致）
// segments: [[開始, 結束], ...]（UTC epoch 秒，依時間排序）
const WINDOW_SEC = 86400

export function computeUsageWindow(segments, nowSec, limitHours) {
  const windowStart = nowSec - WINDOW_SEC
  // 換算成「幾秒後釋出」：from / to 是相對現在的未來秒數
  const releases = segments
    .map(([start, end]) => ({
      from: Math.max(0, start - windowStart),
      to: Math.min(WINDOW_SEC, end - windowStart)
    }))
    .filter(r => r.to > r.from)

  const used = releases.reduce((sum, r) => sum + r.to - r.from, 0)
  const headroom = Math.max(0, limitHours * 3600 - used)

  // 可連續使用：經過釋出時段時餘額不變，經過空檔時消耗餘額
  let left = headroom
  let pos = 0
  for (const r of releases) {
    const gap = Math.max(0, r.from - pos)
    if (gap >= left) break
    left -= gap
    pos = r.to
  }
  const continuous = headroom > 0 ? pos + left : 0
  const resetSec = releases.length ? nowSec + releases[releases.length - 1].to : 0

  return { used, headroom, continuous, resetSec, releases }
}

// 讀條：整條 = 未來 24 小時。亮色長度 = 可連續使用時間；之後才釋出的時段另外上色；
// 上限線畫在「上限時數 / 24」處（可連續使用最長就到這裡）
export function buildUsageBar({ continuous, releases }, nowSec, limitHours) {
  const pct = sec => (Math.min(WINDOW_SEC, sec) / WINDOW_SEC) * 100
  const later = releases
    .map(r => ({ from: Math.max(r.from, continuous), to: r.to }))
    .filter(r => r.to > r.from)
  const blocks = later.map(r => ({ left: pct(r.from), width: pct(r.to - r.from) }))

  // 時間刻度標在之後各釋出時段的起點，太靠近的略過
  const ticks = []
  let lastLeft = -100
  for (const r of later) {
    const left = pct(r.from)
    if (left - lastLeft < 14) continue
    const d = new Date((nowSec + r.from) * 1000)
    const text = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    ticks.push({ left: Math.min(left, 90), text })
    lastLeft = left
  }

  return { usablePct: pct(continuous), limitPct: pct(limitHours * 3600), blocks, ticks }
}
