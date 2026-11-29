export type AppLang = 'en' | 'ar' | 'fr';

const STORAGE_LANG_KEY = 'wizard_chess_lang';

export function getSavedLanguage(): AppLang {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_LANG_KEY) : null;
    if (raw === 'ar' || raw === 'fr' || raw === 'en') return raw;
  } catch {
    // ignore
  }
  return 'en';
}

export function saveLanguage(lang: AppLang): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
  } catch {
    // ignore
  }
}

export interface TranslationDict {
  dir: 'ltr' | 'rtl';
  appTitle: string;
  editionSub: string;
  soloKingRule: string;
  selectMode: string;
  modePassPlay: string;
  modePassPlaySub: string;
  modePassPlayDesc: string;
  modeSingle: string;
  modeSingleSub: string;
  modeSingleDesc: string;
  modeOnline: string;
  modeOnlineSub: string;
  modeOnlineDesc: string;
  playAs: string;
  whiteSide: string;
  blackSide: string;
  playGame: string;
  quickChallenge: string;
  store: string;
  profile: string;
  leaderboard: string;
  musicOn: string;
  musicOff: string;
  settings: string;
  searchOpponentLabel: string;
  searchOpponentPlaceholder: string;
  clear: string;
  challengeBtn: string;
  cancelBtn: string;
  duelEntry: string;
  victoryReward: string;
  noPlayersOnline: string;
  openAnotherTabHint: string;
  // Store
  storeTitle: string;
  storeSubtitle: string;
  tabBoards: string;
  tabBanners: string;
  tabTitles: string;
  tabFrames: string;
  livePreview: string;
  rarityCommon: string;
  rarityRare: string;
  rarityEpic: string;
  rarityLegendary: string;
  rarityMythic: string;
  equip: string;
  equipped: string;
  unlockFor: string;
  locked: string;
  requiresTitle: string;
  specialBoardOwnerBadge: string;
  // Settings
  settingsTitle: string;
  settingsSub: string;
  audioSlidersTitle: string;
  musicVolumeLabel: string;
  sfxVolumeLabel: string;
  volSilent: string;
  volLow: string;
  volMed: string;
  volHigh: string;
  soundOn: string;
  soundOff: string;
  hideUi: string;
  playerIdentity: string;
  copyId: string;
  copied: string;
  languageLabel: string;
  rulesTitle: string;
  rule1: string;
  rule2: string;
  rule3: string;
  rule4: string;
  // Leaderboard
  hallOfChampions: string;
  leaderboardSub: string;
  close: string;
  wins: string;
  winRate: string;
  shards: string;
  // Profile
  playerArchives: string;
  activeOnline: string;
  profileTabOverview: string;
  profileTabStoreLink: string;
  sanctumTreasury: string;
  arcaneShardsName: string;
  watchAdReward: string;
  adNotConfigured: string;
  accountPassword: string;
  losses: string;
  draws: string;
  switchAccount: string;
  // Active HUD & Endgame
  controls: string;
  cameraViews: string;
  playerCam: string;
  overhead: string;
  sideCam: string;
  cathedralCam: string;
  undo: string;
  mainMenu: string;
  playAgain: string;
  requestRematch: string;
  waitingRematch: string;
  acceptRematch: string;
  replayKingFall: string;
  dismiss: string;
  showMatchResult: string;
  replayingMistakeBanner: string;
  adComingSoonMsg: string;
  onlineDistinctionTip: string;
  // Gift Reception Modal
  giftTitle: string;
  giftSubtitle: string;
  giftShardsLabel: string;
  giftFromAdmin: string;
  giftLikeBtn: string;
  giftLikedBtn: string;
  giftReplyPlaceholder: string;
  giftClaimBtn: string;
  giftBoardCat: string;
  giftBannerCat: string;
  giftTitleCat: string;
  giftFrameCat: string;
  giftEffectCat: string;
  giftCardCat: string;
  // Challenge Inbox & Live Status
  inboxBtn: string;
  inboxTitle: string;
  inboxSub: string;
  inboxEmpty: string;
  inboxIncomingTab: string;
  inboxOutgoingTab: string;
  acceptBtn: string;
  declineBtn: string;
  opponentOfflineMsg: string;
  playerNotOnlineMsg: string;
  challengeSentMsg: string;
  allPlayersDropdownTitle: string;
  onlineStatusTag: string;
  offlineStatusTag: string;
  // Daily Quests
  questsBtn: string;
  questsTitle: string;
  questsSub: string;
  claimReward: string;
  claimedLabel: string;
  questCompletedTag: string;
  // Profile Tabs, Progression & Economy
  profileTabHistory: string;
  profileTabBoosts: string;
  matchHistoryTitle: string;
  noMatchesYet: string;
  levelLabel: string;
  xpLabel: string;
  rankLabel: string;
  rankShieldsTitle: string;
  rankShieldsDesc: string;
  buyShieldBtn: string;
  boosterTitle: string;
  boosterDesc: string;
  buyBoosterBtn: string;
  boosterActiveLabel: string;
  renameTitle: string;
  renamePlaceholder: string;
  renameBtn: string;
  topOneLabel: string;
  adminRoyalCupLabel: string;
  adminImperialSealLabel: string;
  boardOwnerLabel: string;
  // Extended Store Tabs
  tabEffects: string;
  tabCards: string;
  tabVault: string;
  catCaptureFx: string;
  catRoyalAura: string;
  catPedestal: string;
  catMoveHighlight: string;
  catMoveTrail: string;
  catReactionPack: string;
  catShowcaseCard: string;
  cratesSectionTitle: string;
  openCrateBtn: string;
  consumablesSectionTitle: string;
  crateRewardTitle: string;
  insufficientGemsError: string;
  purchaseSuccessMsg: string;
  // Match Summary Card
  matchSummaryTitle: string;
  matchSummaryResultWin: string;
  matchSummaryResultLoss: string;
  matchSummaryResultDraw: string;
  matchSummaryOpponent: string;
  matchSummaryGemsDelta: string;
  matchSummaryXpProgress: string;
  matchSummaryRankDelta: string;
  matchSummaryAiOpponent: string;
  matchSummaryLocalOpponent: string;
  matchSummaryOnlineOpponent: string;
  accountBannedTitle: string;
  accountBannedMsg: string;
  adminAnnouncementBadge: string;
  tabAbilities: string;
  catAbilities: string;
  giftAbilityCat: string;
  abilityDisabledTag: string;
  unequipBtn: string;
  appUpdateTitle: string;
  appUpdateBtn: string;
  kingClashBadge: string;
  energyChargeLabel: string;
  energyReadyLabel: string;
  activateAbilityBtn: string;
  buyAbilityInStore: string;
  targetingPiecePrompt: string;
  targetingSquarePrompt: string;
  cancelTargetBtn: string;
  guardianDeflectNotice: string;
  liveEventTag: string;
  offlineNoticeMsg: string;
  onlineRestoredMsg: string;
  onlineRequiresInternetMsg: string;
  authOrnament: string;
  authTitle: string;
  authRegisterSub: string;
  authSignInSub: string;
  authRegisterTab: string;
  authSignInTab: string;
  authUsernameLabel: string;
  authPasswordLabel: string;
  authRegisterBtn: string;
  authSignInBtn: string;
  authErrUsernameShort: string;
  authErrPasswordReq: string;
  authErrUsernameTaken: string;
  authErrNotFound: string;
  authErrWrongPassword: string;
  authWelcomeNew: string;
  authWelcomeBack: string;
  leaderboardTop1000Note: string;
  noMatchingPlayersFound: string;
  staticLocalOnlyHint: string;
}

