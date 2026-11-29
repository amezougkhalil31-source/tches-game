import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

// =============================================================================
// Chess Royale: Elite Tactics — Full-Stack Server
// Persistent Global Player DB + Live Presence + Challenge Inbox + Escrow 1v1
// + Crate/Shop/Quest Economy + Hidden Admin Console (/admin)
// =============================================================================

interface AdminCreds {
  username: string;
  salt: string;
  hash: string;
  claimedAt: number;
}

export interface MatchHistoryEntry {
  id: string;
  mode: 'online' | 'ai' | 'pass_play';
  result: 'win' | 'loss' | 'draw';
  opponentName: string;
  shardsDelta: number;
  xpDelta: number;
  rankDelta: number;
  boardTheme: string;
  timestamp: number;
}

export interface DailyQuestProgress {
  dateKey: string;
  matchesPlayed: number;
  aiWins: number;
  onlineWins: number;
  totalWins?: number;
  piecesCaptured: number;
  claimedIds: string[];
}

export interface ServerPlayerRecord {
  playerId: string;
  username: string;
  passwordHash?: string;
  passwordSalt?: string;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  arcaneShards: number;
  level: number;
  xp: number;
  rankPoints: number;
  equippedTitle: string;
  unlockedTitles: string[];
  equippedFrame: string;
  unlockedFrames: string[];
  equippedBanner: string;
  unlockedBanners: string[];
  equippedBoardTheme: string;
  unlockedBoardThemes: string[];
  activeCaptureFx: string;
  unlockedCaptureFx: string[];
  activeRoyalAura: string;
  unlockedRoyalAuras: string[];
  activePedestal: string;
  unlockedPedestals: string[];
  activeMoveHighlight: string;
  unlockedMoveHighlights: string[];
  activeReactionPack: string;
  unlockedReactionPacks: string[];
  activeShowcaseCard: string;
  unlockedShowcaseCards: string[];
  activeMoveTrail: string;
  unlockedMoveTrails: string[];
  equippedTacticalAbility: string;
  unlockedTacticalAbilities: string[];
  rankShields: number;
  doubleRewardUntil: number;
  adminRoyalBadge?: string;
  matchHistory: MatchHistoryEntry[];
  dailyQuests: DailyQuestProgress;
  pendingShardsDelta?: number;
  isAdminAccount?: boolean;
  isBanned?: boolean;
  bannedReason?: string;
  bannedAt?: number;
  createdAt: number;
  lastSeen: number;
}

export interface PublicPlayerSnapshot {
  playerId: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  arcaneShards: number;
  level: number;
  xp: number;
  rankPoints: number;
  equippedTitle: string;
  unlockedTitles: string[];
  equippedFrame: string;
  unlockedFrames: string[];
  equippedBanner: string;
  unlockedBanners: string[];
  equippedBoardTheme: string;
  unlockedBoardThemes: string[];
  activeCaptureFx: string;
  unlockedCaptureFx: string[];
  activeRoyalAura: string;
  unlockedRoyalAuras: string[];
  activePedestal: string;
  unlockedPedestals: string[];
  activeMoveHighlight: string;
  unlockedMoveHighlights: string[];
  activeReactionPack: string;
  unlockedReactionPacks: string[];
  activeShowcaseCard: string;
  unlockedShowcaseCards: string[];
  activeMoveTrail: string;
  unlockedMoveTrails: string[];
  equippedTacticalAbility: string;
  unlockedTacticalAbilities: string[];
  rankShields: number;
  doubleRewardUntil: number;
  adminRoyalBadge?: string;
  matchHistory: MatchHistoryEntry[];
  dailyQuests: DailyQuestProgress;
  isAdminAccount?: boolean;
  isBanned?: boolean;
  bannedReason?: string;
  bannedAt?: number;
  isOnline?: boolean;
  isTopOne?: boolean;
  createdAt: number;
  lastSeen: number;
}

export interface GiftItemSpec {
  category:
    | 'boardTheme'
    | 'banner'
    | 'title'
    | 'frame'
    | 'captureFx'
    | 'royalAura'
    | 'pedestal'
    | 'moveHighlight'
    | 'reactionPack'
    | 'showcaseCard'
    | 'moveTrail'
    | 'tacticalAbility';
  itemId: string;
}

export interface GiftBatch {
  batchId: string;
  targetPlayerId: string;
  targetUsername: string;
  adminUsername: string;
  shardsDelta: number;
  items: GiftItemSpec[];
  grantAdminBadge?: string;
  adminNote: string;
  createdAt: number;
  acknowledged: boolean;
  liked: boolean;
  playerReply: string;
  acknowledgedAt: number | null;
}

export interface ServerChallenge {
  challengeId: string;
  fromPlayerId: string;
  fromUsername: string;
  toPlayerId: string;
  toUsername: string;
  roomCode: string;
  status: 'pending' | 'delivered' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  challengerColor: 'w' | 'b';
  boardTheme?: string;
  boardOwnerName?: string;
  boardOwnerId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ServerRoomMove {
  seq: number;
  senderToken: string;
  color: 'w' | 'b';
  from: { r: number; c: number };
  to: { r: number; c: number };
  promotion?: string;
  ts: number;
}

export interface ServerRoomState {
  code: string;
  status: 'waiting' | 'playing' | 'finished';
  whiteJoined: boolean;
  blackJoined: boolean;
  whitePlayerId?: string;
  blackPlayerId?: string;
  whiteUsername?: string;
  blackUsername?: string;
  boardTheme: string;
  boardOwnerName: string;
  boardOwnerId: string;
  entryStake: number;
  potPaidOut?: boolean;
  turn: 'w' | 'b';
  moves: ServerRoomMove[];
  gameOverState?: {
    winner: string;
    defeated: string;
    reason: string;
    atMoveSeq: number;
    ts: number;
  } | null;
  rematchVotes: { w: boolean; b: boolean };
  resetCount: number;
  activeAbilities?: {
    guardianShield?: {
      w?: { r: number; c: number } | null;
      b?: { r: number; c: number } | null;
    };
  };
  createdAt: number;
  updatedAt: number;
}

export interface PurchaseLogEntry {
  id: string;
  playerId: string;
  username: string;
  category: string;
  itemId: string;
  itemName: string;
  amountDeducted: number;
  balanceAfter: number;
  timestamp: number;
}

export interface LiveEventBanner {
  id: string;
  title: string;
  subtitle: string;
  active: boolean;
  updatedAt: number;
}

export interface LiveGameConfig {
  itemPriceOverrides: Record<string, number>;
  onlineEntryFee: number;
  onlineWinPot: number;
  aiWinShards: number;
  rewardedAdShards: number;
  liveUpdateNonce: number;
  captureEnergyPerKill: number;
  kingClashEnabled: boolean;
  disabledAbilities: string[];
  liveEvent: LiveEventBanner;
}

export interface AdminBroadcastAlert {
  id: string;
  message: string;
  adminUsername: string;
  createdAt: number;
}

interface PersistedServerStore {
  adminCreds: AdminCreds | null;
  players: Record<string, ServerPlayerRecord>;
  giftBatches: GiftBatch[];
  challenges: ServerChallenge[];
  rooms: Record<string, ServerRoomState>;
  purchaseLogs: PurchaseLogEntry[];
  liveConfig: LiveGameConfig;
  latestBroadcastAlert?: AdminBroadcastAlert | null;
}

interface ServerCatalogItem {
  name: string;
  cost: number;
  minWins?: number;
  minGames?: number;
  minWinRate?: number;
  requiredTitleId?: string;
}

const VALID_ITEM_IDS: Record<GiftItemSpec['category'], Set<string>> = {
  boardTheme: new Set([
    'obsidian',
    'emerald_sanctum',
    'amethyst_void',
    'desert_sandstone',
    'sovereign_crown'
  ]),
  banner: new Set([
    'cathedral_gold',
    'royal_crimson',
    'abyssal_amethyst',
    'desert_mirage',
    'mythic_eclipse'
  ]),
  title: new Set(['auto', 'pro', 'king', 'legend', 'desert_overlord']),
  frame: new Set(['standard', 'gold_laurel', 'neon_cyber', 'crimson_spark', 'void_amethyst']),
  captureFx: new Set(['classic_stone', 'ember_vortex', 'arcane_nova', 'celestial_shatter']),
  royalAura: new Set(['none', 'golden_halo', 'void_crown_aura', 'solar_sovereign']),
  pedestal: new Set([
    'obsidian_altar',
    'gilded_marble_plinth',
    'celestial_bronze_base',
    'imperial_ivory_altar'
  ]),
  moveHighlight: new Set(['classic_ring', 'prism_beacon', 'crimson_tactical', 'celestial_glyph']),
  reactionPack: new Set(['classic_pack', 'royal_tactician_pack', 'mythic_dominion_pack']),
  showcaseCard: new Set([
    'sanctum_slate',
    'obsidian_knight_card',
    'gilded_monarch_card',
    'eclipse_immortal_card'
  ]),
  moveTrail: new Set([
    'classic_none',
    'ember_sparks',
    'frost_arcane_sparks',
    'lightning_gold_sparks',
    'void_starlight_sparks'
  ]),
  tacticalAbility: new Set([
    'threat_radar',
    'safe_path_pulse',
    'shockwave_ward',
    'sentry_beacon',
    'champions_surge',
    'guardian_aura'
  ])
};

const SERVER_CATALOG: Record<string, ServerCatalogItem> = {
  // Titles
  'title:auto': { name: 'Sanctum Rank (Auto)', cost: 0 },
  'title:pro': { name: 'محترف · Pro ⚔️', cost: 800 },
  'title:king': { name: 'الملك · The King 👑', cost: 2200, minWins: 5 },
  'title:legend': { name: 'الأسطورة · The Legend ⚡', cost: 5500, minWins: 14 },
  'title:desert_overlord': { name: 'زعيم الصحراء 🏜️👑', cost: 9500, minWins: 25 },
  // Frames
  'frame:standard': { name: 'Cathedral Brass', cost: 0 },
  'frame:gold_laurel': { name: 'الذهبي · Imperial Gold', cost: 1200, minWins: 5 },
  'frame:neon_cyber': { name: 'النيون · Arcane Neon', cost: 2800, minWins: 10 },
  'frame:crimson_spark': { name: 'الأحمر بشرارة · Crimson Spark', cost: 4500, minWins: 16 },
  'frame:void_amethyst': { name: 'البنفسجي الغامق المظلم · Void Amethyst', cost: 7500, minWins: 25, minGames: 15, minWinRate: 70 },
  // Banners
  'banner:cathedral_gold': { name: 'Original Cathedral Gold', cost: 0 },
  'banner:royal_crimson': { name: 'Royal Crimson Dawn', cost: 900 },
  'banner:abyssal_amethyst': { name: 'Abyssal Amethyst', cost: 2000 },
  'banner:desert_mirage': { name: 'Desert Sovereign Mirage', cost: 3800 },
  'banner:mythic_eclipse': { name: 'بانر الكسوف الأسطوري · Mythic Eclipse', cost: 12000, minWins: 50, minGames: 75 },
  // Boards
  'boardTheme:obsidian': { name: 'Original Obsidian & Marble', cost: 0 },
  'boardTheme:emerald_sanctum': { name: 'Emerald Jade Sanctum', cost: 1200 },
  'boardTheme:amethyst_void': { name: 'Deep Amethyst Obsidian', cost: 2500 },
  'boardTheme:desert_sandstone': { name: 'Golden Desert Onyx', cost: 4200 },
  'boardTheme:sovereign_crown': { name: 'رقعة التاج الملكي · Sovereign Obsidian Crown', cost: 10000, requiredTitleId: 'legend' },
  // Capture FX
  'captureFx:classic_stone': { name: 'Classic Stone Shatter', cost: 0 },
  'captureFx:ember_vortex': { name: 'Ember Vortex Shatter', cost: 900 },
  'captureFx:arcane_nova': { name: 'Arcane Nova Pulse', cost: 1800 },
  'captureFx:celestial_shatter': { name: 'Celestial Crown Burst', cost: 3600 },
  // Royal Aura
  'royalAura:none': { name: 'No King Halo', cost: 0 },
  'royalAura:golden_halo': { name: 'Gilded Sovereign Halo', cost: 1100 },
  'royalAura:void_crown_aura': { name: 'Void Amethyst Crown Aura', cost: 2400 },
  'royalAura:solar_sovereign': { name: 'Solar Imperial Halo', cost: 4500 },
  // Pedestals
  'pedestal:obsidian_altar': { name: 'Original Obsidian Altar', cost: 0 },
  'pedestal:gilded_marble_plinth': { name: 'Gilded Royal Plinth', cost: 1400 },
  'pedestal:celestial_bronze_base': { name: 'Celestial Bronze Pedestal', cost: 2600 },
  'pedestal:imperial_ivory_altar': { name: 'Imperial Platinum Border', cost: 4200 },
  // Move Highlights
  'moveHighlight:classic_ring': { name: 'Classic Sanctum Rings', cost: 0 },
  'moveHighlight:prism_beacon': { name: 'Prism Azure Markers', cost: 800 },
  'moveHighlight:crimson_tactical': { name: 'Crimson War Reticle', cost: 1500 },
  'moveHighlight:celestial_glyph': { name: 'Celestial Gold Beacon', cost: 2800 },
  // Reaction Packs
  'reactionPack:classic_pack': { name: 'Standard Duel Reactions', cost: 0 },
  'reactionPack:royal_tactician_pack': { name: 'Tactician Flame Pack', cost: 600 },
  'reactionPack:mythic_dominion_pack': { name: 'Mythic Sovereign Pack', cost: 1400 },
  // Showcase Cards
  'showcaseCard:sanctum_slate': { name: 'Sanctum Initiate Card', cost: 0 },
  'showcaseCard:obsidian_knight_card': { name: 'Obsidian Knight Crest Card', cost: 750 },
  'showcaseCard:gilded_monarch_card': { name: 'Gilded Monarch Card', cost: 1900 },
  'showcaseCard:eclipse_immortal_card': { name: 'Eclipse Immortal Card', cost: 3800 },
  // Move Spark Trails
  'moveTrail:classic_none': { name: 'Standard Clean Glide', cost: 0 },
  'moveTrail:ember_sparks': { name: 'Solar Ember Sparks', cost: 750 },
  'moveTrail:frost_arcane_sparks': { name: 'Arcane Frost Sparks', cost: 1600 },
  'moveTrail:lightning_gold_sparks': { name: 'Sovereign Gold Sparks', cost: 3200 },
  'moveTrail:void_starlight_sparks': { name: 'Void Starlight Sparks', cost: 6000 },
  // Tactical Abilities (Must be purchased or gifted — zero free defaults)
  'tacticalAbility:threat_radar': { name: 'Threat Radar · رادار التهديد', cost: 1100 },
  'tacticalAbility:safe_path_pulse': { name: 'Safe Path Pulse · نبض المسار الآمن', cost: 1400 },
  'tacticalAbility:shockwave_ward': { name: 'Shockwave Ward · درع الصدمة', cost: 2000 },
  'tacticalAbility:sentry_beacon': { name: 'Sentry Beacon · منارة الحارس', cost: 2600 },
  'tacticalAbility:champions_surge': { name: 'Champion Surge · اندفاع البطل', cost: 3400 },
  'tacticalAbility:guardian_aura': { name: 'Guardian Aura · هالة الحماية', cost: 4500 },
  // Consumables, Crates & Services
  'consumable:rank_shield': { name: 'Rank Protection Shield', cost: 300 },
  'consumable:double_booster': { name: '2-Hour 2x Shards & XP Booster', cost: 450 },
  'crate:silver': { name: 'Silver Sanctum Crate', cost: 250 },
  'crate:golden': { name: 'Golden Royal Crate', cost: 650 },
  'crate:legendary': { name: 'Legendary Vault Crate', cost: 1600 },
  'service:rename_ticket': { name: 'Royal Rename Ticket', cost: 500 }
};

const BOARD_PRIORITY: Record<string, number> = {
  obsidian: 1,
  emerald_sanctum: 2,
  amethyst_void: 3,
  desert_sandstone: 4,
  sovereign_crown: 5
};

const CRATE_COSTS: Record<'silver' | 'golden' | 'legendary', number> = {
  silver: 250,
  golden: 650,
  legendary: 1600
};

const ONLINE_ENTRY_FEE = 50;
const ONLINE_WIN_POT = 100;
const AI_WIN_SHARDS = 20;
const ONLINE_PRESENCE_TTL_MS = 25000;

function computeServerBuildId(): string {
  const hash = crypto.createHash('sha1');
  const candidateFiles = [
    path.join(process.cwd(), 'server.ts'),
    path.join(process.cwd(), 'index.html'),
    path.join(process.cwd(), 'dist', 'index.html')
  ];
  const srcDir = path.join(process.cwd(), 'src');
  try {
    if (fs.existsSync(srcDir)) {
      for (const entry of fs.readdirSync(srcDir).sort()) {
        if (/\.(ts|tsx|js|css)$/.test(entry)) {
          candidateFiles.push(path.join(srcDir, entry));
        }
      }
    }
  } catch {
    // ignore
  }
  for (const filePath of candidateFiles) {
    try {
      if (fs.existsSync(filePath)) {
        const st = fs.statSync(filePath);
        hash.update(`${path.basename(filePath)}:${st.size}:${Math.floor(st.mtimeMs)};`);
      }
    } catch {
      // ignore
    }
  }
  const digest = hash.digest('hex').slice(0, 12);
  return `build-${digest || Date.now().toString(36)}`;
}

const SERVER_BUILD_ID = computeServerBuildId();

const DEFAULT_LIVE_CONFIG: LiveGameConfig = {
  itemPriceOverrides: {},
  onlineEntryFee: ONLINE_ENTRY_FEE,
  onlineWinPot: ONLINE_WIN_POT,
  aiWinShards: AI_WIN_SHARDS,
  rewardedAdShards: 50,
  liveUpdateNonce: 1,
  captureEnergyPerKill: 34,
  kingClashEnabled: true,
  disabledAbilities: [],
  liveEvent: {
    id: '',
    title: '',
    subtitle: '',
    active: false,
    updatedAt: 0
  }
};

const DATA_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'sanctum-store.json');

