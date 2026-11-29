// =============================================================================
// Chess Royale: Elite Tactics — Online Multiplayer & Persistent Account Service
// Genuine Registered Players (Global Server DB + Real-Time Presence + Escrow)
// =============================================================================
import {
  buildApiUrl,
  getExternalApiBase,
  hasLiveCrossDeviceBackend
} from './backendConfig';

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

export interface UserAccount {
  username: string;
  password: string;
  playerId: string;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  arcaneShards: number;
  level?: number;
  xp?: number;
  rankPoints?: number;
  equippedTitle?: string;
  unlockedTitles?: string[];
  equippedFrame?: string;
  unlockedFrames?: string[];
  equippedBanner?: string;
  unlockedBanners?: string[];
  equippedBoardTheme?: string;
  unlockedBoardThemes?: string[];
  activeCaptureFx?: string;
  unlockedCaptureFx?: string[];
  activeRoyalAura?: string;
  unlockedRoyalAuras?: string[];
  activePedestal?: string;
  unlockedPedestals?: string[];
  activeMoveHighlight?: string;
  unlockedMoveHighlights?: string[];
  activeReactionPack?: string;
  unlockedReactionPacks?: string[];
  activeShowcaseCard?: string;
  unlockedShowcaseCards?: string[];
  activeMoveTrail?: string;
  unlockedMoveTrails?: string[];
  equippedTacticalAbility?: string;
  unlockedTacticalAbilities?: string[];
  rankShields?: number;
  doubleRewardUntil?: number;
  adminRoyalBadge?: string;
  matchHistory?: MatchHistoryEntry[];
  dailyQuests?: DailyQuestProgress;
  isOnline?: boolean;
  isTopOne?: boolean;
  isBanned?: boolean;
  bannedReason?: string;
  createdAt: number;
  lastSeen: number;
}

export type CosmeticRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type CosmeticCategory =
  | 'title'
  | 'frame'
  | 'banner'
  | 'boardTheme'
  | 'captureFx'
  | 'royalAura'
  | 'pedestal'
  | 'moveHighlight'
  | 'reactionPack'
  | 'showcaseCard'
  | 'moveTrail'
  | 'tacticalAbility';

export type ServiceLang = 'en' | 'ar' | 'fr';

export interface CosmeticItem {
  id: string;
  name: string;
  nameAr?: string;
  nameFr?: string;
  subtitle: string;
  subtitleAr?: string;
  subtitleFr?: string;
  rarity: CosmeticRarity;
  cost: number;
  minWins?: number;
  minGames?: number;
  minWinRate?: number;
  requiredTitleId?: string;
  hardRequirementLabel?: string;
  hardRequirementLabelAr?: string;
  hardRequirementLabelFr?: string;
  previewColor?: string;
  secondaryColor?: string;
  emojis?: string[];
  icon?: string;
  requiresTargeting?: boolean;
}

export const BOARD_PRIORITY: Record<string, number> = {
  obsidian: 1,
  emerald_sanctum: 2,
  amethyst_void: 3,
  desert_sandstone: 4,
  sovereign_crown: 5
};

export const PRESTIGE_TITLES: CosmeticItem[] = [
  {
    id: 'auto',
    name: 'Sanctum Rank (Auto)',
    nameAr: 'رتبة الكاتدرائية (تلقائي)',
    nameFr: 'Rang Sanctum (Auto)',
    subtitle: 'Dynamically matches your Level & Shards tier',
    subtitleAr: 'يتغير تلقائياً حسب مستواك ورصيدك من الجواهر',
    subtitleFr: 'S’adapte dynamiquement à votre Niveau et vos Éclats',
    rarity: 'common',
    cost: 0
  },
  {
    id: 'pro',
    name: 'محترف · Pro ⚔️',
    nameAr: 'محترف ⚔️',
    nameFr: 'Pro Tactique ⚔️',
    subtitle: 'Proven Sanctum tactician entering competitive rank',
    subtitleAr: 'مقاتل محترف أثبت جدارته في ساحات الكاتدرائية',
    subtitleFr: 'Tacticien aguerri entrant dans l’arène compétitive',
    rarity: 'rare',
    cost: 800
  },
  {
    id: 'king',
    name: 'الملك · The King 👑',
    nameAr: 'الملك 👑',
    nameFr: 'Le Roi 👑',
    subtitle: 'Crowned sovereign of calculated cathedral battles',
    subtitleAr: 'سيد متوّج لمعارك الكاتدرائية التكتيكية المحسوبة',
    subtitleFr: 'Souverain couronné des batailles de la cathédrale',
    rarity: 'epic',
    cost: 2200,
    minWins: 5
  },
  {
    id: 'legend',
    name: 'الأسطورة · The Legend ⚡',
    nameAr: 'الأسطورة ⚡',
    nameFr: 'La Légende ⚡',
    subtitle: 'Myth-forged grandmaster — unlocks the path to the 5th Royal Board',
    subtitleAr: 'أستاذ أسطوري يفتح لك طريق الرقعة الملكية الخامسة',
    subtitleFr: 'Grand maître mythique — débloque l’accès au 5e Plateau Royal',
    rarity: 'legendary',
    cost: 5500,
    minWins: 14
  },
  {
    id: 'desert_overlord',
    name: 'زعيم الصحراء 🏜️👑',
    nameAr: 'زعيم الصحراء 🏜️👑',
    nameFr: 'Suzerain du Désert 🏜️👑',
    subtitle: 'Supreme Final Title — Undefeated Sovereign of the Golden Dunes',
    subtitleAr: 'اللقب الأعلى النهائي — القائد الذي لا يُقهر في الكثبان الذهبية',
    subtitleFr: 'Titre Suprême — Souverain invaincu des Dunes Dorées',
    rarity: 'mythic',
    cost: 9500,
    minWins: 25
  }
];

export const PROFILE_FRAMES: CosmeticItem[] = [
  {
    id: 'standard',
    name: 'Cathedral Brass',
    nameAr: 'إطار الكاتدرائية النحاسي',
    nameFr: 'Laiton de la Cathédrale',
    subtitle: 'Original Sanctum Profile Border',
    subtitleAr: 'الإطار الأصلي الكلاسيكي لهوية اللاعب',
    subtitleFr: 'Bordure de profil originale du Sanctum',
    rarity: 'common',
    cost: 0,
    previewColor: '#d4af37'
  },
  {
    id: 'gold_laurel',
    name: 'الذهبي · Imperial Gold',
    nameAr: 'الإطار الذهبي الإمبراطوري',
    nameFr: 'Or Impérial',
    subtitle: 'Radiant gilded rim with royal shimmer',
    subtitleAr: 'حافة ذهبية متوهجة ببريق ملكي فاخر',
    subtitleFr: 'Bordure dorée rayonnante à éclat royal',
    rarity: 'rare',
    cost: 1200,
    minWins: 5,
    previewColor: '#f5d76e',
    secondaryColor: '#b8891e'
  },
  {
    id: 'neon_cyber',
    name: 'النيون · Arcane Neon',
    nameAr: 'إطار النيون السحري',
    nameFr: 'Néon Arcanique',
    subtitle: 'Electric cyan-violet energy halo frame',
    subtitleAr: 'هالة طاقة سماوية وبنفسجية متألقة',
    subtitleFr: 'Cadre halo d’énergie cyan-violet électrique',
    rarity: 'epic',
    cost: 2800,
    minWins: 10,
    previewColor: '#22d3ee',
    secondaryColor: '#818cf8'
  },
  {
    id: 'crimson_spark',
    name: 'الأحمر بشرارة · Crimson Spark',
    nameAr: 'الإطار الأحمر بشرارة نارية',
    nameFr: 'Étincelle Pourpre',
    subtitle: 'Blazing ruby border crackling with ember sparks',
    subtitleAr: 'إطار ياقوتي متوهج يتطاير منه شرر اللهب',
    subtitleFr: 'Bordure rubis flamboyante crépitant d’étincelles',
    rarity: 'legendary',
    cost: 4500,
    minWins: 16,
    previewColor: '#ef4444',
    secondaryColor: '#fb923c'
  },
  {
    id: 'void_amethyst',
    name: 'البنفسجي الغامق المظلم · Void Amethyst',
    nameAr: 'الإطار البنفسجي الغامق المظلم',
    nameFr: 'Améthyste du Néant',
    subtitle: 'Mythic Dark Purple Prestige Frame',
    subtitleAr: 'إطار الفخامة البنفسجي المظلم شبه المستحيل',
    subtitleFr: 'Cadre de prestige violet sombre mythique',
    rarity: 'mythic',
    cost: 7500,
    minWins: 25,
    minGames: 15,
    minWinRate: 70,
    hardRequirementLabel: '25+ Wins · 70%+ Win Rate (15+ Games) · 7,500 💎',
    hardRequirementLabelAr: '25+ فوز · نسبة فوز 70%+ (15+ مباراة) · 7,500 💎',
    hardRequirementLabelFr: '25+ Victoires · 70%+ Taux (15+ Matchs) · 7 500 💎',
    previewColor: '#7e22ce',
    secondaryColor: '#3b0764'
  }
];

export const BANNER_GRADIENTS: CosmeticItem[] = [
  {
    id: 'cathedral_gold',
    name: 'Original Cathedral Gold',
    nameAr: 'بانر الكاتدرائية الذهبي الأصلي',
    nameFr: 'Or Cathédrale Original',
    subtitle: 'Authentic obsidian & gilded sanctum backdrop',
    subtitleAr: 'الخلفية الأصلية من السبج والذهب الملكي',
    subtitleFr: 'Arrière-plan authentique d’obsidienne et d’or',
    rarity: 'common',
    cost: 0,
    previewColor: '#d4af37',
    secondaryColor: '#0e111a'
  },
  {
    id: 'royal_crimson',
    name: 'Royal Crimson Dawn',
    nameAr: 'بانر الفجر القرمزي الملكي',
    nameFr: 'Aube Pourpre Royale',
    subtitle: 'Deep crimson flame & molten gold shimmer banner',
    subtitleAr: 'لهب قرمزي عميق وبريق الذهب المنصهر',
    subtitleFr: 'Flamme pourpre intense et reflets d’or fondu',
    rarity: 'rare',
    cost: 900,
    previewColor: '#dc2626',
    secondaryColor: '#1f0b10'
  },
  {
    id: 'abyssal_amethyst',
    name: 'Abyssal Amethyst',
    nameAr: 'بانر الجمشت السحيق',
    nameFr: 'Améthyste Abyssale',
    subtitle: 'Regal dark purple twilight with arcane starlight',
    subtitleAr: 'شفق أرجواني ملكي مرصّع بنجوم السحر',
    subtitleFr: 'Crépuscule pourpre royal et lueur stellaire',
    rarity: 'epic',
    cost: 2000,
    previewColor: '#7c3aed',
    secondaryColor: '#120822'
  },
  {
    id: 'desert_mirage',
    name: 'Desert Sovereign Mirage',
    nameAr: 'بانر سراب سيد الصحراء',
    nameFr: 'Mirage Souverain du Désert',
    subtitle: 'Warm amber dunes, burnished bronze & golden glow',
    subtitleAr: 'كثبان كهرمانية دافئة وبرونز مصقول متوهج',
    subtitleFr: 'Dunes d’ambre chaud, bronze bruni et éclat doré',
    rarity: 'legendary',
    cost: 3800,
    previewColor: '#f59e0b',
    secondaryColor: '#231407'
  },
  {
    id: 'mythic_eclipse',
    name: 'بانر الكسوف الأسطوري · Mythic Eclipse',
    nameAr: 'بانر الكسوف الأسطوري',
    nameFr: 'Éclipse Mythique',
    subtitle: 'Semi-Impossible Sanctum Banner with swirling void embers & celestial aura',
    subtitleAr: 'بانر شبه مستحيل بشرارات الفراغ الدوارة والهالة السماوية',
    subtitleFr: 'Bannière quasi-impossible aux braises du néant et aura céleste',
    rarity: 'mythic',
    cost: 12000,
    minWins: 50,
    minGames: 75,
    hardRequirementLabel: '50+ Wins · 75+ Games · 12,000 💎',
    hardRequirementLabelAr: '50+ فوز · 75+ مباراة · 12,000 💎',
    hardRequirementLabelFr: '50+ Victoires · 75+ Matchs · 12 000 💎',
    previewColor: '#f5d76e',
    secondaryColor: '#1d0936'
  }
];

export const BOARD_THEMES: CosmeticItem[] = [
  {
    id: 'obsidian',
    name: 'Original Obsidian & Marble',
    nameAr: 'رقعة السبج والرخام الأصلية',
    nameFr: 'Obsidienne & Marbre Originaux',
    subtitle: 'Exact classic 100% original board & gold highlights',
    subtitleAr: 'الرقعة الكلاسيكية الأصلية 100% مع التوهج الذهبي',
    subtitleFr: 'Plateau classique original 100% et reflets dorés',
    rarity: 'common',
    cost: 0,
    previewColor: '#14171f',
    secondaryColor: '#dcd3c2'
  },
  {
    id: 'emerald_sanctum',
    name: 'Emerald Jade Sanctum',
    nameAr: 'رقعة الزمرد الملكية',
    nameFr: 'Sanctum Émeraude & Jade',
    subtitle: 'Deep jade tiles with mystic emerald combat sparks',
    subtitleAr: 'خانات يشم داكنة مع شرارات قتال زمردية ساحرة',
    subtitleFr: 'Cases de jade profond et étincelles émeraude',
    rarity: 'rare',
    cost: 1200,
    previewColor: '#0f2d27',
    secondaryColor: '#d9e5dc'
  },
  {
    id: 'amethyst_void',
    name: 'Deep Amethyst Obsidian',
    nameAr: 'رقعة الجمشت الأرجواني الداكن',
    nameFr: 'Obsidienne Améthyste Profonde',
    subtitle: 'Dark violet obsidian squares with amethyst sparks',
    subtitleAr: 'مربعات سبج بنفسجية داكنة مع شرارات أرجوانية',
    subtitleFr: 'Cases d’obsidienne violette et éclats d’améthyste',
    rarity: 'epic',
    cost: 2500,
    previewColor: '#24113a',
    secondaryColor: '#dcd6e6'
  },
  {
    id: 'desert_sandstone',
    name: 'Golden Desert Onyx',
    nameAr: 'رقعة عقيق الصحراء الذهبي',
    nameFr: 'Onyx du Désert Doré',
    subtitle: 'Warm sandstone & bronze onyx with ember sparks',
    subtitleAr: 'حجر رملي وعقيق برونزي دافئ مع شرارات الجمر',
    subtitleFr: 'Grès chaud, onyx bronze et étincelles ardentes',
    rarity: 'legendary',
    cost: 4200,
    previewColor: '#3a2414',
    secondaryColor: '#e8d5b5'
  },
  {
    id: 'sovereign_crown',
    name: 'رقعة التاج الملكي · Sovereign Obsidian Crown',
    nameAr: 'رقعة التاج الملكي السيادي',
    nameFr: 'Couronne Souveraine d’Obsidienne',
    subtitle: '5th Mythic Royal Board — Highest Priority in Online Duels & Special Crest',
    subtitleAr: 'الرقعة الأسطورية الخامسة — أولوية قصوى في الأونلاين ووسام خاص',
    subtitleFr: '5e Plateau Royal Mythique — Priorité max en duel & blason spécial',
    rarity: 'mythic',
    cost: 10000,
    requiredTitleId: 'legend',
    hardRequirementLabel: 'Requires Title: الأسطورة · The Legend + 10,000 💎',
    hardRequirementLabelAr: 'يتطلب لقب: الأسطورة + 10,000 💎',
    hardRequirementLabelFr: 'Requiert Titre : La Légende + 10 000 💎',
    previewColor: '#0e1018',
    secondaryColor: '#ebe4d2'
  }
];

export const CAPTURE_FX_ITEMS: CosmeticItem[] = [
  {
    id: 'classic_stone',
    name: 'Classic Stone Shatter',
    nameAr: 'تحطيم الحجر الكلاسيكي',
    nameFr: 'Bris de Pierre Classique',
    subtitle: 'Original sculpted marble & obsidian impact debris',
    subtitleAr: 'شظايا الرخام والسبج الأصلية عند التكسير',
    subtitleFr: 'Débris originaux de marbre et d’obsidienne',
    rarity: 'common',
    cost: 0,
    previewColor: '#d4af37',
    secondaryColor: '#1e2430'
  },
  {
    id: 'ember_vortex',
    name: 'Ember Vortex Shatter',
    nameAr: 'تكسير دوامة الجمر',
    nameFr: 'Tourbillon de Braises',
    subtitle: 'Molten golden-crimson sparks on every piece takedown',
    subtitleAr: 'شرارات قرمزية وذهبية منصهرة عند أكل كل قطعة',
    subtitleFr: 'Étincelles pourpres et dorées à chaque capture',
    rarity: 'rare',
    cost: 900,
    previewColor: '#f97316',
    secondaryColor: '#dc2626'
  },
  {
    id: 'arcane_nova',
    name: 'Arcane Nova Pulse',
    nameAr: 'نبضة النوفا السحرية',
    nameFr: 'Impulsion Nova Arcanique',
    subtitle: 'Electric violet-cyan shockwave shards on piece shatter',
    subtitleAr: 'موجة صدمة سماوية وبنفسجية متوهجة عند التكسير',
    subtitleFr: 'Ondes de choc cyan-violet lors du bris de pièce',
    rarity: 'epic',
    cost: 1800,
    previewColor: '#38bdf8',
    secondaryColor: '#a855f7'
  },
  {
    id: 'celestial_shatter',
    name: 'Celestial Crown Burst',
    nameAr: 'انفجار التاج السماوي',
    nameFr: 'Éclat de Couronne Céleste',
    subtitle: 'Radiant gilded crystal & light storm on melee captures',
    subtitleAr: 'عاصفة نور وبلور ذهبي ساطع عند الاشتباك والأكل',
    subtitleFr: 'Tempête de lumière et cristaux dorés à l’impact',
    rarity: 'legendary',
    cost: 3600,
    previewColor: '#fde047',
    secondaryColor: '#f59e0b'
  }
];

