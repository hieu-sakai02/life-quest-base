# LifeQuest game rules

The functions in `src/domain/services` implement this document. Constants live in `src/domain/rules.ts`. If a number changes, change both.

## A new save

A first launch with an empty database opens onboarding. Confirming a character creates one player and one character.

- The name, avatar, and class come from onboarding
- Level 1, 0 experience, 0 unspent attribute points
- Each attribute starts at 5
- 0 gold, and 0 gold earned
- Empty quest log, inventory, and equipment slots
- The class starting skill is recorded
- Onboarding is marked complete

A save created before onboarding keeps its Adventurer record. Migration marks that save complete so it opens on Home. It has no class and no avatar.

## Experience and levels

Experience required to leave the current level:

```text
round(100 × level ^ 1.5)
```

| Current level | Experience to advance |
| --- | ---: |
| 1 | 100 |
| 2 | 283 |
| 3 | 520 |
| 4 | 800 |
| 5 | 1118 |

Experience is spent one level at a time. Leftover experience carries into the new level. One grant can cross several levels. Each level gained adds 3 unspent attribute points, so two levels add 6 and three levels add 9. Points are not assigned automatically, and they stay unspent until the player allocates them. A save keeps the level, experience, and unspent points it already has. This grant applies to levels gained from now on. It does not add points for levels the character already passed. A single grant stops if it would gain more than 100 levels.

## Attributes

Stored attributes are the starting value plus points the player has spent. Effective attributes, which the character screen shows, are:

```text
base 5
+ grown points spent on that attribute
+ 3 for each of the class's two primary attributes
+ the sum of that attribute on equipped items
```

The stored number is the base plus the grown points. The class bonus and item bonuses are not written back onto the stored attributes. Equipping or unequipping does not change unspent points or the stored attributes.

| Class | Primary attributes | Level 1 skill |
| --- | --- | --- |
| Warrior | Strength, Vitality | Iron Will |
| Mage | Intelligence, Wisdom | Scholar's Mind |
| Assassin | Agility, Strength | Focused Mind |
| Ranger | Agility, Wisdom | Explorer's Instinct |

A character with no class, or with an older class id that is no longer offered, receives no primary bonus. Older ids `rogue` and `cleric` still load.

One unspent point raises one stored attribute by 1. A confirmation may spend several points, on one attribute or across attributes. The total must be a positive whole number no greater than the unspent points. A stored attribute has no maximum. The class bonus is not stored and is not spent. Spent points are not returned. Every class can raise every attribute.

A class does not limit which quests a character can take. Some system quests name a class they suggest. That suggestion does not hide the quest, and it does not change the reward.

## Skills

Each offered class has three passive skills. The level 1 skill is written into the save at creation. The level 5 skill and the level 10 skill are written when the character reaches those levels, including when one experience grant crosses both. A skill already stored is not written again. A save that is missing the skills its level already earned receives only those missing rows. Level, experience, attributes, and unspent points are left as they are.

The stored ids of the original level 1 skills stay `discipline`, `insight`, `veil`, and `trail`. Their displayed names are the names below.

| Class | Level 1 | Level 5 | Level 10 |
| --- | --- | --- | --- |
| Warrior | Iron Will | Endurance | Unbreakable |
| Mage | Scholar's Mind | Deep Understanding | Arcane Insight |
| Assassin | Focused Mind | Silent Momentum | Perfect Execution |
| Ranger | Explorer's Instinct | Adaptability | Pathfinder |

A skill does not change attributes and does not change the gold reward. When a completed quest matches an unlocked skill, that skill adds 10% of the quest's base experience, rounded to the nearest whole number. Each matching skill adds its own share to the base. The shares are not applied on top of each other. The quest keeps its base reward. The completion row stores the base experience, each skill share, the bonus total, and the experience actually granted. That granted total is the base plus the bonus. Later edits to the quest, and skills unlocked later, leave that row as it was written. A completion saved before the breakdown existed keeps its awarded experience as the base and records a bonus of zero.

| Skill | Matches |
| --- | --- |
| Iron Will | Fitness |
| Endurance | Health, fitness |
| Unbreakable | A daily quest, when a daily quest was completed on the previous local day |
| Scholar's Mind | Learning |
| Deep Understanding | Learning |
| Arcane Insight | Main quests |
| Focused Mind | Work, mindfulness |
| Silent Momentum | A daily quest, when another daily quest was already completed today |
| Perfect Execution | Hard, epic, and legendary quests |
| Explorer's Instinct | Exploration |
| Adaptability | Creative, social |
| Pathfinder | Weekly quests |

Exploration matches Explorer's Instinct. Home matches no skill. A new custom quest starts in Home until the player chooses another category. The side quest Explore a new place uses Exploration. A quest already saved keeps the category it has. A quest that matches nothing receives its base experience only. An archived quest cannot be completed, so no skill applies. Completing a main quest and completing one of its side quests are two completions. Each is rewarded once.

