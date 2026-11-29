import { useEffect, useMemo, useState } from 'react';
import {
  BANNER_GRADIENTS,
  BOARD_THEMES,
  CAPTURE_FX_ITEMS,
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
  getLocalizedCrateText,
  getLocalizedHardRequirement,
  getLocalizedItemName,
  getLocalizedItemSubtitle,
  onlineService,
  type CosmeticCategory,
  type CosmeticItem,
  type CosmeticRarity,
  type ServiceLang,
  type UserAccount
} from './onlineService';
import type { TranslationDict } from './i18n';

export type StoreTab =
  | 'boards'
  | 'banners'
  | 'titles'
  | 'frames'
  | 'effects'
  | 'abilities'
  | 'cards'
  | 'vault';

type EffectSubCategory = 'captureFx' | 'royalAura' | 'pedestal' | 'moveHighlight' | 'moveTrail';
type CardSubCategory = 'reactionPack' | 'showcaseCard';

interface StoreModalProps {
  open: boolean;
  initialTab?: StoreTab;
  currentUser: UserAccount;
  t: TranslationDict;
  lang?: ServiceLang;
  onClose: () => void;
  onCosmeticAction: (category: CosmeticCategory, itemId: string) => void | Promise<void>;
  onUserRefreshed?: (user: UserAccount) => void;
  onNotice?: (msg: string) => void;
}

function getRarityLabel(rarity: CosmeticRarity, t: TranslationDict): string {
  switch (rarity) {
    case 'rare':
      return t.rarityRare;
    case 'epic':
      return t.rarityEpic;
    case 'legendary':
      return t.rarityLegendary;
    case 'mythic':
      return t.rarityMythic;
    default:
      return t.rarityCommon;
  }
}