export const ROYAL_AURA_ITEMS: CosmeticItem[] = [
  {
    id: 'none',
    name: 'No King Halo',
    nameAr: 'بدون هالة ملكية',
    nameFr: 'Sans Halo Royal',
    subtitle: 'Pure authentic cathedral piece presentation',
    subtitleAr: 'عرض القطع الكلاسيكي الأصلي بدون هالة',
    subtitleFr: 'Présentation authentique pure des pièces',
    rarity: 'common',
    cost: 0,
    previewColor: '#64748b',
    secondaryColor: '#0f172a'
  },
  {
    id: 'golden_halo',
    name: 'Gilded Sovereign Halo',
    nameAr: 'الهالة الذهبية السيادية',
    nameFr: 'Halo Souverain Doré',
    subtitle: 'Luminous golden floor ring beneath your King',
    subtitleAr: 'حلقة أرضية ذهبية مضيئة تحت ملكك في الرقعة',
    subtitleFr: 'Anneau doré lumineux sous votre Roi en jeu',
    rarity: 'rare',
    cost: 1100,
    previewColor: '#f5d76e',
    secondaryColor: '#78350f'
  },
  {
    id: 'void_crown_aura',
    name: 'Void Amethyst Crown Aura',
    nameAr: 'هالة التاج الأرجواني الغامض',
    nameFr: 'Aura Couronne Améthyste',
    subtitle: 'Arcane violet energy seal orbiting your King base',
    subtitleAr: 'ختم طاقة بنفسجي سحري يحيط بقاعدة الملك',
    subtitleFr: 'Sceau d’énergie violette autour de votre Roi',
    rarity: 'epic',
    cost: 2400,
    previewColor: '#c084fc',
    secondaryColor: '#3b0764'
  },
  {
    id: 'solar_sovereign',
    name: 'Solar Imperial Halo',
    nameAr: 'الهالة الشمسية الإمبراطورية',
    nameFr: 'Halo Solaire Impérial',
    subtitle: 'Luminous solar sovereignty radiating beneath your King',
    subtitleAr: 'توهج شمسي إمبراطوري واسع يبرز هيبة الملك في الميدان',
    subtitleFr: 'Rayonnement solaire impérial sous votre Roi',
    rarity: 'legendary',
    cost: 4500,
    previewColor: '#fde047',
    secondaryColor: '#ea580c'
  }
];

export const PEDESTAL_ITEMS: CosmeticItem[] = [
  {
    id: 'obsidian_altar',
    name: 'Original Obsidian Altar',
    nameAr: 'قاعدة السبج الأصلية',
    nameFr: 'Autel d’Obsidienne Original',
    subtitle: 'Classic 3D Cathedral gilded trim & dark stone base',
    subtitleAr: 'الإطار الذهبي الكلاسيكي لقاعدة الرقعة ثلاثية الأبعاد',
    subtitleFr: 'Bordure dorée classique de l’autel 3D',
    rarity: 'common',
    cost: 0,
    previewColor: '#d4af37',
    secondaryColor: '#14171f'
  },
  {
    id: 'gilded_marble_plinth',
    name: 'Gilded Royal Plinth',
    nameAr: 'القاعدة الملكية المذهّبة',
    nameFr: 'Socle Royal Doré',
    subtitle: 'Burnished bright gold rim accenting the 3D altar frame',
    subtitleAr: 'حافة ذهبية ساطعة مصقولة تزين إطار الرقعة 3D',
    subtitleFr: 'Rebord d’or brillant soulignant le plateau 3D',
    rarity: 'rare',
    cost: 1400,
    previewColor: '#fde047',
    secondaryColor: '#92400e'
  },
  {
    id: 'celestial_bronze_base',
    name: 'Celestial Bronze Pedestal',
    nameAr: 'القاعدة البرونزية السماوية',
    nameFr: 'Piédestal Bronze Céleste',
    subtitle: 'Imperial warm copper-bronze cathedral altar border',
    subtitleAr: 'إطار نحاسي برونزي دافئ بطابع إمبراطوري فاخر',
    subtitleFr: 'Bordure impériale en bronze cuivré chaleureux',
    rarity: 'epic',
    cost: 2600,
    previewColor: '#fb923c',
    secondaryColor: '#431407'
  },
  {
    id: 'imperial_ivory_altar',
    name: 'Imperial Platinum Border',
    nameAr: 'الإطار البلاتيني الإمبراطوري',
    nameFr: 'Bordure Platine Impériale',
    subtitle: 'Lustrous silver-platinum trim around the obsidian board',
    subtitleAr: 'حافة بلاتينية فضية لامعة تحيط برقعة اللعب',
    subtitleFr: 'Finition argent-platine autour du plateau 3D',
    rarity: 'legendary',
    cost: 4200,
    previewColor: '#e2e8f0',
    secondaryColor: '#334155'
  }
];

export const MOVE_HIGHLIGHT_ITEMS: CosmeticItem[] = [
  {
    id: 'classic_ring',
    name: 'Classic Sanctum Rings',
    nameAr: 'حلقات الحركة الكلاسيكية',
    nameFr: 'Anneaux Sanctum Classiques',
    subtitle: 'Original gold selection & sapphire move markers',
    subtitleAr: 'علامات التحديد الذهبية والزرقاء الأصلية',
    subtitleFr: 'Marqueurs de sélection or et saphir originaux',
    rarity: 'common',
    cost: 0,
    previewColor: '#f5d76e',
    secondaryColor: '#4ea8de'
  },
  {
    id: 'prism_beacon',
    name: 'Prism Azure Markers',
    nameAr: 'علامات المنشور اللازوردية',
    nameFr: 'Balises Prisme Azur',
    subtitle: 'Vivid diamond-cyan & emerald square highlights',
    subtitleAr: 'تحديدات زمردية وسماوية حادة لمسار القطع',
    subtitleFr: 'Surbrillance cyan diamant et émeraude vive',
    rarity: 'rare',
    cost: 800,
    previewColor: '#22d3ee',
    secondaryColor: '#34d399'
  },
  {
    id: 'crimson_tactical',
    name: 'Crimson War Reticle',
    nameAr: 'شبكة الحرب القرمزية',
    nameFr: 'Réticule de Guerre Pourpre',
    subtitle: 'Sharp amber-crimson tactical target rings',
    subtitleAr: 'حلقات تصويب تكتيكية باللون الكهرماني والقرمزي',
    subtitleFr: 'Anneaux tactiques ambre et rouge pourpre',
    rarity: 'epic',
    cost: 1500,
    previewColor: '#fbbf24',
    secondaryColor: '#f43f5e'
  },
  {
    id: 'celestial_glyph',
    name: 'Celestial Gold Beacon',
    nameAr: 'منارة الذهب السماوي',
    nameFr: 'Balise Or Céleste',
    subtitle: 'Luminous sovereign gold move & attack markers',
    subtitleAr: 'مؤشرات حركة وهجوم ذهبية متوهجة بوضوح ملكي',
    subtitleFr: 'Marqueurs souverains dorés lumineux en jeu',
    rarity: 'legendary',
    cost: 2800,
    previewColor: '#fef08a',
    secondaryColor: '#f59e0b'
  }
];

export const REACTION_PACK_ITEMS: CosmeticItem[] = [
  {
    id: 'classic_pack',
    name: 'Standard Duel Reactions',
    nameAr: 'حزمة التفاعلات القياسية',
    nameFr: 'Émotes Duel Standard',
    subtitle: 'Essential battle emojis during 1v1 matches',
    subtitleAr: 'رموز المعركة الأساسية أثناء مباريات الأونلاين',
    subtitleFr: 'Émojis essentiels durant les duels 1v1',
    rarity: 'common',
    cost: 0,
    emojis: ['⚔️', '👑', '💀', '👏', '⚡', '🛡️']
  },
  {
    id: 'royal_tactician_pack',
    name: 'Tactician Flame Pack',
    nameAr: 'حزمة لهب التكتيكي',
    nameFr: 'Pack Flamme Tacticien',
    subtitle: 'Adds 🔥 🧠 💎 🏰 live reaction emojis',
    subtitleAr: 'تضيف رموز 🔥 🧠 💎 🏰 للتفاعل المباشر في المباريات',
    subtitleFr: 'Ajoute les réactions en direct 🔥 🧠 💎 🏰',
    rarity: 'rare',
    cost: 600,
    emojis: ['⚔️', '👑', '💀', '👏', '⚡', '🛡️', '🔥', '🧠', '💎', '🏰']
  },
  {
    id: 'mythic_dominion_pack',
    name: 'Mythic Sovereign Pack',
    nameAr: 'حزمة السيادة الأسطورية',
    nameFr: 'Pack Souverain Mythique',
    subtitle: 'Full arsenal with 🦅 ☄️ ⚜️ royal battle emotes',
    subtitleAr: 'ترسانة تفاعلات كاملة تشمل 🦅 ☄️ ⚜️ للمبارزات',
    subtitleFr: 'Arsenal complet incluant les émotes 🦅 ☄️ ⚜️',
    rarity: 'epic',
    cost: 1400,
    emojis: ['⚔️', '👑', '💀', '👏', '⚡', '🛡️', '🔥', '🧠', '💎', '🦅', '☄️', '⚜️']
  }
];

export const SHOWCASE_CARD_ITEMS: CosmeticItem[] = [
  {
    id: 'sanctum_slate',
    name: 'Sanctum Initiate Card',
    nameAr: 'بطاقة المبتدئ الملكية',
    nameFr: 'Carte Initié Sanctum',
    subtitle: 'Clean dark obsidian player showcase card',
    subtitleAr: 'بطاقة عرض داكنة أنيقة في البروفايل والمتصدرين',
    subtitleFr: 'Carte sobre en obsidienne sombre',
    rarity: 'common',
    cost: 0,
    previewColor: '#334155',
    secondaryColor: '#0f172a'
  },
  {
    id: 'obsidian_knight_card',
    name: 'Obsidian Knight Crest Card',
    nameAr: 'بطاقة شعار فارس السبج',
    nameFr: 'Carte Blason Chevalier',
    subtitle: 'Azure steel battle card visible in Profile & Champions',
    subtitleAr: 'بطاقة قتالية فولاذية زرقاء تظهر في البروفايل والأونلاين',
    subtitleFr: 'Carte acier azur visible dans Profil & Classement',
    rarity: 'rare',
    cost: 750,
    previewColor: '#38bdf8',
    secondaryColor: '#0c192c'
  },
  {
    id: 'gilded_monarch_card',
    name: 'Gilded Monarch Card',
    nameAr: 'بطاقة العاهل المذهّب',
    nameFr: 'Carte Monarque Doré',
    subtitle: 'Royal gold leaf emblem player showcase',
    subtitleAr: 'بطاقة فاخرة بأوراق الذهب الملكي لعرض مكانتك',
    subtitleFr: 'Carte royale ornée de feuilles d’or',
    rarity: 'epic',
    cost: 1900,
    previewColor: '#fbbf24',
    secondaryColor: '#291705'
  },
  {
    id: 'eclipse_immortal_card',
    name: 'Eclipse Immortal Card',
    nameAr: 'بطاقة الخالد في الكسوف',
    nameFr: 'Carte Éclipse Immortelle',
    subtitle: 'Mythic astral obsidian & gold prestige player card',
    subtitleAr: 'بطاقة أسطورية بهالة نجمية ذهبية وبنفسجية',
    subtitleFr: 'Carte mythique astrale obsidienne et or',
    rarity: 'legendary',
    cost: 3800,
    previewColor: '#c084fc',
    secondaryColor: '#1e0b36'
  }
];

export const MOVE_TRAIL_ITEMS: CosmeticItem[] = [
  {
    id: 'classic_none',
    name: 'Standard Clean Glide',
    nameAr: 'انزلاق حجري قياسي',
    nameFr: 'Glisse Classique Pure',
    subtitle: 'Original clean stone piece movement without sparks',
    subtitleAr: 'حركة القطع الأصلية النظيفة بدون شرارات إضافية',
    subtitleFr: 'Déplacement original sans traînée d’étincelles',
    rarity: 'common',
    cost: 0,
    previewColor: '#94a3b8',
    secondaryColor: '#1e293b'
  },
  {
    id: 'ember_sparks',
    name: 'Solar Ember Sparks',
    nameAr: 'شرارات الجمر الشمسي',
    nameFr: 'Étincelles Braise Solaire',
    subtitle: 'Warm glowing amber sparks trailing every piece move',
    subtitleAr: 'شرارات كهرمانية متوهجة تتبع حركة كل قطعة على الرقعة',
    subtitleFr: 'Étincelles ambrées incandescentes suivant chaque pièce',
    rarity: 'rare',
    cost: 750,
    previewColor: '#fb923c',
    secondaryColor: '#431407'
  },
  {
    id: 'frost_arcane_sparks',
    name: 'Arcane Frost Sparks',
    nameAr: 'شرارات الصقيع الأركاني',
    nameFr: 'Étincelles Givre Arcanique',
    subtitle: 'Crystalline azure & ice-blue mana motes behind moving pieces',
    subtitleAr: 'جزيئات سحرية زرقاء متلألئة تنبعث خلف القطع المتحركة',
    subtitleFr: 'Particules de mana cyan et givre derrière les pièces',
    rarity: 'epic',
    cost: 1600,
    previewColor: '#38bdf8',
    secondaryColor: '#0c192c'
  },
  {
    id: 'lightning_gold_sparks',
    name: 'Sovereign Gold Sparks',
    nameAr: 'شرارات البرق الذهبي',
    nameFr: 'Étincelles Foudre Dorée',
    subtitle: 'Electric golden royal sparks surging along piece paths',
    subtitleAr: 'شرارات كهربائية ذهبية فاخرة تنطلق على مسار القطع',
    subtitleFr: 'Éclats électriques or royal sur la trajectoire des pièces',
    rarity: 'legendary',
    cost: 3200,
    previewColor: '#fde047',
    secondaryColor: '#422006'
  },
  {
    id: 'void_starlight_sparks',
    name: 'Void Starlight Sparks',
    nameAr: 'شرارات سديم النجوم',
    nameFr: 'Étincelles Nébuleuse Astrale',
    subtitle: 'Mythic violet-magenta astral starlight sparks in motion',
    subtitleAr: 'شرارات كونية نادرة باللون البنفسجي والأرجواني الأسطوري',
    subtitleFr: 'Étincelles astrales mythiques violet et magenta en mouvement',
    rarity: 'mythic',
    cost: 6000,
    previewColor: '#e879f9',
    secondaryColor: '#1e0b36'
  }
];

export const TACTICAL_ABILITY_ITEMS: CosmeticItem[] = [
  {
    id: 'threat_radar',
    name: 'Threat Radar',
    nameAr: 'رادار التهديد',
    nameFr: 'Radar de Menace',
    subtitle: 'Highlights every enemy piece currently threatening your units on the board',
    subtitleAr: 'يكشف كل قطع الخصم التي تهدد قطعك حالياً بهالة قرمزية واضحة',
    subtitleFr: 'Révèle toutes les pièces ennemies menaçant vos unités en crimson',
    rarity: 'rare',
    cost: 1100,
    previewColor: '#ef4444',
    secondaryColor: '#f59e0b',
    icon: '🎯',
    requiresTargeting: false
  },
  {
    id: 'safe_path_pulse',
    name: 'Safe Path Pulse',
    nameAr: 'نبض المسار الآمن',
    nameFr: 'Impulsion Voie Sûre',
    subtitle: 'Projects glowing emerald beacons on safe landing squares for your King & pieces',
    subtitleAr: 'يضيء الخانات الآمنة لملكك وقطعك بمؤشرات زمردية دون أي خرق للقواعد',
    subtitleFr: 'Illumine en émeraude les cases sûres pour votre Roi et vos pièces',
    rarity: 'rare',
    cost: 1400,
    previewColor: '#10b981',
    secondaryColor: '#22d3ee',
    icon: '🧭',
    requiresTargeting: false
  },
  {
    id: 'shockwave_ward',
    name: 'Shockwave Ward',
    nameAr: 'درع الصدمة المضيء',
    nameFr: 'Onde de Choc Sanctum',
    subtitle: 'Unleashes a violet-gold royal ring wave around your King exposing check vectors',
    subtitleAr: 'يطلق موجة طاقة ملكية حول الملك تكشف اتجاهات الخطر والهجوم',
    subtitleFr: 'Libère une onde violet-or autour du Roi révélant les axes d’attaque',
    rarity: 'epic',
    cost: 2000,
    previewColor: '#a855f7',
    secondaryColor: '#fbbf24',
    icon: '⚡',
    requiresTargeting: false
  },
  {
    id: 'sentry_beacon',
    name: 'Sentry Beacon',
    nameAr: 'منارة الحارس التكتيكية',
    nameFr: 'Balise Sentinelle',
    subtitle: 'Select any board square to scan all enemy pieces targeting that zone',
    subtitleAr: 'اختر أي خانة على الرقعة لمسح كل القطع المهاجمة أو المراقبة لها',
    subtitleFr: 'Sélectionnez une case pour scanner toutes les menaces qui la ciblent',
    rarity: 'epic',
    cost: 2600,
    previewColor: '#38bdf8',
    secondaryColor: '#6366f1',
    icon: '🗼',
    requiresTargeting: true
  },
  {
    id: 'champions_surge',
    name: "Champion's Surge",
    nameAr: 'اندفاع البطل الملكي',
    nameFr: 'Élan du Champion',
    subtitle: 'Marks high-value enemy targets & royal tactical capture opportunities in gold',
    subtitleAr: 'يبرز أهداف الخصم عالية القيمة وفرص الأكل التكتيكية بوهج ذهبي',
    subtitleFr: 'Marque en or les cibles ennemies clés et captures tactiques majeures',
    rarity: 'legendary',
    cost: 3400,
    previewColor: '#f59e0b',
    secondaryColor: '#dc2626',
    icon: '🔥',
    requiresTargeting: false
  },
  {
    id: 'guardian_aura',
    name: 'Guardian Aura',
    nameAr: 'هالة الحماية الأسطورية',
    nameFr: 'Aura Gardienne',
    subtitle: 'Select 1 friendly piece to grant a 1-hit barrier that deflects an incoming capture',
    subtitleAr: 'اختر قطعة لك لمنحها درعاً واقياً يصد أول محاولة أكل ويرد المهاجم بأمان',
    subtitleFr: 'Protégez 1 pièce alliée avec un bouclier qui repousse 1 capture adverse',
    rarity: 'mythic',
    cost: 4500,
    previewColor: '#22d3ee',
    secondaryColor: '#fde047',
    icon: '🛡️',
    requiresTargeting: true
  }
];