export const TRANSLATIONS: Record<AppLang, TranslationDict> = {
  en: {
    dir: 'ltr',
    appTitle: 'Chess Royale: Elite Tactics',
    editionSub: 'Sanctum Cathedral Edition',
    soloKingRule: 'Solo King Rule: 10 moves limit when only the King remains',
    selectMode: 'Select Game Mode',
    modePassPlay: 'Pass & Play',
    modePassPlaySub: 'Two Players on One Device',
    modePassPlayDesc: 'Take turns on this screen • White vs Black with Solo King rule',
    modeSingle: 'Player vs AI',
    modeSingleSub: 'Sanctum Tactical AI',
    modeSingleDesc: 'Challenge the Cathedral AI engine in a solo tactical duel',
    modeOnline: 'Play Online',
    modeOnlineSub: 'Online 1v1 Duel',
    modeOnlineDesc: 'Challenge players by Username or ID with live move sync',
    playAs: 'Play as:',
    whiteSide: '♔ White',
    blackSide: '♚ Black',
    playGame: 'Play Game',
    quickChallenge: 'Quick Challenge',
    store: 'Store',
    profile: 'Profile',
    leaderboard: 'Champions',
    musicOn: 'Music: On',
    musicOff: 'Music: Off',
    settings: 'Settings',
    searchOpponentLabel: 'Search & Challenge Opponent (By Name or ID)',
    searchOpponentPlaceholder: 'Search registered players by Username or ID...',
    clear: 'Clear',
    challengeBtn: 'Challenge ⚔️',
    cancelBtn: 'Cancel ✕',
    duelEntry: 'Duel Entry',
    victoryReward: 'Victory Reward',
    noPlayersOnline: 'No other players are currently online.',
    openAnotherTabHint: 'Open another browser tab or share your Player ID to duel in real-time!',
    storeTitle: 'Sanctum Royal Armory',
    storeSubtitle: 'Preview, unlock & equip legendary Boards, Animated Banners, Titles, and Prestige Frames',
    tabBoards: 'Boards',
    tabBanners: 'Banners',
    tabTitles: 'Titles',
    tabFrames: 'Frames',
    livePreview: 'Live Preview',
    rarityCommon: 'Common',
    rarityRare: 'Rare',
    rarityEpic: 'Epic',
    rarityLegendary: 'Legendary',
    rarityMythic: 'Mythic · Semi-Impossible',
    equip: 'Equip',
    equipped: 'Equipped',
    unlockFor: 'Unlock',
    locked: 'Locked',
    requiresTitle: 'Requires Title',
    specialBoardOwnerBadge: 'Special Board Owner',
    settingsTitle: 'Preferences & Rules',
    settingsSub: 'Audio Mixer, Player Identity & Sanctum Rules',
    audioSlidersTitle: 'Audio Mixer & Display',
    musicVolumeLabel: 'Calm Music Volume',
    sfxVolumeLabel: 'Stone & Battle SFX Volume',
    volSilent: 'Silent',
    volLow: 'Low',
    volMed: 'Medium',
    volHigh: 'High',
    soundOn: 'Sound: On',
    soundOff: 'Sound: Off',
    hideUi: 'Hide UI [H]',
    playerIdentity: 'Unique Player ID',
    copyId: 'Copy ID',
    copied: 'Copied!',
    languageLabel: 'Language',
    rulesTitle: 'Rules & Controls Guide',
    rule1: 'Free Movement: Pieces and Kings move freely by their pattern; guard your King wisely.',
    rule2: 'King Capture & Checkmate: Slaying or trapping the enemy King wins immediately.',
    rule3: 'Solo King Rule: When only the King remains, survive or win within 10 moves.',
    rule4: 'Touch & Camera: Tap piece & square to move • 1-Finger Drag: Orbit • 2-Finger: Pan/Zoom.',
    hallOfChampions: 'Hall of Champions',
    leaderboardSub: 'Top Sanctum gladiators ranked by Arcane Shards & Victories',
    close: 'Close',
    wins: 'Wins',
    winRate: 'Win Rate',
    shards: 'Shards',
    playerArchives: 'Player Archives',
    activeOnline: 'Active Online',
    profileTabOverview: 'Profile & Stats',
    profileTabStoreLink: 'Open Royal Store ✨',
    sanctumTreasury: 'Sanctum Treasury',
    arcaneShardsName: 'Arcane Shards',
    watchAdReward: 'Watch Ad (+50 💎)',
    adNotConfigured: 'Watch Ad (+50 💎 · Soon)',
    accountPassword: 'Account Password',
    losses: 'Losses',
    draws: 'Draws',
    switchAccount: 'Switch Account',
    controls: 'Controls',
    cameraViews: 'Camera Views',
    playerCam: 'Player Cam',
    overhead: 'Overhead',
    sideCam: 'Side',
    cathedralCam: 'Cathedral',
    undo: 'Undo ↩',
    mainMenu: 'Main Menu',
    playAgain: 'Play Again',
    requestRematch: 'Request Rematch ⚔️',
    waitingRematch: '⏳ Waiting for Opponent Rematch...',
    acceptRematch: '⚔️ Accept Rematch (Ready!)',
    replayKingFall: 'Replay King Fall',
    dismiss: 'Dismiss',
    showMatchResult: 'Show Result',
    replayingMistakeBanner: 'Replaying Decisive Mistake & King Fall...',
    adComingSoonMsg: 'Rewarded ads (+50 💎) will unlock once the official sponsor link is connected.',
    onlineDistinctionTip: 'Special Board Crest',
    giftTitle: 'Royal Sanctum Gift Delivered!',
    giftSubtitle: 'You have received exclusive rewards directly to your vault.',
    giftShardsLabel: 'Arcane Shards Granted',
    giftFromAdmin: 'Sanctum Royal Dispatch',
    giftLikeBtn: 'Send Heart ❤️',
    giftLikedBtn: 'Heart Attached ❤️',
    giftReplyPlaceholder: 'Write a short thank-you message (optional)...',
    giftClaimBtn: 'Claim All Gifts & Continue ✨',
    giftBoardCat: 'Board',
    giftBannerCat: 'Banner',
    giftTitleCat: 'Title',
    giftFrameCat: 'Frame',
    giftEffectCat: '3D Effect',
    giftCardCat: 'Pack / Card',
    inboxBtn: 'Challenges',
    inboxTitle: 'Duel Challenge Inbox',
    inboxSub: 'Accept incoming 1v1 requests or track your sent duels live',
    inboxEmpty: 'No pending duel invitations right now.',
    inboxIncomingTab: 'Incoming',
    inboxOutgoingTab: 'Sent',
    acceptBtn: 'Accept Duel ⚔️',
    declineBtn: 'Decline',
    opponentOfflineMsg: 'Player went offline — duel cannot start right now.',
    playerNotOnlineMsg: 'This player is not online right now. You cannot send a challenge while they are offline.',
    challengeSentMsg: 'Challenge sent to opponent inbox! ✉️',
    allPlayersDropdownTitle: 'All Registered Players',
    onlineStatusTag: 'Online',
    offlineStatusTag: 'Offline',
    questsBtn: 'Quests',
    questsTitle: 'Daily Sanctum Quests',
    questsSub: 'Complete tactical objectives every day to earn Arcane Shards',
    claimReward: 'Claim',
    claimedLabel: 'Claimed ✓',
    questCompletedTag: 'Ready',
    profileTabHistory: 'History',
    profileTabBoosts: 'Boosts & Name',
    matchHistoryTitle: 'Recent Matches (Last 20)',
    noMatchesYet: 'No recorded matches yet. Enter a match to build your chronicle!',
    levelLabel: 'Level',
    xpLabel: 'XP',
    rankLabel: 'Rank Pts',
    rankShieldsTitle: 'Rank Protection Shield',
    rankShieldsDesc: 'Prevents rank point loss upon an Online defeat',
    buyShieldBtn: 'Buy Shield (300 💎)',
    boosterTitle: '2-Hour 2x Shards & XP Booster',
    boosterDesc: 'Doubles XP and victory Shards in AI & boosts Online wins for 2 hours',
    buyBoosterBtn: 'Activate 2h Booster (450 💎)',
    boosterActiveLabel: '2x Booster Active',
    renameTitle: 'Royal Rename Ticket (500 💎)',
    renamePlaceholder: 'New player username (3-24 chars)...',
    renameBtn: 'Rename (500 💎)',
    topOneLabel: '#1 Global Champion',
    adminRoyalCupLabel: 'Royal Sanctum Trophy',
    adminImperialSealLabel: 'Imperial Admin Seal',
    boardOwnerLabel: 'Board Owner',
    tabEffects: '3D Effects',
    tabCards: 'Packs & Cards',
    tabVault: 'Crates & Vault',
    catCaptureFx: 'Capture FX',
    catRoyalAura: 'King Aura',
    catPedestal: '3D Altar',
    catMoveHighlight: 'Move Rings',
    catMoveTrail: 'Move Sparks',
    catReactionPack: 'Reaction Packs',
    catShowcaseCard: 'Showcase Cards',
    cratesSectionTitle: 'Sanctum Mystery Crates',
    openCrateBtn: 'Open Crate',
    consumablesSectionTitle: 'Tactical Consumables',
    crateRewardTitle: 'Crate Unlocked!',
    insufficientGemsError: 'Insufficient gems! You do not have enough 💎 to buy this item.',
    purchaseSuccessMsg: '✦ Purchase confirmed & deducted from your vault!',
    matchSummaryTitle: 'Match Summary',
    matchSummaryResultWin: 'Victory',
    matchSummaryResultLoss: 'Defeat',
    matchSummaryResultDraw: 'Draw',
    matchSummaryOpponent: 'Matchup',
    matchSummaryGemsDelta: 'Gems Delta',
    matchSummaryXpProgress: 'Level & XP',
    matchSummaryRankDelta: 'Rank Points',
    matchSummaryAiOpponent: 'vs Sanctum AI',
    matchSummaryLocalOpponent: 'Pass & Play (Local)',
    matchSummaryOnlineOpponent: 'Online 1v1',
    accountBannedTitle: 'Account Banned',
    accountBannedMsg: 'This account has been banned by the Administrator.',
    adminAnnouncementBadge: 'Royal Sanctum Notice',
    tabAbilities: 'Abilities',
    catAbilities: 'Tactical Abilities',
    giftAbilityCat: 'Ability',
    abilityDisabledTag: 'Disabled by Admin',
    unequipBtn: 'Unequip',
    appUpdateTitle: 'New Sanctum Update Available',
    appUpdateBtn: 'Update Now',
    kingClashBadge: '⚔️ KING CLASH',
    energyChargeLabel: 'Battle Energy',
    energyReadyLabel: 'READY!',
    activateAbilityBtn: 'Activate',
    buyAbilityInStore: 'Unlock Ability in Store',
    targetingPiecePrompt: 'Click a friendly piece on the 3D board to grant Guardian Aura',
    targetingSquarePrompt: 'Click any square on the 3D board to scan with Sentry Beacon',
    cancelTargetBtn: 'Cancel',
    guardianDeflectNotice: '🛡️ Guardian Aura shielded the piece & deflected the attack!',
    liveEventTag: 'LIVE EVENT',
    offlineNoticeMsg: '⚠️ Offline mode — AI & Local duels still work (reconnecting automatically)',
    onlineRestoredMsg: '✅ Connected to Internet',
    onlineRequiresInternetMsg: '⚠️ Online 1v1 duels require an active Internet connection.',
    authOrnament: '✦   SANCTUM CITADEL ACCESS   ✦',
    authTitle: 'Chess Royale Identity',
    authRegisterSub: 'Register your unique player name and password to save progress across devices and compete online.',
    authSignInSub: 'Sign in with your registered username and password on any device to restore your account.',
    authRegisterTab: 'Register New Player',
    authSignInTab: 'Sign In',
    authUsernameLabel: 'Player Username',
    authPasswordLabel: 'Password',
    authRegisterBtn: 'Register & Enter Sanctum',
    authSignInBtn: 'Sign In to Sanctum',
    authErrUsernameShort: 'Username must be at least 3 characters long.',
    authErrPasswordReq: 'Please enter your password.',
    authErrUsernameTaken: 'This username is already taken by another player. Please choose a unique name or Sign In.',
    authErrNotFound: 'Account not found. Check your username or register a new account.',
    authErrWrongPassword: 'Incorrect password. Please try again.',
    authWelcomeNew: 'Welcome to Sanctum',
    authWelcomeBack: 'Welcome back & account restored',
    leaderboardTop1000Note: 'Showing Top 1,000 Champions worldwide · Use Search in Play Online to find any player by Name or ID',
    noMatchingPlayersFound: 'No registered player matches that Username or ID.',
    staticLocalOnlyHint: 'Running in Static Hosting mode (this browser only). Link VITE_API_BASE_URL to enable cross-device accounts & global online duels.'
  },
  ar: {
    dir: 'rtl',
    appTitle: 'Chess Royale: Elite Tactics',
    editionSub: 'نسخة الكاتدرائية الملكية',
    soloKingRule: 'قاعدة الملك الوحيد: مهلة 10 حركات عند بقاء الملك وحده',
    selectMode: 'اختر وضع اللعب',
    modePassPlay: 'لعب ثنائي محلي',
    modePassPlaySub: 'لاعبان على نفس الجهاز',
    modePassPlayDesc: 'تناوب الأدوار على نفس الشاشة مع تطبيق قاعدة الملك الوحيد',
    modeSingle: 'ضد الذكاء الاصطناعي',
    modeSingleSub: 'محرك الكاتدرائية التكتيكي',
    modeSingleDesc: 'واجه الذكاء الاصطناعي في مبارزة تكتيكية فردية',
    modeOnline: 'اللعب أونلاين',
    modeOnlineSub: 'مبارزة 1 ضد 1 مباشرة',
    modeOnlineDesc: 'تحدَّ اللاعبين بالاسم أو الـ ID مع مزامنة فورية للحركات',
    playAs: 'العب بـ:',
    whiteSide: '♔ الأبيض',
    blackSide: '♚ الأسود',
    playGame: 'ابدأ اللعب',
    quickChallenge: 'تحدي سريع',
    store: 'المتجر',
    profile: 'البروفايل',
    leaderboard: 'المتصدرين',
    musicOn: 'الموسيقى: تعمل',
    musicOff: 'الموسيقى: متوقفة',
    settings: 'الإعدادات',
    searchOpponentLabel: 'ابحث وتحدَّ خصماً (بالاسم أو رقم الـ ID)',
    searchOpponentPlaceholder: 'ابحث عن لاعب مسجل بالاسم أو ID...',
    clear: 'مسح',
    challengeBtn: 'تحدي ⚔️',
    cancelBtn: 'إلغاء ✕',
    duelEntry: 'رسوم الدخول',
    victoryReward: 'جائزة الفوز',
    noPlayersOnline: 'لا يوجد لاعبون آخرون متصلون حالياً.',
    openAnotherTabHint: 'افتح نافذة أخرى أو شارك رقم الـ ID الخاص بك للمبارزة مباشرة!',
    storeTitle: 'متجر الكاتدرائية الملكي',
    storeSubtitle: 'عاين واشترِ وجهّز الرقع الفاخرة، البانرات المتحركة، الألقاب والإطارات الأسطورية',
    tabBoards: 'الرقع',
    tabBanners: 'البانرات',
    tabTitles: 'الألقاب',
    tabFrames: 'الإطارات',
    livePreview: 'معاينة مباشرة',
    rarityCommon: 'عادي',
    rarityRare: 'نادر',
    rarityEpic: 'ملحمي',
    rarityLegendary: 'أسطوري',
    rarityMythic: 'شبه مستحيل',
    equip: 'تجهيز',
    equipped: 'مُجهّز',
    unlockFor: 'فتح بـ',
    locked: 'مقفل',
    requiresTitle: 'يتطلب لقب',
    specialBoardOwnerBadge: 'مالك رقعة مميزة',
    settingsTitle: 'الإعدادات والقوانين',
    settingsSub: 'مستوى الصوت، هوية اللاعب وقوانين المبارزة',
    audioSlidersTitle: 'مؤثرات الصوت والموسيقى',
    musicVolumeLabel: 'مستوى صوت الموسيقى الهادئة',
    sfxVolumeLabel: 'مستوى صوت الحركات والتكسير',
    volSilent: 'صامت',
    volLow: 'منخفض',
    volMed: 'متوسط',
    volHigh: 'مرتفع',
    soundOn: 'الصوت: مفعل',
    soundOff: 'الصوت: صامت',
    hideUi: 'إخفاء الواجهة [H]',
    playerIdentity: 'معرّف اللاعب الفريد (ID)',
    copyId: 'نسخ الـ ID',
    copied: 'تم النسخ!',
    languageLabel: 'اللغة',
    rulesTitle: 'دليل القوانين والتحكم',
    rule1: 'التحرك الحر: تتحرك القطع والملك بحرية حسب نمطها مع مسؤولية حماية الملك.',
    rule2: 'قتل الملك وكش مات: أكل الملك أو حصاره ينهي المباراة فوراً.',
    rule3: 'قاعدة الملك الوحيد: عند بقاء الملك وحيداً لديك 10 حركات للنجاة أو الحسم.',
    rule4: 'اللمس والكاميرا: المس القطعة والخانة للتحرك • إصبع للدوران • إصبعان للتقريب.',
    hallOfChampions: 'قاعة الأبطال والمتصدرين',
    leaderboardSub: 'ترتيب نخبة اللاعبين بالعملات والانتصارات والمقتنيات الفاخرة',
    close: 'إغلاق',
    wins: 'الانتصارات',
    winRate: 'نسبة الفوز',
    shards: 'العملة',
    playerArchives: 'أرشيف اللاعب',
    activeOnline: 'متصل الآن',
    profileTabOverview: 'الملف والإحصائيات',
    profileTabStoreLink: 'فتح المتجر الملكي ✨',
    sanctumTreasury: 'خزينة اللاعب',
    arcaneShardsName: 'شظايا الأركان',
    watchAdReward: 'شاهد إعلان (+50 💎)',
    adNotConfigured: 'شاهد إعلان (+50 💎 · قريباً)',
    accountPassword: 'كلمة المرور',
    losses: 'الهزائم',
    draws: 'التعادل',
    switchAccount: 'تبديل الحساب',
    controls: 'التحكم',
    cameraViews: 'زوايا الكاميرا',
    playerCam: 'كاميرا اللاعب',
    overhead: 'من الأعلى',
    sideCam: 'جانبية',
    cathedralCam: 'الكاتدرائية',
    undo: 'تراجع ↩',
    mainMenu: 'القائمة الرئيسية',
    playAgain: 'إعادة اللعب',
    requestRematch: 'طلب إعادة مباراة ⚔️',
    waitingRematch: '⏳ بانتظار موافقة الخصم...',
    acceptRematch: '⚔️ قبول الإعادة (الخصم جاهز!)',
    replayKingFall: 'إعادة سقوط الملك',
    dismiss: 'إخفاء',
    showMatchResult: 'إظهار النتيجة',
    replayingMistakeBanner: 'إعادة عرض الخطأ القاتل وسقوط الملك...',
    adComingSoonMsg: 'مكافآت الإعلانات (+50 💎) ستتفعّل فور ربط رابط الإعلان الرسمي.',
    onlineDistinctionTip: 'وسام الرقعة الخاصة',
    giftTitle: 'هدية ملكية خاصة وصلتك!',
    giftSubtitle: 'لقد استلمت مكافآت وعناصر حصرية أضيفت مباشرة إلى حسابك.',
    giftShardsLabel: 'العملة الممنوحة',
    giftFromAdmin: 'رسالة ملكية خاصة',
    giftLikeBtn: 'إرسال قلب شكر ❤️',
    giftLikedBtn: 'تم إرفاق قلب الشكر ❤️',
    giftReplyPlaceholder: 'اكتب رسالة شكر قصيرة (اختياري)...',
    giftClaimBtn: 'استلام الهدايا وإرسال الشكر ✨',
    giftBoardCat: 'رقعة',
    giftBannerCat: 'بانر',
    giftTitleCat: 'لقب',
    giftFrameCat: 'إطار',
    giftEffectCat: 'تأثير 3D',
    giftCardCat: 'بطاقة / حزمة',
    inboxBtn: 'التحديات',
    inboxTitle: 'صندوق تحديات الأونلاين',
    inboxSub: 'اقبل طلبات المبارزة الواردة أو تابع التحديات التي أرسلتها مباشرة',
    inboxEmpty: 'لا توجد طلبات تحدي معلقة حالياً.',
    inboxIncomingTab: 'الواردة',
    inboxOutgoingTab: 'المُرسلة',
    acceptBtn: 'قبول التحدي ⚔️',
    declineBtn: 'رفض',
    opponentOfflineMsg: 'هذا اللاعب غير متصل حالياً، لا يمكن بدء المباراة.',
    playerNotOnlineMsg: 'هذا اللاعب ليس أونلاين حالياً، لا يمكنك إرسال رسالة تحدٍ له حتى يكون متصلاً.',
    challengeSentMsg: 'تم إرسال التحدي إلى صندوق اللاعب! ✉️',
    allPlayersDropdownTitle: 'قائمة جميع اللاعبين المسجلين',
    onlineStatusTag: 'متصل',
    offlineStatusTag: 'غير متصل',
    questsBtn: 'المهام',
    questsTitle: 'المهام اليومية',
    questsSub: 'أكمل المهام التكتيكية يومياً واجمع الجواهر لفتح العناصر الفاخرة',
    claimReward: 'استلام',
    claimedLabel: 'تم الاستلام ✓',
    questCompletedTag: 'جاهز',
    profileTabHistory: 'السجل',
    profileTabBoosts: 'التعزيزات والاسم',
    matchHistoryTitle: 'سجل آخر 20 مباراة',
    noMatchesYet: 'لا توجد مباريات مسجلة بعد. ابدأ اللعب لتوثيق سجل انتصاراتك!',
    levelLabel: 'المستوى',
    xpLabel: 'الخبرة',
    rankLabel: 'نقاط التصنيف',
    rankShieldsTitle: 'درع حماية التصنيف',
    rankShieldsDesc: 'يحمي نقاط تصنيفك من النقصان عند الخسارة في الأونلاين',
    buyShieldBtn: 'شراء درع (300 💎)',
    boosterTitle: 'مضاعف الخبرة والجواهر (ساعتان)',
    boosterDesc: 'يضاعف الخبرة والجوائز المكتسبة لمدة ساعتين كاملتين',
    buyBoosterBtn: 'تفعيل المضاعف (450 💎)',
    boosterActiveLabel: 'المضاعف 2x مفعّل',
    renameTitle: 'بطاقة تغيير الاسم (500 💎)',
    renamePlaceholder: 'اكتب الاسم الجديد (3 إلى 24 حرفاً)...',
    renameBtn: 'تغيير الاسم (500 💎)',
    topOneLabel: 'المتصدر العالمي #1',
    adminRoyalCupLabel: 'كأس الأدمن الملكي',
    adminImperialSealLabel: 'ختم الإمبراطور الحصري',
    boardOwnerLabel: 'مالك الرقعة',
    tabEffects: 'تأثيرات 3D',
    tabCards: 'حزم وبطاقات',
    tabVault: 'صناديق الحظ',
    catCaptureFx: 'تأثير التكسير',
    catRoyalAura: 'هالة الملك',
    catPedestal: 'قاعدة الرقعة',
    catMoveHighlight: 'حلقات الحركة',
    catMoveTrail: 'شرارات الحركة',
    catReactionPack: 'حزم التفاعل',
    catShowcaseCard: 'بطاقات العرض',
    cratesSectionTitle: 'صناديق الحظ الملكية',
    openCrateBtn: 'فتح الصندوق',
    consumablesSectionTitle: 'أدوات تكتيكية مستهلكة',
    crateRewardTitle: 'تم فتح الصندوق!',
    insufficientGemsError: 'رصيد الجواهر غير كافٍ! لا تملك ما يكفي من 💎 لشراء هذا العنصر.',
    purchaseSuccessMsg: '✦ تم الشراء وخصم المبلغ من رصيدك بنجاح!',
    matchSummaryTitle: 'ملخص المباراة السريع',
    matchSummaryResultWin: 'فوز ملكي',
    matchSummaryResultLoss: 'هزيمة',
    matchSummaryResultDraw: 'تعادل',
    matchSummaryOpponent: 'المواجهة',
    matchSummaryGemsDelta: 'تغيّر الجواهر',
    matchSummaryXpProgress: 'المستوى والخبرة',
    matchSummaryRankDelta: 'نقاط التصنيف',
    matchSummaryAiOpponent: 'ضد الذكاء الاصطناعي',
    matchSummaryLocalOpponent: 'لعب ثنائي محلي',
    matchSummaryOnlineOpponent: 'مباراة أونلاين 1 ضد 1',
    accountBannedTitle: 'الحساب محظور',
    accountBannedMsg: 'تم حظر هذا الحساب من طرف إدارة اللعبة.',
    adminAnnouncementBadge: 'إعلان الإدارة الملكي',
    tabAbilities: 'القدرات',
    catAbilities: 'القدرات التكتيكية',
    giftAbilityCat: 'قدرة تكتيكية',
    abilityDisabledTag: 'معطّلة من الإدارة',
    unequipBtn: 'إلغاء التجهيز',
    appUpdateTitle: 'يتوفر تحديث جديد للعبة الآن',
    appUpdateBtn: 'تحديث الآن',
    kingClashBadge: '⚔️ مواجهة الحسم الملكية',
    energyChargeLabel: 'طاقة القتال',
    energyReadyLabel: 'جاهزة!',
    activateAbilityBtn: 'تفعيل',
    buyAbilityInStore: 'فتح قدرة من المتجر',
    targetingPiecePrompt: 'اضغط على إحدى قطعك في الرقعة لمنحها هالة الحماية',
    targetingSquarePrompt: 'اضغط على أي خانة في الرقعة لمسحها بمنارة الحارس',
    cancelTargetBtn: 'إلغاء',
    guardianDeflectNotice: '🛡️ هالة الحماية صدّت الهجوم وحمت القطعة بنجاح!',
    liveEventTag: 'حدث مباشر',
    offlineNoticeMsg: '⚠️ وضع الأوفلاين — اللعب ضد الذكاء والثنائي المحلي متاحان (جارٍ إعادة الاتصال تلقائياً)',
    onlineRestoredMsg: '✅ متصل بالإنترنت',
    onlineRequiresInternetMsg: '⚠️ اللعب أونلاين 1 ضد 1 يتطلب اتصالاً بالإنترنت.',
    authOrnament: '✦   بوابة القلعة الملكية   ✦',
    authTitle: 'هوية اللاعب الملكية',
    authRegisterSub: 'سجّل اسم لاعبك وكلمة المرور لحفظ تقدمك والدخول من أي جهاز واللعب أونلاين.',
    authSignInSub: 'سجّل الدخول باسمك وكلمة المرور من أي هاتف أو متصفح لاسترجاع حسابك بالكامل.',
    authRegisterTab: 'تسجيل لاعب جديد',
    authSignInTab: 'تسجيل الدخول (Sign In)',
    authUsernameLabel: 'اسم اللاعب (Username)',
    authPasswordLabel: 'كلمة المرور',
    authRegisterBtn: 'تسجيل ودخول اللعبة',
    authSignInBtn: 'تسجيل الدخول لحسابي',
    authErrUsernameShort: 'يجب أن يتكون اسم اللاعب من 3 أحرف على الأقل.',
    authErrPasswordReq: 'يرجى إدخال كلمة المرور الخاصة بك.',
    authErrUsernameTaken: 'اسم المستخدم هذا مستعمل بالفعل من طرف لاعب آخر. اختر اسماً جديداً خاصاً بك أو سجّل الدخول.',
    authErrNotFound: 'لم يتم العثور على هذا الحساب. تأكد من الاسم أو سجّل حساباً جديداً.',
    authErrWrongPassword: 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.',
    authWelcomeNew: 'مرحباً بك في Sanctum',
    authWelcomeBack: 'أهلاً بعودتك — تم استرجاع حسابك بالكامل',
    leaderboardTop1000Note: 'يعرض أفضل 1,000 بطل عالمياً · يمكنك البحث عن أي لاعب بالاسم أو الـ ID في قائمة الأونلاين',
    noMatchingPlayersFound: 'لا يوجد أي لاعب مسجل يطابق هذا الاسم أو رقم الـ ID.',
    staticLocalOnlyHint: 'اللعبة تعمل حالياً كاستضافة ثابتة (على هذا الجهاز فقط). لربط المزامنة ومنع تكرار الأسماء بين الأجهزة اربط الخادم الخارجي عبر VITE_API_BASE_URL.'
  },
  fr: {
    dir: 'ltr',
    appTitle: 'Chess Royale: Elite Tactics',
    editionSub: 'Édition Cathédrale Sanctum',
    soloKingRule: 'Règle Roi Solitaire : 10 coups max quand il ne reste que le Roi',
    selectMode: 'Choisir le Mode',
    modePassPlay: 'Duel Local',
    modePassPlaySub: 'Deux Joueurs sur un Écran',
    modePassPlayDesc: 'Jouez à tour de rôle sur cet appareil avec la règle du Roi Solitaire',
    modeSingle: 'Joueur vs IA',
    modeSingleSub: 'IA Tactique Sanctum',
    modeSingleDesc: 'Affrontez le moteur tactique de la Cathédrale en duel solo',
    modeOnline: 'Jouer en Ligne',
    modeOnlineSub: 'Duel 1v1 en Direct',
    modeOnlineDesc: 'Défiez des joueurs par Pseudo ou ID avec synchronisation en direct',
    playAs: 'Jouer avec :',
    whiteSide: '♔ Blancs',
    blackSide: '♚ Noirs',
    playGame: 'Lancer la Partie',
    quickChallenge: 'Défi Rapide',
    store: 'Boutique',
    profile: 'Profil',
    leaderboard: 'Classement',
    musicOn: 'Musique : Oui',
    musicOff: 'Musique : Non',
    settings: 'Paramètres',
    searchOpponentLabel: 'Rechercher & Défier (Pseudo ou ID)',
    searchOpponentPlaceholder: 'Rechercher un joueur inscrit par Pseudo ou ID...',
    clear: 'Effacer',
    challengeBtn: 'Défier ⚔️',
    cancelBtn: 'Annuler ✕',
    duelEntry: 'Mise Duel',
    victoryReward: 'Victoire',
    noPlayersOnline: 'Aucun autre joueur en ligne actuellement.',
    openAnotherTabHint: 'Ouvrez un autre onglet ou partagez votre ID pour jouer en direct !',
    storeTitle: 'Armurerie Royale Sanctum',
    storeSubtitle: 'Prévisualisez et équipez Plateaux, Bannières animées, Titres et Cadres',
    tabBoards: 'Plateaux',
    tabBanners: 'Bannières',
    tabTitles: 'Titres',
    tabFrames: 'Cadres',
    livePreview: 'Aperçu en Direct',
    rarityCommon: 'Commun',
    rarityRare: 'Rare',
    rarityEpic: 'Épique',
    rarityLegendary: 'Légendaire',
    rarityMythic: 'Mythique · Quasi-Impossible',
    equip: 'Équiper',
    equipped: 'Équipé',
    unlockFor: 'Débloquer',
    locked: 'Verrouillé',
    requiresTitle: 'Requiert Titre',
    specialBoardOwnerBadge: 'Possesseur de Plateau Spécial',
    settingsTitle: 'Préférences & Règles',
    settingsSub: 'Mixeur Audio, Identité & Règles du Sanctum',
    audioSlidersTitle: 'Mixeur Audio & Affichage',
    musicVolumeLabel: 'Volume Musique Calme',
    sfxVolumeLabel: 'Volume Effets & Bris de Pierre',
    volSilent: 'Muet',
    volLow: 'Bas',
    volMed: 'Moyen',
    volHigh: 'Haut',
    soundOn: 'Son : Oui',
    soundOff: 'Son : Muet',
    hideUi: 'Masquer UI [H]',
    playerIdentity: 'ID Joueur Unique',
    copyId: 'Copier ID',
    copied: 'Copié !',
    languageLabel: 'Langue',
    rulesTitle: 'Règles & Contrôles',
    rule1: 'Mouvement Libre : Chaque pièce et Roi suit son schéma ; protégez votre Roi.',
    rule2: 'Capture du Roi & Mat : Abattre ou piéger le Roi adverse donne la victoire.',
    rule3: 'Roi Solitaire : Seul sur le plateau, survivez ou gagnez en 10 coups.',
    rule4: 'Tactile & Caméra : Touchez pièce et case • 1 doigt : Orbite • 2 doigts : Zoom.',
    hallOfChampions: 'Panthéon des Champions',
    leaderboardSub: 'Classement mondial par Éclats Arcaniques, Victoires & Prestige',
    close: 'Fermer',
    wins: 'Victoires',
    winRate: 'Taux',
    shards: 'Éclats',
    playerArchives: 'Archives Joueur',
    activeOnline: 'En Ligne',
    profileTabOverview: 'Profil & Stats',
    profileTabStoreLink: 'Ouvrir Boutique ✨',
    sanctumTreasury: 'Trésor Sanctum',
    arcaneShardsName: 'Éclats Arcaniques',
    watchAdReward: 'Voir Pub (+50 💎)',
    adNotConfigured: 'Voir Pub (+50 💎 · Bientôt)',
    accountPassword: 'Mot de Passe',
    losses: 'Défaites',
    draws: 'Nuls',
    switchAccount: 'Changer de Compte',
    controls: 'Contrôles',
    cameraViews: 'Vues Caméra',
    playerCam: 'Cam Joueur',
    overhead: 'Dessus',
    sideCam: 'Côté',
    cathedralCam: 'Cathédrale',
    undo: 'Annuler ↩',
    mainMenu: 'Menu Principal',
    playAgain: 'Rejouer',
    requestRematch: 'Demander Revanche ⚔️',
    waitingRematch: '⏳ En attente de l’adversaire...',
    acceptRematch: '⚔️ Accepter Revanche (Prêt !)',
    replayKingFall: 'Revoir Chute',
    dismiss: 'Fermer',
    showMatchResult: 'Voir Résultat',
    replayingMistakeBanner: 'Répétition de l’erreur décisive et chute du Roi...',
    adComingSoonMsg: 'Les pubs récompensées (+50 💎) seront activées dès que le lien officiel sera connecté.',
    onlineDistinctionTip: 'Blason Plateau Spécial',
    giftTitle: 'Cadeau Royal Reçu !',
    giftSubtitle: 'Des récompenses exclusives ont été ajoutées directement à votre coffre.',
    giftShardsLabel: 'Éclats Arcaniques Offerts',
    giftFromAdmin: 'Envoi Royal Sanctum',
    giftLikeBtn: 'Envoyer un Cœur ❤️',
    giftLikedBtn: 'Cœur Ajouté ❤️',
    giftReplyPlaceholder: 'Écrivez un petit mot de remerciement (optionnel)...',
    giftClaimBtn: 'Récupérer & Envoyer Merci ✨',
    giftBoardCat: 'Plateau',
    giftBannerCat: 'Bannière',
    giftTitleCat: 'Titre',
    giftFrameCat: 'Cadre',
    giftEffectCat: 'Effet 3D',
    giftCardCat: 'Pack / Carte',
    inboxBtn: 'Défis',
    inboxTitle: 'Boîte des Défis En Ligne',
    inboxSub: 'Acceptez les défis reçus ou suivez vos invitations envoyées',
    inboxEmpty: 'Aucune invitation en attente pour le moment.',
    inboxIncomingTab: 'Reçus',
    inboxOutgoingTab: 'Envoyés',
    acceptBtn: 'Accepter ⚔️',
    declineBtn: 'Refuser',
    opponentOfflineMsg: 'Ce joueur est hors ligne — impossible de lancer le duel.',
    playerNotOnlineMsg: 'Ce joueur n’est pas en ligne actuellement. Vous ne pouvez pas lui envoyer d’invitation tant qu’il est hors ligne.',
    challengeSentMsg: 'Défi envoyé dans la boîte de réception de l’adversaire ! ✉️',
    allPlayersDropdownTitle: 'Tous les joueurs inscrits',
    onlineStatusTag: 'En ligne',
    offlineStatusTag: 'Hors ligne',
    questsBtn: 'Quêtes',
    questsTitle: 'Quêtes Quotidiennes',
    questsSub: 'Accomplissez des objectifs quotidiens pour gagner des Éclats',
    claimReward: 'Réclamer',
    claimedLabel: 'Réclamé ✓',
    questCompletedTag: 'Prêt',
    profileTabHistory: 'Historique',
    profileTabBoosts: 'Bonus & Pseudo',
    matchHistoryTitle: 'Derniers Matchs (20 max)',
    noMatchesYet: 'Aucun match enregistré. Jouez pour bâtir votre légende !',
    levelLabel: 'Niveau',
    xpLabel: 'XP',
    rankLabel: 'Points Rang',
    rankShieldsTitle: 'Bouclier de Rang',
    rankShieldsDesc: 'Empêche la perte de points lors d’une défaite en ligne',
    buyShieldBtn: 'Acheter Bouclier (300 💎)',
    boosterTitle: 'Booster 2x XP & Éclats (2h)',
    boosterDesc: 'Double l’XP et augmente les récompenses pendant 2 heures',
    buyBoosterBtn: 'Activer Booster 2h (450 💎)',
    boosterActiveLabel: 'Booster 2x Actif',
    renameTitle: 'Ticket Renommage (500 💎)',
    renamePlaceholder: 'Nouveau pseudo (3-24 car.)...',
    renameBtn: 'Renommer (500 💎)',
    topOneLabel: 'Champion Mondial #1',
    adminRoyalCupLabel: 'Trophée Royal Admin',
    adminImperialSealLabel: 'Sceau Impérial Admin',
    boardOwnerLabel: 'Plateau de',
    tabEffects: 'Effets 3D',
    tabCards: 'Packs & Cartes',
    tabVault: 'Coffres',
    catCaptureFx: 'Effet Capture',
    catRoyalAura: 'Aura du Roi',
    catPedestal: 'Autel 3D',
    catMoveHighlight: 'Anneaux Coup',
    catMoveTrail: 'Étincelles Coup',
    catReactionPack: 'Packs Émotes',
    catShowcaseCard: 'Cartes Profil',
    cratesSectionTitle: 'Coffres Mystères Sanctum',
    openCrateBtn: 'Ouvrir Coffre',
    consumablesSectionTitle: 'Consommables Tactiques',
    crateRewardTitle: 'Coffre Débloqué !',
    insufficientGemsError: 'Solde insuffisant ! Vous n’avez pas assez de gemmes 💎 pour cet achat.',
    purchaseSuccessMsg: '✦ Achat confirmé et déduit de votre solde !',
    matchSummaryTitle: 'Résumé du Match',
    matchSummaryResultWin: 'Victoire',
    matchSummaryResultLoss: 'Défaite',
    matchSummaryResultDraw: 'Match Nul',
    matchSummaryOpponent: 'Adversaire',
    matchSummaryGemsDelta: 'Variation Gemmes',
    matchSummaryXpProgress: 'Niveau & XP',
    matchSummaryRankDelta: 'Points Rang',
    matchSummaryAiOpponent: 'vs IA Sanctum',
    matchSummaryLocalOpponent: 'Duel Local',
    matchSummaryOnlineOpponent: 'Duel 1v1 en Ligne',
    accountBannedTitle: 'Compte Banni',
    accountBannedMsg: 'Ce compte a été banni par l’administrateur.',
    adminAnnouncementBadge: 'Annonce Officielle',
    tabAbilities: 'Capacités',
    catAbilities: 'Capacités Tactiques',
    giftAbilityCat: 'Capacité',
    abilityDisabledTag: 'Désactivée par Admin',
    unequipBtn: 'Déséquiper',
    appUpdateTitle: 'Nouvelle Mise à Jour Disponible',
    appUpdateBtn: 'Mettre à Jour',
    kingClashBadge: '⚔️ CHOC DES ROIS',
    energyChargeLabel: 'Énergie Combat',
    energyReadyLabel: 'PRÊTE !',
    activateAbilityBtn: 'Activer',
    buyAbilityInStore: 'Acheter en Boutique',
    targetingPiecePrompt: 'Touchez une de vos pièces sur le plateau pour la protéger',
    targetingSquarePrompt: 'Touchez une case du plateau pour la scanner avec la Balise',
    cancelTargetBtn: 'Annuler',
    guardianDeflectNotice: '🛡️ L’Aura Gardienne a dévié l’attaque et protégé la pièce !',
    liveEventTag: 'ÉVÉNEMENT LIVE',
    offlineNoticeMsg: '⚠️ Mode hors ligne — IA et Duel Local disponibles (reconnexion auto)',
    onlineRestoredMsg: '✅ Connecté à Internet',
    onlineRequiresInternetMsg: '⚠️ Les duels 1v1 en ligne nécessitent une connexion Internet.',
    authOrnament: '✦   ACCÈS CITADELLE SANCTUM   ✦',
    authTitle: 'Identité Chess Royale',
    authRegisterSub: 'Créez un nom unique et un mot de passe pour sauvegarder votre progression et jouer en ligne.',
    authSignInSub: 'Connectez-vous avec votre pseudo et mot de passe depuis n’importe quel appareil pour retrouver votre compte.',
    authRegisterTab: 'Créer un Compte',
    authSignInTab: 'Se Connecter',
    authUsernameLabel: 'Nom de Joueur',
    authPasswordLabel: 'Mot de passe',
    authRegisterBtn: 'S’inscrire & Jouer',
    authSignInBtn: 'Connexion au Sanctum',
    authErrUsernameShort: 'Le pseudo doit contenir au moins 3 caractères.',
    authErrPasswordReq: 'Veuillez saisir un mot de passe.',
    authErrUsernameTaken: 'Ce pseudo est déjà utilisé par un autre joueur. Choisissez un nom unique ou connectez-vous.',
    authErrNotFound: 'Compte introuvable. Vérifiez votre pseudo ou inscrivez-vous.',
    authErrWrongPassword: 'Mot de passe incorrect. Veuillez réessayer.',
    authWelcomeNew: 'Bienvenue au Sanctum',
    authWelcomeBack: 'Bon retour — compte entièrement restauré',
    leaderboardTop1000Note: 'Top 1 000 Champions mondiaux · Recherchez n’importe quel joueur par Nom ou ID dans Jouer en Ligne',
    noMatchingPlayersFound: 'Aucun joueur inscrit ne correspond à ce Nom ou cet ID.',
    staticLocalOnlyHint: 'Mode hébergement statique (cet appareil uniquement). Liez VITE_API_BASE_URL pour synchroniser les comptes entre appareils.'
  }
};