// Session signing secret: reads env var or generates ephemeral 256-bit key in memory
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultDailyQuests(existing?: Partial<DailyQuestProgress>): DailyQuestProgress {
  const today = todayKey();
  if (existing && existing.dateKey === today) {
    const aiWins = Math.max(0, Math.floor(Number(existing.aiWins) || 0));
    const onlineWins = Math.max(0, Math.floor(Number(existing.onlineWins) || 0));
    return {
      dateKey: today,
      matchesPlayed: Math.max(0, Math.floor(Number(existing.matchesPlayed) || 0)),
      aiWins,
      onlineWins,
      totalWins: Math.max(0, Math.floor(Number(existing.totalWins) || 0), aiWins + onlineWins),
      piecesCaptured: Math.max(0, Math.floor(Number(existing.piecesCaptured) || 0)),
      claimedIds: Array.isArray(existing.claimedIds)
        ? existing.claimedIds.filter((id): id is string => typeof id === 'string')
        : []
    };
  }
  return {
    dateKey: today,
    matchesPlayed: 0,
    aiWins: 0,
    onlineWins: 0,
    totalWins: 0,
    piecesCaptured: 0,
    claimedIds: []
  };
}

function xpNeededForLevel(level: number): number {
  return Math.max(100, level * 120);
}

function addXpAndComputeLevel(
  record: ServerPlayerRecord,
  xpGain: number,
  rankDelta: number
) {
  let xp = (record.xp || 0) + Math.max(0, Math.floor(xpGain));
  let level = Math.max(1, record.level || 1);
  while (xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level);
    level += 1;
  }
  record.xp = xp;
  record.level = level;
  record.rankPoints = Math.max(0, (record.rankPoints || 0) + rankDelta);
}

function normalizeList(arr: unknown, fallback: string[], validSet: Set<string>): string[] {
  const base = new Set(fallback);
  if (Array.isArray(arr)) {
    for (const id of arr) {
      if (typeof id === 'string' && validSet.has(id)) base.add(id);
    }
  }
  return Array.from(base);
}

function normalizePlayerRecord(raw: Partial<ServerPlayerRecord> & { playerId: string; username: string }): ServerPlayerRecord {
  const unlockedTitles = normalizeList(raw.unlockedTitles, ['auto'], VALID_ITEM_IDS.title);
  const unlockedFrames = normalizeList(raw.unlockedFrames, ['standard'], VALID_ITEM_IDS.frame);
  const unlockedBanners = normalizeList(raw.unlockedBanners, ['cathedral_gold'], VALID_ITEM_IDS.banner);
  const unlockedBoardThemes = normalizeList(raw.unlockedBoardThemes, ['obsidian'], VALID_ITEM_IDS.boardTheme);
  const unlockedCaptureFx = normalizeList(raw.unlockedCaptureFx, ['classic_stone'], VALID_ITEM_IDS.captureFx);
  const unlockedRoyalAuras = normalizeList(raw.unlockedRoyalAuras, ['none'], VALID_ITEM_IDS.royalAura);
  const unlockedPedestals = normalizeList(raw.unlockedPedestals, ['obsidian_altar'], VALID_ITEM_IDS.pedestal);
  const unlockedMoveHighlights = normalizeList(
    raw.unlockedMoveHighlights,
    ['classic_ring'],
    VALID_ITEM_IDS.moveHighlight
  );
  const unlockedReactionPacks = normalizeList(
    raw.unlockedReactionPacks,
    ['classic_pack'],
    VALID_ITEM_IDS.reactionPack
  );
  const unlockedShowcaseCards = normalizeList(
    raw.unlockedShowcaseCards,
    ['sanctum_slate'],
    VALID_ITEM_IDS.showcaseCard
  );
  const unlockedMoveTrails = normalizeList(
    raw.unlockedMoveTrails,
    ['classic_none'],
    VALID_ITEM_IDS.moveTrail
  );
  // Tactical Abilities MUST be purchased or gifted — zero free defaults!
  const unlockedTacticalAbilities = normalizeList(
    raw.unlockedTacticalAbilities,
    [],
    VALID_ITEM_IDS.tacticalAbility
  );

  const pickValid = (val: unknown, valid: Set<string>, def: string) =>
    typeof val === 'string' && valid.has(val) ? val : def;

  const equippedTacticalAbility =
    typeof raw.equippedTacticalAbility === 'string' &&
    unlockedTacticalAbilities.includes(raw.equippedTacticalAbility)
      ? raw.equippedTacticalAbility
      : '';

  return {
    playerId: raw.playerId.trim().slice(0, 32),
    username: raw.username.trim().slice(0, 32),
    passwordHash: raw.passwordHash,
    passwordSalt: raw.passwordSalt,
    wins: Math.max(0, Math.floor(Number(raw.wins) || 0)),
    losses: Math.max(0, Math.floor(Number(raw.losses) || 0)),
    draws: Math.max(0, Math.floor(Number(raw.draws) || 0)),
    gamesPlayed: Math.max(0, Math.floor(Number(raw.gamesPlayed) || 0)),
    arcaneShards: Math.max(0, Math.floor(Number(raw.arcaneShards ?? 150))),
    level: Math.max(1, Math.floor(Number(raw.level) || 1)),
    xp: Math.max(0, Math.floor(Number(raw.xp) || 0)),
    rankPoints: Math.max(0, Math.floor(Number(raw.rankPoints) || 0)),
    equippedTitle: pickValid(raw.equippedTitle, VALID_ITEM_IDS.title, 'auto'),
    unlockedTitles,
    equippedFrame: pickValid(raw.equippedFrame, VALID_ITEM_IDS.frame, 'standard'),
    unlockedFrames,
    equippedBanner: pickValid(raw.equippedBanner, VALID_ITEM_IDS.banner, 'cathedral_gold'),
    unlockedBanners,
    equippedBoardTheme: pickValid(raw.equippedBoardTheme, VALID_ITEM_IDS.boardTheme, 'obsidian'),
    unlockedBoardThemes,
    activeCaptureFx: pickValid(raw.activeCaptureFx, VALID_ITEM_IDS.captureFx, 'classic_stone'),
    unlockedCaptureFx,
    activeRoyalAura: pickValid(raw.activeRoyalAura, VALID_ITEM_IDS.royalAura, 'none'),
    unlockedRoyalAuras,
    activePedestal: pickValid(raw.activePedestal, VALID_ITEM_IDS.pedestal, 'obsidian_altar'),
    unlockedPedestals,
    activeMoveHighlight: pickValid(raw.activeMoveHighlight, VALID_ITEM_IDS.moveHighlight, 'classic_ring'),
    unlockedMoveHighlights,
    activeReactionPack: pickValid(raw.activeReactionPack, VALID_ITEM_IDS.reactionPack, 'classic_pack'),
    unlockedReactionPacks,
    activeShowcaseCard: pickValid(raw.activeShowcaseCard, VALID_ITEM_IDS.showcaseCard, 'sanctum_slate'),
    unlockedShowcaseCards,
    activeMoveTrail: pickValid(raw.activeMoveTrail, VALID_ITEM_IDS.moveTrail, 'classic_none'),
    unlockedMoveTrails,
    equippedTacticalAbility,
    unlockedTacticalAbilities,
    rankShields: Math.max(0, Math.floor(Number(raw.rankShields) || 0)),
    doubleRewardUntil: Math.max(0, Math.floor(Number(raw.doubleRewardUntil) || 0)),
    adminRoyalBadge: typeof raw.adminRoyalBadge === 'string' ? raw.adminRoyalBadge : '',
    matchHistory: Array.isArray(raw.matchHistory) ? raw.matchHistory.slice(0, 20) : [],
    dailyQuests: defaultDailyQuests(raw.dailyQuests),
    pendingShardsDelta: Math.max(0, Math.floor(Number(raw.pendingShardsDelta) || 0)),
    isAdminAccount: Boolean(raw.isAdminAccount),
    isBanned: Boolean(raw.isBanned),
    bannedReason: typeof raw.bannedReason === 'string' ? raw.bannedReason.slice(0, 180) : '',
    bannedAt: Math.max(0, Math.floor(Number(raw.bannedAt) || 0)),
    createdAt: Number(raw.createdAt) || Date.now(),
    lastSeen: Number(raw.lastSeen) || Date.now()
  };
}

function normalizeLiveConfig(raw?: Partial<LiveGameConfig> | null): LiveGameConfig {
  const overrides: Record<string, number> = {};
  if (raw?.itemPriceOverrides && typeof raw.itemPriceOverrides === 'object') {
    for (const [key, val] of Object.entries(raw.itemPriceOverrides)) {
      if (key in SERVER_CATALOG && typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        overrides[key] = Math.min(1000000, Math.floor(val));
      }
    }
  }
  const bound = (val: unknown, def: number, max: number, min = 0) =>
    typeof val === 'number' && Number.isFinite(val) && val >= min
      ? Math.min(max, Math.floor(val))
      : def;
  const disabledAbilities = Array.isArray(raw?.disabledAbilities)
    ? Array.from(
        new Set(
          raw.disabledAbilities.filter(
            (id): id is string => typeof id === 'string' && VALID_ITEM_IDS.tacticalAbility.has(id)
          )
        )
      )
    : [];
  const rawEv = raw?.liveEvent;
  const liveEvent: LiveEventBanner = {
    id: typeof rawEv?.id === 'string' ? rawEv.id.slice(0, 48) : '',
    title: typeof rawEv?.title === 'string' ? rawEv.title.trim().slice(0, 100) : '',
    subtitle: typeof rawEv?.subtitle === 'string' ? rawEv.subtitle.trim().slice(0, 180) : '',
    active: Boolean(rawEv?.active && typeof rawEv?.title === 'string' && rawEv.title.trim().length > 0),
    updatedAt: typeof rawEv?.updatedAt === 'number' ? rawEv.updatedAt : 0
  };
  return {
    itemPriceOverrides: overrides,
    onlineEntryFee: bound(raw?.onlineEntryFee, ONLINE_ENTRY_FEE, 10000),
    onlineWinPot: bound(raw?.onlineWinPot, ONLINE_WIN_POT, 50000),
    aiWinShards: bound(raw?.aiWinShards, AI_WIN_SHARDS, 5000),
    rewardedAdShards: bound(raw?.rewardedAdShards, 50, 5000),
    liveUpdateNonce: bound(raw?.liveUpdateNonce, 1, 1000000000, 1),
    captureEnergyPerKill: bound(raw?.captureEnergyPerKill, 34, 100, 10),
    kingClashEnabled: raw?.kingClashEnabled === undefined ? true : Boolean(raw.kingClashEnabled),
    disabledAbilities,
    liveEvent
  };
}

function loadStore(): PersistedServerStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedServerStore>;
      const players: Record<string, ServerPlayerRecord> = {};
      if (parsed.players && typeof parsed.players === 'object') {
        for (const [pid, rec] of Object.entries(parsed.players)) {
          if (rec && typeof rec.playerId === 'string' && typeof rec.username === 'string') {
            players[pid] = normalizePlayerRecord(rec);
          }
        }
      }
      return {
        adminCreds: parsed.adminCreds || null,
        players,
        giftBatches: Array.isArray(parsed.giftBatches) ? parsed.giftBatches : [],
        challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
        rooms: parsed.rooms && typeof parsed.rooms === 'object' ? parsed.rooms : {},
        purchaseLogs: Array.isArray(parsed.purchaseLogs) ? parsed.purchaseLogs.slice(-300) : [],
        liveConfig: normalizeLiveConfig(parsed.liveConfig),
        latestBroadcastAlert: parsed.latestBroadcastAlert || null
      };
    }
  } catch {
    // ignore corrupt/missing file
  }
  return {
    adminCreds: null,
    players: {},
    giftBatches: [],
    challenges: [],
    rooms: {},
    purchaseLogs: [],
    liveConfig: { ...DEFAULT_LIVE_CONFIG, itemPriceOverrides: {} },
    latestBroadcastAlert: null
  };
}

