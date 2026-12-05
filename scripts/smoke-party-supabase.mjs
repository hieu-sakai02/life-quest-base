// Smoke test tự động luồng MVP Tổ Đội trên Supabase thật (chỉ dùng anon key trong .env).
// Chạy: node scripts/smoke-party-supabase.mjs
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnv() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) {
    throw new Error('Không thấy file .env ở thư mục gốc. Chạy: Copy-Item .env.example .env');
  }
  const env = {};
  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Thiếu EXPO_PUBLIC_SUPABASE_URL hoặc EXPO_PUBLIC_SUPABASE_ANON_KEY trong .env');
  }
  // Mật khẩu tài khoản demo chỉ nằm trong .env (không commit) để repo public không lộ nó.
  const demoPass = env.LQ_DEMO_PASSWORD;
  if (!demoPass || demoPass.length < 6) {
    throw new Error('Thiếu LQ_DEMO_PASSWORD (ít nhất 6 ký tự) trong .env. Hỏi trưởng nhóm mật khẩu tài khoản demo.');
  }
  return { url, anonKey, demoPass };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAIL: ${msg}`);
}

let DEMO_PASS = ''; // đọc từ LQ_DEMO_PASSWORD trong .env ở main()
const ACCOUNTS = {
  A: { email: 'aifus-demo-a@example.com', name: 'Linh', classId: 'mage', avatarId: 'moon' },
  B: { email: 'aifus-demo-b@example.com', name: 'Minh', classId: 'warrior', avatarId: 'wolf' },
  E: { email: 'aifus-demo-e@example.com', name: 'Vy', classId: 'assassin', avatarId: 'stag' },
  C: { email: 'aifus-demo-c@example.com', name: 'Khanh', classId: 'ranger', avatarId: 'raven' },
};

function makeClient(url, anonKey) {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function ensureAccount(url, anonKey, acc) {
  const client = makeClient(url, anonKey);
  let signIn = await client.auth.signInWithPassword({ email: acc.email, password: DEMO_PASS });

  if (signIn.error) {
    const signUp = await client.auth.signUp({ email: acc.email, password: DEMO_PASS });
    if (signUp.error) {
      throw new Error(`Không tạo được tài khoản ${acc.email}: ${signUp.error.message}`);
    }
    if (!signUp.data.session) {
      signIn = await client.auth.signInWithPassword({ email: acc.email, password: DEMO_PASS });
      if (signIn.error) {
        throw new Error(
          `Đăng nhập ${acc.email} thất bại (${signIn.error.message}). Kiểm tra đã chạy migration auto_confirm_email_on_signup.sql chưa.`,
        );
      }
    }
  }

  const { data: userRes, error: userErr } = await client.auth.getUser();
  if (userErr || !userRes.user) {
    throw new Error(`Không lấy được user cho ${acc.email}`);
  }
  const userId = userRes.user.id;

  // Đảm bảo có sẵn player + character để đăng nhập vào app là vào thẳng Home
  const { error: pErr } = await client.from('players').upsert(
    { id: userId, display_name: acc.name, onboarding_completed: true },
    { onConflict: 'id' },
  );
  if (pErr) throw new Error(`Lỗi tạo player (${acc.email}): ${pErr.message}`);

  const { data: existingChar } = await client
    .from('characters')
    .select('id')
    .eq('player_id', userId)
    .maybeSingle();

  if (!existingChar) {
    const { error: cErr } = await client.from('characters').insert({
      player_id: userId,
      name: acc.name,
      class_id: acc.classId,
      avatar_id: acc.avatarId,
      level: 3,
      experience: 40,
      unspent_stat_points: 0,
      strength: 5,
      vitality: 5,
      intelligence: 5,
      agility: 5,
      wisdom: 5,
    });
    if (cErr) throw new Error(`Lỗi tạo character (${acc.email}): ${cErr.message}`);
  }

  const { error: eqErr } = await client.from('equipment').upsert(
    {
      player_id: userId,
      weapon_item_id: null,
      armor_item_id: null,
      accessory_item_id: null,
    },
    { onConflict: 'player_id', ignoreDuplicates: true },
  );
  if (eqErr) throw new Error(`Lỗi tạo equipment (${acc.email}): ${eqErr.message}`);

  return { client, userId };
}

async function main() {
  const { url, anonKey, demoPass } = loadEnv();
  DEMO_PASS = demoPass;
  console.log('Target Supabase:', url);

  const a = await ensureAccount(url, anonKey, ACCOUNTS.A);
  const b = await ensureAccount(url, anonKey, ACCOUNTS.B);
  const e = await ensureAccount(url, anonKey, ACCOUNTS.E);
  const c = await ensureAccount(url, anonKey, ACCOUNTS.C);
  console.log('OK   1. Đã sẵn sàng 4 tài khoản demo A, B, E (thành viên thứ 3), C (người ngoài)');

  // A tạo (hoặc dùng lại) tổ đội "IELTS 6.5" mục tiêu learning
  const { data: aParties, error: listErr } = await a.client
    .from('parties')
    .select('id, name')
    .eq('name', 'IELTS 6.5');
  if (listErr) {
    throw new Error(`Không đọc được bảng parties (${listErr.message}). Kiểm tra đã chạy migration de03_party.sql chưa.`);
  }

  let partyId = aParties?.[0]?.id;
  if (!partyId) {
    const { data, error } = await a.client.rpc('create_party', {
      p_name: 'IELTS 6.5',
      p_nickname: ACCOUNTS.A.name,
      p_goal_category: 'learning',
    });
    if (error) throw new Error(`create_party lỗi: ${error.message}`);
    partyId = data;
  }

  const { error: goalErr } = await a.client.rpc('set_weekly_goal', {
    p_party: partyId,
    p_goal: 25,
  });
  if (goalErr) throw new Error(`set_weekly_goal lỗi: ${goalErr.message}`);

  const { data: inviteCode, error: invErr } = await a.client.rpc('create_invite', {
    p_party: partyId,
  });
  if (invErr || !inviteCode) throw new Error(`create_invite lỗi: ${invErr?.message}`);
  console.log(`OK   2. A có tổ đội "IELTS 6.5" (mục tiêu 25) · Mã mời: ${inviteCode}`);

  // B và E tham gia bằng mã mời (E giúp sẵn sàng kịch bản Đồng lòng 3 người)
  const { data: joinedId, error: joinErr } = await b.client.rpc('join_party', {
    p_code: inviteCode,
    p_nickname: ACCOUNTS.B.name,
  });
  if (joinErr) throw new Error(`join_party (B) lỗi: ${joinErr.message}`);
  assert(joinedId === partyId, 'B vào sai partyId');

  const { data: eJoinedId, error: eJoinErr } = await e.client.rpc('join_party', {
    p_code: inviteCode,
    p_nickname: ACCOUNTS.E.name,
  });
  if (eJoinErr) throw new Error(`join_party (E) lỗi: ${eJoinErr.message}`);
  assert(eJoinedId === partyId, 'E vào sai partyId');
  console.log('OK   3. B và E tham gia tổ đội thành công bằng mã mời');

  // Lấy số của A trước khi làm quest
  const { data: boardBefore, error: bBeforeErr } = await b.client.rpc('get_party_board', {
    p_party: partyId,
  });
  if (bBeforeErr) throw new Error(`get_party_board (trước) lỗi: ${bBeforeErr.message}`);
  const aBefore = boardBefore.find((row) => row.user_id === a.userId);
  const beforeToday = aBefore?.today_done ?? 0;

  // A hoàn thành 1 quest Learning -> trigger tự ghi quest_progress_log + party_pings
  const questId = randomUUID();
  const { error: qErr } = await a.client.from('quests').insert({
    id: questId,
    player_id: a.userId,
    title: 'Ôn 30 từ vựng IELTS',
    description: 'Quest tạo tự động bởi smoke test',
    category: 'learning',
    difficulty: 'normal',
    status: 'completed',
    experience_reward: 60,
    gold_reward: 25,
    quest_type: 'side',
    recurrence: 'none',
    source: 'custom',
    completed_at: new Date().toISOString(),
  });
  if (qErr) throw new Error(`Insert quest lỗi: ${qErr.message}`);

  const { error: compErr } = await a.client.from('quest_completions').insert({
    player_id: a.userId,
    quest_id: questId,
    experience_awarded: 60,
    gold_awarded: 25,
    base_experience: 60,
    bonus_experience: 0,
    completed_at: new Date().toISOString(),
    quest_type: 'side',
    category: 'learning',
    period_key: null,
  });
  if (compErr) throw new Error(`Insert quest_completions lỗi: ${compErr.message}`);

  // B đọc lại board + overview
  const { data: boardAfter, error: bAfterErr } = await b.client.rpc('get_party_board', {
    p_party: partyId,
  });
  if (bAfterErr) throw new Error(`get_party_board (sau) lỗi: ${bAfterErr.message}`);
  const aAfter = boardAfter.find((row) => row.user_id === a.userId);
  assert(aAfter, 'B không thấy dòng của A');
  assert(
    aAfter.today_done === Math.min(beforeToday + 1, 10),
    `Số hôm nay của A chưa tăng đúng (trước=${beforeToday}, sau=${aAfter.today_done})`,
  );
  assert(aAfter.week_active_days >= 1 && aAfter.week_done >= 1, 'Số tuần của A chưa cập nhật');
  assert(aAfter.week_rank === 1, `A phải đứng hạng 1 (nhận được ${aAfter.week_rank})`);

  const { data: overviewRows, error: ovErr } = await b.client.rpc('get_party_overview', {
    p_party: partyId,
  });
  if (ovErr) throw new Error(`get_party_overview lỗi: ${ovErr.message}`);
  const overview = Array.isArray(overviewRows) ? overviewRows[0] : overviewRows;
  assert(overview.member_count >= 2 && overview.team_week_done >= 1, 'Overview tổ đội sai');
  console.log(
    `OK   4. A xong quest Learning -> B thấy ngay (hôm nay: ${aAfter.today_done}, tuần: ${aAfter.week_done}, hạng #${aAfter.week_rank}, tổng đội: ${overview.team_week_done}/${overview.weekly_goal})`,
  );

  // Kiểm tra các tính năng Plus (nếu đã chạy migration 20261204000000_de03_party_plus.sql)
  const { data: collectionRows, error: colErr } = await a.client.rpc('get_my_seasonal_collection', {
    p_season_key: null,
  });
  if (!colErr && Array.isArray(collectionRows)) {
    const unlocked = collectionRows.filter((item) => item.earned_at !== null).length;
    console.log(
      `OK   4b. Migration Plus hoạt động · Bộ sưu tập mùa của A: ${unlocked}/${collectionRows.length} vật phẩm`,
    );
  } else {
    console.log(
      'INFO 4b. Chưa chạy migration 20261204000000_de03_party_plus.sql trên Supabase này (MVP vẫn chạy bình thường).',
    );
  }

  // C (người ngoài) thử đọc dữ liệu tổ đội và bảng save của A -> phải bị chặn hết
  const { data: cParties } = await c.client.from('parties').select('id');
  assert((cParties ?? []).length === 0, 'LỖI BẢO MẬT: C đọc được bảng parties');

  const { data: cQuests } = await c.client.from('quests').select('id').eq('player_id', a.userId);
  assert((cQuests ?? []).length === 0, 'LỖI BẢO MẬT: C đọc được bảng quests của A');

  const { error: cBoardErr } = await c.client.rpc('get_party_board', { p_party: partyId });
  assert(cBoardErr && cBoardErr.message.includes('not_a_member'), 'LỖI BẢO MẬT: C gọi được get_party_board');
  console.log('OK   5. Tài khoản C (ngoài nhóm) bị RLS + RPC chặn hoàn toàn');

  console.log('\n=== SMOKE TEST SUPABASE THẬT: PASS 5/5 ===');
  console.log('Đưa thông tin này cho người test UI + chụp ảnh:');
  console.log(`  - Tài khoản A (trưởng nhóm): ${ACCOUNTS.A.email} / ${DEMO_PASS}`);
  console.log(`  - Tài khoản B (thành viên):  ${ACCOUNTS.B.email} / ${DEMO_PASS}`);
  console.log(`  - Tài khoản E (thành viên 3): ${ACCOUNTS.E.email} / ${DEMO_PASS}`);
  console.log(`  - Tài khoản C (người ngoài): ${ACCOUNTS.C.email} / ${DEMO_PASS}`);
  console.log(`  - Mã mời đang hoạt động:     ${inviteCode}`);
}

main().catch((err) => {
  console.error('FAIL:', err.message);
  process.exit(1);
});