export interface MysteryCrateDef {
  tier: 'silver' | 'golden' | 'legendary';
  name: string;
  nameAr: string;
  nameFr: string;
  cost: number;
  emoji: string;
  subtitle: string;
  subtitleAr: string;
  subtitleFr: string;
}

export const MYSTERY_CRATES: MysteryCrateDef[] = [
  {
    tier: 'silver',
    name: 'Silver Sanctum Crate',
    nameAr: 'صندوق الفضة الملكي',
    nameFr: 'Coffre d’Argent Sanctum',
    cost: 250,
    emoji: '🥈',
    subtitle: 'Drops 180–420 💎, Rank Shield, 2x Booster, or Reaction Pack',
    subtitleAr: 'يمنح 180–420 💎 أو درع تصنيف أو مضاعف 2x أو حزمة تفاعلات',
    subtitleFr: 'Contient 180–420 💎, Bouclier, Booster 2x ou Pack Émotes'
  },
  {
    tier: 'golden',
    name: 'Golden Royal Crate',
    nameAr: 'صندوق الذهب الملكي',
    nameFr: 'Coffre d’Or Royal',
    cost: 650,
    emoji: '🥇',
    subtitle: 'Drops 550–1,200 💎, 2x Rank Shields, 3D FX, Pedestals, or Rare Cosmetics',
    subtitleAr: 'يمنح 550–1,200 💎 أو درعين أو تأثيرات 3D أو قواعد أو عناصر نادرة',
    subtitleFr: 'Contient 550–1 200 💎, 2 Boucliers, Effets 3D ou Cosmétiques Rares'
  },
  {
    tier: 'legendary',
    name: 'Legendary Vault Crate',
    nameAr: 'صندوق الخزينة الأسطوري',
    nameFr: 'Coffre Légendaire du Caveau',
    cost: 1600,
    emoji: '👑',
    subtitle: 'Jackpot up to 3,200 💎, Solar King Aura, Celestial FX, or Epic/Legendary Boards',
    subtitleAr: 'جائزة كبرى حتى 3,200 💎 أو هالة شمسية أو تأثيرات سماوية أو رقع أسطورية',
    subtitleFr: 'Jackpot jusqu’à 3 200 💎, Aura Solaire, Effets Célestes ou Plateaux Épiques'
  }
];

export function getLocalizedItemName(item: CosmeticItem, lang: ServiceLang = 'en'): string {
  if (lang === 'ar' && item.nameAr) return item.nameAr;
  if (lang === 'fr' && item.nameFr) return item.nameFr;
  return item.name;
}

export function getLocalizedItemSubtitle(item: CosmeticItem, lang: ServiceLang = 'en'): string {
  if (lang === 'ar' && item.subtitleAr) return item.subtitleAr;
  if (lang === 'fr' && item.subtitleFr) return item.subtitleFr;
  return item.subtitle;
}

export function getLocalizedHardRequirement(item: CosmeticItem, lang: ServiceLang = 'en'): string | undefined {
  if (lang === 'ar' && item.hardRequirementLabelAr) return item.hardRequirementLabelAr;
  if (lang === 'fr' && item.hardRequirementLabelFr) return item.hardRequirementLabelFr;
  return item.hardRequirementLabel;
}

export function getLocalizedCrateText(
  crate: MysteryCrateDef,
  lang: ServiceLang = 'en'
): { name: string; subtitle: string } {
  if (lang === 'ar') return { name: crate.nameAr, subtitle: crate.subtitleAr };
  if (lang === 'fr') return { name: crate.nameFr, subtitle: crate.subtitleFr };
  return { name: crate.name, subtitle: crate.subtitle };
}

export interface DailyQuestDef {
  id: string;
  titleEn: string;
  titleAr: string;
  titleFr: string;
  target: number;
  reward: number;
  field: keyof Pick<DailyQuestProgress, 'matchesPlayed' | 'aiWins' | 'onlineWins' | 'totalWins' | 'piecesCaptured'>;
}

export const DAILY_QUEST_DEFS: DailyQuestDef[] = [
  {
    id: 'play_2_matches',
    titleEn: 'Play 2 Matches (AI or Online)',
    titleAr: 'العب مباراتين (ضد الذكاء أو أونلاين)',
    titleFr: 'Jouer 2 Matchs (IA ou En Ligne)',
    target: 2,
    reward: 35,
    field: 'matchesPlayed'
  },
  {
    id: 'win_1_ai',
    titleEn: 'Defeat the Sanctum AI Once',
    titleAr: 'حقق فوزاً واحداً ضد الذكاء الاصطناعي',
    titleFr: 'Vaincre l’IA Sanctum 1 Fois',
    target: 1,
    reward: 45,
    field: 'aiWins'
  },
  {
    id: 'win_1_online',
    titleEn: 'Win 1 Online 1v1 Duel',
    titleAr: 'فز في مباراة أونلاين 1 ضد 1',
    titleFr: 'Gagner 1 Duel En Ligne 1v1',
    target: 1,
    reward: 120,
    field: 'onlineWins'
  },
  {
    id: 'capture_10_pieces',
    titleEn: 'Shatter 10 Enemy Pieces',
    titleAr: 'حطّم 10 قطع للخصم في المباريات',
    titleFr: 'Détruire 10 Pièces Adverses',
    target: 10,
    reward: 50,
    field: 'piecesCaptured'
  },
  {
    id: 'win_3_total',
    titleEn: 'Royal Triumphant: Win 3 Matches Today',
    titleAr: 'المنتصر الملكي: فُز في 3 مباريات اليوم',
    titleFr: 'Triomphe Royal : Gagner 3 Matchs',
    target: 3,
    reward: 90,
    field: 'totalWins'
  },
  {
    id: 'play_5_matches',
    titleEn: 'Sanctum Marathon: Play 5 Matches Today',
    titleAr: 'تحدي الصمود: العب 5 مباريات اليوم',
    titleFr: 'Endurance Sanctum : Jouer 5 Matchs',
    target: 5,
    reward: 100,
    field: 'matchesPlayed'
  },
  {
    id: 'capture_25_pieces',
    titleEn: 'Grand Shatterer: Capture 25 Enemy Pieces',
    titleAr: 'المُدمّر الأعظم: حطّم 25 قطعة اليوم',
    titleFr: 'Grand Briseur : Capturer 25 Pièces',
    target: 25,
    reward: 110,
    field: 'piecesCaptured'
  }
];

export interface OnlinePresence {
  playerId: string;
  username: string;
  lastPing: number;
}

export interface ChallengeRequest {
  challengeId: string;
  fromPlayerId: string;
  fromUsername: string;
  toPlayerId: string;
  toUsername?: string;
  roomCode: string;
  status: 'pending' | 'delivered' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  challengerColor: 'w' | 'b';
  challengerOnline?: boolean;
  boardTheme?: string;
  boardOwnerName?: string;
  boardOwnerId?: string;
  createdAt: number;
}

export interface ReactionEmoji {
  id: string;
  fromUsername: string;
  emoji: string;
  roomCode?: string;
  timestamp: number;
}

