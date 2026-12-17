const assert = require('assert');
const engine = require('./gameEngine');

// 1. Test 8-player Octagon Room Simulation
const room8 = engine.createRoom('TEST8', { id: 'p1', name: 'Minh' });
assert.strictEqual(room8.settings.maxPlayers, 4, 'Default room should be 4 players');
assert.strictEqual(room8.settings.horsesPerPlayer, 4, 'Default room should be 4 horses');
assert.strictEqual(engine.updateSettings(room8, { maxPlayers: 8, horsesPerPlayer: 3 }).ok, true);
for (let i = 2; i <= 8; i++) {
  assert.strictEqual(engine.addPlayerToRoom(room8, { id: `bot${i}`, isBot: true }).ok, true);
}
assert.strictEqual(engine.startGame(room8).ok, true);
for (let step = 0; step < 200 && room8.status === 'playing'; step++) {
  const cur = room8.players[room8.turnIndex];
  const roll = engine.rollDiceForCurrentPlayer(room8, cur.id);
  assert.strictEqual(roll.ok, true);
  if (!roll.autoPassed) {
    const horseId = engine.chooseBotMove(room8);
    assert.notStrictEqual(horseId, null);
    assert.strictEqual(engine.executeMove(room8, cur.id, horseId).ok, true);
  }
}

// 2. Test 4-player Classic 56-tile + 6-stair Standard VN Board: BLOCKING RULE (Không được vượt)
const room4 = engine.createRoom('TEST4', { id: 'p1', name: 'Đỏ', preferredColor: 'red' });
assert.strictEqual(room4.settings.diceCount, 1, '4-player room must default to 1 die');
assert.strictEqual(engine.updateSettings(room4, { maxPlayers: 4, horsesPerPlayer: 3, diceCount: 1, climbRule: 'step' }).ok, true);
assert.strictEqual(engine.addPlayerToRoom(room4, { id: 'p2', name: 'Xanh', preferredColor: 'blue' }).ok, true);
assert.strictEqual(engine.startGame(room4).ok, true);

const cfg4 = engine.getBoardConfig(room4.settings);
assert.strictEqual(cfg4.trackLen, 56, 'Standard VN 4P board must have exactly 56 outer track tiles');
assert.strictEqual(cfg4.homeSteps, 6, 'Standard VN 4P board must have exactly 6 home stairs (1..6)');

const p1 = room4.players[0]; // startOffset = 0
const p2 = room4.players[1]; // startOffset = 14

// 2a. Opponent standing 2 tiles ahead (global tile 14), p1 horse 0 at tile 12, rolls 5 -> MUST BE BLOCKED!
p1.horses[0].progress = 12;
p2.horses[0].progress = 0; // global tile 14 (2 steps ahead of p1's tile 12)
let moves = engine.computeValidMoves(room4, p1, [5]);
assert.strictEqual(moves.some((m) => m.horseId === 0), false, 'Cannot jump over opponent horse 2 tiles ahead');

// 2b. Exact roll 2 -> CAN land on opponent and KICK!
moves = engine.computeValidMoves(room4, p1, [2]);
const kickMove = moves.find((m) => m.horseId === 0);
assert.ok(kickMove && kickMove.willKick === true, 'Exact roll 2 should allow kicking opponent');

// 2c. Own horse standing 2 tiles ahead (progress 14), p1 horse 0 at 12, rolls 5 -> MUST BE BLOCKED!
p2.horses[0].progress = -1;
p1.horses[1].progress = 14;
moves = engine.computeValidMoves(room4, p1, [5]);
assert.strictEqual(moves.some((m) => m.horseId === 0), false, 'Cannot jump over own horse 2 tiles ahead');
// Exact roll 2 onto own horse -> ALSO BLOCKED!
moves = engine.computeValidMoves(room4, p1, [2]);
assert.strictEqual(moves.some((m) => m.horseId === 0), false, 'Cannot land on own horse');

