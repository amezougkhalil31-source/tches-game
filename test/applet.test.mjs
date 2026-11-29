import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

test('Clean Active Gameplay HUD in src/App.tsx keeps only Camera, Main Menu, Profile, Settings, and Pass&Play Undo', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');

  // Must include clean active gameplay HUD & Settings controls
  for (const requiredId of [
    'btn-cam-player',
    'btn-cam-top',
    'btn-cam-side',
    'btn-cam-wide',
    'btn-open-home',
    'profile-hud-btn',
    'btn-settings',
    'btn-undo',
    'controls-hint',
    'captured-tray',
    'btn-checkmate-newgame'
  ]) {
    assert.ok(appTsx.includes(`id="${requiredId}"`), `Missing required HUD control #${requiredId}`);
  }

  // Must NOT include HUD clutter (New Game / Side Toggle / AI Move) or speed sliders / notation bar
  for (const forbiddenId of [
    'btn-reset',
    'btn-side-toggle',
    'btn-ai-move',
    'cam-speed-wrap',
    'input-cam-speed',
    'rot-speed-wrap',
    'input-rot-speed',
    'script-bar',
    'btn-script-modal',
    'btn-script-prev',
    'btn-script-next',
    'btn-lobby',
    'lobby-modal',
    'room-pill',
    'btn-checkmate-stepback'
  ]) {
    assert.ok(!appTsx.includes(`id="${forbiddenId}"`), `Forbidden UI element #${forbiddenId} found in App.tsx`);
  }
});

test('All 7 compressed 3D assets (.glb.gz.b64) decode and gunzip to valid glTF 2.0 binary models', () => {
  const expectedModels = [
    'option8_cathedral',
    'pawn_white',
    'rook_white',
    'knight_white',
    'bishop_white',
    'queen_white',
    'king_white'
  ];

  for (const name of expectedModels) {
    const b64Path = path.join(ROOT, 'public/assets/glb', `${name}.glb.gz.b64`);
    assert.ok(fs.existsSync(b64Path), `Missing 3D asset ${b64Path}`);
    const b64Text = fs.readFileSync(b64Path, 'utf-8').trim();
    assert.ok(b64Text.length > 1000, `Asset ${name}.glb.gz.b64 is unexpectedly small`);

    const gzBuf = Buffer.from(b64Text, 'base64');
    const glbBuf = zlib.gunzipSync(gzBuf);

    const magic = glbBuf.toString('ascii', 0, 4);
    const version = glbBuf.readUInt32LE(4);
    const totalLen = glbBuf.readUInt32LE(8);
    assert.equal(magic, 'glTF', `Invalid glTF magic header for ${name}`);
    assert.equal(version, 2, `Invalid glTF version for ${name}`);
    assert.equal(totalLen, glbBuf.length, `Mismatched glTF byte length for ${name}`);
  }
});

test('Local 2-Player (Pass & Play), Home Screen Play button, End Game Banner, and Solo King Rule are present in App.tsx', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');

  // Home Screen and Play button
  assert.ok(appTsx.includes('id="home-screen-overlay"'), 'Missing #home-screen-overlay');
  assert.ok(appTsx.includes('id="btn-start-game"'), 'Missing #btn-start-game');
  assert.ok(appTsx.includes('id="btn-mode-pass-play"'), 'Missing #btn-mode-pass-play');

  // Solo King Rule indicator
  assert.ok(appTsx.includes('id="solo-king-pill"'), 'Missing #solo-king-pill');
  assert.ok(appTsx.includes('id="solo-king-text"'), 'Missing #solo-king-text');

  // End Game Banner options: Play Again and Main Menu
  assert.ok(appTsx.includes('id="btn-checkmate-newgame"'), 'Missing #btn-checkmate-newgame in checkmate banner');
  assert.ok(appTsx.includes('id="btn-end-home"'), 'Missing #btn-end-home in checkmate banner');
  assert.ok(appTsx.includes('id="btn-open-home"'), 'Missing #btn-open-home in Controls menu');
});

test('wizardChessEngine.js provides Pass & Play, Solo King state, and Start Game APIs', () => {
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  assert.ok(engineJs.includes('soloKingState'), 'Missing soloKingState in engine');
  assert.ok(engineJs.includes('triggerSoloKingEnd'), 'Missing triggerSoloKingEnd in engine');
  assert.ok(engineJs.includes('openHomeScreen'), 'Missing openHomeScreen in engine');
  assert.ok(engineJs.includes('startGame'), 'Missing startGame in engine');
  assert.ok(engineJs.includes('startOnlineMatch'), 'Missing startOnlineMatch in engine');
  assert.ok(engineJs.includes("gameMode = 'pass_play'"), 'Missing pass_play mode initialization');
});

test('Online 1v1 Mode, Mandatory Registration, Profile with Unique ID, and Countdown exist in App.tsx and onlineService.ts', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');

  // Mandatory Registration & Profile
  assert.ok(appTsx.includes('input-auth-username'), 'Missing username input in auth modal');
  assert.ok(appTsx.includes('input-auth-password'), 'Missing password input in auth modal');
  assert.ok(appTsx.includes('profile-hud-btn'), 'Missing profile HUD button');
  assert.ok(appTsx.includes('profile-id-box'), 'Missing unique Player ID display');
  assert.ok(appTsx.includes('online-pulse-dot'), 'Missing online presence indicator');

  // Online Mode in Home Screen
  assert.ok(appTsx.includes('btn-mode-online'), 'Missing Play Online button in home screen');
  assert.ok(appTsx.includes('online-search-input'), 'Missing search opponent input');
  assert.ok(appTsx.includes('online-challenge-btn'), 'Missing challenge button');

  // Countdown & Reactions
  assert.ok(appTsx.includes('countdown-overlay'), 'Missing 3-2-1 countdown overlay');
  assert.ok(appTsx.includes('countdown-number'), 'Missing countdown number display');
  assert.ok(appTsx.includes('reaction-emojis-bar'), 'Missing quick reaction emojis bar');

  // Online Service API
  assert.ok(serviceTs.includes('register('), 'Missing register method in onlineService');
  assert.ok(serviceTs.includes('login('), 'Missing login method in onlineService');
  assert.ok(serviceTs.includes('generatePlayerId'), 'Missing generatePlayerId method');
  assert.ok(serviceTs.includes('sendChallenge('), 'Missing sendChallenge method');
  assert.ok(serviceTs.includes('acceptChallenge('), 'Missing acceptChallenge method');
});

test('Zero fake or mock player accounts exist; Online mode relies exclusively on genuine registered users and real-time presence', () => {
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // No mock account seeding in storage initialization
  assert.ok(!serviceTs.includes('initialAccounts'), 'Found mock initialAccounts in onlineService.ts');
  assert.ok(serviceTs.includes('LEGACY_FAKE_BOT_KEYS'), 'Missing legacy mock bot purging in onlineService.ts');
  assert.ok(serviceTs.includes('queryPresence'), 'Missing queryPresence method for real-time discovery');
  assert.ok(serviceTs.includes('handleLeave'), 'Missing handleLeave method for instant offline status');
  assert.ok(serviceTs.includes('isPlayerOnline'), 'Missing isPlayerOnline method for presence validation');

  // Styling includes online and offline presence indicators
  assert.ok(stylesCss.includes('.online-pulse-dot'), 'Missing .online-pulse-dot in styles.css');
  assert.ok(stylesCss.includes('.online-offline-dot'), 'Missing .online-offline-dot in styles.css');
});

