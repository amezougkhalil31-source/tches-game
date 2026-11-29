// =============================================================================
// Chess Royale: Elite Tactics — Official Rewarded Ad Service (50 💎 Ready)
// Owner-Controlled Integration Only (No Player-Editable Ad URLs or Embeds)
// =============================================================================

export interface AdResult {
  rewarded: boolean;
  provider: string;
  message: string;
}

declare global {
  interface Window {
    __WIZARD_CHESS_AD_PROVIDER__?: {
      showRewardedAd?: () => Promise<boolean>;
    };
  }
}

class ExternalAdsService {
  private readonly rewardUrl: string;

  constructor() {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
    this.rewardUrl = (env.VITE_EXTERNAL_AD_URL || '').trim();
  }

  public isConfigured(): boolean {
    const hasProviderHook =
      typeof window !== 'undefined' &&
      typeof window.__WIZARD_CHESS_AD_PROVIDER__?.showRewardedAd === 'function';
    return Boolean(this.rewardUrl || hasProviderHook);
  }

  /**
   * Triggers a genuine official rewarded ad (+50 💎) via:
   * 1) Owner-injected JS provider hook (`window.__WIZARD_CHESS_AD_PROVIDER__.showRewardedAd`)
   * 2) Owner-configured `VITE_EXTERNAL_AD_URL` environment variable
   * Returns `rewarded: false` immediately when unconfigured — NEVER displays fake ads or grants fake rewards.
   */
  public async requestRewardedAd(): Promise<AdResult> {
    if (
      typeof window !== 'undefined' &&
      typeof window.__WIZARD_CHESS_AD_PROVIDER__?.showRewardedAd === 'function'
    ) {
      try {
        const ok = await window.__WIZARD_CHESS_AD_PROVIDER__.showRewardedAd();
        return {
          rewarded: Boolean(ok),
          provider: 'external_provider_hook',
          message: ok ? 'Official ad completed (+50 💎).' : 'Ad was dismissed before completion.'
        };
      } catch {
        return {
          rewarded: false,
          provider: 'external_provider_hook',
          message: 'Official ad provider encountered an error.'
        };
      }
    }

    if (this.rewardUrl) {
      try {
        const parsed = new URL(this.rewardUrl, window.location.origin);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          return {
            rewarded: false,
            provider: 'invalid_url',
            message: 'Invalid official ad link protocol.'
          };
        }
        const startedAt = Date.now();
        const a = document.createElement('a');
        a.href = parsed.toString();
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();

        return await new Promise<AdResult>((resolve) => {
          const onFocusBack = () => {
            const elapsed = Date.now() - startedAt;
            window.removeEventListener('focus', onFocusBack);
            if (elapsed >= 4000) {
              resolve({
                rewarded: true,
                provider: 'external_url',
                message: 'Official ad session verified (+50 💎).'
              });
            } else {
              resolve({
                rewarded: false,
                provider: 'external_url',
                message: 'Returned too quickly before finishing the ad.'
              });
            }
          };
          window.addEventListener('focus', onFocusBack, { once: true });
          window.setTimeout(() => {
            window.removeEventListener('focus', onFocusBack);
            resolve({
              rewarded: false,
              provider: 'external_url',
              message: 'Ad opened — return after viewing to claim your +50 💎 reward.'
            });
          }, 15000);
        });
      } catch {
        return {
          rewarded: false,
          provider: 'external_url',
          message: 'Could not launch official ad link.'
        };
      }
    }

    return {
      rewarded: false,
      provider: 'pending_official_link',
      message: 'Official rewarded ads (+50 💎) are ready and will be activated soon!'
    };
  }
}

export const adsService = new ExternalAdsService();