// 3. Test DOOR ENTRY RULE (Đứng trước cửa chuồng progress 55 -> đổ 1..6 lên đúng bậc 1..6: progress 56..61)
p1.horses[0].progress = 55; // Door (trackLen - 1 = 55)
p1.horses[1].progress = -1;
p1.horses[2].progress = -1;
moves = engine.computeValidMoves(room4, p1, [4]);
const enter4 = moves.find((m) => m.horseId === 0);
assert.ok(enter4 && enter4.toProgress === 59, 'Rolling 4 at Door should land on stair 4 (progress 59)');

// Rolling 1 at Door -> stair 1 (progress 56)
moves = engine.computeValidMoves(room4, p1, [1]);
const enter1 = moves.find((m) => m.horseId === 0);
assert.ok(enter1 && enter1.toProgress === 56, 'Rolling 1 at Door should land on stair 1 (progress 56)');

// Blocked if own horse is already on stair 3 (progress 58) when rolling 5 from Door!
p1.horses[1].progress = 58; // stair 3
moves = engine.computeValidMoves(room4, p1, [5]);
assert.strictEqual(moves.some((m) => m.horseId === 0), false, 'Cannot jump over own horse on stair 3 when entering from Door');

// 4. Test CLIMBING INSIDE STAIRS: 'step' vs 'exact'
p1.horses[0].progress = 59; // stair 4
p1.horses[1].progress = -1;
// 'step' mode: at stair 4 (59), roll 1 -> stair 5 (60)
moves = engine.computeValidMoves(room4, p1, [1]);
const stepUp = moves.find((m) => m.horseId === 0);
assert.ok(stepUp && stepUp.toProgress === 60, 'In step mode, stair 4 + roll 1 -> stair 5');

// 'exact' mode: at stair 4 (59), roll 1 -> BLOCKED; roll 5 -> stair 5 (60)!
room4.settings.climbRule = 'exact';
moves = engine.computeValidMoves(room4, p1, [1]);
assert.strictEqual(moves.some((m) => m.horseId === 0), false, 'In exact mode, stair 4 + roll 1 must be blocked');
moves = engine.computeValidMoves(room4, p1, [5]);
const exactUp = moves.find((m) => m.horseId === 0);
assert.ok(exactUp && exactUp.toProgress === 60, 'In exact mode, stair 4 + roll 5 -> stair 5');

// 5. Test WIN CONDITION (3 horses occupying top 3 stairs: 4, 5, 6 -> progress 59, 60, 61)
p1.horses[0].progress = 61; // stair 6
p1.horses[1].progress = 60; // stair 5
p1.horses[2].progress = 55; // Door -> rolls 4 to stair 4 (59) -> WIN!
room4.turnIndex = 0;
room4.turnPhase = 'move';
room4.lastDice = [4];
room4.validMoves = engine.computeValidMoves(room4, p1, [4]);
const winRes = engine.executeMove(room4, 'p1', 2);
assert.strictEqual(winRes.ok, true);
assert.strictEqual(winRes.moveResult.gameOver, true);
assert.strictEqual(room4.status, 'finished');
assert.strictEqual(room4.winnerId, 'p1');

// 6. Test 2-DICE SOFT-LOCK FIX (1 tile away from Door -> rolling [1, 5] uses single die 1 to land on Door 55!)
const room2d = engine.createRoom('TEST2D', { id: 'p1', name: 'Đỏ', preferredColor: 'red' });
assert.strictEqual(engine.updateSettings(room2d, { maxPlayers: 4, horsesPerPlayer: 4, diceCount: 2 }).ok, true);
assert.strictEqual(engine.addPlayerToRoom(room2d, { id: 'p2', name: 'Xanh', preferredColor: 'blue' }).ok, true);
assert.strictEqual(engine.startGame(room2d).ok, true);
room2d.players[0].horses[0].progress = 54; // 1 tile before Door (55)
const moves2d = engine.computeValidMoves(room2d, room2d.players[0], [1, 5]);
const doorMove = moves2d.find((m) => m.horseId === 0);
assert.ok(doorMove && doorMove.toProgress === 55 && doorMove.steps === 1, 'With 2 dice [1,5], horse 1 tile before Door must use die 1 to land on Door');