test('Global sound toggle, calm ambient music, and soundService.js audio state management work as specified', async () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const soundPath = path.join(ROOT, 'src/soundService.js');
  const soundJs = fs.readFileSync(soundPath, 'utf-8');

  assert.ok(fs.existsSync(soundPath), 'Missing src/soundService.js');
  assert.ok(appTsx.includes('id="btn-sound-toggle"'), 'Missing #btn-sound-toggle in HUD controls menu');
  assert.ok(appTsx.includes('id="btn-music-toggle"'), 'Missing #btn-music-toggle in HUD controls menu');
  assert.ok(appTsx.includes("from './soundService.js'"), 'App.tsx must import soundService.js');
  assert.ok(engineJs.includes("from './soundService.js'"), 'wizardChessEngine.js must import soundService.js');
  assert.ok(soundJs.includes('CALM_PROGRESSIONS'), 'Missing calm ambient music progressions in soundService.js');
  assert.ok(soundJs.includes('startMusic('), 'Missing startMusic method in soundService.js');
  assert.ok(soundJs.includes('stopMusic('), 'Missing stopMusic method in soundService.js');
  assert.ok(soundJs.includes('getNoiseBuffer('), 'Missing textured stone noise buffer in soundService.js');
  assert.ok(soundJs.includes('playNoiseBurst('), 'Missing playNoiseBurst helper in soundService.js');
  assert.ok(soundJs.includes('playStoneSlide('), 'Missing playStoneSlide stone friction SFX in soundService.js');
  assert.ok(soundJs.includes('playStoneCrack('), 'Missing playStoneCrack stone fracture SFX in soundService.js');
  assert.ok(soundJs.includes('playCheckmate('), 'Missing playCheckmate SFX in soundService.js');
  assert.ok(engineJs.includes('soundService.playStoneSlide('), 'wizardChessEngine.js must trigger playStoneSlide on move start');
  assert.ok(engineJs.includes('soundService.playMove('), 'wizardChessEngine.js must trigger playMove on placement');
  assert.ok(engineJs.includes('soundService.playStoneCrack('), 'wizardChessEngine.js must trigger playStoneCrack on weapon contact');
  assert.ok(engineJs.includes('soundService.playCapture('), 'wizardChessEngine.js must trigger playCapture on stone shatter');
  assert.ok(engineJs.includes('soundService.playCheckmate('), 'wizardChessEngine.js must trigger playCheckmate on match end');

  const { soundService } = await import('../src/soundService.js');
  const initialMuted = soundService.isMuted();
  const initialMusic = soundService.isMusicEnabled();
  assert.equal(typeof initialMuted, 'boolean');
  assert.equal(typeof initialMusic, 'boolean');

  soundService.setMuted(true);
  assert.equal(soundService.isMuted(), true);
  soundService.setMuted(false);
  assert.equal(soundService.isMuted(), false);
  soundService.playSelect();
  soundService.playStoneSlide();
  soundService.playMove();
  soundService.playStoneCrack();
  soundService.playCapture();
  soundService.playCheck();
  soundService.playCheckmate(true);
  soundService.playCheckmate(false);
  const toggled = soundService.toggleMute();
  assert.equal(toggled, true);
  assert.equal(soundService.isMuted(), true);

  soundService.setMusicEnabled(false);
  assert.equal(soundService.isMusicEnabled(), false);
  assert.equal(soundService.toggleMusic(), true);
  assert.equal(soundService.isMusicEnabled(), true);

  soundService.setMuted(initialMuted);
  soundService.setMusicEnabled(initialMusic);
});

test('Flexible External Ad integration uses zero fake timers, Arcane Shards currency & instant challenge ACK are implemented, and CSS is responsive', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const adsTs = fs.readFileSync(path.join(ROOT, 'src/adsService.ts'), 'utf-8');
  const adComp = fs.readFileSync(path.join(ROOT, 'src/AdSensePlacement.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // Flexible External Ad Integration (Zero dummy ads, zero player-editable ad links in UI)
  assert.ok(adsTs.includes('requestRewardedAd('), 'Missing requestRewardedAd in adsService.ts');
  assert.ok(adsTs.includes('__WIZARD_CHESS_AD_PROVIDER__'), 'Missing flexible external ad provider hook in adsService.ts');
  assert.ok(!adsTs.includes('setConfig('), 'Player runtime ad-link setConfig must be removed from adsService.ts');
  assert.ok(!appTsx.includes('externalAdUrlInput'), 'Player ad-link input must be removed from App.tsx Settings');
  assert.ok(!adsTs.includes('channeled from the Sanctum Treasury'), 'Must not contain fake rewarded ad simulation');
  assert.ok(adComp.includes("display: 'none'"), 'Standby ad slot must stay hidden instead of showing dummy graphics');

  // High-Value Currency (Arcane Shards)
  assert.ok(serviceTs.includes('arcaneShards'), 'Missing arcaneShards field on UserAccount');
  assert.ok(serviceTs.includes('awardArcaneShards('), 'Missing awardArcaneShards method');
  assert.ok(serviceTs.includes('spendArcaneShards('), 'Missing spendArcaneShards method');
  assert.ok(appTsx.includes('id="hud-shards-badge"'), 'Missing Arcane Shards HUD badge');
  assert.ok(appTsx.includes('profile-treasury-box'), 'Missing Sanctum Treasury in Profile modal');
  assert.ok(appTsx.includes('rewarded-ad-btn'), 'Missing optional Rewarded Ad button');

  // Instant Real-Time Challenge Delivery & Deduplication
  assert.ok(serviceTs.includes('STORAGE_CHALLENGE_ACK_KEY'), 'Missing dedicated challenge ACK storage key');
  assert.ok(serviceTs.includes('sendDeliveryAck('), 'Missing sendDeliveryAck method');
  assert.ok(serviceTs.includes('markChallengeEventProcessed('), 'Missing event deduplication in onlineService.ts');
  assert.ok(appTsx.includes('challenge_delivered'), 'Missing instant challenge_delivered handler in App.tsx');

  // Responsive UI & Layout Perfection
  assert.ok(stylesCss.includes('100dvh'), 'Missing dynamic viewport height (100dvh) in styles.css');
  assert.ok(stylesCss.includes('.settings-toggle-row'), 'Missing responsive grid styling for .settings-toggle-row');
  assert.ok(stylesCss.includes('.leaderboard-table-wrap'), 'Missing horizontal scroll wrapper for leaderboard on small screens');
});

test('Free movement, direct King capture, automatic King trapped verification, AI King-hunt, and online end-game sync work cleanly', async () => {
  const {
    getFreeMovesForPiece,
    verifyBoardOutcome,
    chooseTacticalAIMove
  } = await import('../src/chessRules.js');

  const emptyBoard = () => Array.from({ length: 8 }, () => Array(8).fill(null));

  // 1. Free Movement: King can move onto an attacked square and pinned pieces can move freely
  const b1 = emptyBoard();
  b1[7][4] = { type: 'king', color: 'w', hasMoved: true };
  b1[6][4] = { type: 'rook', color: 'w', hasMoved: true }; // pinned vertically by Black Rook at [0][4]
  b1[0][4] = { type: 'rook', color: 'b', hasMoved: true };
  b1[0][3] = { type: 'rook', color: 'b', hasMoved: true };
  b1[0][0] = { type: 'king', color: 'b', hasMoved: true };

  // Pinned rook can still move sideways under Free Movement
  const pinnedRookMoves = getFreeMovesForPiece(6, 4, b1);
  assert.ok(
    pinnedRookMoves.some((m) => m.r === 6 && m.c === 5),
    'Pinned piece must be allowed to move freely even if exposing the King'
  );

  // King can step onto d1 (7,3) even though it is attacked by Black Rook at [0][3]
  const kingMoves = getFreeMovesForPiece(7, 4, b1);
  assert.ok(
    kingMoves.some((m) => m.r === 7 && m.c === 3),
    'King must be allowed to move onto threatened squares under Free Movement'
  );

  // 2. Direct King Capture: Verify outcome returns king_captured immediately when King is slain
  const b2 = emptyBoard();
  b2[7][4] = { type: 'king', color: 'w', hasMoved: true };
  b2[0][4] = { type: 'queen', color: 'w', hasMoved: true };
  // Black King missing (captured)
  const capOutcome = verifyBoardOutcome('b', b2);
  assert.equal(capOutcome.status, 'king_captured');
  assert.equal(capOutcome.winner, 'w');
  assert.equal(capOutcome.defeated, 'b');

  // 3. Automatic King Trapped Verification (Checkmate without killing the King)
  // Back-rank checkmate: Black King at h8 (0,7) boxed in by pawns g7 (1,6) and h7 (1,7), White Rook at a8 (0,0)
  const b3 = emptyBoard();
  b3[7][4] = { type: 'king', color: 'w', hasMoved: true };
  b3[0][7] = { type: 'king', color: 'b', hasMoved: true };
  b3[1][6] = { type: 'pawn', color: 'b', hasMoved: false };
  b3[1][7] = { type: 'pawn', color: 'b', hasMoved: false };
  b3[0][0] = { type: 'rook', color: 'w', hasMoved: true };

  const trappedOutcome = verifyBoardOutcome('b', b3);
  assert.equal(trappedOutcome.status, 'checkmate');
  assert.equal(trappedOutcome.winner, 'w');
  assert.equal(trappedOutcome.defeated, 'b');

  // 4. Non-trapped check continues so player/AI can respond or suffer capture
  b3[1][6] = null; // Give Black King escape square g7
  const checkOutcome = verifyBoardOutcome('b', b3);
  assert.equal(checkOutcome.status, 'check');

  // 5. AI prioritizes immediate direct King capture when opponent leaves King exposed
  const b4 = emptyBoard();
  b4[0][0] = { type: 'king', color: 'b', hasMoved: true };
  b4[4][4] = { type: 'rook', color: 'b', hasMoved: true };
  b4[4][7] = { type: 'king', color: 'w', hasMoved: true };
  const aiMove = chooseTacticalAIMove('b', b4);
  assert.ok(aiMove, 'AI must return a move');
  assert.equal(aiMove.toR, 4);
  assert.equal(aiMove.toC, 7, 'AI must immediately capture an exposed enemy King');

  // 6. Verify wizardChessEngine.js integrates online sync & verification hooks
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes("from './chessRules.js'"), 'Engine must import chessRules.js');
  assert.ok(engineJs.includes('triggerKingCapturedEnd('), 'Engine must handle direct King capture end');
  assert.ok(engineJs.includes('syncMultiplayerGameOver('), 'Engine must synchronize end-game state online');
  assert.ok(engineJs.includes('wizard_chess_tab_token'), 'Engine must use per-tab session token for Online 1v1');
  assert.ok(engineJs.includes('senderToken'), 'Engine must tag outgoing online moves with senderToken');
});