A class does not open another class's skills. There is no class change and no skill point.

## Quests

A quest is a main quest, a side quest, a daily quest, or a weekly quest. It also has one category and one difficulty. Creating or editing a quest copies the reward below onto the quest. Later changes to this table do not rewrite rewards already stored on a quest or on a completed occurrence.

| Difficulty | Experience | Gold |
| --- | --- | ---: |
| Trivial | 15 | 5 |
| Easy | 30 | 12 |
| Normal | 60 | 25 |
| Hard | 110 | 50 |
| Epic | 200 | 100 |
| Legendary | 360 | 200 |

A title is required. The description may be empty. A due date, when set, is a real calendar date `YYYY-MM-DD`. Rewards are the experience and gold from the difficulty. They are never negative. A new custom quest starts in the Home category. The player can choose another category before saving. Home is the neutral category: no passive skill matches it.

Main quests can contain side quests. A side quest has one parent or none. A main quest cannot be nested inside another quest. Required side quests must be completed before the parent can be completed. Optional side quests do not block it. A main quest with no side quests can be completed directly. Progress is the share of required side quests that are complete. Completing the parent grants its own reward once.

The game also keeps a catalog of system quests. A new character receives the first chapter of the main story. Its first required deed and its optional deeds are created with the chapter. Each later required deed is created when the previous required deed is completed. Optional deeds never block the chapter. The chapter itself can be completed only after every required deed is complete, and that completion opens the next chapter. The story has three chapters. Opening the log again does not create a second copy of a deed that is already saved.

Each local day the log receives exactly three system daily quests, and each Monday-to-Sunday week receives exactly three system weekly quests. The choice is fixed for that date or week: it is a rotation of the catalog, not a fresh random draw. Opening the app again does not add more and does not change the set. A system daily or weekly that is not in the current set is archived until the rotation selects it again. Completing one still uses the same occurrence and reward rules. The next day or week selects again.

Side quests on the quest board wait until the player accepts one. Accepting adds an active side quest and grants nothing. The same board quest cannot be accepted again, including after it is completed. Custom quests stay in the log beside the system quests. A system quest cannot be edited, archived by hand, or deleted.

Daily and weekly quests keep one definition and one occurrence per period. A daily period key is `day:YYYY-MM-DD` from the device's local calendar. A weekly period key is `week:YYYY-MM-DD`, and that date is the Monday opening the Monday–Sunday week. The keys do not depend on language or on UTC. Opening the log again in the same period does not create another occurrence. Completing an occurrence leaves the definition active, so the next period can be completed too. Each occurrence grants the reward stored on that occurrence, once.

## Completion

An active, unarchived quest can be completed when its rules allow it. A daily or weekly quest completes its current occurrence. Completion:

- Marks the one-time quest, or the occurrence, completed and stores the time
- Writes one completion record with the experience and gold from that quest or occurrence
- Adds the gold to gold on hand and to lifetime gold earned
- Applies the experience, including any level gains
- Opens any achievement milestones the new totals satisfy, then grants each new milestone's gold and experience once

The completion record, the balance, the quest status, and any milestones opened by that completion are one transaction. A second attempt finds the quest or occurrence already complete, or hits the unique completion row, and rolls the transaction back. No partial reward remains. Each completion record counts toward quest achievements, including each daily or weekly occurrence. The count uses the quest type and category stored on the completion. Editing the quest later does not change that record or a milestone that already opened.

Achievement experience is applied after the quest reward and can level the character. It does not open further milestones in the same transaction. Dismissing the reward notice does not grant the quest reward or the milestone reward again.

## Achievements

Achievements are a catalog of milestones. Each milestone has a stable id, a requirement, and a gold and experience reward. Opening a milestone stores that reward. A later catalog edit does not change a reward already stored, and an opened milestone stays open. The first milestone of an achievement does not block the later ones. One event can open several milestones, in catalog order, and each reward is granted once.

Quest milestones read completion records. Category and exploration milestones read the category stored at completion. Daily and weekly streaks use the same local period keys as quest occurrences. Several completions in one day or week count once toward that streak. A missed day or week ends the current streak and does not lock a milestone that already opened. Side and main quests do not advance a streak. Attribute milestones count points spent, not unspent points. Skill milestones count unlocked passive skills for the character. Each offered class has three passives, so Skilled Adventurer opens at 1, 2, and 3 skills. Collection milestones count distinct owned catalog items, and equipped milestones count occupied slots. Unequipping can lower the current slot count and cannot lock an opened milestone.

Version 7 copies older unlock rows onto the matching milestones with a stored reward of zero. It does not pay those rows again, and it does not open milestones that were not already recorded.

Archiving hides an active quest from the log and keeps the row. A completed one-time quest stays in history. An active quest can be deleted only when it has no completion records and no sub quests.

## Equipment

