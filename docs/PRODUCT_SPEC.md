# LifeQuest product scope

LifeQuest is a single-player companion for personal effort. A person turns real activities into quests. Completing a quest grants experience and gold, and the character advances through levels, attributes, class, skills, and equipment. The tone is a dark-fantasy record book, not a productivity dashboard.

This version has no accounts, no server, and no shared world. The save stays on the device.

## Destinations

The app has five tabs.

| Tab | Role |
| --- | --- |
| Home | The current character, experience, gold, and active quests |
| Quests | The quest log and the quest board: the main story, today's dailies, this week's quests, accepted side quests, and quests the player wrote |
| Story | Turn-based campaign stages (Attack / Skill / Run). Separate from the IRL Main Story quest board |
| Character | Identity, attribute allocation, profile editing, equipment, inventory, and skills |
| Rewards | Gold on hand, gold earned, and the equipment shop |
| Progress | Level progress, milestone achievements, and reward history |

## What the player keeps

- A player record: name, gold on hand, and gold earned over the life of the save
- One character: name, class, level, experience, unspent attribute points, and five attributes
- Quests, with a type, a source (system or custom), an optional template, a category, a difficulty, an optional parent, an optional due date, and a stored reward
- One completion record for each one-time quest, and one for each daily or weekly occurrence
- Items, inventory quantities, and three equipment slots: weapon, armor, accessory
- Skills tied to a class
- Achievements and the moment each one opened

Categories are Health, Fitness, Learning, Work, Mindfulness, Social, Creative, Exploration, and Home. Difficulties are Trivial, Easy, Normal, Hard, Epic, and Legendary. Classes offered in onboarding are Warrior, Mage, Assassin, and Ranger. Attributes are Strength, Vitality, Intelligence, Agility, and Wisdom. A class does not restrict quests.

The numbers and the effects of those choices are defined in [GAME_RULES.md](./GAME_RULES.md).

The app supports English and Vietnamese. The device language selects Vietnamese when that is the device language, and English otherwise. Settings stores the choice and updates the open screens.

## What is in place

The app opens on the five destinations. A device with an existing save goes to Home and keeps that save. A device with no save goes through onboarding, then Home. Mobile uses the bottom tab bar. Tablet and desktop use a left sidebar. Quest completion can still be committed through `completeQuest`.

The screens show the save. The quest log can create, edit, complete, archive, and delete eligible custom quests. The game also posts a short main story, three daily quests, three weekly quests, and a board of side quests the player can accept. The character screen spends unspent attribute points, renames the character, and changes the avatar. The class stays as chosen. Each class has three passive skills, opened at levels 1, 5, and 10. A matching skill adds a small amount of experience when a quest is completed. A future level grants 3 attribute points. A save keeps the unspent points it already has. A completed quest shows the stored base experience, each passive bonus, the total, and the gold. When that completion also gains levels, the same notice shows the new level and the attribute points already granted. Dismissing it leaves the save unchanged. The rewards screen sells a fixed catalog of equipment for gold. The character screen equips and unequips owned pieces. Effective attributes include those bonuses. The stored attributes stay as allocated. The progress screen tracks milestone achievements. A milestone opens from gameplay and grants its stored gold and experience once. The reward notice shows quest rewards and any milestones that opened with them. Dismissing the notice leaves the save unchanged.
## Party (Small-Group Accountability)

Players can form or join small parties (default 5 members, 2–30 allowed; max 3 parties per player) focused on a single quest category or all categories. Party tracking is strictly separate from core RPG EXP, levels, stats, and gold.

### Core Flows
* **Create & Invite:** Any player creates a party with a display nickname (shown instead of email/real name), optionally selects a monthly occasion challenge preset (Exam Season, Back to School, New Year), and generates an 8-character invite code (with QR code, OS share, copy action, 7-day expiry, 10 uses, and per-member invite counter).
* **Join & Live Board:** Companions join via code, QR scan, or invite link. The QR and the shared message carry the link `/party/join?code=XXXX` (on web, the deployed site's own URL), so a phone camera opens the join screen with the code already filled in; a logged-out player signs in first and stays on that screen. Companions view each member's daily progress, weekly active days, weekly quest count, daily streak, optional moment photo, and character summary. Updates propagate automatically via Supabase Realtime (`party_pings`), including share-setting toggles.
* **Weekly Ranking:** Runs Monday–Sunday (`Asia/Ho_Chi_Minh`), ordered by active days first and completed quests second.
* **Weekly & Occasion Challenges + Server Badges:** Party leader sets a weekly team goal (1–500 quests) or picks a 1-tap occasion preset; each member contributes up to `ceil(weekly_goal / 3)` quests to keep effort balanced. Reaching the target awards a server-verified weekly or occasion badge shown on the party board, collection screen, and Progress screen.
* **Seasonal Collection & Streaks:** Each month offers a 12-item cosmetic seasonal keepsake set (8 daily check-in items, 2 team-unity "Đồng lòng" items awarded only when every member checks in on the same day, and 2 weekly-challenge items). Keepsakes add zero stats and zero gold. Streaks start with 1 recovery token per season, earn +1 every 7-day streak (max 3/season), and support once-per-season teammate vouching when a teammate completes 2+ quests today.
* **Optional Moment Photos:** After completing a matching quest (in the reward notice or from the party board), a player may capture/upload one compressed photo per day into a private party folder in Supabase Storage (`party-moments`). Photos expire after 7 days, have no comments or feed, and upload failures never block quest completion.
* **Lightweight Interactions (No Chat):** Members can send 3 preset cheers (`clap`, `fire`, `star`, max 3/day per target) or a preset gentle nudge (`"Your party is waiting for you today"`, max 1/day per sender/recipient, only when the target has not checked in and allows nudges).
* **Privacy & Share Controls:** Each member independently toggles visibility for today's progress & moment photo, weekly progress, character info, daily streak, weekly ranking, and gentle nudges. Hidden fields return `null` from the server; hiding weekly progress or rank removes the member from the ranking.
* **Anonymized Weekly Recap:** Optional 1–2 sentence weekly summary built strictly from anonymized aggregate counts (`Member 1`, `Member 2`, never nicknames/emails/quest titles), validated with Zod (length, no links, numeric grounding) with deterministic template fallback.
* **Leave & Ownership Transfer:** Any member can leave via confirmation dialog; if the leader leaves, leadership transfers automatically to the earliest remaining member.

### Data Isolation & Security
* Personal tables (`players`, `characters`, `quests`, `quest_completions`) remain owner-only under RLS.
* Party board, overview, collection, streaks, badges, and signals are exposed through `SECURITY DEFINER` RPCs that verify membership and apply share settings server-side.
* Seasonal keepsakes (`user_seasonal_items`) and weekly badges (`party_weekly_badges`) can only be inserted by server triggers on `quest_completions`; clients have read-only access.
* Moment photos are stored in private bucket `party-moments` under `<party_id>/<user_id>/...` with Storage RLS restricting reads to party members and writes/deletes to the owning member.
* Non-members receive zero rows from party tables and Storage objects, and `not_a_member` from party RPCs.