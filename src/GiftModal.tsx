import { useMemo, useState } from 'react';
import {
  BOARD_THEMES,
  BANNER_GRADIENTS,
  CAPTURE_FX_ITEMS,
  MOVE_HIGHLIGHT_ITEMS,
  MOVE_TRAIL_ITEMS,
  PEDESTAL_ITEMS,
  PRESTIGE_TITLES,
  PROFILE_FRAMES,
  REACTION_PACK_ITEMS,
  ROYAL_AURA_ITEMS,
  SHOWCASE_CARD_ITEMS,
  TACTICAL_ABILITY_ITEMS,
  getLocalizedItemName,
  type CosmeticItem,
  type GiftBatch,
  type GiftItemSpec,
  type ServiceLang,
  type UserAccount
} from './onlineService';
import type { TranslationDict } from './i18n';

interface GiftModalProps {
  open: boolean;
  batches: GiftBatch[];
  currentUser: UserAccount;
  t: TranslationDict;
  lang?: ServiceLang;
  onClaimed: (batchIds: string[], liked: boolean, replyMessage: string) => Promise<void> | void;
}

function resolveGiftItem(spec: GiftItemSpec): CosmeticItem | null {
  switch (spec.category) {
    case 'boardTheme':
      return BOARD_THEMES.find((i) => i.id === spec.itemId) || null;
    case 'banner':
      return BANNER_GRADIENTS.find((i) => i.id === spec.itemId) || null;
    case 'title':
      return PRESTIGE_TITLES.find((i) => i.id === spec.itemId) || null;
    case 'frame':
      return PROFILE_FRAMES.find((i) => i.id === spec.itemId) || null;
    case 'captureFx':
      return CAPTURE_FX_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'royalAura':
      return ROYAL_AURA_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'pedestal':
      return PEDESTAL_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'moveHighlight':
      return MOVE_HIGHLIGHT_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'reactionPack':
      return REACTION_PACK_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'showcaseCard':
      return SHOWCASE_CARD_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'moveTrail':
      return MOVE_TRAIL_ITEMS.find((i) => i.id === spec.itemId) || null;
    case 'tacticalAbility':
      return TACTICAL_ABILITY_ITEMS.find((i) => i.id === spec.itemId) || null;
  }
}