// 7. Test PER-HORSE & STABLE SKIN SELECTION & IN-GAME LOCK
const roomSkin = engine.createRoom('SKINT', { id: 'p1', name: 'Đỏ', horseSkins: ['zeus', 'poseidon', 'default', 'pegasus'], stableSkin: 'ngoa_long' });
assert.deepStrictEqual(roomSkin.players[0].horseSkins, ['zeus', 'poseidon', 'default', 'pegasus']);
assert.strictEqual(roomSkin.players[0].stableSkin, 'ngoa_long');
// Editable in lobby (Greek & Tam Quốc skins + Stable skin):
assert.strictEqual(engine.updatePlayerSkins(roomSkin, 'p1', ['hades', 'ares', 'athena', 'apollo'], 'default').ok, true);
assert.deepStrictEqual(roomSkin.players[0].horseSkins, ['hades', 'ares', 'athena', 'apollo']);
assert.strictEqual(roomSkin.players[0].stableSkin, 'default');
assert.strictEqual(engine.updatePlayerSkins(roomSkin, 'p1', ['xichtho', 'khongminh', 'dichlo', 'tuyetanh'], 'ho_lao_quan').ok, true);
assert.strictEqual(roomSkin.players[0].stableSkin, 'ho_lao_quan');
assert.strictEqual(engine.updatePlayerSkins(roomSkin, 'p1', undefined, 'thuy_trai_xich_bich').ok, true);
assert.strictEqual(roomSkin.players[0].stableSkin, 'thuy_trai_xich_bich');
assert.strictEqual(engine.updatePlayerSkins(roomSkin, 'p1', undefined, 'dong_tuoc_dai').ok, true);
assert.strictEqual(roomSkin.players[0].stableSkin, 'dong_tuoc_dai');
assert.strictEqual(engine.updatePlayerSkins(roomSkin, 'p1', ['xichtho', 'khongminh', 'dichlo', 'tuyetanh'], 'ngoa_long').ok, true);
assert.deepStrictEqual(roomSkin.players[0].horseSkins, ['xichtho', 'khongminh', 'dichlo', 'tuyetanh']);
assert.strictEqual(roomSkin.players[0].stableSkin, 'ngoa_long');
assert.strictEqual(engine.addPlayerToRoom(roomSkin, { id: 'p2', name: 'Xanh', horseSkins: ['quancong', 'trieuvan', 'traohoang', 'nguachien'], stableSkin: 'invalid_stable' }).ok, true);
assert.deepStrictEqual(roomSkin.players[1].horseSkins, ['quancong', 'trieuvan', 'traohoang', 'nguachien']);
assert.strictEqual(roomSkin.players[1].stableSkin, 'default');
// Start game freezes each horse's individual skin & stable skin (and sorts clockwise by slot):
assert.strictEqual(engine.startGame(roomSkin).ok, true);
const startedP1 = roomSkin.players.find((p) => p.id === 'p1');
const startedP2 = roomSkin.players.find((p) => p.id === 'p2');
assert.deepStrictEqual(startedP1.horses.map((h) => h.skin), ['xichtho', 'khongminh', 'dichlo', 'tuyetanh']);
assert.strictEqual(engine.serializeRoom(roomSkin).players.find((p) => p.id === 'p1').stableSkin, 'ngoa_long');
assert.deepStrictEqual(startedP2.horses.map((h) => h.skin), ['quancong', 'trieuvan', 'traohoang', 'nguachien']);
// LOCKED once playing:
const blockedSkinRes = engine.updatePlayerSkins(roomSkin, 'p1', ['troy', 'troy', 'troy', 'troy'], 'default');
assert.strictEqual(blockedSkinRes.ok, false, 'Skin changes must be blocked once match starts');