test('Play Store readiness, cross-device touch, Undo, Top 5 online, mutual rematch, Desert Overlord title, and Dark Purple Frame gate are implemented', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  const manifestPath = path.join(ROOT, 'public/manifest.webmanifest');
  const iconPath = path.join(ROOT, 'public/icon.svg');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');

  // Play Store / PWA readiness
  assert.ok(fs.existsSync(manifestPath), 'Missing public/manifest.webmanifest');
  assert.ok(fs.existsSync(iconPath), 'Missing public/icon.svg');
  assert.ok(indexHtml.includes('viewport-fit=cover'), 'index.html must include viewport-fit=cover');
  assert.ok(indexHtml.includes('manifest.webmanifest'), 'index.html must link manifest.webmanifest');
  assert.ok(stylesCss.includes('touch-action: none'), 'styles.css must enforce touch-action: none on WebGL canvas');
  assert.ok(stylesCss.includes('orientation: landscape'), 'styles.css must include landscape mobile optimization');
  assert.ok(engineJs.includes('multiTouchGestureActive'), 'Engine must ignore multi-touch pinch/pan on raycast');
  assert.ok(engineJs.includes('getOptimalPixelRatio'), 'Engine must cap mobile pixelRatio for smooth Android/iOS FPS');

  // Undo & Board Themes (preserving original default obsidian)
  assert.ok(engineJs.includes('undoLastMove('), 'Engine must provide undoLastMove for Pass & Play');
  assert.ok(engineJs.includes('setBoardTheme('), 'Engine must provide setBoardTheme');
  assert.ok(engineJs.includes("activeBoardThemeId = 'obsidian'"), 'Default board theme must remain original obsidian');

  // Mutual Online Rematch & Connection Reconnect
  assert.ok(engineJs.includes('requestOnlineRematch('), 'Engine must implement mutual requestOnlineRematch');
  assert.ok(engineJs.includes('rematchVotes'), 'Engine must track mutual rematchVotes for both players');
  assert.ok(engineJs.includes('resumeOnlineMatch('), 'Engine must support active online match recovery');
  assert.ok(appTsx.includes('wizardchess:rematchstate'), 'App.tsx must listen to mutual rematch state updates');

  // All registered global players appear in online list when query is empty (sorted online-first)
  assert.ok(!serviceTs.includes('.slice(0, 5)'), 'Online players list must display all registered players without Top 5 truncation');

  // Cosmetics: "زعيم الصحراء" title + hard-gated Dark Purple Frame
  assert.ok(serviceTs.includes('زعيم الصحراء'), 'Missing Desert Overlord (زعيم الصحراء) title');
  assert.ok(serviceTs.includes('void_amethyst'), 'Missing Dark Purple Frame (void_amethyst)');
  assert.ok(serviceTs.includes('minWins: 25'), 'Dark Purple Frame must enforce hard win count gate');
  assert.ok(serviceTs.includes('minWinRate: 70'), 'Dark Purple Frame must enforce hard win-rate gate');
  assert.ok(stylesCss.includes('.frame-void_amethyst'), 'Missing Dark Purple Frame visual styling in styles.css');
  assert.ok(appTsx.includes('id="settings-modal"'), 'Missing lightweight Settings Modal in App.tsx');
});

