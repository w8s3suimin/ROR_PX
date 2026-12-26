<template>
  <div class="fixed inset-0 z-[105] flex items-end sm:items-center justify-center bg-black/70" @click.self="$emit('close')">
    <div class="bg-ror-card border border-ror-border rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg h-[92dvh] sm:h-[85vh] flex flex-col shadow-2xl overflow-hidden">
      <!-- 兩頁並排：開啟子頁時整頁往左滑 -->
      <div class="relative flex-1 min-h-0 overflow-hidden">
        <!-- 設定首頁 -->
        <div class="rc-pane" :class="open ? '-translate-x-full' : 'translate-x-0'" :inert="open">
          <header class="rc-head">
            <div class="min-w-0 flex-1">
              <h2 class="text-sm font-bold text-white">參數設定</h2>
              <p class="text-[11px] truncate" :class="rc.pendingCount ? 'text-ror-accent' : 'text-ror-muted'">{{ statusText }}</p>
            </div>
            <button @click="$emit('close')" aria-label="關閉" class="text-ror-muted hover:text-white text-xl leading-none px-2">✕</button>
          </header>

          <div class="overflow-y-auto overscroll-contain flex-1 px-4 py-3">
            <p v-if="rc.meta.v !== 2" class="text-xs text-orange-300 bg-orange-500/10 rounded-lg p-3 mb-3">
              PC 端版本較舊，只能調整部分設定。更新並重新啟動 PC 端後即可使用全部功能。
            </p>

            <div class="grid grid-cols-2 gap-2 mb-3">
              <button v-for="p in CARD_PAGES" :key="p.id" @click="go(p.id)" :disabled="!rc.settings[p.key]"
                class="relative py-3.5 rounded-xl text-sm font-bold text-black bg-ror-accent hover:bg-ror-accent-hover active:scale-[0.98] transition disabled:bg-gray-600 disabled:text-gray-300">
                {{ p.title }} ›
                <span v-if="p.keys.some(rc.isDirty)" class="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-600"></span>
              </button>
            </div>

            <!-- 設定檔 -->
            <div v-if="rc.settings.do_profile" class="bg-black/30 rounded-lg px-3 py-2.5 mb-4">
              <div class="flex items-center gap-2">
                <span class="text-sm text-white shrink-0">職業</span>
                <select :value="rc.profile.cls" @change="changeClass" :disabled="profileBusy" class="rc-input flex-1 min-w-0">
                  <option v-for="c in rc.meta.classes" :key="c" :value="c">{{ c }}</option>
                </select>
                <select :value="rc.profile.name" @change="changeProfile" :disabled="profileBusy" aria-label="設定檔編號" class="rc-input w-14">
                  <option v-for="p in profileNums" :key="p.name" :value="p.name">{{ p.num }}</option>
                </select>
                <button class="rc-add !px-2.5" :disabled="profileBusy" aria-label="新增設定檔" @click="profileOp({ op: 'add' }, '新增設定檔')">＋</button>
                <button class="rc-icon text-red-400" :disabled="profileBusy" aria-label="刪除設定檔" @click="deleteProfile">✕</button>
              </div>
              <p v-if="profileBusy" class="text-[11px] text-ror-accent mt-1">等待 PC 切換…</p>
              <p v-else-if="rc.settings.do_profile.error" class="text-[11px] text-red-400 mt-1 break-words">上次未完成：{{ rc.settings.do_profile.error }}</p>
            </div>

            <!-- 關卡目標：常用，直接放首頁 -->
            <div v-if="rc.settings.autoLoop" class="bg-black/30 rounded-lg pl-3 pr-2 py-2.5 mb-4" :class="LOOP_KEYS.some(rc.isDirty) ? 'ring-1 ring-ror-accent/60' : ''">
              <div class="flex items-center gap-2 mb-2">
                <div class="min-w-0 flex-1">
                  <h3 class="text-sm font-bold text-white">關卡目標</h3>
                  <div v-if="LOOP_KEYS.some(k => rc.settings[k]?.desired_at)" class="text-[11px] text-ror-accent">等待 PC 套用</div>
                  <div v-else class="text-[11px] text-ror-muted">開啟後自動循環</div>
                </div>
                <Toggle v-model="rc.draft.autoLoop" label="自動循環" />
                <button disabled aria-label="關卡目標沒有其他細節設定" class="rc-more">···</button>
              </div>
              <div class="grid grid-cols-[1fr_1.2fr_2fr] gap-1.5 pr-1">
                <label v-for="k in STAGE_KEYS" :key="k" v-show="rc.settings[k]" class="min-w-0">
                  <span class="block text-[11px] text-ror-muted mb-0.5">{{ FIELDS[k].label }}</span>
                  <select v-model="rc.draft[k]" class="rc-input w-full !px-1 !text-xs sm:!text-sm">
                    <option v-for="o in rc.optionsFor(k)" :key="o" :value="o">{{ o }}</option>
                  </select>
                </label>
              </div>
              <p v-for="k in LOOP_KEYS.filter(k => rc.settings[k]?.error && !rc.settings[k]?.desired_at)" :key="k" class="text-[11px] text-red-400 mt-1 break-words">
                {{ FIELDS[k].label }}上次被拒絕：{{ rc.settings[k].error }}
              </p>
              <p v-if="rc.draft.targetLap === '進度速通'" class="text-[11px] text-ror-muted mt-2 leading-relaxed">
                進度速通：在指定章節內自動打最高的開放主線關卡（主線打完才打特殊關），戰力不足自動停止。
              </p>
            </div>

            <div v-for="g in GROUPS" :key="g.title" class="mb-4 last:mb-0">
              <h3 class="rc-title">{{ g.title }}</h3>
              <div class="space-y-2">
                <div v-for="f in g.features" :key="f.id" v-show="rc.settings[f.key]" class="flex items-center gap-2 bg-black/30 rounded-lg pl-3 pr-2 py-2"
                  :class="f.keys.some(rc.isDirty) ? 'ring-1 ring-ror-accent/60' : ''">
                  <div class="min-w-0 flex-1">
                    <div class="text-sm text-white">{{ f.title }}</div>
                    <div v-if="f.keys.some(k => rc.settings[k]?.desired_at)" class="text-[11px] text-ror-accent">等待 PC 套用</div>
                    <div v-else-if="rejected(f)" class="text-[11px] text-red-400 truncate">有項目被拒絕，請看細節</div>
                    <div v-else-if="summary(f)" class="text-[11px] text-ror-muted truncate">{{ summary(f) }}</div>
                  </div>
                  <Toggle v-if="f.toggle" :model-value="isOn(f)" :label="f.title" @update:model-value="setOn(f, $event)" />
                  <button @click="go(f.id)" :disabled="!hasDetail(f)" :aria-label="f.title + (hasDetail(f) ? ' 細節設定' : ' 沒有其他細節設定')"
                    class="rc-more">···</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 子頁 -->
        <div class="rc-pane" :class="open ? 'translate-x-0' : 'translate-x-full'" :inert="!open">
          <header class="rc-head">
            <button @click="open = false" aria-label="返回設定" class="text-ror-accent text-xl font-bold leading-none pr-3 pl-1 py-1">&lt;</button>
            <h2 class="text-sm font-bold text-white flex-1 min-w-0 truncate">{{ page?.title }}</h2>
            <button @click="$emit('close')" aria-label="關閉" class="text-ror-muted hover:text-white text-xl leading-none px-2">✕</button>
          </header>

          <div ref="subBody" class="overflow-y-auto overscroll-contain flex-1 px-4 py-3">
            <SkillPage v-if="page?.id === 'skill'" />
            <PhaseSlider v-else-if="page?.id === 'cards'" />
            <ChestPage v-else-if="page?.id === 'chest'" />
            <div v-else-if="page" :key="page.id" class="space-y-2">
              <FieldRow v-for="k in page.fields" :key="k" :k="k" />
              <p v-if="page.note" class="text-xs text-ror-muted leading-relaxed py-1">{{ page.note }}</p>
              <VaultItemsPage v-if="page.id === 'vault'" />
              <ActionButton v-for="a in page.actions || []" :key="a.action" v-bind="a" />
            </div>
          </div>
        </div>
      </div>

      <footer class="flex items-center gap-2 px-4 py-3 border-t border-ror-border/60 shrink-0">
        <button @click="rc.resetDraft" :disabled="!rc.dirtyKeys.length" class="px-4 py-2 rounded-lg text-sm text-white bg-white/5 border border-ror-border disabled:opacity-40">取消修改</button>
        <button @click="apply" :disabled="rc.saving || !rc.dirtyKeys.length"
          class="flex-1 py-2 rounded-lg text-sm font-bold text-black bg-ror-accent hover:bg-ror-accent-hover disabled:bg-gray-600 disabled:text-gray-300 transition">
          {{ rc.saving ? '送出中…' : rc.dirtyKeys.length ? `套用 (${rc.dirtyKeys.length})` : '套用' }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { inject, computed, ref, nextTick, onMounted, onUnmounted } from 'vue'
import Toggle from './Toggle.vue'
import FieldRow from './FieldRow.vue'
import ActionButton from './ActionButton.vue'
import SkillPage from './SkillPage.vue'
import ChestPage from './ChestPage.vue'
import VaultItemsPage from './VaultItemsPage.vue'
import PhaseSlider from './PhaseSlider.vue'
import { FIELDS } from '../../utils/remoteConfig'

const emit = defineEmits(['close'])
const rc = inject('rc')

const CARD_PAGES = [
  { id: 'skill', title: '技能卡選擇', key: 'skillMustHaveList', keys: ['skillMustHaveList', 'skillLearnNewList', 'skillLearnThenBanish', 'skillBanishOnly', 'skillPriorityTiers', 'skillAllowRerollAll'] },
  { id: 'chest', title: '寶箱卡選擇', key: 'chestCategoryItems', keys: ['chestDeityReplaceMode', 'chestCategoryItems', 'chestRerollTypes', 'chestAllowRerollAll'] }
]
const STAGE_KEYS = ['targetChapter', 'targetLap', 'targetStage']
const LOOP_KEYS = ['autoLoop', ...STAGE_KEYS]
const testPush = { action: 'do_test_discord', label: '測試推播' }

// toggle：布林設定的鍵；off / on：用數值表示開關的功能（關閉值、重新開啟時的預設值）
const feature = (id, title, f) => {
  const toggleKey = f.toggle || (f.off !== undefined ? f.key : null)
  const fields = f.fields || []
  return { id, title, ...f, toggle: toggleKey, fields, key: f.key || f.toggle || fields[0], keys: [...new Set([toggleKey, ...fields, ...(f.extraKeys || [])].filter(Boolean))] }
}
const GROUPS = [
  { title: '戰鬥', features: [
    feature('cards', '階段開卡設定', { fields: ['phase1Sec', 'phase1Interval', 'phase2Sec', 'phase2Interval', 'phase3Sec', 'phase3Interval', 'autoPickAfterPhase3'] }),
    feature('patrol', '前期巡邏', { toggle: 'earlyPatrol', fields: ['earlyPatrolDuration', 'safeMonsterDist', 'earlyPatrolMaxDist'] }),
    feature('speed', '2 倍速', { key: 'speed2xAtSec', off: -1, on: 60, fields: ['speed2xAtSec'] }),
    feature('safezone', '尋找安全區', { toggle: 'safeZone', fields: ['safeZoneRatio', 'safeZoneRadius', 'safeZoneMaxDist'], note: '巡邏結束後走到障礙物多、怪物生不出來的位置。' }),
    feature('magnet', '自動拾取', { toggle: 'autoMagnet', fields: ['magnetInterval', 'magnetMaxDist', 'nearbyMagnetMinDrops'] })
  ] },
  { title: '節奏', features: [
    feature('fatigue', '疲勞模擬', { toggle: 'fatigueEnabled', fields: ['humanSpeedScale', 'walkInputMode'] }),
    feature('usage', '24 小時使用上限', { key: 'usageLimitHours', off: 0, on: 14, fields: ['usageLimitHours'] }),
    feature('gift', '抽換禮物自動抽', { toggle: 'giftDrawEnabled' })
  ] },
  { title: '通知', features: [
    feature('dcEnter', '進入關卡通知', { toggle: 'discordNotifyEnter', fields: ['discordWebhookUrl', 'threadIdActivity'], actions: [testPush], note: 'Webhook 與討論串只能寫入，網頁看不到目前內容。修改後先按套用再測試。' }),
    feature('dcSettle', '結算與掉落通知', { toggle: 'discordNotifySettlement', fields: ['discordWebhookUrl', 'threadIdLoot'], actions: [testPush] }),
    feature('alert', '停滯警報', { toggle: 'alertGamePaused', fields: ['alertPauseSeconds', 'alertConsecutiveDeaths', 'threadIdAlert'], actions: [testPush] })
  ] },
  { title: '貴重裝備', features: [
    feature('vault', '貴重裝備存倉庫', { toggle: 'vaultEnabled', fields: ['vaultOnToast', 'vaultOnIcon', 'vaultOnAlways', 'vaultQualities', 'vaultTags'], extraKeys: ['vaultItems'],
      note: '觸發時機可複選：轉化通知＝用下面的品質＋標籤存特殊標籤裝備；結算圖示＝掉落物品圖示和指定裝備清單相符時，只存清單搜尋到的裝備；每次回大廳都去存＝兩者都跑。需開啟自動循環。測試要先暫停、角色在大廳；測試使用 PC 上已套用的規則。',
      actions: [{ action: 'do_test_vault', label: '測試一輪（存倉庫→販賣→回原位）', confirmText: '測試可能會販賣裝備，確定要開始嗎？' }, { action: 'do_test_stop', label: '停止測試' }] }),
    feature('sell', '清包包（販賣）', { toggle: 'sellEnabled', fields: ['sellQualities'], note: '存完倉庫後把能賣的裝備賣掉。穿著、上鎖、已精煉或升星的裝備不會被賣。' })
  ] },
  { title: '系統', features: [
    feature('system', '瀏覽器與系統', { key: 'do_stop', fields: ['cdpPort'], note: '遠端連線本身的設定只能在 PC 上修改。',
      actions: [
        { action: 'do_reconnect', label: '重新連接瀏覽器' },
        { action: 'do_launch_chrome', label: '開啟瀏覽器' },
        { action: 'do_stop', label: '緊急停止', danger: true },
        { action: 'do_clear_log', label: '清除日誌' },
        { action: 'do_reset_defaults', label: '恢復預設值', danger: true, confirmText: '所有設定恢復預設值（保留連線與推播設定），確定嗎？' }
      ] })
  ] }
]

// ---------- 換頁 ----------
const open = ref(false)
const page = ref(null)   // 返回時保留內容，滑出動畫才不會變空白
const subBody = ref(null)
const go = (id) => {
  page.value = CARD_PAGES.find(p => p.id === id) || GROUPS.flatMap(g => g.features).find(f => f.id === id)
  open.value = true
  nextTick(() => { if (subBody.value) subBody.value.scrollTop = 0 })
}

// ---------- 開關與摘要 ----------
const isOn = f => f.off !== undefined ? Number(rc.draft[f.key]) !== f.off : !!rc.draft[f.toggle]
const lastValue = {}
const setOn = (f, on) => {
  if (f.off === undefined) { rc.draft[f.toggle] = on; return }
  if (!on) {
    lastValue[f.key] = rc.draft[f.key]
    rc.draft[f.key] = f.off
    return
  }
  const prev = lastValue[f.key] ?? Number(rc.valueOf(f.key))
  rc.draft[f.key] = prev !== f.off && Number.isFinite(prev) ? prev : f.on
}
const hasDetail = f => f.fields.some(k => rc.settings[k]) || (f.actions || []).some(a => rc.settings[a.action])
const rejected = f => f.keys.some(k => rc.settings[k]?.error && !rc.settings[k]?.desired_at)
const summary = (f) => {
  const d = rc.draft
  switch (f.id) {
    case 'cards': return d.phase1Sec === undefined ? '' : `${d.phase1Interval}／${d.phase2Interval}／${d.phase3Interval} 秒開卡・自動選${d.autoPickAfterPhase3 ? '開啟' : '關閉'}`
    case 'patrol': return d.earlyPatrolDuration === undefined ? '' : `${d.earlyPatrolDuration} 秒`
    case 'speed': return isOn(f) ? `第 ${d.speed2xAtSec} 秒開啟` : '不開'
    case 'magnet': return d.magnetInterval === undefined ? '' : `每 ${d.magnetInterval} 秒`
    case 'fatigue': return d.humanSpeedScale === undefined ? '' : `速度 ×${d.humanSpeedScale}`
    case 'usage': return isOn(f) ? `${d.usageLimitHours} 小時` : '不限'
    case 'vault': return [d.vaultOnToast && '轉化通知', d.vaultOnIcon && '結算圖示', d.vaultOnAlways && '每次'].filter(Boolean).join('＋')
    default: return ''
  }
}

// ---------- 設定檔 ----------
const profileBusy = computed(() => !!rc.settings.do_profile?.desired_at)
const profileNums = computed(() => rc.profile.list
  .map(name => { const m = name.match(/^(.*)-(\d+)$/); return { name, cls: m ? m[1] : name, num: m ? Number(m[2]) : 1 } })
  .filter(p => p.cls === rc.profile.cls)
  .sort((a, b) => a.num - b.num))
const profileOp = (value, label) => {
  // 切換後畫面會換成另一組設定，未套用的修改會被丟掉
  if (rc.dirtyKeys.length && !confirm(`有 ${rc.dirtyKeys.length} 項修改尚未套用，繼續會放棄。確定嗎？`)) return false
  rc.resetDraft()
  rc.sendAction('do_profile', value, label)
  return true
}
const changeClass = (e) => {
  const name = e.target.value
  e.target.value = rc.profile.cls   // 等 PC 回報後才換
  profileOp({ op: 'class', name }, '切換職業')
}
const changeProfile = (e) => {
  const name = e.target.value
  e.target.value = rc.profile.name
  profileOp({ op: 'switch', name }, '切換設定檔')
}
const deleteProfile = () => {
  if (confirm(`確定要刪除設定檔「${rc.profile.name}」嗎？此動作無法復原。`)) profileOp({ op: 'delete', name: rc.profile.name }, '刪除設定檔')
}

// ---------- 套用 ----------
const statusText = computed(() => rc.pendingCount ? `${rc.pendingCount} 項等待 PC 處理中…`
  : rc.dirtyKeys.length ? `已修改 ${rc.dirtyKeys.length} 項，按套用送出` : '修改後按套用送出')
const apply = async () => {
  const fromRoot = !open.value
  if (await rc.applyDraft() && fromRoot) emit('close')
}

// 開啟期間鎖住背景捲動
let prevOverflow = ''
onMounted(() => { prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden' })
onUnmounted(() => { document.body.style.overflow = prevOverflow })
</script>

<style>
/* 子元件共用的小樣式 */
@reference "../../style.css";
.rc-pane { @apply absolute inset-0 flex flex-col transition-transform duration-300 ease-out; }
.rc-head { @apply flex items-center gap-2 px-4 py-3 border-b border-ror-border/60 shrink-0 min-h-14; }
.rc-title { @apply text-xs font-bold text-ror-muted tracking-wider mb-2; }
.rc-input { @apply bg-[#1a1a1a] border border-ror-border rounded px-2 py-1.5 text-sm text-white focus:outline-none focus:border-ror-accent disabled:opacity-40; }
.rc-item { @apply flex items-center gap-1 bg-black/30 rounded-lg pl-2 pr-1 py-1 text-xs; }
.rc-icon { @apply w-8 h-8 shrink-0 rounded text-ror-muted hover:bg-white/10 disabled:opacity-25; }
.rc-more { @apply w-10 h-8 shrink-0 rounded-lg border border-ror-border bg-white/5 text-white text-sm font-bold hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5 disabled:cursor-not-allowed; }
.rc-add { @apply px-3 rounded bg-green-600 text-white font-bold shrink-0 disabled:opacity-40; }
</style>