Three slots: weapon, armor, and accessory. A slot holds one item or nothing. An item equips only in its own slot. Equipping into a filled slot replaces the previous item, and that previous item stays owned. Unequipping clears the slot and leaves the item owned. An item the character does not own cannot be equipped. One item cannot fill two slots. The same catalog piece can be owned once. Empty slots add nothing.

The shop sells twelve fixed pieces. A purchase checks the catalog, rejects a second copy, and rejects a price the gold on hand cannot cover. It then subtracts that price from gold on hand and adds the item, in one transaction. Lifetime gold earned does not change. A failed purchase leaves the gold and the inventory as they were. Buying does not equip the item. Epic and legendary are rarities the model can show. This catalog does not sell them.

| Piece | Slot | Rarity | Bonus | Price |
| --- | --- | --- | --- | ---: |
| Worn Blade | Weapon | Common | +1 STR | 45 |
| Hunting Bow | Weapon | Uncommon | +2 AGI | 110 |
| Oak Staff | Weapon | Uncommon | +1 INT, +1 WIS | 110 |
| Wayfarer Spear | Weapon | Rare | +1 STR, +2 AGI, +1 VIT | 200 |
| Travel Cloak | Armor | Common | +1 VIT | 45 |
| Leather Jerkin | Armor | Uncommon | +1 AGI, +1 VIT | 110 |
| Scholar Robe | Armor | Rare | +2 INT, +1 WIS | 200 |
| Pathfinder Coat | Armor | Rare | +1 AGI, +2 VIT | 200 |
| Copper Band | Accessory | Common | +1 WIS | 45 |
| Focus Charm | Accessory | Uncommon | +2 INT | 110 |
| Swift Band | Accessory | Uncommon | +1 AGI, +1 WIS | 110 |
| Heartwood Locket | Accessory | Rare | +1 VIT, +2 WIS, +1 STR | 200 |

A new save starts with empty inventory and empty slots. Opening the app does not grant a piece. Quest rewards are unchanged.

## Achievements

Achievements open once, when the save first meets the mark. Lifetime gold earned is the mark for gold, so holding less gold later does not close it.

| Achievement | Opens when |
| --- | --- |
| First Steps | 1 quest completed |
| Seasoned | 10 quests completed |
| Rising | Level 5 |
| Proven | Level 10 |
| Skilled Adventurer | 1 / 2 / 3 passive skills unlocked |
| Coinpurse | 100 gold earned |

## Campaign story combat

The Story tab is a separate loop from IRL Main Story quests. It has five chapters with 5, 10, 15, 15, and 15 stages. Stages clear in order. Clearing a chapter opens the next.

Each battle is turn-based. The player chooses Attack, Skill, or Run. Attack deals physical damage. Skill spends MP for a stronger class strike. Run may flee based on agility; a failed run lets the enemy strike. Effective attributes and equipped gear feed player combat stats. Victory grants a small amount of experience and gold, and may drop an unowned catalog item. Defeat subtracts a fixed gold cost (never below zero). Fleeing changes nothing in the save. Daily and weekly quests remain the main experience source.

## What the rules refuse

- Negative experience, gold, or attributes
- A level below 1
- Completing a quest that is not active
- A quest with a blank title, an impossible due date, a parent that is not an open main quest, or a nested main quest
- Completing a quest that is not active, repeating a completion, or completing a main quest while a required sub quest is open
## Parties

A party is a small accountability group (default 5 members, up to 30) focused on one quest category or all categories. Party counts, seasonal keepsakes, streaks, and weekly badges do not change personal experience, levels, attributes, or gold.

| Rule | Value |
| --- | ---: |
| Default party size | 5 members (2–30 allowed) |
| Parties per player | 3 |
| Party name length | 1–40 characters |
| Party nickname length | 1–24 characters |
| Invite code | 8 characters, expires in 7 days, 10 uses |
| Daily quest cap counted per member | 10 per day |
| Weekly goal range | 1–500 quests |
| Weekly goal cap per member | `ceil(weekly_goal / 3)` |
| Server clock skew limit | 600 seconds (10 minutes) |
| Seasonal keepsakes per season | 12 (8 daily, 2 team unity, 2 weekly challenge) |
| Streak recoveries per season | 1 base + 1 per 7-day streak (max 3/season) |
| Teammate streak vouch | Once per season per recipient; helper needs ≥ 2 quests today |
| Moment photo limits | 1/day/party, max 2 MB, private bucket, 7-day expiry |
| Preset cheers | `clap`, `fire`, `star` (max 3/day per sender/recipient) |
| Gentle nudges | Max 1/day per sender/recipient, only before check-in, opt-out supported |
| Anonymized weekly summary | 20–260 characters, no links/PII, numbers grounded in inputs |

Weekly ranking runs Monday–Sunday (Asia/Ho_Chi_Minh) and orders members by active days first, then completed quests. Hidden fields return null; hiding weekly progress or rank removes the member from the weekly ranking. Seasonal items and weekly/occasion badges are granted exclusively by server triggers on `quest_completions`.