export default function StoreModal({
  open,
  initialTab = 'boards',
  currentUser,
  t,
  lang = 'en',
  onClose,
  onCosmeticAction,
  onUserRefreshed,
  onNotice
}: StoreModalProps) {
  const [activeTab, setActiveTab] = useState<StoreTab>(initialTab);
  const [effectSubCat, setEffectSubCat] = useState<EffectSubCategory>('captureFx');
  const [cardSubCat, setCardSubCat] = useState<CardSubCategory>('reactionPack');
  const [previewId, setPreviewId] = useState<string>('');
  const [openingTier, setOpeningTier] = useState<string | null>(null);
  const [purchasingKey, setPurchasingKey] = useState<string | null>(null);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [crateReward, setCrateReward] = useState<{
    emoji: string;
    label: string;
    shardsWon: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setCrateReward(null);
      setStoreError(null);
    }
  }, [open, initialTab]);

  const categoryKey: CosmeticCategory = useMemo(() => {
    switch (activeTab) {
      case 'boards':
        return 'boardTheme';
      case 'banners':
        return 'banner';
      case 'titles':
        return 'title';
      case 'frames':
        return 'frame';
      case 'effects':
        return effectSubCat;
      case 'abilities':
        return 'tacticalAbility';
      case 'cards':
        return cardSubCat;
      default:
        return 'boardTheme';
    }
  }, [activeTab, effectSubCat, cardSubCat]);

  const tabItems = useMemo<CosmeticItem[]>(() => {
    switch (categoryKey) {
      case 'boardTheme':
        return BOARD_THEMES;
      case 'banner':
        return BANNER_GRADIENTS;
      case 'title':
        return PRESTIGE_TITLES;
      case 'frame':
        return PROFILE_FRAMES;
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
  }, [categoryKey]);

  const equippedId = useMemo(() => {
    switch (categoryKey) {
      case 'boardTheme':
        return currentUser.equippedBoardTheme || 'obsidian';
      case 'banner':
        return currentUser.equippedBanner || 'cathedral_gold';
      case 'title':
        return currentUser.equippedTitle || 'auto';
      case 'frame':
        return currentUser.equippedFrame || 'standard';
      case 'captureFx':
        return currentUser.activeCaptureFx || 'classic_stone';
      case 'royalAura':
        return currentUser.activeRoyalAura || 'none';
      case 'pedestal':
        return currentUser.activePedestal || 'obsidian_altar';
      case 'moveHighlight':
        return currentUser.activeMoveHighlight || 'classic_ring';
      case 'reactionPack':
        return currentUser.activeReactionPack || 'classic_pack';
      case 'showcaseCard':
        return currentUser.activeShowcaseCard || 'sanctum_slate';
      case 'moveTrail':
        return currentUser.activeMoveTrail || 'classic_none';
      case 'tacticalAbility':
        return currentUser.equippedTacticalAbility || '';
    }
  }, [categoryKey, currentUser]);

  const unlockedList = useMemo(() => {
    switch (categoryKey) {
      case 'boardTheme':
        return currentUser.unlockedBoardThemes;
      case 'banner':
        return currentUser.unlockedBanners;
      case 'title':
        return currentUser.unlockedTitles;
      case 'frame':
        return currentUser.unlockedFrames;
      case 'captureFx':
        return currentUser.unlockedCaptureFx;
      case 'royalAura':
        return currentUser.unlockedRoyalAuras;
      case 'pedestal':
        return currentUser.unlockedPedestals;
      case 'moveHighlight':
        return currentUser.unlockedMoveHighlights;
      case 'reactionPack':
        return currentUser.unlockedReactionPacks;
      case 'showcaseCard':
        return currentUser.unlockedShowcaseCards;
      case 'moveTrail':
        return currentUser.unlockedMoveTrails;
      case 'tacticalAbility':
        return currentUser.unlockedTacticalAbilities || [];
    }
  }, [categoryKey, currentUser]);

  useEffect(() => {
    setPreviewId(equippedId || tabItems[0]?.id || '');
  }, [categoryKey, equippedId, tabItems]);

  const previewItem = useMemo(
    () => tabItems.find((i) => i.id === previewId) || tabItems[0],
    [tabItems, previewId]
  );

  if (!open) return null;

  const handleOpenCrate = async (tier: 'silver' | 'golden' | 'legendary', cost: number) => {
    if (openingTier || purchasingKey) return;
    setStoreError(null);
    if ((currentUser.arcaneShards ?? 0) < cost) {
      const msg = `${t.insufficientGemsError} (${(currentUser.arcaneShards ?? 0).toLocaleString()} / ${cost.toLocaleString()} 💎)`;
      setStoreError(msg);
      onNotice?.(msg);
      return;
    }
    setOpeningTier(tier);
    setCrateReward(null);
    const res = await onlineService.openMysteryCrateAsync(tier);
    setOpeningTier(null);
    if (!res.ok || !res.reward) {
      const errMsg = res.error || t.insufficientGemsError;
      setStoreError(errMsg);
      onNotice?.(errMsg);
      return;
    }
    setCrateReward({
      emoji: res.reward.emoji,
      label: res.reward.label,
      shardsWon: res.reward.shardsWon
    });
    if (res.user) {
      onUserRefreshed?.(res.user);
    }
    onNotice?.(`${res.reward.emoji} ${res.reward.label}`);
  };

  const handleBuyConsumable = async (kind: 'rank_shield' | 'double_booster', cost: number) => {
    if (purchasingKey || openingTier) return;
    setStoreError(null);
    if ((currentUser.arcaneShards ?? 0) < cost) {
      const msg = `${t.insufficientGemsError} (${(currentUser.arcaneShards ?? 0).toLocaleString()} / ${cost.toLocaleString()} 💎)`;
      setStoreError(msg);
      onNotice?.(msg);
      return;
    }
    setPurchasingKey(`consumable:${kind}`);
    const res = await onlineService.buyConsumableAsync(kind);
    setPurchasingKey(null);
    if (!res.ok || !res.user) {
      const errMsg = res.insufficientFunds ? t.insufficientGemsError : res.error || 'Purchase failed.';
      setStoreError(errMsg);
      onNotice?.(errMsg);
      return;
    }
    onUserRefreshed?.(res.user);
    onNotice?.(
      kind === 'rank_shield'
        ? '🛡️ Rank Protection Shield added!'
        : '⚡ 2-Hour 2x Shards & XP Booster activated!'
    );
  };

  const handleItemClick = async (
    category: CosmeticCategory,
    item: CosmeticItem,
    req: { unlocked: boolean; canUnlock: boolean; effectiveCost: number; insufficientFunds: boolean; reasons: string[] }
  ) => {
    if (purchasingKey || openingTier) return;
    setStoreError(null);
    if (category === 'tacticalAbility' && onlineService.isAbilityDisabled(item.id) && (!req.unlocked || equippedId !== item.id)) {
      const msg = t.abilityDisabledTag;
      setStoreError(msg);
      onNotice?.(msg);
      return;
    }
    if (!req.unlocked && !req.canUnlock) {
      const msg = req.insufficientFunds
        ? `${t.insufficientGemsError} (${(currentUser.arcaneShards ?? 0).toLocaleString()} / ${req.effectiveCost.toLocaleString()} 💎)`
        : req.reasons.join(' · ');
      setStoreError(msg);
      onNotice?.(msg);
      return;
    }
    const targetId = category === 'tacticalAbility' && equippedId === item.id ? '' : item.id;
    setPurchasingKey(`${category}:${item.id}`);
    try {
      await onCosmeticAction(category, targetId);
    } finally {
      setPurchasingKey(null);
    }
  };

  const previewBannerId =
    activeTab === 'banners' ? previewItem.id : currentUser.equippedBanner || 'cathedral_gold';
  const previewFrameId =
    activeTab === 'frames' ? previewItem.id : currentUser.equippedFrame || 'standard';
  const previewTitleName =
    activeTab === 'titles'
      ? previewItem.id === 'auto'
        ? onlineService.getDisplayTitle({ ...currentUser, equippedTitle: 'auto' }, lang)
        : getLocalizedItemName(previewItem, lang)
      : onlineService.getDisplayTitle(currentUser, lang);
  const previewBoardItem =
    activeTab === 'boards'
      ? previewItem
      : BOARD_THEMES.find((b) => b.id === (currentUser.equippedBoardTheme || 'obsidian')) || BOARD_THEMES[0];

  const previewReq = onlineService.checkCosmeticRequirements(
    currentUser,
    previewItem,
    unlockedList,
    categoryKey,
    lang
  );
  const isPreviewEquipped = equippedId === previewItem.id;
  const showsSpecialBoardCrest =
    onlineService.hasSpecialBoard(currentUser) ||
    (activeTab === 'boards' && previewItem.id !== 'obsidian');

  const boosterActive = (currentUser.doubleRewardUntil || 0) > Date.now();
  const shieldCost = onlineService.getEffectivePrice('consumable', 'rank_shield', 300);
  const boosterCost = onlineService.getEffectivePrice('consumable', 'double_booster', 450);

  return (
    <div
      className="sanctum-modal-backdrop"
      id="store-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t.storeTitle}
      dir={t.dir}
    >
      <div className="sanctum-modal-card store-modal-card">
        <button
          type="button"
          className="sanctum-modal-close-btn"
          onClick={onClose}
          aria-label={t.close}
        >
          ✕
        </button>

        <div className="store-header-bar">
          <div className="store-header-title-wrap">
            <div className="sanctum-modal-ornament">✦ &nbsp; {t.storeTitle} &nbsp; ✦</div>
            <p className="store-header-sub">{t.storeSubtitle}</p>
          </div>
          <div className="store-shards-balance" title={t.arcaneShardsName}>
            <span>💎</span>
            <span className="tabular-nums">{(currentUser.arcaneShards ?? 150).toLocaleString()}</span>
          </div>
        </div>

        {storeError && (
          <div className="auth-error-banner" role="alert" style={{ marginBottom: 10 }}>
            {storeError}
          </div>
        )}

        {/* Category Tabs (Original 4 IDs + 3D Effects, Packs/Cards, Crates & Vault) */}
        <div className="store-tabs" role="tablist">
          <button
            type="button"
            id="store-tab-boards"
            role="tab"
            aria-selected={activeTab === 'boards'}
            className={`store-tab-btn ${activeTab === 'boards' ? 'active' : ''}`}
            onClick={() => {
              setStoreError(null);
              setActiveTab('boards');
            }}
          >
            ♟️ {t.tabBoards}
          </button>
          <button
            type="button"
            id="store-tab-banners"
            role="tab"
            aria-selected={activeTab === 'banners'}
            className={`store-tab-btn ${activeTab === 'banners' ? 'active' : ''}`}
            onClick={() => setActiveTab('banners')}
          >
            🏳️ {t.tabBanners}
          </button>
          <button
            type="button"
            id="store-tab-titles"
            role="tab"
            aria-selected={activeTab === 'titles'}
            className={`store-tab-btn ${activeTab === 'titles' ? 'active' : ''}`}
            onClick={() => setActiveTab('titles')}
          >
            👑 {t.tabTitles}
          </button>
          <button
            type="button"
            id="store-tab-frames"
            role="tab"
            aria-selected={activeTab === 'frames'}
            className={`store-tab-btn ${activeTab === 'frames' ? 'active' : ''}`}
            onClick={() => setActiveTab('frames')}
          >
            🖼️ {t.tabFrames}
          </button>
          <button
            type="button"
            id="store-tab-effects"
            role="tab"
            aria-selected={activeTab === 'effects'}
            className={`store-tab-btn ${activeTab === 'effects' ? 'active' : ''}`}
            onClick={() => setActiveTab('effects')}
          >
            ✨ {t.tabEffects}
          </button>
          <button
            type="button"
            id="store-tab-abilities"
            role="tab"
            aria-selected={activeTab === 'abilities'}
            className={`store-tab-btn ${activeTab === 'abilities' ? 'active' : ''}`}
            onClick={() => {
              setStoreError(null);
              setActiveTab('abilities');
            }}
          >
            ⚡ {t.tabAbilities}
          </button>
          <button
            type="button"
            id="store-tab-cards"
            role="tab"
            aria-selected={activeTab === 'cards'}
            className={`store-tab-btn ${activeTab === 'cards' ? 'active' : ''}`}
            onClick={() => setActiveTab('cards')}
          >
            🃏 {t.tabCards}
          </button>
          <button
            type="button"
            id="store-tab-vault"
            role="tab"
            aria-selected={activeTab === 'vault'}
            className={`store-tab-btn ${activeTab === 'vault' ? 'active' : ''}`}
            onClick={() => setActiveTab('vault')}
          >
            🎁 {t.tabVault}
          </button>
        </div>

        {/* Sub-category selector for 3D Effects or Packs/Cards */}
        {activeTab === 'effects' && (
          <div className="store-subtabs-row">
            {(
              [
                ['captureFx', `💥 ${t.catCaptureFx}`],
                ['moveTrail', `✨ ${t.catMoveTrail}`],
                ['royalAura', `👑 ${t.catRoyalAura}`],
                ['pedestal', `🏛️ ${t.catPedestal}`],
                ['moveHighlight', `💠 ${t.catMoveHighlight}`]
              ] as Array<[EffectSubCategory, string]>
            ).map(([subKey, label]) => (
              <button
                key={subKey}
                type="button"
                className={`store-subtab-btn ${effectSubCat === subKey ? 'active' : ''}`}
                onClick={() => setEffectSubCat(subKey)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'cards' && (
          <div className="store-subtabs-row">
            <button
              type="button"
              className={`store-subtab-btn ${cardSubCat === 'reactionPack' ? 'active' : ''}`}
              onClick={() => setCardSubCat('reactionPack')}
            >
              ⚡ {t.catReactionPack}
            </button>
            <button
              type="button"
              className={`store-subtab-btn ${cardSubCat === 'showcaseCard' ? 'active' : ''}`}
              onClick={() => setCardSubCat('showcaseCard')}
            >
              🪪 {t.catShowcaseCard}
            </button>
          </div>
        )}

        {activeTab === 'vault' ? (
          <div className="store-vault-section">
            {crateReward && (
              <div className="crate-reward-banner" role="status">
                <div className="crate-reward-emoji">{crateReward.emoji}</div>
                <div>
                  <div className="crate-reward-kicker">{t.crateRewardTitle}</div>
                  <div className="crate-reward-name">{crateReward.label}</div>
                </div>
              </div>
            )}

            <div className="cosmetic-section-title" style={{ marginTop: 4 }}>
              🎁 {t.cratesSectionTitle}
            </div>
            <div className="store-crates-grid">
              {MYSTERY_CRATES.map((crate) => {
                const effectiveCrateCost = onlineService.getEffectivePrice(
                  'crate',
                  crate.tier,
                  crate.cost
                );
                const canAfford = (currentUser.arcaneShards ?? 0) >= effectiveCrateCost;
                const localizedCrate = getLocalizedCrateText(crate, lang);
                return (
                  <div key={crate.tier} className={`store-crate-card tier-${crate.tier}`}>
                    <div className="store-crate-emoji">{crate.emoji}</div>
                    <div className="store-crate-name">{localizedCrate.name}</div>
                    <div className="store-crate-sub">{localizedCrate.subtitle}</div>
                    <button
                      type="button"
                      className={`cosmetic-action-btn ${!canAfford ? 'insufficient-funds-btn' : ''}`}
                      disabled={openingTier !== null || purchasingKey !== null}
                      onClick={() => void handleOpenCrate(crate.tier, effectiveCrateCost)}
                    >
                      {openingTier === crate.tier
                        ? '✦ ...'
                        : `${t.openCrateBtn} (${effectiveCrateCost.toLocaleString()} 💎)`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="cosmetic-section-title" style={{ marginTop: 14 }}>
              🛡️ {t.consumablesSectionTitle}
            </div>
            <div className="store-consumables-grid">
              <div className="store-consumable-card">
                <div>
                  <div className="store-item-name">
                    🛡️ {t.rankShieldsTitle} ({currentUser.rankShields || 0})
                  </div>
                  <div className="store-item-sub">{t.rankShieldsDesc}</div>
                </div>
                <button
                  type="button"
                  className={`cosmetic-action-btn ${(currentUser.arcaneShards ?? 0) < shieldCost ? 'insufficient-funds-btn' : ''}`}
                  disabled={purchasingKey !== null || openingTier !== null}
                  onClick={() => void handleBuyConsumable('rank_shield', shieldCost)}
                >
                  {purchasingKey === 'consumable:rank_shield'
                    ? '✦ ...'
                    : `${t.buyShieldBtn.replace(/\(\d+[^)]*\)/, '')} (${shieldCost.toLocaleString()} 💎)`}
                </button>
              </div>

              <div className="store-consumable-card">
                <div>
                  <div className="store-item-name">
                    ⚡ {t.boosterTitle}{' '}
                    {boosterActive && (
                      <span className="booster-active-tag">({t.boosterActiveLabel})</span>
                    )}
                  </div>
                  <div className="store-item-sub">{t.boosterDesc}</div>
                </div>
                <button
                  type="button"
                  className={`cosmetic-action-btn ${(currentUser.arcaneShards ?? 0) < boosterCost ? 'insufficient-funds-btn' : ''}`}
                  disabled={purchasingKey !== null || openingTier !== null}
                  onClick={() => void handleBuyConsumable('double_booster', boosterCost)}
                >
                  {purchasingKey === 'consumable:double_booster'
                    ? '✦ ...'
                    : `${t.buyBoosterBtn.replace(/\(\d+[^)]*\)/, '')} (${boosterCost.toLocaleString()} 💎)`}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Interactive Live Preview Stage */}
            <div className={`store-preview-stage banner-${previewBannerId} rarity-${previewItem.rarity}`}>
              {previewBannerId === 'mythic_eclipse' && (
                <div className="mythic-eclipse-embers" aria-hidden="true"></div>
              )}

              <div className="store-preview-top">
                <span className={`store-rarity-text rarity-${previewItem.rarity}`}>
                  {t.livePreview} · {getRarityLabel(previewItem.rarity, t)}
                </span>
                {showsSpecialBoardCrest && (
                  <span className="special-board-crest" title={t.specialBoardOwnerBadge}>
                    ❖ {t.specialBoardOwnerBadge}
                  </span>
                )}
              </div>

              <div className="store-preview-body">
                <div className={`store-preview-player-wrap frame-${previewFrameId}`}>
                  <div className={`profile-emblem-ring store-preview-avatar frame-${previewFrameId}`}>
                    {previewItem.rarity === 'mythic' ? '⚜️' : '♔'}
                  </div>
                  <div className="store-preview-meta">
                    <div className="store-preview-username">{currentUser.username}</div>
                    <div
                      className={`store-preview-title title-${
                        activeTab === 'titles' ? previewItem.id : currentUser.equippedTitle || 'auto'
                      }`}
                    >
                      {previewTitleName}
                    </div>
                  </div>
                </div>

                {activeTab === 'boards' ? (
                  <div className="store-board-swatch-grid" aria-label={previewBoardItem.name}>
                    {Array.from({ length: 16 }).map((_, idx) => {
                      const row = Math.floor(idx / 4);
                      const col = idx % 4;
                      const isLight = (row + col) % 2 === 0;
                      return (
                        <span
                          key={idx}
                          className="store-board-swatch-tile"
                          style={{
                            backgroundColor: isLight
                              ? previewBoardItem.secondaryColor || '#dcd3c2'
                              : previewBoardItem.previewColor || '#14171f'
                          }}
                        />
                      );
                    })}
                  </div>
                ) : previewItem.emojis && previewItem.emojis.length > 0 ? (
                  <div className="store-emoji-preview-strip">
                    {previewItem.emojis.map((em) => (
                      <span key={em}>{em}</span>
                    ))}
                  </div>
                ) : activeTab === 'abilities' ? (
                  <div className="store-emoji-preview-strip" aria-label={previewItem.name}>
                    <span style={{ fontSize: '1.75rem' }}>{previewItem.icon || '⚡'}</span>
                  </div>
                ) : (
                  <div
                    className="store-fx-swatch-pill"
                    style={{
                      background: `linear-gradient(135deg, ${
                        previewItem.previewColor || '#d4af37'
                      }, ${previewItem.secondaryColor || '#14171f'})`
                    }}
                  />
                )}
              </div>

              <div className="store-preview-footer">
                <div className="store-preview-item-desc">
                  <strong>{getLocalizedItemName(previewItem, lang)}</strong>
                  <span> · {getLocalizedItemSubtitle(previewItem, lang)}</span>
                  {categoryKey === 'tacticalAbility' && onlineService.isAbilityDisabled(previewItem.id) && (
                    <div className="store-preview-reqs">{t.abilityDisabledTag}</div>
                  )}
                  {!previewReq.unlocked && previewReq.reasons.length > 0 && (
                    <div className="store-preview-reqs">
                      {t.locked}: {previewReq.reasons.join(' · ')}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className={`cosmetic-action-btn store-preview-buy-btn ${isPreviewEquipped ? 'equipped' : ''} ${
                    !previewReq.unlocked && !previewReq.canUnlock ? 'insufficient-funds-btn' : ''
                  }`}
                  disabled={
                    purchasingKey !== null ||
                    (categoryKey === 'tacticalAbility' &&
                      onlineService.isAbilityDisabled(previewItem.id) &&
                      !isPreviewEquipped)
                  }
                  onClick={() => void handleItemClick(categoryKey, previewItem, previewReq)}
                >
                  {purchasingKey === `${categoryKey}:${previewItem.id}`
                    ? '✦ ...'
                    : isPreviewEquipped
                    ? categoryKey === 'tacticalAbility'
                      ? t.unequipBtn
                      : t.equipped
                    : categoryKey === 'tacticalAbility' && onlineService.isAbilityDisabled(previewItem.id)
                    ? t.abilityDisabledTag
                    : previewReq.unlocked
                    ? t.equip
                    : `${t.unlockFor} ${previewReq.effectiveCost.toLocaleString()} 💎`}
                </button>
              </div>
            </div>

            {/* Catalog List */}
            <div className="store-catalog-list">
              {tabItems.map((item) => {
                const isEquipped = equippedId === item.id;
                const isSelected = previewItem.id === item.id;
                const req = onlineService.checkCosmeticRequirements(
                  currentUser,
                  item,
                  unlockedList,
                  categoryKey,
                  lang
                );
                const localizedName = getLocalizedItemName(item, lang);
                const localizedSub =
                  getLocalizedHardRequirement(item, lang) || getLocalizedItemSubtitle(item, lang);

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewId(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewId(item.id);
                      }
                    }}
                    className={`store-item-row rarity-${item.rarity} ${isSelected ? 'selected-preview' : ''} ${
                      isEquipped ? 'equipped' : ''
                    }`}
                  >
                    <div className="store-item-swatch-col">
                      {activeTab === 'boards' ? (
                        <span
                          className="store-item-board-mini"
                          style={{
                            background: `linear-gradient(135deg, ${item.secondaryColor || '#dcd3c2'} 50%, ${
                              item.previewColor || '#14171f'
                            } 50%)`
                          }}
                        />
                      ) : activeTab === 'banners' ? (
                        <span className={`store-item-banner-mini banner-${item.id}`} />
                      ) : activeTab === 'frames' ? (
                        <span className={`store-item-frame-mini frame-${item.id}`} />
                      ) : activeTab === 'abilities' ? (
                        <span
                          className="store-item-title-glyph"
                          style={{
                            border: `1px solid ${item.previewColor || '#d4af37'}`,
                            borderRadius: 8,
                            padding: '4px 6px'
                          }}
                        >
                          {item.icon || '⚡'}
                        </span>
                      ) : activeTab === 'effects' || activeTab === 'cards' ? (
                        <span
                          className="store-item-board-mini"
                          style={{
                            background: `linear-gradient(135deg, ${item.previewColor || '#d4af37'} 50%, ${
                              item.secondaryColor || '#14171f'
                            } 50%)`
                          }}
                        />
                      ) : (
                        <span className="store-item-title-glyph">
                          {item.rarity === 'mythic' ? '👑' : item.rarity === 'legendary' ? '⚡' : '⚔️'}
                        </span>
                      )}
                    </div>

                    <div className="store-item-main">
                      <div className="store-item-title-line">
                        <span className="store-item-name">{localizedName}</span>
                        <span className={`store-rarity-text rarity-${item.rarity}`}>
                          {getRarityLabel(item.rarity, t)}
                        </span>
                      </div>
                      <div className="store-item-sub">
                        {localizedSub}
                      </div>
                      {categoryKey === 'tacticalAbility' && onlineService.isAbilityDisabled(item.id) && (
                        <div className="cosmetic-req-warn">{t.abilityDisabledTag}</div>
                      )}
                      {!req.unlocked && req.reasons.length > 0 && (
                        <div className="cosmetic-req-warn">
                          {req.reasons.join(' · ')}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      className={`cosmetic-action-btn ${isEquipped ? 'equipped' : ''} ${
                        !req.unlocked && !req.canUnlock ? 'insufficient-funds-btn' : ''
                      }`}
                      disabled={
                        purchasingKey !== null ||
                        (categoryKey === 'tacticalAbility' &&
                          onlineService.isAbilityDisabled(item.id) &&
                          !isEquipped)
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewId(item.id);
                        void handleItemClick(categoryKey, item, req);
                      }}
                    >
                      {purchasingKey === `${categoryKey}:${item.id}`
                        ? '✦ ...'
                        : isEquipped
                        ? categoryKey === 'tacticalAbility'
                          ? t.unequipBtn
                          : t.equipped
                        : categoryKey === 'tacticalAbility' && onlineService.isAbilityDisabled(item.id)
                        ? t.abilityDisabledTag
                        : req.unlocked
                        ? t.equip
                        : `${req.effectiveCost.toLocaleString()} 💎`}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