export default function GiftModal({
  open,
  batches,
  currentUser,
  t,
  lang = 'en',
  onClaimed
}: GiftModalProps) {
  const [liked, setLiked] = useState(false);
  const [replyMessage, setReplyMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const summary = useMemo(() => {
    let totalShards = 0;
    const uniqueItems: Array<{ spec: GiftItemSpec; meta: CosmeticItem }> = [];
    const seenKeys = new Set<string>();
    const notes: string[] = [];
    const adminBadges: string[] = [];

    for (const batch of batches) {
      totalShards += Math.max(0, Number(batch.shardsDelta) || 0);
      if (batch.adminNote && !notes.includes(batch.adminNote)) {
        notes.push(batch.adminNote);
      }
      if (batch.grantAdminBadge && !adminBadges.includes(batch.grantAdminBadge)) {
        adminBadges.push(batch.grantAdminBadge);
      }
      for (const spec of batch.items || []) {
        const key = `${spec.category}:${spec.itemId}`;
        if (seenKeys.has(key)) continue;
        const meta = resolveGiftItem(spec);
        if (meta) {
          seenKeys.add(key);
          uniqueItems.push({ spec, meta });
        }
      }
    }
    return { totalShards, uniqueItems, notes, adminBadges };
  }, [batches]);

  if (!open || batches.length === 0) return null;

  const getCategoryLabel = (cat: GiftItemSpec['category']) => {
    if (cat === 'boardTheme') return t.giftBoardCat;
    if (cat === 'banner') return t.giftBannerCat;
    if (cat === 'title') return t.giftTitleCat;
    if (cat === 'frame') return t.giftFrameCat;
    if (cat === 'reactionPack' || cat === 'showcaseCard') return t.giftCardCat;
    if (cat === 'tacticalAbility') return t.giftAbilityCat;
    return t.giftEffectCat;
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const batchIds = batches.map((b) => b.batchId);
      await onClaimed(batchIds, liked, replyMessage.trim().slice(0, 180));
      setLiked(false);
      setReplyMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="sanctum-modal-backdrop"
      id="gift-reception-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t.giftTitle}
      dir={t.dir}
    >
      <div className="sanctum-modal-card gift-reception-card banner-mythic_eclipse">
        <div className="mythic-eclipse-embers" aria-hidden="true"></div>

        <div className="sanctum-modal-header">
          <div className="sanctum-modal-ornament">✦ &nbsp; {t.giftFromAdmin} &nbsp; ✦</div>
          <div className="gift-crown-emblem">🎁</div>
          <h2 className="sanctum-modal-title">{t.giftTitle}</h2>
          <p className="sanctum-modal-sub">
            {currentUser.username} · {t.giftSubtitle}
          </p>
        </div>

        {summary.notes.length > 0 && (
          <div className="gift-admin-note-box">
            {summary.notes.map((note, idx) => (
              <div key={idx} className="gift-admin-note-line">
                “{note}”
              </div>
            ))}
          </div>
        )}

        <div className="gift-showcase-grid">
          {summary.adminBadges.map((badge) => (
            <div key={badge} className="gift-showcase-item gift-shards-highlight">
              <div className="gift-shards-gem">{badge === 'royal_cup' ? '🏆' : '🎖️'}</div>
              <div className="gift-item-info">
                <div className="gift-item-cat">EXCLUSIVE ADMIN CREST</div>
                <div className="gift-item-name">
                  {badge === 'royal_cup' ? t.adminRoyalCupLabel : t.adminImperialSealLabel}
                </div>
              </div>
            </div>
          ))}

          {summary.totalShards > 0 && (
            <div className="gift-showcase-item gift-shards-highlight">
              <div className="gift-shards-gem">💎</div>
              <div className="gift-item-info">
                <div className="gift-item-cat">{t.giftShardsLabel}</div>
                <div className="gift-shards-amount tabular-nums">
                  +{summary.totalShards.toLocaleString()} 💎
                </div>
              </div>
            </div>
          )}

          {summary.uniqueItems.map(({ spec, meta }) => (
            <div
              key={`${spec.category}:${spec.itemId}`}
              className={`gift-showcase-item rarity-border-${meta.rarity}`}
            >
              <div className="gift-item-visual">
                {spec.category === 'boardTheme' && (
                  <div className="store-board-swatch-grid gift-mini-board">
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
                              ? meta.secondaryColor || '#dcd3c2'
                              : meta.previewColor || '#14171f'
                          }}
                        />
                      );
                    })}
                  </div>
                )}

                {spec.category === 'banner' && (
                  <span
                    className={`store-item-banner-mini banner-${meta.id}`}
                    style={{
                      width: 46,
                      height: 46,
                      background: `linear-gradient(135deg, ${meta.previewColor || '#d4af37'}, ${
                        meta.secondaryColor || '#0e111a'
                      })`
                    }}
                  />
                )}

                {spec.category === 'frame' && (
                  <span
                    className={`store-item-frame-mini frame-${meta.id}`}
                    style={{
                      width: 46,
                      height: 46,
                      borderColor: meta.previewColor || '#d4af37'
                    }}
                  />
                )}

                {spec.category === 'title' && (
                  <span
                    className={`store-item-title-glyph title-${meta.id}`}
                    style={{ width: 46, height: 46, fontSize: '1.3rem' }}
                  >
                    👑
                  </span>
                )}

                {spec.category !== 'boardTheme' &&
                  spec.category !== 'banner' &&
                  spec.category !== 'frame' &&
                  spec.category !== 'title' && (
                    <span
                      className="store-item-banner-mini"
                      style={{
                        width: 46,
                        height: 46,
                        background: `linear-gradient(135deg, ${meta.previewColor || '#d4af37'}, ${
                          meta.secondaryColor || '#14171f'
                        })`
                      }}
                    />
                  )}
              </div>

              <div className="gift-item-info">
                <div className="gift-item-cat">
                  {getCategoryLabel(spec.category)} ·{' '}
                  {meta.rarity === 'mythic'
                    ? t.rarityMythic
                    : meta.rarity === 'legendary'
                    ? t.rarityLegendary
                    : meta.rarity === 'epic'
                    ? t.rarityEpic
                    : meta.rarity === 'rare'
                    ? t.rarityRare
                    : t.rarityCommon}
                </div>
                <div className="gift-item-name">{getLocalizedItemName(meta, lang)}</div>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleClaim} className="gift-reply-form">
          <div className="gift-reaction-row">
            <button
              type="button"
              id="btn-gift-like"
              className={`gift-like-btn ${liked ? 'liked' : ''}`}
              onClick={() => setLiked((prev) => !prev)}
            >
              {liked ? t.giftLikedBtn : t.giftLikeBtn}
            </button>
          </div>

          <input
            type="text"
            id="input-gift-reply"
            className="auth-input gift-reply-input"
            placeholder={t.giftReplyPlaceholder}
            value={replyMessage}
            onChange={(e) => setReplyMessage(e.target.value)}
            maxLength={180}
          />

          <button
            type="submit"
            id="btn-gift-claim"
            className="auth-submit-btn gift-claim-btn"
            disabled={submitting}
          >
            {submitting ? '✦ ...' : t.giftClaimBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