// 8. Test LIGHTWEIGHT DELTA SERIALIZATION & STORE ROOM DELETION
for (let i = 0; i < 40; i++) {
  roomSkin.chat.push({ id: String(i), playerId: 'p1', name: 'Đỏ', text: 'Tin nhắn thử nghiệm tối ưu băng thông', time: Date.now() });
}
const deltaPayload = JSON.stringify(engine.serializeRoom(roomSkin, { includeChat: false }));
const fullPayload = JSON.stringify(engine.serializeRoom(roomSkin, { includeChat: true }));
assert.strictEqual(engine.serializeRoom(roomSkin).chat, undefined, 'Delta state must omit chat history');
assert.strictEqual(engine.serializeRoom(roomSkin, { includeChat: true }).chat.length, 25, 'Initial sync caps chat at 25 messages');
assert.ok(deltaPayload.length < fullPayload.length * 0.5, 'Delta state payload must be >50% smaller than full chat sync');

// 9. Test DEFAULT YELLOW STABLE POSITION, PRE-ENTRY COLOR PICKER, LOBBY SLOT SWAP & 4P DEFAULT 1-DIE
const roomDef = engine.createRoom('YLWT1', { id: 'hostY', name: 'Hoàng' });
assert.strictEqual(roomDef.settings.maxPlayers, 4);
assert.strictEqual(roomDef.settings.diceCount, 1, 'New 4P room must default to 1 die');
assert.strictEqual(roomDef.players[0].slot, 2, 'Default stable color/position must be Yellow (slot 2)');
assert.strictEqual(engine.serializeRoom(roomDef).players[0].meta.tetColor, 'yellow');

// Changing maxPlayers 4 -> 8 defaults diceCount to 2 and preserves Yellow; changing 8 -> 4 resets diceCount to 1!
assert.strictEqual(engine.updateSettings(roomDef, { maxPlayers: 8 }).ok, true);
assert.strictEqual(roomDef.settings.diceCount, 2);
assert.strictEqual(engine.serializeRoom(roomDef).players[0].meta.tetColor, 'yellow');
assert.strictEqual(engine.updateSettings(roomDef, { maxPlayers: 4 }).ok, true);
assert.strictEqual(roomDef.settings.diceCount, 1);
assert.strictEqual(roomDef.players[0].slot, 2);

// Joining player choosing Green -> slot 3; adding Bot -> fills slot 0; host can swap with Bot or empty slot 1, but not human slot 3!
assert.strictEqual(engine.addPlayerToRoom(roomDef, { id: 'pGreen', name: 'Lục', preferredColor: 'green' }).ok, true);
assert.strictEqual(roomDef.players.find((p) => p.id === 'pGreen').slot, 3);
assert.strictEqual(engine.addPlayerToRoom(roomDef, { id: 'botA', isBot: true }).ok, true);
assert.strictEqual(roomDef.players.find((p) => p.id === 'botA').slot, 0);
assert.strictEqual(engine.changePlayerSlot(roomDef, 'hostY', 3).ok, false, 'Cannot overwrite another human slot');
assert.strictEqual(engine.changePlayerSlot(roomDef, 'hostY', 0).ok, true, 'Can swap slot with Bot');
assert.strictEqual(roomDef.players.find((p) => p.id === 'botA').slot, 2);
assert.strictEqual(engine.changePlayerSlot(roomDef, 'hostY', 2).ok, true, 'Swap back to Yellow slot 2');
assert.strictEqual(engine.startGame(roomDef).ok, true);
assert.strictEqual(roomDef.players[roomDef.turnIndex].id, 'hostY', 'Host seated at Yellow slot 2 still rolls first when match starts');

const store = require('./redisStore');
(async () => {
  await store.save(roomSkin);
  assert.strictEqual(store.listCodes().includes('SKINT'), true);
  await store.delete('SKINT');
  assert.strictEqual(store.listCodes().includes('SKINT'), false);
  assert.strictEqual(await store.get('SKINT'), null);
  console.log('✅ All authentic 56-tile + 6-stair Cờ Cá Ngựa, 17 Skins & Lightweight Room Cleanup tests passed!');
})();