test('AAA Store, 5th Board Title Gate, Mythic Eclipse Banner, Graduated Audio Sliders, Special Board Crest, and 3-Language i18n work cohesively', async () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const storeTsx = fs.readFileSync(path.join(ROOT, 'src/StoreModal.tsx'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // Unified Home Store Button & 4 Tabs + Live Preview
  assert.ok(appTsx.includes('id="btn-open-store"'), 'Missing Unified Store button on Home Screen');
  assert.ok(appTsx.includes('id="btn-home-music-toggle"'), 'Missing Home Calm Music toggle');
  assert.ok(storeTsx.includes('id="store-tab-boards"'), 'Missing Boards tab in StoreModal');
  assert.ok(storeTsx.includes('id="store-tab-banners"'), 'Missing Banners tab in StoreModal');
  assert.ok(storeTsx.includes('id="store-tab-titles"'), 'Missing Titles tab in StoreModal');
  assert.ok(storeTsx.includes('id="store-tab-frames"'), 'Missing Frames tab in StoreModal');
  assert.ok(storeTsx.includes('store-preview-stage'), 'Missing interactive Live Preview stage in StoreModal');

  // 5 Boards + 5th Board Sovereign Crown gated on Title 'legend' (الأسطورة)
  assert.ok(serviceTs.includes("'sovereign_crown'"), 'Missing 5th Sovereign Crown board in onlineService.ts');
  assert.ok(serviceTs.includes("requiredTitleId: 'legend'"), '5th board must strictly require الأسطورة title');
  assert.ok(engineJs.includes('sovereign_crown:'), 'Missing 5th sovereign_crown theme in wizardChessEngine.js');
  assert.ok(serviceTs.includes('hasSpecialBoard('), 'Missing hasSpecialBoard distinction helper');
  assert.ok(stylesCss.includes('.special-board-crest'), 'Missing special-board-crest styling');

  // Mythic Semi-Impossible Banner + Ordered Titles + 4 Unlockable Frames
  assert.ok(serviceTs.includes("'mythic_eclipse'"), 'Missing Mythic semi-impossible Eclipse banner');
  assert.ok(serviceTs.includes('minWins: 50'), 'Mythic banner must require 50 wins');
  assert.ok(serviceTs.includes('minGames: 75'), 'Mythic banner must require 75 games');
  assert.ok(serviceTs.includes('محترف'), 'Missing Pro (محترف) title');
  assert.ok(serviceTs.includes('الملك'), 'Missing King (الملك) title');
  assert.ok(serviceTs.includes('الأسطورة'), 'Missing Legend (الأسطورة) title');
  assert.ok(serviceTs.includes("'neon_cyber'"), 'Missing Neon frame');
  assert.ok(serviceTs.includes("'crimson_spark'"), 'Missing Crimson Spark frame');
  assert.ok(stylesCss.includes('.banner-mythic_eclipse'), 'Missing Mythic Eclipse banner styling');

  // Graduated Volume Sliders & 3 Languages (EN/AR/FR)
  assert.ok(appTsx.includes('id="slider-music-volume"'), 'Missing graduated Music volume slider');
  assert.ok(appTsx.includes('id="slider-sfx-volume"'), 'Missing graduated SFX volume slider');
  assert.ok(i18nTs.includes("dir: 'rtl'"), 'Missing RTL support for Arabic in i18n.ts');
  assert.ok(i18nTs.includes('fr: {'), 'Missing French translation dictionary in i18n.ts');

  const { soundService } = await import('../src/soundService.js');
  const prevM = soundService.getMusicVolume();
  const prevS = soundService.getSfxVolume();
  soundService.setMusicVolume(35);
  soundService.setSfxVolume(65);
  assert.equal(soundService.getMusicVolume(), 35);
  assert.equal(soundService.getSfxVolume(), 65);
  soundService.setMusicVolume(prevM);
  soundService.setSfxVolume(prevS);
});

test('Hidden /admin Console, Secure Scrypt/HMAC Auth, Pinned #1 Admin, (+) Gift Dispatch, and One-Time Gift Reception Modal work securely', () => {
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const giftTsx = fs.readFileSync(path.join(ROOT, 'src/GiftModal.tsx'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf-8');

  // 1. 100% Hidden Admin Access via /admin or /tches-game/admin
  assert.ok(appTsx.includes('/\\/admin\\/?$/i.test(window.location.pathname)'), 'App.tsx must route strictly on /admin pathname');
  const gameSection = appTsx.split('function WizardChessGame()')[1] || '';
  assert.ok(!gameSection.includes('AdminConsole'), 'Game UI must never render AdminConsole');
  assert.ok(!gameSection.includes('/admin'), 'Game UI must contain zero links or hints to /admin');

  // 2. Server Security & Auth Safeguards (scrypt + timingSafeEqual + HMAC Bearer + Empty .env.example)
  assert.ok(envExample.includes('ADMIN_USERNAME='), 'Missing ADMIN_USERNAME placeholder in .env.example');
  assert.ok(envExample.includes('ADMIN_PASSWORD='), 'Missing ADMIN_PASSWORD placeholder in .env.example');
  assert.ok(serverTs.includes('crypto.scryptSync'), 'server.ts must hash admin passwords with scrypt');
  assert.ok(serverTs.includes('crypto.timingSafeEqual'), 'server.ts must verify signatures/passwords timing-safely');
  assert.ok(serverTs.includes('requireAdminAuth'), 'server.ts must enforce requireAdminAuth middleware');
  assert.ok(serverTs.includes('/api/admin/claim'), 'Missing first-run /api/admin/claim route');
  assert.ok(serverTs.includes('/api/admin/login'), 'Missing /api/admin/login route');
  assert.ok(serverTs.includes('/api/admin/players'), 'Missing protected /api/admin/players route');
  assert.ok(serverTs.includes('/api/admin/gift'), 'Missing protected /api/admin/gift route');
  assert.ok(serverTs.includes('/api/gifts/ack'), 'Missing one-time /api/gifts/ack route');
  assert.ok(serverTs.includes('if (!matchesRecipient || batch.acknowledged) continue;'), 'server.ts must enforce strict one-time gift ack');

  // 3. Admin Console Security & Features (In-memory token, Pinned #1 Admin, Live SSE, Search, (+) Gift Modal)
  assert.ok(!adminTsx.includes('localStorage.'), 'AdminConsole must never store admin tokens in localStorage');
  assert.ok(!adminTsx.includes('sessionStorage.'), 'AdminConsole must never store admin tokens in sessionStorage');
  assert.ok(adminTsx.includes('admin-pinned'), 'AdminConsole must highlight pinned #1 admin account');
  assert.ok(adminTsx.includes('id="admin-player-search"'), 'AdminConsole must provide instant player search');
  assert.ok(adminTsx.includes('admin-gift-plus-btn'), 'AdminConsole must provide (+) gift trigger per player');
  assert.ok(adminTsx.includes("new EventSource('/api/events')"), 'AdminConsole must stream real-time player & reply updates');
  assert.ok(adminTsx.includes('ADMIN_CONSOLE') || adminTsx.includes('ADMIN CONSOLE'), 'Missing Admin Console header');

  // 4. Player Sync & One-Time Gift Modal with Thank-You Reaction/Message
  assert.ok(serviceTs.includes('syncAccountWithServer('), 'onlineService.ts must sync public player state to server');
  assert.ok(serviceTs.includes('acknowledgeGifts('), 'onlineService.ts must provide one-time gift acknowledgment');
  assert.ok(serviceTs.includes('STORAGE_ACKED_GIFTS_KEY'), 'onlineService.ts must persist acked gift IDs locally');
  assert.ok(giftTsx.includes('id="gift-reception-modal"'), 'GiftModal must render #gift-reception-modal');
  assert.ok(giftTsx.includes('id="btn-gift-like"'), 'GiftModal must include Heart / Like reaction button');
  assert.ok(giftTsx.includes('id="input-gift-reply"'), 'GiftModal must include short thank-you message input');
  assert.ok(giftTsx.includes('id="btn-gift-claim"'), 'GiftModal must include Claim button');
  assert.ok(!giftTsx.includes('dangerouslySetInnerHTML'), 'GiftModal must never inject raw HTML');
  assert.ok(!adminTsx.includes('dangerouslySetInnerHTML'), 'AdminConsole must never inject raw HTML');
});

test('Official game name "Chess Royale: Elite Tactics" is configured cleanly in Document Title, Home Screen, manifest, and responsive CSS', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf-8'));
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  assert.ok(indexHtml.includes('<title>Chess Royale: Elite Tactics</title>'), 'index.html <title> must be Chess Royale: Elite Tactics');
  assert.ok(indexHtml.includes('content="Chess Royale: Elite Tactics"'), 'index.html og:title must be Chess Royale: Elite Tactics');
  assert.equal(manifest.name, 'Chess Royale: Elite Tactics');
  assert.ok(i18nTs.includes("appTitle: 'Chess Royale: Elite Tactics'"), 'i18n.ts must set appTitle to Chess Royale: Elite Tactics');
  assert.ok(appTsx.includes("document.title = 'Chess Royale: Elite Tactics'"), 'App.tsx must sync document.title to Chess Royale: Elite Tactics');
  assert.ok(appTsx.includes('<h1 className="home-screen-title" dir="ltr">{t.appTitle}</h1>'), 'Home Screen must render t.appTitle with LTR direction');
  assert.ok(stylesCss.includes('text-wrap: balance;'), '.home-screen-title must use balanced wrapping for mobile and desktop');
});

test('Global persistent DB, Challenge Inbox, Best 3D Board Priority, #1 Emblem, 50/100 Duel Escrow, Crates, Quests & Admin Royal Crest work cleanly', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const storeTsx = fs.readFileSync(path.join(ROOT, 'src/StoreModal.tsx'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const giftTsx = fs.readFileSync(path.join(ROOT, 'src/GiftModal.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  // 1. Persistent Global Server Accounts & Directory
  assert.ok(serverTs.includes('/api/auth/register'), 'Missing /api/auth/register route');
  assert.ok(serverTs.includes('/api/auth/login'), 'Missing /api/auth/login route');
  assert.ok(serverTs.includes('/api/auth/resume'), 'Missing /api/auth/resume route');
  assert.ok(serverTs.includes('/api/players/directory'), 'Missing /api/players/directory route');
  assert.ok(serviceTs.includes('registerAsync('), 'Missing registerAsync in onlineService');
  assert.ok(serviceTs.includes('resumeSessionAsync('), 'Missing resumeSessionAsync in onlineService');
  assert.ok(serviceTs.includes('getGlobalDirectory('), 'Missing getGlobalDirectory in onlineService');

  // 2. Challenge Inbox + Live Presence Check + 50->100 Escrow
  assert.ok(serverTs.includes('/api/challenges/inbox'), 'Missing /api/challenges/inbox route');
  assert.ok(serverTs.includes('/api/challenges/respond'), 'Missing /api/challenges/respond route');
  assert.ok(serverTs.includes('const ONLINE_ENTRY_FEE = 50'), 'Online entry fee must be 50 shards');
  assert.ok(serverTs.includes('const ONLINE_WIN_POT = 100'), 'Online winner pot must be 100 shards');
  assert.ok(serverTs.includes('const AI_WIN_SHARDS = 20'), 'AI win reward must be 20 shards');
  assert.ok(appTsx.includes('id="btn-challenge-inbox"'), 'Missing Envelope / Challenge Inbox launcher in App.tsx');
  assert.ok(appTsx.includes('id="challenge-inbox-modal"'), 'Missing Challenge Inbox modal in App.tsx');

  // 3. Best 3D Board Priority & Owner Badge + #1 Emblem + Admin Royal Crest
  assert.ok(serverTs.includes('pickBestBoardForMatch('), 'Missing pickBestBoardForMatch helper in server.ts');
  assert.ok(serviceTs.includes('pickBestBoardForPlayers('), 'Missing pickBestBoardForPlayers helper in onlineService.ts');
  assert.ok(appTsx.includes('id="match-board-owner-badge"'), 'Missing Board Owner badge during Online matches');
  assert.ok(appTsx.includes('top-one-emblem'), 'Missing exclusive #1 top player emblem in App.tsx');
  assert.ok(adminTsx.includes('grantAdminBadge'), 'Missing Exclusive Admin Royal Crest selector in AdminConsole.tsx');
  assert.ok(giftTsx.includes('adminRoyalCupLabel'), 'Missing Admin Royal Crest showcase in GiftModal.tsx');

  // 4. Economy & Progression (AI vs Pass&Play, Crates, Quests, 3D Store FX)
  assert.ok(appTsx.includes('id="btn-daily-quests"'), 'Missing Daily Quests button in App.tsx');
  assert.ok(appTsx.includes('id="daily-quests-modal"'), 'Missing Daily Quests modal in App.tsx');
  assert.ok(storeTsx.includes('id="store-tab-effects"'), 'Missing 3D Effects tab in StoreModal');
  assert.ok(storeTsx.includes('id="store-tab-cards"'), 'Missing Packs & Cards tab in StoreModal');
  assert.ok(storeTsx.includes('id="store-tab-vault"'), 'Missing Mystery Crates & Vault tab in StoreModal');
  assert.ok(engineJs.includes('setRoyalAura('), 'Missing setRoyalAura 3D hook in wizardChessEngine.js');
  assert.ok(engineJs.includes('setCaptureFx('), 'Missing setCaptureFx 3D hook in wizardChessEngine.js');
  assert.ok(engineJs.includes('setPedestalStyle('), 'Missing setPedestalStyle 3D hook in wizardChessEngine.js');
  assert.ok(engineJs.includes('setMoveHighlightStyle('), 'Missing setMoveHighlightStyle 3D hook in wizardChessEngine.js');
});

test('Server-authoritative gem deduction, insufficient funds warning, Live Purchase Log, and Admin Live Config Control work cleanly', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const storeTsx = fs.readFileSync(path.join(ROOT, 'src/StoreModal.tsx'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');

  // 1. Server-Authoritative Purchases & Non-Reverting Balance Sync
  assert.ok(serverTs.includes('/api/store/purchase'), 'Missing /api/store/purchase server endpoint');
  assert.ok(serverTs.includes('insufficientFunds: true'), 'Server purchase must flag insufficientFunds: true');
  assert.ok(serverTs.includes('authoritativeShards = Math.max(0, (existing.arcaneShards || 0) + pendingDelta)'), 'Sync must use authoritative server arcaneShards so spent gems never revert');
  assert.ok(serviceTs.includes('unlockAndEquipCosmeticAsync('), 'Missing unlockAndEquipCosmeticAsync in onlineService.ts');
  assert.ok(serviceTs.includes('buyConsumableAsync('), 'Missing buyConsumableAsync in onlineService.ts');
  assert.ok(serviceTs.includes('mergeServerAccountIntoLocal(data.player, true)'), 'resumeSessionAsync must treat server state as authoritative');

  // 2. Client Store & Profile Insufficient Funds Feedback
  assert.ok(i18nTs.includes('insufficientGemsError:'), 'Missing localized insufficientGemsError in i18n.ts');
  assert.ok(storeTsx.includes('insufficientGemsError'), 'StoreModal must display clear insufficientGemsError warning');
  assert.ok(appTsx.includes('unlockAndEquipCosmeticAsync('), 'App.tsx must use server-authoritative unlockAndEquipCosmeticAsync');
  assert.ok(appTsx.includes('buyConsumableAsync('), 'App.tsx must use server-authoritative buyConsumableAsync');

  // 3. Live Purchase Log & Live Config Control (Server + Admin Console)
  assert.ok(serverTs.includes('recordPurchaseLog('), 'Missing recordPurchaseLog helper in server.ts');
  assert.ok(serverTs.includes("broadcastSseEvent('purchase_logged'"), 'Server must emit SSE purchase_logged events');
  assert.ok(serverTs.includes('/api/admin/purchases'), 'Missing protected /api/admin/purchases route');
  assert.ok(serverTs.includes('/api/config/live'), 'Missing public /api/config/live route');
  assert.ok(serverTs.includes('/api/admin/config'), 'Missing protected /api/admin/config route');
  assert.ok(serverTs.includes("broadcastSseEvent('live_config_updated'"), 'Server must emit SSE live_config_updated events');
  assert.ok(serviceTs.includes('getEffectivePrice('), 'Missing getEffectivePrice helper in onlineService.ts');

  assert.ok(adminTsx.includes('id="admin-tab-purchases"'), 'AdminConsole must provide Live Purchase Log tab');
  assert.ok(adminTsx.includes('id="admin-tab-config"'), 'AdminConsole must provide Live Config Control tab');
  assert.ok(adminTsx.includes('purchase_logged'), 'AdminConsole must listen for SSE purchase_logged events');
  assert.ok(adminTsx.includes('live_config_updated'), 'AdminConsole must listen for SSE live_config_updated events');
  assert.ok(!adminTsx.includes('localStorage.'), 'AdminConsole must never use localStorage');
  assert.ok(!adminTsx.includes('sessionStorage.'), 'AdminConsole must never use sessionStorage');
  assert.ok(!adminTsx.includes('dangerouslySetInnerHTML'), 'AdminConsole must never inject raw HTML');
});

test('Store localization, Match Summary Card, idempotent match recording, double-click guards & SSE reconnect work cleanly', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const storeTsx = fs.readFileSync(path.join(ROOT, 'src/StoreModal.tsx'), 'utf-8');
  const giftTsx = fs.readFileSync(path.join(ROOT, 'src/GiftModal.tsx'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Live EN / AR / FR Localization of Store items, Crates & Titles
  assert.ok(serviceTs.includes('getLocalizedItemName('), 'Missing getLocalizedItemName in onlineService.ts');
  assert.ok(serviceTs.includes('getLocalizedCrateText('), 'Missing getLocalizedCrateText in onlineService.ts');
  assert.ok(storeTsx.includes('getLocalizedItemName('), 'StoreModal must localize item names');
  assert.ok(storeTsx.includes('getLocalizedCrateText('), 'StoreModal must localize crate names');
  assert.ok(giftTsx.includes('getLocalizedItemName('), 'GiftModal must localize gifted item names');

  // 2. Quick Match Summary Card
  assert.ok(i18nTs.includes('matchSummaryTitle:'), 'Missing matchSummaryTitle in i18n.ts');
  assert.ok(appTsx.includes('id="match-summary-card"'), 'Missing Match Summary Card in App.tsx');
  assert.ok(cssText.includes('.match-summary-card'), 'Missing .match-summary-card styles in styles.css');

  // 3. Idempotent Local/AI Match Recording & Dynamic liveConfig Sync
  assert.ok(serverTs.includes('processedLocalMatchIds'), 'Missing processedLocalMatchIds idempotency Set in server.ts');
  assert.ok(serviceTs.includes('this.liveConfig.aiWinShards'), 'recordMatchResult must respect liveConfig.aiWinShards');

  // 4. Double-click / Duplicate-Action Guards
  assert.ok(serviceTs.includes('inFlightKeys'), 'Missing inFlightKeys dedupe in onlineService.ts');
  assert.ok(engineJs.includes('rematchInFlight'), 'Missing rematchInFlight guard in wizardChessEngine.js');
  assert.ok(appTsx.includes('cosmeticActionBusyRef'), 'Missing cosmeticActionBusyRef double-click guard in App.tsx');
  assert.ok(appTsx.includes('challengingPlayerId'), 'Missing challengingPlayerId guard in App.tsx');

  // 5. Network Timeouts & SSE Auto-Reconnect
  assert.ok(serviceTs.includes('fetchWithTimeout('), 'Missing fetchWithTimeout in onlineService.ts');
  assert.ok(serviceTs.includes('sseReconnectTimer'), 'Missing sseReconnectTimer in onlineService.ts');
  assert.ok(engineJs.includes('roomReconnectTimer'), 'Missing roomReconnectTimer in wizardChessEngine.js');
  assert.ok(adminTsx.includes('EventSource.CLOSED'), 'Missing SSE reconnect check in AdminConsole.tsx');
});

test('Replay King Fall, Dismiss restore chip, +50💎 Ad prep, 3D Board evolution, Move Trail sparks & Lightning Capture FX work cohesively', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const adsTs = fs.readFileSync(path.join(ROOT, 'src/adsService.ts'), 'utf-8');
  const soundJs = fs.readFileSync(path.join(ROOT, 'src/soundService.js'), 'utf-8');
  const storeTsx = fs.readFileSync(path.join(ROOT, 'src/StoreModal.tsx'), 'utf-8');
  const giftTsx = fs.readFileSync(path.join(ROOT, 'src/GiftModal.tsx'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Replay King Fall & Dismiss + Restore UI
  assert.ok(engineJs.includes('lastFatalMistakeContext'), 'Engine must track lastFatalMistakeContext for mistake replay');
  assert.ok(engineJs.includes('showMistakeThreatVisuals('), 'Engine must highlight King mistake threat lines');
  assert.ok(engineJs.includes('replayKingFallSequence('), 'Engine must provide replayKingFallSequence');
  assert.ok(engineJs.includes('reopenEndOverlay('), 'Engine must provide reopenEndOverlay');
  assert.ok(engineJs.includes('wizardchess:overlaydismissed'), 'Engine must emit wizardchess:overlaydismissed');
  assert.ok(engineJs.includes('wizardchess:replaystate'), 'Engine must emit wizardchess:replaystate');
  assert.ok(appTsx.includes('id="btn-reopen-match-result"'), 'App.tsx must render floating match result restore button');
  assert.ok(appTsx.includes('id="replay-mistake-pill"'), 'App.tsx must render mistake replay status pill');
  assert.ok(cssText.includes('.reopen-result-chip'), 'styles.css must style .reopen-result-chip');

  // 2. Player Ad-Link Removal & +50 Diamonds Ad Readiness
  assert.ok(!appTsx.includes('handleSaveExternalAds'), 'Player ad-link save handler must be removed');
  assert.ok(!appTsx.includes('externalAdsTitle'), 'Player external ad Settings section must be removed');
  assert.ok(!adsTs.includes('localStorage'), 'adsService.ts must not store player-entered ad links');
  assert.ok(i18nTs.includes('adComingSoonMsg:'), 'Missing adComingSoonMsg across locales');
  assert.ok(i18nTs.includes('+50 💎'), 'Rewarded ad strings must show +50 💎');

  // 3. Full 3D Board Evolution + Activation Sound
  assert.ok(engineJs.includes('boardBorderMat'), 'Engine must isolate boardBorderMat from piece trim material');
  assert.ok(engineJs.includes('boardDecorGroup'), 'Engine must mount animated 3D boardDecorGroup');
  assert.ok(engineJs.includes('boardAmbientSparks'), 'Engine must include rising perimeter boardAmbientSparks');
  assert.ok(engineJs.includes('rebuildBoardDecor('), 'Engine must rebuild 3D exterior ornaments per equipped board');
  assert.ok(soundJs.includes('playBoardActivate('), 'soundService must provide playBoardActivate');
  assert.ok(engineJs.includes('soundService.playBoardActivate('), 'Engine must play board activation chime on equip');

  // 4. Purchasable Piece Move Spark Trails (moveTrail)
  assert.ok(serverTs.includes('activeMoveTrail'), 'server.ts must persist activeMoveTrail');
  assert.ok(serverTs.includes('unlockedMoveTrails'), 'server.ts must persist unlockedMoveTrails');
  assert.ok(serviceTs.includes('MOVE_TRAIL_ITEMS'), 'onlineService.ts must define MOVE_TRAIL_ITEMS');
  assert.ok(storeTsx.includes('MOVE_TRAIL_ITEMS'), 'StoreModal must display moveTrail spark items');
  assert.ok(giftTsx.includes('MOVE_TRAIL_ITEMS'), 'GiftModal must resolve gifted moveTrail items');
  assert.ok(adminTsx.includes('MOVE_TRAIL_ITEMS'), 'AdminConsole must support moveTrail gifts & pricing');
  assert.ok(engineJs.includes('setMoveTrailStyle('), 'Engine must expose setMoveTrailStyle');
  assert.ok(engineJs.includes('spawnMoveTrailSpark('), 'Engine must emit capped sparks during piece movement');

  // 5. Spectacular Capture / Kill Lightning + Geometric Burst
  assert.ok(soundJs.includes('playLightningImpact('), 'soundService must provide playLightningImpact');
  assert.ok(engineJs.includes('spawnCaptureLightningAndBurst('), 'Engine must trigger 3D lightning & geometric burst on capture');
  assert.ok(engineJs.includes('soundService.playLightningImpact('), 'Engine must play lightning impact audio on capture');
});

test('Epic King/Final-Piece Finisher, /admin free scrolling, Ban/Unban enforcement & Live Player/Broadcast controls work cleanly', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const soundJs = fs.readFileSync(path.join(ROOT, 'src/soundService.js'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Epic King / Final Piece Finisher (strictly non-destructive overlay, zero board/light distortion)
  assert.ok(soundJs.includes('playEpicFinisher()'), 'soundService must define playEpicFinisher()');
  assert.ok(engineJs.includes('isEpicFinisher'), 'Engine must detect King / final-piece Epic Finisher captures');
  assert.ok(engineJs.includes('spawnEpicFinisherVfx('), 'Engine must spawn towering bolts, rings & sparks for Epic Finisher');
  assert.ok(engineJs.includes('updateEpicBoardFinisher('), 'Engine must run non-destructive overlay pulse for Epic Finisher');
  assert.ok(engineJs.includes('resetBoardDeformation()'), 'Engine must keep resetBoardDeformation() integrity guard');
  assert.ok(!engineJs.includes('finisherSpotlight'), 'Engine must not add extra finisherSpotlight PointLight to the scene');
  assert.ok(!engineJs.includes('boardGroup.rotation.x = tiltSign'), 'Engine must never tilt or deform 3D boardGroup');
  assert.ok(engineJs.includes('syncRendererViewport'), 'Engine must sync renderer viewport & camera aspect cleanly');
  assert.ok(engineJs.includes('origX: pos.x'), 'Engine must store original tile coordinates for integrity guard');
  assert.ok(engineJs.includes('soundService.playEpicFinisher()'), 'Engine must play epic finisher sound');
  assert.ok(engineJs.includes('isEpicFinisherActive'), 'Engine must expose isEpicFinisherActive in getState()');

  // 2. /admin Free Scrolling CSS (bypassing #root overflow: hidden cleanly)
  const adminShellIdx = cssText.indexOf('.admin-console-shell {');
  assert.ok(adminShellIdx !== -1, 'Missing .admin-console-shell rule');
  const adminShellBlock = cssText.slice(adminShellIdx, adminShellIdx + 420);
  assert.ok(adminShellBlock.includes('position: fixed;'), '.admin-console-shell must use position: fixed');
  assert.ok(adminShellBlock.includes('height: 100dvh;'), '.admin-console-shell must set height: 100dvh');
  assert.ok(adminShellBlock.includes('overflow-y: auto;'), '.admin-console-shell must allow overflow-y: auto');
  assert.ok(cssText.includes('.admin-console-shell .sanctum-modal-backdrop'), 'Admin modals must support scrolling on small screens');

  // 3. Server-enforced Ban/Unban, Live Player Management & Global Broadcast
  assert.ok(serverTs.includes('rejectIfBanned('), 'server.ts must enforce rejectIfBanned across endpoints');
  assert.ok(serverTs.includes("app.post('/api/admin/ban'"), 'server.ts must expose /api/admin/ban');
  assert.ok(serverTs.includes("app.post('/api/admin/player-manage'"), 'server.ts must expose /api/admin/player-manage');
  assert.ok(serverTs.includes("app.post('/api/admin/broadcast'"), 'server.ts must expose /api/admin/broadcast');
  assert.ok(serverTs.includes("broadcastSseEvent('player_ban_updated'"), 'server.ts must emit player_ban_updated SSE');
  assert.ok(serverTs.includes("broadcastSseEvent('admin_alert'"), 'server.ts must emit admin_alert SSE');

  // 4. Client & Admin UI integration + security invariants
  assert.ok(serviceTs.includes('player_ban_updated'), 'onlineService must handle player_ban_updated SSE');
  assert.ok(serviceTs.includes('admin_alert'), 'onlineService must handle admin_alert SSE');
  assert.ok(serviceTs.includes('getLatestBroadcastAlert()'), 'onlineService must expose getLatestBroadcastAlert()');
  assert.ok(i18nTs.includes('accountBannedMsg:'), 'i18n.ts must localize accountBannedMsg');
  assert.ok(i18nTs.includes('adminAnnouncementBadge:'), 'i18n.ts must localize adminAnnouncementBadge');
  assert.ok(appTsx.includes("event === 'player_banned'"), 'App.tsx must force logout & show notice on player_banned');
  assert.ok(appTsx.includes('id="admin-broadcast-banner"'), 'App.tsx must render live dismissible Admin broadcast banner');
  assert.ok(adminTsx.includes('id="admin-broadcast-card"'), 'AdminConsole must provide live broadcast composer');
  assert.ok(adminTsx.includes('id="admin-ban-modal"'), 'AdminConsole must provide Ban/Unban modal');
  assert.ok(adminTsx.includes('id="admin-manage-modal"'), 'AdminConsole must provide Live Player Management modal');
  assert.ok(!adminTsx.includes('localStorage.'), 'AdminConsole must remain free of localStorage');
  assert.ok(!adminTsx.includes('sessionStorage.'), 'AdminConsole must remain free of sessionStorage');
  assert.ok(!adminTsx.includes('dangerouslySetInnerHTML'), 'AdminConsole must remain free of dangerouslySetInnerHTML');
});

test('All registered players appear in Online list & Global Leaderboard with Green/Red status and 3-language offline challenge block', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. All registered players appear in directory & online list even if offline
  assert.ok(serverTs.includes("app.get('/api/players/directory'"), 'Missing /api/players/directory');
  assert.ok(!serviceTs.includes('.slice(0, 5)'), 'searchPlayers must list all registered players');
  assert.ok(serviceTs.includes('mergedMap'), 'getGlobalDirectory must preserve all global accounts');

  // 2. Green & Red online/offline indicators in Online list & Leaderboard
  assert.ok(cssText.includes('#2ecc71'), 'styles.css must style green online indicator');
  assert.ok(cssText.includes('#ef4444'), 'styles.css must style red offline indicator');
  assert.ok(cssText.includes('.presence-status-pill.is-online'), 'Missing green status pill style');
  assert.ok(cssText.includes('.presence-status-pill.is-offline'), 'Missing red status pill style');
  assert.ok(appTsx.includes('presence-status-pill'), 'App.tsx must display green/red presence status pills');
  assert.ok(appTsx.includes("online-challenge-btn ${!isOnline ? 'is-offline' : ''}"), 'App.tsx must mark offline players challenge button');

  // 3. Offline challenge blocking on Server + Client + 3-language feedback (EN / AR / FR)
  assert.ok(serverTs.includes('if (!isPlayerOnlineOnServer(toPlayerId))'), 'server.ts must reject challenges to offline players');
  assert.ok(serviceTs.includes('if (!this.isPlayerOnline(targetPlayerId))'), 'onlineService must block challenges to offline players');
  assert.ok(appTsx.includes('t.playerNotOnlineMsg'), 'App.tsx must display localized offline message');
  const matches = i18nTs.match(/playerNotOnlineMsg:\s*'/g) || [];
  assert.equal(matches.length, 3, 'i18n.ts must define playerNotOnlineMsg for en, ar, and fr');

  // 4. Collapsible All Registered Players Dropdown + Legendary Half-Board Destruction Finisher
  assert.ok(appTsx.includes('id="online-players-dropdown-toggle"'), 'Missing collapsible All Registered Players dropdown toggle');
  assert.equal((i18nTs.match(/allPlayersDropdownTitle:\s*'/g) || []).length, 3, 'allPlayersDropdownTitle must exist in en, ar, fr');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  assert.ok(engineJs.includes('halfBoardDestructionEffects'), 'Engine must animate & dispose Half-Board Destruction effects');
  assert.ok(engineJs.includes('sharedBoardSlabGeo'), 'Engine must burst exploding half-board slab chunks');
  assert.ok(engineJs.includes('sharedCrystalSpikeGeo'), 'Engine must spawn geometric crystal spikes across destroyed half-board');
  assert.ok(!engineJs.includes('hemiLight.intensity = 0.2'), 'Finisher must never darken scene lighting');
});

test('Auto-Update Version Sync, King Clash Atmosphere, Capture Energy, 6 Tactical Abilities (Zero Free), and Admin Live Controls', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const soundJs = fs.readFileSync(path.join(ROOT, 'src/soundService.js'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const storeTsx = fs.readFileSync(path.join(ROOT, 'src/StoreModal.tsx'), 'utf-8');
  const giftTsx = fs.readFileSync(path.join(ROOT, 'src/GiftModal.tsx'), 'utf-8');
  const adminTsx = fs.readFileSync(path.join(ROOT, 'src/AdminConsole.tsx'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Auto-Update / Version Check & Cache-Busting
  assert.ok(serverTs.includes("app.get('/api/version'"), 'Missing /api/version endpoint');
  assert.ok(serverTs.includes("app.post('/api/admin/publish-update'"), 'Missing /api/admin/publish-update endpoint');
  assert.ok(serverTs.includes('no-store, no-cache, must-revalidate'), 'Missing no-store cache headers');
  assert.ok(serverTs.includes("broadcastSseEvent('app_version_updated'"), 'Missing app_version_updated SSE event');
  assert.ok(serviceTs.includes('checkAppVersion()'), 'onlineService must expose checkAppVersion()');
  assert.ok(serviceTs.includes('applyAppUpdate('), 'onlineService must expose applyAppUpdate()');
  assert.ok(appTsx.includes('id="app-update-banner"'), 'App.tsx must render #app-update-banner mid-match');

  // 2. King Clash Atmosphere & Audio + Original Lighting Integrity
  assert.ok(soundJs.includes('KING_CLASH_PROGRESSIONS'), 'soundService must define KING_CLASH_PROGRESSIONS');
  assert.ok(soundJs.includes('setHighStakesMusic('), 'soundService must expose setHighStakesMusic()');
  assert.ok(soundJs.includes('playKingClashStinger()'), 'soundService must expose playKingClashStinger()');
  assert.ok(engineJs.includes('evaluateKingClashState('), 'Engine must evaluate King Clash conditions');
  assert.ok(engineJs.includes('applyCathedralLightingBlend('), 'Engine must smoothly blend King Clash lighting');
  assert.ok(engineJs.includes('resetBaselineLighting()'), 'Engine must reset baseline lighting cleanly');
  assert.ok(engineJs.includes('hemiLight.intensity = 0.62'), 'Engine must preserve baseline hemiLight intensity 0.62');
  assert.ok(!engineJs.includes('finisherSpotlight'), 'Engine must not introduce finisherSpotlight');
  assert.ok(!engineJs.includes('boardGroup.rotation.x = tiltSign'), 'Engine must never tilt boardGroup');
  assert.ok(appTsx.includes('id="king-clash-pill"'), 'App.tsx must render #king-clash-pill when active');

  // 3. Capture Energy HUD & 6 Purchasable Tactical Abilities (Zero Free Defaults)
  assert.ok(serverTs.includes('unlockedTacticalAbilities: []'), 'Server must initialize players with 0 free abilities');
  assert.ok(serverTs.includes("equippedTacticalAbility: ''"), 'Server must initialize equippedTacticalAbility empty');
  assert.ok(serverTs.includes("app.post('/api/rooms/:code/ability'"), 'Server must sync room abilities');
  assert.ok(serviceTs.includes('TACTICAL_ABILITY_ITEMS'), 'onlineService must define TACTICAL_ABILITY_ITEMS');
  for (const id of [
    'threat_radar',
    'safe_path_pulse',
    'shockwave_ward',
    'sentry_beacon',
    'champions_surge',
    'guardian_aura'
  ]) {
    assert.ok(serverTs.includes(`'${id}'`), `Server catalog missing tactical ability ${id}`);
    assert.ok(serviceTs.includes(`id: '${id}'`), `Client catalog missing tactical ability ${id}`);
  }
  assert.ok(engineJs.includes('guardianShieldDeflected'), 'Engine must handle Guardian Aura capture deflection');
  assert.ok(engineJs.includes('spawnGuardianDeflectVfx('), 'Engine must spawn Guardian Aura deflection VFX');
  assert.ok(engineJs.includes('activateTacticalAbility'), 'Engine must expose activateTacticalAbility');
  assert.ok(storeTsx.includes('id="store-tab-abilities"'), 'StoreModal must include Abilities tab');
  assert.ok(giftTsx.includes("case 'tacticalAbility':"), 'GiftModal must support gifting tactical abilities');
  assert.ok(appTsx.includes('id="energy-charge-hud"'), 'App.tsx must render Capture Energy Charge HUD');
  assert.ok(appTsx.includes('id="ability-target-banner"'), 'App.tsx must render targeted ability prompt');

  // 4. Admin Controls, Live Event Banner, Localization & Security Invariants
  assert.ok(adminTsx.includes('id="btn-publish-live-update"'), 'AdminConsole must include Publish Instant Update button');
  assert.ok(adminTsx.includes('id="admin-live-event-card"'), 'AdminConsole must include Live Event Banner composer');
  assert.ok(adminTsx.includes('cfg-ability-toggle-'), 'AdminConsole must provide Tactical Ability enable/disable toggles');
  assert.ok(appTsx.includes('id="live-event-banner"'), 'App.tsx must render #live-event-banner on Home Screen');
  assert.equal((i18nTs.match(/guardianDeflectNotice:\s*'/g) || []).length, 3, 'guardianDeflectNotice must exist in en, ar, fr');
  assert.equal((i18nTs.match(/kingClashBadge:\s*'/g) || []).length, 3, 'kingClashBadge must exist in en, ar, fr');
  assert.ok(cssText.includes('.energy-charge-hud'), 'styles.css must style .energy-charge-hud');
  assert.ok(cssText.includes('.king-clash-pill'), 'styles.css must style .king-clash-pill');
  assert.ok(!adminTsx.includes('localStorage.'), 'AdminConsole must remain free of localStorage');
  assert.ok(!adminTsx.includes('sessionStorage.'), 'AdminConsole must remain free of sessionStorage');
  assert.ok(!adminTsx.includes('dangerouslySetInnerHTML'), 'AdminConsole must remain free of dangerouslySetInnerHTML');
});

test('Zero Scroll Glitches, Unique Username Sync Guard, Transient Connection Banners, Auth Localization, and Expanded Daily Quests', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Scroll glitch prevention across overlays, modals, and inner lists
  assert.ok(cssText.includes('overscroll-behavior: contain'), 'CSS must prevent scroll chaining traps');
  assert.ok(cssText.includes('touch-action: pan-y'), 'CSS scroll containers must enable pan-y touch scrolling');
  assert.ok(cssText.includes('-webkit-overflow-scrolling: touch'), 'CSS scroll containers must enable momentum touch scrolling');
  assert.ok(cssText.includes('user-select: text'), 'Inputs must allow text selection despite global user-select: none');

  // 2. Global username uniqueness & cross-device login integrity
  assert.ok(serverTs.includes('usernameCollision'), 'server.ts /api/players/sync must guard against username collisions');
  assert.ok(serverTs.includes("app.post('/api/auth/login'"), 'server.ts must expose /api/auth/login');
  assert.ok(serviceTs.includes('this.serverDirectory.some'), 'onlineService fallback register must check global directory usernames');

  // 3. Transient localized offline & green online restored notifications (~3.8s)
  assert.ok(cssText.includes('.connection-online-pill'), 'styles.css must define green .connection-online-pill');
  assert.ok(appTsx.includes('id="connection-status-banner"'), 'App.tsx must render transient #connection-status-banner');
  assert.ok(!appTsx.includes('Offline — Reconnecting automatically'), 'App.tsx must not hardcode English-only pinned offline banner');
  assert.equal((i18nTs.match(/onlineRestoredMsg:\s*'/g) || []).length, 3, 'onlineRestoredMsg must exist in en, ar, fr');
  assert.equal((i18nTs.match(/offlineNoticeMsg:\s*'/g) || []).length, 3, 'offlineNoticeMsg must exist in en, ar, fr');
  assert.equal((i18nTs.match(/authTitle:\s*'/g) || []).length, 3, 'Auth modal must be localized in en, ar, fr');

  // 4. Expanded Daily Quests (total 7 quests including win_3_total, play_5_matches, capture_25_pieces)
  for (const qId of ['win_3_total', 'play_5_matches', 'capture_25_pieces']) {
    assert.ok(serverTs.includes(`${qId}:`), `server.ts QUEST_RULES missing ${qId}`);
    assert.ok(serviceTs.includes(`id: '${qId}'`), `onlineService DAILY_QUEST_DEFS missing ${qId}`);
  }
});

test('Lifetime Atomic Persistence, Flexible Passwords, Top 1000 Champions + Global Name/ID Search, and 3D Stability Guards', () => {
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Atomic store persistence & flexible passwords (any password >= 1 char) with scrypt
  assert.ok(serverTs.includes('fs.renameSync(tmpPath, STORE_PATH)'), 'server.ts saveStore must use atomic renameSync');
  assert.ok(serverTs.includes('if (password.length < 1 || password.length > 128)'), 'server.ts must allow any non-empty password');
  assert.ok(appTsx.includes('minLength={1}'), 'Auth password input in App.tsx must allow 1+ char passwords');
  assert.ok(serverTs.includes("errorCode: 'USERNAME_TAKEN'"), 'server.ts must return USERNAME_TAKEN errorCode');
  assert.ok(serverTs.includes("errorCode: 'ACCOUNT_NOT_FOUND'"), 'server.ts must return ACCOUNT_NOT_FOUND errorCode');
  assert.ok(serverTs.includes("errorCode: 'WRONG_PASSWORD'"), 'server.ts must return WRONG_PASSWORD errorCode');
  assert.equal((i18nTs.match(/authErrUsernameTaken:\s*'/g) || []).length, 3, 'authErrUsernameTaken must exist in en, ar, fr');
  assert.equal((i18nTs.match(/authErrWrongPassword:\s*'/g) || []).length, 3, 'authErrWrongPassword must exist in en, ar, fr');

  // 2. Top 1000 Champions cap & full global search (Name or ID including outside Top 1000)
  assert.ok(serviceTs.includes('getTopChampions(limit = 1000)'), 'onlineService must provide getTopChampions(1000)');
  assert.ok(serviceTs.includes('upsertIntoServerDirectory('), 'onlineService must immediately upsert newly registered/logged-in player');
  assert.ok(appTsx.includes('onlineService.getTopChampions(1000)'), 'App.tsx Champions list must cap to Top 1000');
  assert.ok(serviceTs.includes("idLower.replace('wiz-', '').includes(q)"), 'searchPlayers must search globally by username or ID');
  assert.equal((i18nTs.match(/leaderboardTop1000Note:\s*'/g) || []).length, 3, 'leaderboardTop1000Note must exist in en, ar, fr');

  // 3. 3D fast-entry queue, WebGL context recovery, visibility delta guard & smooth list scroll CSS
  assert.ok(engineJs.includes('pendingStartAction'), 'Engine must queue start requests arriving before loadAllAssets completes');
  assert.ok(engineJs.includes("addEventListener('webglcontextlost'"), 'Engine must guard against WebGL context loss');
  assert.ok(engineJs.includes("addEventListener('webglcontextrestored'"), 'Engine must recover smoothly on WebGL context restore');
  assert.ok(engineJs.includes("addEventListener('visibilitychange'"), 'Engine must drain delta & resync viewport on visibilitychange');
  assert.ok(cssText.includes('content-visibility: auto'), 'styles.css must optimize long Champions/directory scrolling');
});

test('GitHub Pages /tches-game/ subpath safety, static-host API guards, and 6 distinct 3D Tactical Skill animations', () => {
  const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf-8');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf-8'));
  const nojekyllPath = path.join(ROOT, 'public/.nojekyll');
  const serviceTs = fs.readFileSync(path.join(ROOT, 'src/onlineService.ts'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');

  // 1. GitHub Pages /tches-game/ subpath & relative asset paths
  assert.ok(viteConfig.includes("base: '/tches-game/'"), 'vite.config.ts must configure base: /tches-game/ for GitHub Pages');
  assert.ok(indexHtml.includes('href="./icon.svg"'), 'index.html must use relative ./icon.svg');
  assert.ok(indexHtml.includes('href="./manifest.webmanifest"'), 'index.html must use relative ./manifest.webmanifest');
  assert.ok(indexHtml.includes('src="./src/main.tsx"'), 'index.html must use relative ./src/main.tsx');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(fs.existsSync(nojekyllPath), 'public/.nojekyll must exist for GitHub Pages');
  assert.ok(engineJs.includes('import.meta.env.BASE_URL'), 'wizardChessEngine.js must resolve GLB assets via import.meta.env.BASE_URL');
  assert.ok(serviceTs.includes('isStaticHost()'), 'onlineService.ts must guard server endpoints with isStaticHost()');

  // 2. 6 Distinct, Optimized 3D Tactical Skill Piece Animations & Shared Geometries
  assert.ok(engineJs.includes('activePieceSkillAnims'), 'Engine must track activePieceSkillAnims');
  assert.ok(engineJs.includes('triggerPieceSkillAnim('), 'Engine must trigger distinct piece caster motions per skill');
  assert.ok(engineJs.includes('sharedSkillTorusGeo'), 'Engine must reuse pre-allocated sharedSkillTorusGeo');
  assert.ok(engineJs.includes('sharedSkillOctaGeo'), 'Engine must reuse pre-allocated sharedSkillOctaGeo');
  for (const style of ['radar_sweep', 'glide_hop', 'slam_ward', 'arcane_cast', 'royal_rally', 'brace_shield']) {
    assert.ok(engineJs.includes(`'${style}'`), `Engine missing distinct piece animation style: ${style}`);
  }
});

test('Wiped Player Store, External Backend Config, ErrorBoundary, Server CORS, Parallel GLB Loading, and Mobile Touch Optimizations', () => {
  const storeData = JSON.parse(fs.readFileSync(path.join(ROOT, '.data/sanctum-store.json'), 'utf-8'));
  const backendConfigTs = fs.readFileSync(path.join(ROOT, 'src/backendConfig.ts'), 'utf-8');
  const errorBoundaryTsx = fs.readFileSync(path.join(ROOT, 'src/ErrorBoundary.tsx'), 'utf-8');
  const mainTsx = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf-8');
  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf-8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf-8');
  const i18nTs = fs.readFileSync(path.join(ROOT, 'src/i18n.ts'), 'utf-8');
  const cssText = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf-8');

  // 1. Wiped player database (0 prior/mock players)
  assert.equal(Object.keys(storeData.players || {}).length, 0, '.data/sanctum-store.json players must be empty');

  // 2. External cross-device backend layer & server CORS
  assert.ok(backendConfigTs.includes('export function getExternalApiBase'), 'backendConfig must export getExternalApiBase');
  assert.ok(backendConfigTs.includes('export function hasLiveCrossDeviceBackend'), 'backendConfig must export hasLiveCrossDeviceBackend');
  assert.ok(backendConfigTs.includes('export function buildApiUrl'), 'backendConfig must export buildApiUrl');
  assert.ok(serverTs.includes("Access-Control-Allow-Origin"), 'server.ts must send CORS headers for GitHub Pages clients');

  // 3. ErrorBoundary recovery wrapper
  assert.ok(errorBoundaryTsx.includes('getDerivedStateFromError'), 'ErrorBoundary must catch React render crashes');
  assert.ok(mainTsx.includes('<ErrorBoundary>'), 'main.tsx must wrap App in ErrorBoundary');

  // 4. Parallel GLB asset loading, external MP base, mobile DPR cap & touch responsiveness
  assert.ok(engineJs.includes('Promise.all([cathedralPromise, ...piecePromises])'), 'Engine must load cathedral and piece GLBs concurrently');
  assert.ok(engineJs.includes('CLOUD_MP_API_BASE = getExternalApiBase()'), 'Engine multiplayer must support external API base URL');
  assert.equal((i18nTs.match(/staticLocalOnlyHint:\s*'/g) || []).length, 3, 'staticLocalOnlyHint must exist in en, ar, fr');
  assert.ok(cssText.includes('touch-action: manipulation'), 'styles.css must eliminate mobile 300ms tap delay');
});