export interface GiftItemSpec {
  category: CosmeticCategory;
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

const STORAGE_ACCOUNTS_KEY = 'wizard_chess_accounts';
const STORAGE_CURRENT_USER_KEY = 'wizard_chess_current_user';
const STORAGE_SESSION_TOKEN_KEY = 'wizard_chess_player_session_token';
const STORAGE_PRESENCE_KEY = 'wizard_chess_presence_map';
const STORAGE_CHALLENGE_KEY = 'wizard_chess_live_challenge';
const STORAGE_CHALLENGE_ACK_KEY = 'wizard_chess_live_challenge_ack';
const STORAGE_EMOJI_KEY = 'wizard_chess_live_emoji';
const STORAGE_ACKED_GIFTS_KEY = 'wizard_chess_acked_gifts';

const BROADCAST_CHANNEL_NAME = 'wizard_chess_online_channel';

const LEGACY_FAKE_BOT_KEYS = [
  'sanctum_knight',
  'archmage_elena',
  'gothic_rook',
  'wiz-1042',
  'wiz-7721',
  'wiz-3309'
];

export function xpForLevel(level: number): number {
  return Math.max(100, Math.max(1, level) * 120);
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

export const DEFAULT_LIVE_CONFIG: LiveGameConfig = {
  itemPriceOverrides: {},
  onlineEntryFee: 50,
  onlineWinPot: 100,
  aiWinShards: 20,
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

export interface AdminBroadcastAlert {
  id: string;
  message: string;
  adminUsername: string;
  createdAt: number;
}

export interface AppVersionUpdateInfo {
  updateAvailable: boolean;
  initialBuildId: string;
  latestBuildId: string;
  liveUpdateNonce: number;
  forceRefresh?: boolean;
}

class OnlineService {
  private channel: BroadcastChannel | null = null;
  private currentUser: UserAccount | null = null;
  private serverDirectory: UserAccount[] = [];
  private topOnePlayerId: string | null = null;
  private liveConfig: LiveGameConfig = { ...DEFAULT_LIVE_CONFIG, itemPriceOverrides: {} };
  private latestBroadcastAlert: AdminBroadcastAlert | null = null;
  private inboxIncoming: ChallengeRequest[] = [];
  private inboxOutgoing: ChallengeRequest[] = [];
  private heartbeatTimer: number | null = null;
  private challengePollTimer: number | null = null;
  private versionCheckTimer: number | null = null;
  private initialBuildId = '';
  private latestBuildId = '';
  private updateAvailable = false;
  private lastProcessedChallengePayload = '';
  private lastProcessedAckPayload = '';
  private lastSentChallengeId: string | null = null;
  private processedChallengeEvents: Set<string> = new Set();
  private listeners: Set<(event: string, data: unknown) => void> = new Set();
  private boundBeforeUnload: (() => void) | null = null;
  private boundOnlineHandler: (() => void) | null = null;
  private boundOfflineHandler: (() => void) | null = null;
  private boundVisibilityHandler: (() => void) | null = null;
  private serverEventSource: EventSource | null = null;
  private sseReconnectTimer: number | null = null;
  private directoryRefreshTimer: number | null = null;
  private inFlightKeys: Set<string> = new Set();

  constructor() {
    this.initStorage();
    this.initChannel();
    this.loadCurrentUser();
    this.startHeartbeat();
    this.startChallengePolling();
    this.setupWindowListeners();
    this.initServerEvents();
    this.startVersionPolling();
    void this.fetchLiveConfig();
    void this.fetchGlobalDirectory();
  }

  private isStaticHost(): boolean {
    return !hasLiveCrossDeviceBackend();
  }

  public isCrossDeviceBackendConnected(): boolean {
    return hasLiveCrossDeviceBackend();
  }

  public getBackendBaseUrl(): string {
    return getExternalApiBase();
  }

  private async fetchWithTimeout(
    input: RequestInfo | URL,
    init: RequestInit = {},
    timeoutMs = 8000
  ): Promise<Response> {
    if (typeof AbortController === 'undefined') {
      return fetch(input, init);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private initStorage() {
    try {
      const rawAccounts = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
      if (rawAccounts) {
        try {
          const accounts = JSON.parse(rawAccounts) as Record<string, UserAccount>;
          let changed = false;
          for (const key of Object.keys(accounts)) {
            const acc = accounts[key];
            const isFake =
              LEGACY_FAKE_BOT_KEYS.includes(key.toLowerCase()) ||
              LEGACY_FAKE_BOT_KEYS.includes(acc.username.toLowerCase()) ||
              LEGACY_FAKE_BOT_KEYS.includes(acc.playerId.toLowerCase());
            if (isFake) {
              delete accounts[key];
              changed = true;
            } else if (typeof acc.arcaneShards !== 'number') {
              acc.arcaneShards = 150;
              changed = true;
            }
          }
          if (changed) {
            localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(accounts));
          }
        } catch {
          localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify({}));
        }
      } else {
        localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify({}));
      }

      const rawPresence = localStorage.getItem(STORAGE_PRESENCE_KEY);
      if (rawPresence) {
        try {
          const presenceMap = JSON.parse(rawPresence) as Record<string, OnlinePresence>;
          let changed = false;
          for (const key of Object.keys(presenceMap)) {
            const pres = presenceMap[key];
            const isFake =
              LEGACY_FAKE_BOT_KEYS.includes(key.toLowerCase()) ||
              LEGACY_FAKE_BOT_KEYS.includes(pres.username.toLowerCase()) ||
              LEGACY_FAKE_BOT_KEYS.includes(pres.playerId.toLowerCase());
            if (isFake) {
              delete presenceMap[key];
              changed = true;
            }
          }
          if (changed) {
            localStorage.setItem(STORAGE_PRESENCE_KEY, JSON.stringify(presenceMap));
          }
        } catch {
          localStorage.removeItem(STORAGE_PRESENCE_KEY);
        }
      }

      const rawCur = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
      if (rawCur) {
        try {
          const cur = JSON.parse(rawCur) as UserAccount;
          const isFake =
            LEGACY_FAKE_BOT_KEYS.includes(cur.username.toLowerCase()) ||
            LEGACY_FAKE_BOT_KEYS.includes(cur.playerId.toLowerCase());
          if (isFake) {
            localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
          } else if (typeof cur.arcaneShards !== 'number') {
            cur.arcaneShards = 150;
            localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(cur));
          }
        } catch {
          localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
        }
      }
    } catch {
      // Storage unavailable fallback
    }
  }

  private initChannel() {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          if (event && event.data) {
            this.handleIncomingMessage(event.data);
          }
        };
      }
    } catch {
      this.channel = null;
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if ((e.key === STORAGE_CHALLENGE_KEY || e.key === STORAGE_CHALLENGE_ACK_KEY) && e.newValue) {
          try {
            const data = JSON.parse(e.newValue);
            this.handleIncomingMessage(data);
          } catch {
            // ignore
          }
        } else if (e.key === STORAGE_EMOJI_KEY && e.newValue) {
          try {
            const data = JSON.parse(e.newValue);
            this.handleIncomingMessage(data);
          } catch {
            // ignore
          }
        } else if (e.key === STORAGE_PRESENCE_KEY && e.newValue) {
          try {
            const map = JSON.parse(e.newValue);
            this.notify('presence_updated', map);
          } catch {
            // ignore
          }
        } else if (e.key === STORAGE_ACCOUNTS_KEY) {
          this.notify('accounts_updated', null);
        }
      });
    }
  }

  private startChallengePolling() {
    if (typeof window === 'undefined') return;
    this.challengePollTimer = window.setInterval(() => {
      this.pollActiveChallenge();
    }, 500);
  }

  private pollActiveChallenge() {
    try {
      const raw = localStorage.getItem(STORAGE_CHALLENGE_KEY);
      if (raw && raw !== this.lastProcessedChallengePayload) {
        this.lastProcessedChallengePayload = raw;
        const data = JSON.parse(raw);
        if (data && data.type && data.ts && Date.now() - data.ts < 45000) {
          this.handleIncomingMessage(data);
        }
      }
      const rawAck = localStorage.getItem(STORAGE_CHALLENGE_ACK_KEY);
      if (rawAck && rawAck !== this.lastProcessedAckPayload) {
        this.lastProcessedAckPayload = rawAck;
        const ackData = JSON.parse(rawAck);
        if (ackData && ackData.type && ackData.ts && Date.now() - ackData.ts < 45000) {
          this.handleIncomingMessage(ackData);
        }
      }
    } catch {
      // ignore
    }
  }

  private setupWindowListeners() {
    if (typeof window !== 'undefined') {
      this.boundBeforeUnload = () => {
        this.handleLeave();
      };
      this.boundOnlineHandler = () => {
        if (this.currentUser) {
          this.pingPresence();
          this.queryPresence();
          this.pollActiveChallenge();
          void this.refreshInboxAndDirectory();
        }
        this.notify('connection_status', { online: true });
      };
      this.boundOfflineHandler = () => {
        this.notify('connection_status', { online: false });
      };
      this.boundVisibilityHandler = () => {
        if (document.visibilityState === 'visible') {
          void this.checkAppVersion();
          void this.fetchLiveConfig();
          if (this.currentUser) {
            this.pingPresence();
            this.queryPresence();
            this.pollActiveChallenge();
            void this.refreshInboxAndDirectory();
          }
        }
      };
      window.addEventListener('beforeunload', this.boundBeforeUnload);
      window.addEventListener('online', this.boundOnlineHandler);
      window.addEventListener('offline', this.boundOfflineHandler);
      document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    }
  }

  private markChallengeEventProcessed(challengeId: string, eventType: string): boolean {
    const key = `${challengeId}:${eventType}`;
    if (this.processedChallengeEvents.has(key)) return false;
    this.processedChallengeEvents.add(key);
    if (this.processedChallengeEvents.size > 120) {
      const firstKey = this.processedChallengeEvents.values().next().value;
      if (firstKey) this.processedChallengeEvents.delete(firstKey);
    }
    return true;
  }

  private handleIncomingMessage(msg: { type: string; payload: unknown }) {
    if (!msg || !msg.type) return;

    if (msg.type === 'challenge_sent') {
      const challenge = msg.payload as ChallengeRequest;
      if (
        this.currentUser &&
        challenge.toPlayerId === this.currentUser.playerId &&
        this.markChallengeEventProcessed(challenge.challengeId, 'challenge_sent')
      ) {
        this.sendDeliveryAck(challenge.challengeId, challenge.fromPlayerId);
        this.notify('incoming_challenge', challenge);
        void this.fetchChallengeInbox();
      }
    } else if (msg.type === 'challenge_ack') {
      const ack = msg.payload as { challengeId: string; fromPlayerId: string };
      if (
        this.currentUser &&
        this.lastSentChallengeId === ack.challengeId &&
        this.markChallengeEventProcessed(ack.challengeId, 'challenge_ack')
      ) {
        this.notify('challenge_delivered', ack);
      }
    } else if (msg.type === 'challenge_accepted') {
      const challenge = msg.payload as ChallengeRequest;
      if (
        this.currentUser &&
        (challenge.fromPlayerId === this.currentUser.playerId ||
          challenge.toPlayerId === this.currentUser.playerId) &&
        this.markChallengeEventProcessed(challenge.challengeId, 'challenge_accepted')
      ) {
        this.notify('challenge_accepted', challenge);
        void this.fetchChallengeInbox();
      }
    } else if (msg.type === 'challenge_declined') {
      const challenge = msg.payload as ChallengeRequest;
      if (
        this.currentUser &&
        challenge.fromPlayerId === this.currentUser.playerId &&
        this.markChallengeEventProcessed(challenge.challengeId, 'challenge_declined')
      ) {
        this.notify('challenge_declined', challenge);
        void this.fetchChallengeInbox();
      }
    } else if (msg.type === 'challenge_cancelled') {
      const challenge = msg.payload as ChallengeRequest;
      if (
        this.currentUser &&
        challenge.toPlayerId === this.currentUser.playerId &&
        this.markChallengeEventProcessed(challenge.challengeId, 'challenge_cancelled')
      ) {
        this.notify('challenge_cancelled', challenge);
        void this.fetchChallengeInbox();
      }
    } else if (msg.type === 'emoji_reaction') {
      const reaction = msg.payload as ReactionEmoji;
      this.notify('emoji_reaction', reaction);
    } else if (msg.type === 'presence_ping') {
      const presence = msg.payload as OnlinePresence;
      this.updatePresence(presence);
    } else if (msg.type === 'presence_query') {
      if (this.currentUser) {
        this.pingPresence();
      }
    } else if (msg.type === 'presence_leave') {
      const payload = msg.payload as { playerId: string };
      if (payload && payload.playerId) {
        this.removePresence(payload.playerId);
      }
    } else if (msg.type === 'player_registered') {
      this.notify('accounts_updated', null);
      if (this.currentUser) {
        this.pingPresence();
      }
    }
  }

  public subscribe(callback: (event: string, data: unknown) => void) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  private notify(event: string, data: unknown) {
    this.listeners.forEach((cb) => {
      try {
        cb(event, data);
      } catch (err) {
        console.error('Listener error in OnlineService:', err);
      }
    });
  }

  // --- Normalization & Account Persistence ---

  private normalizeAccount(acc: UserAccount): UserAccount {
    if (typeof acc.arcaneShards !== 'number') acc.arcaneShards = 150;
    if (typeof acc.level !== 'number' || acc.level < 1) acc.level = 1;
    if (typeof acc.xp !== 'number' || acc.xp < 0) acc.xp = 0;
    if (typeof acc.rankPoints !== 'number' || acc.rankPoints < 0) acc.rankPoints = 0;

    const ensureArr = (val: string[] | undefined, def: string) => {
      const list = Array.isArray(val) ? [...val] : [def];
      if (!list.includes(def)) list.unshift(def);
      return Array.from(new Set(list));
    };

    acc.unlockedTitles = ensureArr(acc.unlockedTitles, 'auto');
    if (!acc.equippedTitle) acc.equippedTitle = 'auto';

    acc.unlockedFrames = ensureArr(acc.unlockedFrames, 'standard');
    if (!acc.equippedFrame) acc.equippedFrame = 'standard';

    acc.unlockedBanners = ensureArr(acc.unlockedBanners, 'cathedral_gold');
    if (!acc.equippedBanner) acc.equippedBanner = 'cathedral_gold';

    acc.unlockedBoardThemes = ensureArr(acc.unlockedBoardThemes, 'obsidian');
    if (!acc.equippedBoardTheme) acc.equippedBoardTheme = 'obsidian';

    acc.unlockedCaptureFx = ensureArr(acc.unlockedCaptureFx, 'classic_stone');
    if (!acc.activeCaptureFx) acc.activeCaptureFx = 'classic_stone';

    acc.unlockedRoyalAuras = ensureArr(acc.unlockedRoyalAuras, 'none');
    if (!acc.activeRoyalAura) acc.activeRoyalAura = 'none';

    acc.unlockedPedestals = ensureArr(acc.unlockedPedestals, 'obsidian_altar');
    if (!acc.activePedestal) acc.activePedestal = 'obsidian_altar';

    acc.unlockedMoveHighlights = ensureArr(acc.unlockedMoveHighlights, 'classic_ring');
    if (!acc.activeMoveHighlight) acc.activeMoveHighlight = 'classic_ring';

    acc.unlockedReactionPacks = ensureArr(acc.unlockedReactionPacks, 'classic_pack');
    if (!acc.activeReactionPack) acc.activeReactionPack = 'classic_pack';

    acc.unlockedShowcaseCards = ensureArr(acc.unlockedShowcaseCards, 'sanctum_slate');
    if (!acc.activeShowcaseCard) acc.activeShowcaseCard = 'sanctum_slate';

    acc.unlockedMoveTrails = ensureArr(acc.unlockedMoveTrails, 'classic_none');
    if (!acc.activeMoveTrail) acc.activeMoveTrail = 'classic_none';

    // Tactical Abilities MUST be purchased or gifted — zero free defaults!
    const validAbilityIds = new Set(TACTICAL_ABILITY_ITEMS.map((i) => i.id));
    acc.unlockedTacticalAbilities = Array.isArray(acc.unlockedTacticalAbilities)
      ? Array.from(new Set(acc.unlockedTacticalAbilities.filter((id) => validAbilityIds.has(id))))
      : [];
    if (
      typeof acc.equippedTacticalAbility !== 'string' ||
      !acc.unlockedTacticalAbilities.includes(acc.equippedTacticalAbility)
    ) {
      acc.equippedTacticalAbility = '';
    }

    if (typeof acc.rankShields !== 'number') acc.rankShields = 0;
    if (typeof acc.doubleRewardUntil !== 'number') acc.doubleRewardUntil = 0;
    if (!Array.isArray(acc.matchHistory)) acc.matchHistory = [];
    if (!acc.dailyQuests) {
      acc.dailyQuests = {
        dateKey: new Date().toISOString().slice(0, 10),
        matchesPlayed: 0,
        aiWins: 0,
        onlineWins: 0,
        totalWins: 0,
        piecesCaptured: 0,
        claimedIds: []
      };
    } else if (typeof acc.dailyQuests.totalWins !== 'number') {
      acc.dailyQuests.totalWins = (acc.dailyQuests.aiWins || 0) + (acc.dailyQuests.onlineWins || 0);
    }
    return acc;
  }

  public loadCurrentUser(): UserAccount | null {
    try {
      const stored = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as UserAccount;
        const accounts = this.getAllAccounts();
        const fresh = accounts[parsed.username.toLowerCase()];
        if (fresh) {
          this.normalizeAccount(fresh);
          this.currentUser = fresh;
          return fresh;
        }
        if (parsed.username && parsed.playerId) {
          this.normalizeAccount(parsed);
          accounts[parsed.username.toLowerCase()] = parsed;
          this.saveAccounts(accounts);
          this.currentUser = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    this.currentUser = null;
    return null;
  }

  public getCurrentUser(): UserAccount | null {
    return this.currentUser;
  }

  public generatePlayerId(): string {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `WIZ-${num}`;
  }

  public getActiveReactionEmojis(user: UserAccount | null = this.currentUser): string[] {
    const packId = user?.activeReactionPack || 'classic_pack';
    const found = REACTION_PACK_ITEMS.find((p) => p.id === packId);
    return found?.emojis || ['⚔️', '👑', '💀', '👏', '⚡', '🛡️'];
  }

  private upsertIntoServerDirectory(acc: UserAccount, online = true) {
    const publicAcc = this.normalizeAccount({
      ...acc,
      password: '',
      isOnline: online,
      lastSeen: Date.now()
    });
    const idx = this.serverDirectory.findIndex((p) => p.playerId === publicAcc.playerId);
    if (idx >= 0) {
      this.serverDirectory[idx] = publicAcc;
    } else {
      this.serverDirectory.push(publicAcc);
    }
    this.notify('accounts_updated', null);
  }

  public register(
    usernameInput: string,
    passwordInput: string
  ): { ok: boolean; user?: UserAccount; error?: string; errorCode?: string } {
    const username = usernameInput.trim();
    const password = passwordInput.trim();

    if (!username || username.length < 3) {
      return {
        ok: false,
        errorCode: 'USERNAME_TOO_SHORT',
        error: 'Username must be at least 3 characters long.'
      };
    }
    if (!password || password.length > 128) {
      return {
        ok: false,
        errorCode: 'PASSWORD_REQUIRED',
        error: 'Please enter a password.'
      };
    }

    const accounts = this.getAllAccounts();
    const lower = username.toLowerCase();

    if (accounts[lower] || this.serverDirectory.some((p) => p.username.toLowerCase() === lower)) {
      return {
        ok: false,
        errorCode: 'USERNAME_TAKEN',
        error: 'This username is already taken. Please choose another or Sign In.'
      };
    }

    let playerId = this.generatePlayerId();
    const existingIds = new Set(Object.values(accounts).map((a) => a.playerId));
    while (existingIds.has(playerId)) {
      playerId = this.generatePlayerId();
    }

    const newAccount: UserAccount = this.normalizeAccount({
      username,
      password,
      playerId,
      wins: 0,
      losses: 0,
      draws: 0,
      gamesPlayed: 0,
      arcaneShards: 150,
      level: 1,
      xp: 0,
      rankPoints: 0,
      createdAt: Date.now(),
      lastSeen: Date.now()
    });

    accounts[lower] = newAccount;
    this.saveAccounts(accounts);
    this.upsertIntoServerDirectory(newAccount, true);
    this.setCurrentUser(newAccount);

    this.broadcast('player_registered', { username, playerId });
    this.pingPresence();
    this.queryPresence();
    void this.syncAccountWithServer(newAccount);

    return { ok: true, user: newAccount };
  }

  public async registerAsync(
    usernameInput: string,
    passwordInput: string
  ): Promise<{ ok: boolean; user?: UserAccount; error?: string; errorCode?: string }> {
    const username = usernameInput.trim();
    const password = passwordInput.trim();
    if (!username || username.length < 3) {
      return {
        ok: false,
        errorCode: 'USERNAME_TOO_SHORT',
        error: 'Username must be at least 3 characters long.'
      };
    }
    if (!password || password.length > 128) {
      return {
        ok: false,
        errorCode: 'PASSWORD_REQUIRED',
        error: 'Please enter a password.'
      };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/auth/register'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          player?: Partial<UserAccount>;
          sessionToken?: string;
          error?: string;
          errorCode?: string;
        };
        if (!res.ok || !data.ok || !data.player) {
          return {
            ok: false,
            errorCode: data.errorCode || (res.status === 409 ? 'USERNAME_TAKEN' : undefined),
            error: data.error || 'Could not register account.'
          };
        }
        const accounts = this.getAllAccounts();
        const saved = this.normalizeAccount({
          ...(data.player as UserAccount),
          password
        });
        accounts[saved.username.toLowerCase()] = saved;
        this.saveAccounts(accounts);
        if (data.sessionToken) {
          try {
            localStorage.setItem(STORAGE_SESSION_TOKEN_KEY, data.sessionToken);
          } catch {
            // ignore
          }
        }
        this.upsertIntoServerDirectory(saved, true);
        this.setCurrentUser(saved);
        this.pingPresence();
        void this.refreshInboxAndDirectory();
        return { ok: true, user: saved };
      } catch {
        // fallback below
      }
    }
    return this.register(username, password);
  }

  public login(
    usernameInput: string,
    passwordInput: string
  ): { ok: boolean; user?: UserAccount; error?: string; errorCode?: string } {
    const username = usernameInput.trim();
    const password = passwordInput.trim();

    if (!username || !password) {
      return {
        ok: false,
        errorCode: 'CREDENTIALS_REQUIRED',
        error: 'Please enter both username and password.'
      };
    }

    const accounts = this.getAllAccounts();
    const lower = username.toLowerCase();
    const existing = accounts[lower];

    if (!existing) {
      return {
        ok: false,
        errorCode: 'ACCOUNT_NOT_FOUND',
        error: 'Account not found. Please check your username or Register.'
      };
    }

    if (existing.password !== password) {
      return {
        ok: false,
        errorCode: 'WRONG_PASSWORD',
        error: 'Incorrect password. Please try again.'
      };
    }

    this.normalizeAccount(existing);
    existing.lastSeen = Date.now();
    accounts[lower] = existing;
    this.saveAccounts(accounts);
    this.upsertIntoServerDirectory(existing, true);
    this.setCurrentUser(existing);

    this.pingPresence();
    this.queryPresence();
    void this.syncAccountWithServer(existing);

    return { ok: true, user: existing };
  }

  public async loginAsync(
    usernameInput: string,
    passwordInput: string
  ): Promise<{
    ok: boolean;
    banned?: boolean;
    bannedReason?: string;
    user?: UserAccount;
    error?: string;
    errorCode?: string;
  }> {
    const username = usernameInput.trim();
    const password = passwordInput.trim();
    if (!username || !password) {
      return {
        ok: false,
        errorCode: 'CREDENTIALS_REQUIRED',
        error: 'Please enter both username and password.'
      };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/auth/login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          banned?: boolean;
          bannedReason?: string;
          player?: Partial<UserAccount>;
          sessionToken?: string;
          pendingGifts?: GiftBatch[];
          error?: string;
          errorCode?: string;
        };
        if (res.status === 403 && data?.banned) {
          return {
            ok: false,
            banned: true,
            bannedReason: data.bannedReason || '',
            error: data.error || 'This account has been banned.'
          };
        }
        if (res.ok && data.ok && data.player) {
          const accounts = this.getAllAccounts();
          const saved = this.normalizeAccount({
            ...(data.player as UserAccount),
            password
          });
          accounts[saved.username.toLowerCase()] = saved;
          this.saveAccounts(accounts);
          if (data.sessionToken) {
            try {
              localStorage.setItem(STORAGE_SESSION_TOKEN_KEY, data.sessionToken);
            } catch {
              // ignore
            }
          }
          this.upsertIntoServerDirectory(saved, true);
          this.setCurrentUser(saved);
          this.pingPresence();
          void this.refreshInboxAndDirectory();
          if (Array.isArray(data.pendingGifts) && data.pendingGifts.length > 0) {
            const acked = this.getLocallyAckedGiftIds();
            const pending = data.pendingGifts.filter((g) => !g.acknowledged && !acked.has(g.batchId));
            if (pending.length > 0) this.notify('pending_gifts', pending);
          }
          return { ok: true, user: saved };
        }
        // If server returned 401 (wrong password), return directly
        if (res.status === 401) {
          return {
            ok: false,
            errorCode: data.errorCode || 'WRONG_PASSWORD',
            error: data.error || 'Incorrect password.'
          };
        }
        // If 404 on server, check if an older local-only account existed so we migrate instead of locking out
        const localRes = this.login(username, password);
        if (localRes.ok) return localRes;
        return {
          ok: false,
          errorCode: data.errorCode || 'ACCOUNT_NOT_FOUND',
          error: data.error || 'Account not found.'
        };
      } catch {
        // network offline fallback
      }
    }
    return this.login(username, password);
  }

  public async resumeSessionAsync(): Promise<UserAccount | null> {
    if (typeof fetch !== 'function' || this.isStaticHost()) return this.currentUser;
    try {
      let sessionToken = '';
      try {
        sessionToken = localStorage.getItem(STORAGE_SESSION_TOKEN_KEY) || '';
      } catch {
        // ignore
      }
      if (!sessionToken && !this.currentUser?.playerId) {
        await this.fetchGlobalDirectory();
        return null;
      }
      const res = await fetch(buildApiUrl('/api/auth/resume'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          playerId: this.currentUser?.playerId || ''
        })
      });
      if (res.status === 403) {
        const errData = (await res.json()) as {
          banned?: boolean;
          bannedReason?: string;
          error?: string;
        };
        if (errData?.banned) {
          this.logout();
          this.notify('player_banned', {
            bannedReason: errData.bannedReason || '',
            error: errData.error || 'This account has been banned.'
          });
          return null;
        }
      }
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          player?: Partial<UserAccount>;
          sessionToken?: string;
          pendingGifts?: GiftBatch[];
        };
        if (data.ok && data.player) {
          if (data.sessionToken) {
            try {
              localStorage.setItem(STORAGE_SESSION_TOKEN_KEY, data.sessionToken);
            } catch {
              // ignore
            }
          }
          this.mergeServerAccountIntoLocal(data.player, true);
          const acked = this.getLocallyAckedGiftIds();
          const pending = Array.isArray(data.pendingGifts)
            ? data.pendingGifts.filter((g) => !g.acknowledged && !acked.has(g.batchId))
            : [];
          if (pending.length > 0) {
            this.notify('pending_gifts', pending);
          }
        }
      } else if (this.currentUser) {
        await this.syncAccountWithServer(this.currentUser);
      }
    } catch {
      // ignore offline
    }
    await this.refreshInboxAndDirectory();
    return this.currentUser;
  }

  public logout() {
    this.handleLeave();
    this.currentUser = null;
    try {
      localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
      localStorage.removeItem(STORAGE_SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
    this.notify('user_logout', null);
  }

  public recordMatchResult(
    won: boolean,
    isDraw = false,
    mode: 'online' | 'ai' | 'pass_play' = 'online',
    piecesCaptured = 0,
    opponentName = ''
  ): { shardsDelta: number; xpDelta: number; rankDelta: number } {
    if (!this.currentUser) return { shardsDelta: 0, xpDelta: 0, rankDelta: 0 };
    const now = Date.now();
    const matchId = `mh_${now}_${Math.random().toString(36).slice(2, 7)}`;

    // Pass & Play: ZERO diamonds and ZERO XP / Rank progression
    if (mode === 'pass_play') {
      const entry: MatchHistoryEntry = {
        id: matchId,
        mode: 'pass_play',
        result: isDraw ? 'draw' : won ? 'win' : 'loss',
        opponentName: 'Pass & Play (Local)',
        shardsDelta: 0,
        xpDelta: 0,
        rankDelta: 0,
        boardTheme: this.currentUser.equippedBoardTheme || 'obsidian',
        timestamp: now
      };
      const accounts = this.getAllAccounts();
      const lower = this.currentUser.username.toLowerCase();
      const acc = this.normalizeAccount(accounts[lower] || { ...this.currentUser });
      acc.matchHistory = [entry, ...(acc.matchHistory || [])].slice(0, 20);
      accounts[lower] = acc;
      this.saveAccounts(accounts);
      this.setCurrentUser(acc);
      void this.reportLocalMatchToServer('pass_play', entry.result, piecesCaptured, matchId);
      return { shardsDelta: 0, xpDelta: 0, rankDelta: 0 };
    }

    const accounts = this.getAllAccounts();
    const lower = this.currentUser.username.toLowerCase();
    const acc = this.normalizeAccount(accounts[lower] || { ...this.currentUser });
    const hasBooster = (acc.doubleRewardUntil || 0) > now;
    const aiWinBase = this.liveConfig.aiWinShards ?? 20;
    const onlineEntry = this.liveConfig.onlineEntryFee ?? 50;
    const onlinePot = this.liveConfig.onlineWinPot ?? 100;

    let shardsDelta = 0;
    let xpDelta = 0;
    let rankDelta = 0;

    acc.gamesPlayed += 1;
    if (!acc.dailyQuests || acc.dailyQuests.dateKey !== new Date().toISOString().slice(0, 10)) {
      acc.dailyQuests = {
        dateKey: new Date().toISOString().slice(0, 10),
        matchesPlayed: 0,
        aiWins: 0,
        onlineWins: 0,
        totalWins: 0,
        piecesCaptured: 0,
        claimedIds: []
      };
    }
    acc.dailyQuests.matchesPlayed += 1;
    acc.dailyQuests.piecesCaptured += Math.max(0, piecesCaptured);

    if (mode === 'ai') {
      if (isDraw) {
        acc.draws += 1;
        shardsDelta = Math.max(0, Math.floor(aiWinBase / 2));
        xpDelta = 15;
        rankDelta = 2;
        acc.arcaneShards = (acc.arcaneShards || 0) + shardsDelta;
      } else if (won) {
        acc.wins += 1;
        acc.dailyQuests.aiWins += 1;
        acc.dailyQuests.totalWins = Math.max((acc.dailyQuests.totalWins || 0) + 1, acc.dailyQuests.aiWins + acc.dailyQuests.onlineWins);
        shardsDelta = hasBooster ? aiWinBase * 2 : aiWinBase;
        xpDelta = hasBooster ? 70 : 35; // Slower than online
        rankDelta = 8;
        acc.arcaneShards = (acc.arcaneShards || 0) + shardsDelta;
      } else {
        acc.losses += 1;
        shardsDelta = 0; // Lose 0 diamonds vs AI
        xpDelta = 10;
        rankDelta = 0;
      }
      void this.reportLocalMatchToServer(
        'ai',
        isDraw ? 'draw' : won ? 'win' : 'loss',
        piecesCaptured,
        matchId
      );
    } else {
      // Online 1v1
      if (isDraw) {
        acc.draws += 1;
        shardsDelta = onlineEntry; // Return entry stake on draw
        xpDelta = 35;
        rankDelta = 5;
        acc.arcaneShards = (acc.arcaneShards || 0) + onlineEntry;
      } else if (won) {
        acc.wins += 1;
        acc.dailyQuests.onlineWins += 1;
        acc.dailyQuests.totalWins = Math.max((acc.dailyQuests.totalWins || 0) + 1, acc.dailyQuests.aiWins + acc.dailyQuests.onlineWins);
        shardsDelta = hasBooster ? onlinePot + 25 : onlinePot;
        xpDelta = hasBooster ? 240 : 120;
        rankDelta = 35;
        acc.arcaneShards = (acc.arcaneShards || 0) + shardsDelta;
      } else {
        acc.losses += 1;
        shardsDelta = 0;
        xpDelta = 15;
        if ((acc.rankShields || 0) > 0) {
          acc.rankShields = (acc.rankShields || 1) - 1;
          rankDelta = 0;
        } else {
          rankDelta = -12;
        }
      }
    }

    let nextXp = (acc.xp || 0) + xpDelta;
    let nextLevel = acc.level || 1;
    while (nextXp >= xpForLevel(nextLevel)) {
      nextXp -= xpForLevel(nextLevel);
      nextLevel += 1;
    }
    acc.xp = nextXp;
    acc.level = nextLevel;
    acc.rankPoints = Math.max(0, (acc.rankPoints || 0) + rankDelta);

    const historyEntry: MatchHistoryEntry = {
      id: matchId,
      mode,
      result: isDraw ? 'draw' : won ? 'win' : 'loss',
      opponentName: opponentName || (mode === 'ai' ? 'Sanctum AI' : 'Online Rival'),
      shardsDelta: mode === 'online' && !won && !isDraw ? -onlineEntry : shardsDelta,
      xpDelta,
      rankDelta,
      boardTheme: acc.equippedBoardTheme || 'obsidian',
      timestamp: now
    };
    acc.matchHistory = [historyEntry, ...(acc.matchHistory || [])].slice(0, 20);
    acc.lastSeen = now;

    accounts[lower] = acc;
    this.saveAccounts(accounts);
    this.setCurrentUser(acc);
    this.notify('stats_updated', acc);
    return { shardsDelta, xpDelta, rankDelta };
  }

  private async reportLocalMatchToServer(
    mode: 'ai' | 'pass_play',
    result: 'win' | 'loss' | 'draw',
    piecesCaptured: number,
    matchId: string
  ) {
    if (!this.currentUser || typeof fetch !== 'function' || this.isStaticHost()) return;
    try {
      const res = await this.fetchWithTimeout(buildApiUrl('/api/match/record-local'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: this.currentUser.playerId,
          mode,
          result,
          piecesCaptured,
          matchId
        })
      });
      if (res.ok) {
        const data = (await res.json()) as { player?: Partial<UserAccount> };
        if (data.player) {
          this.mergeServerAccountIntoLocal(data.player, true);
        }
      }
    } catch {
      // ignore offline
    }
  }

  public async awardRewardedAdAsync(): Promise<{ ok: boolean; amount: number; user?: UserAccount }> {
    const fallbackAmount = this.liveConfig.rewardedAdShards || 50;
    if (!this.currentUser) return { ok: false, amount: 0 };
    if (typeof fetch === 'function' && !this.isStaticHost()) {
      try {
        const res = await fetch(buildApiUrl('/api/players/reward-ad'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: this.currentUser.playerId })
        });
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            amount?: number;
            player?: Partial<UserAccount>;
          };
          if (data.ok && data.player) {
            this.mergeServerAccountIntoLocal(data.player, true);
            this.notify('shards_updated', {
              balance: this.currentUser?.arcaneShards || 0,
              delta: data.amount || fallbackAmount,
              reason: 'rewarded_ad'
            });
            return {
              ok: true,
              amount: data.amount || fallbackAmount,
              user: this.currentUser || undefined
            };
          }
        }
      } catch {
        // fallback below
      }
    }
    this.awardArcaneShards(fallbackAmount, 'rewarded_ad');
    return { ok: true, amount: fallbackAmount, user: this.currentUser || undefined };
  }

  public awardArcaneShards(amount: number, reason = 'rewarded_ad'): number {
    if (!this.currentUser || amount <= 0) return this.currentUser?.arcaneShards || 0;
    const accounts = this.getAllAccounts();
    const lower = this.currentUser.username.toLowerCase();
    const acc = accounts[lower];
    if (acc) {
      acc.arcaneShards = (acc.arcaneShards || 0) + amount;
      acc.lastSeen = Date.now();
      accounts[lower] = acc;
      this.saveAccounts(accounts);
      this.setCurrentUser(acc);
      this.notify('shards_updated', { balance: acc.arcaneShards, delta: amount, reason });
      void this.syncAccountWithServer(acc);
      return acc.arcaneShards;
    }
    return this.currentUser.arcaneShards;
  }

  public spendArcaneShards(amount: number): boolean {
    if (!this.currentUser || (this.currentUser.arcaneShards || 0) < amount) {
      return false;
    }
    const accounts = this.getAllAccounts();
    const lower = this.currentUser.username.toLowerCase();
    const acc = accounts[lower];
    if (acc && (acc.arcaneShards || 0) >= amount) {
      acc.arcaneShards -= amount;
      acc.lastSeen = Date.now();
      accounts[lower] = acc;
      this.saveAccounts(accounts);
      this.setCurrentUser(acc);
      this.notify('shards_updated', { balance: acc.arcaneShards, delta: -amount, reason: 'spend' });
      void this.syncAccountWithServer(acc);
      return true;
    }
    return false;
  }

  // --- Live Config Helpers ---

  public getLiveConfig(): LiveGameConfig {
    return this.liveConfig;
  }

  public isAbilityDisabled(abilityId: string): boolean {
    return Boolean(this.liveConfig.disabledAbilities?.includes(abilityId));
  }

  public getAppVersionState(): AppVersionUpdateInfo {
    return {
      updateAvailable: this.updateAvailable,
      initialBuildId: this.initialBuildId,
      latestBuildId: this.latestBuildId || this.initialBuildId,
      liveUpdateNonce: this.liveConfig.liveUpdateNonce || 1
    };
  }

  private startVersionPolling() {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    void this.checkAppVersion();
    this.versionCheckTimer = window.setInterval(() => {
      void this.checkAppVersion();
    }, 60000);
  }

  public async checkAppVersion(): Promise<AppVersionUpdateInfo | null> {
    if (typeof fetch !== 'function' || this.isStaticHost()) return null;
    try {
      const res = await this.fetchWithTimeout(buildApiUrl(`/api/version?t=${Date.now()}`), {
        cache: 'no-store'
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        ok?: boolean;
        buildId?: string;
        liveUpdateNonce?: number;
      };
      if (!data.ok || !data.buildId) return null;
      if (!this.initialBuildId) {
        this.initialBuildId = data.buildId;
        this.latestBuildId = data.buildId;
      } else {
        this.latestBuildId = data.buildId;
        if (data.buildId !== this.initialBuildId) {
          this.updateAvailable = true;
        }
      }
      const prevNonce = this.liveConfig.liveUpdateNonce || 1;
      if (typeof data.liveUpdateNonce === 'number' && data.liveUpdateNonce > prevNonce) {
        await this.fetchLiveConfig();
      }
      const info: AppVersionUpdateInfo = {
        updateAvailable: this.updateAvailable,
        initialBuildId: this.initialBuildId,
        latestBuildId: this.latestBuildId,
        liveUpdateNonce: data.liveUpdateNonce || prevNonce
      };
      if (this.updateAvailable) {
        this.notify('app_update_available', info);
      }
      return info;
    } catch {
      return null;
    }
  }

  public applyAppUpdate() {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('v', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  }

  public async sendRoomAbilityAsync(
    roomCode: string,
    payload: {
      color: 'w' | 'b';
      abilityId: string;
      action?: 'activate' | 'consume' | 'clear';
      target?: { r: number; c: number } | null;
    }
  ): Promise<boolean> {
    if (!roomCode || typeof fetch !== 'function' || this.isStaticHost()) return false;
    try {
      const res = await this.fetchWithTimeout(
        buildApiUrl(`/api/rooms/${encodeURIComponent(roomCode)}/ability`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      );
      return res.ok;
    } catch {
      return false;
    }
  }

  public getLatestBroadcastAlert(): AdminBroadcastAlert | null {
    return this.latestBroadcastAlert;
  }

  public getEffectivePrice(category: string, itemId: string, defaultCost: number): number {
    const key = `${category}:${itemId}`;
    const override = this.liveConfig.itemPriceOverrides?.[key];
    return typeof override === 'number' && Number.isFinite(override) && override >= 0
      ? override
      : defaultCost;
  }

  public async fetchLiveConfig(): Promise<LiveGameConfig> {
    if (typeof fetch !== 'function' || this.isStaticHost()) return this.liveConfig;
    try {
      const res = await fetch(buildApiUrl(`/api/config/live?t=${Date.now()}`), { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          config?: LiveGameConfig;
          latestBroadcastAlert?: AdminBroadcastAlert | null;
        };
        if (data.ok && data.config) {
          this.liveConfig = {
            ...DEFAULT_LIVE_CONFIG,
            ...data.config,
            itemPriceOverrides: data.config.itemPriceOverrides || {}
          };
          this.notify('live_config_updated', this.liveConfig);
        }
        if (data.latestBroadcastAlert !== undefined) {
          this.latestBroadcastAlert = data.latestBroadcastAlert || null;
          this.notify('admin_alert', this.latestBroadcastAlert);
        }
      }
    } catch {
      // ignore offline
    }
    return this.liveConfig;
  }

  // --- Consumables, Mystery Crates, Daily Quests & Rename Ticket ---

  public async buyConsumableAsync(
    kind: 'rank_shield' | 'double_booster'
  ): Promise<{ ok: boolean; insufficientFunds?: boolean; error?: string; user?: UserAccount }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    const lockKey = `consumable:${kind}`;
    if (this.inFlightKeys.has(lockKey)) {
      return { ok: false, error: 'Request already in progress.' };
    }
    const cost = this.getEffectivePrice('consumable', kind, kind === 'rank_shield' ? 300 : 450);
    if ((this.currentUser.arcaneShards || 0) < cost) {
      return {
        ok: false,
        insufficientFunds: true,
        error: `Insufficient gems! Requires ${cost.toLocaleString()} 💎.`
      };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      this.inFlightKeys.add(lockKey);
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/store/purchase'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: this.currentUser.playerId,
            category: 'consumable',
            itemId: kind
          })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          insufficientFunds?: boolean;
          error?: string;
          player?: Partial<UserAccount>;
        };
        if (!res.ok || !data.ok || !data.player) {
          return {
            ok: false,
            insufficientFunds: Boolean(data.insufficientFunds),
            error: data.error || 'Purchase failed.'
          };
        }
        this.mergeServerAccountIntoLocal(data.player, true);
        this.notify('shards_updated', {
          balance: this.currentUser?.arcaneShards || 0,
          delta: -cost,
          reason: kind
        });
        return { ok: true, user: this.currentUser || undefined };
      } catch {
        return this.buyConsumable(kind);
      } finally {
        this.inFlightKeys.delete(lockKey);
      }
    }
    return this.buyConsumable(kind);
  }

  public buyConsumable(kind: 'rank_shield' | 'double_booster'): { ok: boolean; error?: string; user?: UserAccount } {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    const cost = this.getEffectivePrice('consumable', kind, kind === 'rank_shield' ? 300 : 450);
    if ((this.currentUser.arcaneShards || 0) < cost) {
      return { ok: false, error: `Requires ${cost} 💎 Arcane Shards.` };
    }
    const accounts = this.getAllAccounts();
    const lower = this.currentUser.username.toLowerCase();
    const acc = this.normalizeAccount(accounts[lower] || { ...this.currentUser });
    acc.arcaneShards -= cost;
    if (kind === 'rank_shield') {
      acc.rankShields = (acc.rankShields || 0) + 1;
    } else {
      acc.doubleRewardUntil = Math.max(Date.now(), acc.doubleRewardUntil || 0) + 2 * 60 * 60 * 1000;
    }
    acc.lastSeen = Date.now();
    accounts[lower] = acc;
    this.saveAccounts(accounts);
    this.setCurrentUser(acc);
    void this.syncAccountWithServer(acc);
    return { ok: true, user: acc };
  }

  public async openMysteryCrateAsync(
    tier: 'silver' | 'golden' | 'legendary'
  ): Promise<{
    ok: boolean;
    error?: string;
    reward?: { type: string; label: string; emoji: string; shardsWon: number; grantedItem?: GiftItemSpec | null };
    user?: UserAccount;
  }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    const lockKey = `crate:${tier}`;
    if (this.inFlightKeys.has(lockKey)) {
      return { ok: false, error: 'Crate opening already in progress.' };
    }
    if (typeof fetch === 'function' && !this.isStaticHost()) {
      this.inFlightKeys.add(lockKey);
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/store/crate'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: this.currentUser.playerId, tier })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          reward?: { type: string; label: string; emoji: string; shardsWon: number; grantedItem?: GiftItemSpec | null };
          player?: Partial<UserAccount>;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Could not open crate.' };
        }
        if (data.player) {
          this.mergeServerAccountIntoLocal(data.player, true);
        }
        return { ok: true, reward: data.reward, user: this.currentUser || undefined };
      } catch {
        // ignore network error
      } finally {
        this.inFlightKeys.delete(lockKey);
      }
    }
    return { ok: false, error: 'Server required to open Mystery Crates.' };
  }

  public async claimDailyQuestAsync(
    questId: string
  ): Promise<{ ok: boolean; rewardShards?: number; error?: string; user?: UserAccount }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    const lockKey = `quest:${questId}`;
    if (this.inFlightKeys.has(lockKey)) return { ok: false, error: 'Claim already in progress.' };
    if (typeof fetch === 'function' && !this.isStaticHost()) {
      this.inFlightKeys.add(lockKey);
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/quests/claim'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: this.currentUser.playerId, questId })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          rewardShards?: number;
          error?: string;
          player?: Partial<UserAccount>;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Could not claim quest.' };
        }
        if (data.player) {
          this.mergeServerAccountIntoLocal(data.player, true);
        }
        return { ok: true, rewardShards: data.rewardShards, user: this.currentUser || undefined };
      } catch {
        // fallback below
      } finally {
        this.inFlightKeys.delete(lockKey);
      }
    }
    return { ok: false, error: 'Connection unavailable.' };
  }

  public async renameWithTicketAsync(
    newUsername: string
  ): Promise<{ ok: boolean; insufficientFunds?: boolean; error?: string; user?: UserAccount }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    const clean = newUsername.trim().slice(0, 24);
    if (clean.length < 3) return { ok: false, error: 'Username must be at least 3 characters.' };
    const cost = this.getEffectivePrice('service', 'rename_ticket', 500);
    if ((this.currentUser.arcaneShards || 0) < cost) {
      return {
        ok: false,
        insufficientFunds: true,
        error: `Insufficient gems! Requires ${cost.toLocaleString()} 💎 for Rename Ticket.`
      };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/auth/rename'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: this.currentUser.playerId,
            newUsername: clean,
            cost
          })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          insufficientFunds?: boolean;
          error?: string;
          player?: Partial<UserAccount>;
        };
        if (!res.ok || !data.ok || !data.player) {
          return {
            ok: false,
            insufficientFunds: Boolean(data.insufficientFunds),
            error: data.error || 'Could not rename account.'
          };
        }
        const accounts = this.getAllAccounts();
        const oldLower = this.currentUser.username.toLowerCase();
        const pwd = this.currentUser.password;
        delete accounts[oldLower];
        const updated = this.normalizeAccount({
          ...(data.player as UserAccount),
          password: pwd
        });
        accounts[updated.username.toLowerCase()] = updated;
        this.saveAccounts(accounts);
        this.setCurrentUser(updated);
        void this.fetchGlobalDirectory();
        return { ok: true, user: updated };
      } catch {
        // ignore
      }
    }
    return { ok: false, error: 'Connection unavailable.' };
  }

  // --- Cosmetics & Board Priority ---

  public getCatalogForCategory(category: CosmeticCategory): CosmeticItem[] {
    switch (category) {
      case 'title':
        return PRESTIGE_TITLES;
      case 'frame':
        return PROFILE_FRAMES;
      case 'banner':
        return BANNER_GRADIENTS;
      case 'boardTheme':
        return BOARD_THEMES;
      case 'captureFx':
        return CAPTURE_FX_ITEMS;
      case 'royalAura':
        return ROYAL_AURA_ITEMS;
      case 'pedestal':
        return PEDESTAL_ITEMS;
      case 'moveHighlight':
        return MOVE_HIGHLIGHT_ITEMS;
      case 'reactionPack':
        return REACTION_PACK_ITEMS;
      case 'showcaseCard':
        return SHOWCASE_CARD_ITEMS;
      case 'moveTrail':
        return MOVE_TRAIL_ITEMS;
      case 'tacticalAbility':
        return TACTICAL_ABILITY_ITEMS;
    }
  }

  public pickBestBoardForPlayers(
    p1: UserAccount | null | undefined,
    p2: UserAccount | null | undefined,
    lang: ServiceLang = 'en'
  ): { boardTheme: string; ownerName: string; boardName: string } {
    const b1 = p1?.equippedBoardTheme || 'obsidian';
    const b2 = p2?.equippedBoardTheme || 'obsidian';
    const rank1 = BOARD_PRIORITY[b1] || 1;
    const rank2 = BOARD_PRIORITY[b2] || 1;
    const chosenId = rank2 > rank1 && p2 ? b2 : b1;
    const ownerName = rank2 > rank1 && p2 ? p2.username : p1?.username || p2?.username || 'Sanctum';
    const meta = BOARD_THEMES.find((b) => b.id === chosenId) || BOARD_THEMES[0];
    return { boardTheme: chosenId, ownerName, boardName: getLocalizedItemName(meta, lang) };
  }

  public checkCosmeticRequirements(
    acc: UserAccount | null,
    item: CosmeticItem,
    unlockedList?: string[],
    category?: CosmeticCategory,
    lang: ServiceLang = 'en'
  ): { unlocked: boolean; canUnlock: boolean; effectiveCost: number; insufficientFunds: boolean; reasons: string[] } {
    const effectiveCost = category
      ? this.getEffectivePrice(category, item.id, item.cost)
      : item.cost;
    if (!acc) {
      return {
        unlocked: false,
        canUnlock: false,
        effectiveCost,
        insufficientFunds: true,
        reasons: [lang === 'ar' ? 'يتطلب تسجيل الدخول' : lang === 'fr' ? 'Connexion requise' : 'Sign in required']
      };
    }
    if (
      (unlockedList && unlockedList.includes(item.id)) ||
      (category !== 'tacticalAbility' && effectiveCost === 0)
    ) {
      return {
        unlocked: true,
        canUnlock: true,
        effectiveCost,
        insufficientFunds: false,
        reasons: []
      };
    }
    const reasons: string[] = [];
    const winRate = acc.gamesPlayed > 0 ? Math.round((acc.wins / acc.gamesPlayed) * 100) : 0;

    if (item.requiredTitleId) {
      const unlockedTitles = acc.unlockedTitles || [];
      if (!unlockedTitles.includes(item.requiredTitleId)) {
        const reqTitle = PRESTIGE_TITLES.find((t) => t.id === item.requiredTitleId);
        const titleLabel = reqTitle ? getLocalizedItemName(reqTitle, lang) : item.requiredTitleId;
        const prefix = lang === 'ar' ? 'يتطلب لقب:' : lang === 'fr' ? 'Titre requis :' : 'Title:';
        reasons.push(`${prefix} ${titleLabel}`);
      }
    }
    if (item.minWins && acc.wins < item.minWins) {
      const lbl = lang === 'ar' ? 'انتصارات' : lang === 'fr' ? 'Victoires' : 'Wins';
      reasons.push(`${acc.wins}/${item.minWins} ${lbl}`);
    }
    if (item.minGames && acc.gamesPlayed < item.minGames) {
      const lbl = lang === 'ar' ? 'مباريات' : lang === 'fr' ? 'Matchs' : 'Games';
      reasons.push(`${acc.gamesPlayed}/${item.minGames} ${lbl}`);
    }
    if (item.minWinRate && winRate < item.minWinRate) {
      const lbl = lang === 'ar' ? 'نسبة الفوز' : lang === 'fr' ? 'Taux' : 'Win Rate';
      reasons.push(`${winRate}%/${item.minWinRate}% ${lbl}`);
    }
    const insufficientFunds = effectiveCost > 0 && (acc.arcaneShards ?? 0) < effectiveCost;
    if (insufficientFunds) {
      reasons.push(`${acc.arcaneShards ?? 0}/${effectiveCost.toLocaleString()} 💎`);
    }
    return {
      unlocked: false,
      canUnlock: reasons.length === 0,
      effectiveCost,
      insufficientFunds,
      reasons
    };
  }

  public hasSpecialBoard(acc: UserAccount | null): boolean {
    if (!acc) return false;
    if (acc.equippedBoardTheme && acc.equippedBoardTheme !== 'obsidian') return true;
    const unlocked = acc.unlockedBoardThemes || [];
    return unlocked.some((id) => id !== 'obsidian');
  }

  public async unlockAndEquipCosmeticAsync(
    category: CosmeticCategory,
    itemId: string
  ): Promise<{ ok: boolean; insufficientFunds?: boolean; error?: string; user?: UserAccount }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };

    const catalog = this.getCatalogForCategory(category);
    const item = catalog.find((c) => c.id === itemId);
    if (!item) return { ok: false, error: 'Cosmetic item not found.' };

    const lockKey = `cosmetic:${category}:${itemId}`;
    if (this.inFlightKeys.has(lockKey)) {
      return { ok: false, error: 'Purchase already in progress.' };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      this.inFlightKeys.add(lockKey);
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/store/purchase'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: this.currentUser.playerId,
            category,
            itemId
          })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          purchased?: boolean;
          cost?: number;
          insufficientFunds?: boolean;
          error?: string;
          player?: Partial<UserAccount>;
        };
        if (!res.ok || !data.ok || !data.player) {
          return {
            ok: false,
            insufficientFunds: Boolean(data.insufficientFunds),
            error: data.error || 'Could not complete purchase.'
          };
        }
        this.mergeServerAccountIntoLocal(data.player, true);
        if (data.purchased && (data.cost || 0) > 0) {
          this.notify('shards_updated', {
            balance: this.currentUser?.arcaneShards || 0,
            delta: -(data.cost || 0),
            reason: `${category}:${itemId}`
          });
        }
        this.notify('cosmetics_updated', { category, itemId, user: this.currentUser });
        return { ok: true, user: this.currentUser || undefined };
      } catch {
        return { ok: false, error: 'Server connection error during purchase.' };
      } finally {
        this.inFlightKeys.delete(lockKey);
      }
    }
    return this.unlockAndEquipCosmetic(category, itemId);
  }

  public unlockAndEquipCosmetic(
    category: CosmeticCategory,
    itemId: string
  ): { ok: boolean; error?: string; user?: UserAccount } {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };

    const catalog = this.getCatalogForCategory(category);
    const item = catalog.find((c) => c.id === itemId);
    if (!item) return { ok: false, error: 'Cosmetic item not found.' };

    const accounts = this.getAllAccounts();
    const lower = this.currentUser.username.toLowerCase();
    const acc = this.normalizeAccount(accounts[lower] || { ...this.currentUser });

    const fieldMap: Record<
      CosmeticCategory,
      { unlocked: keyof UserAccount; equipped: keyof UserAccount }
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

    const keys = fieldMap[category];
    const list = (acc[keys.unlocked] as string[] | undefined) || [];
    const effectiveCost = this.getEffectivePrice(category, item.id, item.cost);
    const alreadyUnlocked =
      list.includes(item.id) || (category !== 'tacticalAbility' && effectiveCost === 0);

    if (!alreadyUnlocked) {
      const check = this.checkCosmeticRequirements(acc, item, list, category);
      if (!check.canUnlock) {
        return { ok: false, error: `Requirements not met: ${check.reasons.join(' • ')}` };
      }
      acc.arcaneShards = Math.max(0, (acc.arcaneShards || 0) - effectiveCost);
      list.push(item.id);
      (acc[keys.unlocked] as string[]) = list;
    }

    (acc[keys.equipped] as string) = item.id;
    acc.lastSeen = Date.now();
    accounts[lower] = acc;
    this.saveAccounts(accounts);
    this.setCurrentUser(acc);
    this.notify('cosmetics_updated', { category, itemId, user: acc });
    void this.syncAccountWithServer(acc);
    return { ok: true, user: acc };
  }

  public getDisplayTitle(acc: UserAccount | null, lang: ServiceLang = 'en'): string {
    if (!acc) {
      return lang === 'ar'
        ? 'مبتدئ الكاتدرائية ✦'
        : lang === 'fr'
        ? 'Initié du Sanctum ✦'
        : 'Initiate Novice ✦';
    }
    const equipped = acc.equippedTitle || 'auto';
    if (equipped !== 'auto') {
      const found = PRESTIGE_TITLES.find((t) => t.id === equipped);
      if (found) return getLocalizedItemName(found, lang);
      if (equipped === 'sanctum_duelist') {
        const p = PRESTIGE_TITLES.find((t) => t.id === 'pro');
        return p ? getLocalizedItemName(p, lang) : 'محترف · Pro ⚔️';
      }
      if (equipped === 'obsidian_tactician') {
        const k = PRESTIGE_TITLES.find((t) => t.id === 'king');
        return k ? getLocalizedItemName(k, lang) : 'الملك · The King 👑';
      }
      if (equipped === 'eternal_grandmaster') {
        const l = PRESTIGE_TITLES.find((t) => t.id === 'legend');
        return l ? getLocalizedItemName(l, lang) : 'الأسطورة · The Legend ⚡';
      }
    }
    const shards = acc.arcaneShards ?? 150;
    if (shards >= 4000) {
      return lang === 'ar'
        ? 'سيد الكاتدرائية 👑'
        : lang === 'fr'
        ? 'Archonte du Sanctum 👑'
        : 'Archon of the Sanctum 👑';
    }
    if (shards >= 1800) {
      return lang === 'ar'
        ? 'كبير السحرة ⚡'
        : lang === 'fr'
        ? 'Grand Archimage ⚡'
        : 'High Archmage ⚡';
    }
    if (shards >= 800) {
      return lang === 'ar'
        ? 'فارس الهيكل ⚔️'
        : lang === 'fr'
        ? 'Templier du Sanctum ⚔️'
        : 'Sanctum Templar ⚔️';
    }
    if (shards >= 300) {
      return lang === 'ar'
        ? 'فارس الكاتدرائية 🛡️'
        : lang === 'fr'
        ? 'Chevalier Acolyte 🛡️'
        : 'Acolyte Knight 🛡️';
    }
    return lang === 'ar'
      ? 'مبتدئ الكاتدرائية ✦'
      : lang === 'fr'
      ? 'Initié du Sanctum ✦'
      : 'Initiate Novice ✦';
  }

  public getAllAccounts(): Record<string, UserAccount> {
    try {
      const raw = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  public getGlobalDirectory(): UserAccount[] {
    const localList = Object.values(this.getAllAccounts());
    const mergedMap = new Map<string, UserAccount>();

    for (const acc of localList) {
      mergedMap.set(acc.playerId, acc);
    }
    for (const srvAcc of this.serverDirectory) {
      mergedMap.set(srvAcc.playerId, srvAcc);
    }

    const sorted = Array.from(mergedMap.values()).sort((a, b) => {
      const scoreA = (a.rankPoints || 0) * 10 + (a.level || 1) * 100 + a.wins * 25;
      const scoreB = (b.rankPoints || 0) * 10 + (b.level || 1) * 100 + b.wins * 25;
      return scoreB - scoreA || (b.arcaneShards || 0) - (a.arcaneShards || 0);
    });
    const topId = this.topOnePlayerId || sorted[0]?.playerId || null;
    return sorted.map((p) => ({
      ...p,
      isOnline: this.isPlayerOnline(p.playerId),
      isTopOne: Boolean(topId && p.playerId === topId)
    }));
  }

  /**
   * Champions Leaderboard: returns strictly the Top 1000 ranked players worldwide.
   */
  public getTopChampions(limit = 1000): UserAccount[] {
    return this.getGlobalDirectory().slice(0, Math.max(1, limit));
  }

  private saveAccounts(accounts: Record<string, UserAccount>) {
    try {
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(accounts));
      this.notify('accounts_updated', accounts);
    } catch {
      // ignore
    }
  }

  private setCurrentUser(user: UserAccount) {
    this.currentUser = user;
    try {
      localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(user));
    } catch {
      // ignore
    }
    this.notify('user_login', user);
  }

  // --- Real-Time Presence & Discovery (Server + BroadcastChannel) ---

  private startHeartbeat() {
    this.pingPresence();
    let ticks = 0;
    this.heartbeatTimer = window.setInterval(() => {
      this.pingPresence();
      ticks += 1;
      if (ticks % 3 === 0) {
        void this.fetchGlobalDirectory();
      }
    }, 4000);
  }

  public queryPresence() {
    this.broadcast('presence_query', { requester: this.currentUser?.playerId || 'anon' });
    this.pingPresence();
    void this.fetchGlobalDirectory();
  }

  public pingPresence() {
    if (!this.currentUser) return;
    const payload: OnlinePresence = {
      playerId: this.currentUser.playerId,
      username: this.currentUser.username,
      lastPing: Date.now()
    };
    this.broadcast('presence_ping', payload);
    this.updatePresence(payload);
    if (typeof fetch === 'function' && !this.isStaticHost()) {
      void fetch(buildApiUrl('/api/presence/ping'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.currentUser.playerId })
      }).catch(() => {});
    }
  }

  public handleLeave() {
    if (!this.currentUser) return;
    const playerId = this.currentUser.playerId;
    this.broadcast('presence_leave', { playerId });
    this.removePresence(playerId);
    if (!this.isStaticHost() && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([JSON.stringify({ playerId })], { type: 'application/json' });
        navigator.sendBeacon(buildApiUrl('/api/presence/leave'), blob);
      } catch {
        // ignore
      }
    }
  }

  private removePresence(playerId: string) {
    try {
      const mapRaw = localStorage.getItem(STORAGE_PRESENCE_KEY);
      const map: Record<string, OnlinePresence> = mapRaw ? JSON.parse(mapRaw) : {};
      if (map[playerId]) {
        delete map[playerId];
        localStorage.setItem(STORAGE_PRESENCE_KEY, JSON.stringify(map));
        this.notify('presence_updated', map);
      }
    } catch {
      // ignore
    }
  }

  private updatePresence(presence: OnlinePresence) {
    try {
      const accounts = this.getAllAccounts();
      const accountsByPlayerId = new Map(Object.values(accounts).map((a) => [a.playerId, a]));
      const inServerDir = this.serverDirectory.some((p) => p.playerId === presence.playerId);
      if (!accountsByPlayerId.has(presence.playerId) && !inServerDir) {
        return;
      }

      const mapRaw = localStorage.getItem(STORAGE_PRESENCE_KEY);
      const map: Record<string, OnlinePresence> = mapRaw ? JSON.parse(mapRaw) : {};
      map[presence.playerId] = presence;

      const now = Date.now();
      for (const [id, p] of Object.entries(map)) {
        if (now - p.lastPing > 12000) {
          delete map[id];
        }
      }
      localStorage.setItem(STORAGE_PRESENCE_KEY, JSON.stringify(map));
      this.notify('presence_updated', map);
    } catch {
      // ignore
    }
  }

  public getOnlineUsers(): OnlinePresence[] {
    try {
      const mapRaw = localStorage.getItem(STORAGE_PRESENCE_KEY);
      const map: Record<string, OnlinePresence> = mapRaw ? JSON.parse(mapRaw) : {};
      const now = Date.now();
      const list: OnlinePresence[] = [];
      const seen = new Set<string>();
      for (const p of Object.values(map)) {
        if (now - p.lastPing <= 12000) {
          list.push(p);
          seen.add(p.playerId);
        }
      }
      for (const sp of this.serverDirectory) {
        if (sp.isOnline && !seen.has(sp.playerId)) {
          list.push({ playerId: sp.playerId, username: sp.username, lastPing: sp.lastSeen || now });
        }
      }
      return list;
    } catch {
      return [];
    }
  }

  public isPlayerOnline(playerId: string): boolean {
    if (this.currentUser && playerId === this.currentUser.playerId) return true;
    const serverEntry = this.serverDirectory.find((p) => p.playerId === playerId);
    if (serverEntry?.isOnline) return true;
    const list = this.getOnlineUsers();
    return list.some((p) => p.playerId === playerId);
  }

  public isPlayerTopOne(playerId: string): boolean {
    if (this.topOnePlayerId) return playerId === this.topOnePlayerId;
    const dir = this.getGlobalDirectory();
    return dir[0]?.playerId === playerId;
  }

  /**
   * List ALL registered global players (including outside Top 1000), or filter by Name or ID.
   */
  public searchPlayers(query: string): UserAccount[] {
    const rawQ = query.trim().toLowerCase();
    const q = rawQ.replace(/^#/, '');
    const accounts = this.getGlobalDirectory().filter(
      (a) => a.playerId !== this.currentUser?.playerId
    );

    if (!q) {
      return accounts.sort((a, b) => {
        const aOn = this.isPlayerOnline(a.playerId) ? 1 : 0;
        const bOn = this.isPlayerOnline(b.playerId) ? 1 : 0;
        if (aOn !== bOn) return bOn - aOn;
        return (b.rankPoints || 0) - (a.rankPoints || 0) || b.wins - a.wins;
      });
    }

    return accounts
      .filter((a) => {
        const uLower = a.username.toLowerCase();
        const idLower = a.playerId.toLowerCase();
        return uLower.includes(q) || idLower.includes(q) || idLower.replace('wiz-', '').includes(q);
      })
      .sort((a, b) => {
        const aExact =
          a.username.toLowerCase() === q || a.playerId.toLowerCase() === q ? 2 :
          a.username.toLowerCase().startsWith(q) || a.playerId.toLowerCase().startsWith(q) ? 1 : 0;
        const bExact =
          b.username.toLowerCase() === q || b.playerId.toLowerCase() === q ? 2 :
          b.username.toLowerCase().startsWith(q) || b.playerId.toLowerCase().startsWith(q) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        const aOn = this.isPlayerOnline(a.playerId) ? 1 : 0;
        const bOn = this.isPlayerOnline(b.playerId) ? 1 : 0;
        return bOn - aOn || (b.rankPoints || 0) - (a.rankPoints || 0) || b.wins - a.wins;
      });
  }

  public getPlayerById(playerId: string): UserAccount | null {
    const fromServer = this.serverDirectory.find((a) => a.playerId === playerId);
    if (fromServer) return fromServer;
    const accounts = Object.values(this.getAllAccounts());
    return accounts.find((a) => a.playerId === playerId) || null;
  }

  public async fetchGlobalDirectory(): Promise<UserAccount[]> {
    if (typeof fetch !== 'function' || this.isStaticHost()) return this.getGlobalDirectory();
    try {
      const res = await fetch(buildApiUrl('/api/players/directory'));
      if (!res.ok) return this.getGlobalDirectory();
      const data = (await res.json()) as {
        ok?: boolean;
        topOneId?: string | null;
        players?: UserAccount[];
      };
      if (data.ok && Array.isArray(data.players)) {
        this.topOnePlayerId = data.topOneId || null;
        this.serverDirectory = data.players.map((p) => this.normalizeAccount({ ...p, password: '' }));
        if (this.currentUser) {
          const meOnServer = this.serverDirectory.find(
            (p) => p.playerId === this.currentUser?.playerId
          );
          if (meOnServer) {
            this.currentUser.isTopOne = meOnServer.isTopOne;
          }
        }
        this.notify('accounts_updated', null);
      }
    } catch {
      // ignore offline
    }
    return this.getGlobalDirectory();
  }

  public async fetchChallengeInbox(): Promise<{
    incoming: ChallengeRequest[];
    outgoing: ChallengeRequest[];
  }> {
    if (!this.currentUser || typeof fetch !== 'function' || this.isStaticHost()) {
      return { incoming: this.inboxIncoming, outgoing: this.inboxOutgoing };
    }
    try {
      const res = await fetch(
        buildApiUrl(`/api/challenges/inbox?playerId=${encodeURIComponent(this.currentUser.playerId)}`)
      );
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          incoming?: ChallengeRequest[];
          outgoing?: ChallengeRequest[];
        };
        if (data.ok) {
          this.inboxIncoming = Array.isArray(data.incoming) ? data.incoming : [];
          this.inboxOutgoing = Array.isArray(data.outgoing) ? data.outgoing : [];
          this.notify('inbox_updated', {
            incoming: this.inboxIncoming,
            outgoing: this.inboxOutgoing
          });
        }
      }
    } catch {
      // ignore
    }
    return { incoming: this.inboxIncoming, outgoing: this.inboxOutgoing };
  }

  public getCachedInbox(): { incoming: ChallengeRequest[]; outgoing: ChallengeRequest[] } {
    return { incoming: this.inboxIncoming, outgoing: this.inboxOutgoing };
  }

  public async refreshInboxAndDirectory() {
    await Promise.all([this.fetchGlobalDirectory(), this.fetchChallengeInbox()]);
  }

  // --- Real-Time Challenge System (Server Inbox + BroadcastChannel) ---

  public sendChallenge(targetPlayerId: string, challengerColor: 'w' | 'b' = 'w'): ChallengeRequest | null {
    if (!this.currentUser) return null;
    if (!this.isPlayerOnline(targetPlayerId)) return null;
    const roomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
    const challenge: ChallengeRequest = {
      challengeId: `chal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      fromPlayerId: this.currentUser.playerId,
      fromUsername: this.currentUser.username,
      toPlayerId: targetPlayerId,
      roomCode,
      status: 'pending',
      challengerColor,
      createdAt: Date.now()
    };

    this.lastSentChallengeId = challenge.challengeId;
    this.broadcast('challenge_sent', challenge);
    try {
      const payloadStr = JSON.stringify({ type: 'challenge_sent', payload: challenge, ts: Date.now() });
      this.lastProcessedChallengePayload = payloadStr;
      localStorage.setItem(STORAGE_CHALLENGE_KEY, payloadStr);
    } catch {
      // ignore
    }
    return challenge;
  }

  public async sendChallengeAsync(
    targetPlayerId: string,
    challengerColor: 'w' | 'b' = 'w'
  ): Promise<{ ok: boolean; challenge?: ChallengeRequest; offline?: boolean; error?: string }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    if (!this.isPlayerOnline(targetPlayerId)) {
      return { ok: false, offline: true, error: 'This player is not online right now.' };
    }
    const entryFee = this.liveConfig.onlineEntryFee ?? 50;
    if ((this.currentUser.arcaneShards || 0) < entryFee) {
      return { ok: false, error: `Online 1v1 requires at least ${entryFee} 💎 Arcane Shards.` };
    }
    const lockKey = `challenge:send:${targetPlayerId}`;
    if (this.inFlightKeys.has(lockKey)) {
      return { ok: false, error: 'Challenge already sending.' };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      this.inFlightKeys.add(lockKey);
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/challenges/send'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fromPlayerId: this.currentUser.playerId,
            toPlayerId: targetPlayerId,
            challengerColor
          })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          challenge?: ChallengeRequest;
          offline?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.challenge) {
          return {
            ok: false,
            offline: Boolean(data.offline),
            error: data.error || 'Could not send challenge.'
          };
        }
        this.lastSentChallengeId = data.challenge.challengeId;
        this.broadcast('challenge_sent', data.challenge);
        void this.fetchChallengeInbox();
        return { ok: true, challenge: data.challenge };
      } catch {
        // fallback below
      } finally {
        this.inFlightKeys.delete(lockKey);
      }
    }

    const fallback = this.sendChallenge(targetPlayerId, challengerColor);
    return fallback ? { ok: true, challenge: fallback } : { ok: false, error: 'Failed to send.' };
  }

  private sendDeliveryAck(challengeId: string, _fromPlayerId: string) {
    const ackPayload = { challengeId, fromPlayerId: this.currentUser?.playerId || '', timestamp: Date.now() };
    this.broadcast('challenge_ack', ackPayload);
    try {
      const payloadStr = JSON.stringify({ type: 'challenge_ack', payload: ackPayload, ts: Date.now() });
      this.lastProcessedAckPayload = payloadStr;
      localStorage.setItem(STORAGE_CHALLENGE_ACK_KEY, payloadStr);
    } catch {
      // ignore
    }
  }

  public acceptChallenge(challenge: ChallengeRequest) {
    challenge.status = 'accepted';
    this.broadcast('challenge_accepted', challenge);
    try {
      const payloadStr = JSON.stringify({ type: 'challenge_accepted', payload: challenge, ts: Date.now() });
      this.lastProcessedChallengePayload = payloadStr;
      localStorage.setItem(STORAGE_CHALLENGE_KEY, payloadStr);
    } catch {
      // ignore
    }
  }

  public async acceptChallengeAsync(challenge: ChallengeRequest): Promise<{
    ok: boolean;
    offline?: boolean;
    error?: string;
    challenge?: ChallengeRequest;
  }> {
    if (!this.currentUser) return { ok: false, error: 'Sign in required.' };
    const entryFee = this.liveConfig.onlineEntryFee ?? 50;
    if ((this.currentUser.arcaneShards || 0) < entryFee) {
      return { ok: false, error: `You need at least ${entryFee} 💎 to enter an Online duel.` };
    }
    const lockKey = `challenge:accept:${challenge.challengeId}`;
    if (this.inFlightKeys.has(lockKey)) {
      return { ok: false, error: 'Already accepting duel.' };
    }

    if (typeof fetch === 'function' && !this.isStaticHost()) {
      this.inFlightKeys.add(lockKey);
      try {
        const res = await this.fetchWithTimeout(buildApiUrl('/api/challenges/respond'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId: challenge.challengeId,
            playerId: this.currentUser.playerId,
            action: 'accept'
          })
        });
        const data = (await res.json()) as {
          ok?: boolean;
          offline?: boolean;
          error?: string;
          challenge?: ChallengeRequest;
          player?: Partial<UserAccount>;
        };
        if (!res.ok || !data.ok || !data.challenge) {
          return {
            ok: false,
            offline: Boolean(data.offline),
            error: data.error || 'Could not accept challenge.'
          };
        }
        if (data.player) {
          this.mergeServerAccountIntoLocal(data.player, true);
        }
        this.acceptChallenge(data.challenge);
        void this.fetchChallengeInbox();
        return { ok: true, challenge: data.challenge };
      } catch {
        // fallback if local-only
      } finally {
        this.inFlightKeys.delete(lockKey);
      }
    }

    if (!this.isPlayerOnline(challenge.fromPlayerId)) {
      return { ok: false, offline: true, error: `${challenge.fromUsername} is currently offline.` };
    }
    this.acceptChallenge(challenge);
    return { ok: true, challenge };
  }

  public declineChallenge(challenge: ChallengeRequest) {
    challenge.status = 'declined';
    this.broadcast('challenge_declined', challenge);
    try {
      const payloadStr = JSON.stringify({ type: 'challenge_declined', payload: challenge, ts: Date.now() });
      this.lastProcessedChallengePayload = payloadStr;
      localStorage.setItem(STORAGE_CHALLENGE_KEY, payloadStr);
    } catch {
      // ignore
    }
    if (this.currentUser && typeof fetch === 'function' && !this.isStaticHost()) {
      void fetch(buildApiUrl('/api/challenges/respond'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          playerId: this.currentUser.playerId,
          action: 'decline'
        })
      })
        .then(() => this.fetchChallengeInbox())
        .catch(() => {});
    }
  }

  public cancelChallenge(challenge: ChallengeRequest) {
    challenge.status = 'cancelled';
    this.lastSentChallengeId = null;
    this.broadcast('challenge_cancelled', challenge);
    try {
      const payloadStr = JSON.stringify({ type: 'challenge_cancelled', payload: challenge, ts: Date.now() });
      this.lastProcessedChallengePayload = payloadStr;
      localStorage.setItem(STORAGE_CHALLENGE_KEY, payloadStr);
    } catch {
      // ignore
    }
    if (this.currentUser && typeof fetch === 'function' && !this.isStaticHost()) {
      void fetch(buildApiUrl('/api/challenges/respond'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          playerId: this.currentUser.playerId,
          action: 'cancel'
        })
      })
        .then(() => this.fetchChallengeInbox())
        .catch(() => {});
    }
  }

  // --- Quick Reaction Emojis ---

  public sendEmojiReaction(emoji: string, roomCode = '') {
    if (!this.currentUser) return;
    const reaction: ReactionEmoji = {
      id: `em_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      fromUsername: this.currentUser.username,
      emoji,
      roomCode,
      timestamp: Date.now()
    };
    this.broadcast('emoji_reaction', reaction);
    try {
      localStorage.setItem(
        STORAGE_EMOJI_KEY,
        JSON.stringify({ type: 'emoji_reaction', payload: reaction, ts: Date.now() })
      );
    } catch {
      // ignore
    }
    if (roomCode && typeof fetch === 'function') {
      void fetch(`/api/rooms/${encodeURIComponent(roomCode)}/reaction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromUsername: this.currentUser.username, emoji })
      }).catch(() => {});
    }
    this.notify('emoji_reaction', reaction);
  }

  private broadcast(type: string, payload: unknown) {
    try {
      if (this.channel) {
        this.channel.postMessage({ type, payload });
      }
    } catch {
      // ignore
    }
  }

  // --- Server Account Sync & Real-Time Admin Gift Delivery ---

  private getLocallyAckedGiftIds(): Set<string> {
    try {
      const raw = localStorage.getItem(STORAGE_ACKED_GIFTS_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id): id is string => typeof id === 'string'));
      }
    } catch {
      // ignore
    }
    return new Set();
  }

  private markGiftsLocallyAcked(batchIds: string[]) {
    if (!batchIds.length) return;
    try {
      const set = this.getLocallyAckedGiftIds();
      for (const id of batchIds) set.add(id);
      const trimmed = Array.from(set).slice(-300);
      localStorage.setItem(STORAGE_ACKED_GIFTS_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }

  private mergeServerAccountIntoLocal(serverPlayer: Partial<UserAccount>, authoritative = false) {
    if (!serverPlayer || !serverPlayer.username || !this.currentUser) return;
    const accounts = this.getAllAccounts();
    const lower = this.currentUser.username.toLowerCase();
    const localAcc = this.normalizeAccount(accounts[lower] || { ...this.currentUser });

    const mergeList = (a?: string[], b?: string[]) =>
      Array.from(new Set([...(a || []), ...(b || [])]));

    const nextShards =
      typeof serverPlayer.arcaneShards === 'number'
        ? serverPlayer.arcaneShards
        : localAcc.arcaneShards;

    const pickList = (localList?: string[], serverList?: string[]) =>
      authoritative && Array.isArray(serverList)
        ? Array.from(new Set(serverList))
        : mergeList(localList, serverList);

    const updated: UserAccount = this.normalizeAccount({
      ...localAcc,
      ...(authoritative ? (serverPlayer as UserAccount) : {}),
      password: localAcc.password,
      arcaneShards: nextShards,
      level:
        typeof serverPlayer.level === 'number'
          ? Math.max(authoritative ? 1 : localAcc.level || 1, serverPlayer.level)
          : localAcc.level,
      xp: typeof serverPlayer.xp === 'number' ? serverPlayer.xp : localAcc.xp,
      rankPoints:
        typeof serverPlayer.rankPoints === 'number'
          ? serverPlayer.rankPoints
          : localAcc.rankPoints,
      wins:
        typeof serverPlayer.wins === 'number'
          ? Math.max(localAcc.wins, serverPlayer.wins)
          : localAcc.wins,
      losses:
        typeof serverPlayer.losses === 'number'
          ? Math.max(localAcc.losses, serverPlayer.losses)
          : localAcc.losses,
      draws:
        typeof serverPlayer.draws === 'number'
          ? Math.max(localAcc.draws, serverPlayer.draws)
          : localAcc.draws,
      gamesPlayed:
        typeof serverPlayer.gamesPlayed === 'number'
          ? Math.max(localAcc.gamesPlayed, serverPlayer.gamesPlayed)
          : localAcc.gamesPlayed,
      adminRoyalBadge: serverPlayer.adminRoyalBadge || localAcc.adminRoyalBadge || '',
      rankShields:
        typeof serverPlayer.rankShields === 'number'
          ? serverPlayer.rankShields
          : localAcc.rankShields,
      doubleRewardUntil:
        typeof serverPlayer.doubleRewardUntil === 'number'
          ? serverPlayer.doubleRewardUntil
          : localAcc.doubleRewardUntil,
      isTopOne: Boolean(serverPlayer.isTopOne),
      matchHistory:
        Array.isArray(serverPlayer.matchHistory) && serverPlayer.matchHistory.length > 0
          ? serverPlayer.matchHistory
          : localAcc.matchHistory,
      dailyQuests: serverPlayer.dailyQuests || localAcc.dailyQuests,
      unlockedTitles: pickList(localAcc.unlockedTitles, serverPlayer.unlockedTitles),
      unlockedFrames: pickList(localAcc.unlockedFrames, serverPlayer.unlockedFrames),
      unlockedBanners: pickList(localAcc.unlockedBanners, serverPlayer.unlockedBanners),
      unlockedBoardThemes: pickList(localAcc.unlockedBoardThemes, serverPlayer.unlockedBoardThemes),
      unlockedCaptureFx: pickList(localAcc.unlockedCaptureFx, serverPlayer.unlockedCaptureFx),
      unlockedRoyalAuras: pickList(localAcc.unlockedRoyalAuras, serverPlayer.unlockedRoyalAuras),
      unlockedPedestals: pickList(localAcc.unlockedPedestals, serverPlayer.unlockedPedestals),
      unlockedMoveHighlights: pickList(
        localAcc.unlockedMoveHighlights,
        serverPlayer.unlockedMoveHighlights
      ),
      unlockedReactionPacks: pickList(
        localAcc.unlockedReactionPacks,
        serverPlayer.unlockedReactionPacks
      ),
      unlockedShowcaseCards: pickList(
        localAcc.unlockedShowcaseCards,
        serverPlayer.unlockedShowcaseCards
      ),
      unlockedMoveTrails: pickList(
        localAcc.unlockedMoveTrails,
        serverPlayer.unlockedMoveTrails
      ),
      unlockedTacticalAbilities: pickList(
        localAcc.unlockedTacticalAbilities,
        serverPlayer.unlockedTacticalAbilities
      ),
      equippedTacticalAbility:
        typeof serverPlayer.equippedTacticalAbility === 'string'
          ? serverPlayer.equippedTacticalAbility
          : localAcc.equippedTacticalAbility || '',
      lastSeen: Date.now()
    });

    const changed =
      updated.arcaneShards !== localAcc.arcaneShards ||
      updated.level !== localAcc.level ||
      updated.adminRoyalBadge !== localAcc.adminRoyalBadge ||
      updated.isTopOne !== localAcc.isTopOne ||
      updated.equippedTacticalAbility !== localAcc.equippedTacticalAbility ||
      (updated.unlockedTitles?.length || 0) !== (localAcc.unlockedTitles?.length || 0) ||
      (updated.unlockedFrames?.length || 0) !== (localAcc.unlockedFrames?.length || 0) ||
      (updated.unlockedBanners?.length || 0) !== (localAcc.unlockedBanners?.length || 0) ||
      (updated.unlockedBoardThemes?.length || 0) !== (localAcc.unlockedBoardThemes?.length || 0) ||
      (updated.unlockedCaptureFx?.length || 0) !== (localAcc.unlockedCaptureFx?.length || 0) ||
      (updated.unlockedRoyalAuras?.length || 0) !== (localAcc.unlockedRoyalAuras?.length || 0) ||
      (updated.unlockedPedestals?.length || 0) !== (localAcc.unlockedPedestals?.length || 0) ||
      (updated.unlockedMoveHighlights?.length || 0) !==
        (localAcc.unlockedMoveHighlights?.length || 0) ||
      (updated.unlockedReactionPacks?.length || 0) !==
        (localAcc.unlockedReactionPacks?.length || 0) ||
      (updated.unlockedShowcaseCards?.length || 0) !==
        (localAcc.unlockedShowcaseCards?.length || 0) ||
      (updated.unlockedMoveTrails?.length || 0) !==
        (localAcc.unlockedMoveTrails?.length || 0) ||
      (updated.unlockedTacticalAbilities?.length || 0) !==
        (localAcc.unlockedTacticalAbilities?.length || 0);

    const newLower = updated.username.toLowerCase();
    if (newLower !== lower) delete accounts[lower];
    accounts[newLower] = updated;
    this.saveAccounts(accounts);
    this.currentUser = updated;
    try {
      localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    if (changed || authoritative) {
      this.notify('cosmetics_updated', { category: 'sync', itemId: 'gift', user: updated });
    }
  }

  public async syncAccountWithServer(
    accInput?: UserAccount | null
  ): Promise<{ pendingGifts: GiftBatch[] }> {
    const target = accInput || this.currentUser;
    if (!target || typeof window === 'undefined' || typeof fetch !== 'function' || this.isStaticHost()) {
      return { pendingGifts: [] };
    }
    try {
      const payload = {
        playerId: target.playerId,
        username: target.username,
        wins: target.wins,
        losses: target.losses,
        draws: target.draws,
        gamesPlayed: target.gamesPlayed,
        arcaneShards: target.arcaneShards ?? 150,
        level: target.level ?? 1,
        xp: target.xp ?? 0,
        rankPoints: target.rankPoints ?? 0,
        equippedTitle: target.equippedTitle || 'auto',
        unlockedTitles: target.unlockedTitles || ['auto'],
        equippedFrame: target.equippedFrame || 'standard',
        unlockedFrames: target.unlockedFrames || ['standard'],
        equippedBanner: target.equippedBanner || 'cathedral_gold',
        unlockedBanners: target.unlockedBanners || ['cathedral_gold'],
        equippedBoardTheme: target.equippedBoardTheme || 'obsidian',
        unlockedBoardThemes: target.unlockedBoardThemes || ['obsidian'],
        activeCaptureFx: target.activeCaptureFx || 'classic_stone',
        unlockedCaptureFx: target.unlockedCaptureFx || ['classic_stone'],
        activeRoyalAura: target.activeRoyalAura || 'none',
        unlockedRoyalAuras: target.unlockedRoyalAuras || ['none'],
        activePedestal: target.activePedestal || 'obsidian_altar',
        unlockedPedestals: target.unlockedPedestals || ['obsidian_altar'],
        activeMoveHighlight: target.activeMoveHighlight || 'classic_ring',
        unlockedMoveHighlights: target.unlockedMoveHighlights || ['classic_ring'],
        activeReactionPack: target.activeReactionPack || 'classic_pack',
        unlockedReactionPacks: target.unlockedReactionPacks || ['classic_pack'],
        activeShowcaseCard: target.activeShowcaseCard || 'sanctum_slate',
        unlockedShowcaseCards: target.unlockedShowcaseCards || ['sanctum_slate'],
        activeMoveTrail: target.activeMoveTrail || 'classic_none',
        unlockedMoveTrails: target.unlockedMoveTrails || ['classic_none'],
        equippedTacticalAbility: target.equippedTacticalAbility || '',
        unlockedTacticalAbilities: target.unlockedTacticalAbilities || [],
        rankShields: target.rankShields ?? 0,
        doubleRewardUntil: target.doubleRewardUntil ?? 0,
        adminRoyalBadge: target.adminRoyalBadge || '',
        matchHistory: target.matchHistory || [],
        dailyQuests: target.dailyQuests,
        createdAt: target.createdAt || Date.now()
      };

      const res = await fetch(buildApiUrl('/api/players/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.status === 403) {
        const errData = (await res.json()) as {
          banned?: boolean;
          bannedReason?: string;
          error?: string;
        };
        if (errData?.banned) {
          this.logout();
          this.notify('player_banned', {
            bannedReason: errData.bannedReason || '',
            error: errData.error || 'This account has been banned.'
          });
        }
        return { pendingGifts: [] };
      }
      if (!res.ok) return { pendingGifts: [] };
      const data = (await res.json()) as {
        ok?: boolean;
        player?: Partial<UserAccount>;
        pendingGifts?: GiftBatch[];
      };
      if (data?.player) {
        this.mergeServerAccountIntoLocal(data.player);
      }
      const acked = this.getLocallyAckedGiftIds();
      const pending = Array.isArray(data?.pendingGifts)
        ? data.pendingGifts.filter((g) => !g.acknowledged && !acked.has(g.batchId))
        : [];
      if (pending.length > 0) {
        this.notify('pending_gifts', pending);
      }
      return { pendingGifts: pending };
    } catch {
      return { pendingGifts: [] };
    }
  }

  public async acknowledgeGifts(
    batchIds: string[],
    liked: boolean,
    replyMessage: string
  ): Promise<boolean> {
    if (!this.currentUser || batchIds.length === 0) return false;
    this.markGiftsLocallyAcked(batchIds);
    this.notify('pending_gifts', []);
    if (typeof fetch !== 'function' || this.isStaticHost()) return true;
    try {
      const res = await fetch(buildApiUrl('/api/gifts/ack'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchIds,
          playerId: this.currentUser.playerId,
          username: this.currentUser.username,
          liked: Boolean(liked),
          replyMessage: replyMessage.trim().slice(0, 180)
        })
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  private scheduleDirectoryRefresh(syncCurrentUser: boolean) {
    if (typeof window === 'undefined') return;
    if (this.directoryRefreshTimer !== null) {
      window.clearTimeout(this.directoryRefreshTimer);
    }
    this.directoryRefreshTimer = window.setTimeout(() => {
      this.directoryRefreshTimer = null;
      void this.fetchGlobalDirectory();
      if (syncCurrentUser && this.currentUser) {
        void this.resumeSessionQuickSync();
      }
    }, 120);
  }

  private initServerEvents() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined' || this.isStaticHost()) return;
    try {
      const es = new EventSource(buildApiUrl('/api/events'));
      this.serverEventSource = es;

      es.addEventListener('gift_sent', (ev) => {
        try {
          const msg = JSON.parse((ev as MessageEvent<string>).data) as {
            targetPlayerId?: string;
            targetUsername?: string;
          };
          if (!this.currentUser) return;
          const matchesId = msg.targetPlayerId === this.currentUser.playerId;
          const matchesName =
            Boolean(msg.targetUsername) &&
            msg.targetUsername!.toLowerCase() === this.currentUser.username.toLowerCase();
          if (matchesId || matchesName) {
            void this.syncAccountWithServer(this.currentUser);
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('players_updated', () => {
        this.scheduleDirectoryRefresh(true);
      });

      es.addEventListener('presence_updated', (ev) => {
        try {
          const msg = JSON.parse((ev as MessageEvent<string>).data) as {
            playerId?: string;
            online?: boolean;
          };
          if (msg?.playerId) {
            const target = this.serverDirectory.find((p) => p.playerId === msg.playerId);
            if (target) {
              target.isOnline = Boolean(msg.online);
            }
            if (msg.online === false) {
              this.removePresence(msg.playerId);
            }
          }
        } catch {
          // ignore
        }
        this.notify('presence_updated', null);
        this.scheduleDirectoryRefresh(false);
        if (this.currentUser) void this.fetchChallengeInbox();
      });

      es.addEventListener('live_config_updated', (ev) => {
        try {
          const cfg = JSON.parse((ev as MessageEvent<string>).data) as LiveGameConfig;
          if (cfg) {
            this.liveConfig = {
              ...DEFAULT_LIVE_CONFIG,
              ...cfg,
              itemPriceOverrides: cfg.itemPriceOverrides || {}
            };
            this.notify('live_config_updated', this.liveConfig);
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('app_version_updated', (ev) => {
        try {
          const msg = JSON.parse((ev as MessageEvent<string>).data) as {
            buildId?: string;
            liveUpdateNonce?: number;
            forceRefresh?: boolean;
          };
          if (msg?.buildId) {
            this.latestBuildId = msg.buildId;
            if (!this.initialBuildId || msg.buildId !== this.initialBuildId || msg.forceRefresh) {
              this.updateAvailable = true;
            }
          }
          if (msg?.forceRefresh) {
            this.updateAvailable = true;
          }
          void this.fetchLiveConfig();
          this.notify('app_update_available', {
            updateAvailable: this.updateAvailable || Boolean(msg?.forceRefresh),
            initialBuildId: this.initialBuildId,
            latestBuildId: this.latestBuildId,
            liveUpdateNonce: msg?.liveUpdateNonce || this.liveConfig.liveUpdateNonce || 1,
            forceRefresh: Boolean(msg?.forceRefresh)
          });
        } catch {
          // ignore
        }
      });

      es.addEventListener('challenge_sent', (ev) => {
        try {
          const chal = JSON.parse((ev as MessageEvent<string>).data) as ChallengeRequest;
          if (!this.currentUser) return;
          if (chal.toPlayerId === this.currentUser.playerId) {
            void this.fetchChallengeInbox();
            if (this.markChallengeEventProcessed(chal.challengeId, 'challenge_sent')) {
              this.notify('incoming_challenge', chal);
            }
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('challenge_accepted', (ev) => {
        try {
          const chal = JSON.parse((ev as MessageEvent<string>).data) as ChallengeRequest;
          if (!this.currentUser) return;
          if (
            (chal.fromPlayerId === this.currentUser.playerId ||
              chal.toPlayerId === this.currentUser.playerId) &&
            this.markChallengeEventProcessed(chal.challengeId, 'challenge_accepted')
          ) {
            this.notify('challenge_accepted', chal);
            void this.resumeSessionQuickSync();
            void this.fetchChallengeInbox();
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('challenge_declined', (ev) => {
        try {
          const chal = JSON.parse((ev as MessageEvent<string>).data) as ChallengeRequest;
          if (
            this.currentUser &&
            chal.fromPlayerId === this.currentUser.playerId &&
            this.markChallengeEventProcessed(chal.challengeId, 'challenge_declined')
          ) {
            this.notify('challenge_declined', chal);
            void this.fetchChallengeInbox();
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('challenge_cancelled', (ev) => {
        try {
          const chal = JSON.parse((ev as MessageEvent<string>).data) as ChallengeRequest;
          if (
            this.currentUser &&
            chal.toPlayerId === this.currentUser.playerId &&
            this.markChallengeEventProcessed(chal.challengeId, 'challenge_cancelled')
          ) {
            this.notify('challenge_cancelled', chal);
            void this.fetchChallengeInbox();
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('emoji_reaction', (ev) => {
        try {
          const rx = JSON.parse((ev as MessageEvent<string>).data) as ReactionEmoji;
          if (rx && rx.fromUsername !== this.currentUser?.username) {
            this.notify('emoji_reaction', rx);
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener('player_ban_updated', (ev) => {
        try {
          const msg = JSON.parse((ev as MessageEvent<string>).data) as {
            playerId?: string;
            isBanned?: boolean;
            bannedReason?: string;
          };
          if (
            msg &&
            msg.isBanned &&
            this.currentUser &&
            msg.playerId === this.currentUser.playerId
          ) {
            this.logout();
            this.notify('player_banned', {
              bannedReason: msg.bannedReason || '',
              error: msg.bannedReason
                ? `This account has been banned: ${msg.bannedReason}`
                : 'This account has been banned by the Administrator.'
            });
          }
          void this.fetchGlobalDirectory();
        } catch {
          // ignore
        }
      });

      es.addEventListener('admin_alert', (ev) => {
        try {
          const msg = JSON.parse((ev as MessageEvent<string>).data) as {
            alert?: AdminBroadcastAlert | null;
          };
          this.latestBroadcastAlert = msg?.alert || null;
          this.notify('admin_alert', this.latestBroadcastAlert);
        } catch {
          // ignore
        }
      });

      es.addEventListener('open', () => {
        void this.fetchLiveConfig();
        void this.fetchGlobalDirectory();
        if (this.currentUser) {
          void this.resumeSessionQuickSync();
          void this.fetchChallengeInbox();
        }
      });

      es.onerror = () => {
        if (es.readyState === EventSource.CLOSED) {
          try {
            es.close();
          } catch {
            // ignore
          }
          if (this.serverEventSource === es) {
            this.serverEventSource = null;
          }
          if (!this.sseReconnectTimer) {
            this.sseReconnectTimer = window.setTimeout(() => {
              this.sseReconnectTimer = null;
              this.initServerEvents();
            }, 3500);
          }
        }
      };
    } catch {
      this.serverEventSource = null;
    }
  }

  private async resumeSessionQuickSync() {
    if (!this.currentUser || typeof fetch !== 'function' || this.isStaticHost()) return;
    try {
      const res = await this.fetchWithTimeout(buildApiUrl('/api/auth/resume'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.currentUser.playerId })
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; player?: Partial<UserAccount> };
        if (data.ok && data.player) {
          this.mergeServerAccountIntoLocal(data.player, true);
        }
      }
    } catch {
      // ignore
    }
  }

  public destroy() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.challengePollTimer) {
      clearInterval(this.challengePollTimer);
      this.challengePollTimer = null;
    }
    if (this.versionCheckTimer) {
      clearInterval(this.versionCheckTimer);
      this.versionCheckTimer = null;
    }
    if (this.sseReconnectTimer) {
      clearTimeout(this.sseReconnectTimer);
      this.sseReconnectTimer = null;
    }
    if (this.boundBeforeUnload && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.boundBeforeUnload);
      this.boundBeforeUnload = null;
    }
    if (this.boundOnlineHandler && typeof window !== 'undefined') {
      window.removeEventListener('online', this.boundOnlineHandler);
      this.boundOnlineHandler = null;
    }
    if (this.boundOfflineHandler && typeof window !== 'undefined') {
      window.removeEventListener('offline', this.boundOfflineHandler);
      this.boundOfflineHandler = null;
    }
    if (this.boundVisibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
      this.boundVisibilityHandler = null;
    }
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.serverEventSource) {
      this.serverEventSource.close();
      this.serverEventSource = null;
    }
  }
}

export const onlineService = new OnlineService();