let store: PersistedServerStore = loadStore();

function getEffectiveLiveConfig(): LiveGameConfig {
  store.liveConfig = normalizeLiveConfig(store.liveConfig);
  return store.liveConfig;
}

function getEffectiveCost(catalogKey: string, fallbackCost?: number): number {
  const cfg = getEffectiveLiveConfig();
  if (typeof cfg.itemPriceOverrides[catalogKey] === 'number') {
    return cfg.itemPriceOverrides[catalogKey];
  }
  if (SERVER_CATALOG[catalogKey]) {
    return SERVER_CATALOG[catalogKey].cost;
  }
  return Math.max(0, Math.floor(fallbackCost ?? 0));
}

function recordPurchaseLog(
  rec: ServerPlayerRecord,
  category: string,
  itemId: string,
  itemName: string,
  amountDeducted: number
): PurchaseLogEntry {
  const entry: PurchaseLogEntry = {
    id: `pur_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    playerId: rec.playerId,
    username: rec.username,
    category,
    itemId,
    itemName,
    amountDeducted,
    balanceAfter: rec.arcaneShards,
    timestamp: Date.now()
  };
  if (!Array.isArray(store.purchaseLogs)) store.purchaseLogs = [];
  store.purchaseLogs.push(entry);
  if (store.purchaseLogs.length > 300) {
    store.purchaseLogs = store.purchaseLogs.slice(-300);
  }
  broadcastSseEvent('purchase_logged', entry);
  return entry;
}

// Live Server-Side Online Presence Map (playerId -> lastPingMs)
const livePresence = new Map<string, number>();
const processedLocalMatchIds = new Set<string>();

function isPlayerOnlineOnServer(playerId: string): boolean {
  const last = livePresence.get(playerId);
  if (!last) return false;
  if (Date.now() - last > ONLINE_PRESENCE_TTL_MS) {
    livePresence.delete(playerId);
    return false;
  }
  return true;
}

function computeTopOnePlayerId(): string | null {
  const list = Object.values(store.players);
  if (list.length === 0) return null;
  const sorted = [...list].sort((a, b) => {
    const scoreA = (a.rankPoints || 0) * 10 + (a.level || 1) * 100 + a.wins * 25;
    const scoreB = (b.rankPoints || 0) * 10 + (b.level || 1) * 100 + b.wins * 25;
    return scoreB - scoreA || (b.arcaneShards || 0) - (a.arcaneShards || 0);
  });
  return sorted[0]?.playerId || null;
}

function toPublicSnapshot(rec: ServerPlayerRecord, topOneId: string | null): PublicPlayerSnapshot {
  const normalized = normalizePlayerRecord(rec);
  return {
    playerId: normalized.playerId,
    username: normalized.username,
    wins: normalized.wins,
    losses: normalized.losses,
    draws: normalized.draws,
    gamesPlayed: normalized.gamesPlayed,
    arcaneShards: normalized.arcaneShards,
    level: normalized.level,
    xp: normalized.xp,
    rankPoints: normalized.rankPoints,
    equippedTitle: normalized.equippedTitle,
    unlockedTitles: normalized.unlockedTitles,
    equippedFrame: normalized.equippedFrame,
    unlockedFrames: normalized.unlockedFrames,
    equippedBanner: normalized.equippedBanner,
    unlockedBanners: normalized.unlockedBanners,
    equippedBoardTheme: normalized.equippedBoardTheme,
    unlockedBoardThemes: normalized.unlockedBoardThemes,
    activeCaptureFx: normalized.activeCaptureFx,
    unlockedCaptureFx: normalized.unlockedCaptureFx,
    activeRoyalAura: normalized.activeRoyalAura,
    unlockedRoyalAuras: normalized.unlockedRoyalAuras,
    activePedestal: normalized.activePedestal,
    unlockedPedestals: normalized.unlockedPedestals,
    activeMoveHighlight: normalized.activeMoveHighlight,
    unlockedMoveHighlights: normalized.unlockedMoveHighlights,
    activeReactionPack: normalized.activeReactionPack,
    unlockedReactionPacks: normalized.unlockedReactionPacks,
    activeShowcaseCard: normalized.activeShowcaseCard,
    unlockedShowcaseCards: normalized.unlockedShowcaseCards,
    activeMoveTrail: normalized.activeMoveTrail,
    unlockedMoveTrails: normalized.unlockedMoveTrails,
    equippedTacticalAbility: normalized.equippedTacticalAbility,
    unlockedTacticalAbilities: normalized.unlockedTacticalAbilities,
    rankShields: normalized.rankShields,
    doubleRewardUntil: normalized.doubleRewardUntil,
    adminRoyalBadge: normalized.adminRoyalBadge || '',
    matchHistory: normalized.matchHistory,
    dailyQuests: defaultDailyQuests(normalized.dailyQuests),
    isAdminAccount: Boolean(normalized.isAdminAccount),
    isBanned: Boolean(normalized.isBanned),
    bannedReason: normalized.bannedReason || '',
    bannedAt: normalized.bannedAt || 0,
    isOnline: !normalized.isBanned && isPlayerOnlineOnServer(normalized.playerId),
    isTopOne: Boolean(topOneId && normalized.playerId === topOneId),
    createdAt: normalized.createdAt,
    lastSeen: normalized.lastSeen
  };
}

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // ignore disk errors in read-only environments
  }
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const u = (process.env.ADMIN_USERNAME || '').trim();
  const p = (process.env.ADMIN_PASSWORD || '').trim();
  if (u && p) return { username: u, password: p };
  return null;
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function issueAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + TOKEN_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex')
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string | undefined): { username: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (decoded.role !== 'admin' || !decoded.sub || typeof decoded.exp !== 'number') {
      return null;
    }
    if (Date.now() > decoded.exp) return null;
    return { username: decoded.sub };
  } catch {
    return null;
  }
}

function issuePlayerResumeToken(playerId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      pid: playerId,
      role: 'player',
      iat: Date.now()
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyPlayerResumeToken(token: string | undefined): { playerId: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      pid?: string;
      role?: string;
    };
    if (decoded.role !== 'player' || !decoded.pid) return null;
    return { playerId: decoded.pid };
  } catch {
    return null;
  }
}

function ensureAdminPlayerRecord(adminUsername: string): ServerPlayerRecord {
  const existingByAdminFlag = Object.values(store.players).find((p) => p.isAdminAccount);
  const existingByName = Object.values(store.players).find(
    (p) => p.username.toLowerCase() === adminUsername.toLowerCase()
  );

  if (existingByAdminFlag) {
    if (existingByAdminFlag.username !== adminUsername) {
      existingByAdminFlag.username = adminUsername;
      saveStore();
    }
    return existingByAdminFlag;
  }

  if (existingByName) {
    existingByName.isAdminAccount = true;
    saveStore();
    return existingByName;
  }

  const adminRecord = normalizePlayerRecord({
    playerId: 'WIZ-ADMIN',
    username: adminUsername,
    wins: 0,
    losses: 0,
    draws: 0,
    gamesPlayed: 0,
    arcaneShards: 150,
    isAdminAccount: true,
    createdAt: Date.now(),
    lastSeen: Date.now()
  });
  store.players[adminRecord.playerId] = adminRecord;
  saveStore();
  return adminRecord;
}

// SSE Connected Clients for Instant Real-Time Updates
const sseClients = new Set<Response>();

function broadcastSseEvent(event: string, data: unknown) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function sanitizePlayerInput(raw: Partial<ServerPlayerRecord>): ServerPlayerRecord | null {
  if (!raw || typeof raw.playerId !== 'string' || typeof raw.username !== 'string') {
    return null;
  }
  const playerId = raw.playerId.trim().slice(0, 32);
  const username = raw.username.trim().slice(0, 32);
  if (!playerId || !username) return null;

  return normalizePlayerRecord({
    ...raw,
    playerId,
    username,
    lastSeen: Date.now()
  });
}

function getPendingGiftsForPlayer(playerId: string, username?: string): GiftBatch[] {
  const lowerName = (username || '').trim().toLowerCase();
  return store.giftBatches.filter(
    (b) =>
      !b.acknowledged &&
      (b.targetPlayerId === playerId ||
        (lowerName && b.targetUsername.toLowerCase() === lowerName))
  );
}

function pickBestBoardForMatch(
  p1: ServerPlayerRecord | undefined,
  p2: ServerPlayerRecord | undefined
): { boardTheme: string; ownerName: string; ownerId: string } {
  const b1 = p1?.equippedBoardTheme || 'obsidian';
  const b2 = p2?.equippedBoardTheme || 'obsidian';
  const rank1 = BOARD_PRIORITY[b1] || 1;
  const rank2 = BOARD_PRIORITY[b2] || 1;
  if (rank2 > rank1 && p2) {
    return { boardTheme: b2, ownerName: p2.username, ownerId: p2.playerId };
  }
  if (p1) {
    return { boardTheme: b1, ownerName: p1.username, ownerId: p1.playerId };
  }
  if (p2) {
    return { boardTheme: b2, ownerName: p2.username, ownerId: p2.playerId };
  }
  return { boardTheme: 'obsidian', ownerName: 'Sanctum', ownerId: '' };
}

function generateUniquePlayerId(): string {
  const existing = new Set(Object.keys(store.players));
  for (let i = 0; i < 40; i++) {
    const candidate = `WIZ-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `WIZ-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = verifyAdminToken(token);
  if (!verified) {
    res.status(401).json({ ok: false, error: 'Unauthorized admin session.' });
    return;
  }
  (req as Request & { adminUser?: string }).adminUser = verified.username;
  next();
}

function rejectIfBanned(rec: ServerPlayerRecord | undefined, res: Response): boolean {
  if (!rec || !rec.isBanned) return false;
  livePresence.delete(rec.playerId);
  const reason = (rec.bannedReason || '').trim();
  res.status(403).json({
    ok: false,
    banned: true,
    bannedReason: reason,
    error: reason
      ? `This account has been banned: ${reason}`
      : 'This account has been banned by the Administrator.'
  });
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Cross-Origin (CORS) support so GitHub Pages (/tches-game/) can sync with an external server.ts backend
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cache-Control');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Cache-Busting / No-Store Headers so players never get stuck on stale HTML or API config
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path === '/' ||
      req.path === '/index.html' ||
      req.path === '/admin' ||
      req.path === '/tches-game/' ||
      req.path === '/tches-game/index.html' ||
      req.path === '/tches-game/admin'
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.get('/api/version', (_req, res) => {
    const cfg = getEffectiveLiveConfig();
    res.json({
      ok: true,
      buildId: SERVER_BUILD_ID,
      liveUpdateNonce: cfg.liveUpdateNonce,
      serverTime: Date.now()
    });
  });

  // SSE stream for instant updates to Admin Console & Game Clients
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-store');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write('event: connected\ndata: {"ok":true}\n\n');
    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  // --- Player Auth, Persistent Accounts & Global Directory ---

  app.post('/api/auth/register', (req, res) => {
    const body = req.body as { username?: unknown; password?: unknown; clientPlayerId?: unknown };
    const username = typeof body?.username === 'string' ? body.username.trim().slice(0, 32) : '';
    const password = typeof body?.password === 'string' ? body.password.trim() : '';

    if (username.length < 3) {
      res.status(400).json({
        ok: false,
        errorCode: 'USERNAME_TOO_SHORT',
        error: 'Username must be at least 3 characters long.'
      });
      return;
    }
    if (password.length < 1 || password.length > 128) {
      res.status(400).json({
        ok: false,
        errorCode: 'PASSWORD_REQUIRED',
        error: 'Please enter a password.'
      });
      return;
    }

    const existingByName = Object.values(store.players).find(
      (p) => p.username.toLowerCase() === username.toLowerCase()
    );
    if (existingByName) {
      res.status(409).json({
        ok: false,
        errorCode: 'USERNAME_TAKEN',
        error: 'This username is already taken. Please choose another or Sign In.'
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(password, salt);
    const requestedId =
      typeof body?.clientPlayerId === 'string' && /^WIZ-[A-Z0-9]{4,8}$/i.test(body.clientPlayerId.trim())
        ? body.clientPlayerId.trim().toUpperCase()
        : '';
    const playerId =
      requestedId && !store.players[requestedId] ? requestedId : generateUniquePlayerId();

    const envCreds = getEnvAdminCredentials();
    const activeAdminName = envCreds?.username || store.adminCreds?.username || '';
    const isAdminNamed =
      Boolean(activeAdminName) && username.toLowerCase() === activeAdminName.toLowerCase();

    const newRec = normalizePlayerRecord({
      playerId,
      username,
      passwordHash,
      passwordSalt: salt,
      arcaneShards: 150,
      level: 1,
      xp: 0,
      rankPoints: 0,
      unlockedTacticalAbilities: [],
      equippedTacticalAbility: '',
      isAdminAccount: isAdminNamed,
      createdAt: Date.now(),
      lastSeen: Date.now()
    });

    store.players[playerId] = newRec;
    livePresence.set(playerId, Date.now());
    saveStore();

    const topOneId = computeTopOnePlayerId();
    const publicUser = toPublicSnapshot(newRec, topOneId);
    const sessionToken = issuePlayerResumeToken(playerId);

    broadcastSseEvent('players_updated', { playerId, username });
    broadcastSseEvent('presence_updated', { playerId, online: true });

    res.json({ ok: true, player: publicUser, sessionToken, pendingGifts: [] });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password.trim() : '';

    if (!username || !password) {
      res.status(400).json({
        ok: false,
        errorCode: 'CREDENTIALS_REQUIRED',
        error: 'Please enter both username and password.'
      });
      return;
    }

    const existing = Object.values(store.players).find(
      (p) => p.username.toLowerCase() === username.toLowerCase()
    );
    if (!existing) {
      res.status(404).json({
        ok: false,
        errorCode: 'ACCOUNT_NOT_FOUND',
        error: 'Account not found. Please check your username or Register.'
      });
      return;
    }

    if (existing.passwordHash && existing.passwordSalt) {
      const candidateHash = hashPasswordScrypt(password, existing.passwordSalt);
      if (!safeEqualStrings(candidateHash, existing.passwordHash)) {
        res.status(401).json({
          ok: false,
          errorCode: 'WRONG_PASSWORD',
          error: 'Incorrect password. Please try again.'
        });
        return;
      }
    } else {
      // Legacy pre-scrypt server entry: bind password hash on first login without deleting account
      const salt = crypto.randomBytes(16).toString('hex');
      existing.passwordSalt = salt;
      existing.passwordHash = hashPasswordScrypt(password, salt);
    }

    if (rejectIfBanned(existing, res)) return;

    existing.lastSeen = Date.now();
    livePresence.set(existing.playerId, Date.now());
    saveStore();

    const topOneId = computeTopOnePlayerId();
    const sessionToken = issuePlayerResumeToken(existing.playerId);
    const pendingGifts = getPendingGiftsForPlayer(existing.playerId, existing.username);

    broadcastSseEvent('presence_updated', { playerId: existing.playerId, online: true });

    res.json({
      ok: true,
      player: toPublicSnapshot(existing, topOneId),
      sessionToken,
      pendingGifts
    });
  });

  app.post('/api/auth/resume', (req, res) => {
    const body = req.body as { sessionToken?: unknown; playerId?: unknown };
    const token = typeof body?.sessionToken === 'string' ? body.sessionToken.trim() : '';
    const verified = verifyPlayerResumeToken(token);
    const pid =
      verified?.playerId ||
      (typeof body?.playerId === 'string' ? body.playerId.trim() : '');

    if (!pid || !store.players[pid]) {
      res.status(404).json({ ok: false, error: 'Saved player not found on server.' });
      return;
    }

    const rec = store.players[pid];
    if (rejectIfBanned(rec, res)) return;
    rec.lastSeen = Date.now();
    livePresence.set(pid, Date.now());
    saveStore();

    const topOneId = computeTopOnePlayerId();
    const pendingGifts = getPendingGiftsForPlayer(rec.playerId, rec.username);
    broadcastSseEvent('presence_updated', { playerId: pid, online: true });

    res.json({
      ok: true,
      player: toPublicSnapshot(rec, topOneId),
      sessionToken: issuePlayerResumeToken(pid),
      pendingGifts
    });
  });

  app.post('/api/auth/rename', (req, res) => {
    const body = req.body as { playerId?: unknown; newUsername?: unknown; cost?: unknown };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const newUsername =
      typeof body?.newUsername === 'string' ? body.newUsername.trim().slice(0, 24) : '';
    const cost = getEffectiveCost('service:rename_ticket', 500);

    const rec = store.players[playerId];
    if (!rec) {
      res.status(404).json({ ok: false, error: 'Player not found.' });
      return;
    }
    if (rejectIfBanned(rec, res)) return;
    if (newUsername.length < 3) {
      res.status(400).json({ ok: false, error: 'New username must be at least 3 characters.' });
      return;
    }
    const conflict = Object.values(store.players).find(
      (p) => p.playerId !== playerId && p.username.toLowerCase() === newUsername.toLowerCase()
    );
    if (conflict) {
      res.status(409).json({ ok: false, error: 'This username is already taken.' });
      return;
    }
    if ((rec.arcaneShards || 0) < cost) {
      res.status(400).json({
        ok: false,
        insufficientFunds: true,
        error: `Insufficient gems! Requires ${cost.toLocaleString()} 💎 Arcane Shards.`
      });
      return;
    }
    rec.arcaneShards -= cost;
    rec.username = newUsername;
    rec.lastSeen = Date.now();
    livePresence.set(playerId, Date.now());
    recordPurchaseLog(rec, 'service', 'rename_ticket', 'Royal Rename Ticket', cost);
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId });
    res.json({ ok: true, player: toPublicSnapshot(rec, topOneId) });
  });

  app.get('/api/config/live', (_req, res) => {
    res.json({
      ok: true,
      config: getEffectiveLiveConfig(),
      latestBroadcastAlert: store.latestBroadcastAlert || null
    });
  });

  app.get('/api/players/directory', (_req, res) => {
    const topOneId = computeTopOnePlayerId();
    const players = Object.values(store.players)
      .map((p) => toPublicSnapshot(p, topOneId))
      .sort((a, b) => {
        const scoreA = (a.rankPoints || 0) * 10 + (a.level || 1) * 100 + a.wins * 25;
        const scoreB = (b.rankPoints || 0) * 10 + (b.level || 1) * 100 + b.wins * 25;
        return scoreB - scoreA || (b.arcaneShards || 0) - (a.arcaneShards || 0);
      });
    res.json({ ok: true, topOneId, players });
  });

  app.post('/api/presence/ping', (req, res) => {
    const body = req.body as { playerId?: unknown };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const rec = playerId ? store.players[playerId] : undefined;
    if (!playerId || !rec) {
      res.json({ ok: false });
      return;
    }
    if (rejectIfBanned(rec, res)) return;
    const wasOnline = isPlayerOnlineOnServer(playerId);
    livePresence.set(playerId, Date.now());
    rec.lastSeen = Date.now();
    if (!wasOnline) {
      broadcastSseEvent('presence_updated', { playerId, online: true });
    }
    res.json({ ok: true, online: true });
  });

  app.post('/api/presence/leave', (req, res) => {
    const body = req.body as { playerId?: unknown };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    if (playerId) {
      livePresence.delete(playerId);
      broadcastSseEvent('presence_updated', { playerId, online: false });
    }
    res.json({ ok: true });
  });

  // --- Challenge Inbox & Server-Authoritative Matchmaking Escrow ---

  app.post('/api/challenges/send', (req, res) => {
    const body = req.body as {
      fromPlayerId?: unknown;
      toPlayerId?: unknown;
      challengerColor?: unknown;
    };
    const fromPlayerId = typeof body?.fromPlayerId === 'string' ? body.fromPlayerId.trim() : '';
    const toPlayerId = typeof body?.toPlayerId === 'string' ? body.toPlayerId.trim() : '';
    const challengerColor: 'w' | 'b' = body?.challengerColor === 'b' ? 'b' : 'w';

    const fromPlayer = store.players[fromPlayerId];
    const toPlayer = store.players[toPlayerId];
    if (!fromPlayer || !toPlayer || fromPlayerId === toPlayerId) {
      res.status(404).json({ ok: false, error: 'Target player not found.' });
      return;
    }
    if (rejectIfBanned(fromPlayer, res)) return;
    if (toPlayer.isBanned) {
      res.status(403).json({ ok: false, error: `${toPlayer.username} is currently banned.` });
      return;
    }
    if (!isPlayerOnlineOnServer(toPlayerId)) {
      res.status(409).json({
        ok: false,
        offline: true,
        error: `${toPlayer.username} is not online right now.`
      });
      return;
    }

    const entryFee = getEffectiveLiveConfig().onlineEntryFee;
    if ((fromPlayer.arcaneShards || 0) < entryFee) {
      res.status(400).json({
        ok: false,
        insufficientFunds: true,
        error: `Online 1v1 requires at least ${entryFee} 💎 Arcane Shards.`
      });
      return;
    }
    if ((toPlayer.arcaneShards || 0) < entryFee) {
      res.status(400).json({
        ok: false,
        error: `${toPlayer.username} does not have ${entryFee} 💎 required for an Online duel.`
      });
      return;
    }

    livePresence.set(fromPlayerId, Date.now());
    const roomCode = crypto.randomBytes(2).toString('hex').toUpperCase();
    const challenge: ServerChallenge = {
      challengeId: `chal_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      fromPlayerId: fromPlayer.playerId,
      fromUsername: fromPlayer.username,
      toPlayerId: toPlayer.playerId,
      toUsername: toPlayer.username,
      roomCode,
      status: 'pending',
      challengerColor,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    // Expire older duplicate pending challenge between same pair
    for (const ch of store.challenges) {
      if (
        ch.fromPlayerId === fromPlayerId &&
        ch.toPlayerId === toPlayerId &&
        (ch.status === 'pending' || ch.status === 'delivered')
      ) {
        ch.status = 'cancelled';
        ch.updatedAt = Date.now();
      }
    }

    store.challenges.push(challenge);
    if (store.challenges.length > 300) {
      store.challenges = store.challenges.slice(-300);
    }
    saveStore();

    broadcastSseEvent('challenge_sent', challenge);
    res.json({ ok: true, challenge });
  });

  app.get('/api/challenges/inbox', (req, res) => {
    const playerId = typeof req.query.playerId === 'string' ? req.query.playerId.trim() : '';
    if (!playerId) {
      res.json({ ok: true, incoming: [], outgoing: [] });
      return;
    }
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const incoming = store.challenges
      .filter(
        (c) =>
          c.toPlayerId === playerId &&
          (c.status === 'pending' || c.status === 'delivered') &&
          c.createdAt > cutoff
      )
      .reverse()
      .map((c) => ({
        ...c,
        challengerOnline: isPlayerOnlineOnServer(c.fromPlayerId)
      }));

    const outgoing = store.challenges
      .filter(
        (c) =>
          c.fromPlayerId === playerId &&
          (c.status === 'pending' || c.status === 'delivered') &&
          c.createdAt > cutoff
      )
      .reverse()
      .map((c) => ({
        ...c,
        targetOnline: isPlayerOnlineOnServer(c.toPlayerId)
      }));

    res.json({ ok: true, incoming, outgoing });
  });

  app.post('/api/challenges/respond', (req, res) => {
    const body = req.body as {
      challengeId?: unknown;
      playerId?: unknown;
      action?: unknown;
    };
    const challengeId = typeof body?.challengeId === 'string' ? body.challengeId.trim() : '';
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const action = typeof body?.action === 'string' ? body.action.trim() : '';

    const ch = store.challenges.find((c) => c.challengeId === challengeId);
    if (!ch) {
      res.status(404).json({ ok: false, error: 'Challenge no longer exists.' });
      return;
    }

    if (action === 'cancel') {
      if (ch.fromPlayerId !== playerId) {
        res.status(403).json({ ok: false, error: 'Only the challenger can cancel.' });
        return;
      }
      ch.status = 'cancelled';
      ch.updatedAt = Date.now();
      saveStore();
      broadcastSseEvent('challenge_cancelled', ch);
      res.json({ ok: true, challenge: ch });
      return;
    }

    if (action === 'decline') {
      if (ch.toPlayerId !== playerId) {
        res.status(403).json({ ok: false, error: 'Unauthorized.' });
        return;
      }
      ch.status = 'declined';
      ch.updatedAt = Date.now();
      saveStore();
      broadcastSseEvent('challenge_declined', ch);
      res.json({ ok: true, challenge: ch });
      return;
    }

    if (action === 'accept') {
      if (ch.toPlayerId !== playerId) {
        res.status(403).json({ ok: false, error: 'Unauthorized.' });
        return;
      }
      if (ch.status !== 'pending' && ch.status !== 'delivered') {
        res.status(409).json({ ok: false, error: 'This challenge is no longer active.' });
        return;
      }

      // Check if challenger is still online (🟢)
      if (!isPlayerOnlineOnServer(ch.fromPlayerId)) {
        res.status(409).json({
          ok: false,
          offline: true,
          error: `${ch.fromUsername} is currently offline.`
        });
        return;
      }

      const challenger = store.players[ch.fromPlayerId];
      const acceptor = store.players[ch.toPlayerId];
      if (!challenger || !acceptor) {
        res.status(404).json({ ok: false, error: 'Player record not found.' });
        return;
      }
      if (rejectIfBanned(acceptor, res)) return;
      if (challenger.isBanned) {
        res.status(403).json({ ok: false, error: `${challenger.username} is currently banned.` });
        return;
      }

      // Enforce entry requirement on BOTH sides using liveConfig
      const entryFee = getEffectiveLiveConfig().onlineEntryFee;
      if ((challenger.arcaneShards || 0) < entryFee) {
        res.status(400).json({
          ok: false,
          error: `${challenger.username} no longer has ${entryFee} 💎 for entry.`
        });
        return;
      }
      if ((acceptor.arcaneShards || 0) < entryFee) {
        res.status(400).json({
          ok: false,
          insufficientFunds: true,
          error: `You need at least ${entryFee} 💎 to enter an Online duel.`
        });
        return;
      }

      // Atomically deduct entry from both players
      challenger.arcaneShards -= entryFee;
      acceptor.arcaneShards -= entryFee;

      const whitePlayer = ch.challengerColor === 'w' ? challenger : acceptor;
      const blackPlayer = ch.challengerColor === 'w' ? acceptor : challenger;
      const bestBoard = pickBestBoardForMatch(whitePlayer, blackPlayer);

      const room: ServerRoomState = {
        code: ch.roomCode,
        status: 'playing',
        whiteJoined: true,
        blackJoined: true,
        whitePlayerId: whitePlayer.playerId,
        blackPlayerId: blackPlayer.playerId,
        whiteUsername: whitePlayer.username,
        blackUsername: blackPlayer.username,
        boardTheme: bestBoard.boardTheme,
        boardOwnerName: bestBoard.ownerName,
        boardOwnerId: bestBoard.ownerId,
        entryStake: entryFee,
        potPaidOut: false,
        turn: 'w',
        moves: [],
        gameOverState: null,
        rematchVotes: { w: false, b: false },
        resetCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      store.rooms[room.code] = room;

      ch.status = 'accepted';
      ch.boardTheme = bestBoard.boardTheme;
      ch.boardOwnerName = bestBoard.ownerName;
      ch.boardOwnerId = bestBoard.ownerId;
      ch.updatedAt = Date.now();
      saveStore();

      const topOneId = computeTopOnePlayerId();
      broadcastSseEvent('challenge_accepted', ch);
      broadcastSseEvent('players_updated', {
        playerId: challenger.playerId,
        otherId: acceptor.playerId
      });

      res.json({
        ok: true,
        challenge: ch,
        room,
        player: toPublicSnapshot(acceptor, topOneId)
      });
      return;
    }

    res.status(400).json({ ok: false, error: 'Unsupported action.' });
  });

  // --- Authoritative Multiplayer Room Sync Routes ---

  app.get('/api/rooms/:code/state', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found.' });
      return;
    }
    res.json({ ok: true, room });
  });

  app.post('/api/rooms/:code/move', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found.' });
      return;
    }
    const body = req.body as Partial<ServerRoomMove>;
    if (!body?.from || !body?.to || (body.color !== 'w' && body.color !== 'b')) {
      res.status(400).json({ ok: false, error: 'Invalid move payload.' });
      return;
    }
    if (room.status === 'finished') {
      res.json({ ok: true, room });
      return;
    }
    const seq = room.moves.length + 1;
    room.moves.push({
      seq,
      senderToken: typeof body.senderToken === 'string' ? body.senderToken : '',
      color: body.color,
      from: body.from,
      to: body.to,
      promotion: body.promotion || 'queen',
      ts: Date.now()
    });
    room.turn = body.color === 'w' ? 'b' : 'w';
    room.updatedAt = Date.now();
    saveStore();
    broadcastSseEvent('room_updated', { code, room });
    res.json({ ok: true, room });
  });

  app.post('/api/rooms/:code/ability', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found.' });
      return;
    }
    const body = req.body as {
      color?: unknown;
      abilityId?: unknown;
      action?: unknown;
      target?: { r?: unknown; c?: unknown } | null;
    };
    const color = body?.color === 'b' ? 'b' : 'w';
    const abilityId = typeof body?.abilityId === 'string' ? body.abilityId.trim() : '';
    const action = typeof body?.action === 'string' ? body.action.trim() : 'activate';

    room.activeAbilities = room.activeAbilities || {};
    if (abilityId === 'guardian_aura') {
      room.activeAbilities.guardianShield = room.activeAbilities.guardianShield || {};
      if (action === 'consume' || action === 'clear') {
        room.activeAbilities.guardianShield[color] = null;
      } else if (
        body?.target &&
        typeof body.target.r === 'number' &&
        typeof body.target.c === 'number' &&
        body.target.r >= 0 &&
        body.target.r < 8 &&
        body.target.c >= 0 &&
        body.target.c < 8
      ) {
        room.activeAbilities.guardianShield[color] = {
          r: Math.floor(body.target.r),
          c: Math.floor(body.target.c)
        };
      }
    }

    room.updatedAt = Date.now();
    saveStore();
    broadcastSseEvent('room_updated', { code, room });
    res.json({ ok: true, room });
  });

  app.post('/api/rooms/:code/gameover', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found.' });
      return;
    }
    const body = req.body as { winner?: unknown; defeated?: unknown; reason?: unknown };
    const winner = typeof body?.winner === 'string' ? body.winner : '';
    const defeated = typeof body?.defeated === 'string' ? body.defeated : '';
    const reason = typeof body?.reason === 'string' ? body.reason : 'checkmate';

    if (!room.gameOverState) {
      room.status = 'finished';
      room.gameOverState = {
        winner,
        defeated,
        reason,
        atMoveSeq: room.moves.length,
        ts: Date.now()
      };
      room.updatedAt = Date.now();

      if (!room.potPaidOut) {
        room.potPaidOut = true;
        const wPlayer = room.whitePlayerId ? store.players[room.whitePlayerId] : undefined;
        const bPlayer = room.blackPlayerId ? store.players[room.blackPlayerId] : undefined;
        const now = Date.now();

        const applyOnlineOutcome = (
          p: ServerPlayerRecord | undefined,
          oppName: string,
          outcome: 'win' | 'loss' | 'draw'
        ) => {
          if (!p) return;
          p.gamesPlayed += 1;
          p.dailyQuests = defaultDailyQuests(p.dailyQuests);
          p.dailyQuests.matchesPlayed += 1;
          const hasBooster = (p.doubleRewardUntil || 0) > now;
          let shardsDelta = 0;
          let xpDelta = 0;
          let rankDelta = 0;

          const liveCfg = getEffectiveLiveConfig();
          const roomStake = typeof room.entryStake === 'number' ? room.entryStake : liveCfg.onlineEntryFee;
          const winPot = liveCfg.onlineWinPot;

          if (outcome === 'win') {
            p.wins += 1;
            p.dailyQuests.onlineWins += 1;
            p.dailyQuests.totalWins = Math.max((p.dailyQuests.totalWins || 0) + 1, p.dailyQuests.aiWins + p.dailyQuests.onlineWins);
            shardsDelta = hasBooster ? winPot + 25 : winPot;
            xpDelta = hasBooster ? 240 : 120;
            rankDelta = 35;
            p.arcaneShards = (p.arcaneShards || 0) + shardsDelta;
          } else if (outcome === 'draw') {
            p.draws += 1;
            shardsDelta = roomStake; // refund entry stake on draw
            xpDelta = 35;
            rankDelta = 5;
            p.arcaneShards = (p.arcaneShards || 0) + shardsDelta;
          } else {
            p.losses += 1;
            shardsDelta = 0;
            xpDelta = 15;
            if ((p.rankShields || 0) > 0) {
              p.rankShields -= 1;
              rankDelta = 0;
            } else {
              rankDelta = -12;
            }
          }

          addXpAndComputeLevel(p, xpDelta, rankDelta);
          p.matchHistory = [
            {
              id: `mh_${now}_${crypto.randomBytes(2).toString('hex')}`,
              mode: 'online',
              result: outcome,
              opponentName: oppName,
              shardsDelta: outcome === 'win' ? shardsDelta : outcome === 'draw' ? 0 : -roomStake,
              xpDelta,
              rankDelta,
              boardTheme: room.boardTheme,
              timestamp: now
            },
            ...(p.matchHistory || [])
          ].slice(0, 20);
          p.lastSeen = now;
        };

        if (winner === 'draw' || winner === 'both') {
          applyOnlineOutcome(wPlayer, bPlayer?.username || 'Opponent', 'draw');
          applyOnlineOutcome(bPlayer, wPlayer?.username || 'Opponent', 'draw');
        } else if (winner === 'w') {
          applyOnlineOutcome(wPlayer, bPlayer?.username || 'Opponent', 'win');
          applyOnlineOutcome(bPlayer, wPlayer?.username || 'Opponent', 'loss');
        } else if (winner === 'b') {
          applyOnlineOutcome(bPlayer, wPlayer?.username || 'Opponent', 'win');
          applyOnlineOutcome(wPlayer, bPlayer?.username || 'Opponent', 'loss');
        }
      }

      saveStore();
      broadcastSseEvent('room_updated', { code, room });
      broadcastSseEvent('players_updated', { roomCode: code });
    }
    res.json({ ok: true, room });
  });

  app.post('/api/rooms/:code/rematch', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found.' });
      return;
    }
    const body = req.body as { color?: unknown };
    const color = body?.color === 'b' ? 'b' : 'w';
    room.rematchVotes = room.rematchVotes || { w: false, b: false };
    room.rematchVotes[color] = true;
    room.updatedAt = Date.now();

    if (room.rematchVotes.w && room.rematchVotes.b) {
      const wPlayer = room.whitePlayerId ? store.players[room.whitePlayerId] : undefined;
      const bPlayer = room.blackPlayerId ? store.players[room.blackPlayerId] : undefined;
      const entryFee = getEffectiveLiveConfig().onlineEntryFee;
      if (
        wPlayer &&
        bPlayer &&
        (wPlayer.arcaneShards || 0) >= entryFee &&
        (bPlayer.arcaneShards || 0) >= entryFee
      ) {
        wPlayer.arcaneShards -= entryFee;
        bPlayer.arcaneShards -= entryFee;
        const bestBoard = pickBestBoardForMatch(wPlayer, bPlayer);
        room.boardTheme = bestBoard.boardTheme;
        room.boardOwnerName = bestBoard.ownerName;
        room.boardOwnerId = bestBoard.ownerId;
        room.entryStake = entryFee;
        room.moves = [];
        room.turn = 'w';
        room.status = 'playing';
        room.gameOverState = null;
        room.potPaidOut = false;
        room.rematchVotes = { w: false, b: false };
        room.activeAbilities = {};
        room.resetCount = (room.resetCount || 0) + 1;
        broadcastSseEvent('players_updated', { roomCode: code });
      } else {
        room.rematchVotes = { w: false, b: false };
        saveStore();
        res.status(400).json({
          ok: false,
          error: `Both players need ${entryFee} 💎 for an Online rematch.`
        });
        return;
      }
    }

    saveStore();
    broadcastSseEvent('room_updated', { code, room });
    res.json({ ok: true, room });
  });

  app.post('/api/rooms/:code/reaction', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const body = req.body as { fromUsername?: unknown; emoji?: unknown };
    const fromUsername =
      typeof body?.fromUsername === 'string' ? body.fromUsername.trim().slice(0, 32) : '';
    const emoji = typeof body?.emoji === 'string' ? body.emoji.trim().slice(0, 8) : '';
    if (fromUsername && emoji) {
      broadcastSseEvent('emoji_reaction', {
        id: `em_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        roomCode: code,
        fromUsername,
        emoji,
        timestamp: Date.now()
      });
    }
    res.json({ ok: true });
  });

  // --- Economy: Crate Opening, Local/AI Match Recording, Daily Quests ---

  app.post('/api/match/record-local', (req, res) => {
    const body = req.body as {
      playerId?: unknown;
      mode?: unknown;
      result?: unknown;
      piecesCaptured?: unknown;
      matchId?: unknown;
    };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const mode = body?.mode === 'ai' ? 'ai' : 'pass_play';
    const result =
      body?.result === 'win' ? 'win' : body?.result === 'draw' ? 'draw' : 'loss';
    const piecesCaptured = Math.max(0, Math.min(16, Math.floor(Number(body?.piecesCaptured) || 0)));
    const rawMatchId = typeof body?.matchId === 'string' ? body.matchId.trim() : '';
    const matchId =
      rawMatchId && rawMatchId.length <= 64 && /^[a-zA-Z0-9_-]+$/.test(rawMatchId)
        ? rawMatchId
        : '';

    const rec = store.players[playerId];
    if (!rec) {
      res.status(404).json({ ok: false, error: 'Player not found.' });
      return;
    }
    if (rejectIfBanned(rec, res)) return;

    if (
      matchId &&
      (processedLocalMatchIds.has(matchId) ||
        (rec.matchHistory || []).some((m) => m.id === matchId))
    ) {
      const existingEntry = (rec.matchHistory || []).find((m) => m.id === matchId);
      const topOneId = computeTopOnePlayerId();
      res.json({
        ok: true,
        duplicate: true,
        shardsDelta: existingEntry?.shardsDelta ?? 0,
        xpDelta: existingEntry?.xpDelta ?? 0,
        rankDelta: existingEntry?.rankDelta ?? 0,
        player: toPublicSnapshot(rec, topOneId)
      });
      return;
    }

    if (matchId) {
      processedLocalMatchIds.add(matchId);
      if (processedLocalMatchIds.size > 2000) {
        const oldest = processedLocalMatchIds.values().next().value;
        if (oldest) processedLocalMatchIds.delete(oldest);
      }
    }

    rec.dailyQuests = defaultDailyQuests(rec.dailyQuests);
    rec.dailyQuests.piecesCaptured += piecesCaptured;

    const now = Date.now();
    let shardsDelta = 0;
    let xpDelta = 0;
    let rankDelta = 0;

    if (mode === 'ai') {
      rec.gamesPlayed += 1;
      rec.dailyQuests.matchesPlayed += 1;
      const hasBooster = (rec.doubleRewardUntil || 0) > now;
      const aiWinBase = getEffectiveLiveConfig().aiWinShards;
      if (result === 'win') {
        rec.wins += 1;
        rec.dailyQuests.aiWins += 1;
        rec.dailyQuests.totalWins = Math.max((rec.dailyQuests.totalWins || 0) + 1, rec.dailyQuests.aiWins + rec.dailyQuests.onlineWins);
        shardsDelta = hasBooster ? aiWinBase * 2 : aiWinBase;
        xpDelta = hasBooster ? 70 : 35; // Slower than Online (+120 XP)
        rankDelta = 8; // Slower than Online (+35)
        rec.arcaneShards = (rec.arcaneShards || 0) + shardsDelta;
      } else if (result === 'draw') {
        rec.draws += 1;
        shardsDelta = Math.max(0, Math.floor(aiWinBase / 2));
        xpDelta = 15;
        rankDelta = 2;
        rec.arcaneShards = (rec.arcaneShards || 0) + shardsDelta;
      } else {
        rec.losses += 1;
        shardsDelta = 0; // Lose 0 diamonds vs AI
        xpDelta = 10;
        rankDelta = 0;
      }
      addXpAndComputeLevel(rec, xpDelta, rankDelta);
    } else {
      // Pass & Play: ZERO diamonds and ZERO level/rank progress
      shardsDelta = 0;
      xpDelta = 0;
      rankDelta = 0;
    }

    rec.matchHistory = [
      {
        id: matchId || `mh_${now}_${crypto.randomBytes(2).toString('hex')}`,
        mode,
        result,
        opponentName: mode === 'ai' ? 'Sanctum AI' : 'Pass & Play (Local)',
        shardsDelta,
        xpDelta,
        rankDelta,
        boardTheme: rec.equippedBoardTheme || 'obsidian',
        timestamp: now
      },
      ...(rec.matchHistory || [])
    ].slice(0, 20);

    rec.lastSeen = now;
    livePresence.set(playerId, now);
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId });
    res.json({
      ok: true,
      shardsDelta,
      xpDelta,
      rankDelta,
      player: toPublicSnapshot(rec, topOneId)
    });
  });

  // Authoritative Store Purchase Route (All 10 Cosmetic Categories + Consumables)
  app.post('/api/store/purchase', (req, res) => {
    const body = req.body as {
      playerId?: unknown;
      category?: unknown;
      itemId?: unknown;
    };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const category = typeof body?.category === 'string' ? body.category.trim() : '';
    const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';

    const rec = store.players[playerId];
    if (!rec) {
      res.status(404).json({ ok: false, error: 'Player account not found.' });
      return;
    }
    if (rejectIfBanned(rec, res)) return;

    // Handle Consumables ('rank_shield' / 'double_booster')
    if (category === 'consumable') {
      if (itemId !== 'rank_shield' && itemId !== 'double_booster') {
        res.status(400).json({ ok: false, error: 'Unknown consumable item.' });
        return;
      }
      const catalogKey = `consumable:${itemId}`;
      const cost = getEffectiveCost(catalogKey);
      const currentBalance = rec.arcaneShards || 0;
      if (currentBalance < cost) {
        res.status(400).json({
          ok: false,
          insufficientFunds: true,
          required: cost,
          balance: currentBalance,
          error: `Insufficient gems! Need ${cost.toLocaleString()} 💎 (you have ${currentBalance.toLocaleString()} 💎).`
        });
        return;
      }
      rec.arcaneShards = currentBalance - cost;
      if (itemId === 'rank_shield') {
        rec.rankShields = (rec.rankShields || 0) + 1;
      } else {
        rec.doubleRewardUntil = Math.max(Date.now(), rec.doubleRewardUntil || 0) + 2 * 60 * 60 * 1000;
      }
      rec.lastSeen = Date.now();
      livePresence.set(playerId, Date.now());
      recordPurchaseLog(
        rec,
        'consumable',
        itemId,
        SERVER_CATALOG[catalogKey]?.name || itemId,
        cost
      );
      saveStore();

      const topOneId = computeTopOnePlayerId();
      broadcastSseEvent('players_updated', { playerId });
      res.json({
        ok: true,
        purchased: true,
        cost,
        player: toPublicSnapshot(rec, topOneId)
      });
      return;
    }

    // Allow unequipping tacticalAbility cleanly without charge
    if (category === 'tacticalAbility' && itemId === '') {
      rec.equippedTacticalAbility = '';
      rec.lastSeen = Date.now();
      livePresence.set(playerId, Date.now());
      saveStore();
      const topOneId = computeTopOnePlayerId();
      broadcastSseEvent('players_updated', { playerId });
      res.json({
        ok: true,
        purchased: false,
        cost: 0,
        player: toPublicSnapshot(rec, topOneId)
      });
      return;
    }

    // Handle Cosmetics & Tactical Abilities across all categories
    if (!(category in VALID_ITEM_IDS)) {
      res.status(400).json({ ok: false, error: 'Unknown cosmetic category.' });
      return;
    }
    const typedCat = category as GiftItemSpec['category'];
    if (!VALID_ITEM_IDS[typedCat].has(itemId)) {
      res.status(404).json({ ok: false, error: 'Cosmetic item not found.' });
      return;
    }

    const liveCfg = getEffectiveLiveConfig();
    if (typedCat === 'tacticalAbility' && liveCfg.disabledAbilities.includes(itemId)) {
      res.status(403).json({
        ok: false,
        error: 'This tactical ability is currently disabled by the Administrator.'
      });
      return;
    }

    const fieldMap: Record<
      GiftItemSpec['category'],
      { unlocked: keyof ServerPlayerRecord; equipped: keyof ServerPlayerRecord }
    > = {
      title: { unlocked: 'unlockedTitles', equipped: 'equippedTitle' },
      frame: { unlocked: 'unlockedFrames', equipped: 'equippedFrame' },
      banner: { unlocked: 'unlockedBanners', equipped: 'equippedBanner' },
      boardTheme: { unlocked: 'unlockedBoardThemes', equipped: 'equippedBoardTheme' },
      captureFx: { unlocked: 'unlockedCaptureFx', equipped: 'activeCaptureFx' },
      royalAura: { unlocked: 'unlockedRoyalAuras', equipped: 'activeRoyalAura' },
      pedestal: { unlocked: 'unlockedPedestals', equipped: 'activePedestal' },
      moveHighlight: { unlocked: 'unlockedMoveHighlights', equipped: 'activeMoveHighlight' },
      reactionPack: { unlocked: 'unlockedReactionPacks', equipped: 'activeReactionPack' },
      showcaseCard: { unlocked: 'unlockedShowcaseCards', equipped: 'activeShowcaseCard' },
      moveTrail: { unlocked: 'unlockedMoveTrails', equipped: 'activeMoveTrail' },
      tacticalAbility: { unlocked: 'unlockedTacticalAbilities', equipped: 'equippedTacticalAbility' }
    };

    const keys = fieldMap[typedCat];
    const unlockedList = (rec[keys.unlocked] as string[]) || [];
    const catalogKey = `${typedCat}:${itemId}`;
    const meta = SERVER_CATALOG[catalogKey] || { name: itemId, cost: 0 };
    const effectiveCost = getEffectiveCost(catalogKey, meta.cost);
    const alreadyUnlocked =
      unlockedList.includes(itemId) || (typedCat !== 'tacticalAbility' && effectiveCost === 0);

    let deducted = 0;
    if (!alreadyUnlocked) {
      const reasons: string[] = [];
      const winRate = rec.gamesPlayed > 0 ? Math.round((rec.wins / rec.gamesPlayed) * 100) : 0;
      if (meta.requiredTitleId && !rec.unlockedTitles.includes(meta.requiredTitleId)) {
        reasons.push(`Requires Title: ${SERVER_CATALOG[`title:${meta.requiredTitleId}`]?.name || meta.requiredTitleId}`);
      }
      if (meta.minWins && rec.wins < meta.minWins) {
        reasons.push(`${rec.wins}/${meta.minWins} Wins`);
      }
      if (meta.minGames && rec.gamesPlayed < meta.minGames) {
        reasons.push(`${rec.gamesPlayed}/${meta.minGames} Games`);
      }
      if (meta.minWinRate && winRate < meta.minWinRate) {
        reasons.push(`${winRate}%/${meta.minWinRate}% Win Rate`);
      }

      if (reasons.length > 0) {
        res.status(400).json({
          ok: false,
          error: `Requirements not met: ${reasons.join(' • ')}`
        });
        return;
      }

      const currentBalance = rec.arcaneShards || 0;
      if (currentBalance < effectiveCost) {
        res.status(400).json({
          ok: false,
          insufficientFunds: true,
          required: effectiveCost,
          balance: currentBalance,
          error: `Insufficient gems! Need ${effectiveCost.toLocaleString()} 💎 (you have ${currentBalance.toLocaleString()} 💎).`
        });
        return;
      }

      rec.arcaneShards = currentBalance - effectiveCost;
      unlockedList.push(itemId);
      deducted = effectiveCost;
      recordPurchaseLog(rec, typedCat, itemId, meta.name, effectiveCost);
    }

    (rec[keys.equipped] as string) = itemId;
    rec.lastSeen = Date.now();
    livePresence.set(playerId, Date.now());
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId });
    res.json({
      ok: true,
      purchased: deducted > 0,
      cost: deducted,
      player: toPublicSnapshot(rec, topOneId)
    });
  });

  app.post('/api/players/reward-ad', (req, res) => {
    const body = req.body as { playerId?: unknown };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const rec = store.players[playerId];
    if (!rec) {
      res.status(404).json({ ok: false, error: 'Player not found.' });
      return;
    }
    if (rejectIfBanned(rec, res)) return;
    const rewardAmount = getEffectiveLiveConfig().rewardedAdShards;
    rec.arcaneShards = (rec.arcaneShards || 0) + rewardAmount;
    rec.lastSeen = Date.now();
    livePresence.set(playerId, Date.now());
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId });
    res.json({ ok: true, amount: rewardAmount, player: toPublicSnapshot(rec, topOneId) });
  });

  app.post('/api/store/crate', (req, res) => {
    const body = req.body as { playerId?: unknown; tier?: unknown };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const tier =
      body?.tier === 'legendary'
        ? 'legendary'
        : body?.tier === 'golden'
        ? 'golden'
        : 'silver';

    const rec = store.players[playerId];
    if (!rec) {
      res.status(404).json({ ok: false, error: 'Player not found.' });
      return;
    }
    if (rejectIfBanned(rec, res)) return;

    const cost = getEffectiveCost(`crate:${tier}`, CRATE_COSTS[tier]);
    if ((rec.arcaneShards || 0) < cost) {
      res.status(400).json({
        ok: false,
        insufficientFunds: true,
        required: cost,
        balance: rec.arcaneShards || 0,
        error: `Insufficient gems! Requires ${cost.toLocaleString()} 💎.`
      });
      return;
    }

    rec.arcaneShards -= cost;
    recordPurchaseLog(
      rec,
      'crate',
      tier,
      SERVER_CATALOG[`crate:${tier}`]?.name || `${tier} crate`,
      cost
    );

    // Pick weighted mystery reward
    const roll = Math.random();
    let rewardType: 'shards' | 'shield' | 'booster' | 'cosmetic' = 'shards';
    let rewardLabel = '';
    let rewardEmoji = '💎';
    let shardsWon = 0;
    let grantedItem: GiftItemSpec | null = null;

    if (tier === 'silver') {
      if (roll < 0.45) {
        shardsWon = 180 + Math.floor(Math.random() * 240);
        rec.arcaneShards += shardsWon;
        rewardType = 'shards';
        rewardLabel = `+${shardsWon} Arcane Shards 💎`;
      } else if (roll < 0.72) {
        rec.rankShields = (rec.rankShields || 0) + 1;
        rewardType = 'shield';
        rewardEmoji = '🛡️';
        rewardLabel = '+1 Rank Protection Shield';
      } else if (roll < 0.9) {
        rec.doubleRewardUntil = Math.max(Date.now(), rec.doubleRewardUntil || 0) + 60 * 60 * 1000;
        rewardType = 'booster';
        rewardEmoji = '⚡';
        rewardLabel = '1h 2x XP & Diamond Booster';
      } else {
        grantedItem = { category: 'reactionPack', itemId: 'royal_tactician_pack' };
      }
    } else if (tier === 'golden') {
      if (roll < 0.35) {
        shardsWon = 550 + Math.floor(Math.random() * 650);
        rec.arcaneShards += shardsWon;
        rewardType = 'shards';
        rewardLabel = `+${shardsWon.toLocaleString()} Arcane Shards 💎`;
      } else if (roll < 0.55) {
        rec.rankShields = (rec.rankShields || 0) + 2;
        rewardType = 'shield';
        rewardEmoji = '🛡️';
        rewardLabel = '+2 Rank Protection Shields';
      } else if (roll < 0.75) {
        const pool: GiftItemSpec[] = [
          { category: 'captureFx', itemId: 'ember_vortex' },
          { category: 'moveHighlight', itemId: 'prism_beacon' },
          { category: 'pedestal', itemId: 'gilded_marble_plinth' },
          { category: 'showcaseCard', itemId: 'obsidian_knight_card' },
          { category: 'moveTrail', itemId: 'ember_sparks' }
        ];
        grantedItem = pool[Math.floor(Math.random() * pool.length)];
      } else {
        const pool: GiftItemSpec[] = [
          { category: 'banner', itemId: 'royal_crimson' },
          { category: 'boardTheme', itemId: 'emerald_sanctum' },
          { category: 'frame', itemId: 'gold_laurel' }
        ];
        grantedItem = pool[Math.floor(Math.random() * pool.length)];
      }
    } else {
      // Legendary Crate
      if (roll < 0.3) {
        shardsWon = 1400 + Math.floor(Math.random() * 1800);
        rec.arcaneShards += shardsWon;
        rewardType = 'shards';
        rewardLabel = `+${shardsWon.toLocaleString()} Jackpot Shards 💎`;
      } else if (roll < 0.55) {
        const pool: GiftItemSpec[] = [
          { category: 'captureFx', itemId: 'celestial_shatter' },
          { category: 'royalAura', itemId: 'solar_sovereign' },
          { category: 'pedestal', itemId: 'imperial_ivory_altar' },
          { category: 'moveHighlight', itemId: 'celestial_glyph' },
          { category: 'showcaseCard', itemId: 'eclipse_immortal_card' },
          { category: 'reactionPack', itemId: 'mythic_dominion_pack' },
          { category: 'moveTrail', itemId: 'lightning_gold_sparks' }
        ];
        grantedItem = pool[Math.floor(Math.random() * pool.length)];
      } else {
        const pool: GiftItemSpec[] = [
          { category: 'boardTheme', itemId: 'desert_sandstone' },
          { category: 'banner', itemId: 'desert_mirage' },
          { category: 'frame', itemId: 'crimson_spark' },
          { category: 'boardTheme', itemId: 'amethyst_void' }
        ];
        grantedItem = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    if (grantedItem) {
      rewardType = 'cosmetic';
      rewardEmoji = '🎁';
      const applyUnlock = (list: string[], id: string, duplicateShards: number) => {
        if (list.includes(id)) {
          shardsWon = duplicateShards;
          rec.arcaneShards += duplicateShards;
          rewardLabel = `Duplicate Bonus: +${duplicateShards.toLocaleString()} 💎 (${id})`;
        } else {
          list.push(id);
          rewardLabel = `Unlocked Relic: ${id.replace(/_/g, ' ')}`;
        }
      };
      if (grantedItem.category === 'boardTheme') applyUnlock(rec.unlockedBoardThemes, grantedItem.itemId, 600);
      else if (grantedItem.category === 'banner') applyUnlock(rec.unlockedBanners, grantedItem.itemId, 500);
      else if (grantedItem.category === 'frame') applyUnlock(rec.unlockedFrames, grantedItem.itemId, 550);
      else if (grantedItem.category === 'captureFx') applyUnlock(rec.unlockedCaptureFx, grantedItem.itemId, 450);
      else if (grantedItem.category === 'royalAura') applyUnlock(rec.unlockedRoyalAuras, grantedItem.itemId, 500);
      else if (grantedItem.category === 'pedestal') applyUnlock(rec.unlockedPedestals, grantedItem.itemId, 500);
      else if (grantedItem.category === 'moveHighlight') applyUnlock(rec.unlockedMoveHighlights, grantedItem.itemId, 400);
      else if (grantedItem.category === 'reactionPack') applyUnlock(rec.unlockedReactionPacks, grantedItem.itemId, 350);
      else if (grantedItem.category === 'showcaseCard') applyUnlock(rec.unlockedShowcaseCards, grantedItem.itemId, 450);
      else if (grantedItem.category === 'moveTrail') applyUnlock(rec.unlockedMoveTrails, grantedItem.itemId, 420);
    }

    rec.lastSeen = Date.now();
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId });
    res.json({
      ok: true,
      reward: { type: rewardType, label: rewardLabel, emoji: rewardEmoji, shardsWon, grantedItem },
      player: toPublicSnapshot(rec, topOneId)
    });
  });

  app.post('/api/quests/claim', (req, res) => {
    const body = req.body as { playerId?: unknown; questId?: unknown };
    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const questId = typeof body?.questId === 'string' ? body.questId.trim() : '';

    const rec = store.players[playerId];
    if (!rec) {
      res.status(404).json({ ok: false, error: 'Player not found.' });
      return;
    }
    if (rejectIfBanned(rec, res)) return;

    rec.dailyQuests = defaultDailyQuests(rec.dailyQuests);
    if (rec.dailyQuests.claimedIds.includes(questId)) {
      res.status(409).json({ ok: false, error: 'Daily quest already claimed today.' });
      return;
    }

    const totalDailyWins = Math.max(
      rec.dailyQuests.totalWins || 0,
      (rec.dailyQuests.aiWins || 0) + (rec.dailyQuests.onlineWins || 0)
    );
    const QUEST_RULES: Record<string, { target: number; value: number; reward: number }> = {
      play_2_matches: { target: 2, value: rec.dailyQuests.matchesPlayed, reward: 35 },
      win_1_ai: { target: 1, value: rec.dailyQuests.aiWins, reward: 45 },
      win_1_online: { target: 1, value: rec.dailyQuests.onlineWins, reward: 120 },
      capture_10_pieces: { target: 10, value: rec.dailyQuests.piecesCaptured, reward: 50 },
      win_3_total: { target: 3, value: totalDailyWins, reward: 90 },
      play_5_matches: { target: 5, value: rec.dailyQuests.matchesPlayed, reward: 100 },
      capture_25_pieces: { target: 25, value: rec.dailyQuests.piecesCaptured, reward: 110 }
    };

    const q = QUEST_RULES[questId];
    if (!q) {
      res.status(400).json({ ok: false, error: 'Unknown daily quest.' });
      return;
    }
    if (q.value < q.target) {
      res.status(400).json({ ok: false, error: 'Quest requirements not yet reached.' });
      return;
    }

    rec.dailyQuests.claimedIds.push(questId);
    rec.arcaneShards = (rec.arcaneShards || 0) + q.reward;
    addXpAndComputeLevel(rec, 25, 0);
    rec.lastSeen = Date.now();
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId });
    res.json({ ok: true, rewardShards: q.reward, player: toPublicSnapshot(rec, topOneId) });
  });

  // --- Admin Auth Routes ---

  app.get('/api/admin/status', (req, res) => {
    const envCreds = getEnvAdminCredentials();
    const configured = Boolean(envCreds || store.adminCreds);
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = verifyAdminToken(token);

    if (verified && envCreds) {
      ensureAdminPlayerRecord(envCreds.username);
    } else if (verified && store.adminCreds) {
      ensureAdminPlayerRecord(store.adminCreds.username);
    }

    res.json({
      configured,
      envManaged: Boolean(envCreds),
      authenticated: Boolean(verified),
      adminUsername: verified ? verified.username : undefined
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envCreds = getEnvAdminCredentials();
    if (envCreds || store.adminCreds) {
      res.status(409).json({
        ok: false,
        error: 'Admin credentials are already configured. Please sign in.'
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password.trim() : '';

    if (username.length < 3 || username.length > 32) {
      res.status(400).json({ ok: false, error: 'Admin username must be 3 to 32 characters.' });
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Admin password must be at least 4 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);
    store.adminCreds = {
      username,
      salt,
      hash,
      claimedAt: Date.now()
    };
    ensureAdminPlayerRecord(username);
    saveStore();

    const token = issueAdminToken(username);
    res.json({ ok: true, token, adminUsername: username });
  });

  app.post('/api/admin/login', (req, res) => {
    const envCreds = getEnvAdminCredentials();
    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password.trim() : '';

    if (!username || !password) {
      res.status(400).json({ ok: false, error: 'Username and password are required.' });
      return;
    }

    if (envCreds) {
      const userMatch = safeEqualStrings(username.toLowerCase(), envCreds.username.toLowerCase());
      const passMatch = safeEqualStrings(password, envCreds.password);
      if (!userMatch || !passMatch) {
        res.status(401).json({ ok: false, error: 'Invalid admin credentials.' });
        return;
      }
      ensureAdminPlayerRecord(envCreds.username);
      const token = issueAdminToken(envCreds.username);
      res.json({ ok: true, token, adminUsername: envCreds.username });
      return;
    }

    if (!store.adminCreds) {
      res.status(409).json({ ok: false, error: 'Admin account not claimed yet.' });
      return;
    }

    const userMatch = safeEqualStrings(
      username.toLowerCase(),
      store.adminCreds.username.toLowerCase()
    );
    const computedHash = hashPasswordScrypt(password, store.adminCreds.salt);
    const passMatch = safeEqualStrings(computedHash, store.adminCreds.hash);

    if (!userMatch || !passMatch) {
      res.status(401).json({ ok: false, error: 'Invalid admin username or password.' });
      return;
    }

    ensureAdminPlayerRecord(store.adminCreds.username);
    const token = issueAdminToken(store.adminCreds.username);
    res.json({ ok: true, token, adminUsername: store.adminCreds.username });
  });

  // --- Protected Admin Directory & Gift Routes ---

  app.get('/api/admin/players', requireAdminAuth, (req, res) => {
    const adminUsername = (req as Request & { adminUser?: string }).adminUser || 'Admin';
    const adminRecord = ensureAdminPlayerRecord(adminUsername);
    const topOneId = computeTopOnePlayerId();

    const allPlayers = Object.values(store.players)
      .sort((a, b) => {
        if (a.playerId === adminRecord.playerId || a.isAdminAccount) return -1;
        if (b.playerId === adminRecord.playerId || b.isAdminAccount) return 1;
        return (b.lastSeen || b.createdAt) - (a.lastSeen || a.createdAt);
      })
      .map((p) => toPublicSnapshot(p, topOneId));

    res.json({
      ok: true,
      adminUsername,
      adminPlayerId: adminRecord.playerId,
      players: allPlayers,
      giftBatches: store.giftBatches.slice(-100).reverse(),
      purchaseLogs: (store.purchaseLogs || []).slice(-150).reverse(),
      liveConfig: getEffectiveLiveConfig(),
      latestBroadcastAlert: store.latestBroadcastAlert || null
    });
  });

  app.get('/api/admin/purchases', requireAdminAuth, (_req, res) => {
    res.json({
      ok: true,
      purchaseLogs: (store.purchaseLogs || []).slice(-200).reverse()
    });
  });

  app.post('/api/admin/config', requireAdminAuth, (req, res) => {
    const body = req.body as {
      onlineEntryFee?: unknown;
      onlineWinPot?: unknown;
      aiWinShards?: unknown;
      rewardedAdShards?: unknown;
      captureEnergyPerKill?: unknown;
      kingClashEnabled?: unknown;
      disabledAbilities?: unknown;
      liveEvent?: Partial<LiveEventBanner> | null;
      publishLiveUpdate?: unknown;
      itemPriceOverrides?: Record<string, unknown>;
    };

    const current = getEffectiveLiveConfig();
    const nextOverrides: Record<string, number> = { ...current.itemPriceOverrides };

    if (body?.itemPriceOverrides && typeof body.itemPriceOverrides === 'object') {
      for (const [key, rawVal] of Object.entries(body.itemPriceOverrides)) {
        if (!(key in SERVER_CATALOG)) continue;
        if (rawVal === null || rawVal === '') {
          delete nextOverrides[key];
        } else {
          const num = Number(rawVal);
          if (Number.isFinite(num) && num >= 0) {
            nextOverrides[key] = Math.min(1000000, Math.floor(num));
          }
        }
      }
    }

    const nextLiveEvent: LiveEventBanner =
      body?.liveEvent && typeof body.liveEvent === 'object'
        ? {
            id:
              typeof body.liveEvent.id === 'string' && body.liveEvent.id.trim()
                ? body.liveEvent.id.trim().slice(0, 48)
                : `evt_${Date.now().toString(36)}`,
            title: typeof body.liveEvent.title === 'string' ? body.liveEvent.title.trim().slice(0, 100) : '',
            subtitle:
              typeof body.liveEvent.subtitle === 'string' ? body.liveEvent.subtitle.trim().slice(0, 180) : '',
            active: Boolean(body.liveEvent.active),
            updatedAt: Date.now()
          }
        : current.liveEvent;

    const updated = normalizeLiveConfig({
      itemPriceOverrides: nextOverrides,
      onlineEntryFee:
        body?.onlineEntryFee !== undefined ? Number(body.onlineEntryFee) : current.onlineEntryFee,
      onlineWinPot:
        body?.onlineWinPot !== undefined ? Number(body.onlineWinPot) : current.onlineWinPot,
      aiWinShards:
        body?.aiWinShards !== undefined ? Number(body.aiWinShards) : current.aiWinShards,
      rewardedAdShards:
        body?.rewardedAdShards !== undefined
          ? Number(body.rewardedAdShards)
          : current.rewardedAdShards,
      captureEnergyPerKill:
        body?.captureEnergyPerKill !== undefined
          ? Number(body.captureEnergyPerKill)
          : current.captureEnergyPerKill,
      kingClashEnabled:
        body?.kingClashEnabled !== undefined
          ? Boolean(body.kingClashEnabled)
          : current.kingClashEnabled,
      disabledAbilities: Array.isArray(body?.disabledAbilities)
        ? body.disabledAbilities
        : current.disabledAbilities,
      liveEvent: nextLiveEvent,
      liveUpdateNonce: body?.publishLiveUpdate ? current.liveUpdateNonce + 1 : current.liveUpdateNonce
    });

    store.liveConfig = updated;
    saveStore();
    broadcastSseEvent('live_config_updated', updated);
    if (body?.publishLiveUpdate) {
      broadcastSseEvent('app_version_updated', {
        buildId: SERVER_BUILD_ID,
        liveUpdateNonce: updated.liveUpdateNonce,
        forceRefresh: false
      });
    }
    res.json({ ok: true, liveConfig: updated });
  });

  app.post('/api/admin/publish-update', requireAdminAuth, (req, res) => {
    const body = req.body as { forceRefresh?: unknown };
    const current = getEffectiveLiveConfig();
    const updated = normalizeLiveConfig({
      ...current,
      liveUpdateNonce: current.liveUpdateNonce + 1
    });
    store.liveConfig = updated;
    saveStore();
    broadcastSseEvent('live_config_updated', updated);
    broadcastSseEvent('app_version_updated', {
      buildId: SERVER_BUILD_ID,
      liveUpdateNonce: updated.liveUpdateNonce,
      forceRefresh: Boolean(body?.forceRefresh)
    });
    res.json({
      ok: true,
      buildId: SERVER_BUILD_ID,
      liveConfig: updated
    });
  });

  app.post('/api/admin/ban', requireAdminAuth, (req, res) => {
    const body = req.body as {
      targetPlayerId?: unknown;
      banned?: unknown;
      reason?: unknown;
    };
    const targetPlayerId =
      typeof body?.targetPlayerId === 'string' ? body.targetPlayerId.trim() : '';
    const target = store.players[targetPlayerId];
    if (!target) {
      res.status(404).json({ ok: false, error: 'Target player not found.' });
      return;
    }
    if (target.isAdminAccount) {
      res.status(400).json({ ok: false, error: 'Cannot ban the Administrator account.' });
      return;
    }
    const nextBanned = Boolean(body?.banned);
    const reason =
      typeof body?.reason === 'string' ? body.reason.trim().slice(0, 180) : '';

    target.isBanned = nextBanned;
    target.bannedReason = nextBanned ? reason : '';
    target.bannedAt = nextBanned ? Date.now() : 0;
    if (nextBanned) {
      livePresence.delete(target.playerId);
    }
    saveStore();

    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('player_ban_updated', {
      playerId: target.playerId,
      isBanned: target.isBanned,
      bannedReason: target.bannedReason || ''
    });
    broadcastSseEvent('players_updated', { playerId: target.playerId });
    broadcastSseEvent('presence_updated', { playerId: target.playerId, online: false });

    res.json({ ok: true, player: toPublicSnapshot(target, topOneId) });
  });

  app.post('/api/admin/player-manage', requireAdminAuth, (req, res) => {
    const body = req.body as {
      targetPlayerId?: unknown;
      setShards?: unknown;
      deltaShards?: unknown;
      level?: unknown;
      rankPoints?: unknown;
      resetStats?: unknown;
      adminRoyalBadge?: unknown;
    };
    const targetPlayerId =
      typeof body?.targetPlayerId === 'string' ? body.targetPlayerId.trim() : '';
    const target = store.players[targetPlayerId];
    if (!target) {
      res.status(404).json({ ok: false, error: 'Target player not found.' });
      return;
    }

    if (body?.setShards !== undefined && body.setShards !== null && body.setShards !== '') {
      const val = Number(body.setShards);
      if (Number.isFinite(val) && val >= 0) {
        target.arcaneShards = Math.min(10000000, Math.floor(val));
        target.pendingShardsDelta = 0;
      }
    } else if (body?.deltaShards !== undefined && body.deltaShards !== null && body.deltaShards !== '') {
      const d = Number(body.deltaShards);
      if (Number.isFinite(d)) {
        target.arcaneShards = Math.max(0, Math.min(10000000, (target.arcaneShards || 0) + Math.floor(d)));
      }
    }

    if (body?.level !== undefined && body.level !== null && body.level !== '') {
      const lvl = Number(body.level);
      if (Number.isFinite(lvl) && lvl >= 1) {
        target.level = Math.min(999, Math.floor(lvl));
      }
    }
    if (body?.rankPoints !== undefined && body.rankPoints !== null && body.rankPoints !== '') {
      const rp = Number(body.rankPoints);
      if (Number.isFinite(rp) && rp >= 0) {
        target.rankPoints = Math.min(1000000, Math.floor(rp));
      }
    }
    if (body?.resetStats === true) {
      target.wins = 0;
      target.losses = 0;
      target.draws = 0;
      target.gamesPlayed = 0;
    }
    if (
      body?.adminRoyalBadge === '' ||
      body?.adminRoyalBadge === 'royal_cup' ||
      body?.adminRoyalBadge === 'imperial_seal'
    ) {
      target.adminRoyalBadge = body.adminRoyalBadge;
    }

    saveStore();
    const topOneId = computeTopOnePlayerId();
    broadcastSseEvent('players_updated', { playerId: target.playerId });
    res.json({ ok: true, player: toPublicSnapshot(target, topOneId) });
  });

  app.post('/api/admin/broadcast', requireAdminAuth, (req, res) => {
    const adminUsername = (req as Request & { adminUser?: string }).adminUser || 'Admin';
    const body = req.body as { message?: unknown; clear?: unknown };
    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 200) : '';
    const clear = Boolean(body?.clear) || message.length === 0;

    if (clear) {
      store.latestBroadcastAlert = null;
      saveStore();
      broadcastSseEvent('admin_alert', { alert: null });
      res.json({ ok: true, alert: null });
      return;
    }

    const alert: AdminBroadcastAlert = {
      id: `alert_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      message,
      adminUsername,
      createdAt: Date.now()
    };
    store.latestBroadcastAlert = alert;
    saveStore();
    broadcastSseEvent('admin_alert', { alert });
    res.json({ ok: true, alert });
  });

  app.post('/api/admin/gift', requireAdminAuth, (req, res) => {
    const adminUsername = (req as Request & { adminUser?: string }).adminUser || 'Admin';
    const body = req.body as {
      targetPlayerId?: unknown;
      shardsDelta?: unknown;
      items?: unknown;
      grantAdminBadge?: unknown;
      adminNote?: unknown;
    };

    const targetPlayerId =
      typeof body?.targetPlayerId === 'string' ? body.targetPlayerId.trim() : '';
    const targetPlayer = store.players[targetPlayerId];
    if (!targetPlayer) {
      res.status(404).json({ ok: false, error: 'Target player not found.' });
      return;
    }

    const rawShards = Number(body?.shardsDelta ?? 0);
    const shardsDelta = Number.isFinite(rawShards)
      ? Math.max(0, Math.min(10000000, Math.floor(rawShards)))
      : 0;

    const validItems: GiftItemSpec[] = [];
    if (Array.isArray(body?.items)) {
      for (const entry of body.items) {
        if (
          entry &&
          typeof entry === 'object' &&
          typeof (entry as GiftItemSpec).category === 'string' &&
          typeof (entry as GiftItemSpec).itemId === 'string'
        ) {
          const cat = (entry as GiftItemSpec).category;
          const itemId = (entry as GiftItemSpec).itemId;
          if (cat in VALID_ITEM_IDS && VALID_ITEM_IDS[cat].has(itemId)) {
            if (!validItems.some((v) => v.category === cat && v.itemId === itemId)) {
              validItems.push({ category: cat, itemId });
            }
          }
        }
      }
    }

    const grantAdminBadge =
      body?.grantAdminBadge === 'royal_cup' || body?.grantAdminBadge === 'imperial_seal'
        ? body.grantAdminBadge
        : '';

    if (shardsDelta === 0 && validItems.length === 0 && !grantAdminBadge) {
      res.status(400).json({
        ok: false,
        error: 'Please enter an amount of Shards, select an item, or attach the Admin Royal Crest.'
      });
      return;
    }

    const adminNote =
      typeof body?.adminNote === 'string' ? body.adminNote.trim().slice(0, 180) : '';

    // Apply shards, exclusive Admin Medal, and unlock all gifted items directly on server record
    targetPlayer.arcaneShards = (targetPlayer.arcaneShards || 0) + shardsDelta;
    targetPlayer.pendingShardsDelta = (targetPlayer.pendingShardsDelta || 0) + shardsDelta;
    if (grantAdminBadge) {
      targetPlayer.adminRoyalBadge = grantAdminBadge;
    }

    for (const item of validItems) {
      if (item.category === 'boardTheme') {
        if (!targetPlayer.unlockedBoardThemes.includes(item.itemId)) {
          targetPlayer.unlockedBoardThemes.push(item.itemId);
        }
      } else if (item.category === 'banner') {
        if (!targetPlayer.unlockedBanners.includes(item.itemId)) {
          targetPlayer.unlockedBanners.push(item.itemId);
        }
      } else if (item.category === 'title') {
        if (!targetPlayer.unlockedTitles.includes(item.itemId)) {
          targetPlayer.unlockedTitles.push(item.itemId);
        }
      } else if (item.category === 'frame') {
        if (!targetPlayer.unlockedFrames.includes(item.itemId)) {
          targetPlayer.unlockedFrames.push(item.itemId);
        }
      } else if (item.category === 'captureFx') {
        if (!targetPlayer.unlockedCaptureFx.includes(item.itemId)) {
          targetPlayer.unlockedCaptureFx.push(item.itemId);
        }
      } else if (item.category === 'royalAura') {
        if (!targetPlayer.unlockedRoyalAuras.includes(item.itemId)) {
          targetPlayer.unlockedRoyalAuras.push(item.itemId);
        }
      } else if (item.category === 'pedestal') {
        if (!targetPlayer.unlockedPedestals.includes(item.itemId)) {
          targetPlayer.unlockedPedestals.push(item.itemId);
        }
      } else if (item.category === 'moveHighlight') {
        if (!targetPlayer.unlockedMoveHighlights.includes(item.itemId)) {
          targetPlayer.unlockedMoveHighlights.push(item.itemId);
        }
      } else if (item.category === 'reactionPack') {
        if (!targetPlayer.unlockedReactionPacks.includes(item.itemId)) {
          targetPlayer.unlockedReactionPacks.push(item.itemId);
        }
      } else if (item.category === 'showcaseCard') {
        if (!targetPlayer.unlockedShowcaseCards.includes(item.itemId)) {
          targetPlayer.unlockedShowcaseCards.push(item.itemId);
        }
      } else if (item.category === 'moveTrail') {
        if (!targetPlayer.unlockedMoveTrails.includes(item.itemId)) {
          targetPlayer.unlockedMoveTrails.push(item.itemId);
        }
      } else if (item.category === 'tacticalAbility') {
        if (!targetPlayer.unlockedTacticalAbilities.includes(item.itemId)) {
          targetPlayer.unlockedTacticalAbilities.push(item.itemId);
        }
      }
    }

    const batch: GiftBatch = {
      batchId: `gift_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      targetPlayerId: targetPlayer.playerId,
      targetUsername: targetPlayer.username,
      adminUsername,
      shardsDelta,
      items: validItems,
      grantAdminBadge: grantAdminBadge || undefined,
      adminNote,
      createdAt: Date.now(),
      acknowledged: false,
      liked: false,
      playerReply: '',
      acknowledgedAt: null
    };

    store.giftBatches.push(batch);
    if (store.giftBatches.length > 500) {
      store.giftBatches = store.giftBatches.slice(-500);
    }
    saveStore();

    broadcastSseEvent('gift_sent', {
      targetPlayerId: targetPlayer.playerId,
      targetUsername: targetPlayer.username,
      batch
    });
    broadcastSseEvent('players_updated', { playerId: targetPlayer.playerId });

    const topOneId = computeTopOnePlayerId();
    res.json({ ok: true, batch, player: toPublicSnapshot(targetPlayer, topOneId) });
  });

  // --- Player Sync & One-Time Gift Reception Routes ---

  app.post('/api/players/sync', (req, res) => {
    const incoming = sanitizePlayerInput(req.body as Partial<ServerPlayerRecord>);
    if (!incoming) {
      res.status(400).json({ ok: false, error: 'Invalid player payload.' });
      return;
    }

    const envCreds = getEnvAdminCredentials();
    const activeAdminName = envCreds?.username || store.adminCreds?.username || '';
    const isAdminNamed =
      Boolean(activeAdminName) && incoming.username.toLowerCase() === activeAdminName.toLowerCase();

    const usernameCollision = Object.values(store.players).find(
      (p) => p.playerId !== incoming.playerId && p.username.toLowerCase() === incoming.username.toLowerCase()
    );
    if (usernameCollision) {
      res.status(409).json({
        ok: false,
        errorCode: 'USERNAME_TAKEN',
        error: 'This username is already taken. Please choose another or Sign In.'
      });
      return;
    }

    const existing = store.players[incoming.playerId];
    if (existing) {
      if (rejectIfBanned(existing, res)) return;
      const pendingDelta = Math.max(0, Math.floor(Number(existing.pendingShardsDelta) || 0));
      // Server arcaneShards is authoritative so spent diamonds NEVER revert on reload or reconnect
      const authoritativeShards = Math.max(0, (existing.arcaneShards || 0) + pendingDelta);
      const pickUnlockedOrExisting = (
        candidate: string,
        existingUnlocked: string[],
        fallback: string
      ) => (existingUnlocked.includes(candidate) ? candidate : fallback);

      const merged: ServerPlayerRecord = normalizePlayerRecord({
        ...existing,
        ...incoming,
        username: existing.username,
        passwordHash: existing.passwordHash,
        passwordSalt: existing.passwordSalt,
        isAdminAccount: Boolean(existing.isAdminAccount || isAdminNamed),
        arcaneShards: authoritativeShards,
        level: Math.max(existing.level || 1, incoming.level || 1),
        xp: Math.max(existing.xp || 0, incoming.xp || 0),
        rankPoints: Math.max(existing.rankPoints || 0, incoming.rankPoints || 0),
        wins: Math.max(existing.wins || 0, incoming.wins || 0),
        losses: Math.max(existing.losses || 0, incoming.losses || 0),
        draws: Math.max(existing.draws || 0, incoming.draws || 0),
        gamesPlayed: Math.max(existing.gamesPlayed || 0, incoming.gamesPlayed || 0),
        adminRoyalBadge: existing.adminRoyalBadge || incoming.adminRoyalBadge || '',
        rankShields: Math.max(0, existing.rankShields || 0),
        doubleRewardUntil: Math.max(existing.doubleRewardUntil || 0, incoming.doubleRewardUntil || 0),
        pendingShardsDelta: 0,
        equippedTitle: pickUnlockedOrExisting(incoming.equippedTitle, existing.unlockedTitles, existing.equippedTitle),
        equippedFrame: pickUnlockedOrExisting(incoming.equippedFrame, existing.unlockedFrames, existing.equippedFrame),
        equippedBanner: pickUnlockedOrExisting(incoming.equippedBanner, existing.unlockedBanners, existing.equippedBanner),
        equippedBoardTheme: pickUnlockedOrExisting(incoming.equippedBoardTheme, existing.unlockedBoardThemes, existing.equippedBoardTheme),
        activeCaptureFx: pickUnlockedOrExisting(incoming.activeCaptureFx, existing.unlockedCaptureFx, existing.activeCaptureFx),
        activeRoyalAura: pickUnlockedOrExisting(incoming.activeRoyalAura, existing.unlockedRoyalAuras, existing.activeRoyalAura),
        activePedestal: pickUnlockedOrExisting(incoming.activePedestal, existing.unlockedPedestals, existing.activePedestal),
        activeMoveHighlight: pickUnlockedOrExisting(incoming.activeMoveHighlight, existing.unlockedMoveHighlights, existing.activeMoveHighlight),
        activeReactionPack: pickUnlockedOrExisting(incoming.activeReactionPack, existing.unlockedReactionPacks, existing.activeReactionPack),
        activeShowcaseCard: pickUnlockedOrExisting(incoming.activeShowcaseCard, existing.unlockedShowcaseCards, existing.activeShowcaseCard),
        activeMoveTrail: pickUnlockedOrExisting(incoming.activeMoveTrail, existing.unlockedMoveTrails, existing.activeMoveTrail),
        equippedTacticalAbility:
          incoming.equippedTacticalAbility === ''
            ? ''
            : pickUnlockedOrExisting(
                incoming.equippedTacticalAbility,
                existing.unlockedTacticalAbilities,
                existing.equippedTacticalAbility
              ),
        unlockedTitles: existing.unlockedTitles,
        unlockedFrames: existing.unlockedFrames,
        unlockedBanners: existing.unlockedBanners,
        unlockedBoardThemes: existing.unlockedBoardThemes,
        unlockedCaptureFx: existing.unlockedCaptureFx,
        unlockedRoyalAuras: existing.unlockedRoyalAuras,
        unlockedPedestals: existing.unlockedPedestals,
        unlockedMoveHighlights: existing.unlockedMoveHighlights,
        unlockedReactionPacks: existing.unlockedReactionPacks,
        unlockedShowcaseCards: existing.unlockedShowcaseCards,
        unlockedMoveTrails: existing.unlockedMoveTrails,
        unlockedTacticalAbilities: existing.unlockedTacticalAbilities,
        matchHistory:
          existing.matchHistory.length >= incoming.matchHistory.length
            ? existing.matchHistory
            : incoming.matchHistory,
        lastSeen: Date.now()
      });
      store.players[incoming.playerId] = merged;
    } else {
      const adminPlaceholder = store.players['WIZ-ADMIN'];
      if (isAdminNamed && adminPlaceholder) {
        incoming.isAdminAccount = true;
        const placeholderDelta = Math.max(
          0,
          Math.floor(Number(adminPlaceholder.pendingShardsDelta) || 0),
          (adminPlaceholder.arcaneShards || 0) - 150
        );
        incoming.arcaneShards = incoming.arcaneShards + placeholderDelta;
        incoming.pendingShardsDelta = 0;
        incoming.adminRoyalBadge = adminPlaceholder.adminRoyalBadge || incoming.adminRoyalBadge;
        incoming.unlockedTitles = Array.from(
          new Set([...adminPlaceholder.unlockedTitles, ...incoming.unlockedTitles])
        );
        incoming.unlockedFrames = Array.from(
          new Set([...adminPlaceholder.unlockedFrames, ...incoming.unlockedFrames])
        );
        incoming.unlockedBanners = Array.from(
          new Set([...adminPlaceholder.unlockedBanners, ...incoming.unlockedBanners])
        );
        incoming.unlockedBoardThemes = Array.from(
          new Set([...adminPlaceholder.unlockedBoardThemes, ...incoming.unlockedBoardThemes])
        );
        delete store.players['WIZ-ADMIN'];
      }
      store.players[incoming.playerId] = incoming;
    }

    livePresence.set(incoming.playerId, Date.now());
    saveStore();
    broadcastSseEvent('players_updated', { playerId: incoming.playerId });
    broadcastSseEvent('presence_updated', { playerId: incoming.playerId, online: true });

    const playerRecord = store.players[incoming.playerId];
    const pendingGifts = getPendingGiftsForPlayer(playerRecord.playerId, playerRecord.username);
    const topOneId = computeTopOnePlayerId();
    res.json({
      ok: true,
      player: toPublicSnapshot(playerRecord, topOneId),
      pendingGifts
    });
  });

  app.get('/api/gifts/pending', (req, res) => {
    const playerId = typeof req.query.playerId === 'string' ? req.query.playerId.trim() : '';
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    if (!playerId) {
      res.json({ ok: true, pendingGifts: [] });
      return;
    }
    const pendingGifts = getPendingGiftsForPlayer(playerId, username);
    const topOneId = computeTopOnePlayerId();
    res.json({
      ok: true,
      pendingGifts,
      player: store.players[playerId] ? toPublicSnapshot(store.players[playerId], topOneId) : null
    });
  });

  app.post('/api/gifts/ack', (req, res) => {
    const body = req.body as {
      batchIds?: unknown;
      playerId?: unknown;
      username?: unknown;
      liked?: unknown;
      replyMessage?: unknown;
    };

    const playerId = typeof body?.playerId === 'string' ? body.playerId.trim() : '';
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const batchIds = Array.isArray(body?.batchIds)
      ? body.batchIds.filter((id): id is string => typeof id === 'string')
      : [];
    const liked = Boolean(body?.liked);
    const replyMessage =
      typeof body?.replyMessage === 'string' ? body.replyMessage.trim().slice(0, 180) : '';

    if (!playerId || batchIds.length === 0) {
      res.status(400).json({ ok: false, error: 'Missing playerId or batchIds.' });
      return;
    }

    let updatedCount = 0;
    const now = Date.now();
    for (const batch of store.giftBatches) {
      if (!batchIds.includes(batch.batchId)) continue;
      const matchesRecipient =
        batch.targetPlayerId === playerId ||
        (username && batch.targetUsername.toLowerCase() === username);
      if (!matchesRecipient || batch.acknowledged) continue;

      batch.acknowledged = true;
      batch.liked = liked;
      batch.playerReply = replyMessage;
      batch.acknowledgedAt = now;
      updatedCount += 1;
    }

    if (updatedCount > 0) {
      saveStore();
      broadcastSseEvent('gift_acknowledged', {
        playerId,
        batchIds,
        liked,
        playerReply: replyMessage,
        acknowledgedAt: now
      });
    }

    res.json({ ok: true, updatedCount });
  });

  // --- Vite Dev Middleware or Static Production Build ---
  const distDir = path.join(process.cwd(), 'dist');
  const runningViaTsx = process.execArgv.some((arg) => arg.includes('tsx'));
  const isProd =
    fs.existsSync(distDir) &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      (!runningViaTsx && process.env.npm_lifecycle_event !== 'dev'));

  if (isProd) {
    const staticMiddleware = express.static(distDir, {
      etag: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    });
    app.use('/tches-game', staticMiddleware);
    app.use(staticMiddleware);
    app.use((req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API route not found' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const server = http.createServer(app);
    const vite = await createViteServer({
      base: '/',
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);

    const PORT = Number(process.env.PORT || 3000);
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Chess Royale Server running on http://0.0.0.0:${PORT}`);
    });
    return;
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chess Royale Production Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
