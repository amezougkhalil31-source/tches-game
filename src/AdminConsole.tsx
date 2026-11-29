import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BANNER_GRADIENTS,
  BOARD_THEMES,
  CAPTURE_FX_ITEMS,
  DEFAULT_LIVE_CONFIG,
  MOVE_HIGHLIGHT_ITEMS,
  MOVE_TRAIL_ITEMS,
  MYSTERY_CRATES,
  PEDESTAL_ITEMS,
  PRESTIGE_TITLES,
  PROFILE_FRAMES,
  REACTION_PACK_ITEMS,
  ROYAL_AURA_ITEMS,
  SHOWCASE_CARD_ITEMS,
  TACTICAL_ABILITY_ITEMS,
  type CosmeticCategory,
  type CosmeticItem,
  type GiftBatch,
  type GiftItemSpec,
  type LiveGameConfig,
  type PurchaseLogEntry,
  type AdminBroadcastAlert
} from './onlineService';
import {
  buildApiUrl,
  getExternalApiBase,
  hasLiveCrossDeviceBackend
} from './backendConfig';

interface AdminPlayerRecord {
  playerId: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  arcaneShards: number;
  level?: number;
  rankPoints?: number;
  isOnline?: boolean;
  isTopOne?: boolean;
  adminRoyalBadge?: string;
  equippedTitle: string;
  unlockedTitles: string[];
  equippedFrame: string;
  unlockedFrames: string[];
  equippedBanner: string;
  unlockedBanners: string[];
  equippedBoardTheme: string;
  unlockedBoardThemes: string[];
  unlockedCaptureFx?: string[];
  unlockedRoyalAuras?: string[];
  unlockedPedestals?: string[];
  unlockedMoveHighlights?: string[];
  unlockedReactionPacks?: string[];
  unlockedShowcaseCards?: string[];
  unlockedMoveTrails?: string[];
  equippedTacticalAbility?: string;
  unlockedTacticalAbilities?: string[];
  isAdminAccount?: boolean;
  isBanned?: boolean;
  bannedReason?: string;
  bannedAt?: number | null;
  createdAt: number;
  lastSeen: number;
}

interface AdminStatusResponse {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
  adminUsername?: string;
}

type GiftTab =
  | 'boards'
  | 'banners'
  | 'titles'
  | 'frames'
  | 'captureFx'
  | 'royalAura'
  | 'pedestal'
  | 'moveHighlight'
  | 'moveTrail'
  | 'tacticalAbility'
  | 'reactionPack'
  | 'showcaseCard';

const CATEGORY_MAP: Record<GiftTab, CosmeticCategory> = {
  boards: 'boardTheme',
  banners: 'banner',
  titles: 'title',
  frames: 'frame',
  captureFx: 'captureFx',
  royalAura: 'royalAura',
  pedestal: 'pedestal',
  moveHighlight: 'moveHighlight',
  moveTrail: 'moveTrail',
  tacticalAbility: 'tacticalAbility',
  reactionPack: 'reactionPack',
  showcaseCard: 'showcaseCard'
};

