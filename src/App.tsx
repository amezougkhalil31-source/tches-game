import { useEffect, useMemo, useRef, useState } from 'react';
import { initWizardChess } from './wizardChessEngine.js';
import {
  BOARD_THEMES,
  DAILY_QUEST_DEFS,
  TACTICAL_ABILITY_ITEMS,
  getLocalizedItemName,
  onlineService,
  xpForLevel,
  type AppVersionUpdateInfo,
  type CosmeticCategory,
  type UserAccount,
  type ChallengeRequest,
  type ReactionEmoji,
  type GiftBatch,
  type LiveGameConfig,
  type AdminBroadcastAlert
} from './onlineService';
import { adsService } from './adsService';
import AdSensePlacement from './AdSensePlacement';
import { soundService } from './soundService.js';
import StoreModal, { type StoreTab } from './StoreModal';
import GiftModal from './GiftModal';
import AdminConsole from './AdminConsole';
import {
  TRANSLATIONS,
  getSavedLanguage,
  saveLanguage,
  type AppLang
} from './i18n';

export default function App() {
  const isAdminRoute =
    typeof window !== 'undefined' &&
    (/\/admin\/?$/i.test(window.location.pathname) ||
      new URLSearchParams(window.location.search).get('admin') === '1');

  if (isAdminRoute) {
    return <AdminConsole />;
  }

  return <WizardChessGame />;
}

function applyUserVisualsToEngine(
  user: UserAccount | null | undefined,
  options?: { playBoardSound?: boolean }
) {
  if (!user || typeof window === 'undefined') return;
  const win = window as unknown as {
    wizardChess?: {
      setBoardTheme?: (id: string, opts?: { playSound?: boolean }) => void;
      setCaptureFx?: (id: string) => void;
      setRoyalAura?: (id: string) => void;
      setPedestalStyle?: (id: string) => void;
      setMoveHighlightStyle?: (id: string) => void;
      setMoveTrailStyle?: (id: string) => void;
      setTacticalAbility?: (id: string) => void;
      setLiveMatchSettings?: (cfg: LiveGameConfig) => void;
    };
  };
  win.wizardChess?.setBoardTheme?.(user.equippedBoardTheme || 'obsidian', {
    playSound: Boolean(options?.playBoardSound)
  });
  win.wizardChess?.setCaptureFx?.(user.activeCaptureFx || 'classic_stone');
  win.wizardChess?.setRoyalAura?.(user.activeRoyalAura || 'none');
  win.wizardChess?.setPedestalStyle?.(user.activePedestal || 'obsidian_altar');
  win.wizardChess?.setMoveHighlightStyle?.(user.activeMoveHighlight || 'classic_ring');
  win.wizardChess?.setMoveTrailStyle?.(user.activeMoveTrail || 'classic_none');
  win.wizardChess?.setTacticalAbility?.(user.equippedTacticalAbility || '');
  win.wizardChess?.setLiveMatchSettings?.(onlineService.getLiveConfig());
}