export default function AdminConsole() {
  // Security: Admin Bearer token stays strictly in JS memory, never in localStorage/sessionStorage
  const [token, setToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [envManaged, setEnvManaged] = useState(false);

  // Auth / First-Run Claim inputs
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPwd, setAuthShowPwd] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Directory, Live Purchase Log, Live Config & Gift State
  const [adminTab, setAdminTab] = useState<'players' | 'purchases' | 'config'>('players');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPlayerId, setAdminPlayerId] = useState('WIZ-ADMIN');
  const [players, setPlayers] = useState<AdminPlayerRecord[]>([]);
  const [giftBatches, setGiftBatches] = useState<GiftBatch[]>([]);
  const [purchaseLogs, setPurchaseLogs] = useState<PurchaseLogEntry[]>([]);
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [liveConfig, setLiveConfig] = useState<LiveGameConfig>({
    ...DEFAULT_LIVE_CONFIG,
    disabledAbilities: [...(DEFAULT_LIVE_CONFIG.disabledAbilities || [])],
    liveEvent: DEFAULT_LIVE_CONFIG.liveEvent ? { ...DEFAULT_LIVE_CONFIG.liveEvent } : { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: 0 },
    itemPriceOverrides: {}
  });
  const [configDraft, setConfigDraft] = useState<LiveGameConfig>({
    ...DEFAULT_LIVE_CONFIG,
    disabledAbilities: [...(DEFAULT_LIVE_CONFIG.disabledAbilities || [])],
    liveEvent: DEFAULT_LIVE_CONFIG.liveEvent ? { ...DEFAULT_LIVE_CONFIG.liveEvent } : { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: 0 },
    itemPriceOverrides: {}
  });
  const [configSaving, setConfigSaving] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // (+) Gift Dispatch Modal State
  const [giftTarget, setGiftTarget] = useState<AdminPlayerRecord | null>(null);
  const [giftTab, setGiftTab] = useState<GiftTab>('boards');
  const [shardsInput, setShardsInput] = useState<string>('1000');
  const [selectedItems, setSelectedItems] = useState<GiftItemSpec[]>([]);
  const [grantAdminBadge, setGrantAdminBadge] = useState<'' | 'royal_cup' | 'imperial_seal'>('');
  const [adminNote, setAdminNote] = useState('');
  const [giftSubmitting, setGiftSubmitting] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);

  // Live Global Broadcast State
  const [broadcastInput, setBroadcastInput] = useState('');
  const [broadcastAlert, setBroadcastAlert] = useState<AdminBroadcastAlert | null>(null);
  const [broadcastBusy, setBroadcastBusy] = useState(false);

  // Ban / Unban Modal State
  const [banTarget, setBanTarget] = useState<AdminPlayerRecord | null>(null);
  const [banReasonInput, setBanReasonInput] = useState('');
  const [banBusy, setBanBusy] = useState(false);

  // Manage Player Modal State (Vault Shards, Level, Rank, Crest, Reset Stats)
  const [manageTarget, setManageTarget] = useState<AdminPlayerRecord | null>(null);
  const [manageShardsInput, setManageShardsInput] = useState('150');
  const [manageLevelInput, setManageLevelInput] = useState('1');
  const [manageRankInput, setManageRankInput] = useState('0');
  const [manageBadgeInput, setManageBadgeInput] = useState<'' | 'royal_cup' | 'imperial_seal'>('');
  const [manageResetStats, setManageResetStats] = useState(false);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  const fetchStatus = useCallback(async () => {
    if (!hasLiveCrossDeviceBackend()) {
      setStatusLoading(false);
      setAuthError('Live Admin Server not linked (configure VITE_API_BASE_URL for GitHub Pages).');
      return;
    }
    setStatusLoading(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/status'));
      const data = (await res.json()) as AdminStatusResponse;
      setConfigured(Boolean(data.configured));
      setEnvManaged(Boolean(data.envManaged));
    } catch {
      setAuthError('Could not connect to Sanctum Server.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const fetchDirectory = useCallback(async (activeToken: string) => {
    try {
      const res = await fetch(buildApiUrl('/api/admin/players'), {
        headers: { Authorization: `Bearer ${activeToken}` }
      });
      if (res.status === 401) {
        setToken(null);
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        adminUsername?: string;
        adminPlayerId?: string;
        players?: AdminPlayerRecord[];
        giftBatches?: GiftBatch[];
        purchaseLogs?: PurchaseLogEntry[];
        liveConfig?: LiveGameConfig;
        latestBroadcastAlert?: AdminBroadcastAlert | null;
      };
      if (data.ok) {
        setAdminUsername(data.adminUsername || 'Admin');
        setAdminPlayerId(data.adminPlayerId || 'WIZ-ADMIN');
        setPlayers(Array.isArray(data.players) ? data.players : []);
        setGiftBatches(Array.isArray(data.giftBatches) ? data.giftBatches : []);
        if (Array.isArray(data.purchaseLogs)) {
          setPurchaseLogs(data.purchaseLogs);
        }
        if ('latestBroadcastAlert' in data) {
          setBroadcastAlert(data.latestBroadcastAlert || null);
        }
        if (data.liveConfig) {
          const normalizedCfg: LiveGameConfig = {
            ...DEFAULT_LIVE_CONFIG,
            ...data.liveConfig,
            disabledAbilities: Array.isArray(data.liveConfig.disabledAbilities)
              ? [...data.liveConfig.disabledAbilities]
              : [],
            liveEvent: data.liveConfig.liveEvent
              ? { ...data.liveConfig.liveEvent }
              : { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: Date.now() },
            itemPriceOverrides: { ...(data.liveConfig.itemPriceOverrides || {}) }
          };
          setLiveConfig(normalizedCfg);
          setConfigDraft(normalizedCfg);
        }
      }
    } catch {
      // ignore transient network blip
    }
  }, []);

  // Load directory + subscribe to live SSE updates with automatic reconnect
  useEffect(() => {
    if (!token) return;
    void fetchDirectory(token);

    if (typeof EventSource === 'undefined') return;
    let active = true;
    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const refresh = () => {
      void fetchDirectory(token);
    };
    const onPurchaseLogged = (ev: Event) => {
      try {
        const entry = JSON.parse((ev as MessageEvent<string>).data) as PurchaseLogEntry;
        if (entry && entry.id) {
          setPurchaseLogs((prev) => {
            if (prev.some((p) => p.id === entry.id)) return prev;
            return [entry, ...prev].slice(0, 200);
          });
        }
      } catch {
        // ignore
      }
      void fetchDirectory(token);
    };
    const onConfigUpdated = (ev: Event) => {
      try {
        const cfg = JSON.parse((ev as MessageEvent<string>).data) as LiveGameConfig;
        if (cfg) {
          const normalizedCfg: LiveGameConfig = {
            ...DEFAULT_LIVE_CONFIG,
            ...cfg,
            disabledAbilities: Array.isArray(cfg.disabledAbilities) ? [...cfg.disabledAbilities] : [],
            liveEvent: cfg.liveEvent
              ? { ...cfg.liveEvent }
              : { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: Date.now() },
            itemPriceOverrides: { ...(cfg.itemPriceOverrides || {}) }
          };
          setLiveConfig(normalizedCfg);
          setConfigDraft(normalizedCfg);
        }
      } catch {
        // ignore
      }
    };

    const connect = () => {
      if (!active) return;
      const sseBase = getExternalApiBase();
      const source = sseBase ? new EventSource(`${sseBase}/api/events`) : new EventSource('/api/events');
      es = source;
      source.addEventListener('players_updated', refresh);
      source.addEventListener('presence_updated', refresh);
      source.addEventListener('gift_sent', refresh);
      source.addEventListener('gift_acknowledged', refresh);
      source.addEventListener('player_ban_updated', refresh);
      source.addEventListener('purchase_logged', onPurchaseLogged);
      source.addEventListener('live_config_updated', onConfigUpdated);
      source.addEventListener('admin_alert', (ev: Event) => {
        try {
          const payload = JSON.parse((ev as MessageEvent<string>).data) as AdminBroadcastAlert | null;
          setBroadcastAlert(payload && payload.message ? payload : null);
        } catch {
          // ignore
        }
      });
      source.addEventListener('open', refresh);
      source.onerror = () => {
        if (source.readyState === EventSource.CLOSED) {
          source.close();
          if (es === source) es = null;
          if (active && !reconnectTimer) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connect();
            }, 3000);
          }
        }
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (es) {
        es.close();
        es = null;
      }
    };
  }, [token, fetchDirectory]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError(null);
    setAuthSubmitting(true);

    const endpoint = !configured && !envManaged ? '/api/admin/claim' : '/api/admin/login';
    try {
      const res = await fetch(buildApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword
        })
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        adminUsername?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setConfigured(true);
      setAdminUsername(data.adminUsername || authUsername.trim());
      setToken(data.token);
      setAuthPassword('');
      showNotice(`👑 Welcome to Sanctum Command, ${data.adminUsername || authUsername.trim()}`);
    } catch {
      setAuthError('Network error connecting to Sanctum Admin API.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Filtered list keeping Admin pinned #1 at the top when matching or when search empty
  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? players
      : players.filter(
          (p) =>
            p.username.toLowerCase().includes(q) || p.playerId.toLowerCase().includes(q)
        );
    return [...list].sort((a, b) => {
      const aAdmin = Boolean(a.isAdminAccount || a.playerId === adminPlayerId);
      const bAdmin = Boolean(b.isAdminAccount || b.playerId === adminPlayerId);
      if (aAdmin && !bAdmin) return -1;
      if (!aAdmin && bAdmin) return 1;
      return (b.lastSeen || b.createdAt) - (a.lastSeen || a.createdAt);
    });
  }, [players, searchQuery, adminPlayerId]);

  // Map recent replies & pending gift count per player
  const playerGiftStats = useMemo(() => {
    const map = new Map<
      string,
      {
        pendingCount: number;
        latestReply: GiftBatch | null;
      }
    >();
    for (const batch of giftBatches) {
      const cur = map.get(batch.targetPlayerId) || { pendingCount: 0, latestReply: null };
      if (!batch.acknowledged) cur.pendingCount += 1;
      if (batch.acknowledged && (batch.liked || batch.playerReply) && !cur.latestReply) {
        cur.latestReply = batch;
      }
      map.set(batch.targetPlayerId, cur);
    }
    return map;
  }, [giftBatches]);

  const filteredPurchases = useMemo(() => {
    const q = purchaseSearch.trim().toLowerCase();
    if (!q) return purchaseLogs;
    return purchaseLogs.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        p.playerId.toLowerCase().includes(q) ||
        p.itemName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [purchaseLogs, purchaseSearch]);

  const catalogPriceEntries = useMemo(() => {
    const groups: Array<{
      groupName: string;
      items: Array<{ key: string; name: string; defaultCost: number }>;
    }> = [
      {
        groupName: 'Boards',
        items: BOARD_THEMES.filter((i) => i.cost > 0).map((i) => ({
          key: `boardTheme:${i.id}`,
          name: i.name,
          defaultCost: i.cost
        }))
      },
      {
        groupName: 'Banners',
        items: BANNER_GRADIENTS.filter((i) => i.cost > 0).map((i) => ({
          key: `banner:${i.id}`,
          name: i.name,
          defaultCost: i.cost
        }))
      },
      {
        groupName: 'Titles & Frames',
        items: [
          ...PRESTIGE_TITLES.filter((i) => i.cost > 0).map((i) => ({
            key: `title:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...PROFILE_FRAMES.filter((i) => i.cost > 0).map((i) => ({
            key: `frame:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          }))
        ]
      },
      {
        groupName: '3D Effects & Packs',
        items: [
          ...CAPTURE_FX_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `captureFx:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...ROYAL_AURA_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `royalAura:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...PEDESTAL_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `pedestal:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...MOVE_HIGHLIGHT_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `moveHighlight:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...MOVE_TRAIL_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `moveTrail:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...REACTION_PACK_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `reactionPack:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          })),
          ...SHOWCASE_CARD_ITEMS.filter((i) => i.cost > 0).map((i) => ({
            key: `showcaseCard:${i.id}`,
            name: i.name,
            defaultCost: i.cost
          }))
        ]
      },
      {
        groupName: 'Tactical Abilities (⚡)',
        items: TACTICAL_ABILITY_ITEMS.filter((i) => i.cost > 0).map((i) => ({
          key: `tacticalAbility:${i.id}`,
          name: `${i.icon || '⚡'} ${i.name}`,
          defaultCost: i.cost
        }))
      },
      {
        groupName: 'Crates, Boosts & Services',
        items: [
          ...MYSTERY_CRATES.map((c) => ({
            key: `crate:${c.tier}`,
            name: c.name,
            defaultCost: c.cost
          })),
          { key: 'consumable:rank_shield', name: 'Rank Shield', defaultCost: 300 },
          { key: 'consumable:double_booster', name: '2x Reward Booster (2h)', defaultCost: 450 },
          { key: 'service:rename_ticket', name: 'Rename Ticket', defaultCost: 500 }
        ]
      }
    ];
    return groups;
  }, []);

  const handleOverrideInput = (catalogKey: string, val: string) => {
    setConfigDraft((prev) => {
      const next = { ...prev.itemPriceOverrides };
      if (val.trim() === '') {
        delete next[catalogKey];
      } else {
        const parsed = Math.max(0, Math.min(1000000, Math.floor(Number(val) || 0)));
        next[catalogKey] = parsed;
      }
      return { ...prev, itemPriceOverrides: next };
    });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || configSaving) return;
    setConfigSaving(true);
    try {
      const overridePayload: Record<string, number | null> = {};
      for (const grp of catalogPriceEntries) {
        for (const entry of grp.items) {
          if (typeof configDraft.itemPriceOverrides[entry.key] === 'number') {
            overridePayload[entry.key] = configDraft.itemPriceOverrides[entry.key];
          } else if (typeof liveConfig.itemPriceOverrides[entry.key] === 'number') {
            overridePayload[entry.key] = null;
          }
        }
      }
      const res = await fetch(buildApiUrl('/api/admin/config'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          onlineEntryFee: configDraft.onlineEntryFee,
          onlineWinPot: configDraft.onlineWinPot,
          aiWinShards: configDraft.aiWinShards,
          rewardedAdShards: configDraft.rewardedAdShards,
          captureEnergyPerKill: configDraft.captureEnergyPerKill ?? 34,
          kingClashEnabled: configDraft.kingClashEnabled !== false,
          disabledAbilities: configDraft.disabledAbilities || [],
          liveEvent: configDraft.liveEvent || { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: Date.now() },
          itemPriceOverrides: overridePayload
        })
      });
      const data = (await res.json()) as {
        ok?: boolean;
        liveConfig?: LiveGameConfig;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showNotice(data.error || 'Failed to apply live config.');
        return;
      }
      if (data.liveConfig) {
        const normalizedCfg: LiveGameConfig = {
          ...DEFAULT_LIVE_CONFIG,
          ...data.liveConfig,
          disabledAbilities: Array.isArray(data.liveConfig.disabledAbilities)
            ? [...data.liveConfig.disabledAbilities]
            : [],
          liveEvent: data.liveConfig.liveEvent
            ? { ...data.liveConfig.liveEvent }
            : { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: Date.now() },
          itemPriceOverrides: { ...(data.liveConfig.itemPriceOverrides || {}) }
        };
        setLiveConfig(normalizedCfg);
        setConfigDraft(normalizedCfg);
      }
      showNotice('⚡ Live prices, abilities & event settings applied to all players!');
    } catch {
      showNotice('Network error saving live config.');
    } finally {
      setConfigSaving(false);
    }
  };

  const handlePublishUpdate = async () => {
    if (!token || publishBusy) return;
    setPublishBusy(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/publish-update'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ note: 'Sanctum Live Update' })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; buildId?: string };
      if (!res.ok || !data.ok) {
        showNotice(data.error || 'Could not publish instant update.');
        return;
      }
      showNotice('🚀 Instant Update pushed to all active players!');
    } catch {
      showNotice('Network error publishing instant update.');
    } finally {
      setPublishBusy(false);
    }
  };

  const toggleAbilityDisabled = (abilityId: string) => {
    setConfigDraft((prev) => {
      const cur = Array.isArray(prev.disabledAbilities) ? prev.disabledAbilities : [];
      const next = cur.includes(abilityId)
        ? cur.filter((id) => id !== abilityId)
        : [...cur, abilityId];
      return { ...prev, disabledAbilities: next };
    });
  };

  const openGiftModal = (player: AdminPlayerRecord) => {
    setGiftTarget(player);
    setGiftTab('boards');
    setShardsInput('1000');
    setSelectedItems([]);
    setGrantAdminBadge('');
    setAdminNote('');
    setGiftError(null);
  };

  const toggleItemSelection = (category: GiftItemSpec['category'], itemId: string) => {
    setSelectedItems((prev) => {
      const exists = prev.some((i) => i.category === category && i.itemId === itemId);
      if (exists) {
        return prev.filter((i) => !(i.category === category && i.itemId === itemId));
      }
      return [...prev, { category, itemId }];
    });
  };

  const isPlayerOwned = (player: AdminPlayerRecord, cat: GiftItemSpec['category'], id: string) => {
    if (cat === 'boardTheme') return Boolean(player.unlockedBoardThemes?.includes(id));
    if (cat === 'banner') return Boolean(player.unlockedBanners?.includes(id));
    if (cat === 'title') return Boolean(player.unlockedTitles?.includes(id));
    if (cat === 'frame') return Boolean(player.unlockedFrames?.includes(id));
    if (cat === 'captureFx') return Boolean(player.unlockedCaptureFx?.includes(id));
    if (cat === 'royalAura') return Boolean(player.unlockedRoyalAuras?.includes(id));
    if (cat === 'pedestal') return Boolean(player.unlockedPedestals?.includes(id));
    if (cat === 'moveHighlight') return Boolean(player.unlockedMoveHighlights?.includes(id));
    if (cat === 'moveTrail') return Boolean(player.unlockedMoveTrails?.includes(id));
    if (cat === 'reactionPack') return Boolean(player.unlockedReactionPacks?.includes(id));
    if (cat === 'showcaseCard') return Boolean(player.unlockedShowcaseCards?.includes(id));
    if (cat === 'tacticalAbility') return Boolean(player.unlockedTacticalAbilities?.includes(id));
    return false;
  };

  const handleDispatchGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !giftTarget || giftSubmitting) return;
    setGiftError(null);

    const parsedShards = Math.max(0, Math.floor(Number(shardsInput) || 0));
    if (parsedShards === 0 && selectedItems.length === 0 && !grantAdminBadge) {
      setGiftError('Enter Shards (> 0), pick cosmetic items, or grant an Exclusive Royal Crest.');
      return;
    }

    setGiftSubmitting(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/gift'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          targetPlayerId: giftTarget.playerId,
          shardsDelta: parsedShards,
          items: selectedItems,
          grantAdminBadge,
          adminNote: adminNote.trim().slice(0, 180)
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setGiftError(data.error || 'Could not dispatch gift.');
        return;
      }
      const targetName = giftTarget.username;
      setGiftTarget(null);
      await fetchDirectory(token);
      showNotice(`🎁 Gift delivered to ${targetName}!`);
    } catch {
      setGiftError('Network error while dispatching gift.');
    } finally {
      setGiftSubmitting(false);
    }
  };

  const handleBroadcastAlert = async (clearOnly = false) => {
    if (!token || broadcastBusy) return;
    const msg = broadcastInput.trim();
    if (!clearOnly && !msg) {
      showNotice('Enter a live broadcast message first.');
      return;
    }
    setBroadcastBusy(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/broadcast'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(clearOnly ? { clear: true } : { message: msg })
      });
      const data = (await res.json()) as {
        ok?: boolean;
        alert?: AdminBroadcastAlert | null;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showNotice(data.error || 'Could not update broadcast.');
        return;
      }
      setBroadcastAlert(data.alert || null);
      if (clearOnly) {
        setBroadcastInput('');
        showNotice('📣 Live announcement cleared.');
      } else {
        setBroadcastInput('');
        showNotice('📣 Live announcement sent to all players!');
      }
    } catch {
      showNotice('Network error updating live broadcast.');
    } finally {
      setBroadcastBusy(false);
    }
  };

  const openBanModal = (player: AdminPlayerRecord) => {
    setBanTarget(player);
    setBanReasonInput(player.bannedReason || '');
  };

  const handleConfirmBanToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !banTarget || banBusy) return;
    const nextBanned = !banTarget.isBanned;
    setBanBusy(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/ban'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          targetPlayerId: banTarget.playerId,
          banned: nextBanned,
          reason: nextBanned ? banReasonInput.trim().slice(0, 200) : ''
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        showNotice(data.error || 'Could not update ban status.');
        return;
      }
      const targetName = banTarget.username;
      setBanTarget(null);
      await fetchDirectory(token);
      showNotice(nextBanned ? `🚫 ${targetName} has been banned.` : `✓ ${targetName} has been unbanned.`);
    } catch {
      showNotice('Network error updating ban status.');
    } finally {
      setBanBusy(false);
    }
  };

  const openManageModal = (player: AdminPlayerRecord) => {
    setManageTarget(player);
    setManageShardsInput(String(player.arcaneShards ?? 150));
    setManageLevelInput(String(player.level || 1));
    setManageRankInput(String(player.rankPoints || 0));
    setManageBadgeInput(
      player.adminRoyalBadge === 'royal_cup' || player.adminRoyalBadge === 'imperial_seal'
        ? player.adminRoyalBadge
        : ''
    );
    setManageResetStats(false);
    setManageError(null);
  };

  const handleSubmitManage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !manageTarget || manageBusy) return;
    setManageError(null);
    setManageBusy(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/player-manage'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          targetPlayerId: manageTarget.playerId,
          setShards: Math.max(0, Math.floor(Number(manageShardsInput) || 0)),
          level: Math.max(1, Math.min(200, Math.floor(Number(manageLevelInput) || 1))),
          rankPoints: Math.max(0, Math.floor(Number(manageRankInput) || 0)),
          adminRoyalBadge: manageBadgeInput,
          resetStats: manageResetStats
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setManageError(data.error || 'Could not update player profile.');
        return;
      }
      const targetName = manageTarget.username;
      setManageTarget(null);
      await fetchDirectory(token);
      showNotice(`⚙️ Updated live account state for ${targetName}.`);
    } catch {
      setManageError('Network error saving player management changes.');
    } finally {
      setManageBusy(false);
    }
  };

  const activeCatalog: CosmeticItem[] = (() => {
    switch (giftTab) {
      case 'boards':
        return BOARD_THEMES;
      case 'banners':
        return BANNER_GRADIENTS;
      case 'titles':
        return PRESTIGE_TITLES;
      case 'frames':
        return PROFILE_FRAMES;
      case 'captureFx':
        return CAPTURE_FX_ITEMS;
      case 'royalAura':
        return ROYAL_AURA_ITEMS;
      case 'pedestal':
        return PEDESTAL_ITEMS;
      case 'moveHighlight':
        return MOVE_HIGHLIGHT_ITEMS;
      case 'moveTrail':
        return MOVE_TRAIL_ITEMS;
      case 'reactionPack':
        return REACTION_PACK_ITEMS;
      case 'showcaseCard':
        return SHOWCASE_CARD_ITEMS;
      case 'tacticalAbility':
        return TACTICAL_ABILITY_ITEMS;
    }
  })();

  const activeCategory = CATEGORY_MAP[giftTab];

  // Unauthenticated Screen (Admin Login or First-Run Setup)
  if (!token) {
    return (
      <div className="admin-console-shell">
        <div className="sanctum-modal-card admin-login-card">
          <div className="sanctum-modal-header">
            <div className="sanctum-modal-ornament">✦ &nbsp; SANCTUM COMMAND &nbsp; ✦</div>
            <div className="sanctum-modal-emblem">🛡️</div>
            <h1 className="sanctum-modal-title">
              {statusLoading
                ? 'Verifying Citadel...'
                : !configured && !envManaged
                ? 'Initialize Admin Access'
                : 'Admin Sign In'}
            </h1>
            <p className="sanctum-modal-sub">
              {!configured && !envManaged
                ? 'Set your private Admin Username & Password to secure the console.'
                : 'Restricted Sanctum Console. Authorized Administrators only.'}
            </p>
          </div>

          {authError && <div className="auth-error-banner">{authError}</div>}

          {!statusLoading && (
            <form onSubmit={handleAuthSubmit}>
              <div className="auth-input-group">
                <label className="auth-label" htmlFor="admin-input-username">
                  Admin Username
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="admin-input-username"
                    type="text"
                    className="auth-input"
                    placeholder="Admin Username"
                    value={authUsername}
                    onChange={(e) => setAuthUsername(e.target.value)}
                    required
                    minLength={3}
                    maxLength={32}
                    autoFocus
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label className="auth-label" htmlFor="admin-input-password">
                  Admin Password
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="admin-input-password"
                    type={authShowPwd ? 'text' : 'password'}
                    className="auth-input"
                    placeholder="••••••••"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    required
                    minLength={4}
                  />
                  <button
                    type="button"
                    className="auth-toggle-pwd"
                    onClick={() => setAuthShowPwd((prev) => !prev)}
                  >
                    {authShowPwd ? '👁️' : '👁️‍🗨️'}
                  </button>
                </div>
              </div>

              <button type="submit" className="auth-submit-btn" disabled={authSubmitting}>
                {authSubmitting
                  ? '✦ Authenticating...'
                  : !configured && !envManaged
                  ? 'Claim Admin Console'
                  : 'Enter Admin Console'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-console-shell">
      {toast && (
        <div className="challenge-alert-modal toast-notification" style={{ top: 20 }}>
          <div style={{ fontSize: '0.86rem', color: '#f5d76e', fontWeight: 700 }}>{toast}</div>
        </div>
      )}

      <div className="admin-workspace">
        <header className="admin-header">
          <div className="admin-header-brand">
            <span className="admin-crown-badge">👑 ADMIN CONSOLE</span>
            <div>
              <h1 className="admin-header-title">Sanctum Player &amp; Gift Command</h1>
              <div className="admin-header-sub tabular-nums">
                Signed in as <strong>{adminUsername}</strong> &nbsp;·&nbsp;{' '}
                {players.length} Registered Accounts Live
              </div>
            </div>
          </div>

          <div className="admin-header-actions">
            <button
              type="button"
              className="hud-btn"
              onClick={() => void fetchDirectory(token)}
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              className="hud-btn"
              style={{ borderColor: 'rgba(230, 57, 70, 0.5)', color: '#fca5a5' }}
              onClick={() => setToken(null)}
            >
              Sign Out
            </button>
          </div>
        </header>

        <div className="admin-nav-tabs" role="tablist" aria-label="Admin Console Sections">
          <button
            type="button"
            id="admin-tab-players"
            role="tab"
            aria-selected={adminTab === 'players'}
            className={`admin-nav-tab ${adminTab === 'players' ? 'active' : ''}`}
            onClick={() => setAdminTab('players')}
          >
            👥 Players &amp; Gifts ({players.length})
          </button>
          <button
            type="button"
            id="admin-tab-purchases"
            role="tab"
            aria-selected={adminTab === 'purchases'}
            className={`admin-nav-tab ${adminTab === 'purchases' ? 'active' : ''}`}
            onClick={() => setAdminTab('purchases')}
          >
            🧾 Live Purchase Log ({purchaseLogs.length})
          </button>
          <button
            type="button"
            id="admin-tab-config"
            role="tab"
            aria-selected={adminTab === 'config'}
            className={`admin-nav-tab ${adminTab === 'config' ? 'active' : ''}`}
            onClick={() => setAdminTab('config')}
          >
            ⚙️ Live Config Control
          </button>
        </div>

        {adminTab === 'players' && (
          <>
            <div className="admin-broadcast-card" id="admin-broadcast-card">
              <div className="admin-broadcast-row">
                <input
                  id="admin-broadcast-input"
                  type="text"
                  className="online-search-input"
                  placeholder="Broadcast live announcement banner to all active players..."
                  value={broadcastInput}
                  onChange={(e) => setBroadcastInput(e.target.value)}
                  maxLength={220}
                />
                <button
                  type="button"
                  id="btn-send-broadcast"
                  className="hud-btn"
                  style={{ borderColor: 'rgba(245, 215, 110, 0.7)', color: '#fde047' }}
                  disabled={broadcastBusy}
                  onClick={() => void handleBroadcastAlert(false)}
                >
                  📣 Broadcast Live
                </button>
                {broadcastAlert && (
                  <button
                    type="button"
                    id="btn-clear-broadcast"
                    className="hud-btn"
                    disabled={broadcastBusy}
                    onClick={() => void handleBroadcastAlert(true)}
                  >
                    Clear Alert
                  </button>
                )}
              </div>
              {broadcastAlert && (
                <div style={{ fontSize: '0.75rem', color: '#fde68a' }}>
                  Active Live Alert: “{broadcastAlert.message}”
                </div>
              )}
            </div>

            <div className="admin-search-bar">
              <input
                id="admin-player-search"
                type="text"
                className="online-search-input"
                placeholder="Instant search by Username or Player ID (e.g. WIZ-1234)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button type="button" className="hud-btn" onClick={() => setSearchQuery('')}>
                  Clear
                </button>
              )}
            </div>

            <div className="admin-players-list">
              {filteredPlayers.length === 0 ? (
                <div className="admin-empty-state">
                  No players found matching your search. Newly registered players appear here automatically.
                </div>
              ) : (
                filteredPlayers.map((player) => {
                  const isPinnedAdmin = Boolean(
                    player.isAdminAccount || player.playerId === adminPlayerId
                  );
                  const stats = playerGiftStats.get(player.playerId);

                  return (
                    <div
                      key={player.playerId}
                      className={`admin-player-card ${isPinnedAdmin ? 'admin-pinned' : ''} ${
                        player.isBanned ? 'is-banned' : ''
                      }`}
                    >
                      <div className="admin-player-main">
                        <div className="admin-player-top-row">
                          <div className="admin-player-identity">
                            <span
                              className={player.isOnline ? 'online-pulse-dot' : 'online-offline-dot'}
                              title={player.isOnline ? 'Online' : 'Offline'}
                            />
                            {isPinnedAdmin && (
                              <span className="admin-pinned-tag">👑 #1 ADMIN ACCOUNT</span>
                            )}
                            {player.isBanned && (
                              <span className="admin-banned-badge">⛔ BANNED</span>
                            )}
                            {player.isTopOne && !isPinnedAdmin && (
                              <span className="top-one-emblem">👑 #1</span>
                            )}
                            <strong className="admin-player-name">{player.username}</strong>
                            {player.adminRoyalBadge === 'royal_cup' && (
                              <span className="admin-royal-crest" title="Admin Royal Trophy">🏆</span>
                            )}
                            {player.adminRoyalBadge === 'imperial_seal' && (
                              <span className="admin-royal-crest" title="Imperial Admin Seal">🎖️</span>
                            )}
                            <span className="admin-player-id">{player.playerId}</span>
                          </div>

                          <div className="admin-player-metrics tabular-nums">
                            <span className="admin-wins-pill">Lv.{player.level || 1}</span>
                            <span className="admin-shards-pill">
                              💎 {(player.arcaneShards ?? 150).toLocaleString()}
                            </span>
                            <span className="admin-wins-pill">
                              {player.wins}W / {player.gamesPlayed}G
                            </span>
                          </div>
                        </div>

                        <div className="admin-player-cosmetics-summary tabular-nums">
                          <span>Boards: {player.unlockedBoardThemes?.length || 1}/5</span>
                          <span>Banners: {player.unlockedBanners?.length || 1}/5</span>
                          <span>Titles: {player.unlockedTitles?.length || 1}/5</span>
                          <span>Frames: {player.unlockedFrames?.length || 1}/5</span>
                          {stats && stats.pendingCount > 0 && (
                            <span className="admin-pending-gift-tag">
                              🎁 {stats.pendingCount} Pending Delivery
                            </span>
                          )}
                        </div>

                        {player.isBanned && (
                          <div className="admin-ban-reason-callout">
                            Ban Reason: {player.bannedReason || 'Violated Sanctum Rules'}
                          </div>
                        )}

                        {stats?.latestReply && (
                          <div className="admin-reply-callout">
                            <span className="admin-reply-badge">
                              {stats.latestReply.liked ? '❤️ Liked Gift' : '💬 Reply'}
                            </span>
                            {stats.latestReply.playerReply && (
                              <span className="admin-reply-text">
                                “{stats.latestReply.playerReply}”
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="admin-player-actions-col">
                        <button
                          type="button"
                          id={`btn-manage-${player.playerId}`}
                          className="admin-manage-btn"
                          onClick={() => openManageModal(player)}
                          title={`Manage Shards, Level, Rank & Stats for ${player.username}`}
                        >
                          ⚙️ Manage
                        </button>
                        {!isPinnedAdmin && (
                          <button
                            type="button"
                            id={`btn-ban-${player.playerId}`}
                            className={`admin-ban-btn ${player.isBanned ? 'unban' : ''}`}
                            onClick={() => openBanModal(player)}
                            title={player.isBanned ? `Unban ${player.username}` : `Ban ${player.username}`}
                          >
                            {player.isBanned ? '✓ Unban' : '🚫 Ban'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-gift-plus-btn"
                          onClick={() => openGiftModal(player)}
                          title={`Send Shards or Cosmetics to ${player.username}`}
                          aria-label={`Gift ${player.username}`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {adminTab === 'purchases' && (
          <div id="admin-purchases-panel" className="admin-purchases-panel">
            <div className="admin-search-bar">
              <input
                id="admin-purchase-search"
                type="text"
                className="online-search-input"
                placeholder="Filter purchases by Player, ID, Item name, or Category..."
                value={purchaseSearch}
                onChange={(e) => setPurchaseSearch(e.target.value)}
              />
              {purchaseSearch && (
                <button type="button" className="hud-btn" onClick={() => setPurchaseSearch('')}>
                  Clear
                </button>
              )}
            </div>

            <div className="admin-purchases-list">
              {filteredPurchases.length === 0 ? (
                <div className="admin-empty-state">
                  No purchases recorded yet. Every item, crate, booster, or rename bought in-game streams here live.
                </div>
              ) : (
                filteredPurchases.map((log) => (
                  <div key={log.id} className="admin-purchase-row">
                    <div className="admin-purchase-main">
                      <div className="admin-purchase-top">
                        <strong>{log.username}</strong>
                        <span className="admin-player-id">{log.playerId}</span>
                        <span className="admin-purchase-cat">{log.category}</span>
                      </div>
                      <div className="admin-purchase-item">
                        Purchased: <strong>{log.itemName}</strong>
                      </div>
                    </div>
                    <div className="admin-purchase-metrics tabular-nums">
                      <span className="admin-purchase-amount">
                        -{log.amountDeducted.toLocaleString()} 💎
                      </span>
                      <span className="admin-purchase-balance">
                        Vault: {log.balanceAfter.toLocaleString()} 💎
                      </span>
                      <span className="admin-purchase-time">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {adminTab === 'config' && (
          <form id="admin-config-panel" className="admin-config-panel" onSubmit={handleSaveConfig}>
            <div className="admin-config-card">
              <div className="admin-config-card-header">
                <div>
                  <h2 className="admin-config-title">Core Game Economy, Tactical Energy &amp; King Clash</h2>
                  <p className="admin-config-sub">
                    Changes propagate instantaneously to all connected players and server validation.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    id="btn-publish-live-update"
                    className="hud-btn"
                    style={{ borderColor: 'rgba(56, 189, 248, 0.7)', color: '#7dd3fc' }}
                    disabled={publishBusy}
                    onClick={() => void handlePublishUpdate()}
                  >
                    {publishBusy ? '✦ Publishing...' : '🚀 Publish Instant Update'}
                  </button>
                  <button
                    type="submit"
                    id="btn-save-live-config"
                    className="auth-submit-btn"
                    style={{ width: 'auto', padding: '10px 18px', marginTop: 0 }}
                    disabled={configSaving}
                  >
                    {configSaving ? '✦ Applying...' : '⚡ Apply Live Changes'}
                  </button>
                </div>
              </div>

              <div className="admin-config-grid">
                <label className="admin-config-field">
                  <span>Online 1v1 Entry Fee (💎)</span>
                  <input
                    id="cfg-online-entry"
                    type="number"
                    min={0}
                    max={100000}
                    className="auth-input"
                    value={configDraft.onlineEntryFee}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        onlineEntryFee: Math.max(0, Math.floor(Number(e.target.value) || 0))
                      }))
                    }
                  />
                </label>

                <label className="admin-config-field">
                  <span>Online 1v1 Winner Pot (💎)</span>
                  <input
                    id="cfg-online-pot"
                    type="number"
                    min={0}
                    max={250000}
                    className="auth-input"
                    value={configDraft.onlineWinPot}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        onlineWinPot: Math.max(0, Math.floor(Number(e.target.value) || 0))
                      }))
                    }
                  />
                </label>

                <label className="admin-config-field">
                  <span>AI Victory Reward (💎)</span>
                  <input
                    id="cfg-ai-reward"
                    type="number"
                    min={0}
                    max={50000}
                    className="auth-input"
                    value={configDraft.aiWinShards}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        aiWinShards: Math.max(0, Math.floor(Number(e.target.value) || 0))
                      }))
                    }
                  />
                </label>

                <label className="admin-config-field">
                  <span>Rewarded Ad Payout (💎)</span>
                  <input
                    id="cfg-ad-reward"
                    type="number"
                    min={0}
                    max={50000}
                    className="auth-input"
                    value={configDraft.rewardedAdShards}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        rewardedAdShards: Math.max(0, Math.floor(Number(e.target.value) || 0))
                      }))
                    }
                  />
                </label>

                <label className="admin-config-field">
                  <span>Capture Energy per Kill (%)</span>
                  <input
                    id="cfg-capture-energy"
                    type="number"
                    min={10}
                    max={100}
                    className="auth-input"
                    value={configDraft.captureEnergyPerKill ?? 34}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        captureEnergyPerKill: Math.max(10, Math.min(100, Math.floor(Number(e.target.value) || 34)))
                      }))
                    }
                  />
                </label>

                <label className="admin-config-field">
                  <span>King Clash Atmosphere</span>
                  <button
                    type="button"
                    id="cfg-king-clash-toggle"
                    className={`hud-btn ${configDraft.kingClashEnabled !== false ? 'active' : ''}`}
                    style={{
                      minHeight: 42,
                      justifyContent: 'center',
                      borderColor: configDraft.kingClashEnabled !== false ? 'rgba(239,68,68,0.65)' : undefined
                    }}
                    onClick={() =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        kingClashEnabled: prev.kingClashEnabled === false
                      }))
                    }
                  >
                    {configDraft.kingClashEnabled !== false ? '👑 Enabled (Dynamic Lighting & Audio)' : 'Disabled'}
                  </button>
                </label>
              </div>
            </div>

            <div className="admin-config-card">
              <div className="admin-config-card-header">
                <div>
                  <h2 className="admin-config-title">Tactical Abilities Enable / Disable</h2>
                  <p className="admin-config-sub">
                    Toggle individual abilities live in Store &amp; matches. Players always start with 0 free abilities.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {TACTICAL_ABILITY_ITEMS.map((ab) => {
                  const isDisabled = Boolean(configDraft.disabledAbilities?.includes(ab.id));
                  return (
                    <button
                      key={ab.id}
                      type="button"
                      id={`cfg-ability-toggle-${ab.id}`}
                      className={`store-subtab-btn ${!isDisabled ? 'active' : ''}`}
                      onClick={() => toggleAbilityDisabled(ab.id)}
                    >
                      {ab.icon} {ab.name} · {isDisabled ? 'Disabled' : 'Active'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="admin-config-card" id="admin-live-event-card">
              <div className="admin-config-card-header">
                <div>
                  <h2 className="admin-config-title">Live Event Banner (Home &amp; Match Sync)</h2>
                  <p className="admin-config-sub">
                    Displayed cleanly at the top of the Home Screen for all players in real time.
                  </p>
                </div>
                <button
                  type="button"
                  id="cfg-live-event-toggle"
                  className={`hud-btn ${configDraft.liveEvent?.active ? 'active' : ''}`}
                  onClick={() =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      liveEvent: {
                        id: prev.liveEvent?.id || 'sanctum_season',
                        title: prev.liveEvent?.title || '',
                        subtitle: prev.liveEvent?.subtitle || '',
                        active: !prev.liveEvent?.active,
                        updatedAt: Date.now()
                      }
                    }))
                  }
                >
                  {configDraft.liveEvent?.active ? '✦ Event Banner Active' : 'Event Banner Inactive'}
                </button>
              </div>
              <div className="admin-config-grid">
                <label className="admin-config-field">
                  <span>Event Title</span>
                  <input
                    id="cfg-live-event-title"
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Crimson King Weekend · 2x Energy"
                    className="auth-input"
                    value={configDraft.liveEvent?.title || ''}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        liveEvent: {
                          id: prev.liveEvent?.id || 'sanctum_season',
                          title: e.target.value,
                          subtitle: prev.liveEvent?.subtitle || '',
                          active: Boolean(prev.liveEvent?.active),
                          updatedAt: Date.now()
                        }
                      }))
                    }
                  />
                </label>
                <label className="admin-config-field">
                  <span>Event Subtitle</span>
                  <input
                    id="cfg-live-event-subtitle"
                    type="text"
                    maxLength={160}
                    placeholder="Optional short details..."
                    className="auth-input"
                    value={configDraft.liveEvent?.subtitle || ''}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        liveEvent: {
                          id: prev.liveEvent?.id || 'sanctum_season',
                          title: prev.liveEvent?.title || '',
                          subtitle: e.target.value,
                          active: Boolean(prev.liveEvent?.active),
                          updatedAt: Date.now()
                        }
                      }))
                    }
                  />
                </label>
              </div>
            </div>

            <div className="admin-config-card">
              <div className="admin-config-card-header">
                <div>
                  <h2 className="admin-config-title">Store Item &amp; Crate Live Prices (💎)</h2>
                  <p className="admin-config-sub">
                    Leave blank to use default catalog price, or enter any live diamond price.
                  </p>
                </div>
                <button
                  type="button"
                  className="hud-btn"
                  onClick={() =>
                    setConfigDraft({
                      ...DEFAULT_LIVE_CONFIG,
                      disabledAbilities: [],
                      liveEvent: { id: 'sanctum_season', title: '', subtitle: '', active: false, updatedAt: Date.now() },
                      itemPriceOverrides: {}
                    })
                  }
                >
                  ↺ Reset All Defaults
                </button>
              </div>

              <div className="admin-price-groups">
                {catalogPriceEntries.map((grp) => (
                  <div key={grp.groupName} className="admin-price-group">
                    <div className="admin-price-group-title">{grp.groupName}</div>
                    <div className="admin-price-grid">
                      {grp.items.map((item) => {
                        const overrideVal = configDraft.itemPriceOverrides[item.key];
                        return (
                          <div key={item.key} className="admin-price-row">
                            <div className="admin-price-info">
                              <span className="admin-price-name">{item.name}</span>
                              <span className="admin-price-default tabular-nums">
                                Default: {item.defaultCost.toLocaleString()} 💎
                              </span>
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={1000000}
                              placeholder={String(item.defaultCost)}
                              className="auth-input admin-price-input"
                              value={typeof overrideVal === 'number' ? String(overrideVal) : ''}
                              onChange={(e) => handleOverrideInput(item.key, e.target.value)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}
      </div>

      {/* (+) Gift Dispatch Modal */}
      {giftTarget && (
        <div
          className="sanctum-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Dispatch Royal Gift"
        >
          <div className="sanctum-modal-card admin-gift-modal">
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setGiftTarget(null)}
              aria-label="Close"
            >
              ✕
            </button>

            <div className="sanctum-modal-header" style={{ marginBottom: 14 }}>
              <div className="sanctum-modal-ornament">✦ &nbsp; DISPATCH ROYAL GIFT &nbsp; ✦</div>
              <h2 className="sanctum-modal-title">
                Gift to {giftTarget.username}
              </h2>
              <p className="sanctum-modal-sub tabular-nums">
                ID: {giftTarget.playerId} &nbsp;·&nbsp; Current Vault: 💎{' '}
                {(giftTarget.arcaneShards ?? 150).toLocaleString()}
              </p>
            </div>

            {giftError && <div className="auth-error-banner">{giftError}</div>}

            <form onSubmit={handleDispatchGift}>
              <div className="admin-gift-shards-section">
                <label className="auth-label" htmlFor="admin-shards-input">
                  Arcane Shards Amount (💎)
                </label>
                <div className="admin-shards-input-row">
                  <input
                    id="admin-shards-input"
                    type="number"
                    min={0}
                    max={10000000}
                    step={50}
                    className="auth-input"
                    value={shardsInput}
                    onChange={(e) => setShardsInput(e.target.value)}
                  />
                  {[500, 1000, 5000, 25000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="admin-preset-btn tabular-nums"
                      onClick={() =>
                        setShardsInput((prev) => String(Math.max(0, Number(prev) || 0) + preset))
                      }
                    >
                      +{preset.toLocaleString()}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="admin-preset-btn"
                    onClick={() => setShardsInput('0')}
                  >
                    0
                  </button>
                </div>
              </div>

              <div className="store-tabs" style={{ marginTop: 12 }}>
                {(
                  [
                    ['boards', 'Boards'],
                    ['banners', 'Banners'],
                    ['titles', 'Titles'],
                    ['frames', 'Frames'],
                    ['captureFx', 'Capture FX'],
                    ['royalAura', 'King Aura'],
                    ['pedestal', '3D Altar'],
                    ['moveHighlight', 'Move FX'],
                    ['moveTrail', 'Move Sparks'],
                    ['tacticalAbility', '⚡ Abilities'],
                    ['reactionPack', 'Emojis'],
                    ['showcaseCard', 'Cards']
                  ] as Array<[GiftTab, string]>
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    className={`store-tab-btn ${giftTab === tabKey ? 'active' : ''}`}
                    onClick={() => setGiftTab(tabKey)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="admin-cosmetic-picker-grid">
                {activeCatalog.map((item) => {
                  const selected = selectedItems.some(
                    (s) => s.category === activeCategory && s.itemId === item.id
                  );
                  const owned = isPlayerOwned(giftTarget, activeCategory, item.id);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`admin-cosmetic-pick-btn ${selected ? 'selected' : ''} ${
                        owned ? 'already-owned' : ''
                      }`}
                      onClick={() => toggleItemSelection(activeCategory, item.id)}
                    >
                      <div className="admin-pick-head">
                        <span className="admin-pick-name">{item.name}</span>
                        <span className={`store-rarity-text rarity-${item.rarity}`}>
                          {item.rarity}
                        </span>
                      </div>
                      <div className="admin-pick-sub">
                        {owned ? '✓ Already Owned' : selected ? '🎁 Selected to Gift' : 'Click to Add'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="admin-royal-crest-picker" style={{ marginTop: 12 }}>
                <div className="auth-label" style={{ marginBottom: 6 }}>
                  Exclusive Admin Royal Crest (Shown Next to Player Name)
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['', 'None'],
                      ['royal_cup', '🏆 Royal Sanctum Trophy'],
                      ['imperial_seal', '🎖️ Imperial Admin Seal']
                    ] as Array<['' | 'royal_cup' | 'imperial_seal', string]>
                  ).map(([badgeKey, label]) => (
                    <button
                      key={badgeKey || 'none'}
                      type="button"
                      className={`store-subtab-btn ${grantAdminBadge === badgeKey ? 'active' : ''}`}
                      onClick={() => setGrantAdminBadge(badgeKey)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {(selectedItems.length > 0 || grantAdminBadge) && (
                <div className="admin-selected-summary">
                  <strong>
                    {selectedItems.length} Cosmetic(s)
                    {grantAdminBadge ? ` + ${grantAdminBadge === 'royal_cup' ? '🏆 Trophy' : '🎖️ Imperial Seal'}` : ''} Selected
                  </strong>{' '}
                  — Grants direct ownership bypassing win limits.
                </div>
              )}

              <div className="auth-input-group" style={{ marginTop: 12 }}>
                <label className="auth-label" htmlFor="admin-gift-note">
                  Short Message to Player (Optional)
                </label>
                <input
                  id="admin-gift-note"
                  type="text"
                  className="auth-input"
                  placeholder="e.g. Enjoy your Royal Sanctum Gift!"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  maxLength={180}
                />
              </div>

              <button
                type="submit"
                id="btn-dispatch-gift"
                className="auth-submit-btn"
                disabled={giftSubmitting}
              >
                {giftSubmitting ? '✦ Sending Gift...' : 'Send Gift Now 🎁'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Ban / Unban Confirmation Modal */}
      {banTarget && (
        <div
          id="admin-ban-modal"
          className="sanctum-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Account Ban Control"
        >
          <div className="sanctum-modal-card" style={{ maxWidth: 460 }}>
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setBanTarget(null)}
              aria-label="Close"
            >
              ✕
            </button>

            <div className="sanctum-modal-header" style={{ marginBottom: 14 }}>
              <div className="sanctum-modal-ornament">✦ &nbsp; SANCTUM DISCIPLINE &nbsp; ✦</div>
              <h2 className="sanctum-modal-title">
                {banTarget.isBanned ? `Unban ${banTarget.username}` : `Ban ${banTarget.username}`}
              </h2>
              <p className="sanctum-modal-sub tabular-nums">
                ID: {banTarget.playerId}
              </p>
            </div>

            <form onSubmit={handleConfirmBanToggle}>
              {!banTarget.isBanned ? (
                <div className="auth-input-group">
                  <label className="auth-label" htmlFor="admin-ban-reason-input">
                    Reason for Ban (Shown to player)
                  </label>
                  <input
                    id="admin-ban-reason-input"
                    type="text"
                    className="auth-input"
                    placeholder="e.g. Unfair play / Abuse"
                    value={banReasonInput}
                    onChange={(e) => setBanReasonInput(e.target.value)}
                    maxLength={200}
                  />
                </div>
              ) : (
                <p style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: 14 }}>
                  Restores full login, matchmaking, store, and directory access for{' '}
                  <strong>{banTarget.username}</strong> immediately.
                </p>
              )}

              <button
                type="submit"
                id="btn-confirm-ban-toggle"
                className="auth-submit-btn"
                disabled={banBusy}
                style={
                  !banTarget.isBanned
                    ? { background: 'linear-gradient(135deg, #dc2626, #991b1b)', color: '#fff' }
                    : undefined
                }
              >
                {banBusy
                  ? '✦ Updating...'
                  : banTarget.isBanned
                  ? 'Confirm Unban ✓'
                  : 'Confirm Ban 🚫'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manage Player Live State Modal */}
      {manageTarget && (
        <div
          id="admin-manage-modal"
          className="sanctum-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Manage Player State"
        >
          <div className="sanctum-modal-card admin-gift-modal">
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setManageTarget(null)}
              aria-label="Close"
            >
              ✕
            </button>

            <div className="sanctum-modal-header" style={{ marginBottom: 14 }}>
              <div className="sanctum-modal-ornament">✦ &nbsp; LIVE ACCOUNT CONTROL &nbsp; ✦</div>
              <h2 className="sanctum-modal-title">Manage {manageTarget.username}</h2>
              <p className="sanctum-modal-sub tabular-nums">
                ID: {manageTarget.playerId} &nbsp;·&nbsp; Record: {manageTarget.wins}W / {manageTarget.losses}L / {manageTarget.draws}D
              </p>
            </div>

            {manageError && <div className="auth-error-banner">{manageError}</div>}

            <form onSubmit={handleSubmitManage}>
              <div className="admin-config-grid">
                <label className="admin-config-field">
                  <span>Vault Shards (💎)</span>
                  <input
                    id="manage-shards-input"
                    type="number"
                    min={0}
                    max={50000000}
                    className="auth-input"
                    value={manageShardsInput}
                    onChange={(e) => setManageShardsInput(e.target.value)}
                  />
                </label>

                <label className="admin-config-field">
                  <span>Account Level (1–200)</span>
                  <input
                    id="manage-level-input"
                    type="number"
                    min={1}
                    max={200}
                    className="auth-input"
                    value={manageLevelInput}
                    onChange={(e) => setManageLevelInput(e.target.value)}
                  />
                </label>

                <label className="admin-config-field">
                  <span>Rank Points</span>
                  <input
                    id="manage-rank-input"
                    type="number"
                    min={0}
                    max={1000000}
                    className="auth-input"
                    value={manageRankInput}
                    onChange={(e) => setManageRankInput(e.target.value)}
                  />
                </label>
              </div>

              <div className="admin-royal-crest-picker" style={{ marginTop: 12 }}>
                <div className="auth-label" style={{ marginBottom: 6 }}>
                  Admin Royal Crest
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['', 'None'],
                      ['royal_cup', '🏆 Royal Trophy'],
                      ['imperial_seal', '🎖️ Imperial Seal']
                    ] as Array<['' | 'royal_cup' | 'imperial_seal', string]>
                  ).map(([badgeKey, label]) => (
                    <button
                      key={badgeKey || 'none'}
                      type="button"
                      className={`store-subtab-btn ${manageBadgeInput === badgeKey ? 'active' : ''}`}
                      onClick={() => setManageBadgeInput(badgeKey)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 14,
                  fontSize: '0.8rem',
                  color: '#fca5a5',
                  cursor: 'pointer'
                }}
              >
                <input
                  id="manage-reset-stats-checkbox"
                  type="checkbox"
                  checked={manageResetStats}
                  onChange={(e) => setManageResetStats(e.target.checked)}
                />
                <span>Reset Win / Loss / Draw / Games Played counters to 0</span>
              </label>

              <button
                type="submit"
                id="btn-save-manage-player"
                className="auth-submit-btn"
                disabled={manageBusy}
              >
                {manageBusy ? '✦ Saving Changes...' : 'Apply Account Changes ✓'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