function WizardChessGame() {
  const initializedRef = useRef(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [selectedMode, setSelectedMode] = useState<'pass_play' | 'single' | 'online'>('pass_play');
  const [selectedColor, setSelectedColor] = useState<'w' | 'b'>('w');
  const [homeScreenOpen, setHomeScreenOpen] = useState(true);
  const [lang, setLang] = useState<AppLang>(() => getSavedLanguage());
  const t = TRANSLATIONS[lang];

  // User Accounts & Mandatory Auth State
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => onlineService.getCurrentUser());
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() => !onlineService.getCurrentUser());
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPassword, setAuthShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Store, Profile, Inbox, Quests, Settings & Leaderboard Modals
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [storeInitialTab, setStoreInitialTab] = useState<StoreTab>('boards');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<'overview' | 'history' | 'boosts'>('overview');
  const [profileShowPassword, setProfileShowPassword] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [renameSubmitting, setRenameSubmitting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [leaderboardModalOpen, setLeaderboardModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [inboxModalOpen, setInboxModalOpen] = useState(false);
  const [inboxTab, setInboxTab] = useState<'incoming' | 'outgoing'>('incoming');
  const [inboxData, setInboxData] = useState<{
    incoming: ChallengeRequest[];
    outgoing: ChallengeRequest[];
  }>(() => onlineService.getCachedInbox());
  const [questsModalOpen, setQuestsModalOpen] = useState(false);
  const [claimingQuestId, setClaimingQuestId] = useState<string | null>(null);
  const [pendingGifts, setPendingGifts] = useState<GiftBatch[]>([]);

  // High-Value Currency (Arcane Shards), Audio Mixer & Rewarded Ads State
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(() => soundService.isMuted());
  const [isMusicEnabled, setIsMusicEnabled] = useState<boolean>(() => soundService.isMusicEnabled());
  const [musicVolume, setMusicVolume] = useState<number>(() => soundService.getMusicVolume());
  const [sfxVolume, setSfxVolume] = useState<number>(() => soundService.getSfxVolume());
  const [endOverlayDismissed, setEndOverlayDismissed] = useState(false);
  const [isReplayingMistake, setIsReplayingMistake] = useState(false);
  const [lastMatchAward, setLastMatchAward] = useState<{
    won: boolean;
    isDraw: boolean;
    amount: number;
    xpDelta?: number;
    rankDelta?: number;
    mode?: string;
    opponentName?: string;
    levelAfter?: number;
    xpAfter?: number;
    xpNextLevel?: number;
  } | null>(null);
  const [challengingPlayerId, setChallengingPlayerId] = useState<string | null>(null);
  const [acceptingChallengeId, setAcceptingChallengeId] = useState<string | null>(null);
  const [profileBoostBusy, setProfileBoostBusy] = useState<string | null>(null);
  const [rematchBusy, setRematchBusy] = useState(false);
  const currentUserRef = useRef<UserAccount | null>(currentUser);
  const selectedColorRef = useRef<'w' | 'b'>(selectedColor);
  const tRef = useRef(t);
  tRef.current = t;
  const cosmeticActionBusyRef = useRef(false);
  const startGameBusyRef = useRef(false);
  const countdownStartedForRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const connectionBannerTimerRef = useRef<number | null>(null);
  const adsConfigured = useMemo(() => adsService.isConfigured(), []);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    selectedColorRef.current = selectedColor;
  }, [selectedColor]);

  // Online Matchmaking, Connection Stability & Mutual Rematch State
  const [liveConfig, setLiveConfig] = useState<LiveGameConfig>(() => onlineService.getLiveConfig());
  const [adminBroadcastAlert, setAdminBroadcastAlert] = useState<AdminBroadcastAlert | null>(() =>
    onlineService.getLatestBroadcastAlert()
  );
  const [dismissedAlertId, setDismissedAlertId] = useState<string | null>(null);
  const [onlineSearchQuery, setOnlineSearchQuery] = useState('');
  const [onlineDropdownOpen, setOnlineDropdownOpen] = useState(true);
  const [onlinePresenceTick, setOnlinePresenceTick] = useState(0);
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [connectionBanner, setConnectionBanner] = useState<{ online: boolean; text: string } | null>(null);
  const [rematchState, setRematchState] = useState<{
    myVote: boolean;
    opponentVote: boolean;
    bothAgreed: boolean;
  }>({ myVote: false, opponentVote: false, bothAgreed: false });
  const [activeChallenge, setActiveChallenge] = useState<ChallengeRequest | null>(null);
  const [incomingChallenge, setIncomingChallenge] = useState<ChallengeRequest | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [countdownInfo, setCountdownInfo] = useState<{
    opponentName: string;
    side: 'w' | 'b';
    roomCode: string;
  } | null>(null);
  const [isOnlineMatch, setIsOnlineMatch] = useState(false);
  const [activeRoomCode, setActiveRoomCode] = useState('');
  const [activeMatchBoardInfo, setActiveMatchBoardInfo] = useState<{
    boardName: string;
    ownerName: string;
  } | null>(null);
  const [floatingEmojis, setFloatingEmojis] = useState<
    Array<{ id: string; emoji: string; from: string }>
  >([]);
  const [appUpdateInfo, setAppUpdateInfo] = useState<AppVersionUpdateInfo | null>(null);
  const [kingClashActive, setKingClashActive] = useState(false);
  const [abilityTargetPrompt, setAbilityTargetPrompt] = useState<{
    abilityId: string;
    actorColor: string;
    targetMode: string;
  } | null>(null);
  const [energyHudState, setEnergyHudState] = useState<{
    equippedAbility: string;
    energyW: number;
    energyB: number;
    currentTurn: string;
    gameMode: string;
    playerColor: string;
  }>({
    equippedAbility: currentUser?.equippedTacticalAbility || '',
    energyW: 0,
    energyB: 0,
    currentTurn: 'w',
    gameMode: 'pass_play',
    playerColor: 'w'
  });

  const homeScreenOpenRef = useRef(homeScreenOpen);
  const isOnlineMatchRef = useRef(isOnlineMatch);
  const activeRoomCodeRef = useRef(activeRoomCode);

  useEffect(() => {
    homeScreenOpenRef.current = homeScreenOpen;
  }, [homeScreenOpen]);

  useEffect(() => {
    isOnlineMatchRef.current = isOnlineMatch;
  }, [isOnlineMatch]);

  useEffect(() => {
    activeRoomCodeRef.current = activeRoomCode;
  }, [activeRoomCode]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    try {
      initWizardChess();
    } catch (err) {
      console.error('3D Engine initialization error:', err);
      document.getElementById('loading-overlay')?.classList.add('hidden');
      showToast('⚠️ 3D graphics initialization warning — please reload if board is missing.');
    }
    const user = onlineService.getCurrentUser();
    const win = window as unknown as {
      wizardChess?: {
        resumeOnlineMatch?: () => boolean;
        setLiveMatchSettings?: (cfg: LiveGameConfig) => void;
      };
    };
    applyUserVisualsToEngine(user);
    win.wizardChess?.setLiveMatchSettings?.(onlineService.getLiveConfig());
    void onlineService.checkAppVersion().catch(() => null);
    void onlineService
      .resumeSessionAsync()
      .then((resumedUser) => {
        if (resumedUser) {
          setCurrentUser(resumedUser);
          setAuthModalOpen(false);
          applyUserVisualsToEngine(resumedUser);
        }
        setOnlinePresenceTick((tick) => tick + 1);
      })
      .catch(() => {});
    if (user && win.wizardChess?.resumeOnlineMatch) {
      setTimeout(() => {
        const resumed = win.wizardChess?.resumeOnlineMatch?.();
        if (resumed) {
          setIsOnlineMatch(true);
          setHomeScreenOpen(false);
          showToast('⚡ Reconnected to your active Online Duel!');
        }
      }, 300);
    }
  }, []);

  useEffect(() => {
    saveLanguage(lang);
    document.title = 'Chess Royale: Elite Tactics';
  }, [lang]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSheetOpen(false);
        if (storeModalOpen) setStoreModalOpen(false);
        if (profileModalOpen) setProfileModalOpen(false);
        if (leaderboardModalOpen) setLeaderboardModalOpen(false);
        if (settingsModalOpen) setSettingsModalOpen(false);
        if (inboxModalOpen) setInboxModalOpen(false);
        if (questsModalOpen) setQuestsModalOpen(false);
      }
    };
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setMobileSheetOpen(false);
      }
    };
    const onOpenHome = () => {
      setHomeScreenOpen(true);
      setIsOnlineMatch(false);
      setActiveMatchBoardInfo(null);
      setActiveRoomCode('');
      setRematchBusy(false);
      setEndOverlayDismissed(false);
      setIsReplayingMistake(false);
      setKingClashActive(false);
      setAbilityTargetPrompt(null);
      setRematchState({ myVote: false, opponentVote: false, bothAgreed: false });
      const cur = onlineService.getCurrentUser();
      applyUserVisualsToEngine(cur);
    };
    const onGameStarted = () => {
      setHomeScreenOpen(false);
      setRematchBusy(false);
      setEndOverlayDismissed(false);
      setIsReplayingMistake(false);
      setKingClashActive(false);
      setAbilityTargetPrompt(null);
      setRematchState({ myVote: false, opponentVote: false, bothAgreed: false });
    };
    const onKingClash = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setKingClashActive(Boolean(detail?.active));
    };
    const onEnergyUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{
        equippedAbility?: string;
        energyW?: number;
        energyB?: number;
        currentTurn?: string;
        gameMode?: string;
        playerColor?: string;
      }>).detail;
      if (detail) {
        setEnergyHudState({
          equippedAbility: detail.equippedAbility || '',
          energyW: Number(detail.energyW) || 0,
          energyB: Number(detail.energyB) || 0,
          currentTurn: detail.currentTurn || 'w',
          gameMode: detail.gameMode || 'pass_play',
          playerColor: detail.playerColor || 'w'
        });
      }
    };
    const onAbilityTarget = (e: Event) => {
      const detail = (e as CustomEvent<{ abilityId: string; actorColor: string; targetMode: string } | null>).detail;
      setAbilityTargetPrompt(detail || null);
    };
    const onAbilityUsed = (e: Event) => {
      const detail = (e as CustomEvent<{ abilityId: string; actorColor: 'w' | 'b'; r?: number; c?: number }>).detail;
      if (
        detail?.abilityId === 'guardian_aura' &&
        isOnlineMatchRef.current &&
        activeRoomCodeRef.current
      ) {
        void onlineService.sendRoomAbilityAsync(activeRoomCodeRef.current, {
          color: detail.actorColor,
          abilityId: 'guardian_aura',
          action: 'activate',
          target:
            typeof detail.r === 'number' && typeof detail.c === 'number'
              ? { r: detail.r, c: detail.c }
              : null
        });
      }
    };
    const onGuardianDeflect = (e: Event) => {
      const detail = (e as CustomEvent<{ defenderColor: 'w' | 'b'; r?: number; c?: number }>).detail;
      showToast(tRef.current.guardianDeflectNotice);
      if (
        detail &&
        isOnlineMatchRef.current &&
        activeRoomCodeRef.current
      ) {
        void onlineService.sendRoomAbilityAsync(activeRoomCodeRef.current, {
          color: detail.defenderColor,
          abilityId: 'guardian_aura',
          action: 'consume',
          target:
            typeof detail.r === 'number' && typeof detail.c === 'number'
              ? { r: detail.r, c: detail.c }
              : null
        });
      }
    };
    const onOverlayDismissed = (e: Event) => {
      const detail = (e as CustomEvent<{ dismissed?: boolean }>).detail;
      setEndOverlayDismissed(Boolean(detail?.dismissed));
    };
    const onReplayState = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setIsReplayingMistake(Boolean(detail?.active));
    };
    const onRematchState = (e: Event) => {
      const detail = (e as CustomEvent<{ myVote: boolean; opponentVote: boolean; bothAgreed: boolean }>).detail;
      if (detail) {
        setRematchBusy(false);
        setRematchState(detail);
      }
    };

    const onGameOver = (e: Event) => {
      const customEv = e as CustomEvent<{
        winner: string;
        defeated: string;
        reason: string;
        playerColor?: string;
        gameMode?: string;
        piecesCaptured?: number;
      }>;
      const detail = customEv.detail;
      const activeUser = currentUserRef.current || onlineService.getCurrentUser();
      if (activeUser && detail) {
        const mySide = detail.playerColor || selectedColorRef.current;
        const won = detail.winner === mySide;
        const isDraw = detail.winner === 'draw' || detail.winner === 'both';
        const mode: 'online' | 'ai' | 'pass_play' =
          detail.gameMode === 'multi' ? 'online' : detail.gameMode === 'single' ? 'ai' : 'pass_play';

        if (mode === 'online') {
          // Server atomically credits onlineWinPot (or onlineEntryFee draw refund), XP & history on /api/rooms/:code/gameover
          const cfg = onlineService.getLiveConfig();
          const entryFee = cfg.onlineEntryFee ?? 50;
          const winPot = cfg.onlineWinPot ?? 100;
          const amount = won ? winPot : isDraw ? entryFee : 0;
          const xpDelta = won ? 120 : isDraw ? 35 : 15;
          const rankDelta = won ? 35 : isDraw ? 5 : 0;
          const curLevel = activeUser.level || 1;
          setLastMatchAward({
            won,
            isDraw,
            amount,
            xpDelta,
            rankDelta,
            mode,
            opponentName: countdownInfo?.opponentName,
            levelAfter: curLevel,
            xpAfter: (activeUser.xp || 0) + xpDelta,
            xpNextLevel: xpForLevel(curLevel)
          });
          setTimeout(() => {
            void onlineService.resumeSessionAsync().then((fresh) => {
              if (fresh) {
                setLastMatchAward((prev) =>
                  prev
                    ? {
                        ...prev,
                        levelAfter: fresh.level || prev.levelAfter,
                        xpAfter: fresh.xp ?? prev.xpAfter,
                        xpNextLevel: xpForLevel(fresh.level || 1)
                      }
                    : prev
                );
              }
            });
          }, 350);
          if (won) {
            soundService.playReward();
            showToast(
              detail.reason === 'king_captured'
                ? `King Slain! +${winPot} 💎 Victory Pot & Rank XP awarded!`
                : `Victory! +${winPot} 💎 Victory Pot & Rank XP awarded!`
            );
          } else if (isDraw) {
            showToast(`Draw! ${entryFee} 💎 entry stake returned.`);
          }
        } else if (mode === 'ai') {
          const res = onlineService.recordMatchResult(
            won,
            isDraw,
            'ai',
            detail.piecesCaptured || 0,
            'Sanctum AI'
          );
          const updatedUser = onlineService.getCurrentUser();
          const lvl = updatedUser?.level || activeUser.level || 1;
          setLastMatchAward({
            won,
            isDraw,
            amount: res.shardsDelta,
            xpDelta: res.xpDelta,
            rankDelta: res.rankDelta,
            mode,
            levelAfter: lvl,
            xpAfter: updatedUser?.xp ?? 0,
            xpNextLevel: xpForLevel(lvl)
          });
          setCurrentUser(updatedUser);
          if (won) {
            soundService.playReward();
            showToast(`AI Defeated! +${res.shardsDelta} 💎 & +${res.xpDelta} XP awarded!`);
          } else if (isDraw) {
            showToast(`Draw vs AI! +${res.shardsDelta} 💎 awarded.`);
          } else {
            showToast('Defeat vs AI (0 💎 lost).');
          }
        } else {
          // Pass & Play: 0 💎, 0 XP, 0 Rank
          onlineService.recordMatchResult(
            won,
            isDraw,
            'pass_play',
            detail.piecesCaptured || 0,
            'Pass & Play (Local)'
          );
          const updatedUser = onlineService.getCurrentUser();
          const lvl = updatedUser?.level || activeUser.level || 1;
          setLastMatchAward({
            won,
            isDraw,
            amount: 0,
            xpDelta: 0,
            rankDelta: 0,
            mode,
            levelAfter: lvl,
            xpAfter: updatedUser?.xp ?? 0,
            xpNextLevel: xpForLevel(lvl)
          });
          setCurrentUser(updatedUser);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    window.addEventListener('wizardchess:openhome', onOpenHome);
    window.addEventListener('wizardchess:gamestarted', onGameStarted);
    window.addEventListener('wizardchess:kingclash', onKingClash);
    window.addEventListener('wizardchess:energyupdate', onEnergyUpdate);
    window.addEventListener('wizardchess:abilitytarget', onAbilityTarget);
    window.addEventListener('wizardchess:abilityused', onAbilityUsed);
    window.addEventListener('wizardchess:guardiandeflect', onGuardianDeflect);
    window.addEventListener('wizardchess:overlaydismissed', onOverlayDismissed);
    window.addEventListener('wizardchess:replaystate', onReplayState);
    window.addEventListener('wizardchess:rematchstate', onRematchState);
    window.addEventListener('wizardchess:gameover', onGameOver);

    const unsubscribeSound = soundService.subscribe(
      (muted: boolean, musicOn: boolean, mVol?: number, sVol?: number) => {
        setIsSoundMuted(muted);
        setIsMusicEnabled(musicOn);
        if (typeof mVol === 'number') setMusicVolume(mVol);
        if (typeof sVol === 'number') setSfxVolume(sVol);
      }
    );

    // Online Service Subscriptions
    const unsubscribe = onlineService.subscribe((event, data) => {
      if (event === 'incoming_challenge') {
        setIncomingChallenge(data as ChallengeRequest);
        soundService.playChallenge();
      } else if (event === 'inbox_updated') {
        const inbox = data as { incoming: ChallengeRequest[]; outgoing: ChallengeRequest[] };
        if (inbox) setInboxData(inbox);
      } else if (event === 'challenge_delivered') {
        setActiveChallenge((prev) => (prev ? { ...prev, status: 'delivered' } : null));
        showToast('⚡ Challenge delivered! Waiting for opponent...');
      } else if (event === 'challenge_accepted') {
        const chal = data as ChallengeRequest;
        setActiveChallenge(null);
        setIncomingChallenge(null);
        setInboxModalOpen(false);
        void onlineService.resumeSessionAsync();
        startDuelCountdown(chal);
      } else if (event === 'challenge_declined') {
        setActiveChallenge(null);
        showToast('Challenge declined by opponent.');
      } else if (event === 'challenge_cancelled') {
        setIncomingChallenge(null);
        showToast('Challenger cancelled the challenge.');
      } else if (event === 'emoji_reaction') {
        const rx = data as ReactionEmoji;
        soundService.playReaction();
        setFloatingEmojis((prev) => [
          ...prev,
          { id: rx.id, emoji: rx.emoji, from: rx.fromUsername }
        ]);
        setTimeout(() => {
          setFloatingEmojis((prev) => prev.filter((item) => item.id !== rx.id));
        }, 2600);
      } else if (
        event === 'user_login' ||
        event === 'shards_updated' ||
        event === 'stats_updated' ||
        event === 'cosmetics_updated'
      ) {
        const latest = onlineService.getCurrentUser();
        setCurrentUser(latest);
        if (latest) setAuthModalOpen(false);
        setOnlinePresenceTick((tick) => tick + 1);
        if (latest && !isOnlineMatch) {
          applyUserVisualsToEngine(latest);
        }
      } else if (event === 'pending_gifts') {
        const list = Array.isArray(data) ? (data as GiftBatch[]) : [];
        setPendingGifts(list);
      } else if (event === 'user_logout') {
        setCurrentUser(null);
        setPendingGifts([]);
        setAuthModalOpen(true);
        setOnlinePresenceTick((tick) => tick + 1);
      } else if (event === 'presence_updated' || event === 'accounts_updated') {
        setOnlinePresenceTick((tick) => tick + 1);
      } else if (event === 'live_config_updated') {
        const nextCfg = onlineService.getLiveConfig();
        setLiveConfig(nextCfg);
        const win = window as unknown as {
          wizardChess?: { setLiveMatchSettings?: (cfg: LiveGameConfig) => void };
        };
        win.wizardChess?.setLiveMatchSettings?.(nextCfg);
      } else if (event === 'app_update_available') {
        const info = data as AppVersionUpdateInfo | null;
        if (info?.updateAvailable) {
          if (homeScreenOpenRef.current && !isOnlineMatchRef.current) {
            onlineService.applyAppUpdate();
          } else {
            setAppUpdateInfo(info);
          }
        }
      } else if (event === 'admin_alert') {
        setAdminBroadcastAlert((data as AdminBroadcastAlert | null) || null);
      } else if (event === 'player_banned') {
        const banPayload = (data as { bannedReason?: string; error?: string } | null) || {};
        const reasonSuffix = banPayload.bannedReason ? ` (${banPayload.bannedReason})` : '';
        const msg = `${tRef.current.accountBannedMsg}${reasonSuffix}`;
        setCurrentUser(null);
        setPendingGifts([]);
        setHomeScreenOpen(true);
        setAuthMode('login');
        setAuthModalOpen(true);
        setAuthError(msg);
        showToast(msg);
      } else if (event === 'connection_status') {
        const status = data as { online: boolean };
        const isOnlineNow = Boolean(status?.online);
        setIsNetworkOnline(isOnlineNow);
        setConnectionBanner({
          online: isOnlineNow,
          text: isOnlineNow ? tRef.current.onlineRestoredMsg : tRef.current.offlineNoticeMsg
        });
        if (connectionBannerTimerRef.current) {
          window.clearTimeout(connectionBannerTimerRef.current);
        }
        connectionBannerTimerRef.current = window.setTimeout(() => {
          setConnectionBanner(null);
        }, 3800);
      }
    });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('wizardchess:openhome', onOpenHome);
      window.removeEventListener('wizardchess:gamestarted', onGameStarted);
      window.removeEventListener('wizardchess:kingclash', onKingClash);
      window.removeEventListener('wizardchess:energyupdate', onEnergyUpdate);
      window.removeEventListener('wizardchess:abilitytarget', onAbilityTarget);
      window.removeEventListener('wizardchess:abilityused', onAbilityUsed);
      window.removeEventListener('wizardchess:guardiandeflect', onGuardianDeflect);
      window.removeEventListener('wizardchess:overlaydismissed', onOverlayDismissed);
      window.removeEventListener('wizardchess:replaystate', onReplayState);
      window.removeEventListener('wizardchess:rematchstate', onRematchState);
      window.removeEventListener('wizardchess:gameover', onGameOver);
      unsubscribeSound();
      unsubscribe();
    };
  }, [
    isOnlineMatch,
    countdownInfo?.opponentName,
    storeModalOpen,
    profileModalOpen,
    leaderboardModalOpen,
    settingsModalOpen,
    inboxModalOpen,
    questsModalOpen
  ]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3500);
  };

  const handleRestoreUI = () => {
    const win = window as unknown as { wizardChess?: { toggleUI?: (force?: boolean) => void } };
    if (win.wizardChess?.toggleUI) {
      win.wizardChess.toggleUI(false);
    } else {
      document.body.classList.remove('cinematic-ui-hidden');
      const btnHide = document.getElementById('btn-hide-ui');
      if (btnHide) btnHide.textContent = 'Hide UI [H]';
    }
  };

  const handleStartGame = () => {
    if (startGameBusyRef.current) return;
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }

    if (selectedMode === 'online') {
      return;
    }

    startGameBusyRef.current = true;
    setTimeout(() => {
      startGameBusyRef.current = false;
    }, 500);

    setHomeScreenOpen(false);
    setIsOnlineMatch(false);
    setActiveMatchBoardInfo(null);
    setActiveRoomCode('');
    setEndOverlayDismissed(false);
    setIsReplayingMistake(false);
    applyUserVisualsToEngine(currentUser);
    if (!soundService.isMuted() && soundService.isMusicEnabled()) {
      soundService.startMusic();
    }
    const win = window as unknown as {
      wizardChess?: { startGame?: (mode: string, side: string) => void };
    };
    if (win.wizardChess?.startGame) {
      win.wizardChess.startGame(selectedMode, selectedColor);
    }
  };

  const handleReturnHome = () => {
    setHomeScreenOpen(true);
    setIsOnlineMatch(false);
    setActiveMatchBoardInfo(null);
    setActiveRoomCode('');
    setEndOverlayDismissed(false);
    setIsReplayingMistake(false);
    applyUserVisualsToEngine(currentUser);
    const win = window as unknown as {
      wizardChess?: { openHomeScreen?: () => void };
    };
    if (win.wizardChess?.openHomeScreen) {
      win.wizardChess.openHomeScreen();
    }
  };

  // Persistent Global Auth Submit Handler
  const resolveAuthErrorText = (errorCode?: string, fallback?: string): string => {
    switch (errorCode) {
      case 'USERNAME_TOO_SHORT':
        return t.authErrUsernameShort;
      case 'PASSWORD_REQUIRED':
      case 'CREDENTIALS_REQUIRED':
        return t.authErrPasswordReq;
      case 'USERNAME_TAKEN':
        return t.authErrUsernameTaken;
      case 'ACCOUNT_NOT_FOUND':
        return t.authErrNotFound;
      case 'WRONG_PASSWORD':
        return t.authErrWrongPassword;
      default:
        return fallback || t.authErrNotFound;
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      if (authMode === 'register') {
        const res = await onlineService.registerAsync(authUsername, authPassword);
        if (!res.ok) {
          setAuthError(resolveAuthErrorText(res.errorCode, res.error));
          return;
        }
        setCurrentUser(res.user || null);
        setAuthModalOpen(false);
        applyUserVisualsToEngine(res.user);
        showToast(
          `${t.authWelcomeNew}, ${res.user?.username}! (${res.user?.playerId} · 150 💎)`
        );
      } else {
        const res = await onlineService.loginAsync(authUsername, authPassword);
        if (!res.ok) {
          if (res.banned) {
            const reasonSuffix = res.bannedReason ? ` (${res.bannedReason})` : '';
            setAuthError(`${t.accountBannedMsg}${reasonSuffix}`);
          } else {
            setAuthError(resolveAuthErrorText(res.errorCode, res.error));
          }
          return;
        }
        setCurrentUser(res.user || null);
        setAuthModalOpen(false);
        applyUserVisualsToEngine(res.user);
        showToast(`${t.authWelcomeBack}: ${res.user?.username} (${res.user?.playerId})`);
      }
      setAuthUsername('');
      setAuthPassword('');
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Copy Player ID Helper
  const handleCopyId = (id: string) => {
    navigator.clipboard?.writeText(id);
    setCopyFeedback('Copied!');
    setTimeout(() => setCopyFeedback(null), 2000);
  };

  // Rewarded Ad Handler (+50 Diamonds when configured — Zero Fake Ads)
  const handleWatchRewardedAd = async () => {
    if (!currentUser || isWatchingAd) return;
    const rewardShards = liveConfig.rewardedAdShards ?? 50;
    if (!adsService.isConfigured()) {
      showToast(t.adComingSoonMsg);
      return;
    }
    setIsWatchingAd(true);
    showToast('✦ Opening Rewarded Ad (+50 💎)...');
    try {
      const res = await adsService.requestRewardedAd();
      if (res.rewarded) {
        const rewardRes = await onlineService.awardRewardedAdAsync();
        const credited = rewardRes.amount ?? rewardShards;
        setCurrentUser(rewardRes.user || onlineService.getCurrentUser());
        soundService.playReward();
        showToast(`Success! +${credited} 💎 Arcane Shards added to your Vault!`);
      } else {
        showToast(res.message || 'Rewarded ad was not completed.');
      }
    } catch {
      showToast('Could not load rewarded ad. Please try again.');
    } finally {
      setIsWatchingAd(false);
    }
  };

  const openStore = (tab: StoreTab = 'boards') => {
    setStoreInitialTab(tab);
    setStoreModalOpen(true);
    soundService.playSelect();
  };

  // Send Instant Challenge to Target Player (strict online-only check + live entry requirement)
  const handleSendChallenge = async (targetPlayerId: string, challengerSide: 'w' | 'b' = 'w') => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    if (!isNetworkOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      showToast(t.onlineRequiresInternetMsg);
      return;
    }
    if (challengingPlayerId) return;
    if (!onlineService.isPlayerOnline(targetPlayerId)) {
      showToast(t.playerNotOnlineMsg);
      return;
    }
    const entryFee = liveConfig.onlineEntryFee ?? 50;
    if ((currentUser.arcaneShards ?? 0) < entryFee) {
      showToast(`Online 1v1 requires ${entryFee} 💎 entry stake! Play AI matches, Quests, or Ads to earn 💎.`);
      return;
    }
    setChallengingPlayerId(targetPlayerId);
    try {
      const res = await onlineService.sendChallengeAsync(targetPlayerId, challengerSide);
      if (!res.ok || !res.challenge) {
        showToast(res.offline ? t.playerNotOnlineMsg : res.error || t.playerNotOnlineMsg);
        void onlineService.fetchGlobalDirectory();
        return;
      }
      setActiveChallenge(res.challenge);
      showToast(t.challengeSentMsg);
    } finally {
      setChallengingPlayerId(null);
    }
  };

  // Accept Challenge (from live banner OR Challenge Inbox) with live online verification
  const handleAcceptChallenge = async (challenge: ChallengeRequest) => {
    if (!currentUser || acceptingChallengeId) return;
    if (!isNetworkOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      showToast(t.onlineRequiresInternetMsg);
      return;
    }
    const entryFee = liveConfig.onlineEntryFee ?? 50;
    if ((currentUser.arcaneShards ?? 0) < entryFee) {
      showToast(`Need ${entryFee} 💎 Arcane Shards to accept an Online duel!`);
      return;
    }
    setAcceptingChallengeId(challenge.challengeId);
    try {
      const res = await onlineService.acceptChallengeAsync(challenge);
      if (!res.ok || !res.challenge) {
        showToast(res.offline ? t.opponentOfflineMsg : res.error || 'Could not start duel.');
        void onlineService.refreshInboxAndDirectory();
        return;
      }
      setIncomingChallenge(null);
      setInboxModalOpen(false);
      setCurrentUser(onlineService.getCurrentUser());
      startDuelCountdown(res.challenge);
    } finally {
      setAcceptingChallengeId(null);
    }
  };

  const handleDeclineChallenge = (challenge: ChallengeRequest) => {
    onlineService.declineChallenge(challenge);
    setIncomingChallenge(null);
  };

  const handleCancelChallenge = (challenge: ChallengeRequest) => {
    onlineService.cancelChallenge(challenge);
    if (activeChallenge?.challengeId === challenge.challengeId) {
      setActiveChallenge(null);
    }
    showToast('Challenge cancelled.');
  };

  // Start Dramatic 3-2-1 Countdown & Online Room with Best 3D Board Priority
  const startDuelCountdown = (challenge: ChallengeRequest) => {
    if (countdownStartedForRef.current === challenge.challengeId) return;
    countdownStartedForRef.current = challenge.challengeId;

    const isChallenger = currentUser?.playerId === challenge.fromPlayerId;
    const assignedSide: 'w' | 'b' = isChallenger
      ? challenge.challengerColor
      : challenge.challengerColor === 'w'
      ? 'b'
      : 'w';
    const opponentId = isChallenger ? challenge.toPlayerId : challenge.fromPlayerId;
    const targetAcc = onlineService.getPlayerById(opponentId);
    const opponentName = isChallenger ? (targetAcc?.username || challenge.toUsername || 'Opponent') : challenge.fromUsername;

    const bestBoard = challenge.boardTheme
      ? (() => {
          const foundTheme = BOARD_THEMES.find((b) => b.id === challenge.boardTheme);
          return {
            boardTheme: challenge.boardTheme,
            ownerName: challenge.boardOwnerName || opponentName,
            boardName: foundTheme ? getLocalizedItemName(foundTheme, lang) : 'Obsidian Sanctum'
          };
        })()
      : onlineService.pickBestBoardForPlayers(currentUser, targetAcc, lang);

    setActiveRoomCode(challenge.roomCode);
    setActiveMatchBoardInfo({
      boardName: bestBoard.boardName,
      ownerName: bestBoard.ownerName
    });

    setCountdownInfo({
      opponentName,
      side: assignedSide,
      roomCode: challenge.roomCode
    });
    setSelectedColor(assignedSide);
    setHomeScreenOpen(false);
    setLastMatchAward(null);

    let count = 3;
    setCountdown(count);
    soundService.playCountdownTick(false);

    const timer = setInterval(() => {
      count -= 1;
      if (count >= 1) {
        setCountdown(count);
        soundService.playCountdownTick(false);
      } else if (count === 0) {
        setCountdown(0);
        soundService.playCountdownTick(true);
      } else {
        clearInterval(timer);
        setCountdown(null);
        setIsOnlineMatch(true);

        const win = window as unknown as {
          wizardChess?: {
            startOnlineMatch?: (
              code: string,
              color: string,
              isRematch?: boolean,
              overrideBoardTheme?: string
            ) => void;
          };
        };
        if (win.wizardChess?.startOnlineMatch) {
          win.wizardChess.startOnlineMatch(
            challenge.roomCode,
            assignedSide,
            false,
            bestBoard.boardTheme
          );
        }
      }
    }, 900);
  };

  useEffect(() => {
    if (homeScreenOpen || selectedMode === 'online' || leaderboardModalOpen || inboxModalOpen) {
      onlineService.queryPresence();
      void onlineService.refreshInboxAndDirectory();
    }
  }, [homeScreenOpen, selectedMode, leaderboardModalOpen, inboxModalOpen]);

  // Filtered Online Players List (100% Genuine Global Registered Accounts)
  const searchedPlayers = useMemo(() => {
    return onlineService.searchPlayers(onlineSearchQuery);
  }, [onlineSearchQuery, currentUser, onlinePresenceTick]);

  // Global Leaderboard Accounts (Strictly Top 1,000 Champions globally)
  const allLeaderboardAccounts = useMemo(() => {
    return onlineService.getTopChampions(1000);
  }, [leaderboardModalOpen, currentUser, onlinePresenceTick]);

  // Prestige Title (custom equipped or shard-tier fallback, localized live)
  const activeTitle = onlineService.getDisplayTitle(currentUser, lang);
  const activeFrameClass = `frame-${currentUser?.equippedFrame || 'standard'}`;
  const activeBannerClass = `banner-${currentUser?.equippedBanner || 'cathedral_gold'}`;
  const activeReactionEmojis = onlineService.getActiveReactionEmojis(currentUser);

  const handleCosmeticAction = async (category: CosmeticCategory, itemId: string) => {
    if (cosmeticActionBusyRef.current) return;
    cosmeticActionBusyRef.current = true;
    try {
      const res = await onlineService.unlockAndEquipCosmeticAsync(category, itemId);
      if (!res.ok) {
        showToast(
          res.insufficientFunds
            ? t.insufficientGemsError
            : res.error || 'Could not unlock cosmetic.'
        );
        return;
      }
      if (res.user) {
        setCurrentUser({ ...res.user });
        applyUserVisualsToEngine(res.user, {
          playBoardSound: category === 'boardTheme'
        });
      }
      if (category !== 'boardTheme') {
        soundService.playSelect();
      }
      showToast(t.purchaseSuccessMsg);
    } finally {
      cosmeticActionBusyRef.current = false;
    }
  };

  const handleClaimQuest = async (questId: string) => {
    if (claimingQuestId) return;
    setClaimingQuestId(questId);
    const res = await onlineService.claimDailyQuestAsync(questId);
    setClaimingQuestId(null);
    if (!res.ok) {
      showToast(res.error || 'Could not claim quest.');
      return;
    }
    if (res.user) setCurrentUser({ ...res.user });
    soundService.playReward();
    showToast(`🎁 +${res.rewardShards || 0} 💎 Quest Reward Claimed!`);
  };

  const handleRenameAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (renameSubmitting) return;
    const renameCost = onlineService.getEffectivePrice('service', 'rename_ticket', 500);
    if (currentUser && (currentUser.arcaneShards ?? 0) < renameCost) {
      showToast(t.insufficientGemsError);
      return;
    }
    setRenameSubmitting(true);
    const res = await onlineService.renameWithTicketAsync(renameInput);
    setRenameSubmitting(false);
    if (!res.ok || !res.user) {
      showToast(
        res.insufficientFunds
          ? t.insufficientGemsError
          : res.error || 'Could not rename account.'
      );
      return;
    }
    setCurrentUser(res.user);
    setRenameInput('');
    soundService.playSelect();
    showToast(`✦ Username updated to ${res.user.username}!`);
  };

  const readyQuestCount = useMemo(() => {
    if (!currentUser?.dailyQuests) return 0;
    const dq = currentUser.dailyQuests;
    return DAILY_QUEST_DEFS.filter((q) => {
      const val =
        q.field === 'totalWins'
          ? Math.max(dq.totalWins || 0, (dq.aiWins || 0) + (dq.onlineWins || 0))
          : dq[q.field] || 0;
      return !dq.claimedIds.includes(q.id) && val >= q.target;
    }).length;
  }, [currentUser]);

  return (
    <>
      <div id="loading-overlay">
        <div className="loader-title" dir="ltr">{t.appTitle}</div>
        <div className="loader-bar-wrap">
          <div className="loader-bar" id="loader-bar"></div>
        </div>
        <div id="loader-text">Summoning Sanctum Architecture &amp; Sculpted Pieces...</div>
      </div>

      <div id="canvas-container"></div>

      <button
        type="button"
        className="hud-btn mobile-only-restore-ui"
        id="btn-mobile-show-ui"
        onClick={handleRestoreUI}
        title="Show HUD Controls"
      >
        Show UI
      </button>

      {/* Floating Reaction Emojis during Online Matches */}
      <div className="floating-reaction-container" aria-hidden="true">
        {floatingEmojis.map((item) => (
          <div key={item.id} className="floating-reaction-bubble">
            <span className="floating-reaction-name">{item.from}:</span>
            <span className="floating-reaction-emoji">{item.emoji}</span>
          </div>
        ))}
      </div>

      {/* In-Game Quick Reaction Emojis Bar (Visible during Online matches) */}
      {isOnlineMatch && (
        <div className="reaction-emojis-bar" role="toolbar" aria-label="Reaction Emojis">
          {activeReactionEmojis.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="reaction-emoji-btn"
              onClick={() => onlineService.sendEmojiReaction(emoji, activeRoomCode)}
              title={`Send ${emoji} reaction`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Auto-Update Available Banner (when a new build arrives mid-match) */}
      {appUpdateInfo && appUpdateInfo.updateAvailable && (
        <div
          id="app-update-banner"
          className="app-update-banner"
          role="status"
          aria-live="polite"
          dir={t.dir}
        >
          <span>🚀 {t.appUpdateTitle}</span>
          <button
            type="button"
            className="app-update-btn"
            onClick={() => onlineService.applyAppUpdate()}
          >
            {t.appUpdateBtn}
          </button>
        </div>
      )}

      {/* Live Admin Broadcast Banner */}
      {adminBroadcastAlert &&
        adminBroadcastAlert.message &&
        adminBroadcastAlert.id !== dismissedAlertId && (
          <div
            id="admin-broadcast-banner"
            className="admin-announcement-banner"
            role="status"
            aria-live="polite"
            dir={t.dir}
          >
            <span className="admin-announcement-badge">📣 {t.adminAnnouncementBadge}</span>
            <span style={{ flex: 1, minWidth: 0 }}>{adminBroadcastAlert.message}</span>
            <button
              type="button"
              className="admin-announcement-close"
              aria-label={t.dismiss}
              onClick={() => setDismissedAlertId(adminBroadcastAlert.id)}
            >
              ✕
            </button>
          </div>
        )}

      {/* Transient Connection Lost / Restored Banner (~3.8s auto-dismiss) */}
      {connectionBanner && (
        <div
          id="connection-status-banner"
          className={connectionBanner.online ? 'connection-online-pill' : 'connection-offline-pill'}
          role="status"
          aria-live="polite"
          dir={t.dir}
        >
          {connectionBanner.text}
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="challenge-alert-modal toast-notification" style={{ top: 72 }}>
          <div style={{ fontSize: '0.86rem', color: '#f5d76e', fontWeight: 600 }}>
            {toastMessage}
          </div>
        </div>
      )}

      {/* Incoming Challenge Alert Banner / Modal */}
      {incomingChallenge && (
        <div
          className="challenge-alert-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Incoming Challenge"
        >
          <div className="sanctum-modal-ornament">✦ &nbsp; INCOMING DUEL CHALLENGE &nbsp; ✦</div>
          <div style={{ fontSize: '1.8rem', margin: '4px 0' }}>⚔️</div>
          <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fff', margin: '4px 0' }}>
            {incomingChallenge.fromUsername}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: '8px' }}>
            Entry: {liveConfig.onlineEntryFee} 💎 · Winner Pot: +{liveConfig.onlineWinPot} 💎 &nbsp;•&nbsp; Live 1v1 Online Duel
          </div>
          <div className="challenge-alert-actions">
            <button
              type="button"
              className="challenge-accept-btn"
              disabled={acceptingChallengeId !== null}
              onClick={() => void handleAcceptChallenge(incomingChallenge)}
            >
              {acceptingChallengeId === incomingChallenge.challengeId ? '✦ ...' : 'Accept Challenge ⚔️'}
            </button>
            <button
              type="button"
              className="challenge-decline-btn"
              onClick={() => handleDeclineChallenge(incomingChallenge)}
            >
              Decline ✕
            </button>
          </div>
        </div>
      )}

      {/* Dramatic 3-2-1 Match Countdown Overlay */}
      {countdown !== null && (
        <div className="countdown-overlay" role="alert" aria-live="assertive">
          <div className="countdown-sub">⚔️ SANCTUM 1v1 DUEL ⚔️</div>
          <div className="countdown-matchup">
            Playing as {countdownInfo?.side === 'w' ? '♔ White' : '♚ Black'}
            {countdownInfo?.opponentName && ` vs ${countdownInfo.opponentName}`}
          </div>
          <div className="countdown-number">
            {countdown === 0 ? 'FIGHT!' : countdown}
          </div>
        </div>
      )}

      {/* Mandatory Registration & Login Modal */}
      {authModalOpen && (
        <div
          className="sanctum-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.authTitle}
          dir={t.dir}
        >
          <div className="sanctum-modal-card">
            <div className="sanctum-modal-header">
              <div className="sanctum-modal-ornament">{t.authOrnament}</div>
              <div className="sanctum-modal-emblem">♔ &nbsp; ⚔ &nbsp; ♚</div>
              <h2 className="sanctum-modal-title">{t.authTitle}</h2>
              <p className="sanctum-modal-sub">
                {authMode === 'register' ? t.authRegisterSub : t.authSignInSub}
              </p>
            </div>

            <div className="auth-tabs">
              <button
                type="button"
                className={`auth-tab ${authMode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
              >
                {t.authRegisterTab}
              </button>
              <button
                type="button"
                className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
              >
                {t.authSignInTab}
              </button>
            </div>

            {authError && <div className="auth-error-banner">{authError}</div>}

            {!onlineService.isCrossDeviceBackendConnected() && (
              <div
                style={{
                  fontSize: '0.76rem',
                  color: '#cbd5e1',
                  background: 'rgba(148, 163, 184, 0.1)',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  borderRadius: 8,
                  padding: '8px 10px',
                  marginBottom: 12,
                  lineHeight: 1.45
                }}
              >
                ℹ️ {t.staticLocalOnlyHint}
              </div>
            )}

            <form onSubmit={handleAuthSubmit}>
              <div className="auth-input-group">
                <label className="auth-label" htmlFor="input-auth-username">
                  {t.authUsernameLabel}
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="input-auth-username"
                    type="text"
                    className="auth-input"
                    placeholder="e.g. Grandmaster_Galahad"
                    autoComplete="username"
                    value={authUsername}
                    onChange={(e) => setAuthUsername(e.target.value)}
                    required
                    minLength={3}
                    maxLength={24}
                    autoFocus
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label className="auth-label" htmlFor="input-auth-password">
                  {t.authPasswordLabel}
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="input-auth-password"
                    type={authShowPassword ? 'text' : 'password'}
                    className="auth-input"
                    placeholder="••••••••"
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    required
                    minLength={1}
                    maxLength={128}
                  />
                  <button
                    type="button"
                    className="auth-toggle-pwd"
                    onClick={() => setAuthShowPassword((prev) => !prev)}
                    title={authShowPassword ? 'Hide password' : 'Show password'}
                  >
                    {authShowPassword ? '👁️' : '👁️‍🗨️'}
                  </button>
                </div>
              </div>

              <button type="submit" className="auth-submit-btn" disabled={authSubmitting}>
                {authSubmitting
                  ? '✦ ...'
                  : authMode === 'register'
                  ? t.authRegisterBtn
                  : t.authSignInBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* AAA Unified Tabbed Royal Store Modal */}
      {storeModalOpen && currentUser && (
        <StoreModal
          open={storeModalOpen}
          initialTab={storeInitialTab}
          currentUser={currentUser}
          t={t}
          lang={lang}
          onClose={() => setStoreModalOpen(false)}
          onCosmeticAction={handleCosmeticAction}
          onUserRefreshed={(u) => {
            setCurrentUser(u);
            applyUserVisualsToEngine(u);
          }}
          onNotice={(msg) => showToast(msg)}
        />
      )}

      {/* Challenge Inbox Modal (Envelope) */}
      {inboxModalOpen && currentUser && (
        <div
          className="sanctum-modal-backdrop"
          id="challenge-inbox-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t.inboxTitle}
          dir={t.dir}
        >
          <div className="sanctum-modal-card" style={{ maxWidth: 520 }}>
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setInboxModalOpen(false)}
              aria-label={t.close}
            >
              ✕
            </button>

            <div className="sanctum-modal-header">
              <div className="sanctum-modal-ornament">✉️ &nbsp; {t.inboxTitle} &nbsp; ✉️</div>
              <h2 className="sanctum-modal-title">{t.inboxTitle}</h2>
              <p className="sanctum-modal-sub">{t.inboxSub}</p>
            </div>

            <div className="auth-tabs" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`auth-tab ${inboxTab === 'incoming' ? 'active' : ''}`}
                onClick={() => setInboxTab('incoming')}
              >
                {t.inboxIncomingTab} ({inboxData.incoming.length})
              </button>
              <button
                type="button"
                className={`auth-tab ${inboxTab === 'outgoing' ? 'active' : ''}`}
                onClick={() => setInboxTab('outgoing')}
              >
                {t.inboxOutgoingTab} ({inboxData.outgoing.length})
              </button>
            </div>

            <div className="inbox-list">
              {(inboxTab === 'incoming' ? inboxData.incoming : inboxData.outgoing).length === 0 ? (
                <div className="inbox-empty">{t.inboxEmpty}</div>
              ) : (
                (inboxTab === 'incoming' ? inboxData.incoming : inboxData.outgoing).map((chal) => {
                  const otherId =
                    inboxTab === 'incoming' ? chal.fromPlayerId : chal.toPlayerId;
                  const otherName =
                    inboxTab === 'incoming'
                      ? chal.fromUsername
                      : chal.toUsername || onlineService.getPlayerById(otherId)?.username || otherId;
                  const isOtherOnline =
                    inboxTab === 'incoming' && typeof chal.challengerOnline === 'boolean'
                      ? chal.challengerOnline
                      : onlineService.isPlayerOnline(otherId);

                  return (
                    <div key={chal.challengeId} className="inbox-item-card">
                      <div className="inbox-item-main">
                        <div className="inbox-item-name-row">
                          <span
                            className={isOtherOnline ? 'online-pulse-dot' : 'online-offline-dot'}
                            title={isOtherOnline ? t.onlineStatusTag : t.offlineStatusTag}
                          />
                          <strong>{otherName}</strong>
                          <span className="inbox-status-pill">
                            {isOtherOnline ? t.onlineStatusTag : t.offlineStatusTag}
                          </span>
                        </div>
                        <div className="inbox-item-meta tabular-nums">
                          {otherId} · ⚔️ {liveConfig.onlineEntryFee} 💎 → +{liveConfig.onlineWinPot} 💎
                        </div>
                      </div>

                      {inboxTab === 'incoming' ? (
                        <div className="inbox-item-actions">
                          <button
                            type="button"
                            className="challenge-accept-btn"
                            style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                            disabled={acceptingChallengeId !== null}
                            onClick={() => void handleAcceptChallenge(chal)}
                          >
                            {acceptingChallengeId === chal.challengeId ? '✦ ...' : t.acceptBtn}
                          </button>
                          <button
                            type="button"
                            className="challenge-decline-btn"
                            style={{ padding: '7px 10px', fontSize: '0.74rem' }}
                            onClick={() => handleDeclineChallenge(chal)}
                          >
                            {t.declineBtn}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="hud-btn"
                          style={{ borderColor: 'rgba(230, 57, 70, 0.5)', color: '#ff9b9b', fontSize: '0.74rem' }}
                          onClick={() => handleCancelChallenge(chal)}
                        >
                          {t.cancelBtn}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Daily Quests Modal */}
      {questsModalOpen && currentUser && (
        <div
          className="sanctum-modal-backdrop"
          id="daily-quests-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t.questsTitle}
          dir={t.dir}
        >
          <div className="sanctum-modal-card" style={{ maxWidth: 500 }}>
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setQuestsModalOpen(false)}
              aria-label={t.close}
            >
              ✕
            </button>
            <div className="sanctum-modal-header">
              <div className="sanctum-modal-ornament">📜 &nbsp; {t.questsTitle} &nbsp; 📜</div>
              <h2 className="sanctum-modal-title">{t.questsTitle}</h2>
              <p className="sanctum-modal-sub">{t.questsSub}</p>
            </div>

            <div className="quests-list">
              {DAILY_QUEST_DEFS.map((q) => {
                const dq = currentUser.dailyQuests;
                const rawVal = !dq
                  ? 0
                  : q.field === 'totalWins'
                  ? Math.max(dq.totalWins || 0, (dq.aiWins || 0) + (dq.onlineWins || 0))
                  : dq[q.field] || 0;
                const progress = Math.min(q.target, rawVal);
                const claimed = Boolean(dq?.claimedIds?.includes(q.id));
                const ready = !claimed && progress >= q.target;
                const qTitle = lang === 'ar' ? q.titleAr : lang === 'fr' ? q.titleFr : q.titleEn;

                return (
                  <div key={q.id} className={`quest-row-card ${claimed ? 'claimed' : ''}`}>
                    <div className="quest-row-info">
                      <div className="quest-row-title">{qTitle}</div>
                      <div className="quest-progress-bar">
                        <div
                          className="quest-progress-fill"
                          style={{ width: `${Math.round((progress / q.target) * 100)}%` }}
                        />
                      </div>
                      <div className="quest-row-meta tabular-nums">
                        {progress}/{q.target} · +{q.reward} 💎
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`cosmetic-action-btn ${claimed ? 'equipped' : ''}`}
                      disabled={!ready || claimingQuestId === q.id}
                      onClick={() => void handleClaimQuest(q.id)}
                    >
                      {claimed
                        ? t.claimedLabel
                        : claimingQuestId === q.id
                        ? '✦ ...'
                        : `${t.claimReward} (+${q.reward} 💎)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* One-Time Royal Gift Reception Modal (Shown on Home Screen before mode selection) */}
      {!authModalOpen && homeScreenOpen && currentUser && pendingGifts.length > 0 && countdown === null && (
        <GiftModal
          open={true}
          batches={pendingGifts}
          currentUser={currentUser}
          t={t}
          lang={lang}
          onClaimed={async (batchIds, liked, replyMessage) => {
            await onlineService.acknowledgeGifts(batchIds, liked, replyMessage);
            setPendingGifts([]);
            soundService.playReward();
            showToast('🎁 Gifts added to your vault!');
          }}
        />
      )}

      {/* Player Profile Modal (Overview + Match History + Boosts/Rename) */}
      {profileModalOpen && currentUser && (
        <div
          className="sanctum-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.profile}
          dir={t.dir}
        >
          <div className={`sanctum-modal-card profile-card-themed ${activeFrameClass} ${activeBannerClass} card-${currentUser.activeShowcaseCard || 'sanctum_slate'}`}>
            {currentUser.equippedBanner === 'mythic_eclipse' && (
              <div className="mythic-eclipse-embers" aria-hidden="true"></div>
            )}
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setProfileModalOpen(false)}
              aria-label={t.close}
            >
              ✕
            </button>

            <div className="sanctum-modal-header">
              <div className="sanctum-modal-ornament">✦ &nbsp; {t.playerArchives} &nbsp; ✦</div>
              <div className={`profile-emblem-ring ${activeFrameClass}`}>👑</div>
              <h2 className="sanctum-modal-title">
                {(currentUser.isTopOne || onlineService.isPlayerTopOne(currentUser.playerId)) && (
                  <span className="top-one-emblem" title={t.topOneLabel}>👑 #1</span>
                )}
                {currentUser.username}
                {currentUser.adminRoyalBadge === 'royal_cup' && (
                  <span className="admin-royal-crest" title={t.adminRoyalCupLabel}>🏆</span>
                )}
                {currentUser.adminRoyalBadge === 'imperial_seal' && (
                  <span className="admin-royal-crest" title={t.adminImperialSealLabel}>🎖️</span>
                )}
                {onlineService.hasSpecialBoard(currentUser) && (
                  <span className="special-board-crest" title={t.specialBoardOwnerBadge}>
                    ❖
                  </span>
                )}
              </h2>
              <div className={`profile-equipped-title title-${currentUser.equippedTitle || 'auto'}`}>
                {activeTitle}
              </div>
              <div className="profile-xp-bar-wrap tabular-nums">
                <div className="profile-xp-meta">
                  <span>{t.levelLabel} {currentUser.level || 1}</span>
                  <span>
                    {currentUser.xp || 0} / {xpForLevel(currentUser.level || 1)} {t.xpLabel} ·{' '}
                    {t.rankLabel}: {currentUser.rankPoints || 0}
                  </span>
                </div>
                <div className="profile-xp-track">
                  <div
                    className="profile-xp-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(((currentUser.xp || 0) / xpForLevel(currentUser.level || 1)) * 100)
                      )}%`
                    }}
                  />
                </div>
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 6,
                  fontSize: '0.78rem',
                  color: '#2ecc71',
                  fontWeight: 600
                }}
              >
                <span className="online-pulse-dot"></span>
                <span>{t.activeOnline}</span>
              </div>
            </div>

            <div className="auth-tabs" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`auth-tab ${profileTab === 'overview' ? 'active' : ''}`}
                onClick={() => setProfileTab('overview')}
              >
                {t.profileTabOverview}
              </button>
              <button
                type="button"
                className={`auth-tab ${profileTab === 'history' ? 'active' : ''}`}
                onClick={() => setProfileTab('history')}
              >
                {t.profileTabHistory}
              </button>
              <button
                type="button"
                className={`auth-tab ${profileTab === 'boosts' ? 'active' : ''}`}
                onClick={() => setProfileTab('boosts')}
              >
                {t.profileTabBoosts}
              </button>
              <button
                type="button"
                id="btn-profile-customize"
                className="auth-tab"
                onClick={() => {
                  setProfileModalOpen(false);
                  openStore('boards');
                }}
              >
                {t.profileTabStoreLink}
              </button>
            </div>

            {profileTab === 'overview' && (
              <>
                <div className="profile-treasury-box">
                  <div className="treasury-header">
                    <div className="treasury-info">
                      <div className="treasury-label">{t.sanctumTreasury}</div>
                      <div className="treasury-shards">
                        <span className="shards-gem-icon">💎</span>
                        <span className="shards-count tabular-nums">
                          {(currentUser.arcaneShards ?? 150).toLocaleString()}
                        </span>
                        <span className="shards-currency-name">{t.arcaneShardsName}</span>
                      </div>
                      <div className="treasury-rank">{activeTitle}</div>
                    </div>
                    <button
                      type="button"
                      className="rewarded-ad-btn"
                      onClick={handleWatchRewardedAd}
                      disabled={isWatchingAd}
                    >
                      {isWatchingAd
                        ? '✦ ...'
                        : adsConfigured
                        ? t.watchAdReward
                        : t.adNotConfigured}
                    </button>
                  </div>
                </div>

                <div className="profile-id-box">
                  <div>
                    <div className="profile-id-label">{t.playerIdentity}</div>
                    <div className="profile-id-val">{currentUser.playerId}</div>
                  </div>
                  <button
                    type="button"
                    className="profile-copy-btn"
                    onClick={() => handleCopyId(currentUser.playerId)}
                  >
                    {copyFeedback || t.copyId}
                  </button>
                </div>

                <div className="auth-input-group">
                  <label className="auth-label">{t.accountPassword}</label>
                  <div className="auth-input-wrap">
                    <input
                      type={profileShowPassword ? 'text' : 'password'}
                      className="auth-input"
                      value={currentUser.password}
                      readOnly
                    />
                    <button
                      type="button"
                      className="auth-toggle-pwd"
                      onClick={() => setProfileShowPassword((prev) => !prev)}
                    >
                      {profileShowPassword ? '👁️' : '👁️‍🗨️'}
                    </button>
                  </div>
                </div>

                <div className="profile-stats-grid tabular-nums">
                  <div className="profile-stat-cell">
                    <div className="profile-stat-num">{currentUser.wins}</div>
                    <div className="profile-stat-lbl">{t.wins}</div>
                  </div>
                  <div className="profile-stat-cell">
                    <div className="profile-stat-num">{currentUser.losses}</div>
                    <div className="profile-stat-lbl">{t.losses}</div>
                  </div>
                  <div className="profile-stat-cell">
                    <div className="profile-stat-num">{currentUser.draws}</div>
                    <div className="profile-stat-lbl">{t.draws}</div>
                  </div>
                  <div className="profile-stat-cell">
                    <div className="profile-stat-num">
                      {currentUser.gamesPlayed > 0
                        ? `${Math.round((currentUser.wins / currentUser.gamesPlayed) * 100)}%`
                        : '0%'}
                    </div>
                    <div className="profile-stat-lbl">{t.winRate}</div>
                  </div>
                </div>
              </>
            )}

            {profileTab === 'history' && (
              <div className="profile-history-wrap">
                <div className="cosmetic-section-title" style={{ marginBottom: 8 }}>
                  {t.matchHistoryTitle}
                </div>
                {(!currentUser.matchHistory || currentUser.matchHistory.length === 0) ? (
                  <div className="inbox-empty">{t.noMatchesYet}</div>
                ) : (
                  <div className="match-history-list">
                    {currentUser.matchHistory.map((m) => (
                      <div key={m.id} className={`match-history-row res-${m.result}`}>
                        <div>
                          <div className="match-history-opp">
                            {m.result === 'win' ? '🏆' : m.result === 'draw' ? '🤝' : '⚔️'}{' '}
                            <strong>{m.opponentName}</strong>
                            <span className="match-mode-tag">
                              {m.mode === 'online' ? 'Online 1v1' : m.mode === 'ai' ? 'vs AI' : 'Pass & Play'}
                            </span>
                          </div>
                          <div className="match-history-time">
                            {new Date(m.timestamp).toLocaleString()}
                          </div>
                        </div>
                        <div className="match-history-deltas tabular-nums">
                          <span>{m.shardsDelta >= 0 ? `+${m.shardsDelta}` : m.shardsDelta} 💎</span>
                          <span>+{m.xpDelta} XP</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileTab === 'boosts' && (() => {
              const shieldCost = onlineService.getEffectivePrice('consumable', 'rank_shield', 300);
              const boosterCost = onlineService.getEffectivePrice('consumable', 'double_booster', 450);
              const renameCost = onlineService.getEffectivePrice('service', 'rename_ticket', 500);
              const balance = currentUser.arcaneShards ?? 0;

              return (
                <div className="profile-boosts-wrap">
                  <div className="store-consumable-card" style={{ marginBottom: 10 }}>
                    <div>
                      <div className="store-item-name">
                        🛡️ {t.rankShieldsTitle} ({currentUser.rankShields || 0})
                      </div>
                      <div className="store-item-sub">{t.rankShieldsDesc}</div>
                    </div>
                    <button
                      type="button"
                      className={`cosmetic-action-btn ${balance < shieldCost ? 'insufficient-funds-btn' : ''}`}
                      disabled={profileBoostBusy !== null}
                      onClick={async () => {
                        if (profileBoostBusy) return;
                        if (balance < shieldCost) {
                          showToast(t.insufficientGemsError);
                          return;
                        }
                        setProfileBoostBusy('rank_shield');
                        try {
                          const r = await onlineService.buyConsumableAsync('rank_shield');
                          if (r.ok && r.user) {
                            setCurrentUser(r.user);
                            soundService.playSelect();
                            showToast('🛡️ Rank Shield purchased!');
                          } else {
                            showToast(
                              r.insufficientFunds
                                ? t.insufficientGemsError
                                : r.error || 'Purchase failed.'
                            );
                          }
                        } finally {
                          setProfileBoostBusy(null);
                        }
                      }}
                    >
                      {profileBoostBusy === 'rank_shield' ? '✦ ...' : `${shieldCost.toLocaleString()} 💎`}
                    </button>
                  </div>

                  <div className="store-consumable-card" style={{ marginBottom: 12 }}>
                    <div>
                      <div className="store-item-name">
                        ⚡ {t.boosterTitle}
                        {(currentUser.doubleRewardUntil || 0) > Date.now() && (
                          <span className="booster-active-tag"> ({t.boosterActiveLabel})</span>
                        )}
                      </div>
                      <div className="store-item-sub">{t.boosterDesc}</div>
                    </div>
                    <button
                      type="button"
                      className={`cosmetic-action-btn ${balance < boosterCost ? 'insufficient-funds-btn' : ''}`}
                      disabled={profileBoostBusy !== null}
                      onClick={async () => {
                        if (profileBoostBusy) return;
                        if (balance < boosterCost) {
                          showToast(t.insufficientGemsError);
                          return;
                        }
                        setProfileBoostBusy('double_booster');
                        try {
                          const r = await onlineService.buyConsumableAsync('double_booster');
                          if (r.ok && r.user) {
                            setCurrentUser(r.user);
                            soundService.playSelect();
                            showToast('⚡ 2-Hour 2x Booster Activated!');
                          } else {
                            showToast(
                              r.insufficientFunds
                                ? t.insufficientGemsError
                                : r.error || 'Purchase failed.'
                            );
                          }
                        } finally {
                          setProfileBoostBusy(null);
                        }
                      }}
                    >
                      {profileBoostBusy === 'double_booster' ? '✦ ...' : `${boosterCost.toLocaleString()} 💎`}
                    </button>
                  </div>

                  <form onSubmit={handleRenameAccount} className="rename-ticket-form">
                    <div className="cosmetic-section-title" style={{ marginBottom: 6 }}>
                      ✍️ {t.renameTitle} ({renameCost.toLocaleString()} 💎)
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        className="auth-input"
                        style={{ flex: 1, minWidth: 160, paddingRight: 12 }}
                        placeholder={t.renamePlaceholder}
                        value={renameInput}
                        onChange={(e) => setRenameInput(e.target.value)}
                        minLength={3}
                        maxLength={24}
                      />
                      <button
                        type="submit"
                        className={`cosmetic-action-btn ${balance < renameCost ? 'insufficient-funds-btn' : ''}`}
                        disabled={renameSubmitting}
                      >
                        {renameSubmitting ? '✦ ...' : `${t.renameBtn.replace(/\(\d+[^)]*\)/, '').trim()} (${renameCost.toLocaleString()} 💎)`}
                      </button>
                    </div>
                  </form>
                </div>
              );
            })()}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
              <button
                type="button"
                className="hud-btn"
                style={{ flex: 1, minWidth: 120 }}
                onClick={() => {
                  setProfileModalOpen(false);
                  setLeaderboardModalOpen(true);
                }}
              >
                {t.leaderboard} 🏆
              </button>
              <button
                type="button"
                className="hud-btn"
                style={{ flex: 1, minWidth: 120, borderColor: 'rgba(230, 57, 70, 0.5)', color: '#ff9b9b' }}
                onClick={() => {
                  setProfileModalOpen(false);
                  onlineService.logout();
                }}
              >
                {t.switchAccount}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AAA Settings Modal (Graduated Volume Sliders, Unique Player ID, Language, External Ad Link, Rules) */}
      {settingsModalOpen && (
        <div
          className="sanctum-modal-backdrop"
          id="settings-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t.settingsTitle}
          dir={t.dir}
        >
          <div className="sanctum-modal-card" style={{ maxWidth: 500 }}>
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setSettingsModalOpen(false)}
              aria-label={t.close}
            >
              ✕
            </button>

            <div className="sanctum-modal-header">
              <div className="sanctum-modal-ornament">✦ &nbsp; {t.settingsTitle} &nbsp; ✦</div>
              <h2 className="sanctum-modal-title">{t.settingsTitle}</h2>
              <p className="sanctum-modal-sub">{t.settingsSub}</p>
            </div>

            {currentUser && (
              <div className="profile-id-box">
                <div>
                  <div className="profile-id-label">{t.playerIdentity}</div>
                  <div className="profile-id-val">{currentUser.playerId}</div>
                </div>
                <button
                  type="button"
                  className="profile-copy-btn"
                  onClick={() => handleCopyId(currentUser.playerId)}
                >
                  {copyFeedback || t.copyId}
                </button>
              </div>
            )}

            <div className="settings-section">
              <div className="cosmetic-section-title">{t.audioSlidersTitle}</div>

              {/* Graduated Music Volume Slider */}
              <div className="volume-slider-card">
                <div className="volume-slider-head">
                  <label htmlFor="slider-music-volume">🎵 {t.musicVolumeLabel}</label>
                  <span className="volume-slider-val tabular-nums">
                    {isSoundMuted || !isMusicEnabled || musicVolume === 0
                      ? t.volSilent
                      : `${musicVolume}%`}
                  </span>
                </div>
                <input
                  id="slider-music-volume"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={isSoundMuted || !isMusicEnabled ? 0 : musicVolume}
                  onChange={(e) => soundService.setMusicVolume(Number(e.target.value))}
                  className="sanctum-range-slider"
                />
                <div className="volume-steps-row">
                  <button type="button" onClick={() => soundService.setMusicVolume(0)}>{t.volSilent}</button>
                  <button type="button" onClick={() => soundService.setMusicVolume(25)}>{t.volLow}</button>
                  <button type="button" onClick={() => soundService.setMusicVolume(60)}>{t.volMed}</button>
                  <button type="button" onClick={() => soundService.setMusicVolume(100)}>{t.volHigh}</button>
                </div>
              </div>

              {/* Graduated SFX Volume Slider */}
              <div className="volume-slider-card">
                <div className="volume-slider-head">
                  <label htmlFor="slider-sfx-volume">⚔️ {t.sfxVolumeLabel}</label>
                  <span className="volume-slider-val tabular-nums">
                    {isSoundMuted || sfxVolume === 0 ? t.volSilent : `${sfxVolume}%`}
                  </span>
                </div>
                <input
                  id="slider-sfx-volume"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={isSoundMuted ? 0 : sfxVolume}
                  onChange={(e) => soundService.setSfxVolume(Number(e.target.value))}
                  className="sanctum-range-slider"
                />
                <div className="volume-steps-row">
                  <button type="button" onClick={() => soundService.setSfxVolume(0)}>{t.volSilent}</button>
                  <button type="button" onClick={() => soundService.setSfxVolume(30)}>{t.volLow}</button>
                  <button type="button" onClick={() => soundService.setSfxVolume(65)}>{t.volMed}</button>
                  <button type="button" onClick={() => soundService.setSfxVolume(100)}>{t.volHigh}</button>
                </div>
              </div>

              <div className="settings-toggle-row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className={`hud-btn ${!isSoundMuted ? 'active' : ''}`}
                  id="btn-sound-toggle"
                  aria-pressed={!isSoundMuted}
                  onClick={() => soundService.toggleMute()}
                >
                  {isSoundMuted ? `🔇 ${t.soundOff}` : `🔊 ${t.soundOn}`}
                </button>
                <button
                  type="button"
                  className={`hud-btn ${!isSoundMuted && isMusicEnabled ? 'active' : ''}`}
                  id="btn-music-toggle"
                  aria-pressed={!isSoundMuted && isMusicEnabled}
                  onClick={() => soundService.toggleMusic()}
                >
                  {!isSoundMuted && isMusicEnabled ? `🎵 ${t.musicOn}` : `🎵 ${t.musicOff}`}
                </button>
                <button
                  type="button"
                  className="hud-btn"
                  id="btn-hide-ui"
                  onClick={() => {
                    setSettingsModalOpen(false);
                    const win = window as unknown as { wizardChess?: { toggleUI?: () => void } };
                    win.wizardChess?.toggleUI?.();
                  }}
                >
                  {t.hideUi}
                </button>
              </div>
            </div>

            <div className="settings-section">
              <div className="cosmetic-section-title">{t.languageLabel}</div>
              <div className="lang-switcher-row">
                {(['en', 'ar', 'fr'] as AppLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`hud-btn ${lang === code ? 'active' : ''}`}
                    onClick={() => setLang(code)}
                  >
                    {code === 'ar' ? 'العربية' : code === 'fr' ? 'Français' : 'English'}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-section">
              <div className="cosmetic-section-title">{t.rulesTitle}</div>
              <ul className="settings-rules-list">
                <li>{t.rule1}</li>
                <li>{t.rule2}</li>
                <li>{t.rule3}</li>
                <li>{t.rule4}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Rich AAA Global Leaderboard Modal (Displays Banner, Frame, Title & Special Board Crest) */}
      {leaderboardModalOpen && (
        <div
          className="sanctum-modal-backdrop"
          id="leaderboard-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t.hallOfChampions}
          dir={t.dir}
        >
          <div className="sanctum-modal-card" style={{ maxWidth: 620 }}>
            <button
              type="button"
              className="sanctum-modal-close-btn"
              onClick={() => setLeaderboardModalOpen(false)}
              aria-label={t.close}
            >
              ✕
            </button>

            <div className="sanctum-modal-header">
              <div className="sanctum-modal-ornament">✦ &nbsp; {t.hallOfChampions} &nbsp; ✦</div>
              <div className="sanctum-modal-emblem">🏆</div>
              <h2 className="sanctum-modal-title">{t.hallOfChampions}</h2>
              <p className="sanctum-modal-sub">{t.leaderboardSub}</p>
              <p className="sanctum-modal-sub" style={{ fontSize: '0.72rem', opacity: 0.82, marginTop: 4 }}>
                {t.leaderboardTop1000Note}
              </p>
            </div>

            <div className="leaderboard-table-wrap">
              <div className="leaderboard-rich-list">
                {allLeaderboardAccounts.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '24px 12px',
                      color: 'var(--muted)',
                      fontStyle: 'italic',
                      fontSize: '0.82rem'
                    }}
                  >
                    No registered players yet.
                  </div>
                ) : (
                  allLeaderboardAccounts.map((acc, index) => {
                    const rate =
                      acc.gamesPlayed > 0
                        ? `${Math.round((acc.wins / acc.gamesPlayed) * 100)}%`
                        : '0%';
                    const medal =
                      index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
                    const isMe = acc.playerId === currentUser?.playerId;
                    const isTopOne = Boolean(index === 0 || acc.isTopOne);
                    const accOnline = onlineService.isPlayerOnline(acc.playerId);
                    const accFrame = `frame-${acc.equippedFrame || 'standard'}`;
                    const accBanner = `banner-${acc.equippedBanner || 'cathedral_gold'}`;
                    const accTitle = onlineService.getDisplayTitle(acc, lang);
                    const hasSpecial = onlineService.hasSpecialBoard(acc);

                    return (
                      <div
                        key={acc.playerId}
                        className={`leaderboard-rich-card ${accBanner} ${accFrame} card-${acc.activeShowcaseCard || 'sanctum_slate'} ${isMe ? 'is-me' : ''}`}
                      >
                        {acc.equippedBanner === 'mythic_eclipse' && (
                          <div className="mythic-eclipse-embers" aria-hidden="true"></div>
                        )}
                        <div className="leaderboard-rank-col tabular-nums">{medal}</div>
                        <div className={`leaderboard-avatar-ring ${accFrame}`}>
                          {index === 0 ? '👑' : '♔'}
                        </div>
                        <div className="leaderboard-player-col">
                          <div className="leaderboard-player-name-row">
                            <span
                              className={`presence-status-pill ${accOnline ? 'is-online' : 'is-offline'}`}
                              title={accOnline ? t.onlineStatusTag : t.offlineStatusTag}
                            >
                              <span className={accOnline ? 'online-pulse-dot' : 'online-offline-dot'} />
                              <span>{accOnline ? t.onlineStatusTag : t.offlineStatusTag}</span>
                            </span>
                            {isTopOne && (
                              <span className="top-one-emblem" title={t.topOneLabel}>👑 #1</span>
                            )}
                            <strong>{acc.username}</strong>
                            {acc.adminRoyalBadge === 'royal_cup' && (
                              <span className="admin-royal-crest" title={t.adminRoyalCupLabel}>🏆</span>
                            )}
                            {acc.adminRoyalBadge === 'imperial_seal' && (
                              <span className="admin-royal-crest" title={t.adminImperialSealLabel}>🎖️</span>
                            )}
                            {hasSpecial && (
                              <span
                                className="special-board-crest"
                                title={t.specialBoardOwnerBadge}
                              >
                                ❖
                              </span>
                            )}
                          </div>
                          <div className={`leaderboard-player-title title-${acc.equippedTitle || 'auto'}`}>
                            Lv.{acc.level || 1} · {accTitle}
                          </div>
                          <div className="leaderboard-player-id">{acc.playerId}</div>
                        </div>
                        <div className="leaderboard-metrics-col tabular-nums">
                          <div className="leaderboard-shards-val">
                            💎 {(acc.arcaneShards ?? 150).toLocaleString()}
                          </div>
                          <div className="leaderboard-win-meta">
                            {acc.wins} {t.wins} · {rate}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div style={{ marginTop: 18, textAlign: 'center' }}>
              <button
                type="button"
                className="hud-btn"
                style={{ width: '100%', minHeight: 44 }}
                onClick={() => setLeaderboardModalOpen(false)}
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Home Screen Overlay with Side Store Icon, Inbox Envelope, Quests, Mode Selection & Start Game */}
      <div
        id="home-screen-overlay"
        className={`home-screen-overlay ${homeScreenOpen ? 'visible' : 'hidden'}`}
        role="dialog"
        aria-modal="true"
        aria-label={t.appTitle}
        dir={t.dir}
      >
        <div className="home-screen-card">
          {/* AAA Pre-Game Toolbar & Side Store Launcher */}
          <div className="home-top-toolbar">
            <div className="home-toolbar-left">
              {currentUser && (
                <button
                  type="button"
                  id="btn-open-store"
                  className="home-store-cta"
                  onClick={() => openStore('boards')}
                  title={t.storeTitle}
                >
                  <span className="home-store-icon">🏛️</span>
                  <span>{t.store}</span>
                  <span className="home-store-shards tabular-nums">
                    💎 {(currentUser.arcaneShards ?? 150).toLocaleString()}
                  </span>
                </button>
              )}
              {currentUser && (
                <button
                  type="button"
                  id="btn-challenge-inbox"
                  className="home-tool-btn inbox-launcher-btn"
                  onClick={() => {
                    void onlineService.refreshInboxAndDirectory();
                    setInboxModalOpen(true);
                  }}
                  title={t.inboxTitle}
                >
                  ✉️ {t.inboxBtn}
                  {inboxData.incoming.length > 0 && (
                    <span className="inbox-badge-count tabular-nums">
                      {inboxData.incoming.length}
                    </span>
                  )}
                </button>
              )}
              {currentUser && (
                <button
                  type="button"
                  id="btn-daily-quests"
                  className="home-tool-btn"
                  onClick={() => setQuestsModalOpen(true)}
                  title={t.questsTitle}
                >
                  📜 {t.questsBtn}
                  {readyQuestCount > 0 && (
                    <span className="inbox-badge-count tabular-nums">{readyQuestCount}</span>
                  )}
                </button>
              )}
              <button
                type="button"
                id="btn-home-leaderboard"
                className="home-tool-btn"
                onClick={() => setLeaderboardModalOpen(true)}
                title={t.hallOfChampions}
              >
                🏆 {t.leaderboard}
              </button>
              {currentUser && (
                <button
                  type="button"
                  id="btn-home-profile"
                  className={`home-tool-btn ${activeFrameClass}`}
                  onClick={() => setProfileModalOpen(true)}
                  title={t.profile}
                >
                  👑 {t.profile}
                </button>
              )}
            </div>

            <div className="home-toolbar-right">
              <button
                type="button"
                id="btn-home-music-toggle"
                className={`home-tool-btn ${!isSoundMuted && isMusicEnabled ? 'active' : ''}`}
                onClick={() => soundService.toggleMusic()}
                title={t.musicVolumeLabel}
              >
                {!isSoundMuted && isMusicEnabled ? `🎵 ${t.musicOn}` : `🎵 ${t.musicOff}`}
              </button>
              <div className="home-lang-pill" role="group" aria-label={t.languageLabel}>
                {(['en', 'ar', 'fr'] as AppLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`home-lang-btn ${lang === code ? 'active' : ''}`}
                    onClick={() => setLang(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                id="btn-home-settings"
                className="home-tool-btn"
                onClick={() => setSettingsModalOpen(true)}
                title={t.settings}
              >
                ⚙️
              </button>
            </div>
          </div>

          <div className="home-screen-ornament">✦ &nbsp; SANCTUM CHESS 3D &nbsp; ✦</div>
          <div className="home-screen-emblem">♔ &nbsp; ⚔ &nbsp; ♚</div>
          <h1 className="home-screen-title" dir="ltr">{t.appTitle}</h1>
          <p className="home-screen-subtitle">{t.editionSub}</p>

          <div className="home-rule-badge">
            <span className="home-rule-icon">👑</span>
            <span>{t.soloKingRule}</span>
          </div>

          {liveConfig.liveEvent?.active && liveConfig.liveEvent?.title && (
            <div id="live-event-banner" className="live-event-banner" dir={t.dir}>
              <span className="live-event-tag">🔥 {t.liveEventTag}</span>
              <div className="live-event-text">
                <strong>{liveConfig.liveEvent.title}</strong>
                {liveConfig.liveEvent.subtitle && <span> · {liveConfig.liveEvent.subtitle}</span>}
              </div>
            </div>
          )}

          <div className="home-mode-selection">
            <div className="home-section-title">{t.selectMode}</div>
            <div className="home-mode-cards">
              <button
                type="button"
                className={`home-mode-card ${selectedMode === 'pass_play' ? 'selected' : ''}`}
                id="btn-mode-pass-play"
                onClick={() => setSelectedMode('pass_play')}
              >
                <div className="home-mode-badge-top">2 Players</div>
                <div className="home-mode-icon">👥</div>
                <div className="home-mode-name">{t.modePassPlay}</div>
                <div className="home-mode-sub">{t.modePassPlaySub}</div>
                <div className="home-mode-desc">{t.modePassPlayDesc}</div>
              </button>

              <button
                type="button"
                className={`home-mode-card ${selectedMode === 'single' ? 'selected' : ''}`}
                id="btn-mode-single"
                onClick={() => setSelectedMode('single')}
              >
                <div className="home-mode-badge-top">Single Player</div>
                <div className="home-mode-icon">⚔️</div>
                <div className="home-mode-name">{t.modeSingle}</div>
                <div className="home-mode-sub">{t.modeSingleSub}</div>
                <div className="home-mode-desc">{t.modeSingleDesc}</div>
              </button>

              <button
                type="button"
                className={`home-mode-card ${selectedMode === 'online' ? 'selected' : ''}`}
                id="btn-mode-online"
                onClick={() => setSelectedMode('online')}
              >
                <div className="home-mode-badge-top" style={{ borderColor: '#2ecc71', color: '#7bed9f' }}>
                  Live 1v1
                </div>
                <div className="home-mode-icon">🌐</div>
                <div className="home-mode-name">{t.modeOnline}</div>
                <div className="home-mode-sub">{t.modeOnlineSub}</div>
                <div className="home-mode-desc">{t.modeOnlineDesc}</div>
              </button>
            </div>

            {selectedMode === 'single' && (
              <div className="home-color-picker">
                <span className="home-color-picker-label">{t.playAs}</span>
                <div className="home-color-btns">
                  <button
                    type="button"
                    className={`home-color-btn ${selectedColor === 'w' ? 'selected' : ''}`}
                    onClick={() => setSelectedColor('w')}
                  >
                    {t.whiteSide}
                  </button>
                  <button
                    type="button"
                    className={`home-color-btn ${selectedColor === 'b' ? 'selected' : ''}`}
                    onClick={() => setSelectedColor('b')}
                  >
                    {t.blackSide}
                  </button>
                </div>
              </div>
            )}

            {/* Online Matchmaking & Challenge Search Panel */}
            {selectedMode === 'online' && (
              <div className="online-search-wrap">
                <div className="home-section-title">{t.searchOpponentLabel}</div>

                <div className="online-search-bar">
                  <input
                    type="text"
                    className="online-search-input"
                    id="online-search-input"
                    placeholder={t.searchOpponentPlaceholder}
                    value={onlineSearchQuery}
                    onChange={(e) => {
                      setOnlineSearchQuery(e.target.value);
                      if (!onlineDropdownOpen) setOnlineDropdownOpen(true);
                    }}
                  />
                  {onlineSearchQuery && (
                    <button
                      type="button"
                      className="hud-btn"
                      onClick={() => setOnlineSearchQuery('')}
                    >
                      {t.clear}
                    </button>
                  )}
                </div>

                {(() => {
                  const onlineCount = searchedPlayers.filter((p) =>
                    onlineService.isPlayerOnline(p.playerId)
                  ).length;
                  const offlineCount = Math.max(0, searchedPlayers.length - onlineCount);
                  return (
                    <button
                      type="button"
                      id="online-players-dropdown-toggle"
                      className="online-dropdown-toggle"
                      aria-expanded={onlineDropdownOpen}
                      onClick={() => setOnlineDropdownOpen((prev) => !prev)}
                    >
                      <span>
                        {t.allPlayersDropdownTitle} ({searchedPlayers.length})
                      </span>
                      <span className="online-dropdown-counts tabular-nums">
                        <span className="online-dropdown-count-chip">
                          <span className="online-pulse-dot" />
                          <span>{onlineCount}</span>
                        </span>
                        <span className="online-dropdown-count-chip">
                          <span className="online-offline-dot" />
                          <span>{offlineCount}</span>
                        </span>
                        <span>{onlineDropdownOpen ? '▴' : '▾'}</span>
                      </span>
                    </button>
                  );
                })()}

                {onlineDropdownOpen && (
                <div className="online-players-list">
                  {searchedPlayers.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '14px 10px', fontSize: '0.8rem', lineHeight: '1.45' }}>
                      {onlineSearchQuery ? (
                        <>
                          {t.noMatchingPlayersFound} &ldquo;<strong>{onlineSearchQuery}</strong>&rdquo;
                        </>
                      ) : (
                        <>
                          {t.noPlayersOnline}
                          <br />
                          <span style={{ color: 'var(--gold-bright)', fontSize: '0.74rem' }}>
                            {t.openAnotherTabHint}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    searchedPlayers.map((player) => {
                      const isOnline = onlineService.isPlayerOnline(player.playerId);
                      const hasSpecial = onlineService.hasSpecialBoard(player);
                      const isTopOne = Boolean(player.isTopOne || onlineService.isPlayerTopOne(player.playerId));
                      return (
                        <div
                          key={player.playerId}
                          className={`online-player-row banner-${player.equippedBanner || 'cathedral_gold'} frame-${player.equippedFrame || 'standard'} card-${player.activeShowcaseCard || 'sanctum_slate'}`}
                        >
                          <div className="online-player-info">
                            <span
                              className={isOnline ? 'online-pulse-dot' : 'online-offline-dot'}
                              title={isOnline ? t.onlineStatusTag : t.offlineStatusTag}
                            ></span>
                            <div>
                              <div className="online-player-name">
                                {isTopOne && (
                                  <span className="top-one-emblem" title={t.topOneLabel}>👑 #1</span>
                                )}
                                {player.username}{' '}
                                {player.adminRoyalBadge === 'royal_cup' && (
                                  <span className="admin-royal-crest" title={t.adminRoyalCupLabel}>🏆</span>
                                )}
                                {player.adminRoyalBadge === 'imperial_seal' && (
                                  <span className="admin-royal-crest" title={t.adminImperialSealLabel}>🎖️</span>
                                )}
                                {hasSpecial && (
                                  <span className="special-board-crest" title={t.specialBoardOwnerBadge}>
                                    ❖
                                  </span>
                                )}
                                <span className={`presence-status-pill ${isOnline ? 'is-online' : 'is-offline'}`}>
                                  {isOnline ? t.onlineStatusTag : t.offlineStatusTag}
                                </span>
                                <span className={`online-player-title-tag title-${player.equippedTitle || 'auto'}`}>
                                  Lv.{player.level || 1} · {onlineService.getDisplayTitle(player, lang)}
                                </span>
                              </div>
                              <div className="online-player-sub tabular-nums">
                                {player.playerId} &nbsp;·&nbsp; 💎 {(player.arcaneShards ?? 150).toLocaleString()} &nbsp;·&nbsp; {player.wins} {t.wins}
                              </div>
                            </div>
                          </div>

                          {activeChallenge?.toPlayerId === player.playerId ? (
                            <button
                              type="button"
                              className="hud-btn"
                              style={{ borderColor: 'rgba(230, 57, 70, 0.5)', color: '#ff9b9b', fontSize: '0.72rem' }}
                              onClick={() => handleCancelChallenge(activeChallenge)}
                            >
                              {t.cancelBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={`online-challenge-btn ${!isOnline ? 'is-offline' : ''}`}
                              id="online-challenge-btn"
                              aria-disabled={!isOnline}
                              title={!isOnline ? t.playerNotOnlineMsg : t.challengeBtn}
                              disabled={challengingPlayerId !== null}
                              onClick={() => void handleSendChallenge(player.playerId, 'w')}
                            >
                              {challengingPlayerId === player.playerId
                                ? '✦ ...'
                                : isOnline
                                ? t.challengeBtn
                                : `🔒 ${t.offlineStatusTag}`}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                )}

                {currentUser && (
                  <div className="online-stakes-bar">
                    <span className="online-stakes-text tabular-nums">
                      ⚔️ {t.duelEntry}: <strong>{liveConfig.onlineEntryFee} 💎</strong> &nbsp;·&nbsp; {t.victoryReward}: <strong style={{ color: '#2ecc71' }}>+{liveConfig.onlineWinPot} 💎</strong>
                    </span>
                    {(currentUser.arcaneShards ?? 0) < liveConfig.onlineEntryFee && (
                      <button
                        type="button"
                        className="rewarded-ad-btn"
                        style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                        onClick={handleWatchRewardedAd}
                        disabled={isWatchingAd}
                      >
                        {isWatchingAd ? '✦ ...' : t.watchAdReward}
                      </button>
                    )}
                  </div>
                )}

                {activeChallenge && (
                  <div className="active-challenge-banner">
                    <div className="active-challenge-status">
                      {activeChallenge.status === 'delivered' ? (
                        <>⚡ <strong>Delivered!</strong> Waiting for opponent to accept...</>
                      ) : (
                        <>⏳ Sent to opponent Challenge Inbox ✉️...</>
                      )}
                    </div>
                    <button
                      type="button"
                      className="hud-btn"
                      style={{ borderColor: 'rgba(230, 57, 70, 0.5)', color: '#ff9b9b', fontSize: '0.72rem', padding: '4px 10px' }}
                      onClick={() => handleCancelChallenge(activeChallenge)}
                    >
                      {t.cancelBtn}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="home-screen-actions">
            {selectedMode !== 'online' ? (
              <button
                type="button"
                className="home-play-btn"
                id="btn-start-game"
                onClick={handleStartGame}
              >
                <span className="play-btn-glow"></span>
                <span className="play-btn-text">▶ &nbsp; {t.playGame}</span>
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 10, width: '100%', maxWidth: 380 }}>
                <button
                  type="button"
                  className="home-play-btn"
                  id="btn-start-game"
                  style={{ flex: 1 }}
                  onClick={() => {
                    if (searchedPlayers[0]) {
                      void handleSendChallenge(searchedPlayers[0].playerId, 'w');
                    } else {
                      showToast(t.noPlayersOnline);
                    }
                  }}
                >
                  <span className="play-btn-glow"></span>
                  <span className="play-btn-text">⚔️ {t.quickChallenge}</span>
                </button>
              </div>
            )}
          </div>

          {/* Flexible External Ad Slot at bottom of Main Menu */}
          <AdSensePlacement placement="home" className="adsense-home-slot" />
        </div>
      </div>

      <div id="hud-top">
        <div className="hud-group" id="hud-left">
          <div className="brand-pill">
            <span className="brand-title" dir="ltr">{t.appTitle}</span>
          </div>

          {/* User Profile HUD Button with Frame, #1 / Admin Crest, Online Status & ID */}
          {currentUser && (
            <button
              type="button"
              className={`profile-hud-btn ${activeFrameClass}`}
              id="profile-hud-btn"
              onClick={() => setProfileModalOpen(true)}
              title={t.playerArchives}
            >
              <span className="online-pulse-dot"></span>
              {(currentUser.isTopOne || onlineService.isPlayerTopOne(currentUser.playerId)) && (
                <span className="top-one-emblem" title={t.topOneLabel}>#1</span>
              )}
              <span className="profile-hud-username">{currentUser.username}</span>
              {currentUser.adminRoyalBadge === 'royal_cup' && (
                <span className="admin-royal-crest" title={t.adminRoyalCupLabel}>🏆</span>
              )}
              {currentUser.adminRoyalBadge === 'imperial_seal' && (
                <span className="admin-royal-crest" title={t.adminImperialSealLabel}>🎖️</span>
              )}
              {onlineService.hasSpecialBoard(currentUser) && (
                <span className="special-board-crest" title={t.specialBoardOwnerBadge}>
                  ❖
                </span>
              )}
              <span className="profile-hud-id">{currentUser.playerId}</span>
            </button>
          )}

          {/* High-Value Currency Shards Badge in Top HUD */}
          {currentUser && (
            <div
              className="shards-hud-badge"
              id="hud-shards-badge"
              onClick={() => openStore('boards')}
              title={t.storeTitle}
            >
              <span className="shards-gem-icon">💎</span>
              <span className="shards-count tabular-nums">
                {(currentUser.arcaneShards ?? 150).toLocaleString()}
              </span>
            </div>
          )}

          <div className="status-pill" id="status-pill">
            <span className="turn-dot" id="turn-dot"></span>
            <span id="turn-text">White to Move</span>
            <span className="mode-badge" id="mode-badge">Playing as White</span>
          </div>

          {isOnlineMatch && activeMatchBoardInfo && (
            <div className="match-board-owner-badge" id="match-board-owner-badge">
              <span>♟️ {activeMatchBoardInfo.boardName}</span>
              <span className="match-board-owner-sep">·</span>
              <span>
                {t.boardOwnerLabel}: <strong>{activeMatchBoardInfo.ownerName}</strong>
              </span>
            </div>
          )}

          <div className="solo-king-pill" id="solo-king-pill" style={{ display: 'none' }}>
            <span className="solo-king-icon">👑</span>
            <span id="solo-king-text">Solo King: 10 moves left</span>
          </div>

          {!homeScreenOpen && kingClashActive && (
            <div className="king-clash-pill" id="king-clash-pill" role="status">
              <span>👑</span>
              <span>{t.kingClashBadge}</span>
            </div>
          )}

          {!homeScreenOpen && currentUser && (() => {
            const actorCol =
              energyHudState.gameMode === 'pass_play'
                ? energyHudState.currentTurn
                : energyHudState.playerColor === 'b'
                ? 'b'
                : 'w';
            const energyPct = Math.max(
              0,
              Math.min(100, actorCol === 'b' ? energyHudState.energyB : energyHudState.energyW)
            );
            const equippedId = currentUser.equippedTacticalAbility || energyHudState.equippedAbility || '';
            const abilityItem = TACTICAL_ABILITY_ITEMS.find((a) => a.id === equippedId) || null;
            const abilityDisabled = Boolean(equippedId && onlineService.isAbilityDisabled(equippedId));
            const isReady = energyPct >= 100;

            return (
              <div
                className={`energy-charge-hud ${isReady ? 'ready' : ''}`}
                id="energy-charge-hud"
                dir={t.dir}
              >
                <div className="energy-charge-meta">
                  <span className="energy-charge-label">
                    ⚡ {isReady ? t.energyReadyLabel : t.energyChargeLabel}
                  </span>
                  <span className="energy-charge-pct tabular-nums">{energyPct}%</span>
                </div>
                <div className="energy-progress-track">
                  <div
                    id="energy-progress-fill"
                    className={`energy-progress-fill ${isReady ? 'ready' : ''}`}
                    style={{ width: `${energyPct}%` }}
                  />
                </div>
                {abilityItem && !abilityDisabled ? (
                  <button
                    type="button"
                    id="btn-activate-ability"
                    className={`energy-ability-btn ${isReady ? 'ready' : ''}`}
                    disabled={!isReady}
                    onClick={() => {
                      const win = window as unknown as {
                        wizardChess?: { activateTacticalAbility?: (id?: string) => { ok: boolean } };
                      };
                      win.wizardChess?.activateTacticalAbility?.(abilityItem.id);
                    }}
                    title={getLocalizedItemName(abilityItem, lang)}
                  >
                    <span>{abilityItem.icon || '⚡'}</span>
                    <span>
                      {isReady ? t.activateAbilityBtn : getLocalizedItemName(abilityItem, lang)}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    id="btn-open-abilities-store"
                    className="energy-ability-btn buy-link"
                    onClick={() => openStore('abilities')}
                    title={t.tabAbilities}
                  >
                    <span>🛒</span>
                    <span>{abilityDisabled ? t.abilityDisabledTag : t.buyAbilityInStore}</span>
                  </button>
                )}
              </div>
            );
          })()}
        </div>

        <button
          type="button"
          className={`hud-btn mobile-controls-trigger ${mobileSheetOpen ? 'active' : ''}`}
          id="btn-mobile-controls"
          aria-expanded={mobileSheetOpen}
          aria-controls="hud-right"
          onClick={() => setMobileSheetOpen((prev) => !prev)}
        >
          {mobileSheetOpen ? 'Close' : 'Controls'}
        </button>

        <div
          className={`mobile-sheet-backdrop ${mobileSheetOpen ? 'open' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setMobileSheetOpen(false);
          }}
          aria-hidden="true"
        ></div>

        <div
          className={`hud-group ${mobileSheetOpen ? 'mobile-sheet-open' : ''}`}
          id="hud-right"
        >
          <div
            className="mobile-sheet-handle-wrap"
            onClick={(e) => {
              e.stopPropagation();
              setMobileSheetOpen(false);
            }}
            aria-hidden="true"
          >
            <div className="mobile-sheet-handle"></div>
          </div>

          <div className="mobile-sheet-header">
            <span className="mobile-sheet-title">Controls</span>
            <button
              type="button"
              className="mobile-sheet-close"
              id="btn-mobile-sheet-close"
              onClick={(e) => {
                e.stopPropagation();
                setMobileSheetOpen(false);
              }}
              aria-label="Close Controls"
            >
              Close ✕
            </button>
          </div>

          <div className="mobile-sheet-section-label">
            <span>Camera Views</span>
            <span className="mobile-sheet-section-sub">Tap active view to flip</span>
          </div>

          <button
            type="button"
            className="hud-btn active"
            id="btn-cam-player"
            title="Player Camera (Click again to flip White / Black view)"
          >
            Player Cam
          </button>
          <button
            type="button"
            className="hud-btn"
            id="btn-cam-top"
            title="Overhead Board View (Click again to flip White / Black orientation)"
          >
            Overhead
          </button>
          <button
            type="button"
            className="hud-btn"
            id="btn-cam-side"
            title="Side Profile View (Click again to switch East / West side)"
          >
            Side
          </button>
          <button
            type="button"
            className="hud-btn"
            id="btn-cam-wide"
            title="Wide Cathedral View (Click again to switch North Rose / South Narthex)"
          >
            Cathedral
          </button>

          <div className="hud-divider" aria-hidden="true"></div>
          <div className="mobile-sheet-section-label">Menu &amp; Match</div>

          <button
            type="button"
            className="hud-btn"
            id="btn-undo"
            style={{ display: selectedMode === 'pass_play' ? 'inline-flex' : 'none' }}
            title="Undo last move (Local Pass & Play)"
            onClick={() => setMobileSheetOpen(false)}
          >
            Undo ↩
          </button>

          <button
            type="button"
            className="hud-btn"
            id="btn-open-home"
            title="Return to Main Menu"
            onClick={() => {
              setMobileSheetOpen(false);
              handleReturnHome();
            }}
          >
            Main Menu
          </button>

          {currentUser && (
            <button
              type="button"
              className="hud-btn mobile-only-profile-shortcut"
              onClick={() => {
                setMobileSheetOpen(false);
                setProfileModalOpen(true);
              }}
            >
              {t.profile}
            </button>
          )}

          <button
            type="button"
            className="hud-btn"
            id="btn-settings"
            title={t.settings}
            onClick={() => {
              setMobileSheetOpen(false);
              setSettingsModalOpen(true);
            }}
          >
            ⚙️ {t.settings}
          </button>

          <div className="mobile-sheet-hint">
            <strong>Touch:</strong> Tap piece to select &amp; move &nbsp;•&nbsp; 1-Finger Drag: Orbit &nbsp;•&nbsp; 2-Finger Drag: Pan &nbsp;•&nbsp; Pinch: Zoom
          </div>
        </div>
      </div>

      <div id="hud-bottom">
        <div className="hint-pill" id="controls-hint">
          <strong>Controls:</strong> Tap/Click Piece to Move &nbsp;•&nbsp; Left-Drag: Orbit &nbsp;•&nbsp; Right-Drag: Pan &nbsp;•&nbsp; Scroll: Zoom &nbsp;•&nbsp; H: Hide UI
        </div>
        <div className="captured-pill" id="captured-tray"></div>
      </div>

      {/* Tactical Ability Targeting Prompt */}
      {!homeScreenOpen && abilityTargetPrompt && (
        <div
          className="ability-target-banner"
          id="ability-target-banner"
          role="status"
          aria-live="polite"
          dir={t.dir}
        >
          <span>
            🛡️{' '}
            {abilityTargetPrompt.targetMode === 'piece'
              ? t.targetingPiecePrompt
              : t.targetingSquarePrompt}
          </span>
          <button
            type="button"
            className="ability-target-cancel-btn"
            onClick={() => {
              const win = window as unknown as {
                wizardChess?: { cancelAbilityTargeting?: () => void };
              };
              win.wizardChess?.cancelAbilityTargeting?.();
            }}
          >
            {t.cancelTargetBtn}
          </button>
        </div>
      )}

      {/* Floating Mistake Replay Indicator & Dismissed End-Result Restore Button */}
      {!homeScreenOpen && isReplayingMistake && (
        <div className="replay-mistake-pill" id="replay-mistake-pill" role="status" aria-live="polite" dir={t.dir}>
          <span>⚔️</span>
          <span>{t.replayingMistakeBanner}</span>
        </div>
      )}

      {!homeScreenOpen && endOverlayDismissed && !isReplayingMistake && (
        <div className="reopen-result-bar" dir={t.dir}>
          <button
            type="button"
            className="reopen-result-chip"
            id="btn-reopen-match-result"
            onClick={() => {
              const win = window as unknown as {
                wizardChess?: { reopenEndOverlay?: () => void };
              };
              win.wizardChess?.reopenEndOverlay?.();
            }}
          >
            <span>🏆</span>
            <span>{t.showMatchResult}</span>
          </button>
        </div>
      )}

      {/* End Game Banner with Play Again / Mutual Rematch & Main Menu */}
      <div id="checkmate-overlay" role="status" aria-live="polite" dir={t.dir}>
        <div className={`checkmate-banner ${activeBannerClass}`}>
          {currentUser?.equippedBanner === 'mythic_eclipse' && (
            <div className="mythic-eclipse-embers" aria-hidden="true"></div>
          )}
          <div className="checkmate-ornament">✦ &nbsp; Sanctum Judgment &nbsp; ✦</div>
          <div className="checkmate-crown" id="checkmate-crown">♔</div>
          <div className="checkmate-title" id="checkmate-title">Checkmate</div>
          <div className="checkmate-rule"></div>
          <div className="checkmate-subtitle" id="checkmate-subtitle">
            White Triumphs • The Black King Has Fallen
          </div>

          {currentUser && (
            <div className="checkmate-shards-banner">
              {lastMatchAward && (
                <div className="match-summary-card" id="match-summary-card">
                  <div className="match-summary-head">
                    <span className="match-summary-kicker">✦ {t.matchSummaryTitle}</span>
                    <span
                      className={`match-summary-badge ${
                        lastMatchAward.won ? 'win' : lastMatchAward.isDraw ? 'draw' : 'loss'
                      }`}
                    >
                      {lastMatchAward.won
                        ? t.matchSummaryResultWin
                        : lastMatchAward.isDraw
                        ? t.matchSummaryResultDraw
                        : t.matchSummaryResultLoss}
                    </span>
                  </div>

                  <div className="match-summary-grid tabular-nums">
                    <div className="match-summary-cell">
                      <span className="match-summary-label">{t.matchSummaryOpponent}</span>
                      <span className="match-summary-val">
                        {lastMatchAward.mode === 'online'
                          ? lastMatchAward.opponentName || t.matchSummaryOnlineOpponent
                          : lastMatchAward.mode === 'ai'
                          ? t.matchSummaryAiOpponent
                          : t.matchSummaryLocalOpponent}
                      </span>
                    </div>

                    <div className="match-summary-cell">
                      <span className="match-summary-label">{t.matchSummaryGemsDelta}</span>
                      <span className="match-summary-val gold">
                        {lastMatchAward.amount > 0 ? `+${lastMatchAward.amount}` : '0'} 💎 (
                        {(currentUser.arcaneShards ?? 150).toLocaleString()} 💎)
                      </span>
                    </div>

                    <div className="match-summary-cell">
                      <span className="match-summary-label">{t.matchSummaryXpProgress}</span>
                      <span className="match-summary-val">
                        {t.levelLabel} {lastMatchAward.levelAfter || currentUser.level || 1} · +
                        {lastMatchAward.xpDelta || 0} {t.xpLabel}
                      </span>
                    </div>

                    <div className="match-summary-cell">
                      <span className="match-summary-label">{t.matchSummaryRankDelta}</span>
                      <span className="match-summary-val">
                        +{(lastMatchAward.rankDelta || 0)} ({currentUser.rankPoints || 0})
                      </span>
                    </div>
                  </div>

                  <div className="profile-xp-track match-summary-xp-track">
                    <div
                      className="profile-xp-fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (((lastMatchAward.xpAfter ?? currentUser.xp) || 0) /
                              (lastMatchAward.xpNextLevel || xpForLevel(currentUser.level || 1))) *
                              100
                          )
                        )}%`
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="checkmate-shards-award tabular-nums">
                <span className="shards-gem-icon">💎</span>
                <span>
                  {lastMatchAward?.mode === 'pass_play'
                    ? `${t.sanctumTreasury}: ${(currentUser.arcaneShards ?? 150).toLocaleString()} ${t.arcaneShardsName} (Pass & Play: 0 💎 / 0 XP)`
                    : lastMatchAward?.won
                    ? `+${lastMatchAward.amount} 💎 & +${lastMatchAward.xpDelta || 0} XP Awarded!`
                    : lastMatchAward?.isDraw
                    ? `+${lastMatchAward.amount} 💎 & +${lastMatchAward.xpDelta || 0} XP (Draw)`
                    : `${t.sanctumTreasury}: ${(currentUser.arcaneShards ?? 150).toLocaleString()} ${t.arcaneShardsName}`}
                </span>
              </div>
              <button
                type="button"
                className="rewarded-ad-btn checkmate-reward-btn"
                onClick={handleWatchRewardedAd}
                disabled={isWatchingAd}
              >
                {isWatchingAd
                  ? '✦ ...'
                  : adsConfigured
                  ? t.watchAdReward
                  : t.adNotConfigured}
              </button>
            </div>
          )}

          <AdSensePlacement placement="gameover" className="adsense-banner-slot" />

          <div className="checkmate-actions">
            <button
              type="button"
              className="checkmate-btn primary"
              id="btn-checkmate-newgame"
              disabled={
                rematchBusy || (isOnlineMatch && rematchState.myVote && !rematchState.opponentVote)
              }
              onClick={() => {
                setEndOverlayDismissed(false);
                setIsReplayingMistake(false);
                if (isOnlineMatch) {
                  setRematchBusy(true);
                  setTimeout(() => setRematchBusy(false), 1800);
                }
              }}
            >
              {isOnlineMatch
                ? rematchState.opponentVote && !rematchState.myVote
                  ? t.acceptRematch
                  : rematchState.myVote && !rematchState.opponentVote
                  ? t.waitingRematch
                  : t.requestRematch
                : t.playAgain}
            </button>
            <button
              type="button"
              className="checkmate-btn"
              id="btn-end-home"
              onClick={handleReturnHome}
            >
              {t.mainMenu}
            </button>
            <button type="button" className="checkmate-btn secondary" id="btn-checkmate-replay">
              {t.replayKingFall}
            </button>
            <button type="button" className="checkmate-btn secondary" id="btn-checkmate-dismiss">
              {t.dismiss}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
